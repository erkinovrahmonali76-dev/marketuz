import { createClient } from '@libsql/client'
import { randomUUID } from 'node:crypto'
import { hashPassword } from './password'

export type Row = Record<string, any>

const url = process.env.TURSO_DATABASE_URL
const authToken = process.env.TURSO_AUTH_TOKEN
if (!url || !authToken) throw new Error('TURSO_DATABASE_URL va TURSO_AUTH_TOKEN sozlanmagan')

const client = createClient({ url, authToken })
export const now = () => new Date().toISOString()
export const uid = () => randomUUID()

export async function all<T = Row>(sql: string, params: any[] = []): Promise<T[]> {
  const result = await client.execute({ sql, args: params as any })
  return result.rows as unknown as T[]
}
export async function one<T = Row>(sql: string, params: any[] = []): Promise<T | null> {
  const result = await client.execute({ sql, args: params as any })
  return (result.rows[0] as unknown as T | undefined) ?? null
}
export async function run(sql: string, params: any[] = []) {
  return client.execute({ sql, args: params as any })
}

export const SCHEMA = `CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  role TEXT NOT NULL DEFAULT 'buyer',          -- buyer | seller | admin
  name TEXT NOT NULL,
  email TEXT UNIQUE,
  password_hash TEXT,
  phone TEXT,
  avatar TEXT,
  region TEXT,
  district TEXT,
  telegram TEXT,
  about TEXT,
  verified INTEGER NOT NULL DEFAULT 0,
  blocked INTEGER NOT NULL DEFAULT 0,
  last_seen_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

CREATE TABLE IF NOT EXISTS admins (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  level TEXT NOT NULL DEFAULT 'admin',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sellers (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  shop_name TEXT,
  about TEXT,
  verified INTEGER NOT NULL DEFAULT 0,
  verified_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  user_agent TEXT
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  name_ru TEXT,
  name_en TEXT,
  icon TEXT NOT NULL DEFAULT 'Package',
  color TEXT NOT NULL DEFAULT '#3b82f6',
  sort INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  seller_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category_id TEXT NOT NULL REFERENCES categories(id),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price INTEGER NOT NULL,
  old_price INTEGER,
  weight_g INTEGER NOT NULL DEFAULT 0,
  brand TEXT,
  condition TEXT NOT NULL DEFAULT 'new',          -- new | used | packaged
  region TEXT NOT NULL,
  district TEXT NOT NULL,
  extra TEXT,
  status TEXT NOT NULL DEFAULT 'pending',        -- pending | approved | rejected | hidden | sold
  reject_reason TEXT,
  moderation_note TEXT,
  risk_score INTEGER NOT NULL DEFAULT 0,
  views INTEGER NOT NULL DEFAULT 0,
  favorites_count INTEGER NOT NULL DEFAULT 0,
  rating REAL NOT NULL DEFAULT 0,
  rating_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  approved_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_products_status ON products(status);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_seller ON products(seller_id);

CREATE TABLE IF NOT EXISTS product_images (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_images_product ON product_images(product_id);

CREATE TABLE IF NOT EXISTS product_applications (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  seller_id TEXT NOT NULL,
  snapshot TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  decided_by TEXT,
  decided_at TEXT,
  reason TEXT,
  telegram_status TEXT NOT NULL DEFAULT 'queued',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_apps_status ON product_applications(status);

CREATE TABLE IF NOT EXISTS favorites (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  price_at_add INTEGER NOT NULL DEFAULT 0,
  notify_price INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, product_id)
);

CREATE TABLE IF NOT EXISTS product_views (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  user_id TEXT,
  visitor TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_views_product ON product_views(product_id);
CREATE INDEX IF NOT EXISTS idx_views_user ON product_views(user_id);

CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  seller_id TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL,
  text TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'visible',        -- visible | hidden
  verified_deal INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_reviews_product ON reviews(product_id);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  buyer_id TEXT NOT NULL REFERENCES users(id),
  seller_id TEXT NOT NULL REFERENCES users(id),
  total INTEGER NOT NULL,
  delivery_fee INTEGER NOT NULL DEFAULT 0,
  region TEXT NOT NULL,
  district TEXT NOT NULL,
  address TEXT NOT NULL,
  phone TEXT NOT NULL,
  comment TEXT,
  status TEXT NOT NULL DEFAULT 'new',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_orders_buyer ON orders(buyer_id);
CREATE INDEX IF NOT EXISTS idx_orders_seller ON orders(seller_id);

CREATE TABLE IF NOT EXISTS order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL,
  title TEXT NOT NULL,
  price INTEGER NOT NULL,
  qty INTEGER NOT NULL DEFAULT 1,
  image TEXT
);

CREATE TABLE IF NOT EXISTS order_events (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  note TEXT,
  actor_id TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS chats (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  buyer_id TEXT NOT NULL REFERENCES users(id),
  seller_id TEXT NOT NULL REFERENCES users(id),
  last_message_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (product_id, buyer_id, seller_id)
);
CREATE INDEX IF NOT EXISTS idx_chats_buyer ON chats(buyer_id);
CREATE INDEX IF NOT EXISTS idx_chats_seller ON chats(seller_id);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  chat_id TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
  sender_id TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  image_url TEXT,
  read_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_messages_chat ON messages(chat_id, created_at);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT,
  link TEXT,
  read_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, created_at);

CREATE TABLE IF NOT EXISTS banners (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  subtitle TEXT,
  cta TEXT,
  link TEXT,
  theme TEXT NOT NULL DEFAULT 'blue',
  active INTEGER NOT NULL DEFAULT 1,
  sort INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS discounts (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  percent INTEGER NOT NULL DEFAULT 0,
  amount INTEGER NOT NULL DEFAULT 0,
  category_id TEXT,
  product_id TEXT,
  starts_at TEXT,
  ends_at TEXT,
  max_uses INTEGER NOT NULL DEFAULT 0,
  uses INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  reporter_id TEXT,
  target_type TEXT NOT NULL,                     -- product | seller | message | review
  target_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  text TEXT,
  status TEXT NOT NULL DEFAULT 'open',           -- open | resolved | rejected
  created_at TEXT NOT NULL,
  handled_by TEXT,
  handled_at TEXT,
  resolution TEXT
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  admin_id TEXT,
  admin_name TEXT,
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id TEXT,
  meta TEXT,
  ip TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS telegram_outbox (
  id TEXT PRIMARY KEY,
  application_id TEXT NOT NULL,
  payload TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued',         -- queued | sent | failed
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  message_id TEXT,
  next_attempt_at TEXT,
  created_at TEXT NOT NULL,
  sent_at TEXT
);

CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,                            -- visit | product_view | signup | product_created
  path TEXT,
  user_id TEXT,
  product_id TEXT,
  region TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_events_created ON events(created_at, type);
`

