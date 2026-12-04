import { all, notify, now, one, run, setting, uid, trackEvent } from '../db'
import { bad, body, clean, forbidden, int, notFound, rateLimit, text, phone as phoneField, oneOf } from '../http'
import { del, get, patch, post } from '../router'
import { requireSeller, requireUser } from '../auth'
import { riskScore } from '../moderation'
import { enqueueTelegram, sendProductToTelegram, telegramConfigured } from '../telegram'
import { searchProducts } from '../search'
import { isAllowedImageUrl } from '../storage'

const CONDITIONS = ['new', 'used', 'packaged'] as const

const productWithImages = async (id: string, sellerId?: string) => {
  const p = await one<any>('SELECT * FROM products WHERE id = ?', [id])
  if (!p) throw notFound('Mahsulot topilmadi')
  if (sellerId && p.seller_id !== sellerId) throw forbidden('Bu mahsulot sizga tegishli emas')
  return { ...p, images: (await all<{ url: string }>('SELECT url FROM product_images WHERE product_id = ? ORDER BY sort', [id])).map((i) => i.url) }
}

async function validateProductInput(payload: Record<string, unknown>) {
  const title = text(payload.title, 'Mahsulot nomi', { min: 4, max: 120 })
  const description = clean(String(payload.description ?? '')).trim()
  if (description.length < 20) throw bad('Tavsif kamida 20 belgidan iborat bo‘lishi kerak')
  if (description.length > 4000) throw bad('Tavsif 4000 belgidan oshmasligi kerak')
  const price = int(payload.price, 'Narx', { min: 1000, max: 2_000_000_000 })
  const oldPrice = payload.oldPrice ? int(payload.oldPrice, 'Eski narx', { min: 0, max: 2_000_000_000 }) : null
  if (oldPrice && oldPrice <= price) throw bad('Eski narx joriy narxdan katta bo‘lishi kerak')
  const weightUnit = payload.weightUnit === 'kg' ? 'kg' : 'g'
  let weight = Number(payload.weight ?? 0)
  if (!Number.isFinite(weight) || weight <= 0) throw bad('Og‘irlik kiritilishi shart')
  const weightG = weightUnit === 'kg' ? Math.round(weight * 1000) : Math.round(weight)
  if (weightG < 10 || weightG > 500_000) throw bad('Og‘irlik 10 g dan 500 kg gacha bo‘lishi kerak')
  const categoryId = text(payload.categoryId, 'Kategoriya', { min: 3, max: 64 })
  const category = await one('SELECT id FROM categories WHERE (id = ? OR slug = ?) AND active = 1', [categoryId, categoryId])
  if (!category) throw bad('Kategoriya topilmadi')
  const images = Array.isArray(payload.images) ? payload.images.map(String).filter(isAllowedImageUrl).slice(0, 5) : []
  if (!images.length) throw bad('Kamida 1 ta rasm yuklang (ko‘pi bilan 5 ta)')
  const condition = oneOf(payload.condition ?? 'new', CONDITIONS, 'Holati')
  const region = text(payload.region, 'Viloyat', { min: 2, max: 60 })
  const district = text(payload.district, 'Tuman', { min: 2, max: 60 })
  const sellerName = text(payload.sellerName, 'Sotuvchi ismi', { min: 2, max: 60, optional: true })
  const contactPhone = phoneField(payload.phone)
  const telegramRaw = String(payload.telegram ?? '').trim().replace(/^@/, '')
  if (telegramRaw && !/^[a-zA-Z0-9_]{4,32}$/.test(telegramRaw)) throw bad('Telegram username noto‘g‘ri (masalan @username)')
  return {
    title,
    description,
    price,
    oldPrice,
    weightG,
    categoryId: (category as { id: string }).id,
    brand: String(payload.brand ?? '').trim().slice(0, 60) || null,
    condition,
    region,
    district,
    images,
    sellerName: sellerName || null,
    contactPhone,
    telegram: telegramRaw || null,
    extra: payload.extra ? clean(String(payload.extra)).slice(0, 1000) : '',
  }
}

