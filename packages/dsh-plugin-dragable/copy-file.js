/**
 * Host half of the "copy file" context-menu action.
 *
 * A browser cannot put a real file on the Windows clipboard, so this route does
 * it on the Host: the renderer names a Session and a path, the Host resolves
 * that path through the Session's workspace scope, and only the resulting
 * absolute path is handed to Windows PowerShell's Set-Clipboard. The route is
 * registered in Connection's authenticated fetch registry, so only the owner
 * peer reaches it.
 */
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { join, win32 as pathWin32 } from 'node:path'

/** Exact authenticated route; the browser calls it without the leading slash. */
export const COPY_FILE_ROUTE = '/api/dragable.copy-file'

/** Host services this plugin cannot run without. */
export const inject = ['connection', 'workspaceFiles', 'desktopFiles']

const execFileAsync = promisify(execFile)

/** How long one clipboard write may take before it is abandoned. */
const COPY_TIMEOUT_MS = 15_000
/** PowerShell writes nothing useful to stdout; keep a small bound anyway. */
const COPY_MAX_BUFFER = 64 * 1024

/**
 * The absolute path of Windows PowerShell 5.1. Naming it explicitly keeps PATH
 * from choosing another program, and 5.1 is the version that ships the
 * `Set-Clipboard -LiteralPath` parameter.
 * @returns {string} the executable path.
 */
