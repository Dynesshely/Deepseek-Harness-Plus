import fs from 'node:fs'

// DRAGABLE_CLIENT lets a review run the same tests against another revision.
const source = fs.readFileSync(process.env.DRAGABLE_CLIENT ?? new URL('../client.js', import.meta.url), 'utf8')

/** A tiny fake clock: only the plugin's window.setTimeout/clearTimeout. */
function createClock() {
  let now = 0
  let nextId = 1
  const timers = new Map()
  return {
    setTimeout(fn, ms) {
      const id = nextId++
      timers.set(id, { fn, at: now + (Number(ms) || 0) })
      return id
    },
    clearTimeout(id) { timers.delete(id) },
    advance(ms) {
      const target = now + ms
      for (;;) {
        let due
        for (const [id, timer] of timers) {
          if (timer.at <= target && (due === undefined || timer.at < due.timer.at)) due = { id, timer }
        }
        if (due === undefined) break
        timers.delete(due.id)
        now = due.timer.at
        due.timer.fn()
      }
      now = target
    },
    pending() { return timers.size },
  }
}

/** Does one compound selector (tag and/or [attr] / [attr="value"]) match? */
function matchesCompound(element, compound) {
  const tag = /^[a-zA-Z][\w-]*/.exec(compound)
  if (tag !== null && element.localName !== tag[0].toLowerCase()) return false
  const attr = /\[([^\]=]+)(?:="([^"]*)")?\]/g
  let hit
  while ((hit = attr.exec(compound)) !== null) {
    const value = element.getAttribute(hit[1])
    if (value === null) return false
    if (hit[2] !== undefined && value !== hit[2]) return false
  }
  return true
}

/** Parse one complex selector into compounds joined by ' ' or '>'. */
function parseComplex(selector) {
  const tokens = selector.trim().split(/\s+/)
  const parts = []
  let combinator = ' '
  for (const token of tokens) {
    if (token === '>') { combinator = '>'; continue }
    parts.push({ compound: token, combinator })
    combinator = ' '
  }
  return parts
}

/**
 * One isolated, minimal DOM for the dragable client script.
 * @param {{ sessions?: Record<string, {cwd: string}>, holdReads?: boolean, readResult?: Function, statResult?: Function }} options
 */
