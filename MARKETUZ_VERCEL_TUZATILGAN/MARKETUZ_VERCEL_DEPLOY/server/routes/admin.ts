import { all, audit, notify, now, one, run, setting, setSetting, uid } from '../db'
import { bad, body, clean, forbidden, HttpError, int, ip, notFound, oneOf, rateLimit, text } from '../http'
import { del, get, patch, post } from '../router'
import { requireAdmin, type User } from '../auth'
import { approveProduct, hideProduct, rejectProduct, productRow } from '../moderation'
import {
  createBindCode, deleteTelegramWebhook, enqueueTelegram, flushTelegramOutbox, pollTelegramOnce, saveTelegramConfig,
  clearTelegramConfig, sendProductToTelegram, sendTelegramMessage, setTelegramWebhook, telegramConfigured,
  telegramMe, telegramMode, telegramSnapshot, TELEGRAM_TOKEN_RE,
} from '../telegram'
import { aiStatus, aiConfigured, generateDescription } from '../ai'

type Ctx = Parameters<Parameters<typeof get>[1]>[0]
const adm = (fn: (ctx: Ctx, admin: User) => unknown) => async (ctx: Ctx) => {
  const admin = await requireAdmin(ctx.req)
  rateLimit(`admin:${admin.id}`, 300, 60_000)
  return fn(ctx, admin) as any
}

/* ── dashboard ──────────────────────────────────────────────────────── */

async function series(days = 14) {
  const out: { day: string; visits: number; views: number; signups: number; products: number; orders: number }[] = []
  for (let i = days - 1; i >= 0; i--) {
    const day = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10)
    const count = async (sql: string) => Number((await one<{ c: number }>(sql, [day]))?.c ?? 0)
    out.push({
      day,
      visits: await count("SELECT COUNT(*) c FROM events WHERE type='visit' AND substr(created_at,1,10)=?"),
      views: await count('SELECT COUNT(*) c FROM product_views WHERE substr(created_at,1,10)=?'),
      signups: await count('SELECT COUNT(*) c FROM users WHERE substr(created_at,1,10)=?'),
      products: await count('SELECT COUNT(*) c FROM products WHERE substr(created_at,1,10)=?'),
      orders: await count('SELECT COUNT(*) c FROM orders WHERE substr(created_at,1,10)=?'),
    })
  }
  return out
}

get('/api/admin/overview', adm(async () => {
  const kpi = await one<any>(
    `SELECT (SELECT COUNT(*) FROM users) users,
            (SELECT COUNT(*) FROM users WHERE role='seller') sellers,
            (SELECT COUNT(*) FROM users WHERE role='buyer') buyers,
            (SELECT COUNT(*) FROM products) products,
            (SELECT COUNT(*) FROM products WHERE status='approved') approved,
            (SELECT COUNT(*) FROM products WHERE status='pending') pending,
            (SELECT COUNT(*) FROM products WHERE status='rejected') rejected,
            (SELECT COUNT(*) FROM products WHERE status='hidden') hidden,
            (SELECT COALESCE(SUM(views),0) FROM products) views,
            (SELECT COUNT(*) FROM orders) orders,
            (SELECT COALESCE(SUM(total),0) FROM orders WHERE status='delivered') revenue,
            (SELECT COUNT(*) FROM reports WHERE status='open') open_reports,
            (SELECT COUNT(*) FROM messages) messages,
            (SELECT COUNT(*) FROM product_applications WHERE status='pending') applications`,
  )
  const today = new Date().toISOString().slice(0, 10)
  const todayStats = await one<any>(
    `SELECT (SELECT COUNT(*) FROM events WHERE type='visit' AND substr(created_at,1,10)=?) visits,
            (SELECT COUNT(*) FROM users WHERE substr(created_at,1,10)=?) signups,
            (SELECT COUNT(*) FROM products WHERE substr(created_at,1,10)=?) products,
            (SELECT COUNT(*) FROM orders WHERE substr(created_at,1,10)=?) orders`,
    [today, today, today, today],
  )
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10)
  const month = await one<any>(
    `SELECT (SELECT COUNT(*) FROM users WHERE created_at >= ?) users,
            (SELECT COUNT(*) FROM products WHERE created_at >= ?) products,
            (SELECT COUNT(*) FROM orders WHERE created_at >= ?) orders,
            (SELECT COALESCE(SUM(total),0) FROM orders WHERE created_at >= ? AND status='delivered') revenue`,
    [monthStart, monthStart, monthStart, monthStart],
  )
  const categories = await all(`SELECT c.name, c.color, COUNT(p.id) products, COALESCE(SUM(p.views),0) views
                            FROM categories c LEFT JOIN products p ON p.category_id = c.id AND p.status='approved'
                           GROUP BY c.id ORDER BY products DESC`)
  const topProducts = await all("SELECT id, title, views, price, rating FROM products WHERE status='approved' ORDER BY views DESC LIMIT 8")
  const regions = await all("SELECT region, COUNT(*) products, COALESCE(SUM(views),0) views FROM products WHERE status='approved' GROUP BY region ORDER BY products DESC")
  const recent = await all("SELECT id, title, price, status, created_at, region FROM products ORDER BY created_at DESC LIMIT 6")
  return { kpi, today: todayStats, month, series: await series(14), categories, topProducts, regions, recent }
}))