function windowsPowerShell() {
  const root = process.env.SystemRoot ?? process.env.windir ?? 'C:\\Windows'
  return join(root, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
}

/**
 * Put one absolute file path on the Windows clipboard as a file drop list.
 * The path travels in an environment variable and is read with -LiteralPath, so
 * quotes, `$`, backticks and other PowerShell syntax in a file name are data.
 * @param {string} absolutePath - the verified Host path of a regular file.
 * @param {{ platform?: string, execFile?: Function, powershell?: string, signal?: AbortSignal }} [options] - test seams and cancellation.
 * @returns {Promise<void>} resolves after PowerShell accepted the copy.
 */
export async function copyFileToClipboard(absolutePath, options = {}) {
  if (typeof absolutePath !== 'string' || absolutePath.length === 0) throw new Error('copy-file/empty-path')
  const platform = options.platform ?? process.platform
  if (platform !== 'win32') throw new Error('copy-file/unsupported-platform')
  const run = options.execFile ?? execFileAsync
  const powershell = options.powershell ?? windowsPowerShell()
  await run(
    powershell,
    [
      '-NoProfile', '-NonInteractive', '-STA', '-Command',
      "$ErrorActionPreference='Stop'; Set-Clipboard -LiteralPath $env:DSH_DRAGABLE_COPY_PATH",
    ],
    {
      env: { ...process.env, DSH_DRAGABLE_COPY_PATH: absolutePath },
      windowsHide: true,
      timeout: COPY_TIMEOUT_MS,
      maxBuffer: COPY_MAX_BUFFER,
      ...(options.signal === undefined ? {} : { signal: options.signal }),
    },
  )
}

/**
 * Whether this Host can copy a real file: Windows and an available Host desktop.
 * @param {{ platform?: string, desktopFiles?: { hostDesktop: () => { available?: boolean } } }} deps - Host facts.
 * @returns {boolean} true only on a Windows Host whose desktop is available.
 */
export function isCopyFileSupported(deps) {
  const platform = deps.platform ?? process.platform
  if (platform !== 'win32') return false
  try {
    return deps.desktopFiles.hostDesktop().available === true
  } catch {
    return false
  }
}

/**
 * Whether a verified absolute path is a file inside the Session's workspace root.
 * Windows paths compare case-insensitively and accept either separator; the root
 * itself, a sibling sharing its prefix, another drive and any `..` escape are
 * refused. The workspace API allows absolute paths outside the workspace, so this
 * check is what keeps the clipboard action inside the Session's files.
 * @param {string} root - the Session workspace root.
 * @param {string} target - the absolute path returned by stat.
 * @returns {boolean} true only for a path strictly below root.
 */
export function isWithinWorkspace(root, target) {
  if (typeof root !== 'string' || root.length === 0 || typeof target !== 'string' || target.length === 0) return false
  if (!pathWin32.isAbsolute(root) || !pathWin32.isAbsolute(target)) return false
  const rel = pathWin32.relative(root, target)
  if (rel === '') return false
  if (rel === '..' || rel.startsWith('..' + pathWin32.sep) || pathWin32.isAbsolute(rel)) return false
  return true
}

/**
 * Remove a Markdown/URL-style root slash before a Windows drive letter.
 * `/D:/dir/file.exe` is not readable as a drive path on Windows; strip the slash
 * before the workspace lookup. Ordinary POSIX and UNC spellings are untouched.
 * @param {string} path - a path received from the browser.
 * @returns {string} a readable Windows drive path when one was intended.
 */
function withoutDriveRootSlash(path) {
  return /^\/+[A-Za-z]:[\\/]/.test(path) ? path.replace(/^\/+/, '') : path
}

/** HTTP status for a failed workspace lookup: missing/non-regular is 404, anything else 500. */
function lookupStatus(error) {
  const code = error !== null && typeof error === 'object' ? error.code : undefined
  return code === 'workspace-file/not-found' || code === 'workspace-file/not-regular-file'
    || code === 'session/not-found' ? 404 : 500
}

/**
 * Build the route handler with its Host dependencies injectable for tests.
 * @param {object} deps - workspaceFiles, desktopFiles, and optional platform/copyFile seams.
 * @returns {(request: Request) => Promise<Response>} the Fetch handler.
 */
export function createCopyFileHandler(deps) {
  const { workspaceFiles, desktopFiles } = deps
  const platform = deps.platform ?? process.platform
  const copyFile = deps.copyFile ?? copyFileToClipboard

  return async function handleCopyFile(request) {
    if (request.method === 'GET') {
      return Response.json({ supported: isCopyFileSupported({ platform, desktopFiles }) },
        { headers: { 'cache-control': 'no-store' } })
    }
    if (request.method !== 'POST') {
      return new Response('Method not allowed.', { status: 405, headers: { allow: 'GET, POST' } })
    }
    if (platform !== 'win32') return new Response('Copy file is only available on Windows.', { status: 501 })
    if (!isCopyFileSupported({ platform, desktopFiles })) {
      return new Response('Host desktop unavailable.', { status: 409 })
    }
    let body
    try {
      body = await request.json()
    } catch {
      return new Response('Invalid JSON body.', { status: 400 })
    }
    if (body === null || typeof body !== 'object' || Array.isArray(body)) {
      return new Response('Invalid request body.', { status: 400 })
    }
    const { sessionId, path } = body
    if (typeof sessionId !== 'string' || sessionId.length === 0
      || typeof path !== 'string' || path.length === 0) {
      return new Response('sessionId and path are required.', { status: 400 })
    }
    try {
      const scope = await workspaceFiles.scopeOf(sessionId, request.signal)
      if (scope === undefined) return new Response('Session not found.', { status: 404 })
      const stat = await workspaceFiles.stat(scope, withoutDriveRootSlash(path), request.signal)
      if (typeof stat?.absolutePath !== 'string' || stat.absolutePath.length === 0) {
        return new Response('File unavailable.', { status: 500 })
      }
      if (!isWithinWorkspace(withoutDriveRootSlash(scope.workspaceRoot), withoutDriveRootSlash(stat.absolutePath))) {
        return new Response('File is outside this Session workspace.', { status: 403 })
      }
      request.signal.throwIfAborted()
      await copyFile(withoutDriveRootSlash(stat.absolutePath), request.signal)
      return new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } })
    } catch (error) {
      if (request.signal.aborted) throw error
      return new Response('File unavailable.', { status: lookupStatus(error) })
    }
  }
}

/**
 * Register the copy-file route inside Connection's authenticated fetch fence.
 * `connection.fetch.register` owns the route's lifetime through the caller's
 * effect scope, so unloading the plugin removes it.
 * @param {object} ctx - Host plugin context.
 */
export function apply(ctx) {
  const handle = createCopyFileHandler({
    workspaceFiles: ctx.workspaceFiles,
    desktopFiles: ctx.desktopFiles,
  })
  ctx.connection.fetch.register({
    path: COPY_FILE_ROUTE,
    methods: ['GET', 'POST'],
    requestBody: 'buffered',
    fetch: handle,
  })
}
