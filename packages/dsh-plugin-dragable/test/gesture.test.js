import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createHarness } from './dom-harness.js'

const FILE = 'C:/work/a.txt'
const OTHER = 'C:/work/b.txt'
const MOVE_MIME = 'application/x-dsh-path'

/** A built-in workspace tree row: <li data-files-entry="file"><button>. */
function workspaceRow(h, path = FILE) {
  const row = h.el('li', { 'data-files-entry': 'file', 'data-files-path': path })
  const handle = h.el('button')
  row.appendChild(handle)
  h.body.appendChild(row)
  return { row, handle }
}

/** A delivered file card: <div data-presented-file><button title>. */
function presentedCard(h, path = FILE) {
  const card = h.el('div', { 'data-presented-file': '' })
  const handle = h.el('button', { title: path })
  card.appendChild(handle)
  h.body.appendChild(card)
  return { row: handle, handle }
}

/** An assistant inline-code chip: <div data-chat-flow><code><button title>. */
function inlineChip(h, path = FILE, parent = h.body) {
  const flow = h.el('div', { 'data-chat-flow': '' })
  const code = h.el('code')
  const handle = h.el('button', { title: path })
  code.appendChild(handle)
  flow.appendChild(code)
  parent.appendChild(flow)
  return { row: handle, handle }
}

/** A Markdown file link: <div data-chat-flow><button class="…_fileMention …_fileLink" title>. */
function markdownFileLink(h, path = FILE) {
  const flow = h.el('div', { 'data-chat-flow': '' })
  const handle = h.el('button', { type: 'button', class: 'GRA1Wq_fileMention GRA1Wq_fileLink', title: path })
  flow.appendChild(handle)
  h.body.appendChild(flow)
  return { row: handle, handle }
}

/** A user @path mention: <button data-ref-chip="file" title="@...">. */
function mentionChip(h, path = FILE, parent = h.body) {
  const handle = h.el('button', { 'data-ref-chip': 'file', title: '@' + path })
  parent.appendChild(handle)
  return { row: handle, handle }
}

/** A replaced-sidebar row: <div role="button" title="<absolute path>">. */
function titledRow(h, path = FILE, parent = h.body) {
  const row = h.el('div', { role: 'button', title: path })
  parent.appendChild(row)
  return { row, handle: row }
}

const SURFACES = [
  ['workspace-file', workspaceRow],
  ['presented-file-card', presentedCard],
  ['chat-inline-path', inlineChip],
  ['markdown-file-link', markdownFileLink],
  ['chat-file-mention', mentionChip],
  ['titled-file-row', titledRow],
]

for (const [name, build] of SURFACES) {
  test('recognizes and drags: ' + name, async () => {
    const h = createHarness()
    const surface = build(h)
    h.mount()
    assert.equal(surface.row.getAttribute('draggable'), 'true', 'row is offered')

    h.pointerDown(surface.handle)
    h.pointerMove(surface.handle, { buttons: 1 })
    await h.flush()
    assert.equal(h.state.reads.length, 1)
    assert.equal(h.state.reads[0].path, FILE)
    assert.equal(h.state.reads[0].sessionId, 's1')

    h.dragStart(surface.handle)
    assert.equal(h.state.started.length, 1, 'prepared transfer starts')
    assert.equal(h.state.started[0].source.name, 'a.txt')
    assert.equal(h.state.started[0].source.mediaType, 'text/plain')
    h.dispose()
  })
}

test('normalizes a Windows drive path that arrived with a leading root slash', async () => {
  for (const [raw, expected] of [
    ['/D:/Projects/Crequency/Portara/desktop/dist/windows/Portara-Setup-0.6.13-x64.exe', 'D:/Projects/Crequency/Portara/desktop/dist/windows/Portara-Setup-0.6.13-x64.exe'],
    ['/D:\\Projects\\x\\Portara.exe', 'D:/Projects/x/Portara.exe'],
  ]) {
    const h = createHarness()
    const surface = markdownFileLink(h, raw)
    h.mount()
    assert.equal(surface.row.getAttribute('draggable'), 'true', raw)
    h.pointerDown(surface.handle)
    h.pointerMove(surface.handle, { buttons: 1 })
    await h.flush()
    assert.equal(h.state.reads.length, 1, raw)
    assert.equal(h.state.reads[0].path, expected, raw)
    assert.equal(h.state.reads[0].sessionId, 's1', raw)
    h.dragStart(surface.handle)
    assert.equal(h.state.started.length, 1, raw)
    assert.equal(h.state.started[0].source.name, expected.slice(expected.lastIndexOf('/') + 1), raw)
    h.dispose()
  }
})

test('a POSIX absolute path keeps its leading slash', async () => {
  const h = createHarness()
  const surface = markdownFileLink(h, '/tmp/a.txt')
  h.mount()
  h.pointerDown(surface.handle)
  h.pointerMove(surface.handle, { buttons: 1 })
  await h.flush()
  assert.equal(h.state.reads[0].path, '/tmp/a.txt')
  h.dispose()
})

test('a chat button with a path title but without a fileLink class is not claimed', () => {
  const h = createHarness()
  const flow = h.el('div', { 'data-chat-flow': '' })
  const button = h.el('button', { type: 'button', class: 'plain-action', title: FILE })
  flow.appendChild(button)
  h.body.appendChild(flow)
  h.mount()
  assert.equal(button.getAttribute('draggable'), null)
  h.dispose()
})
test('movement starts the read before the hold delay and cancels the hold timer', async () => {
  const h = createHarness()
  const surface = workspaceRow(h)
  h.mount()

  h.pointerDown(surface.handle)
  h.clock.advance(99)
  await h.flush()
  assert.equal(h.state.reads.length, 0, 'the hold delay has not elapsed')

  h.pointerMove(surface.handle, { buttons: 1 })
  await h.flush()
  assert.equal(h.state.reads.length, 1, 'movement starts the read at once')

  h.clock.advance(500)
  await h.flush()
  assert.equal(h.state.reads.length, 1, 'the cancelled hold timer does not read again')
  h.dispose()
})

