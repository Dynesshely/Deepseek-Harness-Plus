import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  COPY_FILE_ROUTE, apply, copyFileToClipboard, createCopyFileHandler, inject, isCopyFileSupported, isWithinWorkspace,
} from '../copy-file.js'
import * as entry from '../index.js'

const ROUTE_URL = 'http://localhost/api/dragable.copy-file'

/** Host dependencies with spies; copyFile never touches the real clipboard. */
function makeDeps(overrides = {}) {
  const calls = { scopeOf: [], stat: [], copy: [], copySignals: [] }
  const workspaceFiles = {
    async scopeOf(sessionId, signal) {
      calls.scopeOf.push({ sessionId, signal })
      return { sessionId, workspaceRoot: 'C:/work' }
    },
    async stat(scope, path, signal) {
      calls.stat.push({ scope, path, signal })
      return { absolutePath: 'C:/work/' + path, version: 'v1', bytes: 1 }
    },
  }
  const desktopFiles = { hostDesktop: () => ({ name: 'test-host', available: true, fileManager: 'explorer' }) }
  const deps = {
    platform: 'win32',
    workspaceFiles,
    desktopFiles,
    copyFile: async (absolutePath, signal) => { calls.copy.push(absolutePath); calls.copySignals.push(signal) },
    ...overrides,
  }
  return { deps, calls }
}

/** A POST Request carrying a JSON body (a string is sent verbatim). */
function post(body, init = {}) {
  return new Request(ROUTE_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
    ...init,
  })
}

test('host exports the route, inject list and apply through index.js', () => {
  assert.equal(COPY_FILE_ROUTE, '/api/dragable.copy-file')
  assert.deepEqual(inject, ['connection', 'workspaceFiles', 'desktopFiles'])
  assert.equal(entry.apply, apply)
  assert.deepEqual(entry.inject, inject)
})

test('isCopyFileSupported is true only on Windows with an available Host desktop', () => {
  const desktop = (available) => ({ hostDesktop: () => ({ available }) })
  assert.equal(isCopyFileSupported({ platform: 'win32', desktopFiles: desktop(true) }), true)
  assert.equal(isCopyFileSupported({ platform: 'win32', desktopFiles: desktop(false) }), false)
  assert.equal(isCopyFileSupported({ platform: 'linux', desktopFiles: desktop(true) }), false)
  assert.equal(isCopyFileSupported({ platform: 'darwin', desktopFiles: desktop(true) }), false)
  assert.equal(isCopyFileSupported({ platform: 'win32', desktopFiles: { hostDesktop: () => { throw new Error('no desktop') } } }), false)
  assert.equal(isCopyFileSupported({ platform: 'win32', desktopFiles: desktop('yes') }), false)
})

test('GET reports supported without touching the workspace or the clipboard', async () => {
  const { deps, calls } = makeDeps()
  const handle = createCopyFileHandler(deps)
  const res = await handle(new Request(ROUTE_URL))
  assert.equal(res.status, 200)
  assert.equal(res.headers.get('cache-control'), 'no-store')
  assert.deepEqual(await res.json(), { supported: true })
  assert.equal(calls.scopeOf.length + calls.stat.length + calls.copy.length, 0)

  const linux = createCopyFileHandler({ ...deps, platform: 'linux' })
  assert.deepEqual(await (await linux(new Request(ROUTE_URL))).json(), { supported: false })
  const noDesktop = createCopyFileHandler({ ...deps, desktopFiles: { hostDesktop: () => ({ available: false }) } })
  assert.deepEqual(await (await noDesktop(new Request(ROUTE_URL))).json(), { supported: false })
})

test('POST resolves the Session, stats the path, and copies the stat absolutePath', async () => {
  const { deps, calls } = makeDeps()
  const real = 'C:/work/real/from-stat/a.ts'
  deps.workspaceFiles.stat = async (scope, path, signal) => {
    calls.stat.push({ scope, path, signal })
    return { absolutePath: real, version: 'v1', bytes: 1 }
  }
  const handle = createCopyFileHandler(deps)
  const request = post({ sessionId: 's1', path: 'C:/renderer/said/this.ts' })
  const signal = request.signal
  const res = await handle(request)
  assert.equal(res.status, 204)
  assert.equal(await res.text(), '')
  assert.deepEqual(calls.scopeOf.map(c => c.sessionId), ['s1'])
  assert.equal(calls.scopeOf[0].signal, signal)
  assert.equal(calls.stat.length, 1)
  assert.deepEqual(calls.stat[0].scope, { sessionId: 's1', workspaceRoot: 'C:/work' })
  assert.equal(calls.stat[0].path, 'C:/renderer/said/this.ts')
  assert.equal(calls.stat[0].signal, signal)
  assert.deepEqual(calls.copy, [real], 'the stat result, not the renderer path, reaches the clipboard')
  assert.equal(calls.copySignals[0], signal, 'the request signal reaches copyFile for cancellation')
})