export async function migrate() {
  await client.executeMultiple(SCHEMA)
  const settingsDefaults: [string, string][] = [
    ['site_name', 'MARKETUZ'],
    ['tagline', 'Savdo uchun yangi imkoniyat!'],
    ['support_phone', ''],
    ['support_telegram', '@akramovx7'],
    ['auto_approve', '0'],
    ['ai_enabled', '1'],
    ['telegram_enabled', '1'],
    ['delivery_base_fee', '25000'],
    ['moderation_strict', '1'],
    ['maintenance', '0'],
  ]
  for (const [key, value] of settingsDefaults) {
    await run('INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES (?, ?, ?)', [key, value, now()])
  }
}

export async function setting(key: string, fallback = ''): Promise<string> {
  return (await one<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key]))?.value ?? fallback
}

export async function setSetting(key: string, value: string) {
  await run(
    'INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at',
    [key, value, now()],
  )
}

export const CATEGORY_SEED: [string, string, string, string, string, string][] = [
  ['telefonlar', 'Telefonlar', 'Телефоны', 'Phones', 'Smartphone', '#3b82f6'],
  ['kompyuterlar', 'Kompyuterlar', 'Компьютеры', 'Computers', 'Laptop', '#6366f1'],
  ['elektronika', 'Elektronika', 'Электроника', 'Electronics', 'Cpu', '#8b5cf6'],
  ['kiyimlar', 'Kiyimlar', 'Одежда', 'Clothing', 'Shirt', '#ec4899'],
  ['oyoq-kiyimlar', 'Oyoq kiyimlar', 'Обувь', 'Footwear', 'Footprints', '#f97316'],
  ['uy-jihozlari', 'Uy jihozlari', 'Товары для дома', 'Home goods', 'Lamp', '#14b8a6'],
  ['maishiy-texnika', 'Maishiy texnika', 'Бытовая техника', 'Appliances', 'WashingMachine', '#0ea5e9'],
  ['sport', 'Sport', 'Спорт', 'Sport', 'Dumbbell', '#22c55e'],
  ['avtomobil', 'Avtomobil', 'Авто', 'Auto', 'Car', '#64748b'],
  ['gozallik', 'Go‘zallik', 'Красота', 'Beauty', 'Sparkles', '#f43f5e'],
  ['bolalar', 'Bolalar', 'Детям', 'Kids', 'Baby', '#fbbf24'],
  ['aksessuarlar', 'Aksessuarlar', 'Аксессуары', 'Accessories', 'Watch', '#a855f7'],
  ['kitoblar', 'Kitoblar', 'Книги', 'Books', 'BookOpen', '#eab308'],
  ['mebel', 'Mebel', 'Мебель', 'Furniture', 'Sofa', '#84cc16'],
  ['boshqa', 'Boshqa mahsulotlar', 'Другое', 'Other', 'Package', '#94a3b8'],
]