test('a stationary press still starts the read after the hold delay; an early click does not', async () => {
  const h = createHarness()
  const surface = workspaceRow(h)
  h.mount()

  h.pointerDown(surface.handle)
  h.clock.advance(40)
  h.pointerUp(surface.handle)
  h.clock.advance(500)
  await h.flush()
  assert.equal(h.state.reads.length, 0, 'a click released before the delay reads nothing')

  h.pointerMove(surface.handle, { buttons: 1 })
  await h.flush()
  assert.equal(h.state.reads.length, 0, 'a released press cannot be resumed by a move')

  h.pointerDown(surface.handle)
  h.clock.advance(100)
  await h.flush()
  assert.equal(h.state.reads.length, 1, 'holding still starts the read after the hold delay')
  h.dispose()
})

test('pointermove without the primary button still down does not start a read', async () => {
  const h = createHarness()
  const surface = workspaceRow(h)
  h.mount()

  h.pointerDown(surface.handle)
  h.pointerMove(surface.handle, { buttons: 0 })
  await h.flush()
  assert.equal(h.state.reads.length, 0)

  h.pointerMove(surface.handle, { buttons: 1 })
  await h.flush()
  assert.equal(h.state.reads.length, 1)
  h.dispose()
})

test('a dragstart that arrives before any pointermove starts the read and the next press reuses it', async () => {
  const h = createHarness()
  const surface = workspaceRow(h)
  h.mount()

  h.pointerDown(surface.handle)
  const first = h.dragStart(surface.handle)
  assert.equal(first.defaultPrevented, true, 'the unprepared attempt is cancelled')
  assert.equal(h.state.started.length, 0)

  await h.flush()
  assert.equal(h.state.reads.length, 1, 'the dragstart starts the read')
  h.pointerUp(surface.handle)
  h.pointerDown(surface.handle)
  h.dragStart(surface.handle)
  assert.equal(h.state.started.length, 1, 'the next press consumes the preparation')
  assert.equal(h.state.reads.length, 1, 'and does not read again')
  h.dispose()
})

test('releasing inside the row keeps the prepared transfer for the next press', async () => {
  const h = createHarness()
  const surface = workspaceRow(h)
  h.mount()

  h.pointerDown(surface.handle)
  h.pointerMove(surface.handle, { buttons: 1 })
  await h.flush()
  h.pointerUp(surface.handle)
  assert.equal(h.state.released.length, 0)

  h.pointerDown(surface.handle)
  h.pointerMove(surface.handle, { buttons: 1 })
  await h.flush()
  h.dragStart(surface.handle)
  assert.equal(h.state.started.length, 1)
  assert.equal(h.state.reads.length, 1, 'the kept preparation is reused')
  h.dispose()
})

test('a path change drops the old preparation instead of delivering the previous file', async () => {
  const h = createHarness()
  const surface = workspaceRow(h, FILE)
  h.mount()

  h.pointerDown(surface.handle)
  h.pointerMove(surface.handle, { buttons: 1 })
  await h.flush()
  assert.equal(h.state.prepared.length, 1)

  surface.row.setAttribute('data-files-path', OTHER)
  h.pointerDown(surface.handle)
  assert.equal(h.state.released.length, 1, 'the preparation for the old path is released')

  h.pointerMove(surface.handle, { buttons: 1 })
  await h.flush()
  assert.equal(h.state.reads.length, 2)
  assert.equal(h.state.reads[1].path, OTHER)

  h.dragStart(surface.handle)
  assert.equal(h.state.started.length, 1)
  assert.equal(h.state.started[0].source.name, 'b.txt')
  h.dispose()
})

test('a dragstart after the row targets another path refuses the stale preparation', async () => {
  const h = createHarness()
  const surface = workspaceRow(h, FILE)
  h.mount()

  h.pointerDown(surface.handle)
  h.pointerMove(surface.handle, { buttons: 1 })
  await h.flush()

  surface.row.setAttribute('data-files-path', OTHER)
  const event = h.dragStart(surface.handle)
  assert.equal(event.defaultPrevented, true)
  assert.equal(h.state.started.length, 0, 'the old file is never started for the new target')
  assert.equal(h.state.released.length, 1, 'the stale preparation is released')

  h.pointerDown(surface.handle)
  h.pointerMove(surface.handle, { buttons: 1 })
  await h.flush()
  h.dragStart(surface.handle)
  assert.equal(h.state.started.length, 1)
  assert.equal(h.state.started[0].source.name, 'b.txt')
  h.dispose()
})

