import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createBridge } from './bridge.js'
import { PROVIDER_ID, augmentRequest } from './context.js'

export const name = 'dsh-pet-browser-awareness'

const TOKEN_FILE = fileURLToPath(new URL('./bridge-token.txt', import.meta.url))

function resolveToken(config) {
  if (typeof config?.token === 'string' && config.token.trim().length >= 16) return config.token.trim()
  const envToken = process.env.DSH_PET_BROWSER_TOKEN
  if (typeof envToken === 'string' && envToken.trim().length >= 16) return envToken.trim()
  try {
    const fileToken = readFileSync(TOKEN_FILE, 'utf8').trim()
    if (fileToken.length >= 16) return fileToken
  } catch {
    // Reported below with setup instructions.
  }
  return ''
}

/**
 * Host-only DSH bundle: runs a loopback bridge for the Chrome/Edge extension and
 * registers an optional dsh-pet memory provider that injects the current page
 * into pet chats on demand.
 */
export function apply(ctx, config = {}) {
  const logger = typeof ctx.logger === 'function' ? ctx.logger('dsh-pet-browser-awareness') : undefined
  const log = logger ?? {
    info: (...args) => console.info('[dsh-pet-browser-awareness]', ...args),
    warn: (...args) => console.warn('[dsh-pet-browser-awareness]', ...args),
  }

  const token = resolveToken(config)
  if (token.length < 16) {
    log.warn(
      '未找到配对令牌，浏览器桥接不会启动。请先在插件目录运行 node scripts/configure-token.mjs，然后重新加载本插件或重启 DSH',
    )
    return
  }

  const port = Number.isInteger(config?.port) && config.port >= 1 && config.port <= 65535 ? config.port : 7341
  const requestTimeoutMs =
    Number.isFinite(config?.requestTimeoutMs) && config.requestTimeoutMs > 0
      ? Math.min(config.requestTimeoutMs, 10_000)
      : 2500
  const bridge = createBridge({ port, token, requestTimeoutMs, log })

  ctx.effect(() => {
    let disposed = false
    bridge
      .start()
      .then((actualPort) => {
        if (!disposed) log.info(`浏览器桥接已监听 127.0.0.1:${actualPort}`)
      })
      .catch((error) => {
        if (!disposed) log.warn('浏览器桥接启动失败：' + (error?.message ?? String(error)))
      })
    return () => {
      disposed = true
      void bridge.close()
    }
  }, 'dsh-pet-browser-awareness: local browser bridge')

  ctx.inject(['petApi7340'], (scope) => {
    const memory = scope.petApi7340?.memory
    if (typeof memory?.register !== 'function') {
      log.warn('petApi7340.memory.register 不可用，未注册浏览器感知')
      return
    }

    const provider = {
      id: PROVIDER_ID,
      name: '浏览器感知（按需）',
      timeoutMs: 5000,
      recall: async (req) => {
        let page = null
        try {
          page = await bridge.requestPage()
        } catch (error) {
          log.warn('读取浏览器当前页失败：' + (error?.message ?? String(error)))
        }
        return augmentRequest(req.prepared, page, req.userText)
      },
    }

    try {
      scope.effect(() => memory.register(provider), 'dsh-pet-browser-awareness: memory provider')
      log.info('已注册浏览器感知对话扩展：' + PROVIDER_ID)
    } catch (error) {
      log.warn('注册浏览器感知失败：' + (error?.message ?? String(error)))
    }
  })
}
