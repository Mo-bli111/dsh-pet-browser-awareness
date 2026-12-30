import test from 'node:test'
import assert from 'node:assert/strict'
import { createBridge, normalizePage } from '../bridge.js'

const TOKEN = 'test-token-0123456789abcdef'

test('normalizePage only accepts ordinary http/https pages without credentials', () => {
  assert.equal(normalizePage(null), null)
  assert.equal(normalizePage({ ok: false }), null)
  assert.equal(normalizePage({ ok: true, url: 'chrome://settings', title: 'x' }), null)
  const page = normalizePage({
    ok: true,
    url: 'https://user:pass@example.com/path?q=1#frag',
    title: 'Example',
    selection: 'hello',
  })
  assert.equal(page.url, 'https://example.com/path?q=1#frag')
  assert.equal(page.selection, 'hello')
})

test('bridge rejects requests without the pairing token', async () => {
  const bridge = createBridge({ port: 0, token: TOKEN })
  try {
    const port = await bridge.start()
    const base = `http://127.0.0.1:${port}`
    const response = await fetch(`${base}/v1/health`)
    assert.equal(response.status, 401)
    const health = await fetch(`${base}/v1/health?token=${TOKEN}`)
    assert.equal(health.status, 200)
    assert.deepEqual(await health.json(), { ok: true })
  } finally {
    await bridge.close()
  }
})

test('requestPage resolves null when no extension is connected', async () => {
  const bridge = createBridge({ port: 0, token: TOKEN, requestTimeoutMs: 80 })
  try {
    await bridge.start()
    const started = Date.now()
    assert.equal(await bridge.requestPage(80), null)
    assert.ok(Date.now() - started >= 60)
  } finally {
    await bridge.close()
  }
})

test('bridge round-trips an extension page snapshot', async () => {
  const bridge = createBridge({ port: 0, token: TOKEN, requestTimeoutMs: 1500, pollTimeoutMs: 1000 })
  try {
    const port = await bridge.start()
    const base = `http://127.0.0.1:${port}`
    const pollPromise = fetch(`${base}/v1/pending?token=${TOKEN}`).then((response) => response.json())
    const pagePromise = bridge.requestPage(1500)
    const poll = await pollPromise
    assert.equal(typeof poll.requestId, 'string')
    const posted = await fetch(
      `${base}/v1/page?token=${TOKEN}&id=${encodeURIComponent(poll.requestId)}`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          ok: true,
          title: 'Example page',
          url: 'https://example.com/article?id=1',
          selection: 'selected text',
        }),
      },
    )
    assert.equal(posted.status, 200)
    const page = await pagePromise
    assert.equal(page.title, 'Example page')
    assert.equal(page.url, 'https://example.com/article?id=1')
    assert.equal(page.selection, 'selected text')
  } finally {
    await bridge.close()
  }
})

test('extension refusal resolves the pending request to null', async () => {
  const bridge = createBridge({ port: 0, token: TOKEN, requestTimeoutMs: 1500, pollTimeoutMs: 1000 })
  try {
    const port = await bridge.start()
    const base = `http://127.0.0.1:${port}`
    const pollPromise = fetch(`${base}/v1/pending?token=${TOKEN}`).then((response) => response.json())
    const pagePromise = bridge.requestPage(1500)
    const poll = await pollPromise
    await fetch(`${base}/v1/page?token=${TOKEN}&id=${encodeURIComponent(poll.requestId)}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ok: false, error: 'unsupported-page' }),
    })
    assert.equal(await pagePromise, null)
  } finally {
    await bridge.close()
  }
})
