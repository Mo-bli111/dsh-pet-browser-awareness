import http from 'node:http'
import { randomUUID, timingSafeEqual } from 'node:crypto'

const MAX_BODY_BYTES = 128 * 1024
const MAX_SELECTION_CHARS = 20_000
const RESPONSE_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Cache-Control': 'no-store',
  'Content-Type': 'application/json; charset=utf-8',
}

function tokenMatches(expected, actual) {
  if (typeof actual !== 'string') return false
  const left = Buffer.from(expected)
  const right = Buffer.from(actual)
  return left.length === right.length && timingSafeEqual(left, right)
}

function writeJson(res, status, payload) {
  if (res.headersSent || res.writableEnded) return
  res.writeHead(status, RESPONSE_HEADERS)
  res.end(JSON.stringify(payload))
}

function readBody(req, limit = MAX_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > limit) {
        reject(new Error('body-too-large'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

/**
 * Validate the page snapshot posted by the browser extension.
 * Only ordinary web pages are accepted; everything else resolves to "no data".
 */
export function normalizePage(value) {
  if (!value || typeof value !== 'object' || value.ok !== true) return null
  if (typeof value.url !== 'string' || typeof value.title !== 'string') return null
  let url
  try {
    url = new URL(value.url)
  } catch {
    return null
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
  url.username = ''
  url.password = ''
  return {
    ok: true,
    title: value.title.slice(0, 1000),
    url: url.href.slice(0, 2000),
    selection: typeof value.selection === 'string' ? value.selection.slice(0, MAX_SELECTION_CHARS) : '',
  }
}

/**
 * Loopback-only bridge between the dsh-pet host plugin and the browser extension.
 *
 * The extension keeps a long-poll request open. When a pet chat needs the current
 * page, the host answers the poll with a request id; the extension reads the
 * active tab and posts the snapshot back. Page data stays in memory until the
 * pending read settles, and is never persisted or logged.
 */
export function createBridge({
  port = 7341,
  host = '127.0.0.1',
  token,
  requestTimeoutMs = 1500,
  pollTimeoutMs = 15_000,
  log,
} = {}) {
  if (typeof token !== 'string' || token.length < 16) {
    throw new Error('bridge token must be at least 16 characters')
  }

  /** @type {Map<string, {id:string, delivered:boolean, resolve:(value: any) => void, timer: NodeJS.Timeout}>} */
  const pending = new Map()
  /** @type {Array<{res: import('node:http').ServerResponse, timer: NodeJS.Timeout | null, done: boolean}>} */
  const polls = []
  let server = null
  let startPromise = null
  let listening = false
  let closing = false

  function removePoll(waiter) {
    if (waiter.done) return
    waiter.done = true
    if (waiter.timer) clearTimeout(waiter.timer)
    const index = polls.indexOf(waiter)
    if (index >= 0) polls.splice(index, 1)
  }

  function deliverPending() {
    while (polls.length > 0) {
      const waiter = polls[0]
      let entry = null
      for (const candidate of pending.values()) {
        if (!candidate.delivered) {
          entry = candidate
          break
        }
      }
      if (!entry) break
      polls.shift()
      clearTimeout(waiter.timer)
      waiter.done = true
      entry.delivered = true
      writeJson(waiter.res, 200, { requestId: entry.id })
    }
  }

  function settle(id, value) {
    const entry = pending.get(id)
    if (!entry) return false
    clearTimeout(entry.timer)
    pending.delete(id)
    entry.resolve(value)
    return true
  }

  async function handle(req, res) {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, RESPONSE_HEADERS)
      res.end()
      return
    }

    let url
    try {
      url = new URL(req.url ?? '/', `http://${host}`)
    } catch {
      writeJson(res, 400, { ok: false, error: 'bad-url' })
      return
    }

    if (!tokenMatches(token, url.searchParams.get('token'))) {
      writeJson(res, 401, { ok: false, error: 'unauthorized' })
      return
    }

    if (req.method === 'GET' && url.pathname === '/v1/health') {
      writeJson(res, 200, { ok: true })
      return
    }

    if (req.method === 'GET' && url.pathname === '/v1/pending') {
      if (closing) {
        writeJson(res, 503, { ok: false, error: 'closing' })
        return
      }
      const waiter = { res, timer: null, done: false }
      waiter.timer = setTimeout(() => {
        if (waiter.done) return
        removePoll(waiter)
        writeJson(res, 200, {})
      }, pollTimeoutMs)
      polls.push(waiter)
      res.on('close', () => removePoll(waiter))
      deliverPending()
      return
    }

    if (req.method === 'POST' && url.pathname === '/v1/page') {
      const id = url.searchParams.get('id')
      if (!id || !pending.has(id)) {
        writeJson(res, 404, { ok: false, error: 'unknown-request' })
        return
      }
      let parsed
      try {
        const raw = await readBody(req)
        parsed = JSON.parse(raw)
      } catch {
        settle(id, null)
        writeJson(res, 400, { ok: false, error: 'bad-json' })
        return
      }
      settle(id, normalizePage(parsed))
      writeJson(res, 200, { ok: true })
      return
    }

    writeJson(res, 404, { ok: false, error: 'not-found' })
  }

  function start() {
    if (startPromise) return startPromise
    closing = false
    startPromise = new Promise((resolve, reject) => {
      const candidate = http.createServer((req, res) => {
        handle(req, res).catch((error) => {
          if (log) log.warn('bridge request failed: ' + (error?.message ?? String(error)))
          writeJson(res, 500, { ok: false, error: 'internal-error' })
        })
      })
      candidate.on('clientError', (_error, socket) => socket.destroy())
      candidate.once('error', (error) => {
        startPromise = null
        reject(error)
      })
      candidate.listen(port, host, () => {
        server = candidate
        listening = true
        resolve(candidate.address().port)
      })
    })
    return startPromise
  }

  function requestPage(timeoutMs = requestTimeoutMs) {
    if (!listening || closing) return Promise.resolve(null)
    const id = randomUUID()
    const wait = Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : requestTimeoutMs
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        if (pending.delete(id)) resolve(null)
      }, Math.max(50, wait))
      pending.set(id, { id, delivered: false, resolve, timer })
      deliverPending()
    })
  }

  async function close() {
    closing = true
    if (startPromise) {
      try {
        await startPromise
      } catch {
        // The server never started; there is nothing to close.
      }
    }
    for (const waiter of [...polls]) {
      removePoll(waiter)
      writeJson(waiter.res, 503, { ok: false, error: 'closing' })
    }
    for (const entry of pending.values()) {
      clearTimeout(entry.timer)
      entry.resolve(null)
    }
    pending.clear()
    const current = server
    server = null
    listening = false
    if (current) {
      await new Promise((resolve) => {
        current.close(() => resolve())
        current.closeAllConnections?.()
      })
    }
  }

  return {
    start,
    close,
    requestPage,
    isListening: () => listening && !closing,
  }
}
