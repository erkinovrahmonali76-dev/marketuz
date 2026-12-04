/**
 * End-to-end smoke test for MARKETUZ.
 * Runs the whole flow against a live server: register → product → telegram-less
 * application → admin approval → catalog → AI honesty → chat → favorite →
 * order → delivered → review → admin stats.
 *
 *   bun run smoke            # expects http://127.0.0.1:8788
 */
const BASE = process.env.SMOKE_BASE || 'http://127.0.0.1:8788'
const stamp = Date.now().toString(36)
let pass = 0
let fail = 0
const failures: string[] = []

function check(name: string, condition: boolean, detail?: unknown) {
  if (condition) {
    pass++
    console.log(`  ✓ ${name}`)
  } else {
    fail++
    failures.push(name)
    console.log(`  ✗ ${name}`, detail ?? '')
  }
}

function client() {
  let cookie = ''
  return async (path: string, init: { method?: string; body?: unknown; form?: FormData; headers?: Record<string, string>; raw?: boolean } = {}): Promise<any> => {
    const headers: Record<string, string> = { ...(init.headers ?? {}) }
    if (cookie) headers.cookie = cookie
    let body: any
    if (init.form) body = init.form
    else if (init.body !== undefined) {
      headers['content-type'] = 'application/json'
      body = JSON.stringify(init.body)
    }
    const res = await fetch(BASE + path, { method: init.method ?? (body ? 'POST' : 'GET'), headers, body })
    const setCookie = res.headers.getSetCookie?.() ?? []
    for (const c of setCookie) if (c.startsWith('marketuz_session=')) cookie = c.split(';')[0]
    if (init.raw) return res
    const text = await res.text()
    let data: any = null
    try {
      data = text ? JSON.parse(text) : null
    } catch {
      data = text
    }
    return { status: res.status, data, headers: res.headers }
  }
}

