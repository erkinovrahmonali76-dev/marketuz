import { all, one, now, run, setting, setSetting, uid } from './db'
import { approveProduct, rejectProduct } from './moderation'

/* ── configuration (env first, then values saved from the admin panel) ── */

const tokenValue = async () => (process.env.TELEGRAM_BOT_TOKEN || await setting('telegram_bot_token', '')).trim()
const chatValue = async () => (process.env.ADMIN_CHAT_ID || await setting('telegram_admin_chat_id', '')).trim()
const secretValue = async () => (process.env.TELEGRAM_WEBHOOK_SECRET || await setting('telegram_webhook_secret', '')).trim()

export const TELEGRAM_TOKEN_RE = /^\d{6,12}:[A-Za-z0-9_-]{30,}$/

export const telegramToken = tokenValue
export const adminChatId = chatValue
export const telegramWebhookSecret = secretValue
export const telegramConfigured = async () => Boolean(await tokenValue() && await chatValue())
export const telegramMode = async () => await setting('telegram_mode', 'poll')
export const publicOrigin = () => (process.env.PUBLIC_ORIGIN || 'http://127.0.0.1:5273').replace(/\/$/, '')
export const webhookUrl = () => `${publicOrigin()}/api/telegram/webhook`

export function maskToken(token: string) {
  if (!token) return ''
  const [id, rest = ''] = token.split(':')
  return `${id}:${'•'.repeat(6)}${rest.slice(-4)}`
}

export async function saveTelegramConfig(input: { token?: string; chatId?: string }) {
  if (input.token !== undefined) await setSetting('telegram_bot_token', input.token.trim())
  if (input.chatId !== undefined) await setSetting('telegram_admin_chat_id', input.chatId.trim())
  clearTelegramCache()
}

export async function clearTelegramConfig() {
  for (const key of ['telegram_bot_token', 'telegram_admin_chat_id', 'telegram_bind_code', 'telegram_bind_expires', 'telegram_update_offset']) {
    await setSetting(key, '')
  }
  await setSetting('telegram_mode', 'off')
  clearTelegramCache()
}

async function ensureWebhookSecret() {
  if (await secretValue()) return await secretValue()
  const generated = uid().replace(/-/g, '') + Math.random().toString(36).slice(2, 10)
  await setSetting('telegram_webhook_secret', generated)
  clearTelegramCache()
  return generated
}

const API = async () => `https://api.telegram.org/bot${await tokenValue()}`

const esc = (s: unknown) =>
  String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

export function formatApplicationMessage(p: {
  id: string
  title: string
  price: number
  weight_g: number
  category_name: string
  region: string
  district: string
  condition: string
  brand?: string
  seller_name: string
  seller_phone?: string
  seller_telegram?: string
  description: string
  risk_score?: number
}) {
  const price = new Intl.NumberFormat('uz-UZ').format(p.price).replace(/,/g, ' ')
  const weight = p.weight_g >= 1000 ? `${(p.weight_g / 1000).toFixed(2)} kg` : `${p.weight_g} gramm`
  return [
    '🛍 <b>MARKETUZ — YANGI MAHSULOT</b>',
    '',
    `🆔 ID: <code>#${esc(p.id.slice(0, 8))}</code>`,
    `📦 Nomi: <b>${esc(p.title)}</b>`,
    `💰 Narxi: <b>${price} so‘m</b>`,
    `⚖️ Og‘irligi: ${weight}`,
    `📂 Kategoriya: ${esc(p.category_name)}`,
    `🏷 Holati: ${esc(p.condition)}${p.brand ? ` · ${esc(p.brand)}` : ''}`,
    `📍 Hudud: ${esc(p.region)}, ${esc(p.district)}`,
    '',
    `👤 Sotuvchi: ${esc(p.seller_name)}`,
    `📞 Telefon: ${esc(p.seller_phone || '—')}`,
    `💬 Telegram: ${p.seller_telegram ? '@' + esc(p.seller_telegram.replace(/^@/, '')) : '—'}`,
    '',
    `📝 Tavsif: ${esc(p.description.slice(0, 700))}`,
    p.risk_score && p.risk_score >= 30 ? `\n⚠️ <b>Xavf bahosi: ${p.risk_score}/100</b> — qo‘lda tekshiring.` : '',
  ].join('\n')
}

