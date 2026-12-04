export class HttpError extends Error {
  status: number
  code?: string
  constructor(status: number, message: string, code?: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

export const bad = (msg: string) => new HttpError(400, msg, 'invalid_request')
export const unauthorized = (msg = 'Avval tizimga kiring') => new HttpError(401, msg, 'unauthorized')
export const forbidden = (msg = 'Ruxsat yo‘q') => new HttpError(403, msg, 'forbidden')
export const notFound = (msg = 'Topilmadi') => new HttpError(404, msg, 'not_found')

export function json(data: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  })
}

export async function body<T = any>(req: Request): Promise<T> {
  const raw = req.headers.get('content-type') || ''
  if (!raw.includes('application/json')) throw bad('JSON yuborilishi kerak')
  const len = Number(req.headers.get('content-length') || 0)
  if (len > 6_000_000) throw new HttpError(413, 'So‘rov hajmi juda katta')
  try {
    return (await req.json()) as T
  } catch {
    throw bad('Noto‘g‘ri JSON')
  }
}

export function cookies(req: Request): Record<string, string> {
  const out: Record<string, string> = {}
  const header = req.headers.get('cookie')
  if (!header) return out
  for (const part of header.split(';')) {
    const i = part.indexOf('=')
    if (i < 0) continue
    out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim())
  }
  return out
}

export const SESSION_COOKIE = 'marketuz_session'

export function sessionCookie(token: string, maxAge = 60 * 60 * 24 * 30) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`
}
export function clearCookie() {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`
}

export function ip(req: Request): string {
  const fwd = req.headers.get('x-forwarded-for')
  if (fwd) return fwd.split(',')[0].trim()
  return req.headers.get('x-real-ip') || '127.0.0.1'
}

export function assertSameOrigin(req: Request) {
  const origin = req.headers.get('origin')
  if (!origin) return
  const allowed = new Set<string>()
  if (process.env.PUBLIC_ORIGIN) allowed.add(new URL(process.env.PUBLIC_ORIGIN).origin)
  const proto = req.headers.get('x-forwarded-proto') || 'http'
  const host = req.headers.get('host')
  if (host) allowed.add(`${proto}://${host}`)
  allowed.add(`http://${host}`)
  if (!allowed.has(origin)) throw forbidden('Boshqa domendan yuborilgan so‘rov rad etildi')
}

/* ── validation ─────────────────────────────────────────────────────── */

export function text(value: unknown, field: string, { min = 1, max = 200, optional = false } = {}): string {
  if (value === undefined || value === null || value === '') {
    if (optional) return ''
    throw bad(`${field} to‘ldirilishi shart`)
  }
  const s = String(value).trim()
  if (s.length < min) throw bad(`${field} kamida ${min} belgidan iborat bo‘lishi kerak`)
  if (s.length > max) throw bad(`${field} ${max} belgidan oshmasligi kerak`)
  return s
}

export function phone(value: unknown, field = 'Telefon raqami'): string {
  const s = String(value ?? '').replace(/[\s\-()]/g, '')
  if (!/^\+?\d{9,15}$/.test(s)) throw bad(`${field} noto‘g‘ri formatda (masalan +998901234567)`)
  return s.startsWith('+') ? s : '+' + s
}

export function int(value: unknown, field: string, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}): number {
  const n = Number(value)
  if (!Number.isFinite(n) || !Number.isInteger(n)) throw bad(`${field} butun son bo‘lishi kerak`)
  if (n < min) throw bad(`${field} ${min} dan kichik bo‘lmasligi kerak`)
  if (n > max) throw bad(`${field} ${max} dan katta bo‘lmasligi kerak`)
  return n
}

export function email(value: unknown): string {
  const s = String(value ?? '').trim().toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(s)) throw bad('Email manzil noto‘g‘ri')
  return s
}

export function oneOf<T extends string>(value: unknown, allowed: readonly T[], field: string): T {
  const s = String(value ?? '') as T
  if (!allowed.includes(s)) throw bad(`${field} uchun ruxsat etilgan qiymatlar: ${allowed.join(', ')}`)
  return s
}

/** Very small HTML sanitizer for user text rendered as text (never innerHTML). */
export function clean(value: string): string {
  return value.replace(/<\s*\/?\s*(script|iframe|object|embed|style)[^>]*>/gi, '')
}

/* ── rate limiting ──────────────────────────────────────────────────── */

const buckets = new Map<string, { count: number; reset: number }>()

export function rateLimit(key: string, limit: number, windowMs: number) {
  const nowMs = Date.now()
  const bucket = buckets.get(key)
  if (!bucket || bucket.reset < nowMs) {
    buckets.set(key, { count: 1, reset: nowMs + windowMs })
    return
  }
  bucket.count++
  if (bucket.count > limit) {
    throw new HttpError(429, 'Juda ko‘p so‘rov. Bir oz kutib, qayta urinib ko‘ring.', 'rate_limited')
  }
}

setInterval(() => {
  const nowMs = Date.now()
  for (const [k, v] of buckets) if (v.reset < nowMs) buckets.delete(k)
}, 60_000).unref?.()
