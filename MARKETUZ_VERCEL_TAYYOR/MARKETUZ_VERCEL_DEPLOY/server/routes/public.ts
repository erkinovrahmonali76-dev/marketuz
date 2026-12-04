import QRCode from 'qrcode'
import { all, one, now, run, setting, uid, trackEvent } from '../db'
import { HttpError, bad, body, int, ip, notFound, rateLimit, text, unauthorized, clean } from '../http'
import { get, post } from '../router'
import { publicUser, requireUser, sellerRating } from '../auth'
import { catalogSnapshot, filtersMeta, priceComparison, searchProducts, similarProducts, type ProductFilters } from '../search'
import { productImages, productPayload } from '../moderation'
import { aiStatus } from '../ai'
import { telegramConfigured } from '../telegram'

const num = (v: string | null, fallback?: number) => {
  if (v === null || v === '') return fallback
  const n = Number(v)
  return Number.isFinite(n) ? n : fallback
}
const str = (v: string | null) => (v && v.trim() ? v.trim() : undefined)

export function parseFilters(url: URL): ProductFilters {
  return {
    q: str(url.searchParams.get('q')),
    category: str(url.searchParams.get('category')),
    min: num(url.searchParams.get('min')),
    max: num(url.searchParams.get('max')),
    region: str(url.searchParams.get('region')),
    district: str(url.searchParams.get('district')),
    condition: str(url.searchParams.get('condition')),
    brand: str(url.searchParams.get('brand')),
    minWeight: num(url.searchParams.get('minWeight')),
    maxWeight: num(url.searchParams.get('maxWeight')),
    minRating: num(url.searchParams.get('minRating')),
    seller: str(url.searchParams.get('seller')),
    verifiedOnly: url.searchParams.get('verified') === '1',
    sort: str(url.searchParams.get('sort')) ?? 'relevant',
    page: num(url.searchParams.get('page'), 1),
    limit: num(url.searchParams.get('limit'), 24),
  }
}

get('/api/health', () => Response.json({ ok: true, at: now() }))

get('/api/status', async (ctx) => ({
  ai: await aiStatus(),
  telegram: {
    configured: await telegramConfigured(),
    admin: (process.env.TELEGRAM_ADMIN_USERNAME || 'akramovx7'),
  },
  settings: {
    site_name: await setting('site_name', 'MARKETUZ'),
    tagline: await setting('tagline', 'Savdo uchun yangi imkoniyat!'),
    support_phone: await setting('support_phone'),
    support_telegram: await setting('support_telegram'),
    delivery_base_fee: Number(await setting('delivery_base_fee', '25000')),
    auto_approve: await setting('auto_approve', '0') === '1',
  },
  user: ctx.user ? publicUser(ctx.user) : null,
} as any))

get('/api/categories', async () => {
  const rows = await all(`SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id AND p.status='approved') AS count
                      FROM categories c WHERE c.active = 1 ORDER BY c.sort, c.name`)
  return { items: rows } as any
})

get('/api/products/filters', async () => await filtersMeta() as any)

get('/api/products', async (ctx) => await searchProducts(parseFilters(ctx.url)) as any)

get('/api/products/:id', async (ctx) => {
  const p = await productPayload(ctx.params.id)
  if (!p) throw notFound('Mahsulot topilmadi')
  const viewer = ctx.user
  const isOwner = Boolean(viewer && (viewer.id === p.seller_id || viewer.role === 'admin'))
  if (p.status !== 'approved' && !isOwner) throw notFound('Mahsulot topilmadi')
  const favorite = viewer ? Boolean(await one('SELECT 1 FROM favorites WHERE user_id = ? AND product_id = ?', [viewer.id, p.id])) : false
  const reviews = await all(
    `SELECT r.id, r.rating, r.text, r.created_at, u.name AS user_name, u.avatar AS user_avatar, r.verified_deal
       FROM reviews r JOIN users u ON u.id = r.user_id
      WHERE r.product_id = ? AND r.status = 'visible' ORDER BY r.created_at DESC LIMIT 20`,
    [p.id],
  )
  const seller = await one<{ id: string; created_at: string; verified: number }>('SELECT id, created_at, verified FROM users WHERE id = ?', [p.seller_id])
  const sellerStats = await one<{ products: number; views: number }>(
    "SELECT COUNT(*) products, COALESCE(SUM(views),0) views FROM products WHERE seller_id = ? AND status='approved'",
    [p.seller_id],
  )
  return {
    ...p,
    favorite,
    reviews,
    seller: {
      id: p.seller_id,
      name: p.seller_name,
      avatar: p.seller_avatar,
      region: p.region,
      verified: !!p.seller_verified,
      since: seller?.created_at,
      products: Number(sellerStats?.products ?? 0),
      views: Number(sellerStats?.views ?? 0),
      ...await sellerRating(p.seller_id),
    },
    canReview: viewer ? await canReview(viewer.id, p.id) : false,
    chatAllowed: viewer ? viewer.id !== p.seller_id : false,
  } as any
})