get('/api/admin/stats', adm(async (ctx) => ({ series: await series(Math.min(Number(ctx.url.searchParams.get('days')) || 30, 60)) })))

/* ── products & applications ────────────────────────────────────────── */

get('/api/admin/products', adm(async (ctx) => {
  const status = ctx.url.searchParams.get('status')
  const q = ctx.url.searchParams.get('q')
  const params: any[] = []
  const where: string[] = []
  if (status && status !== 'all') { where.push('p.status = ?'); params.push(status) }
  if (q) { where.push('(lower(p.title) LIKE ? OR lower(u.name) LIKE ?)'); params.push(`%${q.toLowerCase()}%`, `%${q.toLowerCase()}%`) }
  const rows = await all(
    `SELECT p.*, c.name AS category_name, u.name AS seller_name,
            (SELECT url FROM product_images i WHERE i.product_id = p.id ORDER BY sort LIMIT 1) AS image,
            (SELECT COUNT(*) FROM product_images i WHERE i.product_id = p.id) AS image_count
       FROM products p JOIN categories c ON c.id = p.category_id JOIN users u ON u.id = p.seller_id
      ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
      ORDER BY p.created_at DESC LIMIT 200`,
    params,
  )
  return { items: rows }
}))

patch('/api/admin/products/:id', adm(async (ctx, admin) => {
  const p = await one<any>('SELECT * FROM products WHERE id = ?', [ctx.params.id])
  if (!p) throw notFound('Mahsulot topilmadi')
  const payload = await body<Record<string, unknown>>(ctx.req)
  const title = payload.title !== undefined ? text(payload.title, 'Nomi', { min: 4, max: 120 }) : p.title
  const description = payload.description !== undefined ? clean(String(payload.description)).slice(0, 6000) : p.description
  const price = payload.price !== undefined ? int(payload.price, 'Narx', { min: 1000, max: 2_000_000_000 }) : p.price
  const status = payload.status !== undefined ? oneOf(payload.status, ['pending', 'approved', 'rejected', 'hidden', 'sold'] as const, 'Holat') : p.status
  const categoryId = payload.categoryId ? text(payload.categoryId, 'Kategoriya', { min: 3, max: 64 }) : p.category_id
  await run('UPDATE products SET title=?, description=?, price=?, status=?, category_id=?, updated_at=? WHERE id=?', [title, description, price, status, categoryId, now(), p.id])
  if (price !== p.price) {
    for (const f of await all<{ user_id: string }>('SELECT user_id FROM favorites WHERE product_id = ? AND notify_price = 1', [p.id])) {
      await notify(f.user_id, 'price', 'Narx o‘zgardi 💰', `«${title}» narxi yangilandi.`, `/mahsulot/${p.id}`)
      await run('UPDATE favorites SET price_at_add = ? WHERE user_id = ? AND product_id = ?', [price, f.user_id, p.id])
    }
  }
  await audit(admin.id, admin.name, 'product.update', 'product', p.id, { title, price, status }, ip(ctx.req))
  return { product: await productRow(p.id) }
}))

post('/api/admin/products/:id/decision', adm(async (ctx, admin) => {
  const payload = await body<{ action: string; reason?: string }>(ctx.req)
  const action = oneOf(payload.action, ['approve', 'reject', 'hide'] as const, 'Amal')
  if (action === 'approve') return { product: await approveProduct(ctx.params.id, admin.id, admin.name, ip(ctx.req)) }
  if (action === 'hide') {
    await hideProduct(ctx.params.id, admin.id, admin.name, ip(ctx.req))
    return { product: await productRow(ctx.params.id) }
  }
  const reason = text(payload.reason, 'Sabab', { min: 3, max: 300 })
  return { product: await rejectProduct(ctx.params.id, reason, admin.id, admin.name, ip(ctx.req)) }
}))