test('a row the Host refuses as a non-regular file stops being offered, and stays that way after a sweep', async () => {
  const readResult = (sessionId, path) => path === 'C:/work/folder'
    ? { ok: false, error: { code: 'workspace-file/not-regular-file', path, kind: 'directory' } }
    : { ok: true, value: { data: new TextEncoder().encode('ok'), offset: 0, eof: true, absolutePath: path } }
  const h = createHarness({ readResult })
  const folder = titledRow(h, 'C:/work/folder')
  const sibling = titledRow(h, OTHER)
  h.mount()
  assert.equal(folder.row.getAttribute('draggable'), 'true')

  h.pointerDown(folder.handle)
  h.pointerMove(folder.handle, { buttons: 1 })
  await h.flush()

  assert.equal(folder.row.getAttribute('draggable'), null, 'the refused row is withdrawn')
  assert.equal(folder.row.getAttribute('data-dragable'), null)
  assert.equal(h.state.failures, 0, 'a folder is not reported as a failure')
  assert.equal(h.clock.pending(), 0, 'the refused gesture is disarmed: no hold/keep timer is left')
  h.pointerUp(folder.handle)
  h.dragStart(folder.handle)
  assert.equal(h.state.started.length, 0)
  assert.equal(h.state.reads.length, 1, 'a refused row never starts a second read')

  // The next mutation schedules a full sweep; the row must not be claimed again.
  h.observer.emit([{ type: 'childList', addedNodes: [] }])
  h.clock.advance(400)
  await h.flush()
  assert.equal(folder.row.getAttribute('draggable'), null, 'the refusal is remembered')
  assert.equal(sibling.row.getAttribute('draggable'), 'true', 'other rows are untouched')

  // Disarming the refused gesture must not have disturbed the sibling row.
  h.pointerDown(sibling.handle)
  h.pointerMove(sibling.handle, { buttons: 1 })
  await h.flush()
  assert.equal(h.state.reads.length, 2)
  assert.equal(h.state.reads[1].path, OTHER)
  h.dragStart(sibling.handle)
  assert.equal(h.state.started.length, 1)
  assert.equal(h.state.started[0].source.name, 'b.txt')
  h.dispose()
})

test('a relative path refusal is not remembered across Sessions', async () => {
  const h = createHarness({ readResult: () => h.notRegularFile('src/folder') })
  const chip = inlineChip(h, 'src/folder')
  h.mount()
  assert.equal(chip.row.getAttribute('draggable'), 'true')

  h.pointerDown(chip.handle)
  h.pointerMove(chip.handle, { buttons: 1 })
  await h.flush()
  assert.equal(chip.row.getAttribute('draggable'), 'true', 'a relative path stays offered')
  h.dispose()
})

test('a read failure other than not-regular-file reports through the Host notice', async () => {
  const h = createHarness({ readResult: () => ({ ok: false, error: { code: 'workspace-file/not-found' } }) })
  const surface = workspaceRow(h)
  h.mount()

  h.pointerDown(surface.handle)
  h.pointerMove(surface.handle, { buttons: 1 })
  await h.flush()
  const event = h.dragStart(surface.handle)
  assert.equal(event.defaultPrevented, true)
  assert.equal(h.state.started.length, 0)
  assert.equal(h.state.failures, 1)
  h.dispose()
})

test('Alt-drag still publishes the in-page move payload without reading the file', async () => {
  const h = createHarness()
  const surface = workspaceRow(h)
  h.mount()

  h.pointerDown(surface.handle, { altKey: true })
  h.pointerMove(surface.handle, { buttons: 1 })
  await h.flush()
  assert.equal(h.state.reads.length, 0, 'Alt-drag never prepares a native transfer')

  const transfer = h.transfer()
  const event = h.dragStart(surface.handle, { altKey: true, dataTransfer: transfer })
  assert.equal(event.defaultPrevented, false)
  assert.equal(transfer.effectAllowed, 'move')
  assert.equal(transfer.getData(MOVE_MIME), FILE)
  assert.equal(h.state.started.length, 0)
  assert.equal(h.state.reads.length, 0)
  h.dispose()
})

test('dispose removes every trace and stops the pointermove listener', async () => {
  const h = createHarness()
  const surface = workspaceRow(h)
  h.mount()
  assert.equal(h.listenerCount('pointermove'), 1)

  h.pointerDown(surface.handle)
  h.pointerMove(surface.handle, { buttons: 1 })
  await h.flush()
  assert.equal(h.state.prepared.length, 1)

  h.dispose()
  assert.equal(surface.row.getAttribute('draggable'), null)
  assert.equal(surface.row.getAttribute('data-dragable'), null)
  assert.equal(surface.handle.getAttribute('draggable'), null)
  assert.equal(h.state.released.length, 1, 'the prepared transfer is released on unload')
  assert.equal(h.listenerCount('pointermove'), 0)
  assert.equal(h.listenerCount('pointerdown'), 0)
  assert.equal(h.head.children.length, 0, 'the injected style is removed')

  h.pointerMove(surface.handle, { buttons: 1 })
  h.pointerDown(surface.handle)
  await h.flush()
  assert.equal(h.state.reads.length, 1, 'no listener survives the unload')
})


// --- Round 2: session anchoring (F2) ---------------------------------------

/** Two workspaces where the same relative path names different files. */
function twoSessions() {
  return {
    sessions: { s1: { cwd: 'C:/w1' }, s2: { cwd: 'C:/w2' } },
    statResult: (sessionId, path) => ({
      ok: true,
      value: {
        absolutePath: sessionId === 's1' ? 'C:/w1/' + path : 'C:/w2/' + path,
        version: 'v1',
        bytes: 12,
      },
    }),
  }
}

test('conversation anchor: a relative path stats and reads only the anchored Session', async () => {
  const h = createHarness(twoSessions())
  const conversation = h.el('div', { 'data-conversation-session': 's1' })
  h.body.appendChild(conversation)
  const chip = inlineChip(h, 'src/a.ts', conversation)
  h.mount()

  h.pointerDown(chip.handle)
  h.pointerMove(chip.handle, { buttons: 1 })
  await h.flush()

  assert.deepEqual(h.state.stats.map(s => s.sessionId), ['s1'], 'only the anchored Session is asked')
  assert.equal(h.state.reads.length, 1)
  assert.equal(h.state.reads[0].sessionId, 's1')
  assert.equal(h.state.reads[0].path, 'C:/w1/src/a.ts')

  h.dragStart(chip.handle)
  assert.equal(h.state.started.length, 1)
  assert.equal(h.state.started[0].source.name, 'a.ts')
  h.dispose()
})

