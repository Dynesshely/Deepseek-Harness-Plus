/**
 * dsh-plugin-dragable — browser half.
 *
 * Why this is a DOM plugin
 * ------------------------
 * The Harness already owns a file-transfer service (`ctx.fileDrag`, provided by
 * `@deepseek-ai/dsh-client-ui-file-drag`) that hands a prepared file to the
 * desktop's native drag loop or to a browser `DownloadURL`. That service is
 * source-agnostic: a caller supplies `{ kind, blob|url, name, mediaType }` and
 * receives `{ start, release }`. So this plugin needs no Host service at all.
 *
 * What is missing is a *source*. Images rendered through the primitives package
 * are draggable today; the workspace tree, the chat file chips and the delivered
 * file cards are ordinary elements, and the Harness exposes no slot through which
 * a plugin could attach a drag source to another package's row
 * (`sidebar.files.tree.accessory` is a factory-local slot: only the package that
 * calls `renderFactorySlot` can fill it). This plugin therefore works the way the
 * shipping `dsh-composer-enter-swap` plugin works: it observes the document at
 * the capture phase, recognizes rows by the stable `data-*` attributes the
 * Harness already prints, and drives the public `fileDrag` service on the page's
 * behalf.
 *
 * Rules, in one place
 * -------------------
 * `RULES` is the whole contract with the Host UI: each entry names a selector and
 * turns one matched element into a transfer payload. A rule chosen by guesswork —
 * a CSS-module class name, or an element without a `data-*` marker — is
 * deliberately absent: DOM the Harness rewrites freely is not a contract.
 *
 * Gesture timing
 * --------------
 * The browser fires `dragstart` synchronously once the pointer travels a few
 * pixels, which leaves no time to start a read there. So a press starts the read
 * ahead of it, and the prepared transfer survives the press: a drag that arrives
 * before the read settles is dropped, but the next press on the same row reuses
 * the transfer instead of reading again. Holding the pointer still to aim still
 * costs one read at most, and a quick click — released before the read begins —
 * costs none.
 *
 * Safety
 * ------
 * - `draggable` is set on the recognized row itself and removed on unload, so a
 *   page without this plugin behaves exactly as it did.
 * - A drag whose source belongs to the Host (an image, a link) is left alone.
 * - The Session is resolved per gesture from the row's own container, never
 *   cached: the same DOM node belongs to a different Session after a switch.
 * - A path that several Sessions resolve to *different* files is refused rather
 *   than guessed, so a drag can never deliver a same-named file from the wrong
 *   workspace.
 * - Every wait is cancelled by an `AbortSignal`, and a prepared transfer is
 *   released when the gesture ends, when its row stops matching, or when the
 *   plugin unloads.
 * - A directory is not offered as a drag source. The desktop bridge authorizes
 *   file content, and a folder has none.
 * - Failures are reported through the Host's own localized overlay
 *   (`fileDrag.reportFailure`); this plugin ships no feedback UI of its own.
 */