del('/api/admin/products/:id', adm(async (ctx, admin) => {
  const p = await one<{ id: string; title: string }>('SELECT id, title FROM products WHERE id = ?', [ctx.params.id])
  if (!p) throw notFound('Mahsulot topilmadi')
  await run('DELETE FROM products WHERE id = ?', [p.id])
  await audit(admin.id, admin.name, 'product.delete', 'product', p.id, { title: p.title }, ip(ctx.req))
  return { ok: true }
}))

get('/api/admin/applications', adm(async (ctx) => {
  const status = ctx.url.searchParams.get('status') || 'pending'
  const rows = await all(
    `SELECT a.*, p.title, p.price, p.region, p.district, p.status AS product_status, p.risk_score, u.name AS seller_name,
            (SELECT url FROM product_images i WHERE i.product_id = p.id ORDER BY sort LIMIT 1) AS image
       FROM product_applications a JOIN products p ON p.id = a.product_id JOIN users u ON u.id = a.seller_id
      ${status === 'all' ? '' : 'WHERE a.status = ?'}
      ORDER BY a.created_at DESC LIMIT 150`,
    status === 'all' ? [] : [status],
  )
  return { items: rows }
}))

/* ── categories ─────────────────────────────────────────────────────── */

get('/api/admin/categories', adm(async () => ({
  items: await all(`SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) products
                FROM categories c ORDER BY c.sort, c.name`),
})))

post('/api/admin/categories', adm(async (ctx, admin) => {
  const payload = await body<Record<string, unknown>>(ctx.req)
  const name = text(payload.name, 'Nomi', { min: 2, max: 60 })
  const slug = (payload.slug ? String(payload.slug) : name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40)
  if (!slug) throw bad('Slug yaratilmadi')
  if (await one('SELECT id FROM categories WHERE slug = ?', [slug])) throw bad('Bu slug band')
  const id = uid()
  await run('INSERT INTO categories (id, slug, name, name_ru, name_en, icon, color, sort, active, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)', [
    id, slug, name, String(payload.name_ru ?? name), String(payload.name_en ?? name),
    String(payload.icon ?? 'Package').slice(0, 30), String(payload.color ?? '#3b82f6').slice(0, 20),
    Number(payload.sort) || 99, payload.active === false ? 0 : 1, now(),
  ])
  await audit(admin.id, admin.name, 'category.create', 'category', id, { name, slug }, ip(ctx.req))
  return { id }
}))

patch('/api/admin/categories/:id', adm(async (ctx, admin) => {
  const c = await one<any>('SELECT * FROM categories WHERE id = ?', [ctx.params.id])
  if (!c) throw notFound('Kategoriya topilmadi')
  const payload = await body<Record<string, unknown>>(ctx.req)
  await run('UPDATE categories SET name=?, name_ru=?, name_en=?, icon=?, color=?, sort=?, active=? WHERE id=?', [
    payload.name !== undefined ? text(payload.name, 'Nomi', { min: 2, max: 60 }) : c.name,
    payload.name_ru ?? c.name_ru, payload.name_en ?? c.name_en,
    payload.icon ?? c.icon, payload.color ?? c.color,
    payload.sort !== undefined ? Number(payload.sort) : c.sort,
    payload.active !== undefined ? (payload.active ? 1 : 0) : c.active,
    c.id,
  ])
  await audit(admin.id, admin.name, 'category.update', 'category', c.id, payload, ip(ctx.req))
  return { ok: true }
}))

del('/api/admin/categories/:id', adm(async (ctx, admin) => {
  const count = await one<{ c: number }>('SELECT COUNT(*) c FROM products WHERE category_id = ?', [ctx.params.id])
  if (Number(count?.c ?? 0) > 0) throw bad('Bu kategoriyada mahsulotlar bor. Avval ularni boshqa kategoriyaga o‘tkazing.')
  await run('DELETE FROM categories WHERE id = ?', [ctx.params.id])
  await audit(admin.id, admin.name, 'category.delete', 'category', ctx.params.id, {}, ip(ctx.req))
  return { ok: true }
}))

/* ── users ──────────────────────────────────────────────────────────── */

get('/api/admin/users', adm(async (ctx) => {
  const role = ctx.url.searchParams.get('role')
  const q = ctx.url.searchParams.get('q')
  const params: any[] = []
  const where: string[] = []
  if (role && role !== 'all') { where.push('u.role = ?'); params.push(role) }
  if (q) { where.push('(lower(u.name) LIKE ? OR lower(COALESCE(u.email,\'\')) LIKE ? OR COALESCE(u.phone,\'\') LIKE ?)'); const like = `%${q.toLowerCase()}%`; params.push(like, like, `%${q}%`) }
  const rows = await all(
    `SELECT u.id, u.role, u.name, u.email, u.phone, u.avatar, u.region, u.district, u.telegram, u.verified, u.blocked, u.created_at,
            (SELECT COUNT(*) FROM products p WHERE p.seller_id = u.id) products,
            (SELECT COALESCE(SUM(p.views),0) FROM products p WHERE p.seller_id = u.id) views,
            (SELECT COUNT(*) FROM orders o WHERE o.buyer_id = u.id) purchases
       FROM users u ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY u.created_at DESC LIMIT 200`,
    params,
  )
  return { items: rows.map((r: any) => ({ ...r, verified: !!r.verified, blocked: !!r.blocked })) }
}))

