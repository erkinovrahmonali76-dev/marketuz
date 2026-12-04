import { HttpError } from './http'
import { all, setting } from './db'

const baseUrl = () => (process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '')
const model = () => process.env.AI_MODEL || 'gpt-4o-mini'
const key = () => process.env.AI_API_KEY || ''

export const aiConfigured = async () => Boolean(key()) && await setting('ai_enabled', '1') !== '0'
export const visionConfigured = async () => await aiConfigured() && Boolean(process.env.AI_VISION_MODEL)

export async function aiStatus() {
  return {
    configured: await aiConfigured(),
    vision: await visionConfigured(),
    model: await aiConfigured() ? model() : null,
    message: await aiConfigured()
      ? 'MARKETUZ AI faol'
      : 'AI xizmati hozircha sozlanmagan. Administrator AI_API_KEY ni .env faylida (yoki hosting secrets bo‘limida) kiritishi kerak.',
  }
}

async function requireAI() {
  if (await setting('ai_enabled', '1') === '0') throw new HttpError(503, 'AI xizmati administrator tomonidan o‘chirilgan.', 'ai_disabled')
  if (!key()) {
    throw new HttpError(
      503,
      'MARKETUZ AI hozircha sozlanmagan. AI_API_KEY kiritilmagan — administrator .env faylida AI_API_KEY, AI_BASE_URL va AI_MODEL ni sozlashi kerak.',
      'ai_not_configured',
    )
  }
}

type Msg = { role: 'system' | 'user' | 'assistant'; content: string | unknown[] }

async function completion(messages: Msg[], opts: { json?: boolean; maxTokens?: number; temperature?: number; model?: string } = {}): Promise<string> {
  await requireAI()
  const payload: Record<string, unknown> = {
    model: opts.model || model(),
    messages,
    temperature: opts.temperature ?? 0.4,
    max_tokens: opts.maxTokens ?? 900,
  }
  if (opts.json) payload.response_format = { type: 'json_object' }

  let res: Response
  try {
    res = await fetch(`${baseUrl()}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${key()}` },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(45_000),
    })
  } catch (err) {
    throw new HttpError(502, `AI provayderiga ulanib bo‘lmadi: ${(err as Error).message}`, 'ai_unreachable')
  }
  if (!res.ok) {
    const detail = await res.text().catch(() => '')
    if (res.status === 401 || res.status === 403) throw new HttpError(502, 'AI API kaliti noto‘g‘ri yoki ruxsat yo‘q. Administrator sozlamalarni tekshirsin.', 'ai_auth')
    if (res.status === 429) throw new HttpError(429, 'AI xizmatida limit tugadi. Birozdan so‘ng qayta urinib ko‘ring.', 'ai_rate')
    throw new HttpError(502, `AI xatosi (${res.status}): ${detail.slice(0, 200)}`, 'ai_error')
  }
  const data = (await res.json()) as any
  const content = data?.choices?.[0]?.message?.content
  if (typeof content !== 'string' || !content.trim()) throw new HttpError(502, 'AI bo‘sh javob qaytardi.', 'ai_empty')
  return content.trim()
}

function parseJson<T>(raw: string): T {
  const cleaned = raw.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim()
  try {
    return JSON.parse(cleaned) as T
  } catch {
    const start = cleaned.indexOf('{')
    const end = cleaned.lastIndexOf('}')
    if (start >= 0 && end > start) return JSON.parse(cleaned.slice(start, end + 1)) as T
    throw new HttpError(502, 'AI javobi tahlil qilinmadi. Qayta urinib ko‘ring.', 'ai_parse')
  }
}

const money = (n: number) => new Intl.NumberFormat('uz-UZ').format(n).replace(/,/g, ' ') + ' so‘m'

async function catalogBlock() {
  const rows = await all<{ id: string; title: string; price: number; category_name: string; region: string; condition: string }>(
    `SELECT p.id, p.title, p.price, c.name AS category_name, p.region, p.condition
       FROM products p JOIN categories c ON c.id = p.category_id
      WHERE p.status = 'approved' ORDER BY p.views DESC LIMIT 60`,
  )
  return rows.map((r) => `- id=${r.id} | ${r.title} | ${money(r.price)} | ${r.category_name} | ${r.region} | ${r.condition}`).join('\n')
}