test('conversation anchor: a failed preferred stat never falls back to another Session', async () => {
  const h = createHarness({
    sessions: { s1: { cwd: 'C:/w1' }, s2: { cwd: 'C:/w2' } },
    statResult: (sessionId, path) => sessionId === 's1'
      ? { ok: false, error: { code: 'workspace-file/not-found' } }
      : { ok: true, value: { absolutePath: 'C:/w2/' + path, version: 'v1', bytes: 1 } },
  })
  const conversation = h.el('div', { 'data-conversation-session': 's1' })
  h.body.appendChild(conversation)
  const chip = mentionChip(h, 'src/a.ts', conversation)
  h.mount()

  h.pointerDown(chip.handle)
  h.pointerMove(chip.handle, { buttons: 1 })
  await h.flush()

  assert.deepEqual(h.state.stats.map(s => s.sessionId), ['s1'], 'the other Session is never consulted')
  assert.equal(h.state.reads.length, 0)
  assert.equal(h.state.prepared.length, 0)
  const event = h.dragStart(chip.handle)
  assert.equal(event.defaultPrevented, true)
  assert.equal(h.state.failures, 1, 'the failure is reported, not hidden by a fallback')
  h.dispose()
})

test('the nearest Session container wins, whichever kind it is', async () => {
  for (const order of ['conversation-outer', 'sidebar-outer']) {
    const h = createHarness(twoSessions())
    const outerAttr = order === 'conversation-outer' ? 'data-conversation-session' : 'data-sidebar-right-session'
    const innerAttr = order === 'conversation-outer' ? 'data-sidebar-right-session' : 'data-conversation-session'
    const outer = h.el('div', { [outerAttr]: 's1' })
    const inner = h.el('div', { [innerAttr]: 's2' })
    outer.appendChild(inner)
    h.body.appendChild(outer)
    const chip = mentionChip(h, 'src/a.ts', inner)
    h.mount()

    h.pointerDown(chip.handle)
    h.pointerMove(chip.handle, { buttons: 1 })
    await h.flush()
    assert.deepEqual(h.state.stats.map(s => s.sessionId), ['s2'], order + ': the nearest container wins')
    assert.equal(h.state.reads[0].path, 'C:/w2/src/a.ts')
    h.dispose()
  }
})

test('a sidebar container still anchors a relative path', async () => {
  const h = createHarness(twoSessions())
  const sidebar = h.el('div', { 'data-sidebar-right-session': 's2' })
  h.body.appendChild(sidebar)
  const chip = mentionChip(h, 'src/a.ts', sidebar)
  h.mount()

  h.pointerDown(chip.handle)
  h.pointerMove(chip.handle, { buttons: 1 })
  await h.flush()
  assert.deepEqual(h.state.stats.map(s => s.sessionId), ['s2'])
  assert.equal(h.state.reads[0].path, 'C:/w2/src/a.ts')
  h.dispose()
})

test('without an anchor the legacy multi-Session ambiguity fallback still refuses', async () => {
  const h = createHarness(twoSessions())
  const chip = mentionChip(h, 'src/a.ts')
  h.mount()

  h.pointerDown(chip.handle)
  h.pointerMove(chip.handle, { buttons: 1 })
  await h.flush()

  assert.deepEqual(h.state.stats.map(s => s.sessionId), ['s1', 's2'], 'the fallback still asks every candidate')
  assert.equal(h.state.reads.length, 0, 'an ambiguous path is not read')
  assert.equal(h.state.prepared.length, 0)
  const event = h.dragStart(chip.handle)
  assert.equal(event.defaultPrevented, true)
  assert.equal(h.state.failures, 1)
  h.dispose()
})

test('without an anchor the legacy fallback still reads the one Session that resolves the path', async () => {
  const h = createHarness({
    sessions: { s1: { cwd: 'C:/w1' }, s2: { cwd: 'C:/w2' } },
    statResult: (sessionId, path) => sessionId === 's1'
      ? { ok: true, value: { absolutePath: 'C:/w1/' + path, version: 'v1', bytes: 3 } }
      : { ok: false, error: { code: 'workspace-file/not-found' } },
  })
  const chip = mentionChip(h, 'src/a.ts')
  h.mount()

  h.pointerDown(chip.handle)
  h.pointerMove(chip.handle, { buttons: 1 })
  await h.flush()
  assert.deepEqual(h.state.stats.map(s => s.sessionId), ['s1', 's2'])
  assert.equal(h.state.reads.length, 1)
  assert.equal(h.state.reads[0].sessionId, 's1')
  assert.equal(h.state.reads[0].path, 'C:/w1/src/a.ts')
  h.dispose()
})

// --- Round 2: changed-file card (F4) ---------------------------------------

function changedFileCard(h) {
  const card = h.el('div', { 'data-changed-files': '' })
  const single = h.el('button', { 'aria-describedby': 'missing :r1:', 'aria-label': 'view diff' })
  const singlePath = h.el('span', { id: ':r1:' })
  singlePath.textContent = 'C:/work/a.ts'
  singlePath.setAttribute('hidden', '')
  const header = h.el('button', { 'aria-label': 'open review' })
  const row = h.el('button', { 'aria-describedby': ':r2:-0' })
  const rowPath = h.el('span', { id: ':r2:-0' })
  rowPath.textContent = 'C:/work/b.txt'
  const missing = h.el('button', { 'aria-describedby': 'no-such-id' })
  const empty = h.el('button', { 'aria-describedby': '' })
  const nonPath = h.el('button', { 'aria-describedby': 'note' })
  const note = h.el('span', { id: 'note' })
  note.textContent = '3 files changed'
  card.append(single, singlePath, header, row, rowPath, missing, empty, nonPath, note)
  h.body.appendChild(card)
  return { card, single, header, row, missing, empty, nonPath }
}

