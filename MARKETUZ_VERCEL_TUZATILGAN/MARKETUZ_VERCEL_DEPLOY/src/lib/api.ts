export class ApiError extends Error {
  status: number
  code?: string
  constructor(status: number, message: string, code?: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

const visitor = (() => {
  const key = 'marketuz_visitor'
  let v = localStorage.getItem(key)
  if (!v) {
    v = Math.random().toString(36).slice(2) + Date.now().toString(36)
    localStorage.setItem(key, v)
  }
  return v
})()

export async function api<T = any>(path: string, options: { method?: string; body?: unknown; form?: FormData } = {}): Promise<T> {
  const headers: Record<string, string> = { 'x-visitor': visitor }
  let payload: BodyInit | undefined
  if (options.form) payload = options.form
  else if (options.body !== undefined) {
    headers['content-type'] = 'application/json'
    payload = JSON.stringify(options.body)
  }
  const res = await fetch(path, {
    method: options.method ?? (payload ? 'POST' : 'GET'),
    headers,
    body: payload,
    credentials: 'same-origin',
  })
  const text = await res.text()
  let data: any = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    // A Vercel rewrite can accidentally return index.html for an /api request.
    // Never treat an HTML page as a successful JSON API response.
    if (res.ok) {
      const contentType = res.headers.get('content-type') || ''
      const isHtml = contentType.includes('text/html') || /^\s*<!doctype html/i.test(text)
      throw new ApiError(
        502,
        isHtml
          ? 'API manzili HTML sahifa qaytardi. Vercel API routing sozlamasini tekshirish kerak.'
          : 'Server API uchun JSON o‘rniga noto‘g‘ri javob qaytardi.',
        'invalid_api_response',
      )
    }
    data = { error: text.slice(0, 500) }
  }
  if (!res.ok) throw new ApiError(res.status, data?.error || `Xatolik (${res.status})`, data?.code)
  return data as T
}

export type Category = { id: string; slug: string; name: string; icon: string; color: string; count: number; name_ru?: string; name_en?: string }
export type Product = {
  id: string
  title: string
  price: number
  old_price: number | null
  image: string | null
  images?: string[]
  rating: number
  rating_count: number
  views: number
  favorites_count: number
  region: string
  district: string
  condition: string
  brand: string | null
  weight_g: number
  status: string
  category_name: string
  category_slug: string
  seller_id: string
  seller_name: string
  seller_verified: boolean
  seller_avatar?: string | null
  created_at: string
  description?: string
  favorite?: boolean
}
export type Me = {
  id: string
  name: string
  role: 'buyer' | 'seller' | 'admin'
  email: string | null
  phone: string | null
  avatar: string | null
  region: string | null
  district: string | null
  telegram: string | null
  about: string | null
  verified: boolean
  blocked: boolean
  created_at: string
  shop: { verified: boolean; shop_name: string; about: string } | null
  stats: { products: number; pending: number; rejected: number; views: number; favorites: number }
}
export type Notification = { id: string; type: string; title: string; body: string; link: string; read_at: string | null; created_at: string }