patch('/api/admin/users/:id', adm(async (ctx, admin) => {
  const target = await one<any>('SELECT * FROM users WHERE id = ?', [ctx.params.id])
  if (!target) throw notFound('Foydalanuvchi topilmadi')
  const payload = await body<{ verified?: boolean; blocked?: boolean; role?: string }>(ctx.req)
  if (payload.role !== undefined) {
    const role = oneOf(payload.role, ['buyer', 'seller', 'admin'] as const, 'Rol')
    if (target.id === admin.id && role !== 'admin') throw bad('O‘zingizning admin huquqingizni olib tashlay olmaysiz')
    await run('UPDATE users SET role = ? WHERE id = ?', [role, target.id])
    if (role === 'admin') await run('INSERT OR IGNORE INTO admins (user_id, level, created_at) VALUES (?,?,?)', [target.id, 'admin', now()])
    else await run('DELETE FROM admins WHERE user_id = ?', [target.id])
    if (role === 'seller') await run('INSERT OR IGNORE INTO sellers (user_id, shop_name, verified, created_at) VALUES (?,?,0,?)', [target.id, target.name, now()])
  }
  if (payload.verified !== undefined) {
    await run('UPDATE users SET verified = ? WHERE id = ?', [payload.verified ? 1 : 0, target.id])
    if (target.role === 'seller') await run('UPDATE sellers SET verified = ?, verified_at = ? WHERE user_id = ?', [payload.verified ? 1 : 0, payload.verified ? now() : null, target.id])
    if (payload.verified) await notify(target.id, 'verified', 'Siz ishonchli sotuvchisiz ✅', 'Profilingizda tasdiqlangan belgisi paydo bo‘ldi.', '/kabinet/sotuvchi')
  }
  if (payload.blocked !== undefined) {
    await run('UPDATE users SET blocked = ? WHERE id = ?', [payload.blocked ? 1 : 0, target.id])
    if (payload.blocked) await run('DELETE FROM sessions WHERE user_id = ?', [target.id])
  }
  await audit(admin.id, admin.name, 'user.update', 'user', target.id, payload, ip(ctx.req))
  return { ok: true }
}))

/* ── orders, chats, reports, reviews ────────────────────────────────── */

get('/api/admin/orders', adm(async (ctx) => {
  const status = ctx.url.searchParams.get('status')
  const rows = await all(
    `SELECT o.*, b.name AS buyer_name, s.name AS seller_name,
            (SELECT title FROM order_items WHERE order_id = o.id LIMIT 1) AS title
       FROM orders o JOIN users b ON b.id = o.buyer_id JOIN users s ON s.id = o.seller_id
      ${status && status !== 'all' ? 'WHERE o.status = ?' : ''} ORDER BY o.created_at DESC LIMIT 200`,
    status && status !== 'all' ? [status] : [],
  )
  return { items: rows }
}))

get('/api/admin/chats', adm(async () => ({
  items: await all(
    `SELECT c.id, c.created_at, c.last_message_at, p.title AS product_title,
            b.name AS buyer_name, s.name AS seller_name,
            (SELECT COUNT(*) FROM messages m WHERE m.chat_id = c.id) messages,
            (SELECT body FROM messages m WHERE m.chat_id = c.id ORDER BY created_at DESC LIMIT 1) last_message
       FROM chats c JOIN products p ON p.id = c.product_id JOIN users b ON b.id = c.buyer_id JOIN users s ON s.id = c.seller_id
      ORDER BY c.last_message_at DESC LIMIT 100`,
  ),
})))

get('/api/admin/reports', adm(async (ctx) => {
  const status = ctx.url.searchParams.get('status') || 'open'
  return {
    items: await all(
      `SELECT r.*, u.name AS reporter_name,
              CASE r.target_type WHEN 'product' THEN (SELECT title FROM products WHERE id = r.target_id)
                                 WHEN 'seller' THEN (SELECT name FROM users WHERE id = r.target_id) END AS target_title
         FROM reports r LEFT JOIN users u ON u.id = r.reporter_id
        ${status === 'all' ? '' : 'WHERE r.status = ?'} ORDER BY r.created_at DESC LIMIT 100`,
      status === 'all' ? [] : [status],
    ),
  }
}))

