import type { IncomingMessage, ServerResponse } from 'node:http'
import { Readable } from 'node:stream'
import { match, post } from '../server/router'
import { currentUser } from '../server/auth'
import { assertSameOrigin, HttpError, ip, json, rateLimit } from '../server/http'
import { handleTelegramUpdate, telegramWebhookSecret } from '../server/telegram'

// Route registration is intentionally separated from server/index.ts so Vercel
// does not start a long-lived Bun.serve/WebSocket or polling process.
import '../server/routes/public'
import '../server/routes/account'
import '../server/routes/seller'
import '../server/routes/chat'
import '../server/routes/ai'
import '../server/routes/admin'

post('/api/telegram/webhook', async (ctx) => {
  rateLimit(`tg:${ip(ctx.req)}`, 120, 60_000)
  const secret = await telegramWebhookSecret()
  if (secret && ctx.req.headers.get('x-telegram-bot-api-secret-token') !== secret) {
    throw new HttpError(401, 'Webhook secret mos emas')
  }
  const update = await ctx.req.json().catch(() => ({}))
  const result = await handleTelegramUpdate(update)
  return { ok: result.ok }
})

const securityHeaders: Record<string, string> = {
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(), microphone=(self), geolocation=()',
}

function applyHeaders(res: ServerResponse, headers: Headers) {
  headers.forEach((value, key) => res.setHeader(key, value))
  for (const [key, value] of Object.entries(securityHeaders)) if (!res.hasHeader(key)) res.setHeader(key, value)
}

async function toWebRequest(req: IncomingMessage): Promise<Request> {
  const host = req.headers.host || process.env.VERCEL_URL || 'localhost'
  const proto = (req.headers['x-forwarded-proto'] as string) || 'https'
  const url = new URL(req.url || '/', `${proto}://${host}`)
  const headers = new Headers()
  for (const [key, value] of Object.entries(req.headers)) {
    if (Array.isArray(value)) value.forEach((v) => headers.append(key, v))
    else if (value !== undefined) headers.set(key, String(value))
  }
  const method = (req.method || 'GET').toUpperCase()
  if (method === 'GET' || method === 'HEAD') return new Request(url, { method, headers })
  const body = Readable.toWeb(req) as ReadableStream<Uint8Array>
  return new Request(url, { method, headers, body, duplex: 'half' } as RequestInit & { duplex: 'half' })
}

export const config = { api: { bodyParser: false } }

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    const request = await toWebRequest(req)
    const url = new URL(request.url)
    if (request.method === 'OPTIONS') {
      res.statusCode = 204
      applyHeaders(res, new Headers())
      res.end()
      return
    }
    const found = match(request.method, url.pathname)
    if (!found) {
      const response = json({ error: 'API yo‘li topilmadi', code: 'not_found' }, 404)
      res.statusCode = response.status
      applyHeaders(res, response.headers)
      res.end(Buffer.from(await response.arrayBuffer()))
      return
    }
    if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method) && url.pathname !== '/api/telegram/webhook') assertSameOrigin(request)
    const user = await currentUser(request)
    const result = await found.handler({ req: request, params: found.params, url, user })
    const response = result instanceof Response ? result : json(result ?? { ok: true })
    res.statusCode = response.status
    applyHeaders(res, response.headers)
    res.end(Buffer.from(await response.arrayBuffer()))
  } catch (error) {
    const e = error as Error
    const response = error instanceof HttpError
      ? json({ error: error.message, code: error.code ?? 'error' }, error.status)
      : json({ error: 'Serverda kutilmagan xato. Qayta urinib ko‘ring.', code: 'server_error' }, 500)
    console.error('[MARKETUZ API]', e)
    res.statusCode = response.status
    applyHeaders(res, response.headers)
    res.end(Buffer.from(await response.arrayBuffer()))
  }
}