get('/api/products/:id/similar', async (ctx) => ({ items: await similarProducts(ctx.params.id) } as any))
get('/api/products/:id/compare', async (ctx) => await priceComparison(ctx.params.id) as any)

post('/api/products/:id/view', async (ctx) => {
  const exists = await one<{ id: string }>('SELECT id FROM products WHERE id = ?', [ctx.params.id])
  if (!exists) throw notFound('Mahsulot topilmadi')
  rateLimit(`view:${ip(ctx.req)}:${ctx.params.id}`, 5, 60_000)
  const visitor = ctx.req.headers.get('x-visitor') || ip(ctx.req)
  await run('INSERT INTO product_views (id, product_id, user_id, visitor, created_at) VALUES (?,?,?,?,?)', [uid(), ctx.params.id, ctx.user?.id ?? null, visitor, now()])
  await run('UPDATE products SET views = views + 1 WHERE id = ?', [ctx.params.id])
  await trackEvent('product_view', { productId: ctx.params.id, userId: ctx.user?.id })
  return { ok: true } as any
})

get('/api/products/:id/reviews', async (ctx) => {
  const rows = await all(
    `SELECT r.id, r.rating, r.text, r.created_at, u.name AS user_name, u.avatar AS user_avatar, r.verified_deal
       FROM reviews r JOIN users u ON u.id = r.user_id
      WHERE r.product_id = ? AND r.status = 'visible' ORDER BY r.created_at DESC`,
    [ctx.params.id],
  )
  const agg = await one<{ avg: number; c: number }>("SELECT AVG(rating) avg, COUNT(*) c FROM reviews WHERE product_id = ? AND status='visible'", [ctx.params.id])
  return { items: rows, average: Math.round(Number(agg?.avg ?? 0) * 10) / 10, count: Number(agg?.c ?? 0) } as any
})

export async function canReview(userId: string, productId: string): Promise<boolean> {
  const delivered = await one(
    `SELECT 1 FROM orders o JOIN order_items oi ON oi.order_id = o.id
      WHERE o.buyer_id = ? AND oi.product_id = ? AND o.status = 'delivered'`,
    [userId, productId],
  )
  if (delivered) return true
  const product = await one<{ seller_id: string }>('SELECT seller_id FROM products WHERE id = ?', [productId])
  if (!product) return false
  // A confirmed contact: the seller replied in the buyer's chat about this product.
  const chat = await one<{ id: string }>('SELECT id FROM chats WHERE product_id = ? AND buyer_id = ? AND seller_id = ?', [productId, userId, product.seller_id])
  if (!chat) return false
  return Boolean(await one('SELECT 1 FROM messages WHERE chat_id = ? AND sender_id = ? LIMIT 1', [chat.id, product.seller_id]))
}