patch('/api/admin/reports/:id', adm(async (ctx, admin) => {
  const payload = await body<{ status: string; resolution?: string }>(ctx.req)
  const status = oneOf(payload.status, ['open', 'resolved', 'rejected'] as const, 'Holat')
  await run('UPDATE reports SET status = ?, handled_by = ?, handled_at = ?, resolution = ? WHERE id = ?', [
    status, admin.id, now(), clean(String(payload.resolution ?? '')).slice(0, 500), ctx.params.id,
  ])
  await audit(admin.id, admin.name, 'report.update', 'report', ctx.params.id, { status }, ip(ctx.req))
  return { ok: true }
}))

get('/api/admin/reviews', adm(async () => ({
  items: await all(
    `SELECT r.*, u.name AS user_name, p.title AS product_title FROM reviews r
       JOIN users u ON u.id = r.user_id JOIN products p ON p.id = r.product_id
      ORDER BY r.created_at DESC LIMIT 150`,
  ),
})))

patch('/api/admin/reviews/:id', adm(async (ctx, admin) => {
  const payload = await body<{ status: string }>(ctx.req)
  const status = oneOf(payload.status, ['visible', 'hidden'] as const, 'Holat')
  const review = await one<{ product_id: string; seller_id: string }>('SELECT product_id, seller_id FROM reviews WHERE id = ?', [ctx.params.id])
  if (!review) throw notFound('Izoh topilmadi')
  await run('UPDATE reviews SET status = ? WHERE id = ?', [status, ctx.params.id])
  for (const pid of [review.product_id]) {
    const agg = await one<{ avg: number; c: number }>("SELECT AVG(rating) avg, COUNT(*) c FROM reviews WHERE product_id = ? AND status='visible'", [pid])
    await run('UPDATE products SET rating = ?, rating_count = ? WHERE id = ?', [Math.round(Number(agg?.avg ?? 0) * 10) / 10, Number(agg?.c ?? 0), pid])
  }
  await audit(admin.id, admin.name, 'review.moderate', 'review', ctx.params.id, { status }, ip(ctx.req))
  return { ok: true }
}))

del('/api/admin/reviews/:id', adm(async (ctx, admin) => {
  await run('DELETE FROM reviews WHERE id = ?', [ctx.params.id])
  await audit(admin.id, admin.name, 'review.delete', 'review', ctx.params.id, {}, ip(ctx.req))
  return { ok: true }
}))

/* ── banners & discounts ────────────────────────────────────────────── */

get('/api/admin/banners', adm(async () => ({ items: await all('SELECT * FROM banners ORDER BY sort') })))

post('/api/admin/banners', adm(async (ctx, admin) => {
  const p = await body<Record<string, unknown>>(ctx.req)
  const id = uid()
  await run('INSERT INTO banners (id, title, subtitle, cta, link, theme, active, sort, created_at) VALUES (?,?,?,?,?,?,?,?,?)', [
    id, text(p.title, 'Sarlavha', { min: 3, max: 100 }), clean(String(p.subtitle ?? '')).slice(0, 200),
    String(p.cta ?? 'Batafsil').slice(0, 40), String(p.link ?? '/katalog').slice(0, 200),
    oneOf(p.theme ?? 'blue', ['blue', 'cyan', 'violet', 'emerald'] as const, 'Mavzu'),
    p.active === false ? 0 : 1, Number(p.sort) || 0, now(),
  ])
  await audit(admin.id, admin.name, 'banner.create', 'banner', id, {}, ip(ctx.req))
  return { id }
}))

patch('/api/admin/banners/:id', adm(async (ctx, admin) => {
  const b = await one<any>('SELECT * FROM banners WHERE id = ?', [ctx.params.id])
  if (!b) throw notFound('Banner topilmadi')
  const p = await body<Record<string, unknown>>(ctx.req)
  await run('UPDATE banners SET title=?, subtitle=?, cta=?, link=?, theme=?, active=?, sort=? WHERE id=?', [
    p.title ?? b.title, p.subtitle ?? b.subtitle, p.cta ?? b.cta, p.link ?? b.link, p.theme ?? b.theme,
    p.active !== undefined ? (p.active ? 1 : 0) : b.active, p.sort !== undefined ? Number(p.sort) : b.sort, b.id,
  ])
  await audit(admin.id, admin.name, 'banner.update', 'banner', b.id, p, ip(ctx.req))
  return { ok: true }
}))

del('/api/admin/banners/:id', adm(async (ctx, admin) => {
  await run('DELETE FROM banners WHERE id = ?', [ctx.params.id])
  await audit(admin.id, admin.name, 'banner.delete', 'banner', ctx.params.id, {}, ip(ctx.req))
  return { ok: true }
}))

