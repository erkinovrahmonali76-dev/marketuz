import { randomBytes } from 'node:crypto'

const supabaseUrl = (process.env.SUPABASE_URL || '').replace(/\/$/, '')
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || ''
const bucket = (process.env.SUPABASE_STORAGE_BUCKET || 'marketuz-images').replace(/[^a-z0-9-]/gi, '')
let bucketReady: Promise<void> | null = null

async function ensureBucket() {
  if (bucketReady) return bucketReady
  bucketReady = (async () => {
    if (!supabaseUrl || !serviceKey) throw new Error('Rasm yuklash uchun SUPABASE_URL va SUPABASE_SERVICE_ROLE_KEY sozlang')
    const response = await fetch(`${supabaseUrl}/storage/v1/bucket`, {
      method: 'POST',
      headers: { apikey: serviceKey, authorization: `Bearer ${serviceKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({ id: bucket, name: bucket, public: true, file_size_limit: 4_000_000, allowed_mime_types: ['image/jpeg', 'image/png', 'image/webp'] }),
    })
    if (!response.ok && response.status !== 409) {
      const detail = await response.text().catch(() => '')
      if (!/already exists|duplicate/i.test(detail)) throw new Error(`Supabase Storage bucket yaratilmadi (${response.status}): ${detail.slice(0, 180)}`)
    }
  })()
  try { await bucketReady } catch (error) { bucketReady = null; throw error }
}

export async function uploadImage(userId: string, filename: string, bytes: Uint8Array, mime: string): Promise<string> {
  await ensureBucket()
  const safeUser = userId.replace(/[^a-zA-Z0-9_-]/g, '')
  const ext = filename.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'img'
  const objectPath = `users/${safeUser}/${Date.now().toString(36)}-${randomBytes(8).toString('hex')}.${ext}`
  const response = await fetch(`${supabaseUrl}/storage/v1/object/${bucket}/${objectPath.split('/').map(encodeURIComponent).join('/')}`, {
    method: 'POST',
    headers: { apikey: serviceKey, authorization: `Bearer ${serviceKey}`, 'content-type': mime, 'x-upsert': 'false' },
    body: bytes,
  })
  if (!response.ok) {
    const detail = await response.text().catch(() => '')
    throw new Error(`Rasm saqlanmadi (${response.status}): ${detail.slice(0, 180)}`)
  }
  return `${supabaseUrl}/storage/v1/object/public/${bucket}/${objectPath.split('/').map(encodeURIComponent).join('/')}`
}

export function isAllowedImageUrl(value: string): boolean {
  if (/^\/seed\/[\w.-]+$/.test(value)) return true
  if (!supabaseUrl || !value.startsWith(`${supabaseUrl}/storage/v1/object/public/${bucket}/`)) return false
  try { const u = new URL(value); return u.origin === new URL(supabaseUrl).origin && u.pathname.startsWith(`/storage/v1/object/public/${bucket}/`) } catch { return false }
}