test('changed-file cards read their path from the aria-describedby span, including useId colons', async () => {
  const h = createHarness()
  const card = changedFileCard(h)
  h.mount()

  assert.equal(card.single.getAttribute('draggable'), 'true')
  assert.equal(card.row.getAttribute('draggable'), 'true')
  for (const negative of [card.header, card.missing, card.empty, card.nonPath]) {
    assert.equal(negative.getAttribute('draggable'), null, 'no aria-describedby path, no drag source')
  }
  assert.ok(h.state.getElementByIdCalls.includes(':r1:'))
  assert.ok(h.state.getElementByIdCalls.includes(':r2:-0'))
  assert.ok(h.state.getElementByIdCalls.includes('missing'), 'every whitespace token is looked up')

  h.pointerDown(card.single)
  h.pointerMove(card.single, { buttons: 1 })
  await h.flush()
  assert.equal(h.state.reads.length, 1)
  assert.equal(h.state.reads[0].path, 'C:/work/a.ts')
  h.dragStart(card.single)
  assert.equal(h.state.started.length, 1)
  assert.equal(h.state.started[0].source.name, 'a.ts')

  h.pointerDown(card.row)
  h.pointerMove(card.row, { buttons: 1 })
  await h.flush()
  assert.equal(h.state.reads.length, 2)
  assert.equal(h.state.reads[1].path, 'C:/work/b.txt')
  h.dragStart(card.row)
  assert.equal(h.state.started.length, 2)
  assert.equal(h.state.started[1].source.name, 'b.txt')
  h.dispose()
})

test('a changed-file card stops being offered when its aria-describedby goes away', async () => {
  const h = createHarness()
  const card = changedFileCard(h)
  h.mount()
  assert.equal(card.single.getAttribute('draggable'), 'true')

  const before = h.observer.delivered
  card.single.removeAttribute('aria-describedby')
  assert.ok(h.observer.delivered > before, 'removeAttribute reaches the observer through the attributeFilter')
  assert.equal(card.single.getAttribute('draggable'), null)
  assert.equal(card.single.getAttribute('data-dragable'), null)
  assert.equal(card.row.getAttribute('draggable'), 'true', 'the other row is untouched')
  h.dispose()
})

// --- Round 2: titled row title and bare chip names (F7, F8) ----------------

test('a titled file row keeps an em dash sequence that is part of the file name', async () => {
  const h = createHarness()
  const path = 'C:/work/方案 — 终稿.docx'
  const surface = titledRow(h, path)
  h.mount()

  h.pointerDown(surface.handle)
  h.pointerMove(surface.handle, { buttons: 1 })
  await h.flush()
  assert.equal(h.state.reads.length, 1)
  assert.equal(h.state.reads[0].path, path)
  h.dragStart(surface.handle)
  assert.equal(h.state.started.length, 1)
  assert.equal(h.state.started[0].source.name, '方案 — 终稿.docx')
  h.dispose()
})

test('a broken-symlink titled row is read as its whole title, never a truncated guess', async () => {
  const h = createHarness()
  const path = 'C:/work/gone — 已损坏的符号链接'
  const surface = titledRow(h, path)
  h.mount()

  h.pointerDown(surface.handle)
  h.pointerMove(surface.handle, { buttons: 1 })
  await h.flush()
  assert.equal(h.state.reads.length, 1)
  assert.equal(h.state.reads[0].path, path, 'no truncation at the em dash')
  h.dispose()
})

test('strongly anchored chips accept root-level names without an extension', async () => {
  const cases = [
    ['mention', h => mentionChip(h, 'LICENSE'), 'LICENSE', 'LICENSE'],
    ['quoted mention', h => mentionChip(h, '"My File"'), 'My File', 'My File'],
    ['inline code', h => inlineChip(h, 'Makefile'), 'Makefile', 'Makefile'],
  ]
  for (const [label, build, expectedPath, expectedName] of cases) {
    const h = createHarness()
    const chip = build(h)
    h.mount()
    assert.equal(chip.row.getAttribute('draggable'), 'true', label + ' is offered')

    h.pointerDown(chip.handle)
    h.pointerMove(chip.handle, { buttons: 1 })
    await h.flush()
    assert.equal(h.state.reads.length, 1, label)
    assert.equal(h.state.reads[0].path, expectedPath, label)
    h.dragStart(chip.handle)
    assert.equal(h.state.started.length, 1, label)
    assert.equal(h.state.started[0].source.name, expectedName, label)
    h.dispose()
  }
})

test('empty or multi-line chip titles, folder chips and weak anchors are still refused', () => {
  const h = createHarness()
  const emptyMention = h.el('button', { 'data-ref-chip': 'file', title: '' })
  const multilineMention = h.el('button', { 'data-ref-chip': 'file', title: 'line1\nline2' })
  const folderRef = h.el('span', { 'data-ref-chip': 'folder', title: 'LICENSE' })
  const plain = h.el('span', { title: 'LICENSE' })
  for (const node of [emptyMention, multilineMention, folderRef, plain]) h.body.appendChild(node)
  const multilineInline = inlineChip(h, 'line1\nline2')
  const emptyInline = inlineChip(h, '')
  const weakCard = presentedCard(h, 'Makefile')
  const weakRow = titledRow(h, 'Makefile')
  h.mount()

  // rc.5 renders `[data-chat-flow] code > button[title]` only for an inline-code
  // token its file-mention resolver matched (primitives markdown/render.tsx:343-374).
  // There is no marker that could tell a hypothetical non-file button of that shape
  // apart, so the only negative fixtures are empty and multi-line titles.
  for (const [label, node] of [
    ['empty mention', emptyMention],
    ['multi-line mention', multilineMention],
    ['multi-line inline code', multilineInline.row],
    ['empty inline code', emptyInline.row],
    ['folder chip', folderRef],
    ['plain span title', plain],
    ['presented card without a path shape', weakCard.row],
    ['titled row without an absolute path', weakRow.row],
  ]) {
    assert.equal(node.getAttribute('draggable'), null, label + ' is not offered')
  }
})

