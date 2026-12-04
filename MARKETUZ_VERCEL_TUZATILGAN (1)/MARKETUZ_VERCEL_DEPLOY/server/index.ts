import { existsSync, readFileSync, statSync } from 'node:fs'
import { join, normalize, extname } from 'node:path'
import { HttpError, assertSameOrigin, cookies, ip, json, rateLimit } from './http'
import { match, post as registerPost } from './router'
import { trackEvent } from './db'
import { currentUser } from './auth'
import { SESSION_COOKIE } from './http'
import { handleTelegramUpdate, startOutboxLoop, startTelegramPolling, telegramWebhookSecret } from './telegram'
import { registerSocket, unregisterSocket } from './realtime'

// Side-effect imports: each module registers its routes.
import './routes/public'
import './routes/account'
import './routes/seller'
import './routes/chat'
import './routes/ai'
import './routes/admin'

const PORT = Number(process.env.MARKETUZ_PORT || (process.env.NODE_ENV === 'production' ? process.env.PORT || 8788 : 8788))
const HOST = process.env.HOST || (process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1')
const CLIENT_DIR = join(import.meta.dir, '..', 'dist', 'client')
const UPLOAD_DIR = join(import.meta.dir, '..', 'data', 'uploads')

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
}

function fileResponse(path: string, cache = 'public, max-age=31536000, immutable') {
  const body = readFileSync(path)
  return new Response(body, {
    headers: {
      'content-type': MIME[extname(path).toLowerCase()] || 'application/octet-stream',
      'cache-control': cache,
      'x-content-type-options': 'nosniff',
    },
  })
}

/** Only serves files that resolve inside `root`; rejects traversal and dotfiles. */
function safeFile(root: string, relative: string, cache?: string): Response | null {
  const target = normalize(join(root, relative))
  if (!target.startsWith(normalize(root))) return null
  if (relative.split(/[\\/]/).some((p) => p.startsWith('.'))) return null
  if (!existsSync(target) || !statSync(target).isFile()) return null
  return fileResponse(target, cache)
}

registerPost('/api/telegram/webhook', async (ctx) => {
  rateLimit(`tg:${ip(ctx.req)}`, 120, 60_000)
  const secret = await telegramWebhookSecret()
  if (secret) {
    const provided = ctx.req.headers.get('x-telegram-bot-api-secret-token')
    if (provided !== secret) throw new HttpError(401, 'Webhook secret mos emas')
  }
  const update = await ctx.req.json().catch(() => ({}))
  const result = await handleTelegramUpdate(update)
  return { ok: result.ok }
})

const visits = new Map<string, number>()

const securityHeaders = {
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(), microphone=(self), geolocation=()',
}

const server = Bun.serve<{ userId: string }>({
  port: PORT,
  hostname: HOST,
  idleTimeout: 60,
  maxRequestBodySize: 8 * 1024 * 1024,
  websocket: {
    open(ws) {
      registerSocket(ws)
      ws.send(JSON.stringify({ type: 'ready', userId: ws.data.userId }))
    },
    message(ws, raw) {
      try {
        const msg = JSON.parse(String(raw))
        if (msg?.type === 'ping') ws.send(JSON.stringify({ type: 'pong', at: Date.now() }))
      } catch {
        /* ignore malformed frames */
      }
    },
    close(ws) {
      unregisterSocket(ws)
    },
  },
  async fetch(req) {
    const url = new URL(req.url)
    const path = url.pathname

    try {
      /* ── websocket ─────────────────────────────────────────────── */
      if (path === '/api/ws') {
        const user = await currentUser(req)
        if (!user) return unauthorizedWs()
        if (server.upgrade(req, { data: { userId: user.id } })) return undefined as unknown as Response
        return json({ error: 'WebSocket ulanishi mumkin emas' }, 426)
      }

      /* ── api ───────────────────────────────────────────────────── */
      if (path.startsWith('/api/')) {
        const found = match(req.method, path)
        if (!found) return json({ error: 'API yo‘li topilmadi', code: 'not_found' }, 404)
        if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) assertSameOrigin(req)
        const user = await currentUser(req)
        const result = await found.handler({ req, params: found.params, url, user })
        if (result instanceof Response) return withHeaders(result)
        return withHeaders(json(result ?? { ok: true }))
      }

      /* ── uploaded files ────────────────────────────────────────── */
      if (path.startsWith('/uploads/')) {
        const file = safeFile(UPLOAD_DIR, path.slice('/uploads/'.length), 'public, max-age=86400')
        return file ?? new Response('Fayl topilmadi', { status: 404 })
      }

      /* ── client (production) ───────────────────────────────────── */
      if (existsSync(join(CLIENT_DIR, 'index.html'))) {
        const relative = path === '/' ? 'index.html' : path.replace(/^\/+/, '')
        const isAsset = extname(relative) !== ''
        const file = isAsset ? safeFile(CLIENT_DIR, relative, 'public, max-age=31536000, immutable') : null
        if (file) return withHeaders(file)
        if (!isAsset) {
          const visitor = cookies(req)[SESSION_COOKIE] ? null : ip(req)
          if (visitor) {
            const last = visits.get(visitor) ?? 0
            if (Date.now() - last > 1_800_000) {
              visits.set(visitor, Date.now())
              await trackEvent('visit', { path })
            }
          }
          return withHeaders(new Response(readFileSync(join(CLIENT_DIR, 'index.html')), {
            headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' },
          }))
        }
      }

      return new Response('Topilmadi', { status: 404 })
    } catch (err) {
      if (err instanceof HttpError) {
        return withHeaders(json({ error: err.message, code: err.code ?? 'error' }, err.status))
      }
      console.error('[marketuz] unhandled:', err)
      return withHeaders(json({ error: 'Serverda kutilmagan xato. Qayta urinib ko‘ring.', code: 'server_error' }, 500))
    }
  },
  error(err) {
    console.error('[marketuz] server error:', err)
    return json({ error: 'Server xatosi' }, 500)
  },
})

function withHeaders(res: Response) {
  for (const [k, v] of Object.entries(securityHeaders)) if (!res.headers.has(k)) res.headers.set(k, v)
  return res
}

function unauthorizedWs() {
  return new Response('Unauthorized', { status: 401 })
}

await startOutboxLoop()
startTelegramPolling()

console.log(`\n  MARKETUZ server → http://${HOST}:${server.port}`)
if (!process.env.AI_API_KEY) console.log('  AI: sozlanmagan (AI_API_KEY yo‘q) — AI sahifalari halol xabar ko‘rsatadi')
if (!process.env.TELEGRAM_BOT_TOKEN) console.log('  Telegram: admin panel → Integratsiyalar bo‘limidan ulanadi')
if (!existsSync(join(CLIENT_DIR, 'index.html'))) console.log('  Client build topilmadi — dev rejimida Vite (5273) dan foydalaning')

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    console.log(`\n  ${signal} — server to‘xtatilmoqda`)
    server.stop(true)
    process.exit(0)
  })
}
