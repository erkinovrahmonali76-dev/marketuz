import { randomBytes } from 'node:crypto'
import { hashPassword, verifyPassword } from '../password'
import { uploadImage } from '../storage'
import { all, notify, now, one, run, setting, uid, trackEvent } from '../db'
import {
  HttpError, bad, body, clean, email, forbidden, int, ip, notFound, phone as phoneField,
  rateLimit, sessionCookie, clearCookie, SESSION_COOKIE, cookies, text, unauthorized,
} from '../http'
import { get, post, patch, del } from '../router'
import { createSession, destroySession, me, register, requireUser, verifyLogin, publicUser } from '../auth'
import { productPayload } from '../moderation'
import { ORDER_STATUS_LABELS } from '../moderation'

const MAX_IMAGE = 4_000_000
const SIGNATURES: { mime: string; ext: string; test: (b: Uint8Array) => boolean }[] = [
  { mime: 'image/jpeg', ext: 'jpg', test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: 'image/png', ext: 'png', test: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
  { mime: 'image/webp', ext: 'webp', test: (b) => b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50 },
]

/* ── auth ───────────────────────────────────────────────────────────── */

post('/api/auth/register', async (ctx) => {
  const payload = await body<Record<string, string>>(ctx.req)
  rateLimit(`register:${ip(ctx.req)}`, 8, 3600_000)
  const name = text(payload.name, 'Ism', { min: 2, max: 60 })
  const mail = email(payload.email)
  const password = String(payload.password ?? '')
  if (password.length < 8) throw bad('Parol kamida 8 belgidan iborat bo‘lishi kerak')
  if (password.length > 128) throw bad('Parol juda uzun')
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) throw bad('Parol harf va raqamdan iborat bo‘lishi kerak')
  const region = text(payload.region, 'Viloyat', { min: 2, max: 60, optional: true })
  const user = await register({
    name,
    email: mail,
    password,
    phone: payload.phone ? phoneField(payload.phone) : undefined,
    region,
    district: payload.district ?? '',
    role: payload.role === 'seller' ? 'seller' : 'buyer',
  }).catch((e: Error) => {
    throw bad(e.message)
  })
  const token = await createSession(user.id, ctx.req.headers.get('user-agent'))
  await trackEvent('signup', { userId: user.id, region })
  return new Response(JSON.stringify({ user: await me(user) }), {
    status: 201,
    headers: { 'content-type': 'application/json', 'set-cookie': sessionCookie(token) },
  })
})

post('/api/auth/login', async (ctx) => {
  const payload = await body<Record<string, string>>(ctx.req)
  rateLimit(`login:${ip(ctx.req)}`, 12, 600_000)
  rateLimit(`login-user:${String(payload.email || '').toLowerCase()}`, 10, 600_000)
  const user = await verifyLogin(email(payload.email), String(payload.password ?? ''))
  if (!user) throw new HttpError(401, 'Email yoki parol noto‘g‘ri', 'bad_credentials')
  const token = await createSession(user.id, ctx.req.headers.get('user-agent'))
  return new Response(JSON.stringify({ user: await me(user) }), {
    status: 200,
    headers: { 'content-type': 'application/json', 'set-cookie': sessionCookie(token) },
  })
})

post('/api/auth/logout', async (ctx) => {
  await destroySession(cookies(ctx.req)[SESSION_COOKIE])
  return new Response(JSON.stringify({ ok: true }), { headers: { 'content-type': 'application/json', 'set-cookie': clearCookie() } })
})

get('/api/auth/me', async (ctx) => {
  const user = await requireUser(ctx.req)
  return { user: await me(user) }
})

patch('/api/auth/me', async (ctx) => {
  const user = await requireUser(ctx.req)
  const payload = await body<Record<string, string>>(ctx.req)
  const name = payload.name !== undefined ? text(payload.name, 'Ism', { min: 2, max: 60 }) : user.name
  const phone = payload.phone ? phoneField(payload.phone) : user.phone
  const region = payload.region ?? user.region
  const district = payload.district ?? user.district
  const telegram = payload.telegram !== undefined ? String(payload.telegram).replace(/^@/, '').replace(/[^a-zA-Z0-9_]/g, '').slice(0, 32) : user.telegram
  const about = payload.about !== undefined ? clean(String(payload.about)).slice(0, 500) : user.about
  await run('UPDATE users SET name = ?, phone = ?, region = ?, district = ?, telegram = ?, about = ? WHERE id = ?', [name, phone, region, district, telegram, about, user.id])
  if (user.role === 'seller' && payload.shop_name !== undefined) {
    await run('UPDATE sellers SET shop_name = ? WHERE user_id = ?', [text(payload.shop_name, 'Do‘kon nomi', { min: 2, max: 80, optional: true }), user.id])
  }
  return { user: await me({ ...user, name, phone, region, district, telegram, about }) }
})