export function createHarness(options = {}) {
  const clock = createClock()
  const listeners = new Map()
  let observer = null
  let observerRoot = null
  const pendingReads = []
  let holdReads = options.holdReads === true

  class FakeElement {
    constructor(localName, attributes = {}) {
      this.localName = localName.toLowerCase()
      this.tagName = localName.toUpperCase()
      this.attributes = new Map(Object.entries(attributes))
      this.children = []
      this.parentElement = null
      this.textContent = ''
    }

    get ownerDocument() { return document }

    get isConnected() {
      let node = this
      while (node !== null) {
        if (node === body) return true
        node = node.parentElement
      }
      return false
    }

    getAttribute(name) { return this.attributes.has(name) ? this.attributes.get(name) : null }
    setAttribute(name, value) {
      const next = String(value)
      if (this.getAttribute(name) === next) return
      this.attributes.set(name, next)
      notifyAttribute(this, name)
    }
    removeAttribute(name) {
      if (!this.attributes.has(name)) return
      this.attributes.delete(name)
      notifyAttribute(this, name)
    }

    appendChild(child) {
      child.parentElement = this
      this.children.push(child)
      return child
    }

    append(...children) { for (const child of children) this.appendChild(child) }

    remove() {
      if (this.parentElement === null) return
      const at = this.parentElement.children.indexOf(this)
      if (at >= 0) this.parentElement.children.splice(at, 1)
      this.parentElement = null
    }

    contains(other) {
      for (let node = other; node !== null && node !== undefined; node = node.parentElement) {
        if (node === this) return true
      }
      return false
    }

    closest(selector) {
      for (let node = this; node !== null; node = node.parentElement) {
        if (matches(node, selector)) return node
      }
      return null
    }

    querySelectorAll(selector) {
      const found = []
      const walk = (element) => {
        for (const child of element.children) {
          if (matches(child, selector)) found.push(child)
          walk(child)
        }
      }
      walk(this)
      return found
    }
  }

  function matches(element, selector) {
    return selector.split(',').some((part) => {
      const parts = parseComplex(part)
      if (parts.length === 0) return false
      if (!matchesCompound(element, parts[parts.length - 1].compound)) return false
      let current = element
      for (let index = parts.length - 1; index > 0; index -= 1) {
        if (parts[index].combinator === '>') {
          current = current.parentElement
          if (current === null) return false
        } else {
          current = current.parentElement
          while (current !== null && !matchesCompound(current, parts[index - 1].compound)) current = current.parentElement
          if (current === null) return false
        }
        if (!matchesCompound(current, parts[index - 1].compound)) return false
      }
      return true
    })
  }

  /**
   * Deliver one attribute change the way a real MutationObserver would: only
   * while connected and observing attributes, only for an attribute the active
   * attributeFilter includes, and only while the target is in the observed tree.
   * Records arrive synchronously here; the real observer batches them.
   */
  function notifyAttribute(target, attributeName) {
    if (observer === null || observer.disconnected || observer.config === undefined) return
    if (observer.config.attributes !== true) return
    const filter = observer.config.attributeFilter
    if (Array.isArray(filter) && !filter.includes(attributeName)) return
    if (!target.isConnected) return
    observer.deliver([{ type: 'attributes', attributeName, target }])
  }

  class FakeMutationObserver {
    constructor(callback) { this.callback = callback; this.disconnected = false; this.delivered = 0 }
    observe(root, config) { observer = this; observerRoot = root; this.config = config }
    disconnect() { this.disconnected = true }
    /** Count one callback delivery so tests can see whether a change was observed. */
    deliver(records) {
      if (records.length === 0) return
      this.delivered += 1
      this.callback(records)
    }
    emit(records) {
      // Attribute records obey the active attributeFilter; childList records pass.
      const filter = this.config?.attributeFilter
      const accepted = records.filter((record) => record.type !== 'attributes'
        || !Array.isArray(filter) || filter.includes(record.attributeName))
      this.deliver(accepted)
    }
  }

  const body = new FakeElement('body')
  const head = new FakeElement('head')
  const document = {
    body,
    head,
    documentElement: body,
    createElement: (tag) => new FakeElement(tag),
    getElementById(id) {
      state.getElementByIdCalls.push(id)
      const walk = (element) => {
        for (const child of element.children) {
          if (child.getAttribute('id') === id) return child
          const nested = walk(child)
          if (nested !== null) return nested
        }
        return null
      }
      return walk(body)
    },
  }

  const window = {
    setTimeout: (fn, ms) => clock.setTimeout(fn, ms),
    clearTimeout: (id) => clock.clearTimeout(id),
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set())
      listeners.get(type).add(fn)
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn)
    },
  }

  /** The state each test reads. */
  const state = {
    reads: [],        // { sessionId, path, signal }
    stats: [],
    prepared: [],     // fileDrag sources handed to prepare()
    started: [],      // prepared.start() calls: { source, transfer, node }
    released: [],     // prepared.release() calls: source
    failures: 0,
    getElementByIdCalls: [],
    menuContributions: [],
    menuUnregistered: [],
    notices: [],
    localeRegistrations: [],
    localeUnregistered: [],
    fetches: [],
    locale: 'zh',
  }

  const sessionMap = options.sessions ?? { s1: { cwd: 'C:/work' } }
  const byId = {}
  for (const [id, session] of Object.entries(sessionMap)) byId[id] = { id, ...session }

  function ok(value) { return Promise.resolve({ ok: true, value }) }

  function defaultReadResult(sessionId, path) {
    const data = new TextEncoder().encode('content of ' + path)
    return { ok: true, value: { data, offset: 0, eof: true, absolutePath: path } }
  }

  const ctx = {
    fileDrag: {
      actions: {
        async prepare(source, signal) {
          state.prepared.push(source)
          return {
            start(transfer, node) {
              state.started.push({ source, transfer, node })
              return false // desktop native drag takes over; caller must preventDefault
            },
            release() { state.released.push(source) },
          }
        },
        reportFailure() { state.failures += 1 },
      },
    },
    remote: {
      workspaceFiles: {
        stat(sessionId, path) {
          state.stats.push({ sessionId, path })
          if (options.statResult !== undefined) return Promise.resolve(options.statResult(sessionId, path))
          return ok({ absolutePath: path, version: 'v1', bytes: 1 })
        },
        readBytes(sessionId, path, _opts, signal) {
          state.reads.push({ sessionId, path, signal })
          if (holdReads) return new Promise((resolve) => pendingReads.push(resolve))
          if (options.readResult !== undefined) return Promise.resolve(options.readResult(sessionId, path))
          return ok(defaultReadResult(sessionId, path).value)
        },
      },
    },
    sessions: { list: { getSnapshot: () => ({ byId }) } },
    contextMenus: {
      register(contribution) {
        state.menuContributions.push(contribution)
        let active = true
        return () => {
          if (!active) return
          active = false
          state.menuUnregistered.push(contribution.id)
        }
      },
      notify(text, success) { state.notices.push({ text, success }) },
    },
    locale: {
      register(ns, dicts) {
        state.localeRegistrations.push({ ns, dicts })
        return () => { state.localeUnregistered.push(ns) }
      },
      bind(ns) {
        return (key) => {
          const entry = state.localeRegistrations.find(r => r.ns === ns)
          return entry?.dicts?.[state.locale]?.[key] ?? key
        }
      },
    },
    effect(fn) { cleanups.push(fn() ?? (() => {})) },
  }

  const cleanups = []
  let registration = null
  window.__ModuleLoader__ = { load(def) { registration = def } }

  /** A minimal Response stand-in: only ok/status/json are read by the client. */
  function jsonResponse(value, status = 200) {
    return { ok: status >= 200 && status < 300, status, json: async () => value }
  }
  let fetchImpl = options.fetch ?? ((url, init) => {
    if ((init?.method ?? 'GET') === 'GET') return Promise.resolve(jsonResponse({ supported: false }))
    return Promise.resolve(jsonResponse(undefined, 204))
  })
  new Function('window', 'document', 'MutationObserver', 'Element', 'fetch', source)(
    window, document, FakeMutationObserver, FakeElement,
    (url, init) => {
      state.fetches.push({ url, method: init?.method ?? 'GET', headers: init?.headers, body: init?.body, signal: init?.signal })
      return fetchImpl(url, init)
    },
  )

  /** Last pointerdown position, so moves without coordinates still mean movement. */
  let pointer = { x: 0, y: 0 }

  const harness = {
    window,
    document,
    body,
    head,
    state,
    clock,
    Element: FakeElement,
    get observer() { return observer },
    get observerRoot() { return observerRoot },

    /** Build an element; attributes use the same names the Host prints. */
    el(name, attributes) { return new FakeElement(name, attributes) },

    /** Load the plugin's browser half and run its apply(ctx). */
    mount() {
      const plugin = registration.factory()
      for (const name of ['fileDrag', 'contextMenus', 'locale']) {
        if (!plugin.inject.includes(name)) throw new Error(name + ' is no longer injected')
      }
      plugin.apply(ctx)
      return plugin
    },

    dispose() {
      for (const fn of cleanups.splice(0).reverse()) fn()
    },

    /** Replace the fetch implementation used by the client script. */
    setFetch(fn) { fetchImpl = fn },
    /** Build a minimal Response stand-in for a fetch mock. */
    response(value, status = 200) { return jsonResponse(value, status) },

    /** Dispatch one of the window-level events the plugin listens for. */
    fire(type, target, props = {}) {
      const event = {
        type,
        target,
        defaultPrevented: false,
        preventDefault() { this.defaultPrevented = true },
        ...props,
      }
      for (const fn of [...(listeners.get(type) ?? [])]) fn(event)
      return event
    },

    pointerDown(target, props = {}) {
      const event = harness.fire('pointerdown', target, {
        button: 0, buttons: 1, altKey: false, pointerId: 1, isPrimary: true, clientX: 0, clientY: 0, ...props,
      })
      pointer = { x: event.clientX, y: event.clientY }
      return event
    },
    pointerMove(target, props = {}) {
      // A move without coordinates means "moved 10 px" from the last press.
      return harness.fire('pointermove', target, {
        buttons: 1, pointerId: 1, isPrimary: true, clientX: pointer.x + 10, clientY: pointer.y, ...props,
      })
    },
    pointerUp(target, props = {}) {
      return harness.fire('pointerup', target, { ...props })
    },
    dragStart(target, props = {}) {
      return harness.fire('dragstart', target, { altKey: false, dataTransfer: harness.transfer(), ...props })
    },

    transfer() {
      const data = new Map()
      return {
        effectAllowed: 'none',
        items: { clear() {} },
        types: [],
        setData(type, value) { data.set(type, String(value)) },
        getData(type) { return data.get(type) ?? '' },
      }
    },

    /** Settle pending promises (the plugin awaits mocked Remote results). */
    async flush() {
      for (let i = 0; i < 5; i += 1) await Promise.resolve()
      await new Promise((resolve) => setImmediate(resolve))
    },

    holdReads(value) { holdReads = value },
    /** Resolve the read at a given index with a Remote Result. */
    resolveRead(index, result) { pendingReads[index](result) },
    pendingReadCount() { return pendingReads.length },
    listenerCount(type) { return listeners.get(type)?.size ?? 0 },
  }

  /** Result for a path the Host refuses as a directory. */
  harness.notRegularFile = (path) => ({
    ok: false,
    error: { code: 'workspace-file/not-regular-file', path, kind: 'directory' },
  })

  return harness
}