get('/api/my/products', async (ctx) => {
  const user = await requireSeller(ctx.req)
  const status = ctx.url.searchParams.get('status')
  const rows = await all(
    `SELECT p.*, c.name AS category_name, (SELECT url FROM product_images i WHERE i.product_id = p.id ORDER BY sort LIMIT 1) AS image,
            (SELECT COUNT(*) FROM product_images i WHERE i.product_id = p.id) AS image_count
       FROM products p JOIN categories c ON c.id = p.category_id
      WHERE p.seller_id = ? ${status && status !== 'all' ? 'AND p.status = ?' : ''}
      ORDER BY p.created_at DESC`,
    status && status !== 'all' ? [user.id, status] : [user.id],
  )
  const counts = await one(
    `SELECT COUNT(*) total,
            SUM(CASE WHEN status='approved' THEN 1 ELSE 0 END) approved,
            SUM(CASE WHEN status='pending' THEN 1 ELSE 0 END) pending,
            SUM(CASE WHEN status='rejected' THEN 1 ELSE 0 END) rejected,
            SUM(CASE WHEN status='hidden' THEN 1 ELSE 0 END) hidden
       FROM products WHERE seller_id = ?`,
    [user.id],
  )
  return { items: rows, counts }
})

get('/api/my/stats', async (ctx) => {
  const user = await requireSeller(ctx.req)
  const stats = await one<{ products: number; views: number; favorites: number; orders: number; revenue: number; pending: number; rejected: number; rating: number; reviews: number }>(
    `SELECT (SELECT COUNT(*) FROM products WHERE seller_id = ? AND status='approved') products,
            (SELECT COALESCE(SUM(views),0) FROM products WHERE seller_id = ?) views,
            (SELECT COALESCE(SUM(favorites_count),0) FROM products WHERE seller_id = ?) favorites,
            (SELECT COUNT(*) FROM orders WHERE seller_id = ?) orders,
            (SELECT COALESCE(SUM(total),0) FROM orders WHERE seller_id = ? AND status='delivered') revenue,
            (SELECT COUNT(*) FROM products WHERE seller_id = ? AND status='pending') pending,
            (SELECT COUNT(*) FROM products WHERE seller_id = ? AND status='rejected') rejected,
            (SELECT COALESCE(AVG(rating),0) FROM reviews WHERE seller_id = ? AND status='visible') rating,
            (SELECT COUNT(*) FROM reviews WHERE seller_id = ? AND status='visible') reviews`,
    Array(9).fill(user.id),
  )
  const chart = (await all<{ day: string; views: number }>(
    "SELECT substr(created_at, 1, 10) day, COUNT(*) views FROM product_views v JOIN products p ON p.id = v.product_id WHERE p.seller_id = ? GROUP BY day ORDER BY day DESC LIMIT 14",
    [user.id],
  )).reverse()
  return { stats, chart }
})

