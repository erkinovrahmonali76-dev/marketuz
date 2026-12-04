export const UZS = (n: number | null | undefined) =>
  new Intl.NumberFormat('uz-UZ').format(Number(n ?? 0)).replace(/,/g, ' ') + ' so‘m'

export const UZSshort = (n: number) => {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 1) + ' mln'
  if (n >= 1_000) return Math.round(n / 1_000) + ' ming'
  return String(n)
}

export const weight = (g: number) => (g >= 1000 ? `${(g / 1000).toFixed(g % 1000 === 0 ? 0 : 2)} kg` : `${g} g`)

export const dateShort = (iso: string) =>
  new Intl.DateTimeFormat('uz-UZ', { day: 'numeric', month: 'short' }).format(new Date(iso))

export const dateTime = (iso: string) =>
  new Intl.DateTimeFormat('uz-UZ', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso))

export const timeAgo = (iso: string) => {
  const diff = Date.now() - new Date(iso).getTime()
  const m = Math.round(diff / 60000)
  if (m < 1) return 'hozir'
  if (m < 60) return `${m} daq oldin`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} soat oldin`
  const d = Math.round(h / 24)
  if (d < 30) return `${d} kun oldin`
  return dateShort(iso)
}

export const CONDITIONS: Record<string, string> = { new: 'Yangi', used: 'Ishlatilgan', packaged: 'Qadoqlangan' }
export const ORDER_STATUS: Record<string, string> = {
  new: 'Yangi',
  confirmed: 'Tasdiqlangan',
  preparing: 'Tayyorlanmoqda',
  shipping: 'Yo‘lda',
  delivered: 'Yetkazilgan',
  cancelled: 'Bekor qilingan',
}
export const PRODUCT_STATUS: Record<string, string> = {
  pending: 'Kutilmoqda',
  approved: 'Tasdiqlangan',
  rejected: 'Rad etilgan',
  hidden: 'Yashirilgan',
  sold: 'Sotilgan',
}
export const REGIONS = [
  'Toshkent', 'Toshkent viloyati', 'Farg‘ona', 'Andijon', 'Namangan', 'Samarqand', 'Buxoro',
  'Qashqadaryo', 'Surxondaryo', 'Xorazm', 'Navoiy', 'Jizzax', 'Sirdaryo', 'Qoraqalpog‘iston',
]

export const discountPercent = (p: { price: number; old_price: number | null }) =>
  p.old_price && p.old_price > p.price ? Math.round((1 - p.price / p.old_price) * 100) : 0

export const initials = (name: string) =>
  name.split(' ').filter(Boolean).slice(0, 2).map((n) => n[0]?.toUpperCase()).join('')
