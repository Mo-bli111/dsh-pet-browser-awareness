import test from 'node:test'
import assert from 'node:assert/strict'
import { apply } from '../index.js'

const TEST_PORT = 17341
const TOKEN = 'plugin-test-token-0123456789abcdef'

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

test('host plugin registers the pet provider and injects a live page snapshot', async () => {
  const cleanups = []
  let provider = null
  const ctx = {
    logger: () => ({ info: () => {}, warn: () => {} }),
    effect: (callback) => {
      const cleanup = callback()
      if (typeof cleanup === 'function') cleanups.push(cleanup)
    },
    inject: (_deps, callback) => {
      const scope = {
        petApi7340: {
          memory: {
            register: (definition) => {
              provider = definition
              return () => {}
            },
          },
        },
        effect: (callback) => {
          const cleanup = callback()
          if (typeof cleanup === 'function') cleanups.push(cleanup)
        },
      }
      callback(scope)
    },
  }

  try {
    apply(ctx, { port: TEST_PORT, token: TOKEN, requestTimeoutMs: 1000 })
    await delay(80)
    assert.equal(provider?.id, 'browser-awareness')

    const base = `http://127.0.0.1:${TEST_PORT}`
    const pollPromise = fetch(`${base}/v1/pending?token=${TOKEN}`).then((response) => response.json())
    const prepared = {
      system: '你是桌宠。',
      history: [{ role: 'user', content: '之前的话', ts: 1 }],
      userText: '看看我选中的这段',
    }
    const recallPromise = provider.recall({ petId: 'main', userText: prepared.userText, prepared, raw: {} })
    const poll = await pollPromise
    assert.equal(typeof poll.requestId, 'string')
    const posted = await fetch(`${base}/v1/page?token=${TOKEN}&id=${encodeURIComponent(poll.requestId)}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        ok: true,
        title: '测试页面',
        url: 'https://example.com/a',
        selection: '选中的文字',
      }),
    })
    assert.equal(posted.status, 200)
    const result = await recallPromise
    assert.equal(result.history, prepared.history)
    assert.equal(result.userText, prepared.userText)
    assert.match(result.system, /你是桌宠。/)
    assert.match(result.system, /标题：测试页面/)
    assert.match(result.system, /选中的文字/)
  } finally {
    for (const cleanup of cleanups.reverse()) cleanup()
    await delay(80)
  }
})