// --- Round 2: failure timing and retry (F6, relative refusal) ---------------

test('an early dragstart whose read later fails still reports the failure', async () => {
  const h = createHarness({ readResult: () => ({ ok: false, error: { code: 'workspace-file/not-found' } }) })
  const surface = workspaceRow(h)
  h.mount()

  h.pointerDown(surface.handle)
  const early = h.dragStart(surface.handle)
  assert.equal(early.defaultPrevented, true)
  assert.equal(h.state.started.length, 0)
  assert.equal(h.state.failures, 0, 'the read has not failed yet')

  await h.flush()
  assert.equal(h.state.failures, 1, 'the late failure is reported, not dropped')
  assert.equal(h.state.started.length, 0)
  h.dispose()
})

test('a pending failure is kept for the next dragstart, reported once, and then retried', async () => {
  let fail = true
  const h = createHarness({
    readResult: () => fail
      ? { ok: false, error: { code: 'workspace-file/not-found' } }
      : { ok: true, value: { data: new TextEncoder().encode('ok'), offset: 0, eof: true, absolutePath: FILE } },
  })
  const surface = workspaceRow(h)
  h.mount()

  h.pointerDown(surface.handle)
  h.pointerMove(surface.handle, { buttons: 1 })
  await h.flush()
  assert.equal(h.state.reads.length, 1)
  assert.equal(h.state.failures, 0)

  // A second press before a dragstart must not silently drop the failed attempt.
  h.pointerDown(surface.handle)
  await h.flush()
  assert.equal(h.state.reads.length, 1, 'the pending failure is kept, not silently retried')

  const early = h.dragStart(surface.handle)
  assert.equal(early.defaultPrevented, true)
  assert.equal(h.state.failures, 1)

  fail = false
  h.pointerDown(surface.handle)
  h.pointerMove(surface.handle, { buttons: 1 })
  await h.flush()
  assert.equal(h.state.reads.length, 2, 'after the report, a new press retries')
  h.dragStart(surface.handle)
  assert.equal(h.state.started.length, 1)
  assert.equal(h.state.failures, 1, 'the notice is not repeated')
  h.dispose()
})

test('a relative not-regular-file refusal reports and lets the next press retry', async () => {
  const h = createHarness({ readResult: () => h.notRegularFile('src/folder') })
  const chip = inlineChip(h, 'src/folder')
  h.mount()
  assert.equal(chip.row.getAttribute('draggable'), 'true')

  h.pointerDown(chip.handle)
  h.pointerMove(chip.handle, { buttons: 1 })
  await h.flush()
  assert.equal(h.state.reads.length, 1)
  assert.equal(chip.row.getAttribute('draggable'), 'true', 'a relative path is not remembered as denied')

  const first = h.dragStart(chip.handle)
  assert.equal(first.defaultPrevented, true)
  assert.equal(h.state.failures, 1, 'the relative refusal is reported as a failure')

  h.pointerDown(chip.handle)
  h.pointerMove(chip.handle, { buttons: 1 })
  await h.flush()
  assert.equal(h.state.reads.length, 2, 'the next press reads again instead of reusing an empty gesture')
  h.dispose()
})

test('an early dragstart followed by a relative not-regular-file refusal also retries', async () => {
  const h = createHarness({ readResult: () => h.notRegularFile('src/folder') })
  const chip = mentionChip(h, 'src/folder')
  h.mount()

  h.pointerDown(chip.handle)
  const early = h.dragStart(chip.handle)
  assert.equal(early.defaultPrevented, true)
  await h.flush()
  assert.equal(h.state.failures, 1)

  h.pointerDown(chip.handle)
  h.pointerMove(chip.handle, { buttons: 1 })
  await h.flush()
  assert.equal(h.state.reads.length, 2, 'the gesture was dropped, so the next press retries')
  h.dispose()
})


// --- Round 3: observer coverage, movement threshold, in-flight reads --------

test('the observer filter covers the attributes the rules read and drops unrelated ones', () => {
  const h = createHarness()
  const card = changedFileCard(h)
  const row = titledRow(h, FILE)
  h.mount()

  const filter = h.observer.config.attributeFilter
  for (const name of ['data-files-path', 'data-files-entry', 'data-sidebar-right-session', 'data-conversation-session', 'title', 'aria-describedby']) {
    assert.ok(filter.includes(name), 'observed: ' + name)
  }

  const before = h.observer.delivered
  card.single.setAttribute('aria-label', 'renamed') // not in the filter
  assert.equal(h.observer.delivered, before, 'an unobserved attribute is not delivered')

  row.row.setAttribute('title', OTHER)
  assert.ok(h.observer.delivered > before, 'title is observed')
  h.dispose()
})