window.__ModuleLoader__.load({
  id: 'dsh-plugin-dragable',

  factory() {
    /** The attribute the workspace tree prints on every row, carrying its path. */
    const PATH_ATTR = 'data-files-path'
    /** The attribute that says what a workspace row is: `file`, `directory`, or `other`. */
    const KIND_ATTR = 'data-files-entry'
    /** The right Sidebar prints its Session on the container of every tab. */
    const SESSION_ATTR = 'data-sidebar-right-session'
    /** The chat transcript, used to keep chat-only rules out of tool output. */
    const CHAT_FLOW_SELECTOR = '[data-chat-flow]'
    /** The marker this plugin puts on a row it offers, so its own style can target it. */
    const OWN_ATTR = 'data-dragable'
    /** A press held for this long means the user is aiming at a drag, not clicking. */
    const AIM_MS = 100
    /** A prepared transfer nobody used is released after this long. */
    const KEEP_MS = 15_000
    /** How long after a DOM change a full re-scan runs. */
    const SWEEP_MS = 300
    /**
     * The private type that carries a workspace path for an *in-page* move.
     *
     * Holding Alt turns a drag into a transfer the page itself handles: the
     * sidebar that owns the tree drops it onto a directory row and moves the file,
     * which is what dragging a file row inside the tree should mean. A plain drag
     * stays a native file drag, so it can leave the application. The two cannot be
     * the same gesture — a native drag hands the OS the file and every in-page
     * drop then looks like an upload from outside.
     */
    const MOVE_MIME = 'application/x-dsh-path'

    /**
     * Guess a media type from the file name. Only the part before `;` matters to
     * the receiving application, and the transfer is named by this guess, never
     * refused by it.
     * @param {string} name - the row's file name.
     * @returns {string} a media type, or the generic binary type.
     */
    function mediaTypeOf(name) {
      const dot = name.lastIndexOf('.')
      switch (dot < 0 ? '' : name.slice(dot + 1).toLowerCase()) {
        case 'txt': case 'log': case 'md': case 'markdown': case 'ts': case 'mts': case 'cts': return 'text/plain'
        case 'json': return 'application/json'
        case 'js': case 'mjs': case 'cjs': return 'text/javascript'
        case 'css': return 'text/css'
        case 'html': case 'htm': return 'text/html'
        case 'svg': return 'image/svg+xml'
        case 'png': return 'image/png'
        case 'jpg': case 'jpeg': return 'image/jpeg'
        case 'gif': return 'image/gif'
        case 'webp': return 'image/webp'
        case 'avif': return 'image/avif'
        case 'bmp': return 'image/bmp'
        case 'ico': return 'image/x-icon'
        case 'pdf': return 'application/pdf'
        case 'zip': return 'application/zip'
        case 'gz': case 'tgz': return 'application/gzip'
        case 'tar': return 'application/x-tar'
        case '7z': return 'application/x-7z-compressed'
        case 'rar': return 'application/vnd.rar'
        case 'mp3': return 'audio/mpeg'
        case 'wav': return 'audio/wav'
        case 'flac': return 'audio/flac'
        case 'mp4': return 'video/mp4'
        case 'webm': return 'video/webm'
        case 'csv': return 'text/csv'
        case 'xml': return 'application/xml'
        case 'yml': case 'yaml': return 'application/yaml'
        case 'doc': return 'application/msword'
        case 'docx': return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        case 'xls': return 'application/vnd.ms-excel'
        case 'xlsx': return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        case 'ppt': return 'application/vnd.ms-powerpoint'
        case 'pptx': return 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
        default: return 'application/octet-stream'
      }
    }

    /**
     * The last path segment of a path in either separator style.
     * @param {string} path - an absolute or relative path.
     * @returns {string} the file name a transfer should carry.
     */
    function baseNameOf(path) {
      const trimmed = path.replace(/[/\\]+$/, '')
      const at = Math.max(trimmed.lastIndexOf('/'), trimmed.lastIndexOf('\\'))
      return at < 0 ? trimmed : trimmed.slice(at + 1)
    }

    /**
     * The Host's paths mix separators on Windows (`C:\root/file.txt`), so every
     * comparison and every read runs on one form.
     * @param {string} path - any path the page or the Session list reports.
     * @returns {string} a `/`-separated path without a trailing separator.
     */
    function uniform(path) {
      return path.replace(/\\/g, '/').replace(/(?<!^)\/+$/, '')
    }

    /**
     * Whether a string is anchored at a filesystem root.
     * @param {string} path - a candidate path.
     * @returns {boolean} true for `/x`, `C:\x`, `C:/x`, and `\\server\share`.
     */
    function isAbsolute(path) {
      return /^[a-zA-Z]:[/\\]/.test(path) || path.startsWith('/') || path.startsWith('\\\\')
    }

    /**
     * Whether text can be a bare file path at all. A control that merely carries a
     * title must not become draggable, so the bar is a real path shape: anchored
     * at a root, containing a separator, or ending in an extension.
     * @param {string} text - a candidate.
     * @returns {boolean} true when the text is plausible as a path.
     */
    function isPathLike(text) {
      if (text.length === 0 || text.length > 512) return false
      if (/[\n\r\t]/.test(text)) return false
      if (isAbsolute(text) || /[/\\]/.test(text)) return true
      return /\.[a-z0-9]{1,16}$/i.test(text)
    }

    /**
     * The Host-side surfaces this plugin recognizes, in priority order.
     *
     * Each entry returns `{ path, relative, name, mediaType }`, or `null` when the
     * matched element is not a transferable file. A rule must rest on a marker the
     * Harness owns: a `data-*` attribute, or a control whose title is the path.
     */
    const RULES = [
      {
        // The workspace tree: `<li data-files-entry="file" data-files-path="C:\root/file.ts">`.
        name: 'workspace-file',
        selector: `[${PATH_ATTR}]`,
        payload(element) {
          const path = element.getAttribute(PATH_ATTR)
          if (path === null || path === '') return null
          // Only a regular file has content for this transport to authorize, and an
          // element without the kind attribute (the page's root-path label) is a
          // directory, not a file.
          if (element.getAttribute(KIND_ATTR) !== 'file') return null
          const name = baseNameOf(path)
          return name === '' ? null : { path, relative: !isAbsolute(path), name, mediaType: mediaTypeOf(name) }
        },
      },
      {
        // A delivered file card: `<div data-presented-file><button title="<absolute path>">`.
        name: 'presented-file-card',
        selector: '[data-presented-file] button[title]',
        payload(element) {
          const path = element.getAttribute('title')
          // The card's title is a resolved path, so it must look like one.
          if (path === null || !isPathLike(path)) return null
          if (!isAbsolute(path) && !/[/\\]/.test(path)) return null
          const name = baseNameOf(path)
          return name === '' ? null : { path, relative: !isAbsolute(path), name, mediaType: mediaTypeOf(name) }
        },
      },
      {
        // An assistant inline-code file path: `<code><button title="<path>">`.
        // Only a button that is the direct child of `<code>` is the file chip; the
        // title is the resolved path, which may spell the path differently from the
        // caption (separators, an absolute form of a relative mention), so the
        // caption is not compared — the element's position is the marker.
        name: 'chat-inline-path',
        selector: `${CHAT_FLOW_SELECTOR} code > button[title]`,
        payload(element) {
          const path = element.getAttribute('title')
          if (path === null || !isPathLike(path)) return null
          const name = baseNameOf(path)
          return name === '' ? null : { path, relative: !isAbsolute(path), name, mediaType: mediaTypeOf(name) }
        },
      },
      {
        // A user's `@path` mention: `<button data-ref-chip="file" title="@src/a.ts">`.
        name: 'chat-file-mention',
        selector: '[data-ref-chip="file"][title]',
        payload(element) {
          const raw = element.getAttribute('title')
          if (raw === null) return null
          const path = raw.replace(/^@/, '').replace(/^"(.*)"$/s, '$1')
          if (!isPathLike(path)) return null
          const name = baseNameOf(path)
          return name === '' ? null : { path, relative: !isAbsolute(path), name, mediaType: mediaTypeOf(name) }
        },
      },
      {
        // A file row of a replaced sidebar, such as the one `dsh-better-sidebar`
        // draws: `<div role="button" title="<absolute path>">`. That package builds
        // its own tree, so none of the `data-files-*` attributes exist there; its
        // only stable marker is the row title, which is the entry's absolute path
        // (with a ` — <label>` suffix when the row is a broken symlink).
        name: 'titled-file-row',
        selector: '[role="button"][title]',
        payload(element) {
          const raw = element.getAttribute('title')
          if (raw === null) return null
          const path = raw.split(' — ')[0].trim()
          if (!isAbsolute(path)) return null
          const name = baseNameOf(path)
          if (name === '' || name === '.' || name === '..') return null
          return { path: uniform(path), relative: false, name, mediaType: mediaTypeOf(name) }
        },
      },
    ]

    return {
      /** The Host services this browser half cannot run without. */
      inject: ['fileDrag', 'remote', 'remote.workspaceFiles', 'sessions'],

      /**
       * Install recognition and gesture handling for the lifetime of this row.
       * @param {object} ctx - the Client plugin context.
       */
      apply(ctx) {
        const transfers = ctx.fileDrag.actions
        /** Rows this plugin made draggable, so unload can put them back. */
        const claimed = new Set()
        /** Each claimed row and every element that carries its attribute. */
        const owned = new Map()
        /** The armed press whose transfer the next `dragstart` may consume. */
        let gesture = null
        /** The row a held-Alt press will ask the page to move, if any. */
        let internal = null
        /** A pending full re-scan, so a burst of DOM writes costs one pass. */
        let sweep = 0

        /**
         * The rule that owns an element, with the row it will make draggable.
         * @param {Element} element - the event target or a candidate row.
         * @returns {{ rule: object, row: Element, payload: object } | null}
         */
        function matchOf(element) {
          for (const rule of RULES) {
            const row = element.closest(rule.selector)
            if (row === null) continue
            const payload = rule.payload(row)
            if (payload === null) continue
            return { rule, row, payload }
          }
          return null
        }

        /**
         * Whether the nearest draggable ancestor of a target belongs to somebody
         * else — the Host's own image or an anchor it already made draggable.
         *
         * Without this guard the plugin would `preventDefault()` a drag the Host
         * started, or start a file transfer from inside an image.
         * @param {Element} target - the event target.
         * @returns {boolean} true when another owner already drags this target.
         */
        function ownedByAnother(target) {
          const nearest = target.closest('[draggable="true"]')
          return nearest !== null && !claimed.has(nearest)
        }

        /**
         * The Session a row belongs to, read from the row's own container. Not
         * cached: after a Session switch the same node reports a new id.
         * @param {Element} row - a recognized row.
         * @returns {string | undefined} the Session id, when the container carries one.
         */
        function containerSession(row) {
          const owner = row.closest(`[${SESSION_ATTR}]`)
          const value = owner === null ? undefined : owner.getAttribute(SESSION_ATTR)
          return value === null || value === '' ? undefined : value
        }

        /**
         * Every Session the workspace API may authorize.
         * @returns {{ id: string, cwd: string, root: string }[]}
         */
        function sessions() {
          const named = []
          let snapshot
          try {
            snapshot = ctx.sessions.list.getSnapshot()
          } catch {
            return named
          }
          for (const session of Object.values(snapshot.byId)) {
            const cwd = session.cwd
            if (typeof cwd !== 'string' || cwd === '') continue
            named.push({ id: session.id, cwd, root: uniform(cwd) })
          }
          return named
        }

        /**
         * The Session whose workspace contains an absolute path, preferring the
         * longest matching root so a nested workspace wins over its parent. Case is
         * folded because Windows paths are case-insensitive.
         * @param {string} path - an absolute path.
         * @returns {{ id: string, cwd: string, root: string } | undefined}
         */
        function sessionContaining(path) {
          const target = uniform(path).toLowerCase()
          let best
          for (const session of sessions()) {
            const root = session.root.toLowerCase()
            if (target !== root && !target.startsWith(`${root}/`)) continue
            if (best === undefined || root.length > best.root.length) best = session
          }
          return best
        }

        /**
         * Unwrap one Remote result, or throw its error code.
         * @param {Promise<{ ok: boolean, value?: object, error?: object }>} pending - the Remote call.
         * @returns {Promise<object>} the result value.
         */
        async function valueOf(pending) {
          const result = await pending
          if (result.ok !== true) throw new Error(result.error?.code ?? 'Remote call failed')
          return result.value
        }

        /**
         * Resolve a payload to `{ sessionId, path }`, where `path` is the path the
         * workspace API reads.
         *
         * An absolute path needs one Session only as its authorization scope. A
         * relative path names no Session at all, so it is offered to each candidate
         * in turn; two Sessions resolving it to *different* files is refused rather
         * than guessed, because delivering the wrong workspace's same-named file
         * would be silent and wrong.
         *
         * @param {Element} row - the recognized row.
         * @param {object} payload - the rule's payload.
         * @param {AbortSignal} signal - cancellation for this attempt.
         * @returns {Promise<{ sessionId: string, path: string, bytes?: number }>}
         */
        async function resolveTarget(row, payload, signal) {
          const preferred = containerSession(row)
          const known = sessions()
          if (!payload.relative) {
            const path = uniform(payload.path)
            const owner = preferred === undefined ? undefined : known.find(session => session.id === preferred)
            const inside = owner !== undefined
              && (path.toLowerCase() === owner.root.toLowerCase()
                || path.toLowerCase().startsWith(`${owner.root.toLowerCase()}/`))
            // The workspace API accepts an absolute path outside the scope's root,
            // so any Session may authorize it; only the read itself can fail.
            const sessionId = inside ? owner.id : (sessionContaining(path)?.id ?? preferred ?? known[0]?.id)
            if (sessionId === undefined) throw new Error('No Session for this path')
            return { sessionId, path }
          }
          const candidates = [...new Set([
            ...(preferred === undefined ? [] : [preferred]),
            ...known.map(session => session.id),
          ])]
          const distinct = new Map()
          for (const sessionId of candidates) {
            signal.throwIfAborted()
            try {
              const info = await valueOf(ctx.remote.workspaceFiles.stat(sessionId, payload.path, signal))
              const absolute = uniform(info.absolutePath ?? payload.path)
              if (!distinct.has(absolute)) distinct.set(absolute, { sessionId, path: info.absolutePath ?? payload.path, bytes: info.bytes })
            } catch (error) {
              if (signal.aborted) throw error
            }
          }
          if (distinct.size === 0) throw new Error('No Session resolves this path')
          if (distinct.size > 1) throw new Error('Ambiguous path')
          return distinct.values().next().value
        }

        /**
         * Build the `fileDrag` source for one payload.
         * @param {Element} row - the recognized row.
         * @param {object} payload - the rule's payload.
         * @param {AbortSignal} signal - cancellation for this attempt.
         * @returns {Promise<object>} a source the `fileDrag` service accepts.
         */
        async function sourceOf(row, payload, signal) {
          const target = await resolveTarget(row, payload, signal)
          const file = await valueOf(ctx.remote.workspaceFiles.readBytes(target.sessionId, target.path, {}, signal))
          signal.throwIfAborted()
          return {
            kind: 'blob',
            blob: new Blob([file.data], { type: payload.mediaType }),
            name: payload.name,
            mediaType: payload.mediaType,
          }
        }

        /**
         * Begin preparing one gesture's transfer, recording success or failure.
         * @param {object} current - the armed gesture.
         */
        async function beginRead(current) {
          try {
            const source = await sourceOf(current.match.row, current.match.payload, current.abort.signal)
            if (current.abort.signal.aborted) return
            const prepared = await transfers.prepare(source, current.abort.signal)
            if (current.abort.signal.aborted) prepared.release()
            else current.prepared = prepared
          } catch (error) {
            if (current.abort.signal.aborted) return
            // A directory is not a transferable file. Some sidebars cannot be told
            // apart from a file row in the DOM, so a drag begins and the read refuses
            // it: that refusal is expected, not a failure worth a notice.
            if (error instanceof Error && error.message === 'workspace-file/not-regular-file') return
            current.failed = true
          }
        }

        /**
         * Arm a press: remember the row for the coming `dragstart`, and begin the
         * read only after the pointer has been held long enough to mean a drag.
         * @param {{ rule: object, row: Element, payload: object }} match - the pressed row.
         */
        function arm(match) {
          const current = {
            match, abort: new AbortController(), prepared: undefined,
            failed: false, started: false, hold: 0, keep: 0,
          }
          gesture = current
          current.hold = window.setTimeout(() => {
            current.hold = 0
            current.started = true
            void beginRead(current)
          }, AIM_MS)
          current.keep = window.setTimeout(disarm, KEEP_MS)
        }

        /** Extend how long an unused preparation is kept. */
        function keepAlive() {
          if (gesture === null) return
          window.clearTimeout(gesture.keep)
          gesture.keep = window.setTimeout(disarm, KEEP_MS)
        }

        /** Drop the armed press, releasing whatever it prepared. */
        function disarm() {
          internal = null
          const current = gesture
          if (current === null) return
          gesture = null
          if (current.hold !== 0) window.clearTimeout(current.hold)
          window.clearTimeout(current.keep)
          current.abort.abort()
          current.prepared?.release()
        }

        /**
         * Make one row and the controls inside it draggable.
         *
         * A `<button>` does not hand its gesture to an ancestor: pressing it never
         * resolves to the row's own `draggable`, so the attribute has to sit on the
         * control the user actually presses. The row keeps it as well, so the blank
         * space beside the name still drags.
         * @param {Element} row - the recognized row.
         */
        function claim(row) {
          if (owned.has(row)) return
          const elements = new Set([row])
          for (const control of row.querySelectorAll('button, [role="button"]')) elements.add(control)
          for (const element of elements) {
            element.setAttribute('draggable', 'true')
            element.setAttribute(OWN_ATTR, '')
            claimed.add(element)
          }
          owned.set(row, elements)
        }

        /**
         * Withdraw a claim, restoring every attribute it added.
         * @param {Element} row - the claimed row.
         */
        function release(row) {
          const elements = owned.get(row)
          if (elements === undefined) return
          owned.delete(row)
          for (const element of elements) {
            if (!claimed.delete(element)) continue
            element.removeAttribute('draggable')
            element.removeAttribute(OWN_ATTR)
          }
        }

        /**
         * Offer one row as a drag source, or withdraw it when no rule applies.
         * @param {Element} row - a candidate row.
         */
        function offer(row) {
          const match = matchOf(row)
          if (match === null || match.row !== row || !row.isConnected) {
            release(row)
            return
          }
          claim(row)
        }

        /** Offer every candidate below a node, including the node itself. */
        function offerAll(root) {
          if (root instanceof Element) offer(root)
          for (const rule of RULES) {
            let found
            try {
              found = root.querySelectorAll(rule.selector)
            } catch {
              continue
            }
            for (const row of found) offer(row)
          }
          for (const row of [...owned.keys()]) {
            if (!row.isConnected) release(row)
          }
        }

        /** Ask for one full re-scan shortly, coalescing a burst of DOM writes. */
        function scheduleSweep() {
          if (sweep !== 0) return
          sweep = window.setTimeout(() => {
            sweep = 0
            offerAll(document.body ?? document.documentElement)
          }, SWEEP_MS)
        }

        /**
         * Make sure the exact element under the pointer can start the drag.
         *
         * The row's known controls are claimed up front, but a row may gain a
         * control this plugin has not seen (an accessory contributed later). Marking
         * the pressed element itself keeps every part of the row draggable.
         * @param {Element} row - the claimed row.
         * @param {Element} target - the pressed element inside it.
         */
        function ensureHandle(row, target) {
          const elements = owned.get(row)
          if (elements === undefined || elements.has(target)) return
          if (target.getAttribute('draggable') === 'true') return
          elements.add(target)
          target.setAttribute('draggable', 'true')
          target.setAttribute(OWN_ATTR, '')
          claimed.add(target)
        }

        /**
         * A press on a recognized row arms a transfer; a press on the same row reuses
         * the transfer that is already prepared. Any other press clears the armed
         * one so a stale preparation cannot outlive its gesture.
         * @param {PointerEvent} event - the document's pointerdown.
         */
        function onPointerDown(event) {
          if (event.button !== 0 || event.defaultPrevented) return
          const target = event.target
          if (!(target instanceof Element)) return
          if (ownedByAnother(target)) {
            disarm()
            return
          }
          const match = matchOf(target)
          if (match === null) {
            disarm()
            return
          }
          ensureHandle(match.row, target)
          // Alt means "move inside this page": prepare nothing, and let the drag
          // carry a path for the sidebar that owns the tree to drop.
          if (event.altKey && !match.payload.relative) {
            disarm()
            internal = { row: match.row, path: match.payload.path }
            return
          }
          if (gesture !== null && gesture.match.row === match.row && !gesture.failed) {
            keepAlive()
            return
          }
          disarm()
          arm(match)
        }

        /**
         * Releasing inside the pressed row keeps its preparation, so the next drag
         * of that row starts immediately; releasing elsewhere drops it.
         * @param {PointerEvent} event - the document's pointerup.
         */
        function onPointerUp(event) {
          const current = gesture
          if (current === null) return
          const target = event.target
          const inside = target instanceof Element && current.match.row.contains(target)
          // A release before the read began means the user was clicking, not dragging.
          if (!inside || !current.started) {
            disarm()
            return
          }
          keepAlive()
        }

        /**
         * A drag that starts on a recognized row hands its payload to the service.
         * @param {DragEvent} event - the document's dragstart.
         */
        function onDragStart(event) {
          const target = event.target
          if (!(target instanceof Element)) return
          if (ownedByAnother(target)) return
          const match = matchOf(target)
          if (match === null) return
          // A held-Alt drag stays inside the page: publish the path under the
          // private type and leave the browser's own drag in charge, so a sidebar
          // directory row can accept it as a move instead of an upload.
          if (event.altKey && internal !== null && internal.row === match.row) {
            event.dataTransfer.effectAllowed = 'move'
            event.dataTransfer.setData(MOVE_MIME, internal.path)
            internal = null
            return
          }
          const current = gesture
          if (current === null || current.match.row !== match.row) {
            // Nothing prepared for this row yet. Keep the browser's placeholder
            // payload off the wire and stop this attempt; the press that follows
            // will find the row already prepared.
            event.preventDefault()
            return
          }
          const prepared = current.prepared
          if (prepared === undefined) {
            event.preventDefault()
            if (current.failed) {
              transfers.reportFailure()
              disarm()
            }
            return
          }
          if (!prepared.start(event.dataTransfer, match.row)) event.preventDefault()
          disarm()
        }

        /**
         * A window losing focus cancels the gesture; a focused control merely losing
         * its own focus must not, which is why this listens at the bubble phase.
         * @param {FocusEvent} event - the window's blur.
         */
        function onWindowBlur(event) {
          if (event.target === window) disarm()
        }

        ctx.effect(() => {
          // `immediately: true` loads this module at boot, which may precede the body.
          const root = document.body ?? document.documentElement
          const observer = new MutationObserver((records) => {
            for (const record of records) {
              if (record.type === 'attributes') {
                if (record.target instanceof Element) offer(record.target)
                continue
              }
              for (const node of record.addedNodes) {
                if (node instanceof Element) offerAll(node)
              }
            }
            scheduleSweep()
          })
          offerAll(root)
          observer.observe(root, {
            childList: true, subtree: true,
            attributes: true, attributeFilter: [PATH_ATTR, KIND_ATTR, SESSION_ATTR],
          })
          // `draggable` alone never changes the cursor, so an offered row says so
          // with a marker of its own; the style is this plugin's, not the Host's.
          const style = document.createElement('style')
          style.textContent = [
            // `-webkit-user-drag` is the Chromium switch that can veto the
            // `draggable` attribute; claiming it here keeps a host rule from
            // silently disabling the row.
            `[${OWN_ATTR}]{cursor:grab;-webkit-user-drag:element}`,
            `[${OWN_ATTR}]:active{cursor:grabbing}`,
            `[${OWN_ATTR}] button{cursor:inherit}`,
          ].join('')
          ;(document.head ?? document.documentElement).append(style)
          window.addEventListener('pointerdown', onPointerDown, true)
          window.addEventListener('pointerup', onPointerUp, true)
          window.addEventListener('pointercancel', disarm, true)
          window.addEventListener('dragstart', onDragStart, true)
          window.addEventListener('dragend', disarm, true)
          window.addEventListener('blur', onWindowBlur)
          return () => {
            observer.disconnect()
            if (sweep !== 0) window.clearTimeout(sweep)
            window.removeEventListener('pointerdown', onPointerDown, true)
            window.removeEventListener('pointerup', onPointerUp, true)
            window.removeEventListener('pointercancel', disarm, true)
            window.removeEventListener('dragstart', onDragStart, true)
            window.removeEventListener('dragend', disarm, true)
            window.removeEventListener('blur', onWindowBlur)
            disarm()
            style.remove()
            for (const row of [...owned.keys()]) release(row)
            for (const element of claimed) {
              element.removeAttribute('draggable')
              element.removeAttribute(OWN_ATTR)
            }
            claimed.clear()
          }
        }, 'dragable: drag sources')
      },
    }
  },
})
