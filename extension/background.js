import { readActivePage } from './page-reader.js'
import { BRIDGE_TOKEN } from './bridge-config.js'

const PORT = 7341
const TOKEN = BRIDGE_TOKEN
const BASE = `http://127.0.0.1:${PORT}`
const POLL_TIMEOUT_MS = 25_000

let polling = false
let lastConnected = false

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function setConnected(value) {
  if (lastConnected === value && value !== undefined) return
  lastConnected = value
  try {
    chrome.action.setBadgeText({ text: value ? '●' : '○' })
    chrome.action.setBadgeBackgroundColor({ color: value ? '#2EA44F' : '#8A8F98' })
  } catch {
    // The badge is cosmetic; polling still works without it.
  }
}

async function isEnabled() {
  try {
    const value = await chrome.storage.local.get('enabled')
    return value.enabled !== false
  } catch {
    return true
  }
}

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), POLL_TIMEOUT_MS)
  try {
    return await fetch(url, { ...options, signal: controller.signal, cache: 'no-store' })
  } finally {
    clearTimeout(timer)
  }
}

async function pollOnce() {
  const response = await fetchWithTimeout(`${BASE}/v1/pending?token=${encodeURIComponent(TOKEN)}`)
  if (!response.ok) throw new Error(`bridge ${response.status}`)
  const data = await response.json()
  setConnected(true)
  if (!data || typeof data.requestId !== 'string') return

  const page = await readActivePage(chrome.tabs, chrome.scripting)
  await fetchWithTimeout(
    `${BASE}/v1/page?token=${encodeURIComponent(TOKEN)}&id=${encodeURIComponent(data.requestId)}`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(page),
    },
  )
}

async function loop() {
  if (polling) return
  polling = true
  try {
    while (true) {
      if (!(await isEnabled())) {
        setConnected(false)
        await sleep(1500)
        continue
      }
      try {
        await pollOnce()
      } catch {
        setConnected(false)
        await sleep(2000)
      }
    }
  } finally {
    polling = false
  }
}

function ensureLoop() {
  void loop()
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'dsh-pet-bridge-status') {
    sendResponse({ connected: lastConnected })
  }
})

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get('enabled').then((value) => {
    if (value.enabled === undefined) void chrome.storage.local.set({ enabled: true })
  })
  ensureLoop()
})

chrome.runtime.onStartup.addListener(ensureLoop)
chrome.alarms.onAlarm.addListener(ensureLoop)
void chrome.alarms.create('dsh-pet-bridge-watch', { periodInMinutes: 0.5 })
setInterval(() => {
  void chrome.runtime.getPlatformInfo().catch(() => {})
}, 20_000)

ensureLoop()