export async function seed() {
  const cats = await all('SELECT id FROM categories LIMIT 1')
  if (!cats.length) {
    for (const [slug, name, name_ru, name_en, icon, color] of CATEGORY_SEED) {
      const sort = CATEGORY_SEED.findIndex((item) => item[0] === slug)
      await run(
        'INSERT OR IGNORE INTO categories (id, slug, name, name_ru, name_en, icon, color, sort, active, created_at) VALUES (?,?,?,?,?,?,?,?,1,?)',
        [uid(), slug, name, name_ru, name_en, icon, color, sort, now()],
      )
    }
  }

  // Production: do not create fake sellers, buyers, products, orders, or analytics.
  // Create the first administrator only from explicitly supplied deployment secrets.
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  const adminPass = process.env.ADMIN_PASSWORD
  if (!adminEmail || !adminPass) {
    console.warn('[MARKETUZ] ADMIN_EMAIL / ADMIN_PASSWORD kiritilmagani uchun admin avtomatik yaratilmaydi.')
    return
  }
  if (adminPass.length < 12) throw new Error('ADMIN_PASSWORD kamida 12 belgidan iborat bo‘lishi kerak')
  const existing = await one('SELECT id FROM users WHERE role = ? LIMIT 1', ['admin'])
  if (!existing) {
    const id = uid()
    const passwordHash = await hashPassword(adminPass)
    await run(
      'INSERT INTO users (id, role, name, email, password_hash, phone, region, district, telegram, verified, created_at) VALUES (?,?,?,?,?,?,?,?,?,1,?)',
      [id, 'admin', 'MARKETUZ Admin', adminEmail, passwordHash, null, null, null, null, now()],
    )
    await run('INSERT INTO admins (user_id, level, created_at) VALUES (?,?,?)', [id, 'owner', now()])
  }
}

export async function recalcSellerRating(sellerId: string) {
  const r = await one<{ avg: number; c: number }>("SELECT AVG(rating) avg, COUNT(*) c FROM reviews WHERE seller_id = ? AND status = 'visible'", [sellerId])
  const avg = Number(r?.avg ?? 0)
  await run('UPDATE users SET verified = verified WHERE id = ?', [sellerId])
  return { rating: Math.round(avg * 10) / 10, count: Number(r?.c ?? 0) }
}

export async function notify(userId: string, type: string, title: string, body = '', link = '') {
  await run('INSERT INTO notifications (id, user_id, type, title, body, link, created_at) VALUES (?,?,?,?,?,?,?)', [
    uid(), userId, type, title, body, link, now(),
  ])
}

export async function audit(adminId: string | null, adminName: string | null, action: string, entity: string, entityId: string | null, meta: unknown, ip: string) {
  await run('INSERT INTO audit_logs (id, admin_id, admin_name, action, entity, entity_id, meta, ip, created_at) VALUES (?,?,?,?,?,?,?,?,?)', [
    uid(), adminId, adminName, action, entity, entityId, JSON.stringify(meta ?? {}), ip, now(),
  ])
}

export async function trackEvent(type: string, opts: { path?: string; userId?: string; productId?: string; region?: string } = {}) {
  await run('INSERT INTO events (id, type, path, user_id, product_id, region, created_at) VALUES (?,?,?,?,?,?,?)', [
    uid(), type, opts.path ?? null, opts.userId ?? null, opts.productId ?? null, opts.region ?? null, now(),
  ])
}

await migrate()
await seed()
