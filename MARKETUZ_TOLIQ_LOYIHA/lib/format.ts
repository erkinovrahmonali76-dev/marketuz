export const REGIONS = [
  'Toshkent shahri',
  'Toshkent viloyati',
  'Andijon',
  'Buxoro',
  'Farg‘ona',
  'Jizzax',
  'Xorazm',
  'Namangan',
  'Navoiy',
  'Qashqadaryo',
  'Qoraqalpog‘iston',
  'Samarqand',
  'Sirdaryo',
  'Surxondaryo',
] as const

export const ORDER_STATUS: Record<string, string> = {
  new: 'Yangi',
  confirmed: 'Tasdiqlandi',
  shipped: 'Yuborildi',
  delivered: 'Yetkazildi',
  cancelled: 'Bekor qilindi',
}

export const PAYMENT_STATUS: Record<string, string> = {
  unpaid: 'To‘lanmagan',
  pending_review: 'Tekshirilmoqda',
  paid: 'To‘langan',
  rejected: 'Rad etilgan',
}

export const PRODUCT_STATUS: Record<string, string> = {
  pending: 'Tekshiruvda',
  approved: 'Faol',
  rejected: 'Rad etilgan',
  hidden: 'Yashirilgan',
  sold: 'Sotilgan',
}

export const REPORT_REASONS: Record<string, string> = {
  fraud: 'Firibgarlik',
  fake: 'Soxta mahsulot',
  prohibited: 'Taqiqlangan mahsulot',
  spam: 'Spam',
  offensive: 'Haqoratli kontent',
  other: 'Boshqa',
}

export function formatPrice(value: number | null | undefined) {
  if (value == null) return ''
  return `${new Intl.NumberFormat('uz-UZ').format(value).replace(/,/g, ' ')} so‘m`
}

export function timeAgo(iso: string) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000
  if (diff < 60) return 'hozirgina'
  if (diff < 3600) return `${Math.floor(diff / 60)} daqiqa oldin`
  if (diff < 86400) return `${Math.floor(diff / 3600)} soat oldin`
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)} kun oldin`
  return new Date(iso).toLocaleDateString('uz-UZ')
}

/** Normalizes Uzbek phone input to +998XXXXXXXXX or returns null. */
export function normalizePhone(input: string) {
  const digits = input.replace(/\D/g, '')
  const local = digits.startsWith('998') ? digits.slice(3) : digits
  return local.length === 9 ? `+998${local}` : null
}

export function formatPhone(phone: string) {
  const m = phone.match(/^\+998(\d{2})(\d{3})(\d{2})(\d{2})$/)
  return m ? `+998 ${m[1]} ${m[2]} ${m[3]} ${m[4]}` : phone
}

export function productImage(images: string[] | null | undefined) {
  return images?.[0] ?? '/placeholder-product.png'
}