test('POST strips a leading root slash before a Windows drive letter', async () => {
  const { deps, calls } = makeDeps()
  const real = 'D:/Projects/Crequency/Portara/desktop/dist/windows/Portara-Setup-0.6.13-x64.exe'
  deps.workspaceFiles = {
    async scopeOf(sessionId) { calls.scopeOf.push({ sessionId }); return { sessionId, workspaceRoot: 'D:/Projects/Crequency' } },
    async stat(scope, path, signal) {
      calls.stat.push({ scope, path, signal })
      return { absolutePath: real, version: 'v1', bytes: 1 }
    },
  }
  const res = await createCopyFileHandler(deps)(post({ sessionId: 's1', path: '/' + real }))
  assert.equal(res.status, 204)
  assert.equal(calls.stat[0].path, real)
  assert.deepEqual(calls.copy, [real])
})

test('POST refuses a stat result outside the Session workspace with 403 and never copies it', async () => {
  for (const outside of ['C:/other/a.ts', 'C:/work/../other/a.ts', 'C:/work', 'D:/work/a.ts']) {
    const { deps, calls } = makeDeps()
    deps.workspaceFiles.stat = async () => ({ absolutePath: outside, version: 'v1', bytes: 1 })
    const res = await createCopyFileHandler(deps)(post({ sessionId: 's1', path: 'a.ts' }))
    assert.equal(res.status, 403, outside)
    assert.equal(calls.copy.length, 0, outside)
    assert.equal(calls.copySignals.length, 0, outside)
  }
})

test('isWithinWorkspace accepts only paths strictly below the root, with Windows case and separators', () => {
  assert.equal(isWithinWorkspace('C:/work', 'C:/work/a.ts'), true)
  assert.equal(isWithinWorkspace('C:/work', 'C:/work/sub/a.ts'), true)
  assert.equal(isWithinWorkspace('C:/work', 'C:/work/..foo'), true)
  assert.equal(isWithinWorkspace('C:/Work', 'c:\\work\\a.ts'), true, 'case-insensitive')
  assert.equal(isWithinWorkspace('C:\\work\\', 'C:/work/sub\\a.ts'), true, 'mixed separators and trailing root slash')
  assert.equal(isWithinWorkspace('C:/work', 'C:/work'), false, 'the root itself is not a file inside it')
  assert.equal(isWithinWorkspace('C:/work', 'C:/workspace/a.ts'), false, 'a shared prefix is not containment')
  assert.equal(isWithinWorkspace('C:/work', 'C:/work/../other/a.ts'), false, 'dot-dot escape')
  assert.equal(isWithinWorkspace('C:/work', 'C:/work/sub/../../other'), false, 'nested dot-dot escape')
  assert.equal(isWithinWorkspace('C:/work', 'C:/work/..'), false)
  assert.equal(isWithinWorkspace('C:/work', 'D:/work/a.ts'), false, 'another drive')
  assert.equal(isWithinWorkspace('C:/work', 'a.ts'), false, 'relative target')
  assert.equal(isWithinWorkspace('', 'C:/work/a.ts'), false)
  assert.equal(isWithinWorkspace('C:/work', ''), false)
})

test('POST rejects invalid JSON and missing or non-string fields with 400', async () => {
  const { deps, calls } = makeDeps()
  const handle = createCopyFileHandler(deps)
  const bad = [
    '{not json',
    'null',
    '[]',
    '{}',
    JSON.stringify({ sessionId: 's1' }),
    JSON.stringify({ path: 'a.ts' }),
    JSON.stringify({ sessionId: '', path: 'a.ts' }),
    JSON.stringify({ sessionId: 's1', path: '' }),
    JSON.stringify({ sessionId: 1, path: 'a.ts' }),
    JSON.stringify({ sessionId: 's1', path: 42 }),
  ]
  for (const body of bad) {
    const res = await handle(post(body))
    assert.equal(res.status, 400, body)
  }
  assert.equal(calls.scopeOf.length, 0)
  assert.equal(calls.stat.length, 0)
  assert.equal(calls.copy.length, 0)
})

test('POST returns 404 when the Session has no workspace scope', async () => {
  const { deps, calls } = makeDeps()
  deps.workspaceFiles.scopeOf = async () => undefined
  const handle = createCopyFileHandler(deps)
  const res = await handle(post({ sessionId: 'missing', path: 'a.ts' }))
  assert.equal(res.status, 404)
  assert.equal(calls.stat.length, 0)
  assert.equal(calls.copy.length, 0)
})

test('POST maps a missing or non-regular file to 404 and other stat failures to 500', async () => {
  for (const [code, expected] of [
    ['workspace-file/not-found', 404],
    ['workspace-file/not-regular-file', 404],
    ['session/not-found', 404],
    ['workspace-file/too-large', 500],
    [undefined, 500],
  ]) {
    const { deps, calls } = makeDeps()
    deps.workspaceFiles.stat = async () => {
      const error = new Error('stat failed')
      if (code !== undefined) error.code = code
      throw error
    }
    const handle = createCopyFileHandler(deps)
    const res = await handle(post({ sessionId: 's1', path: 'a.ts' }))
    assert.equal(res.status, expected, String(code))
    assert.equal(calls.copy.length, 0)
  }
})