post('/api/auth/me/password', async (ctx) => {
  const user = await requireUser(ctx.req)
  const payload = await body<Record<string, string>>(ctx.req)
  rateLimit(`pw:${user.id}`, 5, 3600_000)
  const row = await one<{ password_hash: string }>('SELECT password_hash FROM users WHERE id = ?', [user.id])
  if (!row || !(await verifyPassword(String(payload.current ?? ''), row.password_hash))) {
    throw bad('Joriy parol noto‘g‘ri')
  }
  const next = String(payload.password ?? '')
  if (next.length < 8 || !/\d/.test(next)) throw bad('Yangi parol kamida 8 belgi va raqamdan iborat bo‘lishi kerak')
  await run('UPDATE users SET password_hash = ? WHERE id = ?', [await hashPassword(next), user.id])
  await run('DELETE FROM sessions WHERE user_id = ?', [user.id])
  const token = await createSession(user.id, ctx.req.headers.get('user-agent'))
  return new Response(JSON.stringify({ ok: true }), { headers: { 'content-type': 'application/json', 'set-cookie': sessionCookie(token) } })
})

/* ── uploads ────────────────────────────────────────────────────────── */

post('/api/uploads', async (ctx) => {
  const user = await requireUser(ctx.req)
  rateLimit(`upload:${user.id}`, 40, 600_000)
  const contentType = ctx.req.headers.get('content-type') || ''
  if (!contentType.includes('multipart/form-data')) throw bad('Fayl multipart/form-data orqali yuborilishi kerak')
  const contentLength = Number(ctx.req.headers.get('content-length') || 0)
  if (contentLength > 4_300_000) throw new HttpError(413, 'Rasmlar jami 4 MB dan oshmasligi kerak')
  const form = await ctx.req.formData()
  const files = form.getAll('file').filter((f) => typeof f !== 'string') as File[]
  if (!files.length) throw bad('Fayl topilmadi')
  if (files.length > 5) throw bad('Bir so‘rovda ko‘pi bilan 5 ta rasm')
  const urls: string[] = []
  for (const file of files) {
    if (file.size > MAX_IMAGE) throw new HttpError(413, 'Rasm hajmi 4 MB dan oshmasligi kerak')
    const bytes = new Uint8Array(await file.arrayBuffer())
    const sig = SIGNATURES.find((s) => s.test(bytes))
    if (!sig) throw bad('Faqat JPG, PNG yoki WEBP rasm yuklash mumkin')
    const name = `${Date.now().toString(36)}-${randomBytes(6).toString('hex')}.${sig.ext}`
    urls.push(await uploadImage(user.id, name, bytes, sig.mime))
  }
  return { urls }
})

/* ── favorites ──────────────────────────────────────────────────────── */

get('/api/favorites', async (ctx) => {
  const user = await requireUser(ctx.req)
  const items = await all(
    `SELECT p.id, p.title, p.price, p.old_price, p.status, p.region, p.rating, p.views,
            c.name AS category_name, u.name AS seller_name, u.verified AS seller_verified,
            (SELECT url FROM product_images i WHERE i.product_id = p.id ORDER BY sort LIMIT 1) AS image,
            f.created_at AS saved_at, f.price_at_add
       FROM favorites f JOIN products p ON p.id = f.product_id
       JOIN categories c ON c.id = p.category_id JOIN users u ON u.id = p.seller_id
      WHERE f.user_id = ? ORDER BY f.created_at DESC`,
    [user.id],
  )
  return { items: items.map((i: any) => ({ ...i, seller_verified: !!i.seller_verified, price_changed: i.price_at_add && i.price_at_add !== i.price })) }
})

post('/api/favorites/:id', async (ctx) => {
  const user = await requireUser(ctx.req)
  const product = await one<{ id: string; price: number; seller_id: string }>('SELECT id, price, seller_id FROM products WHERE id = ?', [ctx.params.id])
  if (!product) throw notFound('Mahsulot topilmadi')
  const existing = await one('SELECT 1 FROM favorites WHERE user_id = ? AND product_id = ?', [user.id, product.id])
  if (existing) {
    await run('DELETE FROM favorites WHERE user_id = ? AND product_id = ?', [user.id, product.id])
    await run('UPDATE products SET favorites_count = MAX(favorites_count - 1, 0) WHERE id = ?', [product.id])
    return { favorite: false }
  }
  await run('INSERT INTO favorites (user_id, product_id, price_at_add, created_at) VALUES (?,?,?,?)', [user.id, product.id, product.price, now()])
  await run('UPDATE products SET favorites_count = favorites_count + 1 WHERE id = ?', [product.id])
  return { favorite: true }
})