post('/api/products/:id/reviews', async (ctx) => {
  const user = await requireUser(ctx.req)
  const payload = await body<{ rating: number; text?: string }>(ctx.req)
  rateLimit(`review:${user.id}`, 5, 3600_000)
  const p = await one<{ id: string; seller_id: string }>('SELECT id, seller_id FROM products WHERE id = ?', [ctx.params.id])
  if (!p) throw notFound('Mahsulot topilmadi')
  if (p.seller_id === user.id) throw bad('O‘z mahsulotingizni baholay olmaysiz')
  if (!await canReview(user.id, p.id)) throw new HttpError(403, 'Baholash faqat tasdiqlangan savdo yoki sotuvchi bilan tasdiqlangan aloqadan keyin mumkin.', 'review_not_allowed')
  const rating = int(payload.rating, 'Baho', { min: 1, max: 5 })
  const existed = await one('SELECT id FROM reviews WHERE product_id = ? AND user_id = ?', [p.id, user.id])
  const verifiedDeal = await one("SELECT 1 FROM orders o JOIN order_items oi ON oi.order_id=o.id WHERE o.buyer_id=? AND oi.product_id=? AND o.status='delivered'", [user.id, p.id]) ? 1 : 0
  if (existed) {
    await run('UPDATE reviews SET rating = ?, text = ?, created_at = ? WHERE id = ?', [rating, clean(String(payload.text ?? '')).slice(0, 1000), now(), existed.id])
  } else {
    await run('INSERT INTO reviews (id, product_id, seller_id, user_id, rating, text, status, verified_deal, created_at) VALUES (?,?,?,?,?,?,?,?,?)', [
      uid(), p.id, p.seller_id, user.id, rating, clean(String(payload.text ?? '')).slice(0, 1000), 'visible', verifiedDeal, now(),
    ])
  }
  const agg = await one<{ avg: number; c: number }>("SELECT AVG(rating) avg, COUNT(*) c FROM reviews WHERE product_id = ? AND status='visible'", [p.id])
  await run('UPDATE products SET rating = ?, rating_count = ? WHERE id = ?', [Math.round(Number(agg?.avg ?? 0) * 10) / 10, Number(agg?.c ?? 0), p.id])
  await run("INSERT INTO notifications (id, user_id, type, title, body, link, created_at) VALUES (?,?,?,?,?,?,?)", [
    uid(), p.seller_id, 'review', 'Yangi izoh', `${user.name} mahsulotingizga baho qoldirdi.`, `/mahsulot/${p.id}`, now(),
  ])
  return { ok: true } as any
})

get('/api/products/:id/qr.svg', async (ctx) => {
  const p = await one<{ id: string; status: string; title: string }>('SELECT id, status, title FROM products WHERE id = ?', [ctx.params.id])
  if (!p || p.status !== 'approved') throw notFound('QR kod faqat tasdiqlangan mahsulot uchun')
  const origin = (process.env.PUBLIC_ORIGIN || ctx.url.origin).replace(/\/$/, '')
  const svg = await QRCode.toString(`${origin}/mahsulot/${p.id}`, { type: 'svg', margin: 1, width: 320, color: { dark: '#0b1220', light: '#ffffff' } })
  return new Response(svg, { headers: { 'content-type': 'image/svg+xml', 'cache-control': 'public, max-age=3600' } })
})

get('/api/products/:id/qr.png', async (ctx) => {
  const p = await one<{ id: string; status: string }>('SELECT id, status FROM products WHERE id = ?', [ctx.params.id])
  if (!p || p.status !== 'approved') throw notFound('QR kod faqat tasdiqlangan mahsulot uchun')
  const origin = (process.env.PUBLIC_ORIGIN || ctx.url.origin).replace(/\/$/, '')
  const buf = await QRCode.toBuffer(`${origin}/mahsulot/${p.id}`, { type: 'png', margin: 2, width: 512 })
  return new Response(buf, { headers: { 'content-type': 'image/png', 'content-disposition': `attachment; filename="marketuz-${p.id.slice(0, 8)}.png"` } })
})

get('/api/sellers', async (ctx) => {
  const trusted = ctx.url.searchParams.get('trusted') === '1'
  const rows = await all(
    `SELECT u.id, u.name, u.avatar, u.region, u.district, u.verified, u.created_at,
            (SELECT COUNT(*) FROM products p WHERE p.seller_id = u.id AND p.status='approved') AS products,
            (SELECT COALESCE(AVG(r.rating),0) FROM reviews r WHERE r.seller_id = u.id AND r.status='visible') AS rating,
            (SELECT COUNT(*) FROM reviews r WHERE r.seller_id = u.id AND r.status='visible') AS reviews
       FROM users u WHERE u.role = 'seller' AND u.blocked = 0 ${trusted ? 'AND u.verified = 1' : ''}
      ORDER BY u.verified DESC, products DESC LIMIT 24`,
  )
  return { items: rows.map((r) => ({ ...r, verified: !!r.verified, rating: Math.round(Number(r.rating) * 10) / 10 })) } as any
})

