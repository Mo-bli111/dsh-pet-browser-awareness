const checkbox = document.getElementById('enabled')
const statusElement = document.getElementById('status')

function renderEnabled(enabled) {
  checkbox.checked = enabled
  if (!enabled) {
    statusElement.textContent = '已暂停共享，不会读取页面。'
    statusElement.dataset.ok = 'paused'
  } else {
    void refreshStatus()
  }
}

async function refreshStatus() {
  statusElement.textContent = '正在检查…'
  statusElement.dataset.ok = 'unknown'
  try {
    const result = await chrome.runtime.sendMessage({ type: 'dsh-pet-bridge-status' })
    if (result?.connected) {
      statusElement.textContent = '已连接本机桌宠插件，等待聊天读取。'
      statusElement.dataset.ok = 'true'
    } else {
      statusElement.textContent = '桌宠插件暂未响应：请确认 DSH 已启动并已启用配套插件。'
      statusElement.dataset.ok = 'false'
    }
  } catch {
    statusElement.textContent = '无法获取连接状态。'
    statusElement.dataset.ok = 'false'
  }
}

checkbox.addEventListener('change', async () => {
  const enabled = checkbox.checked
  await chrome.storage.local.set({ enabled })
  renderEnabled(enabled)
})

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.enabled) {
    renderEnabled(changes.enabled.newValue !== false)
  }
})

const stored = await chrome.storage.local.get('enabled')
renderEnabled(stored.enabled !== false)