del('/api/favorites/:id', async (ctx) => {
  const user = await requireUser(ctx.req)
  await run('DELETE FROM favorites WHERE user_id = ? AND product_id = ?', [user.id, ctx.params.id])
  await run('UPDATE products SET favorites_count = MAX(favorites_count - 1, 0) WHERE id = ?', [ctx.params.id])
  return { ok: true }
})

get('/api/history', async (ctx) => {
  const user = await requireUser(ctx.req)
  const items = await all(
    `SELECT p.id, p.title, p.price, p.region, p.rating, MAX(v.created_at) AS viewed_at,
            (SELECT url FROM product_images i WHERE i.product_id = p.id ORDER BY sort LIMIT 1) AS image,
            c.name AS category_name
       FROM product_views v JOIN products p ON p.id = v.product_id
       JOIN categories c ON c.id = p.category_id
      WHERE v.user_id = ? AND p.status = 'approved'
      GROUP BY p.id ORDER BY viewed_at DESC LIMIT 40`,
    [user.id],
  )
  return { items }
})

/* ── notifications ──────────────────────────────────────────────────── */

get('/api/notifications', async (ctx) => {
  const user = await requireUser(ctx.req)
  const items = await all('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 60', [user.id])
  const unread = await one<{ c: number }>('SELECT COUNT(*) c FROM notifications WHERE user_id = ? AND read_at IS NULL', [user.id])
  return { items, unread: Number(unread?.c ?? 0) }
})

post('/api/notifications/read', async (ctx) => {
  const user = await requireUser(ctx.req)
  const payload = await body<{ ids?: string[] }>(ctx.req).catch(() => ({} as { ids?: string[] }))
  if (payload.ids?.length) {
    for (const id of payload.ids) await run('UPDATE notifications SET read_at = ? WHERE id = ? AND user_id = ?', [now(), id, user.id])
  } else {
    await run('UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL', [now(), user.id])
  }
  return { ok: true }
})

/* ── orders ─────────────────────────────────────────────────────────── */

const ORDER_FLOW = ['new', 'confirmed', 'preparing', 'shipping', 'delivered', 'cancelled']

post('/api/orders', async (ctx) => {
  const user = await requireUser(ctx.req)
  rateLimit(`order:${user.id}`, 10, 3600_000)
  const payload = await body<Record<string, unknown>>(ctx.req)
  const product = await one<{ id: string; title: string; price: number; seller_id: string; status: string; region: string; district: string }>(
    'SELECT id, title, price, seller_id, status, region, district FROM products WHERE id = ?',
    [String(payload.productId ?? '')],
  )
  if (!product || product.status !== 'approved') throw notFound('Mahsulot topilmadi yoki sotuvda emas')
  if (product.seller_id === user.id) throw bad('O‘z mahsulotingizga buyurtma bera olmaysiz')
  const qty = payload.qty ? int(payload.qty, 'Soni', { min: 1, max: 20 }) : 1
  const region = text(payload.region, 'Viloyat', { min: 2, max: 60 })
  const district = text(payload.district, 'Tuman', { min: 2, max: 60 })
  const address = text(payload.address, 'Manzil', { min: 5, max: 200 })
  const phone = phoneField(payload.phone)
  const comment = payload.comment ? clean(String(payload.comment)).slice(0, 500) : ''
  const fee = Number(await setting('delivery_base_fee', '25000'))
  const total = product.price * qty + fee
  const id = uid()
  const code = 'MU-' + String(Date.now()).slice(-8)
  await run(
    `INSERT INTO orders (id, code, buyer_id, seller_id, total, delivery_fee, region, district, address, phone, comment, status, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,'new',?,?)`,
    [id, code, user.id, product.seller_id, total, fee, region, district, address, phone, comment, now(), now()],
  )
  await run('INSERT INTO order_items (id, order_id, product_id, title, price, qty) VALUES (?,?,?,?,?,?)', [uid(), id, product.id, product.title, product.price, qty])
  await run('INSERT INTO order_events (id, order_id, status, note, actor_id, created_at) VALUES (?,?,?,?,?,?)', [uid(), id, 'new', 'Buyurtma yaratildi', user.id, now()])
  await notify(product.seller_id, 'order', 'Yangi buyurtma 🎉', `«${product.title}» uchun buyurtma #${code}.`, '/kabinet/so‘rovlar')
  await notify(user.id, 'order', 'Buyurtma qabul qilindi', `#${code} — sotuvchi tasdiqlashini kuting.`, '/buyurtmalar')
  return { order: { id, code, total, status: 'new' } }
})

