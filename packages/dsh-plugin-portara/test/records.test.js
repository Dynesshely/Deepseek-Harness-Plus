import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { createRecordWriter, sessionModuleCandidates } from '../src/host/records.js'

/**
 * Build a fake host installation containing the requested Session packages.
 * @param {Record<string, string>} packages - package name → lib/index.js source.
 * @returns {{ dir: string, ctx: object }} profile and a context anchored there.
 */
function hostFixture(packages) {
  const dir = mkdtempSync(join(tmpdir(), 'portara-records-'))
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'portara-test-profile', private: true }))
  for (const [name, source] of Object.entries(packages)) {
    const packageDir = join(dir, 'node_modules', '@deepseek-ai', name.split('/').pop())
    mkdirSync(join(packageDir, 'lib'), { recursive: true })
    writeFileSync(join(packageDir, 'package.json'), JSON.stringify({ name, type: 'module', main: './lib/index.js' }))
    writeFileSync(join(packageDir, 'lib', 'index.js'), source)
  }
  return {
    dir,
    ctx: { baseUrl: pathToFileURL(join(dir, 'cordis.yml')).href },
  }
}

const WRITER = [
  'export function appendPluginRecord(session, type, data) {',
  '  session.appended.push({ type, data })',
  '}',
].join('\n')

test('candidates probe dsh-session-store before the legacy dsh-session package', () => {
  const { dir, ctx } = hostFixture({
    '@deepseek-ai/dsh-session': 'export const Session = class Session {}\n',
    '@deepseek-ai/dsh-session-store': WRITER,
  })
  try {
    const urls = sessionModuleCandidates(ctx)
    const store = urls.find(url => url.includes('dsh-session-store/lib/index.js'))
    const legacy = urls.find(url => url.endsWith('dsh-session/lib/index.js'))
    assert.ok(store, 'the 0.3 runtime package is a candidate')
    assert.ok(legacy, 'the legacy package is still a candidate')
    assert.ok(urls.indexOf(store) < urls.indexOf(legacy), 'the runtime package is probed first')
    assert.equal(fileURLToPath(store).endsWith(join('@deepseek-ai', 'dsh-session-store', 'lib', 'index.js')), true)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('the record writer uses dsh-session-store when dsh-session no longer exports the writer (0.3.x)', async () => {
  const { dir, ctx } = hostFixture({
    '@deepseek-ai/dsh-session': 'export const Session = class Session {}\n',
    '@deepseek-ai/dsh-session-store': WRITER,
  })
  try {
    const writer = createRecordWriter(ctx, { signal: new AbortController().signal })
    const session = { appended: [] }
    assert.equal(await writer.append(session, 'plugin:portara/route', { turn: 1 }), true)
    assert.deepEqual(session.appended, [{ type: 'plugin:portara/route', data: { turn: 1 } }])
    // The resolved writer is pinned, so later records do not re-probe.
    assert.equal(await writer.append(session, 'plugin:portara/route', { turn: 2 }), true)
    assert.equal(session.appended.length, 2)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('the record writer still resolves dsh-session on pre-0.3 hosts', async () => {
  const { dir, ctx } = hostFixture({
    '@deepseek-ai/dsh-session': WRITER,
  })
  try {
    const writer = createRecordWriter(ctx, { signal: new AbortController().signal })
    const session = { appended: [] }
    assert.equal(await writer.append(session, 'plugin:portara/route', { turn: 3 }), true)
    assert.equal(session.appended[0].data.turn, 3)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('the record writer falls through a candidate that rejects the session brand', async () => {
  const { dir, ctx } = hostFixture({
    '@deepseek-ai/dsh-session-store': 'export function appendPluginRecord() { throw new TypeError("foreign Session copy") }\n',
    '@deepseek-ai/dsh-session': WRITER,
  })
  try {
    const writer = createRecordWriter(ctx, { signal: new AbortController().signal })
    const session = { appended: [] }
    assert.equal(await writer.append(session, 'plugin:portara/route', { turn: 4 }), true)
    assert.equal(session.appended.length, 1)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('a host whose packages expose no writer still fails silently', async () => {
  const { dir, ctx } = hostFixture({
    '@deepseek-ai/dsh-session': 'export const Session = class Session {}\n',
    '@deepseek-ai/dsh-session-store': 'export const Session = class Session {}\n',
  })
  try {
    const writer = createRecordWriter(ctx, { signal: new AbortController().signal })
    const session = { appended: [] }
    assert.equal(await writer.append(session, 'plugin:portara/route', { turn: 5 }), false)
    assert.equal(session.appended.length, 0)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
