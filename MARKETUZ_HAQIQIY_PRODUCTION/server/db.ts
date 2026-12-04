import { Database } from 'bun:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { randomUUID } from 'node:crypto'

export type Row = Record<string, any>

const DB_PATH = process.env.DATABASE_PATH || './data/marketuz.db'
mkdirSync(dirname(DB_PATH), { recursive: true })

export const db = new Database(DB_PATH, { create: true })
db.exec('PRAGMA journal_mode = WAL;')
db.exec('PRAGMA foreign_keys = ON;')
db.exec('PRAGMA busy_timeout = 5000;')

export const now = () => new Date().toISOString()
export const uid = () => randomUUID()

export function all<T = Row>(sql: string, params: any[] = []): T[] {
  return db.query(sql).all(...params) as T[]
}
export function one<T = Row>(sql: string, params: any[] = []): T | null {
  return (db.query(sql).get(...params) as T) ?? null
}
export function run(sql: string, params: any[] = []) {
  return db.query(sql).run(...params)
}
export function tx<T>(fn: () => T): T {
  return db.transaction(fn)()
}

/* ────────────────────────────── schema ────────────────────────────── */

export const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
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
`;

export function migrate() {
  db.exec(SCHEMA)
  const settingsDefaults: [string, string][] = [
    ['site_name', 'MARKETUZ'],
    ['tagline', "Savdo uchun yangi imkoniyat!"],
    ['support_phone', '+998 90 000 00 00'],
    ['support_telegram', '@akramovx7'],
    ['auto_approve', '0'],
    ['ai_enabled', '1'],
    ['telegram_enabled', '1'],
    ['delivery_base_fee', '25000'],
    ['moderation_strict', '1'],
    ['maintenance', '0'],
  ]
  for (const [k, v] of settingsDefaults) {
    run('INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES (?, ?, ?)', [k, v, now()])
  }
}

export function setting(key: string, fallback = ''): string {
  return one<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key])?.value ?? fallback
}

export function setSetting(key: string, value: string) {
  run(
    'INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at',
    [key, value, now()],
  )
}

/* ─────────────────────────────── seed ─────────────────────────────── */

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

const REGIONS = ['Toshkent', 'Farg‘ona', 'Andijon', 'Namangan', 'Samarqand', 'Buxoro', 'Qashqadaryo', 'Xorazm', 'Navoiy', 'Jizzax', 'Sirdaryo', 'Surxondaryo', 'Qoraqalpog‘iston']

/** Plausible weight range (grams) per category so demo data does not look random. */
const WEIGHTS: Record<string, [number, number]> = {
  telefonlar: [160, 460],
  kompyuterlar: [1200, 2400],
  elektronika: [120, 520],
  kiyimlar: [180, 900],
  'oyoq-kiyimlar': [300, 950],
  'uy-jihozlari': [400, 3200],
  'maishiy-texnika': [3200, 9500],
  sport: [400, 12000],
  avtomobil: [180, 800],
  gozallik: [90, 480],
  bolalar: [900, 8000],
  aksessuarlar: [70, 320],
  kitoblar: [280, 900],
  mebel: [6000, 42000],
  boshqa: [400, 3000],
}

let seedState = 7
function rnd() {
  seedState = (seedState * 1103515245 + 12345) % 2147483648
  return seedState / 2147483648
}
const pick = <T,>(arr: T[]) => arr[Math.floor(rnd() * arr.length)]
const daysAgo = (n: number) => new Date(Date.now() - n * 86400000).toISOString()

export function seed() {
  const cats = all('SELECT id FROM categories')
  if (cats.length === 0) {
    CATEGORY_SEED.forEach(([slug, name, name_ru, name_en, icon, color], i) => {
      run(
        'INSERT INTO categories (id, slug, name, name_ru, name_en, icon, color, sort, active, created_at) VALUES (?,?,?,?,?,?,?,?,1,?)',
        [uid(), slug, name, name_ru, name_en, icon, color, i, now()],
      )
    })
  }

  const isProduction = process.env.NODE_ENV === 'production'
  const adminEmail = process.env.ADMIN_EMAIL?.trim() || (isProduction ? '' : 'admin@marketuz.uz')
  const adminPass = process.env.ADMIN_PASSWORD || (isProduction ? '' : 'Marketuz2026!')
  if (!one('SELECT id FROM users WHERE role = ? LIMIT 1', ['admin'])) {
    if (isProduction && (!adminEmail || !adminPass || adminPass.length < 12)) {
      throw new Error('Production uchun ADMIN_EMAIL va kamida 12 belgili ADMIN_PASSWORD sozlang.')
    }
    const id = uid()
    run(
      'INSERT INTO users (id, role, name, email, password_hash, phone, region, district, telegram, verified, created_at) VALUES (?,?,?,?,?,?,?,?,?,1,?)',
      [id, 'admin', 'MARKETUZ Admin', adminEmail, Bun.password.hashSync(adminPass), '+998900000000', 'Farg‘ona', 'Yaypan', 'akramovx7', now()],
    )
    run('INSERT INTO admins (user_id, level, created_at) VALUES (?,?,?)', [id, 'owner', now()])
  }

  // Fixture catalogue and fake buyer/seller accounts are created only by an explicit opt-in.
  if (process.env.SEED_DEMO !== '1') return
  if (one('SELECT id FROM products LIMIT 1')) return

  const enabled = (k: string) => setting(k, '1') === '1'
  if (!enabled('seeded')) {
    setSetting('seeded', '1')
  }

  const hash = Bun.password.hashSync('Marketuz2026!')
  const sellersSeed = [
    ['Akmal Akramov', 'akmal@marketuz.uz', 'Farg‘ona', 'Yaypan', 'akramov_uz', 1, 1, 'Texnika do‘koni — 2019 yildan beri ishonchli savdo.'],
    ['Dilnoza Karimova', 'dilnoza@marketuz.uz', 'Toshkent', 'Chilonzor', 'dilnoza_shop', 1, 1, 'Ayollar va bolalar kiyimlari.'],
    ['Sardor Rahimov', 'sardor@marketuz.uz', 'Samarqand', 'Registon', 'sardor_elektro', 1, 0, 'Maishiy texnika va elektronika.'],
    ['Nodira Yusupova', 'nodira@marketuz.uz', 'Andijon', 'Asaka', 'nodira_home', 1, 1, 'Mebel va uy jihozlari.'],
    ['Bekzod Toshmatov', 'bekzod@marketuz.uz', 'Namangan', 'Chust', 'bekzod_sport', 1, 0, 'Sport tovarlari va aksessuarlar.'],
  ] as const

  const sellerIds: string[] = []
  for (const [name, email, region, district, tg, verified, , about] of sellersSeed) {
    const id = uid()
    sellerIds.push(id)
    run(
      'INSERT INTO users (id, role, name, email, password_hash, phone, region, district, telegram, about, verified, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
      [id, 'seller', name, email, hash, '+99890' + Math.floor(1000000 + rnd() * 8999999), region, district, tg, about, verified, daysAgo(120 + Math.floor(rnd() * 300))],
    )
    run('INSERT INTO sellers (user_id, shop_name, about, verified, verified_at, created_at) VALUES (?,?,?,?,?,?)', [
      id,
      name.split(' ')[0] + ' Store',
      about,
      verified,
      verified ? daysAgo(60) : null,
      daysAgo(120),
    ])
    run('UPDATE users SET avatar = ? WHERE id = ?', [`/seed/avatar-${(sellerIds.length % 4) + 1}.svg`, id])
  }

  const buyersSeed = [
    ['Jasur Umarov', 'jasur@marketuz.uz', 'Toshkent', 'Yunusobod'],
    ['Malika Azizova', 'malika@marketuz.uz', 'Farg‘ona', 'Qo‘qon'],
  ] as const
  const buyerIds: string[] = []
  for (const [name, email, region, district] of buyersSeed) {
    const id = uid()
    buyerIds.push(id)
    run(
      'INSERT INTO users (id, role, name, email, password_hash, phone, region, district, created_at) VALUES (?,?,?,?,?,?,?,?,?)',
      [id, 'buyer', name, email, hash, '+99893' + Math.floor(1000000 + rnd() * 8999999), region, district, daysAgo(40)],
    )
    run('UPDATE users SET avatar = ? WHERE id = ?', [`/seed/avatar-${(buyerIds.length % 4) + 1}.svg`, id])
  }

  type P = [string, string, number, number, string, string, string, string, string]
  const products: P[] = [
    ['iPhone 15 128GB', 'telefonlar', 8900000, 10200000, 'Apple', 'new', '/seed/phone.jpg', 'Toshkent', 'Ideal holatda, A17 Pro protsessor, 48MP kamera. Aksessuarlar to‘liq, kafolat 1 yil.'],
    ['Samsung Galaxy S24 Ultra', 'telefonlar', 11500000, 0, 'Samsung', 'new', '/seed/phone.jpg', 'Toshkent', 'S Pen bilan, 200MP kamera, 12/256 GB. Rasmiy kafolat.'],
    ['Redmi Note 13 Pro', 'telefonlar', 2350000, 2700000, 'Xiaomi', 'new', '/seed/phone.jpg', 'Farg‘ona', 'Yangi, muhrlangan. 8/256 GB, 67W tez quvvatlash.'],
    ['iPhone 12 64GB', 'telefonlar', 4200000, 0, 'Apple', 'used', '/seed/phone.jpg', 'Namangan', 'Ishlatilgan, batareya 88%. Ekran va korpus ideal, Face ID ishlaydi.'],
    ['MacBook Air M2 13"', 'kompyuterlar', 13400000, 14800000, 'Apple', 'new', '/seed/laptop.jpg', 'Toshkent', '8/256 GB, Liquid Retina ekran, 18 soat batareya. Muhrlangan quti.'],
    ['Lenovo IdeaPad 3', 'kompyuterlar', 5400000, 0, 'Lenovo', 'new', '/seed/laptop.jpg', 'Andijon', 'Ryzen 5, 16 GB RAM, 512 GB SSD. Ofis va o‘qish uchun ideal.'],
    ['Asus TUF Gaming F15', 'kompyuterlar', 9800000, 10900000, 'Asus', 'used', '/seed/laptop.jpg', 'Samarqand', 'RTX 3050, i5-11400H, 16 GB RAM. O‘yinlar uchun kuchli noutbuk.'],
    ['AirPods Pro 2', 'elektronika', 2100000, 2400000, 'Apple', 'new', '/seed/headphones.jpg', 'Toshkent', 'Faol shovqin so‘ndirish, USB-C keys. Original, kafolat bilan.'],
    ['Sony WH-1000XM5', 'elektronika', 3900000, 0, 'Sony', 'new', '/seed/headphones.jpg', 'Buxoro', 'Premium simsiz quloqchin, 30 soat batareya.'],
    ['Nike Air Force 1', 'oyoq-kiyimlar', 890000, 1150000, 'Nike', 'new', '/seed/sneakers.jpg', 'Toshkent', 'Original, 40-44 o‘lchamlar mavjud. Qutisi bilan.'],
    ['Adidas Ultraboost 22', 'oyoq-kiyimlar', 1150000, 0, 'Adidas', 'packaged', '/seed/sneakers.jpg', 'Farg‘ona', 'Yugurish uchun, yumshoq Boost yostig‘i. 41-43 o‘lcham.'],
    ['Erkaklar klassik kostyum', 'kiyimlar', 1450000, 1800000, 'Zara', 'new', '/seed/clothing.jpg', 'Toshkent', 'Yozgi yengil mato, 48-54 o‘lcham. To‘y va ish uchun.'],
    ['Ayollar yozgi ko‘ylak', 'kiyimlar', 420000, 0, 'LC Waikiki', 'new', '/seed/clothing.jpg', 'Andijon', 'Paxta mato, S-XL o‘lchamlar. 12 xil rang.'],
    ['Burchakli divan «Milano»', 'mebel', 6800000, 8200000, 'Milano', 'new', '/seed/sofa.jpg', 'Toshkent', '3+2 o‘rindiqli, yumshoq mato, yig‘iladigan. Yetkazib berish bor.'],
    ['Ofis stuli ergonomik', 'mebel', 980000, 0, 'Ergo', 'new', '/seed/sofa.jpg', 'Samarqand', 'Bel qo‘llab-quvvatlash, balandlikni sozlash.'],
    ['Changyutgich Samsung 1800W', 'maishiy-texnika', 1750000, 1990000, 'Samsung', 'new', '/seed/appliance.jpg', 'Farg‘ona', 'Kuchli so‘rish, HEPA filtr. Kafolat 2 yil.'],
    ['Kir yuvish mashinasi LG 7kg', 'maishiy-texnika', 4300000, 0, 'LG', 'new', '/seed/appliance.jpg', 'Toshkent', 'Inverter motor, bug‘ bilan yuvish. Yetkazib berish bilan.'],
    ['Konditsioner Artel 12 000 BTU', 'maishiy-texnika', 5100000, 5600000, 'Artel', 'new', '/seed/appliance.jpg', 'Qashqadaryo', 'Sovutish va isitish, energiya tejovchi. O‘rnatish xizmati bor.'],
    ['Yoga gilamchasi premium', 'sport', 260000, 0, 'FitPro', 'new', '/seed/sport.jpg', 'Namangan', '6 mm qalinlik, sirpanmaydigan qoplama.'],
    ['Gantel to‘plami 20 kg', 'sport', 680000, 790000, 'SportMax', 'new', '/seed/sport.jpg', 'Toshkent', 'Yig‘ma gantellar, metall disk. Uy mashqlari uchun.'],
    ['Atir «Sauvage» 100ml', 'gozallik', 1250000, 0, 'Dior', 'new', '/seed/beauty.jpg', 'Toshkent', 'Original, muhrlangan. Erkaklar uchun klassik hid.'],
    ['Bolalar velosipedi 16"', 'bolalar', 890000, 1050000, 'BabyGo', 'new', '/seed/kids.jpg', 'Buxoro', '3-6 yosh uchun, yordamchi g‘ildiraklar bilan.'],
    ['«O‘zbekiston tarixi» kitob', 'kitoblar', 95000, 0, 'Sharq', 'new', '/seed/books.svg', 'Toshkent', 'Qattiq muqova, 480 bet. Yangi holatda.'],
    ['Erkaklar qo‘l soati Casio', 'aksessuarlar', 540000, 650000, 'Casio', 'new', '/seed/watch.svg', 'Farg‘ona', 'Suv o‘tkazmaydigan, zanglamas po‘lat. Kafolat bilan.'],
    ['Avtomobil uchun videoregistrator', 'avtomobil', 760000, 0, '70mai', 'new', '/seed/car.svg', 'Toshkent', 'Full HD, tungi rejim, Wi-Fi. Xotira kartasi sovg‘a.'],
    ['Simsiz sichqoncha Logitech M330', 'elektronika', 210000, 0, 'Logitech', 'new', '/seed/headphones.jpg', 'Navoiy', 'Jim ishlaydi, 24 oy batareya.'],
    ['Stol lampasi «Aurora»', 'uy-jihozlari', 320000, 390000, 'Aurora', 'new', '/seed/sofa.jpg', 'Toshkent', 'Issiq yorug‘lik, teginish bilan sozlash, energiya tejovchi LED.'],
    ['Paxta choyshab va yostiq to‘plami', 'uy-jihozlari', 540000, 0, 'HomeStyle', 'new', '/seed/sofa.jpg', 'Andijon', '100% paxta, ikki kishilik, yumshoq va nafas oladigan mato.'],
    ['Oshxona idish to‘plami 12 qism', 'boshqa', 640000, 720000, 'HomeStyle', 'new', '/seed/appliance.jpg', 'Farg‘ona', 'Zanglamas po‘lat, 12 qism, indüksiya plitasiga mos.'],

  ]

  const salesNames = [...sellerIds]
  const conditions = new Set(['new', 'used', 'packaged'])

  products.forEach((p, idx) => {
    const [title, catSlug, price, oldPrice, brand, condition, image, region, desc] = p
    const cat = one<{ id: string }>('SELECT id FROM categories WHERE slug = ?', [catSlug])
    if (!cat) return
    const sellerId = idx % 5 === 3 ? salesNames[1] : salesNames[idx % salesNames.length]
    const id = uid()
    const created = daysAgo(Math.floor(rnd() * 26) + 1)
    const district = region === 'Toshkent' ? pick(['Chilonzor', 'Yunusobod', 'Mirzo Ulug‘bek']) : pick(['Markaz', 'Yaypan', 'Qo‘qon', 'Asaka'])
    run(
      `INSERT INTO products (id, seller_id, category_id, title, description, price, old_price, weight_g, brand, condition, region, district, status, views, rating, rating_count, created_at, updated_at, approved_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?, 'approved', ?, ?, ?, ?, ?, ?)`,
      [
        id, sellerId, cat.id, title, desc, price, oldPrice || null, (() => { const [lo, hi] = WEIGHTS[catSlug] ?? [300, 3000]; return lo + Math.floor(rnd() * (hi - lo)) })(), brand,
        conditions.has(condition) ? condition : 'new', region, district,
        60 + Math.floor(rnd() * 900), 0, 0, created, created, created,
      ],
    )
    run('INSERT INTO product_images (id, product_id, url, sort) VALUES (?,?,?,0)', [uid(), id, image])
    if (idx % 3 === 0) run('INSERT INTO product_images (id, product_id, url, sort) VALUES (?,?,?,1)', [uid(), id, image])
    run('INSERT INTO product_applications (id, product_id, seller_id, snapshot, status, telegram_status, created_at) VALUES (?,?,?,?,?,?,?)', [
      uid(), id, sellerId, JSON.stringify({ title, price }), 'approved', 'sent', created,
    ])
    for (let v = 0; v < 4 + Math.floor(rnd() * 14); v++) {
      run('INSERT INTO product_views (id, product_id, user_id, visitor, created_at) VALUES (?,?,?,?,?)', [
        uid(), id, rnd() > 0.6 ? pick(buyerIds) : null, 'seed-' + Math.floor(rnd() * 400), daysAgo(Math.floor(rnd() * 20)),
      ])
    }
    if (idx % 2 === 0) {
      run('INSERT INTO favorites (user_id, product_id, price_at_add, created_at) VALUES (?,?,?,?)', [buyerIds[0], id, price, created])
      run('UPDATE products SET favorites_count = 1 WHERE id = ?', [id])
    }
  })

  const approved = all<{ id: string; seller_id: string; created_at: string }>("SELECT id, seller_id, created_at FROM products WHERE status='approved'")
  for (const [i, prod] of approved.entries()) {
    if (i % 2) continue
    const rating = 4 + Math.floor(rnd() * 2)
    run('INSERT INTO reviews (id, product_id, seller_id, user_id, rating, text, status, verified_deal, created_at) VALUES (?,?,?,?,?,?,?,?,?)', [
      uid(), prod.id, prod.seller_id, buyerIds[i % buyerIds.length], rating,
      pick(['Mahsulot sifatli, sotuvchi tez javob berdi.', 'Rasmdagidek keldi. Rahmat!', 'Yetkazib berish tez bo‘ldi.', 'Narxi bozordagidan arzon. Tavsiya qilaman.']),
      'visible', 1, daysAgo(Math.floor(rnd() * 15)),
    ])
  }
  for (const id of [...sellerIds, ...buyerIds]) recalcSellerRating(id)
  for (const prod of approved) {
    const r = one<{ avg: number; c: number }>('SELECT AVG(rating) avg, COUNT(*) c FROM reviews WHERE product_id = ? AND status = ?', [prod.id, 'visible'])
    run('UPDATE products SET rating = ?, rating_count = ? WHERE id = ?', [Number(r?.avg ?? 0), Number(r?.c ?? 0), prod.id])
  }

  // orders
  const statuses = ['new', 'confirmed', 'preparing', 'shipping', 'delivered', 'cancelled']
  for (let i = 0; i < 9; i++) {
    const prod = approved[i % approved.length]
    const buyer = buyerIds[i % buyerIds.length]
    const oid = uid()
    const price = one<{ price: number; title: string; seller_id: string }>('SELECT price, title, seller_id FROM products WHERE id = ?', [prod.id])!
    const status = statuses[i % statuses.length]
    const created = daysAgo(Math.floor(rnd() * 20))
    run(
      'INSERT INTO orders (id, code, buyer_id, seller_id, total, delivery_fee, region, district, address, phone, comment, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
      [oid, 'MU-' + (100230 + i), buyer, price.seller_id, price.price + 25000, 25000, 'Toshkent', 'Chilonzor', 'Bunyodkor 12', '+998901234567', '', status, created, created],
    )
    run('INSERT INTO order_items (id, order_id, product_id, title, price, qty, image) VALUES (?,?,?,?,?,1,?)', [
      uid(), oid, prod.id, price.title, price.price, '/seed/phone.jpg',
    ])
    run('INSERT INTO order_events (id, order_id, status, note, created_at) VALUES (?,?,?,?,?)', [uid(), oid, status, 'Buyurtma holati', created])
  }

  // chats
  for (let i = 0; i < 5; i++) {
    const prod = approved[i]
    const sellerProfile = one<{ seller_id: string }>('SELECT seller_id FROM products WHERE id = ?', [prod.id])!
    const chatId = uid()
    const created = daysAgo(Math.floor(rnd() * 9))
    run('INSERT OR IGNORE INTO chats (id, product_id, buyer_id, seller_id, last_message_at, created_at) VALUES (?,?,?,?,?,?)', [
      chatId, prod.id, buyerIds[i % buyerIds.length], sellerProfile.seller_id, created, created,
    ])
    const msgs: [string, string][] = [
      [buyerIds[i % buyerIds.length], 'Assalomu alaykum! Mahsulot hali mavjudmi?'],
      [sellerProfile.seller_id, 'Va alaykum assalom! Ha, mavjud. Yetkazib berish bor.'],
      [buyerIds[i % buyerIds.length], 'Narxda kelishsak bo‘ladimi?'],
    ]
    msgs.forEach(([sender, body], mi) => {
      run('INSERT INTO messages (id, chat_id, sender_id, body, read_at, created_at) VALUES (?,?,?,?,?,?)', [
        uid(), chatId, sender, body, mi < msgs.length - 1 ? created : null,
        new Date(new Date(created).getTime() + mi * 600000).toISOString(),
      ])
    })
  }

  run('INSERT INTO banners (id, title, subtitle, cta, link, theme, active, sort, created_at) VALUES (?,?,?,?,?,?,1,0,?)', [
    uid(), 'Yangi mavsum — yangi imkoniyatlar', 'Tanlangan elektronika va aksessuarlarga 30% gacha chegirma.', 'Chegirmalarni ko‘rish', '/katalog?sort=newest', 'blue', now(),
  ])
  run('INSERT INTO banners (id, title, subtitle, cta, link, theme, active, sort, created_at) VALUES (?,?,?,?,?,?,1,1,?)', [
    uid(), 'Sotuvchi bo‘ling — bepul', 'E‘loningizni joylang, AI tavsif yozishda yordam beradi.', 'Mahsulot joylashtirish', '/sotish', 'cyan', now(),
  ])
  run('INSERT INTO discounts (id, code, percent, category_id, active, created_at) VALUES (?,?,?,?,1,?)', [
    uid(), 'MU10', 10, null, now(),
  ])

  // analytics events for the last 30 days
  for (let d = 29; d >= 0; d--) {
    const base = 120 + Math.floor(rnd() * 180) + (29 - d) * 6
    for (let i = 0; i < base; i++) {
      run('INSERT INTO events (id, type, path, region, created_at) VALUES (?,?,?,?,?)', [
        uid(), 'visit', pick(['/', '/katalog', '/sotish', '/mahsulot']), pick(REGIONS), daysAgo(d),
      ])
    }
    for (let i = 0; i < 8; i++) {
      run('INSERT INTO events (id, type, product_id, created_at) VALUES (?,?,?,?)', [
        uid(), 'product_view', pick(approved).id, daysAgo(d),
      ])
    }
  }

  for (const b of buyerIds) {
    run('INSERT INTO notifications (id, user_id, type, title, body, link, created_at) VALUES (?,?,?,?,?,?,?)', [
      uid(), b, 'welcome', 'MARKETUZ\'ga xush kelibsiz!', 'Sevimli mahsulotlaringizni saqlang va narx o‘zgarishini kuzatib boring.', '/sevimlilar', now(),
    ])
  }
}

export function recalcSellerRating(sellerId: string) {
  const r = one<{ avg: number; c: number }>("SELECT AVG(rating) avg, COUNT(*) c FROM reviews WHERE seller_id = ? AND status = 'visible'", [sellerId])
  const avg = Number(r?.avg ?? 0)
  run('UPDATE users SET verified = verified WHERE id = ?', [sellerId])
  return { rating: Math.round(avg * 10) / 10, count: Number(r?.c ?? 0) }
}

export function notify(userId: string, type: string, title: string, body = '', link = '') {
  run('INSERT INTO notifications (id, user_id, type, title, body, link, created_at) VALUES (?,?,?,?,?,?,?)', [
    uid(), userId, type, title, body, link, now(),
  ])
}

export function audit(adminId: string | null, adminName: string | null, action: string, entity: string, entityId: string | null, meta: unknown, ip: string) {
  run('INSERT INTO audit_logs (id, admin_id, admin_name, action, entity, entity_id, meta, ip, created_at) VALUES (?,?,?,?,?,?,?,?,?)', [
    uid(), adminId, adminName, action, entity, entityId, JSON.stringify(meta ?? {}), ip, now(),
  ])
}

export function trackEvent(type: string, opts: { path?: string; userId?: string; productId?: string; region?: string } = {}) {
  run('INSERT INTO events (id, type, path, user_id, product_id, region, created_at) VALUES (?,?,?,?,?,?,?)', [
    uid(), type, opts.path ?? null, opts.userId ?? null, opts.productId ?? null, opts.region ?? null, now(),
  ])
}

migrate()
seed()