get('/api/my/orders', async (ctx) => {
  const user = await requireUser(ctx.req)
  const shape = (rows: any[]) => rows.map((o) => ({ ...o, status_label: ORDER_STATUS_LABELS[o.status] ?? o.status }))
  const buyer = await all(
    `SELECT o.*, u.name AS counterpart_name, (SELECT title FROM order_items WHERE order_id = o.id LIMIT 1) AS title,
            (SELECT image FROM order_items WHERE order_id = o.id LIMIT 1) AS image,
            (SELECT product_id FROM order_items WHERE order_id = o.id LIMIT 1) AS product_id
       FROM orders o JOIN users u ON u.id = o.seller_id WHERE o.buyer_id = ? ORDER BY o.created_at DESC`,
    [user.id],
  )
  const seller = await all(
    `SELECT o.*, u.name AS counterpart_name, (SELECT title FROM order_items WHERE order_id = o.id LIMIT 1) AS title,
            (SELECT product_id FROM order_items WHERE order_id = o.id LIMIT 1) AS product_id
       FROM orders o JOIN users u ON u.id = o.buyer_id WHERE o.seller_id = ? ORDER BY o.created_at DESC`,
    [user.id],
  )
  return { asBuyer: shape(buyer), asSeller: shape(seller), statuses: ORDER_FLOW, labels: ORDER_STATUS_LABELS }
})

get('/api/orders/:id', async (ctx) => {
  const user = await requireUser(ctx.req)
  const order = await one<any>('SELECT * FROM orders WHERE id = ?', [ctx.params.id])
  if (!order) throw notFound('Buyurtma topilmadi')
  if (![order.buyer_id, order.seller_id].includes(user.id) && user.role !== 'admin') throw forbidden()
  const items = await all('SELECT * FROM order_items WHERE order_id = ?', [order.id])
  const events = await all('SELECT * FROM order_events WHERE order_id = ? ORDER BY created_at', [order.id])
  return { order, items, events }
})

patch('/api/orders/:id/status', async (ctx) => {
  const user = await requireUser(ctx.req)
  const payload = await body<{ status: string }>(ctx.req)
  const order = await one<any>('SELECT * FROM orders WHERE id = ?', [ctx.params.id])
  if (!order) throw notFound('Buyurtma topilmadi')
  if (![order.buyer_id, order.seller_id].includes(user.id) && user.role !== 'admin') throw forbidden()
  const status = String(payload.status)
  if (!ORDER_FLOW.includes(status)) throw bad('Noto‘g‘ri holat')
  if (status === 'cancelled' && order.status === 'delivered') throw bad('Yetkazilgan buyurtmani bekor qilib bo‘lmaydi')
  await run('UPDATE orders SET status = ?, updated_at = ? WHERE id = ?', [status, now(), order.id])
  await run('INSERT INTO order_events (id, order_id, status, note, actor_id, created_at) VALUES (?,?,?,?,?,?)', [uid(), order.id, status, `Holat: ${ORDER_STATUS_LABELS[status]}`, user.id, now()])
  const target = user.id === order.buyer_id ? order.seller_id : order.buyer_id
  await notify(target, 'order', 'Buyurtma holati o‘zgardi', `#${order.code} — ${ORDER_STATUS_LABELS[status]}`, '/buyurtmalar')
  return { ok: true, status }
})

/* ── reports ────────────────────────────────────────────────────────── */

post('/api/reports', async (ctx) => {
  const user = await requireUser(ctx.req)
  rateLimit(`report:${user.id}`, 8, 3600_000)
  const payload = await body<Record<string, string>>(ctx.req)
  const targetType = String(payload.target_type ?? '')
  if (!['product', 'seller', 'message', 'review'].includes(targetType)) throw bad('Shikoyat turi noto‘g‘ri')
  const targetId = text(payload.target_id, 'Nishon ID', { min: 3, max: 64 })
  const reason = text(payload.reason, 'Sabab', { min: 3, max: 120 })
  const extra = payload.text ? clean(String(payload.text)).slice(0, 1000) : ''
  const id = uid()
  await run('INSERT INTO reports (id, reporter_id, target_type, target_id, reason, text, status, created_at) VALUES (?,?,?,?,?,?,\'open\',?)', [
    id, user.id, targetType, targetId, reason, extra, now(),
  ])
  for (const admin of await all<{ id: string }>("SELECT id FROM users WHERE role='admin'")) {
    await notify(admin.id, 'report', 'Yangi shikoyat', `${reason} — ${targetType}`, '/admin/shikoyatlar')
  }
  return { ok: true, id }
})
