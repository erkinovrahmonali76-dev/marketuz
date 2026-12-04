import { randomBytes } from 'node:crypto'
import { hashPassword, verifyPassword } from './password'
import { all, now, one, run, uid, type Row } from './db'
import { SESSION_COOKIE, cookies, unauthorized, forbidden } from './http'

export type User = {
  id: string
  role: 'buyer' | 'seller' | 'admin'
  name: string
  email: string | null
  phone: string | null
  avatar: string | null
  region: string | null
  district: string | null
  telegram: string | null
  about: string | null
  verified: number
  blocked: number
  created_at: string
}

const DAY = 86_400_000

export async function register(input: { name: string; email: string; password: string; phone?: string; region?: string; district?: string; role?: string }) {
  const exists = await one('SELECT id FROM users WHERE email = ?', [input.email])
  if (exists) throw new Error('Bu email allaqachon ro‘yxatdan o‘tgan')
  const role = input.role === 'seller' ? 'seller' : 'buyer'
  const id = uid()
  const hash = await hashPassword(input.password)
  await run(
    'INSERT INTO users (id, role, name, email, password_hash, phone, region, district, created_at) VALUES (?,?,?,?,?,?,?,?,?)',
    [id, role, input.name, input.email, hash, input.phone ?? null, input.region ?? null, input.district ?? null, now()],
  )
  if (role === 'seller') {
    await run('INSERT INTO sellers (user_id, shop_name, about, verified, created_at) VALUES (?,?,?,0,?)', [id, input.name, '', now()])
  }
  await run("INSERT INTO notifications (id, user_id, type, title, body, link, created_at) VALUES (?,?,?,?,?,?,?)", [
    uid(), id, 'welcome', "MARKETUZ'ga xush kelibsiz!",
    role === 'seller' ? 'Birinchi mahsulotingizni joylashtiring — AI tavsif yozishda yordam beradi.' : 'Sevimli mahsulotlarni saqlang va narx o‘zgarishini kuzatib boring.',
    role === 'seller' ? '/sotish' : '/katalog', now(),
  ])
  const created = await getUserById(id)
  if (!created) throw new Error('Ro‘yxatdan o‘tgan foydalanuvchi topilmadi')
  return created
}

export async function verifyLogin(email: string, password: string) {
  const row = await one<{ id: string; password_hash: string | null; blocked: number }>('SELECT id, password_hash, blocked FROM users WHERE email = ?', [email])
  if (!row || !row.password_hash) return null
  const ok = await verifyPassword(password, row.password_hash)
  if (!ok) return null
  if (row.blocked) throw forbidden('Hisobingiz bloklangan. Qo‘llab-quvvatlash bilan bog‘laning.')
  return await getUserById(row.id)
}

export async function createSession(userId: string, userAgent: string | null) {
  const token = randomBytes(32).toString('base64url')
  const createdAt = now()
  const expires = new Date(Date.now() + 30 * DAY).toISOString()
  await run('INSERT INTO sessions (token, user_id, created_at, expires_at, user_agent) VALUES (?,?,?,?,?)', [token, userId, createdAt, expires, userAgent])
  await run('UPDATE users SET last_seen_at = ? WHERE id = ?', [createdAt, userId])
  return token
}

export async function destroySession(token: string | undefined) {
  if (token) await run('DELETE FROM sessions WHERE token = ?', [token])
}

export async function getUserById(id: string): Promise<User | null> {
  return await one<User>('SELECT id, role, name, email, phone, avatar, region, district, telegram, about, verified, blocked, created_at FROM users WHERE id = ?', [id])
}

export async function currentUser(req: Request): Promise<User | null> {
  const token = cookies(req)[SESSION_COOKIE]
  if (!token) return null
  const session = await one<{ user_id: string; expires_at: string }>('SELECT user_id, expires_at FROM sessions WHERE token = ?', [token])
  if (!session) return null
  if (new Date(session.expires_at).getTime() < Date.now()) {
    await run('DELETE FROM sessions WHERE token = ?', [token])
    return null
  }
  const user = await getUserById(session.user_id)
  if (!user || user.blocked) return null
  return user
}

export async function requireUser(req: Request): Promise<User> {
  const user = await currentUser(req)
  if (!user) throw unauthorized()
  return user
}

export async function requireAdmin(req: Request): Promise<User> {
  const user = await requireUser(req)
  if (user.role !== 'admin') throw forbidden('Bu bo‘lim faqat administratorlar uchun')
  return user
}

export async function requireSeller(req: Request): Promise<User> {
  const user = await requireUser(req)
  if (user.role !== 'seller' && user.role !== 'admin') throw forbidden('Bu amal faqat sotuvchilar uchun')
  return user
}

export function publicUser(u: User) {
  return {
    id: u.id, name: u.name, role: u.role, avatar: u.avatar, region: u.region, district: u.district,
    verified: !!u.verified, telegram: u.telegram, about: u.about, created_at: u.created_at,
  }
}

export async function me(u: User) {
  const sellers = await one('SELECT verified, shop_name, about FROM sellers WHERE user_id = ?', [u.id])
  const counts = await one<{ products: number; pending: number; rejected: number; views: number; favorites: number }>(
    `SELECT
       (SELECT COUNT(*) FROM products WHERE seller_id = ? AND status = 'approved') products,
       (SELECT COUNT(*) FROM products WHERE seller_id = ? AND status = 'pending') pending,
       (SELECT COUNT(*) FROM products WHERE seller_id = ? AND status = 'rejected') rejected,
       (SELECT COALESCE(SUM(views),0) FROM products WHERE seller_id = ?) views,
       (SELECT COALESCE(SUM(favorites_count),0) FROM products WHERE seller_id = ?) favorites`,
    [u.id, u.id, u.id, u.id, u.id],
  )
  return {
    ...publicUser(u),
    email: u.email,
    phone: u.phone,
    blocked: !!u.blocked,
    shop: sellers ? { verified: !!sellers.verified, shop_name: sellers.shop_name, about: sellers.about } : null,
    stats: counts,
  }
}

export async function sellerRating(userId: string) {
  const r = await one<{ avg: number; c: number }>("SELECT AVG(rating) avg, COUNT(*) c FROM reviews WHERE seller_id = ? AND status = 'visible'", [userId])
  return { rating: Math.round(Number(r?.avg ?? 0) * 10) / 10, reviews: Number(r?.c ?? 0) }
}

export async function sessionsOf(userId: string): Promise<Row[]> {
  return await all('SELECT created_at, user_agent FROM sessions WHERE user_id = ? ORDER BY created_at DESC', [userId])
}