function keyboard(productId: string) {
  return {
    inline_keyboard: [
      [
        { text: '✅ Tasdiqlash', callback_data: `app:${productId}:approve` },
        { text: '❌ Rad etish', callback_data: `app:${productId}:reject` },
      ],
      [
        { text: '✏️ Tahrirlash', callback_data: `app:${productId}:edit` },
        { text: '📞 Sotuvchi bilan bog‘lanish', callback_data: `app:${productId}:contact` },
      ],
    ],
  }
}

async function callTelegram(method: string, payload: unknown, timeoutMs = 12_000) {
  if (!await tokenValue()) throw new Error('TELEGRAM_BOT_TOKEN sozlanmagan')
  const res = await fetch(`${await API()}/${method}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(timeoutMs),
  })
  const data = (await res.json().catch(() => ({}))) as any
  if (!res.ok || data.ok === false) throw new Error(data.description || `Telegram ${method} xatosi (${res.status})`)
  return data.result
}

/* ── bot identity, webhook and polling ──────────────────────────────── */

let meCache: { at: number; value: any } | null = null

export async function telegramMe(force = false) {
  if (!await tokenValue()) return null
  if (!force && meCache && Date.now() - meCache.at < 60_000) return meCache.value
  const me = await callTelegram('getMe', {})
  meCache = { at: Date.now(), value: me }
  if (me?.username) await setSetting('telegram_bot_username', me.username)
  return me
}

export async function setTelegramWebhook() {
  const url = webhookUrl()
  if (!/^https:\/\//.test(url)) throw new Error('Telegram webhook uchun ommaviy HTTPS manzil kerak (PUBLIC_ORIGIN). Lokal ish uchun long polling ishlatiladi.')
  const secret = await ensureWebhookSecret()
  await callTelegram('setWebhook', {
    url,
    secret_token: secret,
    allowed_updates: ['message', 'callback_query'],
    drop_pending_updates: false,
  })
  await setSetting('telegram_mode', 'webhook')
  await setSetting('telegram_update_offset', '')
  clearTelegramCache()
  return { url, secret_set: true }
}

export async function deleteTelegramWebhook() {
  if (!await tokenValue()) return
  await callTelegram('deleteWebhook', { drop_pending_updates: false }).catch(() => {})
}

let polling = false

export async function pollTelegramOnce() {
  if (!await tokenValue() || polling) return { processed: 0 }
  polling = true
  try {
    const offset = Number(await setting('telegram_update_offset', '0')) || 0
    const updates = (await callTelegram('getUpdates', {
      offset: offset || undefined,
      timeout: 0,
      allowed_updates: ['message', 'callback_query'],
    })) as any[]
    let processed = 0
    for (const update of updates ?? []) {
      try {
        await handleTelegramUpdate(update)
      } catch (err) {
        console.error('[telegram] update:', (err as Error).message)
      }
      processed++
      await setSetting('telegram_update_offset', String(Number(update.update_id) + 1))
    }
    return { processed }
  } finally {
    polling = false
  }
}

let pollTimer: ReturnType<typeof setInterval> | null = null

export function startTelegramPolling() {
  if (pollTimer) return
  pollTimer = setInterval(async () => {
    if (await telegramMode() !== 'poll' || !await tokenValue()) return
    pollTelegramOnce().catch((e) => console.error('[telegram] poll:', e.message))
  }, 4_000)
  pollTimer.unref?.()
}

/* ── panel snapshot ─────────────────────────────────────────────────── */

let snapshotCache: { at: number; value: any } | null = null

export function clearTelegramCache() {
  snapshotCache = null
  meCache = null
}

export async function telegramSnapshot(force = false) {
  if (!force && snapshotCache && Date.now() - snapshotCache.at < 15_000) return snapshotCache.value
  const token = await tokenValue()
  let me: any = null
  let webhook: any = null
  let error = ''
  if (token) {
    try {
      me = await telegramMe(force)
    } catch (e) {
      error = (e as Error).message
    }
    if (me) {
      try {
        webhook = await callTelegram('getWebhookInfo', {})
      } catch {
        /* getWebhookInfo is informational only */
      }
    }
  }
  const bindCode = await setting('telegram_bind_code', '')
  const bindExpires = await setting('telegram_bind_expires', '')
  const bindActive = Boolean(bindCode && (!bindExpires || new Date(bindExpires).getTime() > Date.now()))
  const value = {
    configured: Boolean(token && await chatValue()),
    token_set: Boolean(token),
    token_source: process.env.TELEGRAM_BOT_TOKEN ? 'env' : token ? 'panel' : 'none',
    token_masked: maskToken(token),
    admin_chat_set: Boolean(await chatValue()),
    admin_chat_id: await chatValue(),
    admin_username: process.env.TELEGRAM_ADMIN_USERNAME || 'akramovx7',
    bot_username: me?.username ?? (await setting('telegram_bot_username', '') || null),
    bot_name: me?.first_name ?? null,
    webhook_secret_set: Boolean(await secretValue()),
    webhook_url: webhookUrl(),
    webhook_https: /^https:\/\//.test(webhookUrl()),
    webhook: webhook
      ? {
          url: webhook.url || '',
          pending: Number(webhook.pending_update_count ?? 0),
          last_error: webhook.last_error_message ?? null,
        }
      : null,
    mode: await telegramMode(),
    enabled: await setting('telegram_enabled', '1') === '1',
    bind_code: bindActive ? bindCode : '',
    bind_expires: bindActive ? bindExpires : '',
    last_error: error,
    queue: await one("SELECT COUNT(*) c, SUM(CASE WHEN status='failed' THEN 1 ELSE 0 END) failed FROM telegram_outbox"),
    recent: await all('SELECT id, status, attempts, last_error, created_at FROM telegram_outbox ORDER BY created_at DESC LIMIT 10'),
  }
  snapshotCache = { at: Date.now(), value }
  return value
}

export async function createBindCode() {
  const code = String(Math.floor(100000 + Math.random() * 900000))
  await setSetting('telegram_bind_code', code)
  await setSetting('telegram_bind_expires', new Date(Date.now() + 15 * 60_000).toISOString())
  clearTelegramCache()
  return { code, expires_at: await setting('telegram_bind_expires') }
}

/* ── application delivery ───────────────────────────────────────────── */

export async function sendProductToTelegram(productId: string): Promise<{ ok: boolean; error?: string }> {
  const p = await one<any>(
    `SELECT p.*, c.name AS category_name, u.name AS seller_name, u.phone AS seller_phone, u.telegram AS seller_telegram
       FROM products p JOIN categories c ON c.id = p.category_id JOIN users u ON u.id = p.seller_id WHERE p.id = ?`,
    [productId],
  )
  if (!p) return { ok: false, error: 'Mahsulot topilmadi' }
  if (!await telegramConfigured()) return { ok: false, error: 'Telegram bot sozlanmagan (token yoki admin chat ID yo‘q)' }

  const images = await all<{ url: string }>('SELECT url FROM product_images WHERE product_id = ? ORDER BY sort LIMIT 5', [productId])
  const origin = publicOrigin()
  try {
    if (images.length && !origin.includes('127.0.0.1') && !origin.includes('localhost')) {
      await callTelegram('sendPhoto', {
        chat_id: await chatValue(),
        photo: origin + images[0].url,
        caption: formatApplicationMessage(p),
        parse_mode: 'HTML',
        reply_markup: keyboard(productId),
      })
    } else {
      await callTelegram('sendMessage', {
        chat_id: await chatValue(),
        text: formatApplicationMessage(p),
        parse_mode: 'HTML',
        reply_markup: keyboard(productId),
        disable_web_page_preview: true,
      })
    }
    await run("UPDATE product_applications SET telegram_status = 'sent' WHERE product_id = ?", [productId])
    return { ok: true }
  } catch (err) {
    const message = (err as Error).message
    await run("UPDATE product_applications SET telegram_status = 'failed' WHERE product_id = ?", [productId])
    return { ok: false, error: message }
  }
}

/* ── retry queue ────────────────────────────────────────────────────── */

export async function enqueueTelegram(productId: string) {
  const app = await one<{ id: string }>('SELECT id FROM product_applications WHERE product_id = ? ORDER BY created_at DESC LIMIT 1', [productId])
  if (!app) return
  const existing = await one<{ id: string }>(
    "SELECT id FROM telegram_outbox WHERE application_id = ? AND status = 'queued' LIMIT 1",
    [app.id],
  )
  if (existing) return
  await run(
    'INSERT INTO telegram_outbox (id, application_id, payload, status, attempts, next_attempt_at, created_at) VALUES (?,?,?,?,0,?,?)',
    [uid(), app.id, JSON.stringify({ productId }), 'queued', now(), now()],
  )
}

export async function flushTelegramOutbox() {
  if (!await telegramConfigured()) return { sent: 0, failed: 0 }
  const due = await all<{ id: string; payload: string; attempts: number }>(
    "SELECT id, payload, attempts FROM telegram_outbox WHERE status = 'queued' AND (next_attempt_at IS NULL OR next_attempt_at <= ?) ORDER BY created_at LIMIT 10",
    [now()],
  )
  let sent = 0
  let failed = 0
  for (const job of due) {
    const productId = (JSON.parse(job.payload) as { productId: string }).productId
    const result = await sendProductToTelegram(productId)
    if (result.ok) {
      sent++
      await run("UPDATE telegram_outbox SET status = 'sent', attempts = attempts + 1, sent_at = ? WHERE id = ?", [now(), job.id])
    } else {
      failed++
      const attempts = job.attempts + 1
      const delayMin = Math.min(2 ** attempts, 60)
      await run(
        'UPDATE telegram_outbox SET attempts = ?, status = ?, last_error = ?, next_attempt_at = ? WHERE id = ?',
        [attempts, attempts >= 6 ? 'failed' : 'queued', result.error ?? 'unknown', new Date(Date.now() + delayMin * 60_000).toISOString(), job.id],
      )
    }
  }
  return { sent, failed }
}

let timer: ReturnType<typeof setInterval> | null = null
export async function startOutboxLoop() {
  if (timer) return
  timer = setInterval(async () => {
    flushTelegramOutbox().catch((e) => console.error('[telegram] outbox:', e.message))
  }, 45_000)
  timer.unref?.()
  flushTelegramOutbox().catch(() => {})
}

/* ── webhook / polling handler ──────────────────────────────────────── */

const pendingDecisions = new Map<string, { appId: string; action: 'reject' | 'edit' }>()

export async function sendTelegramMessage(text: string, extra: Record<string, unknown> = {}) {
  return await callTelegram('sendMessage', { chat_id: await chatValue(), text, parse_mode: 'HTML', ...extra })
}

async function answerCallback(id: string, text: string) {
  try {
    await callTelegram('answerCallbackQuery', { callback_query_id: id, text })
  } catch {
    /* non-critical */
  }
}

async function botStats() {
  const stats = await one<any>(
    `SELECT (SELECT COUNT(*) FROM products WHERE status='pending') pending,
            (SELECT COUNT(*) FROM products WHERE status='approved') approved,
            (SELECT COUNT(*) FROM reports WHERE status='open') reports,
            (SELECT COUNT(*) FROM users) users,
            (SELECT COUNT(*) FROM orders WHERE substr(created_at,1,10)=?) orders_today`,
    [new Date().toISOString().slice(0, 10)],
  )
  return `📊 <b>MARKETUZ holati</b>\n\n⏳ Kutilayotgan ariza: <b>${stats?.pending ?? 0}</b>\n✅ Tasdiqlangan mahsulot: <b>${stats?.approved ?? 0}</b>\n🚩 Ochiq shikoyat: <b>${stats?.reports ?? 0}</b>\n👥 Foydalanuvchi: <b>${stats?.users ?? 0}</b>\n🛒 Bugungi buyurtma: <b>${stats?.orders_today ?? 0}</b>`
}

/** Handles Telegram updates. Returns a response body for the webhook. */
export async function handleTelegramUpdate(update: any): Promise<{ ok: boolean; error?: string }> {
  if (update.callback_query) {
    const cq = update.callback_query
    const chatId = String(cq.message?.chat?.id ?? '')
    const allowedChat = await chatValue()
    if (!allowedChat || chatId !== allowedChat) {
      await answerCallback(cq.id, 'Ruxsat yo‘q')
      return { ok: false, error: 'forbidden chat' }
    }
    if (await setting('telegram_enabled', '1') === '0') {
      await answerCallback(cq.id, 'Telegram boshqaruvi o‘chirilgan')
      return { ok: false, error: 'telegram disabled' }
    }
    const data: string = cq.data || ''
    const [, productId, action] = data.split(':')
    if (!productId) return { ok: false, error: 'invalid callback' }
    const admin = await one<{ id: string; name: string }>("SELECT id, name FROM users WHERE role = 'admin' ORDER BY created_at LIMIT 1")

    if (action === 'approve') {
      await approveProduct(productId, admin?.id ?? 'telegram', admin?.name ?? 'Telegram admin', 'telegram')
      await answerCallback(cq.id, 'Tasdiqlandi ✅')
      await sendTelegramMessage(`✅ Tasdiqlandi: <b>#${productId.slice(0, 8)}</b>. Mahsulot katalogda paydo bo‘ldi.`)
      return { ok: true }
    }
    if (action === 'reject' || action === 'edit') {
      pendingDecisions.set(chatId, { appId: productId, action })
      await answerCallback(cq.id, action === 'reject' ? 'Sababni yozing' : 'Yangi ma’lumotni yozing')
      await sendTelegramMessage(
        action === 'reject'
          ? `✍️ <b>#${productId.slice(0, 8)}</b> uchun rad etish sababini bitta xabar bilan yuboring.`
          : `✍️ <b>#${productId.slice(0, 8)}</b> uchun yangi nom va narxni <code>Nom | 1200000</code> ko‘rinishida yuboring, yoki izoh yozing.`,
      )
      return { ok: true }
    }
    if (action === 'contact') {
      const p = await one<any>('SELECT p.title, u.name, u.phone, u.telegram FROM products p JOIN users u ON u.id = p.seller_id WHERE p.id = ?', [productId])
      if (p) {
        await sendTelegramMessage(
          `📞 <b>${esc(p.name)}</b>\nTelefon: ${esc(p.phone || '—')}\nTelegram: ${p.telegram ? '@' + esc(p.telegram) : '—'}\nMahsulot: ${esc(p.title)}`,
        )
      }
      await answerCallback(cq.id, 'Kontakt yuborildi')
      return { ok: true }
    }
    return { ok: false, error: 'unknown action' }
  }

  if (update.message) {
    const incoming = String(update.message.chat?.id ?? '')
    if (!incoming) return { ok: false, error: 'no chat' }
    const text: string = (update.message.text || '').trim()
    const allowedChat = await chatValue()

    /* first-time binding: /start 123456 with the code from the admin panel */
    if (!allowedChat) {
      const expected = await setting('telegram_bind_code', '')
      const expires = await setting('telegram_bind_expires', '')
      const code = text.split(/\s+/)[1] || ''
      const valid = Boolean(expected && code === expected && (!expires || new Date(expires).getTime() > Date.now()))
      if (valid) {
        await setSetting('telegram_admin_chat_id', incoming)
        await setSetting('telegram_bind_code', '')
        await setSetting('telegram_bind_expires', '')
        clearTelegramCache()
        await callTelegram('sendMessage', {
          chat_id: incoming,
          text: `✅ <b>MARKETUZ bot ulandi</b>\nChat ID: <code>${incoming}</code>\n\nBundan buyon yangi mahsulot arizalari shu yerga keladi.\n/holat — statistika\n/kutilayotgan — navbat\n/help — buyruqlar`,
          parse_mode: 'HTML',
        }).catch(() => {})
        return { ok: true }
      }
      if (text.startsWith('/start')) {
        await callTelegram('sendMessage', {
          chat_id: incoming,
          text: '🔐 Avval MARKETUZ admin panelida <b>Integratsiyalar → Telegram</b> bo‘limidan ulanish kodini oling, so‘ng <code>/start KOD</code> yuboring.',
          parse_mode: 'HTML',
        }).catch(() => {})
      }
      return { ok: false, error: 'chat not bound' }
    }

    if (incoming !== allowedChat) return { ok: false, error: 'forbidden chat' }
    if (await setting('telegram_enabled', '1') === '0') return { ok: false, error: 'telegram disabled' }

    const pending = pendingDecisions.get(incoming)
    if (pending) {
      pendingDecisions.delete(incoming)
      const admin = await one<{ id: string; name: string }>("SELECT id, name FROM users WHERE role = 'admin' ORDER BY created_at LIMIT 1")
      if (pending.action === 'reject') {
        if (text.length < 3) {
          await sendTelegramMessage('Sabab juda qisqa. Qayta yuboring.')
          return { ok: false, error: 'short reason' }
        }
        const p = await rejectProduct(pending.appId, text, admin?.id ?? 'telegram', admin?.name ?? 'Telegram admin', 'telegram')
        await sendTelegramMessage(`❌ Rad etildi: <b>#${pending.appId.slice(0, 8)}</b> — ${esc(text)}${p ? '' : ' (mahsulot topilmadi)'}`)
        return { ok: true }
      }
      const [title, priceRaw] = text.split('|').map((s) => s.trim())
      const price = Number((priceRaw || '').replace(/[^\d]/g, ''))
      if (title) await run('UPDATE products SET title = ?, price = COALESCE(NULLIF(?,0), price), updated_at = ? WHERE id = ?', [title.slice(0, 160), price, now(), pending.appId])
      await sendTelegramMessage(`✏️ Yangilandi: <b>#${pending.appId.slice(0, 8)}</b>. Tasdiqlashni unutmang.`)
      return { ok: true }
    }

    if (text.startsWith('/start')) {
      await sendTelegramMessage(
        `👋 <b>MARKETUZ admin bot</b>\nChat ID: <code>${incoming}</code>\n\nYangi arizalar shu yerga keladi. Qarorlar tugmalar orqali qabul qilinadi.\n/holat — statistika\n/kutilayotgan — navbat\n/help — buyruqlar`,
      )
      return { ok: true }
    }
    if (text.startsWith('/holat') || text.startsWith('/stats')) {
      await sendTelegramMessage(await botStats())
      return { ok: true }
    }
    if (text.startsWith('/kutilayotgan') || text.startsWith('/pending')) {
      const rows = await all<any>("SELECT id, title, price FROM products WHERE status = 'pending' ORDER BY created_at DESC LIMIT 8")
      if (!rows.length) {
        await sendTelegramMessage('⏳ Kutilayotgan ariza yo‘q. Barchasi ko‘rib chiqilgan.')
        return { ok: true }
      }
      const list = rows.map((r, i) => `${i + 1}. <code>#${r.id.slice(0, 8)}</code> ${esc(r.title)} — ${new Intl.NumberFormat('uz-UZ').format(r.price)} so‘m`).join('\n')
      await sendTelegramMessage(`⏳ <b>Kutilayotgan arizalar</b>\n\n${list}\n\nOchish uchun: /ariza &lt;id&gt;`)
      return { ok: true }
    }
    if (text.startsWith('/ariza ')) {
      const id = text.split(/\s+/)[1] || ''
      const p = (await all<{ id: string }>("SELECT id FROM products WHERE id LIKE ? || '%' LIMIT 1", [id]))[0]
      if (!p) {
        await sendTelegramMessage('Bunday mahsulot topilmadi.')
        return { ok: false, error: 'not found' }
      }
      const row = await one<any>(
        `SELECT p.*, c.name AS category_name, u.name AS seller_name, u.phone AS seller_phone, u.telegram AS seller_telegram
           FROM products p JOIN categories c ON c.id = p.category_id JOIN users u ON u.id = p.seller_id WHERE p.id = ?`,
        [p.id],
      )
      await callTelegram('sendMessage', {
        chat_id: incoming,
        text: formatApplicationMessage(row),
        parse_mode: 'HTML',
        reply_markup: keyboard(p.id),
        disable_web_page_preview: true,
      })
      return { ok: true }
    }
    if (text.startsWith('/help')) {
      await sendTelegramMessage('Tugmalar: ✅ tasdiqlash, ❌ rad etish (sabab so‘raladi), ✏️ tahrirlash, 📞 kontakt.\n/holat — statistika\n/kutilayotgan — navbat\n/ariza &lt;id&gt; — arizani ochish\n/rad &lt;id&gt; &lt;sabab&gt; — tez rad etish.')
      return { ok: true }
    }
    if (text.startsWith('/rad ')) {
      const [, id, ...rest] = text.split(/\s+/)
      const admin = await one<{ id: string; name: string }>("SELECT id, name FROM users WHERE role = 'admin' ORDER BY created_at LIMIT 1")
      const p = (await all<{ id: string }>("SELECT id FROM products WHERE id LIKE ? || '%' AND status = 'pending' LIMIT 1", [id]))[0]
      if (!p) {
        await sendTelegramMessage('Bunday kutilayotgan ariza topilmadi.')
        return { ok: false, error: 'not found' }
      }
      await rejectProduct(p.id, rest.join(' ') || 'Sabab ko‘rsatilmagan', admin?.id ?? 'telegram', admin?.name ?? 'Telegram admin', 'telegram')
      await sendTelegramMessage(`❌ Rad etildi: #${p.id.slice(0, 8)}`)
      return { ok: true }
    }
    await sendTelegramMessage('Tushunmadim. /help ni ko‘ring.')
  }
  return { ok: true }
}