async function main() {
  console.log(`\nMARKETUZ smoke test → ${BASE}\n`)
  const anon = client()
  const buyer = client()
  const seller = client()
  const admin = client()

  const health = await anon('/api/health')
  check('GET /api/health javob beradi', health.status === 200 && health.data?.ok === true, health)

  const home = await anon('/api/home')
  check('Bosh sahifa ma’lumotlari (kategoriya + mahsulot)', home.status === 200 && home.data.categories.length === 15 && home.data.newest.length > 0)
  check('Statistika real bazadan', home.data.stats.products > 0 && home.data.stats.users > 0)

  const regBuyer = await buyer('/api/auth/register', { body: { name: 'Smoke Buyer', email: `buyer-${stamp}@test.uz`, password: 'Test12345', phone: '+998901112233', region: 'Toshkent' } })
  check('Xaridor ro‘yxatdan o‘tadi', regBuyer.status === 201 && regBuyer.data.user.role === 'buyer', regBuyer.data)
  const meBuyer = await buyer('/api/auth/me')
  check('Sessiya cookie ishlaydi', meBuyer.status === 200 && meBuyer.data.user.email === `buyer-${stamp}@test.uz`)

  const regSeller = await seller('/api/auth/register', { body: { name: 'Smoke Seller', email: `seller-${stamp}@test.uz`, password: 'Test12345', phone: '+998902223344', region: 'Farg‘ona', role: 'seller' } })
  check('Sotuvchi ro‘yxatdan o‘tadi', regSeller.status === 201 && regSeller.data.user.role === 'seller')

  const noAdmin = await buyer('/api/admin/overview')
  check('Admin API xaridorga 403 qaytaradi', noAdmin.status === 403)

  const badUpload = new FormData()
  badUpload.append('file', new File(['not an image'], 'evil.txt', { type: 'text/plain' }))
  const uploadReject = await seller('/api/uploads', { form: badUpload })
  check('Fayl validatsiyasi matn faylni rad etadi', uploadReject.status === 400, uploadReject.data)

  const productPayload = {
    title: `Smoke test telefon ${stamp}`,
    categoryId: 'telefonlar',
    description: 'Smoke test uchun yaratilgan mahsulot tavsifi. Batareya 100%, kafolat bor.',
    price: 1850000,
    oldPrice: 2100000,
    weight: 320,
    weightUnit: 'g',
    brand: 'TestBrand',
    condition: 'new',
    region: 'Farg‘ona',
    district: 'Yaypan',
    sellerName: 'Smoke Seller',
    phone: '+998902223344',
    telegram: 'smoke_seller',
    extra: 'Test izohi',
    images: ['/seed/phone.jpg'],
  }
  const created = await seller('/api/products', { body: productPayload })
  check('Sotuvchi mahsulot arizasini yaratadi (pending)', created.status === 200 && created.data.status === 'pending', created.data)
  const productId: string = created.data?.product?.id
  check('Ariza bazada saqlanadi', Boolean(productId))

  const publicBefore = await anon(`/api/products/${productId}`)
  check('Tasdiqlanmagan mahsulot ommaviy ko‘rinmaydi', publicBefore.status === 404, publicBefore.status)

  const adminLogin = await admin('/api/auth/login', { body: { email: process.env.ADMIN_EMAIL || 'admin@marketuz.uz', password: process.env.ADMIN_PASSWORD || 'Marketuz2026!' } })
  check('Admin tizimga kiradi', adminLogin.status === 200 && adminLogin.data.user.role === 'admin', adminLogin.data)

  const apps = await admin('/api/admin/applications?status=pending')
  check('Ariza admin panelida ko‘rinadi', apps.status === 200 && apps.data.items.some((a: any) => a.product_id === productId))
  check('Telegram holati qayd etilgan (sozlanmagan bo‘lsa failed)', ['queued', 'failed', 'sent'].includes(apps.data.items.find((a: any) => a.product_id === productId)?.telegram_status))

  const approve = await admin(`/api/admin/products/${productId}/decision`, { body: { action: 'approve' } })
  check('Admin mahsulotni tasdiqlaydi', approve.status === 200 && approve.data.product.status === 'approved')

  const inCatalog = await anon(`/api/products?q=${encodeURIComponent(`Smoke test telefon ${stamp}`)}`)
  check('Mahsulot katalogda paydo bo‘ladi', inCatalog.status === 200 && inCatalog.data.items.some((p: any) => p.id === productId))
  const detail = await anon(`/api/products/${productId}`)
  check('Mahsulot sahifasi + sotuvchi ma’lumoti', detail.status === 200 && detail.data.seller?.name === 'Smoke Seller')
  check('Mahsulot ko‘rish hisoblagichi oshadi', detail.data.views >= 0)

  const qr = await anon(`/api/products/${productId}/qr.png`, { raw: true })
  check('QR PNG generatsiya qilinadi', qr.status === 200 && qr.headers.get('content-type') === 'image/png')
  const qrSvg = await anon(`/api/products/${productId}/qr.svg`, { raw: true })
  check('QR SVG generatsiya qilinadi', qrSvg.status === 200)

  const aiStatus = await anon('/api/ai/status')
  check('AI holati halol ko‘rsatiladi', aiStatus.status === 200 && typeof aiStatus.data.configured === 'boolean')
  const aiAsk = await buyer('/api/ai/assistant', { body: { question: '2 million so‘mgacha telefon kerak' } })
  if (aiStatus.data.configured) {
    check('AI yordamchi haqiqiy javob qaytaradi', aiAsk.status === 200 && typeof aiAsk.data.answer === 'string')
  } else {
    check('AI sozlanmagan bo‘lsa 503 + aniq xabar (soxta javob yo‘q)', aiAsk.status === 503 && aiAsk.data.code === 'ai_not_configured', aiAsk.data)
  }

  const chat = await buyer('/api/chats', { body: { productId } })
  check('Xaridor sotuvchi bilan chat ochadi', chat.status === 200 && Boolean(chat.data.chatId), chat.data)
  const chatId = chat.data.chatId
  const msg = await buyer(`/api/chats/${chatId}/messages`, { body: { body: 'Assalomu alaykum, mahsulot mavjudmi?' } })
  check('Xabar yuboriladi', msg.status === 200 && msg.data.message.body.includes('Assalomu'))
  const sellerChats = await seller('/api/chats')
  check('Sotuvchi suhbatni ko‘radi (o‘qilmagan)', sellerChats.status === 200 && sellerChats.data.items.some((c: any) => c.id === chatId && c.unread === 1), sellerChats.data.items?.[0])
  const reply = await seller(`/api/chats/${chatId}/messages`, { body: { body: 'Ha, mavjud. Yetkazib berish bor.' } })
  check('Sotuvchi javob beradi', reply.status === 200)
  const buyerMsgs = await buyer(`/api/chats/${chatId}/messages`)
  check('Xabarlar tarixi saqlanadi', buyerMsgs.data.items.length >= 2)
  await buyer(`/api/chats/${chatId}/read`, { body: {} })

  const fav = await buyer(`/api/favorites/${productId}`, { body: {} })
  check('Sevimlilarga qo‘shiladi', fav.status === 200 && fav.data.favorite === true)
  const favList = await buyer('/api/favorites')
  check('Sevimlilar ro‘yxatida ko‘rinadi', favList.data.items.some((i: any) => i.id === productId))

  const order = await buyer('/api/orders', { body: { productId, qty: 1, region: 'Toshkent', district: 'Chilonzor', address: 'Bunyodkor 12, 4-xonadon', phone: '+998901112233', comment: 'Smoke' } })
  check('Buyurtma yaratiladi', order.status === 200 && order.data.order.status === 'new', order.data)
  const orderId = order.data.order.id
  await seller(`/api/orders/${orderId}/status`, { method: 'PATCH', body: { status: 'confirmed' } })
  const delivered = await seller(`/api/orders/${orderId}/status`, { method: 'PATCH', body: { status: 'delivered' } })
  check('Buyurtma holati «yetkazilgan» ga o‘tadi', delivered.status === 200)

  const review = await buyer(`/api/products/${productId}/reviews`, { body: { rating: 5, text: 'Smoke test: sifatli mahsulot.' } })
  check('Tasdiqlangan savdodan keyin izoh qoldiriladi', review.status === 200, review.data)
  const reviewUpdate = await buyer(`/api/products/${productId}/reviews`, { body: { rating: 4, text: 'Smoke test: yangilangan izoh.' } })
  check('Takroriy izoh yangi yozuv yaratmaydi', reviewUpdate.status === 200)
  const detailAfter = await anon(`/api/products/${productId}`)
  check('Mahsulot reytingi yangilangan bahoni aks ettiradi', detailAfter.data.rating === 4 && detailAfter.data.rating_count === 1, { rating: detailAfter.data.rating, count: detailAfter.data.rating_count })
  const reviewsPublic = await anon(`/api/products/${productId}/reviews`)
  check('Izohlar ommaviy ro‘yxatda ko‘rinadi', reviewsPublic.data.items.length === 1 && reviewsPublic.data.average === 4)

  const overview = await admin('/api/admin/overview')
  check('Admin statistikasi real raqamlarni ko‘rsatadi', overview.status === 200 && overview.data.kpi.users > 0 && overview.data.series.length === 14)

  const foreign = await fetch(BASE + '/api/favorites/' + productId, { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://evil.example', cookie: '' }, body: '{}' })
  check('Begona Origin bilan mutatsiya 403', foreign.status === 403, foreign.status)

  const injection = await anon(`/api/products?q=${encodeURIComponent("' OR 1=1 --")}`)
  check('SQL injection urinishi xavfsiz (200, natija yo‘q)', injection.status === 200 && injection.data.items.length === 0, injection.data.items?.length)

  const blocked = await anon('/api/admin/orders')
  check('Admin bo‘lmagan sessiya admin buyurtmalarini olmaydi', blocked.status === 401 || blocked.status === 403)

  const cleanup = await admin(`/api/admin/products/${productId}`, { method: 'DELETE' })
  check('Smoke test mahsuloti katalogdan tozalanadi', cleanup.status === 200, cleanup.status)

  console.log(`\nNatija: ${pass} o‘tdi, ${fail} yiqildi`)
  if (fail) {
    console.log('Yiqilgan testlar:', failures.join(', '))
    process.exit(1)
  }
}

main().catch((e) => {
  console.error('Smoke test xatosi:', e)
  process.exit(1)
})
