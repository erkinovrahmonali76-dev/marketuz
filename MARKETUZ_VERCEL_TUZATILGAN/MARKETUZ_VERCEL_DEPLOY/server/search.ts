import { all, one, type Row } from './db'

export type ProductFilters = {
  q?: string
  category?: string
  min?: number
  max?: number
  region?: string
  district?: string
  condition?: string
  brand?: string
  minWeight?: number
  maxWeight?: number
  minRating?: number
  seller?: string
  verifiedOnly?: boolean
  sort?: string
  page?: number
  limit?: number
  ids?: string[]
}

export const SORTS: Record<string, string> = {
  newest: 'p.approved_at DESC, p.created_at DESC',
  cheap: 'p.price ASC',
  expensive: 'p.price DESC',
  popular: 'p.views DESC',
  rating: 'p.rating DESC, p.rating_count DESC',
  relevant: 'p.rating DESC, p.views DESC',
}

const SELECT = `
  SELECT p.id, p.title, p.price, p.old_price, p.condition, p.brand, p.region, p.district,
         p.views, p.rating, p.rating_count, p.favorites_count, p.weight_g, p.status,
         p.created_at, p.approved_at, p.seller_id,
         c.name AS category_name, c.slug AS category_slug, c.icon AS category_icon,
         u.name AS seller_name, u.verified AS seller_verified,
         (SELECT url FROM product_images i WHERE i.product_id = p.id ORDER BY sort LIMIT 1) AS image
    FROM products p
    JOIN categories c ON c.id = p.category_id
    JOIN users u ON u.id = p.seller_id`

const PUBLIC_STATUS = "p.status = 'approved'"

export function buildWhere(f: ProductFilters, params: any[]) {
  const where: string[] = []
  if (f.ids?.length) {
    where.push(`p.id IN (${f.ids.map(() => '?').join(',')})`)
    params.push(...f.ids)
  } else {
    where.push(PUBLIC_STATUS)
  }
  if (f.q) {
    const like = `%${f.q.toLowerCase()}%`
    where.push('(lower(p.title) LIKE ? OR lower(p.description) LIKE ? OR lower(COALESCE(p.brand, \'\')) LIKE ?)')
    params.push(like, like, like)
  }
  if (f.category) {
    where.push('(c.slug = ? OR c.id = ?)')
    params.push(f.category, f.category)
  }
  if (typeof f.min === 'number') { where.push('p.price >= ?'); params.push(f.min) }
  if (typeof f.max === 'number') { where.push('p.price <= ?'); params.push(f.max) }
  if (f.region) { where.push('p.region = ?'); params.push(f.region) }
  if (f.district) { where.push('p.district = ?'); params.push(f.district) }
  if (f.condition) { where.push('p.condition = ?'); params.push(f.condition) }
  if (f.brand) { where.push('lower(p.brand) = ?'); params.push(f.brand.toLowerCase()) }
  if (typeof f.minWeight === 'number') { where.push('p.weight_g >= ?'); params.push(f.minWeight) }
  if (typeof f.maxWeight === 'number') { where.push('p.weight_g <= ?'); params.push(f.maxWeight) }
  if (typeof f.minRating === 'number' && f.minRating > 0) { where.push('p.rating >= ?'); params.push(f.minRating) }
  if (f.seller) { where.push('p.seller_id = ?'); params.push(f.seller) }
  if (f.verifiedOnly) where.push('u.verified = 1')
  return where.join(' AND ')
}

export async function searchProducts(f: ProductFilters) {
  const params: any[] = []
  const where = buildWhere(f, params)
  const sort = SORTS[f.sort || 'relevant'] || SORTS.relevant
  const limit = Math.min(Math.max(f.limit ?? 24, 1), 60)
  const page = Math.max(f.page ?? 1, 1)
  const total = Number((await one<{ c: number }>(`SELECT COUNT(*) c FROM products p JOIN categories c ON c.id = p.category_id JOIN users u ON u.id = p.seller_id WHERE ${where}`, params))?.c ?? 0)
  const items = await all<Row>(`${SELECT} WHERE ${where} ORDER BY ${sort} LIMIT ? OFFSET ?`, [...params, limit, (page - 1) * limit])
  return {
    items: items.map((i) => ({ ...i, seller_verified: !!i.seller_verified })),
    total,
    page,
    limit,
    pages: Math.max(Math.ceil(total / limit), 1),
  }
}

export async function similarProducts(productId: string, limit = 8) {
  const base = await one<{ category_id: string; price: number; title: string; seller_id: string }>('SELECT category_id, price, title, seller_id FROM products WHERE id = ?', [productId])
  if (!base) return []
  const rows = await all<Row>(
    `${SELECT} WHERE p.category_id = ? AND p.id != ? AND ${PUBLIC_STATUS} ORDER BY ABS(p.price - ?) ASC, p.views DESC LIMIT ?`,
    [base.category_id, productId, base.price, limit],
  )
  return rows.map((r) => ({ ...r, seller_verified: !!r.seller_verified }))
}

function tokens(s: string) {
  return new Set(
    s.toLowerCase().replace(/[^a-z0-9‘’'\u0400-\u04FF ]/gi, ' ').split(/\s+/).filter((w) => w.length > 1 && w.length < 24),
  )
}

/** Side-by-side price comparison for the same or very similar product names. */
export async function priceComparison(productId: string) {
  const base = await one<{ category_id: string; title: string; brand: string | null; price: number }>('SELECT category_id, title, brand, price FROM products WHERE id = ?', [productId])
  if (!base) return { base: null, offers: [] }
  const baseTokens = tokens(base.title)
  const candidates = await all<Row>(
    `${SELECT} WHERE p.category_id = ? AND ${PUBLIC_STATUS} ORDER BY p.price ASC LIMIT 200`,
    [base.category_id],
  )
  const scored = candidates
    .map((row) => {
      const t = tokens(row.title)
      let overlap = 0
      for (const tok of t) if (baseTokens.has(tok)) overlap++
      const score = overlap / Math.max(Math.min(baseTokens.size, t.size), 1)
      const brandMatch = base.brand && row.brand && base.brand.toLowerCase() === String(row.brand).toLowerCase() ? 0.25 : 0
      return { row, score: score + brandMatch }
    })
    .filter((x) => x.score >= 0.5)
    .map((x) => x.row)
  return {
    base: { id: productId, price: base.price, title: base.title },
    offers: scored.map((r) => ({ ...r, seller_verified: !!r.seller_verified })),
  }
}

export async function catalogSnapshot(limit = 40) {
  return await all<{ id: string; title: string; price: number; category_name: string; region: string; condition: string; rating: number; views: number }>(
    `SELECT p.id, p.title, p.price, c.name AS category_name, p.region, p.condition, p.rating, p.views
       FROM products p JOIN categories c ON c.id = p.category_id
      WHERE p.status = 'approved' ORDER BY p.views DESC LIMIT ?`,
    [limit],
  )
}

export async function filtersMeta() {
  const regions = await all<{ region: string; c: number }>("SELECT region, COUNT(*) c FROM products WHERE status='approved' GROUP BY region ORDER BY c DESC")
  const brands = await all<{ brand: string; c: number }>("SELECT brand, COUNT(*) c FROM products WHERE status='approved' AND brand IS NOT NULL GROUP BY brand ORDER BY c DESC LIMIT 24")
  const range = await one<{ min: number; max: number }>("SELECT MIN(price) min, MAX(price) max FROM products WHERE status='approved'")
  return { regions, brands: brands.map((b) => b.brand), priceRange: { min: range?.min ?? 0, max: range?.max ?? 0 } }
}
