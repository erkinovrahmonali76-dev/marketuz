import { all, one } from '../db'
import { body, HttpError, rateLimit, text } from '../http'
import { get, post } from '../router'
import { requireUser } from '../auth'
import * as ai from '../ai'
import { searchProducts } from '../search'
import { productPayload } from '../moderation'

get('/api/ai/status', async () => await ai.aiStatus() as any)

const guard = (user: { id: string }, bucket: string, limit = 20) => rateLimit(`ai:${bucket}:${user.id}`, limit, 3600_000)

post('/api/ai/assistant', async (ctx) => {
  const user = await requireUser(ctx.req)
  guard(user, 'assistant', 40)
  const payload = await body<{ question: string; history?: { role: 'user' | 'assistant'; content: string }[] }>(ctx.req)
  const question = text(payload.question, 'Savol', { min: 3, max: 600 })
  const result = await ai.shoppingAssistant(question, Array.isArray(payload.history) ? payload.history.slice(-6) : [])
  const ids = result.products.map((p: any) => p.id)
  const products = ids.length ? (await searchProducts({ ids, limit: 8 })).items : []
  return { answer: result.answer, products, filters: result.filters }
})

post('/api/ai/describe', async (ctx) => {
  const user = await requireUser(ctx.req)
  guard(user, 'describe', 30)
  const payload = await body<Record<string, string>>(ctx.req)
  const description = await ai.generateDescription({
    title: text(payload.title, 'Mahsulot nomi', { min: 3, max: 120 }),
    category: text(payload.category, 'Kategoriya', { min: 2, max: 60 }),
    brand: payload.brand,
    condition: payload.condition,
    features: payload.features?.slice(0, 1200),
    price: Number(payload.price) || 0,
    region: payload.region,
  })
  return { description }
})

post('/api/ai/search', async (ctx) => {
  const user = await requireUser(ctx.req)
  guard(user, 'search', 60)
  const payload = await body<{ query: string }>(ctx.req)
  const query = text(payload.query, 'So‘rov', { min: 3, max: 300 })
  const filters = await ai.smartSearch(query)
  const results = await searchProducts({ ...(filters as any), limit: 12 } as any)
  return { filters, ...results, interpreted: filters }
})

post('/api/ai/recommend', async (ctx) => {
  const user = await requireUser(ctx.req)
  guard(user, 'recommend', 20)
  const favorites = await all<{ title: string }>('SELECT p.title FROM favorites f JOIN products p ON p.id = f.product_id WHERE f.user_id = ? LIMIT 8', [user.id])
  const viewed = await all<{ title: string }>(
    `SELECT DISTINCT p.title, MAX(v.created_at) last FROM product_views v JOIN products p ON p.id = v.product_id
      WHERE v.user_id = ? GROUP BY p.id ORDER BY last DESC LIMIT 8`,
    [user.id],
  )
  const result = await ai.recommendProducts({
    viewed: [],
    favoriteTitles: favorites.map((f) => f.title),
    historyTitles: viewed.map((v) => v.title),
  })
  const products = result.product_ids.length ? (await searchProducts({ ids: result.product_ids, limit: 8 })).items : []
  return { reason: result.reason, products }
})

post('/api/ai/translate', async (ctx) => {
  const user = await requireUser(ctx.req)
  guard(user, 'translate', 60)
  const payload = await body<{ text: string; target: string }>(ctx.req)
  const source = text(payload.text, 'Matn', { min: 2, max: 3000 })
  const target = String(payload.target ?? 'ru')
  const translation = await ai.translateText(source, target)
  return { translation, target }
})

post('/api/ai/vision-search', async (ctx) => {
  const user = await requireUser(ctx.req)
  guard(user, 'vision', 15)
  const payload = await body<{ image: string }>(ctx.req)
  const image = String(payload.image ?? '')
  if (!/^data:image\/(png|jpeg|webp);base64,/.test(image)) throw new HttpError(400, 'Rasm noto‘g‘ri formatda')
  if (image.length > 4_500_000) throw new HttpError(413, 'Rasm hajmi juda katta (4 MB gacha)')
  const result = await ai.visionKeywords(image)
  const found = await searchProducts({ q: result.keywords, limit: 12 })
  const products = found.items.length ? found.items : (await searchProducts({ category: result.category, limit: 12 })).items
  return { keywords: result.keywords, products, note: found.items.length ? null : 'Aniq mos keladigan mahsulot topilmadi — o‘xshash kategoriya ko‘rsatildi.' }
})

get('/api/ai/context', async (ctx) => {
  const user = await requireUser(ctx.req)
  const productId = ctx.url.searchParams.get('product')
  const product = productId ? await one<{ title: string; description: string }>('SELECT title, description FROM products WHERE id = ?', [productId]) : null
  return { product: product ?? null, user: { name: user.name } }
})
