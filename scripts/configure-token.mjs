// Generate a local pairing token shared by the DSH host plugin and the browser extension.
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const tokenPath = join(root, 'bridge-token.txt')
const configPath = join(root, 'extension', 'bridge-config.js')
const force = process.argv.includes('--force')

let token = ''
if (!force && existsSync(tokenPath)) {
  const existing = readFileSync(tokenPath, 'utf8').trim()
  if (existing.length >= 16) token = existing
}

if (token) {
  console.log('已存在 bridge-token.txt，保留现有令牌；需要轮换请运行 node scripts/configure-token.mjs --force')
} else {
  token = randomBytes(24).toString('hex')
  writeFileSync(tokenPath, token + '\n', { encoding: 'utf8', mode: 0o600 })
  console.log('已生成 bridge-token.txt')
}

mkdirSync(join(root, 'extension'), { recursive: true })
writeFileSync(
  configPath,
  [
    '// Generated locally by scripts/configure-token.mjs.',
    '// This file contains a local pairing secret; do not commit it.',
    `export const BRIDGE_TOKEN = '${token}'`,
    '',
  ].join('\n'),
  'utf8',
)
console.log('已写入 extension/bridge-config.js')
console.log('接下来：在浏览器扩展页重新加载扩展；如果 DSH 已在运行，请在插件页重新加载本插件或重启 DSH。')
