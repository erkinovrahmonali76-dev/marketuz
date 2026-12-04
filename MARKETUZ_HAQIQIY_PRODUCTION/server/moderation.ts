import { all, audit, notify, now, one, run, uid, trackEvent } from './db'

export function productRow(id: string) {
  return one(
    `SELECT p.*, c.name AS category_name, c.slug AS category_slug,
            u.name AS seller_name, u.phone AS seller_phone, u.telegram AS seller_telegram,
            u.avatar AS seller_avatar, u.verified AS seller_verified, u.created_at AS seller_since
       FROM products p
       JOIN categories c ON c.id = p.category_id
       JOIN users u ON u.id = p.seller_id
      WHERE p.id = ?`,
    [id],
  )
}

export function productImages(id: string): string[] {
  return all<{ url: string }>('SELECT url FROM product_images WHERE product_id = ? ORDER BY sort', [id]).map((r) => r.url)
}

export function productPayload(id: string): any {
  const p = productRow(id)
  if (!p) return null
  const images = productImages(id)
  return {
    ...p,
    images,
    image: images[0] ?? null,
    seller_verified: !!p.seller_verified,
    favorite: false,
  }
}

/** Heuristic risk scoring: duplicates, suspicious price, spammy text, short description. */
export function riskScore(input: { title: string; description: string; price: number; phone?: string; sellerId: string; categoryId: string }): { score: number; reasons: string[] } {
  const reasons: string[] = []
  let score = 0
  const price = Number(input.price)
  const peers = one<{ avg: number; c: number }>(
    "SELECT AVG(price) avg, COUNT(*) c FROM products WHERE category_id = ? AND status = 'approved'",
    [input.categoryId],
  )
  if (peers?.c && peers.c > 2 && peers.avg) {
    const ratio = price / Number(peers.avg)
    if (ratio < 0.25) { score += 30; reasons.push('Narx kategoriya o‘rtachasidan ancha past') }
    if (ratio > 8) { score += 15; reasons.push('Narx kategoriya o‘rtachasidan ancha yuqori') }
  }
  const dup = one<{ c: number }>(
    'SELECT COUNT(*) c FROM products WHERE seller_id = ? AND lower(title) = lower(?)',
    [input.sellerId, input.title],
  )
  if (Number(dup?.c ?? 0) > 0) { score += 35; reasons.push('Bir xil nomli e‘lon allaqachon mavjud') }
  if (input.description.trim().length < 30) { score += 15; reasons.push('Tavsif juda qisqa') }
  if (/\b(kredit|krеdit|100% kafolat|tekin|zo.?r|lotereya)\b/i.test(input.description)) { score += 10; reasons.push('Reklama/spam so‘zlari topildi') }
  if (/(.)\1{6,}/.test(input.title)) { score += 15; reasons.push('Takrorlanuvchi belgilar (spam)') }
  if (input.phone && !/^\+?\d{9,15}$/.test(input.phone.replace(/[\s-]/g, ''))) { score += 20; reasons.push('Telefon formati shubhali') }
  return { score: Math.min(score, 100), reasons }
}

export function approveProduct(productId: string, adminId: string, adminName: string, ip = 'system', note = '') {
  const p = one<{ seller_id: string; title: string; status: string }>('SELECT seller_id, title, status FROM products WHERE id = ?', [productId])
  if (!p) return null
  run("UPDATE products SET status = 'approved', reject_reason = NULL, moderation_note = ?, approved_at = ?, updated_at = ? WHERE id = ?", [note, now(), now(), productId])
  run("UPDATE product_applications SET status = 'approved', decided_by = ?, decided_at = ? WHERE product_id = ?", [adminId, now(), productId])
  notify(p.seller_id, 'product_approved', 'Mahsulotingiz tasdiqlandi ✅', `«${p.title}» endi katalogda ko‘rinadi.`, `/mahsulot/${productId}`)
  trackEvent('product_approved', { productId })
  audit(adminId, adminName, 'product.approve', 'product', productId, { title: p.title }, ip)
  return productRow(productId)
}

export function rejectProduct(productId: string, reason: string, adminId: string, adminName: string, ip = 'system') {
  const p = one<{ seller_id: string; title: string }>('SELECT seller_id, title FROM products WHERE id = ?', [productId])
  if (!p) return null
  run("UPDATE products SET status = 'rejected', reject_reason = ?, updated_at = ? WHERE id = ?", [reason, now(), productId])
  run("UPDATE product_applications SET status = 'rejected', decided_by = ?, decided_at = ?, reason = ? WHERE product_id = ?", [adminId, now(), reason, productId])
  notify(p.seller_id, 'product_rejected', 'Ariza rad etildi', `«${p.title}» — sabab: ${reason}`, '/kabinet/sotuvchi')
  audit(adminId, adminName, 'product.reject', 'product', productId, { title: p.title, reason }, ip)
  return productRow(productId)
}

export function hideProduct(productId: string, adminId: string, adminName: string, ip = 'system') {
  run("UPDATE products SET status = 'hidden', updated_at = ? WHERE id = ?", [now(), productId])
  audit(adminId, adminName, 'product.hide', 'product', productId, {}, ip)
}

export function logTelegram(productId: string, status: string, error?: string) {
  run('UPDATE product_applications SET telegram_status = ? WHERE product_id = ?', [status, productId])
  if (error) run('UPDATE product_applications SET reason = COALESCE(reason, ?) WHERE product_id = ? AND status = ?', [error.slice(0, 300), productId, 'pending'])
}

export const STATUS_LABELS: Record<string, string> = {
  pending: 'Kutilmoqda',
  approved: 'Tasdiqlangan',
  rejected: 'Rad etilgan',
  hidden: 'Yashirilgan',
  sold: 'Sotilgan',
}

export const ORDER_STATUS_LABELS: Record<string, string> = {
  new: 'Yangi',
  confirmed: 'Tasdiqlangan',
  preparing: 'Tayyorlanmoqda',
  shipping: 'Yo‘lda',
  delivered: 'Yetkazilgan',
  cancelled: 'Bekor qilingan',
}

export const CONDITION_LABELS: Record<string, string> = {
  new: 'Yangi',
  used: 'Ishlatilgan',
  packaged: 'Qadoqlangan',
}

export function newNotificationId() {
  return uid()
}