test('changing a titled row title re-offers it: an invalid title withdraws the claim, an absolute one restores it', async () => {
  const h = createHarness()
  const surface = titledRow(h, FILE)
  h.mount()
  assert.equal(surface.row.getAttribute('draggable'), 'true')

  surface.row.setAttribute('title', 'not a path')
  assert.equal(surface.row.getAttribute('draggable'), null, 'a title without an absolute path releases the claim')

  surface.row.setAttribute('title', OTHER)
  assert.equal(surface.row.getAttribute('draggable'), 'true', 'a later absolute title is offered again')
  assert.equal(surface.row.getAttribute('data-dragable'), '')

  h.pointerDown(surface.handle)
  h.pointerMove(surface.handle, { buttons: 1 })
  await h.flush()
  assert.equal(h.state.reads.length, 1)
  assert.equal(h.state.reads[0].path, OTHER)
  h.dragStart(surface.handle)
  assert.equal(h.state.started.length, 1)
  assert.equal(h.state.started[0].source.name, 'b.txt')
  h.dispose()
})

test('a denied titled row is offered again once its title names another file', async () => {
  const readResult = (sessionId, path) => path === 'C:/work/folder'
    ? { ok: false, error: { code: 'workspace-file/not-regular-file', path, kind: 'directory' } }
    : { ok: true, value: { data: new TextEncoder().encode('ok'), offset: 0, eof: true, absolutePath: path } }
  const h = createHarness({ readResult })
  const surface = titledRow(h, 'C:/work/folder')
  h.mount()
  assert.equal(surface.row.getAttribute('draggable'), 'true')

  h.pointerDown(surface.handle)
  h.pointerMove(surface.handle, { buttons: 1 })
  await h.flush()
  assert.equal(surface.row.getAttribute('draggable'), null)
  assert.equal(h.clock.pending(), 0)

  // The same DOM node is reused for a regular file: the title change re-offers it.
  surface.row.setAttribute('title', OTHER)
  assert.equal(surface.row.getAttribute('draggable'), 'true', 'a different absolute title is offered')
  h.pointerDown(surface.handle)
  h.pointerMove(surface.handle, { buttons: 1 })
  await h.flush()
  assert.equal(h.state.reads.length, 2)
  assert.equal(h.state.reads[1].path, OTHER)
  h.dragStart(surface.handle)
  assert.equal(h.state.started.length, 1)
  assert.equal(h.state.started[0].source.name, 'b.txt')
  h.dispose()
})

test('changing aria-describedby on a changed-file row switches the path and drops the stale preparation', async () => {
  const h = createHarness()
  const card = changedFileCard(h)
  h.mount()

  h.pointerDown(card.single)
  h.pointerMove(card.single, { buttons: 1 })
  await h.flush()
  assert.equal(h.state.reads[0].path, 'C:/work/a.ts')
  assert.equal(h.state.prepared.length, 1)

  // Point the same button at the other hidden path.
  card.single.setAttribute('aria-describedby', ':r2:-0')
  assert.equal(h.state.released.length, 1, 'the preparation for the old path is released')
  const stale = h.dragStart(card.single)
  assert.equal(stale.defaultPrevented, true)
  assert.equal(h.state.started.length, 0, 'the stale preparation is not started')

  h.pointerDown(card.single)
  h.pointerMove(card.single, { buttons: 1 })
  await h.flush()
  assert.equal(h.state.reads.length, 2)
  assert.equal(h.state.reads[1].path, 'C:/work/b.txt')
  h.dragStart(card.single)
  assert.equal(h.state.started.length, 1)
  assert.equal(h.state.started[0].source.name, 'b.txt')
  h.dispose()
})

test('changing the conversation Session disarms the armed gesture and the next read uses the new Session', async () => {
  const h = createHarness(twoSessions())
  const conversation = h.el('div', { 'data-conversation-session': 's1' })
  h.body.appendChild(conversation)
  const chip = mentionChip(h, 'src/a.ts', conversation)
  h.mount()

  h.pointerDown(chip.handle)
  h.pointerMove(chip.handle, { buttons: 1 })
  await h.flush()
  assert.equal(h.state.reads.length, 1)
  assert.equal(h.state.reads[0].sessionId, 's1')
  assert.equal(h.state.prepared.length, 1)

  conversation.setAttribute('data-conversation-session', 's2')
  assert.equal(h.state.released.length, 1, 'the s1 preparation is released')
  const stale = h.dragStart(chip.handle)
  assert.equal(stale.defaultPrevented, true)
  assert.equal(h.state.started.length, 0)

  h.pointerDown(chip.handle)
  h.pointerMove(chip.handle, { buttons: 1 })
  await h.flush()
  assert.deepEqual(h.state.stats.map(s => s.sessionId), ['s1', 's2'])
  assert.equal(h.state.reads.length, 2)
  assert.equal(h.state.reads[1].sessionId, 's2')
  assert.equal(h.state.reads[1].path, 'C:/w2/src/a.ts')
  h.dragStart(chip.handle)
  assert.equal(h.state.started.length, 1)
  h.dispose()
})

test('pointer jitter within DRAG_SLOP_PX does not read; crossing the threshold does', async () => {
  const h = createHarness()
  const surface = workspaceRow(h)
  h.mount()

  h.pointerDown(surface.handle, { clientX: 100, clientY: 100 })
  h.pointerMove(surface.handle, { clientX: 102, clientY: 101 }) // ~2.24 px
  await h.flush()
  assert.equal(h.state.reads.length, 0, 'jitter inside the slop is not a drag')

  h.pointerMove(surface.handle, { clientX: 103, clientY: 101 }) // ~3.16 px
  await h.flush()
  assert.equal(h.state.reads.length, 1, 'crossing the slop starts the read')

  h.clock.advance(200)
  await h.flush()
  assert.equal(h.state.reads.length, 1, 'the hold timer was cancelled by the read')
  h.dispose()
})