get('/api/admin/discounts', adm(async () => ({
  items: await all(`SELECT d.*, c.name AS category_name, p.title AS product_title FROM discounts d
                LEFT JOIN categories c ON c.id = d.category_id LEFT JOIN products p ON p.id = d.product_id
               ORDER BY d.created_at DESC`),
})))

post('/api/admin/discounts', adm(async (ctx, admin) => {
  const p = await body<Record<string, unknown>>(ctx.req)
  const percent = Number(p.percent ?? 0)
  const amount = Number(p.amount ?? 0)
  if (!percent && !amount) throw bad('Chegirma foizi yoki summasi kiritilishi kerak')
  if (percent < 0 || percent > 90) throw bad('Foiz 0–90 oralig‘ida bo‘lishi kerak')
  const id = uid()
  await run('INSERT INTO discounts (id, code, percent, amount, category_id, product_id, starts_at, ends_at, max_uses, active, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)', [
    id, text(p.code, 'Kod', { min: 2, max: 24 }).toUpperCase(), percent, amount,
    p.categoryId ? String(p.categoryId) : null, p.productId ? String(p.productId) : null,
    p.startsAt ? String(p.startsAt) : now(), p.endsAt ? String(p.endsAt) : null,
    Number(p.maxUses) || 0, p.active === false ? 0 : 1, now(),
  ])
  await audit(admin.id, admin.name, 'discount.create', 'discount', id, { percent, amount }, ip(ctx.req))
  return { id }
}))

patch('/api/admin/discounts/:id', adm(async (ctx, admin) => {
  const d = await one<any>('SELECT * FROM discounts WHERE id = ?', [ctx.params.id])
  if (!d) throw notFound('Chegirma topilmadi')
  const p = await body<Record<string, unknown>>(ctx.req)
  await run('UPDATE discounts SET active = ?, percent = ?, amount = ?, ends_at = ? WHERE id = ?', [
    p.active !== undefined ? (p.active ? 1 : 0) : d.active,
    p.percent !== undefined ? Number(p.percent) : d.percent,
    p.amount !== undefined ? Number(p.amount) : d.amount,
    p.endsAt !== undefined ? (p.endsAt ? String(p.endsAt) : null) : d.ends_at,
    d.id,
  ])
  await audit(admin.id, admin.name, 'discount.update', 'discount', d.id, p, ip(ctx.req))
  return { ok: true }
}))

del('/api/admin/discounts/:id', adm(async (ctx, admin) => {
  await run('DELETE FROM discounts WHERE id = ?', [ctx.params.id])
  await audit(admin.id, admin.name, 'discount.delete', 'discount', ctx.params.id, {}, ip(ctx.req))
  return { ok: true }
}))

/* ── settings, admins, audit, integrations ──────────────────────────── */

const EDITABLE_SETTINGS = ['site_name', 'tagline', 'support_phone', 'support_telegram', 'auto_approve', 'ai_enabled', 'telegram_enabled', 'delivery_base_fee', 'moderation_strict', 'maintenance']

const SECRET_SETTINGS = new Set(['telegram_bot_token', 'telegram_webhook_secret', 'telegram_bind_code', 'telegram_update_offset'])

get('/api/admin/settings', adm(async () => {
  const rows = (await all<{ key: string; value: string; updated_at: string }>('SELECT * FROM settings ORDER BY key'))
    .filter((row) => !SECRET_SETTINGS.has(row.key))
  return { items: rows, editable: EDITABLE_SETTINGS }
}))

patch('/api/admin/settings', adm(async (ctx, admin) => {
  const payload = await body<Record<string, string>>(ctx.req)
  const changed: Record<string, string> = {}
  for (const [key, value] of Object.entries(payload)) {
    if (!EDITABLE_SETTINGS.includes(key)) continue
    await setSetting(key, String(value).slice(0, 500))
    changed[key] = String(value)
  }
  await audit(admin.id, admin.name, 'settings.update', 'settings', null, changed, ip(ctx.req))
  return { ok: true, changed }
}))

get('/api/admin/admins', adm(async () => ({
  items: await all(`SELECT u.id, u.name, u.email, u.phone, u.created_at, a.level FROM admins a JOIN users u ON u.id = a.user_id ORDER BY a.created_at`),
})))