test('POST answers 501 off Windows and 409 when the Host desktop is unavailable', async () => {
  const linux = makeDeps({ platform: 'linux' })
  const resLinux = await createCopyFileHandler(linux.deps)(post({ sessionId: 's1', path: 'a.ts' }))
  assert.equal(resLinux.status, 501)
  assert.equal(linux.calls.scopeOf.length, 0)

  const noDesktop = makeDeps({ desktopFiles: { hostDesktop: () => ({ available: false }) } })
  const resNoDesktop = await createCopyFileHandler(noDesktop.deps)(post({ sessionId: 's1', path: 'a.ts' }))
  assert.equal(resNoDesktop.status, 409)
  assert.equal(noDesktop.calls.scopeOf.length, 0)
  assert.equal(noDesktop.calls.copy.length, 0)
})

test('POST returns 500 when the clipboard write fails and never reports success', async () => {
  const { deps } = makeDeps({ copyFile: async () => { throw new Error('powershell failed') } })
  const res = await createCopyFileHandler(deps)(post({ sessionId: 's1', path: 'a.ts' }))
  assert.equal(res.status, 500)
})

test('an unsupported method is refused with 405', async () => {
  const { deps } = makeDeps()
  const res = await createCopyFileHandler(deps)(new Request(ROUTE_URL, { method: 'PUT' }))
  assert.equal(res.status, 405)
})

test('apply registers the exact authenticated route with buffered bodies', async () => {
  const { deps } = makeDeps()
  const routes = []
  const ctx = {
    connection: { fetch: { register(route) { routes.push(route); return async () => {} } } },
    workspaceFiles: deps.workspaceFiles,
    desktopFiles: deps.desktopFiles,
  }
  apply(ctx)
  assert.equal(routes.length, 1)
  assert.equal(routes[0].path, '/api/dragable.copy-file')
  assert.deepEqual(routes[0].methods, ['GET', 'POST'])
  assert.equal(routes[0].requestBody, 'buffered')
  const res = await routes[0].fetch(new Request(ROUTE_URL))
  assert.deepEqual(await res.json(), { supported: process.platform === 'win32' })
})

test('copyFileToClipboard runs Windows PowerShell 5.1 with the path only in the environment', async () => {
  const calls = []
  const execFile = async (file, args, options) => { calls.push({ file, args, options }); return { stdout: '', stderr: '' } }
  const tricky = "C:/work/quote ' $x `y` $(calc).txt"
  await copyFileToClipboard(tricky, { platform: 'win32', execFile, powershell: 'C:/fake/powershell.exe' })
  assert.equal(calls.length, 1)
  assert.equal(calls[0].file, 'C:/fake/powershell.exe')
  assert.deepEqual(calls[0].args.slice(0, 4), ['-NoProfile', '-NonInteractive', '-STA', '-Command'])
  assert.equal(calls[0].args.length, 5)
  assert.match(calls[0].args[4], /Set-Clipboard -LiteralPath \$env:DSH_DRAGABLE_COPY_PATH/)
  assert.equal(calls[0].args.join(' ').includes('$(calc)'), false, 'the path never enters the command line')
  assert.equal(calls[0].options.env.DSH_DRAGABLE_COPY_PATH, tricky)
  assert.equal(calls[0].options.windowsHide, true)
  assert.equal(calls[0].options.timeout, 15_000)
  assert.ok(calls[0].options.maxBuffer <= 64 * 1024)
  assert.equal('signal' in calls[0].options, false, 'no signal option when none was given')
})

test('copyFileToClipboard forwards an AbortSignal to execFile', async () => {
  let seen
  const controller = new AbortController()
  await copyFileToClipboard('C:/work/a.txt', {
    platform: 'win32',
    signal: controller.signal,
    execFile: async (_file, _args, options) => { seen = options.signal },
  })
  assert.equal(seen, controller.signal)
})

test('copyFileToClipboard names Windows PowerShell 5.1 explicitly', async () => {
  let file
  await copyFileToClipboard('C:/work/a.txt', { platform: 'win32', execFile: async (f) => { file = f } })
  assert.match(file, /System32[\\/]WindowsPowerShell[\\/]v1\.0[\\/]powershell\.exe$/i)
})

test('copyFileToClipboard refuses non-Windows platforms and empty paths without spawning', async () => {
  let called = 0
  const execFile = async () => { called += 1 }
  await assert.rejects(() => copyFileToClipboard('C:/work/a.txt', { platform: 'linux', execFile }), /unsupported-platform/)
  await assert.rejects(() => copyFileToClipboard('', { platform: 'win32', execFile }), /empty-path/)
  assert.equal(called, 0)
})

test('copyFileToClipboard propagates a PowerShell failure', async () => {
  await assert.rejects(
    () => copyFileToClipboard('C:/work/a.txt', { platform: 'win32', execFile: async () => { throw new Error('exit 1') } }),
    /exit 1/,
  )
})