test('a jittery click released before the threshold reads nothing; holding still still reads after the hold delay', async () => {
  const h = createHarness()
  const surface = workspaceRow(h)
  h.mount()

  h.pointerDown(surface.handle, { clientX: 200, clientY: 200 })
  h.pointerMove(surface.handle, { clientX: 201, clientY: 201 }) // ~1.41 px
  await h.flush()
  assert.equal(h.state.reads.length, 0)
  h.pointerUp(surface.handle)
  h.clock.advance(500)
  await h.flush()
  assert.equal(h.state.reads.length, 0, 'a jittery click released before the threshold reads nothing')
  h.pointerMove(surface.handle, { clientX: 210, clientY: 210 })
  await h.flush()
  assert.equal(h.state.reads.length, 0, 'a released press cannot be resumed by a move')

  h.pointerDown(surface.handle, { clientX: 200, clientY: 200 })
  h.clock.advance(100)
  await h.flush()
  assert.equal(h.state.reads.length, 1, 'holding still still starts the read after the hold delay')
  h.dispose()
})

test('only the pressing primary pointer advances the movement threshold', async () => {
  const h = createHarness()
  const surface = workspaceRow(h)
  h.mount()

  h.pointerDown(surface.handle, { clientX: 50, clientY: 50, pointerId: 7 })
  h.pointerMove(surface.handle, { clientX: 80, clientY: 50, pointerId: 8 })
  await h.flush()
  assert.equal(h.state.reads.length, 0, 'another pointer is ignored')
  h.pointerMove(surface.handle, { clientX: 80, clientY: 50, pointerId: 7, isPrimary: false })
  await h.flush()
  assert.equal(h.state.reads.length, 0, 'a non-primary pointer is ignored')
  h.pointerMove(surface.handle, { clientX: 50, clientY: 50, pointerId: 7 })
  await h.flush()
  assert.equal(h.state.reads.length, 0, 'still within the slop')
  h.pointerMove(surface.handle, { clientX: 54, clientY: 50, pointerId: 7 })
  await h.flush()
  assert.equal(h.state.reads.length, 1)
  h.dispose()
})

test('an in-flight read whose row title changed while pending never prepares or delivers the old file', async () => {
  const h = createHarness({ holdReads: true })
  const surface = titledRow(h, FILE)
  h.mount()

  h.pointerDown(surface.handle)
  h.pointerMove(surface.handle, { buttons: 1 })
  await h.flush()
  assert.equal(h.state.reads.length, 1)
  assert.equal(h.pendingReadCount(), 1)

  surface.row.setAttribute('title', OTHER) // the observer revalidates and disarms

  h.resolveRead(0, { ok: true, value: { data: new TextEncoder().encode('old'), offset: 0, eof: true, absolutePath: FILE } })
  await h.flush()
  assert.equal(h.state.prepared.length, 0, 'the stale read never reaches prepare()')
  const stale = h.dragStart(surface.handle)
  assert.equal(stale.defaultPrevented, true)
  assert.equal(h.state.started.length, 0)
  assert.equal(h.state.failures, 0)

  h.pointerDown(surface.handle)
  h.pointerMove(surface.handle, { buttons: 1 })
  await h.flush()
  assert.equal(h.state.reads.length, 2)
  assert.equal(h.state.reads[1].path, OTHER)
  assert.equal(h.pendingReadCount(), 2)
  h.resolveRead(1, { ok: true, value: { data: new TextEncoder().encode('new'), offset: 0, eof: true, absolutePath: OTHER } })
  await h.flush()
  assert.equal(h.state.prepared.length, 1)
  h.dragStart(surface.handle)
  assert.equal(h.state.started.length, 1)
  assert.equal(h.state.started[0].source.name, 'b.txt')
  h.dispose()
})

test('an in-flight anchored read whose Session changed while pending is discarded and re-read in the new Session', async () => {
  const h = createHarness({ ...twoSessions(), holdReads: true })
  const conversation = h.el('div', { 'data-conversation-session': 's1' })
  h.body.appendChild(conversation)
  const chip = mentionChip(h, 'src/a.ts', conversation)
  h.mount()

  h.pointerDown(chip.handle)
  h.pointerMove(chip.handle, { buttons: 1 })
  await h.flush()
  assert.deepEqual(h.state.stats.map(s => s.sessionId), ['s1'])
  assert.equal(h.state.reads.length, 1)
  assert.equal(h.pendingReadCount(), 1)

  conversation.setAttribute('data-conversation-session', 's2')

  h.resolveRead(0, { ok: true, value: { data: new TextEncoder().encode('s1 file'), offset: 0, eof: true, absolutePath: 'C:/w1/src/a.ts' } })
  await h.flush()
  assert.equal(h.state.prepared.length, 0, 'the s1 read never reaches prepare()')

  h.pointerDown(chip.handle)
  h.pointerMove(chip.handle, { buttons: 1 })
  await h.flush()
  assert.deepEqual(h.state.stats.map(s => s.sessionId), ['s1', 's2'])
  assert.equal(h.state.reads.length, 2)
  assert.equal(h.state.reads[1].sessionId, 's2')
  assert.equal(h.pendingReadCount(), 2)
  h.resolveRead(1, { ok: true, value: { data: new TextEncoder().encode('s2 file'), offset: 0, eof: true, absolutePath: 'C:/w2/src/a.ts' } })
  await h.flush()
  assert.equal(h.state.prepared.length, 1)
  h.dragStart(chip.handle)
  assert.equal(h.state.started.length, 1)
  assert.equal(h.state.started[0].source.name, 'a.ts')
  h.dispose()
})