post('/api/admin/admins', adm(async (ctx, admin) => {
  const p = await body<{ email: string }>(ctx.req)
  const target = await one<any>('SELECT id, role FROM users WHERE email = ?', [String(p.email ?? '').toLowerCase().trim()])
  if (!target) throw notFound('Bunday email bilan foydalanuvchi yo‘q')
  await run("UPDATE users SET role = 'admin' WHERE id = ?", [target.id])
  await run('INSERT OR IGNORE INTO admins (user_id, level, created_at) VALUES (?,?,?)', [target.id, 'admin', now()])
  await audit(admin.id, admin.name, 'admin.add', 'user', target.id, { email: p.email }, ip(ctx.req))
  return { ok: true }
}))

del('/api/admin/admins/:id', adm(async (ctx, admin) => {
  if (ctx.params.id === admin.id) throw bad('O‘zingizni adminlar ro‘yxatidan olib tashlay olmaysiz')
  const count = (await one<{ c: number }>("SELECT COUNT(*) c FROM admins"))?.c ?? 0
  if (Number(count) <= 1) throw bad('Kamida bitta admin qolishi kerak')
  await run('DELETE FROM admins WHERE user_id = ?', [ctx.params.id])
  await run("UPDATE users SET role = 'buyer' WHERE id = ? AND role = 'admin'", [ctx.params.id])
  await audit(admin.id, admin.name, 'admin.remove', 'user', ctx.params.id, {}, ip(ctx.req))
  return { ok: true }
}))

get('/api/admin/audit', adm(async (ctx) => {
  const limit = Math.min(Number(ctx.url.searchParams.get('limit')) || 100, 300)
  return { items: await all('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT ?', [limit]) }
}))

post('/api/admin/integrations/telegram/config', adm(async (ctx, admin) => {
  const payload = await body<{ token?: string; chatId?: string }>(ctx.req)
  const token = payload.token !== undefined ? String(payload.token).trim() : undefined
  if (token) {
    if (!TELEGRAM_TOKEN_RE.test(token)) throw bad('Bot token formati noto‘g‘ri. @BotFather bergan tokenni to‘liq qo‘ying (masalan 123456789:AA…).')
    await saveTelegramConfig({ token })
    try {
      await telegramMe(true)
    } catch (err) {
      await saveTelegramConfig({ token: '' })
      throw bad(`Token tekshirilmadi: ${(err as Error).message}`)
    }
  } else if (token !== undefined) {
    await saveTelegramConfig({ token: '' })
  }
  await saveTelegramConfig({ chatId: payload.chatId !== undefined ? String(payload.chatId) : undefined })
  const snapshot = await telegramSnapshot(true)
  await audit(admin.id, admin.name, 'telegram.config', 'integration', null, { token_changed: Boolean(token) }, ip(ctx.req))
  return { ok: true, telegram: snapshot }
}))

post('/api/admin/integrations/telegram/bind', adm(async (ctx, admin) => {
  const snapshot = await telegramSnapshot(true)
  if (!snapshot.token_set) throw bad('Avval bot tokenini saqlang')
  const { code, expires_at } = await createBindCode()
  const me = await telegramMe(true).catch(() => null)
  await audit(admin.id, admin.name, 'telegram.bind', 'integration', null, {}, ip(ctx.req))
  return {
    ok: true,
    code,
    expires_at,
    bot_username: me?.username ?? snapshot.bot_username ?? null,
    deep_link: me?.username ? `https://t.me/${me.username}?start=${code}` : null,
    instruction: `Telegramda botni oching va /start ${code} yuboring`,
  }
}))

post('/api/admin/integrations/telegram/webhook', adm(async (ctx, admin) => {
  try {
    const result = await setTelegramWebhook()
    await audit(admin.id, admin.name, 'telegram.webhook', 'integration', null, { url: result.url }, ip(ctx.req))
    return { ok: true, ...result, telegram: await telegramSnapshot(true) }
  } catch (err) {
    throw bad((err as Error).message)
  }
}))

post('/api/admin/integrations/telegram/poll', adm(async (ctx, admin) => {
  if (!await telegramConfigured()) throw bad('Avval bot tokenini saqlang va chatni bog‘lang')
  await deleteTelegramWebhook()
  await setSetting('telegram_mode', 'poll')
  await setSetting('telegram_update_offset', '')
  const result = await pollTelegramOnce()
  await audit(admin.id, admin.name, 'telegram.poll', 'integration', null, result, ip(ctx.req))
  return { ok: true, ...result, mode: await telegramMode(), telegram: await telegramSnapshot(true) }
}))

post('/api/admin/integrations/telegram/disconnect', adm(async (ctx, admin) => {
  await deleteTelegramWebhook()
  await clearTelegramConfig()
  await audit(admin.id, admin.name, 'telegram.disconnect', 'integration', null, {}, ip(ctx.req))
  return { ok: true, telegram: await telegramSnapshot(true) }
}))

