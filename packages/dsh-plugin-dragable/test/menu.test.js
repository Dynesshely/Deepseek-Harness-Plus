import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createHarness } from './dom-harness.js'

const ROUTE = 'api/dragable.copy-file'
const TARGET = { sessionId: 's1', path: 'src/a.ts' }

/** A fresh signal for one resolve call. */
function signal() { return new AbortController().signal }

test('registers the dragable.file provider and its zh/en dictionary', () => {
  const h = createHarness()
  h.mount()
  assert.equal(h.state.menuContributions.length, 1)
  const c = h.state.menuContributions[0]
  assert.equal(c.id, 'dragable.file')
  assert.equal(c.target, 'file')
  assert.equal(c.order, 150)
  assert.equal(typeof c.resolve, 'function')

  const reg = h.state.localeRegistrations.find(r => r.ns === 'dragable')
  assert.ok(reg)
  assert.deepEqual(reg.dicts.zh, {
    'menu.copyFile': '复制文件',
    'menu.copyFileFailed': '无法复制文件，请重试',
    'menu.copiedFile': '已复制文件',
  })
  assert.deepEqual(reg.dicts.en, {
    'menu.copyFile': 'Copy file',
    'menu.copyFileFailed': 'Could not copy the file. Try again.',
    'menu.copiedFile': 'File copied',
  })

  h.dispose()
  assert.deepEqual(h.state.menuUnregistered, ['dragable.file'])
  assert.deepEqual(h.state.localeUnregistered, ['dragable'])
})

test('resolve asks the Host with GET and returns no actions when copy is unsupported', async () => {
  const h = createHarness()
  h.setFetch(() => Promise.resolve(h.response({ supported: false })))
  h.mount()
  const actions = await h.state.menuContributions[0].resolve(TARGET, signal())
  assert.deepEqual(actions, [])
  assert.equal(h.state.fetches.length, 1)
  assert.equal(h.state.fetches[0].url, ROUTE)
  assert.equal(h.state.fetches[0].method, 'GET')
  assert.equal(h.state.fetches[0].signal.aborted, false)
  h.dispose()
})

test('resolve returns no actions when the Host probe fails or answers something else', async () => {
  const answers = [
    () => Promise.resolve({ ok: false, status: 500, json: async () => ({ supported: true }) }),
    () => Promise.reject(new Error('offline')),
    () => Promise.resolve({ ok: true, status: 200, json: async () => ({ supported: 'yes' }) }),
    () => Promise.resolve({ ok: true, status: 200, json: async () => null }),
  ]
  for (const fetchImpl of answers) {
    const h = createHarness()
    h.setFetch(fetchImpl)
    h.mount()
    const actions = await h.state.menuContributions[0].resolve(TARGET, signal())
    assert.deepEqual(actions, [])
    h.dispose()
  }
})

test('resolve returns the copyFile action with localized labels when supported', async () => {
  const h = createHarness()
  h.setFetch(() => Promise.resolve(h.response({ supported: true })))
  h.mount()
  const c = h.state.menuContributions[0]

  h.state.locale = 'zh'
  let actions = await c.resolve(TARGET, signal())
  assert.equal(actions.length, 1)
  assert.equal(actions[0].id, 'copyFile')
  assert.deepEqual(actions[0].icon, { key: 'open-in-app.copy' }, 'reuses the copy-file-path icon')
  assert.equal(actions[0].label, '复制文件')
  assert.equal(actions[0].failureLabel, '无法复制文件，请重试')
  assert.equal(typeof actions[0].run, 'function')

  h.state.locale = 'en'
  actions = await c.resolve(TARGET, signal())
  assert.equal(actions[0].label, 'Copy file')
  assert.equal(actions[0].failureLabel, 'Could not copy the file. Try again.')
  h.dispose()
})