/* ── A. shopping assistant ──────────────────────────────────────────── */

export async function shoppingAssistant(question: string, history: { role: 'user' | 'assistant'; content: string }[] = []) {
  const categories = (await all<{ name: string }>("SELECT name FROM categories WHERE active=1")).map((c) => c.name).join(', ')
  const system = `Siz MARKETUZ marketplace'ining AI xarid yordamchisisiz. O'zbek tilida, qisqa va foydali javob bering.
Quyidagi mahsulotlar bazasi mavjud (faqat shulardan tavsiya qiling, boshqa mahsulot o'ylab topmang):
${await catalogBlock()}

Kategoriyalar: ${categories}
Javobni faqat JSON ko'rinishida qaytaring:
{"answer": "foydalanuvchiga o'zbek tilida javob, tavsiyalar bilan", "product_ids": ["id1","id2"], "filters": {"category": "slug yoki null", "min": 0, "max": 0, "region": null, "condition": null}}
Agar mos mahsulot bo'lmasa product_ids bo'sh massiv bo'lsin va answer'da buni ayting. Narxlarni so'mda yozing.`

  const messages: Msg[] = [{ role: 'system', content: system }]
  for (const h of history.slice(-6)) messages.push({ role: h.role, content: h.content.slice(0, 800) })
  messages.push({ role: 'user', content: question })

  const result = parseJson<{ answer?: string; product_ids?: string[]; filters?: Record<string, unknown> }>(
    await completion(messages, { json: true, maxTokens: 700 }),
  )
  const ids = (result.product_ids || []).filter((id) => typeof id === 'string').slice(0, 6)
  const products = ids.length ? await all(`SELECT p.id, p.title, p.price, p.image_url FROM (SELECT p.*, (SELECT url FROM product_images i WHERE i.product_id=p.id ORDER BY sort LIMIT 1) image_url FROM products p WHERE p.status='approved') p WHERE p.id IN (${ids.map(() => '?').join(',')})`, ids) : []
  return { answer: result.answer || '', products, filters: result.filters || {} }
}

/* ── B. description writer ──────────────────────────────────────────── */

export async function generateDescription(input: { title: string; category: string; brand?: string; condition?: string; features?: string; price?: number; region?: string }) {
  const prompt = `Mahsulot: ${input.title}
Kategoriya: ${input.category}
Brend: ${input.brand || 'ko‘rsatilmagan'}
Holati: ${input.condition || 'yangi'}
Narxi: ${input.price ? money(input.price) : 'ko‘rsatilmagan'}
Hudud: ${input.region || 'ko‘rsatilmagan'}
Qo‘shimcha ma’lumot: ${input.features || 'yo‘q'}

O'zbek tilida professional marketplace tavsifi yozing:
1) 2-3 jumlali qisqa kirish.
2) "Afzalliklari:" sarlavhasi ostida 4-5 ta qisqa band (har biri yangi qatorda "• " bilan).
3) Oxirida bir jumlali chaqiriq.
Faqat berilgan ma'lumotga tayaning, mavjud bo'lmagan xususiyat (kafolat, yetkazib berish muddati, original) o'ylab topmang. Matn 700 belgidan oshmasin. Faqat tavsif matnini qaytaring.`
  const text = await completion([{ role: 'user', content: prompt }], { maxTokens: 600, temperature: 0.6 })
  return text.replace(/^"|"$/g, '')
}

/* ── C. natural-language smart search ───────────────────────────────── */