get('/api/admin/integrations', adm(async (ctx) => {
  const force = ctx.url.searchParams.get('refresh') === '1'
  return {
    telegram: await telegramSnapshot(force),
    ai: await aiStatus(),
    ai_model: process.env.AI_MODEL || 'gpt-4o-mini',
    ai_base: process.env.AI_BASE_URL || 'https://api.openai.com/v1',
  }
}))

post('/api/admin/integrations/telegram/test', adm(async (ctx, admin) => {
  if (!await telegramConfigured()) throw bad('Telegram hali ulanmagan: bot tokenini saqlang va chatni bog‘lang')
  await sendTelegramMessage(`✅ <b>MARKETUZ</b> test xabari. Bot ishlayapti.\nAdmin: ${admin.name}`)
  await audit(admin.id, admin.name, 'telegram.test', 'integration', null, {}, ip(ctx.req))
  return { ok: true }
}))

post('/api/admin/integrations/telegram/retry', adm(async (ctx, admin) => {
  const result = await flushTelegramOutbox()
  const remaining = (await one<{ c: number }>("SELECT COUNT(*) c FROM telegram_outbox WHERE status = 'queued'"))?.c ?? 0
  await audit(admin.id, admin.name, 'telegram.retry', 'integration', null, { ...result, remaining }, ip(ctx.req))
  return { ok: true, ...result, remaining }
}))

/* ── moderation helpers ─────────────────────────────────────────────── */

post('/api/admin/products/bulk-decision', adm(async (ctx, admin) => {
  const payload = await body<{ ids: string[]; action: string; reason?: string }>(ctx.req)
  const action = oneOf(payload.action, ['approve', 'reject', 'hide'] as const, 'Amal')
  if (!Array.isArray(payload.ids) || !payload.ids.length) throw bad('Kamida bitta mahsulot tanlanishi kerak')
  const ids = payload.ids.slice(0, 100).map(String)
  const reason = action === 'reject' ? text(payload.reason || 'Ommaviy rad etish', 'Sabab', { min: 3, max: 300 }) : ''
  let done = 0
  for (const id of ids) {
    try {
      if (action === 'approve') await approveProduct(id, admin.id, admin.name, ip(ctx.req))
      else if (action === 'hide') await hideProduct(id, admin.id, admin.name, ip(ctx.req))
      else await rejectProduct(id, reason, admin.id, admin.name, ip(ctx.req))
      done++
    } catch {
      /* skip rows that disappeared or are in an incompatible state */
    }
  }
  await audit(admin.id, admin.name, `product.bulk_${action}`, 'product', null, { requested: ids.length, done }, ip(ctx.req))
  return { ok: true, done, requested: ids.length }
}))

post('/api/admin/applications/:id/telegram', adm(async (ctx, admin) => {
  const result = await sendProductToTelegram(ctx.params.id)
  if (!result.ok) await enqueueTelegram(ctx.params.id)
  await audit(admin.id, admin.name, 'application.telegram', 'product', ctx.params.id, { ok: result.ok }, ip(ctx.req))
  if (!result.ok) throw bad(result.error ?? 'Telegramga yuborilmadi')
  return { ok: true }
}))

post('/api/admin/broadcast', adm(async (ctx, admin) => {
  const payload = await body<{ title: string; body?: string; link?: string; role?: string }>(ctx.req)
  const title = text(payload.title, 'Sarlavha', { min: 3, max: 120 })
  const message = clean(String(payload.body ?? '')).slice(0, 600)
  const link = String(payload.link ?? '').trim().slice(0, 200)
  if (link && !link.startsWith('/')) throw bad('Havola / bilan boshlanishi kerak (masalan /katalog)')
  const role = payload.role && payload.role !== 'all' ? oneOf(payload.role, ['buyer', 'seller', 'admin'] as const, 'Rol') : null
  const users = await all<{ id: string }>(
    `SELECT id FROM users WHERE blocked = 0${role ? ' AND role = ?' : ''}`,
    role ? [role] : [],
  )
  for (const u of users) await notify(u.id, 'system', title, message, link)
  await audit(admin.id, admin.name, 'broadcast.send', 'notification', null, { title, role, sent: users.length }, ip(ctx.req))
  return { ok: true, sent: users.length }
}))

post('/api/admin/integrations/ai/test', adm(async (ctx, admin) => {
  if (!await aiConfigured()) throw new HttpError(503, 'AI sozlanmagan — AI_API_KEY kerak', 'ai_not_configured')
  const result = await generateDescription({ title: 'Test mahsulot', category: 'Telefonlar', features: 'AI ulanishini tekshirish' })
  await audit(admin.id, admin.name, 'ai.test', 'integration', null, {}, ip(ctx.req))
  return { ok: true, sample: result.slice(0, 200) }
}))