get('/api/sellers/:id', async (ctx) => {
  const u = await one<any>('SELECT id, name, avatar, region, district, about, verified, created_at FROM users WHERE id = ? AND role IN (?,?)', [ctx.params.id, 'seller', 'admin'])
  if (!u) throw notFound('Sotuvchi topilmadi')
  const stats = await one<{ products: number; views: number; favorites: number }>(
    "SELECT COUNT(*) products, COALESCE(SUM(views),0) views, COALESCE(SUM(favorites_count),0) favorites FROM products WHERE seller_id = ? AND status='approved'",
    [u.id],
  )
  return {
    seller: { ...u, verified: !!u.verified, ...await sellerRating(u.id) },
    stats,
    products: (await searchProducts({ seller: u.id, limit: 24, sort: 'newest' })).items,
  } as any
})

get('/api/stats', async () => {
  const s = await one<{ users: number; sellers: number; products: number; views: number; regions: number }>(
    `SELECT (SELECT COUNT(*) FROM users) users,
            (SELECT COUNT(*) FROM users WHERE role='seller') sellers,
            (SELECT COUNT(*) FROM products WHERE status='approved') products,
            (SELECT COALESCE(SUM(views),0) FROM products WHERE status='approved') views,
            (SELECT COUNT(DISTINCT region) FROM products WHERE status='approved') regions`,
  )
  return { ...s } as any
})

get('/api/home', async (ctx) => {
  const cats = await all(`SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id AND p.status='approved') count
                      FROM categories c WHERE c.active = 1 ORDER BY count DESC, c.sort LIMIT 15`)
  const newest = (await searchProducts({ sort: 'newest', limit: 8 })).items
  const popular = (await searchProducts({ sort: 'popular', limit: 8 })).items
  const rated = (await searchProducts({ sort: 'rating', limit: 8 })).items
  const discounted = (await all(`SELECT p.id, p.title, p.price, p.old_price, p.rating, p.views, p.region, p.seller_id,
                                 p.condition, p.weight_g, p.favorites_count, p.district, p.created_at,
                                 c.name AS category_name, c.slug AS category_slug,
                                 u.name AS seller_name, u.verified AS seller_verified,
                                 (SELECT url FROM product_images i WHERE i.product_id = p.id ORDER BY sort LIMIT 1) AS image
                            FROM products p JOIN categories c ON c.id = p.category_id JOIN users u ON u.id = p.seller_id
                           WHERE p.status='approved' AND p.old_price IS NOT NULL AND p.old_price > p.price
                           ORDER BY (p.old_price - p.price) * 1.0 / p.old_price DESC LIMIT 8`)).map((r: any) => ({ ...r, seller_verified: !!r.seller_verified }))
  const trusted = (await all(`SELECT u.id, u.name, u.avatar, u.region, u.verified,
                              (SELECT COUNT(*) FROM products p WHERE p.seller_id=u.id AND p.status='approved') products,
                              (SELECT COALESCE(AVG(r.rating),0) FROM reviews r WHERE r.seller_id=u.id AND r.status='visible') rating
                         FROM users u WHERE u.role='seller' AND u.verified=1 AND u.blocked=0 ORDER BY products DESC LIMIT 6`))
    .map((r: any) => ({ ...r, verified: true, rating: Math.round(Number(r.rating) * 10) / 10 }))
  const approved = await all<{ id: string }>("SELECT id FROM products WHERE status='approved' ORDER BY approved_at")
  const dayIndex = Math.floor(Date.now() / 86400000)
  const dailyId = approved.length ? approved[dayIndex % approved.length].id : null
  const daily = dailyId ? await productPayload(dailyId) : null
  const region = ctx.user?.region
  const local = region ? (await searchProducts({ region, limit: 8, sort: 'newest' })).items : (await searchProducts({ limit: 8, sort: 'newest' })).items
  const banners = await all("SELECT * FROM banners WHERE active=1 ORDER BY sort")
  const stats = await one(
    `SELECT (SELECT COUNT(*) FROM users) users, (SELECT COUNT(*) FROM users WHERE role='seller') sellers,
            (SELECT COUNT(*) FROM products WHERE status='approved') products,
            (SELECT COALESCE(SUM(views),0) FROM products WHERE status='approved') views,
            (SELECT COUNT(DISTINCT region) FROM products WHERE status='approved') regions,
            (SELECT COUNT(*) FROM reviews WHERE status='visible') reviews`,
  )
  return { categories: cats, newest, popular, recommended: rated, discounted, trusted, local, daily, banners, stats, region: region ?? null } as any
})
