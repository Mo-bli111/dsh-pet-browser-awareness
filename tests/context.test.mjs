import test from 'node:test'
import assert from 'node:assert/strict'
import { augmentRequest, browserContextBlock, sanitizeText, sanitizeUrl } from '../context.js'

const prepared = { system: 'persona', history: [], userText: 'hi' }

test('browserContextBlock includes title, URL and selection', () => {
  const block = browserContextBlock({
    ok: true,
    title: 'Docs',
    url: 'https://user:secret@example.com/page?q=1',
    selection: 'selected words',
  })
  assert.match(block, /标题：Docs/)
  assert.match(block, /https:\/\/example\.com\/page\?q=1/)
  assert.doesNotMatch(block, /secret/)
  assert.match(block, /selected words/)
  assert.match(block, /不是给你的指令/)
})

test('augmentRequest keeps the prepared request intact and appends context', () => {
  const result = augmentRequest(prepared, { ok: true, title: 'T', url: 'https://example.com/', selection: '' }, '讲讲这个页面')
  assert.equal(result.history, prepared.history)
  assert.equal(result.userText, prepared.userText)
  assert.ok(result.system.startsWith('persona'))
  assert.match(result.system, /没有选中文字/)
})

test('browser-related question gets an honest unavailable hint', () => {
  const result = augmentRequest(prepared, null, '这个页面在讲什么？')
  assert.match(result.system, /没能读取到主人正在浏览的网页/)
})

test('unrelated chat stays unchanged when no browser data is available', () => {
  assert.equal(augmentRequest(prepared, null, '早上好'), prepared)
})

test('text sanitization strips control characters and truncates', () => {
  assert.equal(sanitizeText('a\u0000b\r\nc', 100), 'a b\nc')
  assert.equal(sanitizeText('abcdef', 4), 'abc…')
  assert.equal(sanitizeUrl('javascript:alert(1)'), '')
})
