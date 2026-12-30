// Enable the browser-awareness memory provider in dsh-pet's user config.
// Usage: node set-pet-provider.cjs <path-to-main-config.jsonc>
const fs = require('node:fs')

const configPath = process.argv[2]
if (!configPath) {
  console.error('missing path to main-config.jsonc')
  process.exit(1)
}
const source = fs.readFileSync(configPath, 'utf8')
const current = source.match(/"provider"\s*:\s*"([^"]+)"/g) ?? []
if (current.length !== 1) {
  console.error(`expected exactly one provider field, found ${current.length}`)
  process.exit(1)
}
const backupPath = `${configPath}.bak-before-browser-awareness-${Date.now()}`
fs.copyFileSync(configPath, backupPath)
const next = source.replace(
  /("memory"\s*:\s*\{[\s\S]*?"provider"\s*:\s*)"[^"]+"/,
  '$1"browser-awareness"',
)
if (next === source && !/"provider"\s*:\s*"browser-awareness"/.test(source)) {
  console.error('memory provider field was not found')
  process.exit(1)
}
JSON.parse(next)
fs.writeFileSync(configPath, next, 'utf8')
console.log(`provider=browser-awareness`)
console.log(`backup=${backupPath}`)