test('run POSTs the captured target and notifies success', async () => {
  const h = createHarness()
  h.setFetch((url, init) => {
    if ((init?.method ?? 'GET') === 'GET') return Promise.resolve(h.response({ supported: true }))
    return Promise.resolve(h.response(undefined, 204))
  })
  h.mount()
  const actions = await h.state.menuContributions[0].resolve(TARGET, signal())
  await actions[0].run()

  const post = h.state.fetches.find(f => f.method === 'POST')
  assert.ok(post)
  assert.equal(post.url, ROUTE)
  assert.equal(post.body, JSON.stringify(TARGET))
  assert.equal(post.headers['content-type'], 'application/json')
  assert.deepEqual(h.state.notices, [{ text: '已复制文件', success: true }])
  h.dispose()
})

test('run strips a leading root slash before a Windows drive letter', async () => {
  const h = createHarness()
  h.setFetch((url, init) => {
    if ((init?.method ?? 'GET') === 'GET') return Promise.resolve(h.response({ supported: true }))
    return Promise.resolve(h.response(undefined, 204))
  })
  h.mount()
  const target = { sessionId: 's1', path: '/D:/Projects/Crequency/Portara/desktop/dist/windows/Portara-Setup-0.6.13-x64.exe' }
  const actions = await h.state.menuContributions[0].resolve(target, signal())
  await actions[0].run()
  const post = h.state.fetches.find(f => f.method === 'POST')
  assert.ok(post)
  assert.deepEqual(JSON.parse(post.body), {
    sessionId: 's1',
    path: 'D:/Projects/Crequency/Portara/desktop/dist/windows/Portara-Setup-0.6.13-x64.exe',
  })
  h.dispose()
})

test('run rejects on a non-2xx response and does not notify success', async () => {
  for (const status of [400, 409, 500, 501]) {
    const h = createHarness()
    h.setFetch((url, init) => {
      if ((init?.method ?? 'GET') === 'GET') return Promise.resolve(h.response({ supported: true }))
      return Promise.resolve(h.response(undefined, status))
    })
    h.mount()
    const actions = await h.state.menuContributions[0].resolve(TARGET, signal())
    await assert.rejects(() => actions[0].run())
    assert.equal(h.state.notices.length, 0, 'status ' + status)
    h.dispose()
  }
})

test('the action run still works after the menu aborts the resolve signal', async () => {
  const h = createHarness()
  h.setFetch((url, init) => {
    if ((init?.method ?? 'GET') === 'GET') return Promise.resolve(h.response({ supported: true }))
    return Promise.resolve(h.response(undefined, 204))
  })
  h.mount()
  const controller = new AbortController()
  const actions = await h.state.menuContributions[0].resolve(TARGET, controller.signal)
  controller.abort()
  await actions[0].run()
  assert.equal(h.state.fetches.filter(f => f.method === 'POST').length, 1)
  assert.equal(h.state.notices.length, 1)
  h.dispose()
})

test('an already-aborted resolve signal yields no actions', async () => {
  const h = createHarness()
  h.setFetch(() => Promise.resolve(h.response({ supported: true })))
  h.mount()
  const controller = new AbortController()
  controller.abort()
  const actions = await h.state.menuContributions[0].resolve(TARGET, controller.signal)
  assert.deepEqual(actions, [])
  assert.equal(h.state.fetches.at(-1).signal.aborted, true)
  h.dispose()
})

test('dispose unregisters the provider and aborts its menu requests', async () => {
  const h = createHarness()
  h.setFetch(() => Promise.resolve(h.response({ supported: true })))
  h.mount()
  const c = h.state.menuContributions[0]
  h.dispose()
  assert.deepEqual(h.state.menuUnregistered, ['dragable.file'])
  assert.deepEqual(h.state.localeUnregistered, ['dragable'])

  const actions = await c.resolve(TARGET, signal())
  assert.deepEqual(actions, [])
  assert.equal(h.state.fetches.at(-1).signal.aborted, true)
})