export async function smartSearch(query: string) {
  const cats = await all<{ slug: string; name: string }>('SELECT slug, name FROM categories WHERE active=1')
  const system = `Foydalanuvchi so'rovini marketplace filtrlariga aylantiring. Faqat JSON qaytaring:
{"q":"kalit so'zlar","category":"${cats.map((c) => c.slug).join('|')}|null","min":number|null,"max":number|null,"region":string|null,"condition":"new|used|packaged|null","sort":"relevant|cheap|expensive|newest|popular|rating"}
Kategoriyalar: ${cats.map((c) => `${c.slug}=${c.name}`).join(', ')}
Narxlar so'mda (masalan "2 million" = 2000000). "arzon" bo'lsa sort=cheap. Aniqlanmagan maydonlar null bo'lsin.`
  const result = parseJson<Record<string, unknown>>(await completion([{ role: 'system', content: system }, { role: 'user', content: query }], { json: true, maxTokens: 300, temperature: 0.1 }))
  const clean: Record<string, unknown> = {}
  if (typeof result.q === 'string') clean.q = result.q.slice(0, 80)
  if (typeof result.category === 'string' && cats.some((c) => c.slug === result.category)) clean.category = result.category
  if (Number.isFinite(Number(result.min))) clean.min = Math.max(0, Number(result.min))
  if (Number.isFinite(Number(result.max))) clean.max = Math.max(0, Number(result.max))
  if (typeof result.region === 'string' && result.region) clean.region = result.region
  if (['new', 'used', 'packaged'].includes(String(result.condition))) clean.condition = result.condition
  if (['relevant', 'cheap', 'expensive', 'newest', 'popular', 'rating'].includes(String(result.sort))) clean.sort = result.sort
  return clean
}

/* ── D. recommendations ─────────────────────────────────────────────── */

export async function recommendProducts(context: { viewed: string[]; favoriteTitles: string[]; historyTitles: string[] }) {
  const interests = [...context.favoriteTitles, ...context.historyTitles].slice(0, 12)
  if (!interests.length) return { reason: 'Hali yetarli ma’lumot yo‘q', product_ids: [] as string[] }
  const system = `Foydalanuvchi qiziqishlariga qarab quyidagi katalogdan mos mahsulotlarni tanlang.
Katalog:
${await catalogBlock()}
Faqat JSON: {"reason":"qisqa izoh o'zbek tilida","product_ids":["id"]} (3-6 ta id).`
  const result = parseJson<{ reason?: string; product_ids?: string[] }>(
    await completion([{ role: 'system', content: system }, { role: 'user', content: `Qiziqishlar: ${interests.join(', ')}` }], { json: true, maxTokens: 400, temperature: 0.3 }),
  )
  return { reason: result.reason || '', product_ids: (result.product_ids || []).slice(0, 6) }
}

/* ── G. translation ─────────────────────────────────────────────────── */

const LANG: Record<string, string> = { uz: "o'zbek", ru: 'rus', en: 'ingliz' }

export async function translateText(text: string, target: string) {
  const lang = LANG[target]
  if (!lang) throw new HttpError(400, 'Til uz, ru yoki en bo‘lishi kerak')
  return await completion(
    [
      { role: 'system', content: `Siz professional tarjimonsiz. Matnni ${lang} tiliga tabiiy va reklama uchun mos tarzda tarjima qiling. Faqat tarjimani qaytaring.` },
      { role: 'user', content: text.slice(0, 3000) },
    ],
    { maxTokens: 900, temperature: 0.2 },
  )
}

/* ── F. image search (vision) ───────────────────────────────────────── */

export async function visionKeywords(imageDataUrl: string) {
  if (!await visionConfigured()) {
    throw new HttpError(503, 'Rasm orqali qidiruv hozircha sozlanmagan. Administrator AI_VISION_MODEL ni sozlashi kerak.', 'vision_not_configured')
  }
  const raw = await completion(
    [
      {
        role: 'user',
        content: [
          { type: 'text', text: 'Bu rasmdagi mahsulotni aniqlang. Faqat JSON: {"keywords":"o\'zbek tilida 2-4 so\'z, masalan iPhone 15","category":"telefonlar","brand":"Apple"}. Kategoriya sluglaridan foydalaning.' },
          { type: 'image_url', image_url: { url: imageDataUrl } },
        ],
      },
    ],
    { json: true, maxTokens: 200, temperature: 0.2, model: process.env.AI_VISION_MODEL },
  )
  return parseJson<{ keywords: string; category?: string; brand?: string }>(raw)
}
