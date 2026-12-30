export function isSupportedUrl(value) {
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

/**
 * Read the active tab's title, URL, and current selection.
 * Full page text is never requested.
 */
export async function readActivePage(tabs, scripting) {
  let tab
  try {
    const list = await tabs.query({ active: true, lastFocusedWindow: true })
    tab = list[0]
  } catch (error) {
    return { ok: false, error: String(error?.message ?? error) }
  }
  if (!tab || typeof tab.id !== 'number' || typeof tab.url !== 'string') {
    return { ok: false, error: 'no-active-tab' }
  }
  if (!isSupportedUrl(tab.url)) {
    return { ok: false, error: 'unsupported-page' }
  }
  let selection = ''
  try {
    const results = await scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        const current = window.getSelection()
        return current ? String(current.toString()) : ''
      },
    })
    if (Array.isArray(results) && typeof results[0]?.result === 'string') {
      selection = results[0].result
    }
  } catch {
    // Some pages (for example built-in viewers) block injected scripts.
    // Title and URL are still useful, so keep them with an empty selection.
    selection = ''
  }
  return {
    ok: true,
    url: tab.url,
    title: typeof tab.title === 'string' ? tab.title : '',
    selection: selection.slice(0, 20_000),
  }
}