post('/api/products', async (ctx) => {
  const user = await requireSeller(ctx.req)
  rateLimit(`product:${user.id}`, 10, 3600_000)
  const payload = await body<Record<string, unknown>>(ctx.req)
  const data = await validateProductInput(payload)
  const risk = await riskScore({ title: data.title, description: data.description, price: data.price, phone: data.contactPhone, sellerId: user.id, categoryId: data.categoryId })
  const autoApprove = await setting('auto_approve', '0') === '1' && risk.score < 30
  const id = uid()
  const status = autoApprove ? 'approved' : 'pending'
  await run(
    `INSERT INTO products (id, seller_id, category_id, title, description, price, old_price, weight_g, brand, condition, region, district, extra, status, risk_score, created_at, updated_at, approved_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [id, user.id, data.categoryId, data.title, data.description, data.price, data.oldPrice, data.weightG, data.brand, data.condition,
      data.region, data.district, data.extra, status, risk.score, now(), now(), autoApprove ? now() : null],
  )
  for (const [i, url] of data.images.entries()) await run('INSERT INTO product_images (id, product_id, url, sort) VALUES (?,?,?,?)', [uid(), id, url, i])
  if (data.sellerName || data.contactPhone || data.telegram) {
    await run('UPDATE users SET name = COALESCE(?, name), phone = ?, telegram = COALESCE(?, telegram) WHERE id = ?', [data.sellerName, data.contactPhone, data.telegram, user.id])
  } else {
    await run('UPDATE users SET phone = ? WHERE id = ?', [data.contactPhone, user.id])
  }
  const appId = uid()
  await run('INSERT INTO product_applications (id, product_id, seller_id, snapshot, status, telegram_status, created_at) VALUES (?,?,?,?,?,?,?)', [
    appId, id, user.id, JSON.stringify({ ...data, risk }, null, 2), status === 'approved' ? 'approved' : 'pending', 'queued', now(),
  ])
  if (status === 'approved') {
    await notify(user.id, 'product_approved', 'Mahsulotingiz tasdiqlandi ✅', `«${data.title}» katalogda.`, `/mahsulot/${id}`)
  } else {
    const sent = await sendProductToTelegram(id).catch((e: Error) => ({ ok: false, error: e.message }))
    if (!sent.ok) {
      await enqueueTelegram(id)
      await run("UPDATE product_applications SET telegram_status = 'failed' WHERE id = ?", [appId])
    }
    for (const admin of await all<{ id: string }>("SELECT id FROM users WHERE role='admin'")) {
      await notify(admin.id, 'application', 'Yangi mahsulot arizasi', `«${data.title}» — ${data.region}, ${data.district}`, '/admin/arizalar')
    }
    await notify(user.id, 'product_pending', 'Ariza yuborildi', `«${data.title}» admin tekshiruvini kutmoqda.`, '/kabinet/sotuvchi')
  }
  await trackEvent('product_created', { userId: user.id, productId: id, region: data.region })
  return {
    product: { ...await productWithImages(id), images: data.images },
    status,
    telegram: status === 'pending' ? { configured: await telegramConfigured() } : null,
    risk,
  }
})

patch('/api/products/:id', async (ctx) => {
  const user = await requireUser(ctx.req)
  const existing = await one<any>('SELECT * FROM products WHERE id = ?', [ctx.params.id])
  if (!existing) throw notFound('Mahsulot topilmadi')
  // Admin edits go through the admin API; this endpoint is for the owner.
  if (existing.seller_id !== user.id) throw forbidden('Bu mahsulot sizga tegishli emas')
  const payload = await body<Record<string, unknown>>(ctx.req)
  const data = await validateProductInput({ ...payload, images: payload.images ?? (await all<{ url: string }>('SELECT url FROM product_images WHERE product_id = ?', [existing.id])).map((i) => i.url) })
  const priceChanged = existing.price !== data.price
  await run(
    `UPDATE products SET title=?, description=?, price=?, old_price=?, weight_g=?, brand=?, condition=?, region=?, district=?, extra=?,
            category_id=?, status='pending', reject_reason=NULL, risk_score=?, updated_at=?, approved_at=NULL WHERE id=?`,
    [data.title, data.description, data.price, data.oldPrice, data.weightG, data.brand, data.condition, data.region, data.district,
      data.extra, data.categoryId, (await riskScore({ ...data, sellerId: user.id })).score, now(), existing.id],
  )
  await run('DELETE FROM product_images WHERE product_id = ?', [existing.id])
  for (const [i, url] of data.images.entries()) await run('INSERT INTO product_images (id, product_id, url, sort) VALUES (?,?,?,?)', [uid(), existing.id, url, i])
  await run("UPDATE product_applications SET status='pending', created_at=? WHERE product_id = ?", [now(), existing.id])
  await sendProductToTelegram(existing.id).catch(async () => await enqueueTelegram(existing.id))
  if (priceChanged) {
    const fans = await all<{ user_id: string; price_at_add: number }>('SELECT user_id, price_at_add FROM favorites WHERE product_id = ? AND notify_price = 1', [existing.id])
    for (const f of fans) {
      await notify(f.user_id, 'price', 'Narx o‘zgardi 💰', `«${data.title}» narxi yangilandi.`, `/mahsulot/${existing.id}`)
      await run('UPDATE favorites SET price_at_add = ? WHERE user_id = ? AND product_id = ?', [data.price, f.user_id, existing.id])
    }
  }
  return { product: await productWithImages(existing.id), status: 'pending' }
})

del('/api/products/:id', async (ctx) => {
  const user = await requireSeller(ctx.req)
  const p = await one<any>('SELECT id, seller_id, title FROM products WHERE id = ?', [ctx.params.id])
  if (!p) throw notFound('Mahsulot topilmadi')
  if (p.seller_id !== user.id && user.role !== 'admin') throw forbidden('Bu mahsulot sizga tegishli emas')
  await run('DELETE FROM products WHERE id = ?', [p.id])
  return { ok: true }
})

get('/api/products/:id/raw', async (ctx) => {
  const user = await requireUser(ctx.req)
  const p = await one<any>('SELECT * FROM products WHERE id = ?', [ctx.params.id])
  if (!p) throw notFound('Mahsulot topilmadi')
  if (p.seller_id !== user.id && user.role !== 'admin') throw forbidden()
  return { product: await productWithImages(p.id) }
})

get('/api/my/shop', async (ctx) => {
  const user = await requireSeller(ctx.req)
  const shop = await one('SELECT * FROM sellers WHERE user_id = ?', [user.id])
  return { shop, products: (await searchProducts({ seller: user.id, limit: 12, sort: 'newest' })).items }
})
