// Safety check before pushing the public repository or uploading it to GitHub.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const required = [
  'package.json',
  'cordis.patch.yml',
  'index.js',
  'bridge.js',
  'context.js',
  'icon.svg',
  'locale/en.json',
  'locale/zh.json',
  'docs/DETAIL.md',
  'docs/DETAIL.zh.md',
  'extension/manifest.json',
  'extension/background.js',
  'extension/page-reader.js',
  'extension/bridge-config.example.js',
  '.gitignore',
  'LICENSE',
]
const forbidden = ['bridge-token.txt', 'extension/bridge-config.js']
const failures = []

for (const file of required) {
  if (!existsSync(join(root, file))) failures.push(`缺少必需文件: ${file}`)
}
for (const file of forbidden) {
  if (existsSync(join(root, file))) failures.push(`存在不应上传的本地令牌文件: ${file}`)
}

const patch = readFileSync(join(root, 'cordis.patch.yml'), 'utf8')
if (/^\s*token\s*:/m.test(patch)) failures.push('cordis.patch.yml 仍包含 token 配置')

const background = readFileSync(join(root, 'extension', 'background.js'), 'utf8')
if (/const\s+TOKEN\s*=\s*['"][0-9a-f]{32,}['"]/i.test(background)) {
  failures.push('extension/background.js 仍包含硬编码令牌')
}

if (failures.length > 0) {
  console.error(failures.join('\n'))
  process.exit(1)
}
console.log('上传前检查通过：没有本地令牌文件，插件配置和扩展源码中也没有硬编码令牌。')
