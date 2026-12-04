import { all, notify, now, one, run, uid } from '../db'
import { HttpError, body, clean, forbidden, notFound, rateLimit, text } from '../http'
import { get, post } from '../router'
import { requireUser } from '../auth'
import { isAllowedImageUrl } from '../storage'
import { broadcast } from '../realtime'

async function member(chatId: string, userId: string) {
  const chat = await one<any>('SELECT * FROM chats WHERE id = ?', [chatId])
  if (!chat) throw notFound('Suhbat topilmadi')
  if (chat.buyer_id !== userId && chat.seller_id !== userId) throw forbidden('Bu suhbatga ruxsat yo‘q')
  return chat
}

get('/api/chats', async (ctx) => {
  const user = await requireUser(ctx.req)
  const rows = await all(
    `SELECT c.*, p.title AS product_title, p.price AS product_price,
            (SELECT url FROM product_images i WHERE i.product_id = p.id ORDER BY sort LIMIT 1) AS product_image,
            CASE WHEN c.buyer_id = ? THEN s.name ELSE b.name END AS counterpart_name,
            CASE WHEN c.buyer_id = ? THEN s.avatar ELSE b.avatar END AS counterpart_avatar,
            CASE WHEN c.buyer_id = ? THEN c.seller_id ELSE c.buyer_id END AS counterpart_id,
            (SELECT body FROM messages m WHERE m.chat_id = c.id ORDER BY m.created_at DESC LIMIT 1) AS last_message,
            (SELECT image_url FROM messages m WHERE m.chat_id = c.id ORDER BY m.created_at DESC LIMIT 1) AS last_image,
            (SELECT created_at FROM messages m WHERE m.chat_id = c.id ORDER BY m.created_at DESC LIMIT 1) AS last_at,
            (SELECT COUNT(*) FROM messages m WHERE m.chat_id = c.id AND m.sender_id != ? AND m.read_at IS NULL) AS unread
       FROM chats c
       JOIN products p ON p.id = c.product_id
       JOIN users b ON b.id = c.buyer_id
       JOIN users s ON s.id = c.seller_id
      WHERE c.buyer_id = ? OR c.seller_id = ?
      ORDER BY c.last_message_at DESC`,
    [user.id, user.id, user.id, user.id, user.id, user.id],
  )
  return { items: rows, role: user.role }
})

post('/api/chats', async (ctx) => {
  const user = await requireUser(ctx.req)
  rateLimit(`chat-create:${user.id}`, 20, 3600_000)
  const payload = await body<{ productId: string; message?: string }>(ctx.req)
  const product = await one<{ id: string; seller_id: string; title: string; status: string }>('SELECT id, seller_id, title, status FROM products WHERE id = ?', [String(payload.productId ?? '')])
  if (!product) throw notFound('Mahsulot topilmadi')
  if (product.seller_id === user.id) throw bad2('O‘z mahsulotingiz bilan suhbat ocholmaysiz')
  let chat = await one<any>('SELECT * FROM chats WHERE product_id = ? AND buyer_id = ? AND seller_id = ?', [product.id, user.id, product.seller_id])
  if (!chat) {
    const id = uid()
    await run('INSERT INTO chats (id, product_id, buyer_id, seller_id, last_message_at, created_at) VALUES (?,?,?,?,?,?)', [id, product.id, user.id, product.seller_id, now(), now()])
    chat = await one('SELECT * FROM chats WHERE id = ?', [id])
  }
  if (payload.message) {
    const msg = await saveMessage(chat.id, user.id, clean(String(payload.message)).slice(0, 2000), null)
    await notify(product.seller_id, 'message', 'Yangi xabar 💬', `${user.name}: ${String(payload.message).slice(0, 80)}`, `/chatlar`)
    broadcast(product.seller_id, { type: 'message', chatId: chat.id, message: msg })
  }
  return { chatId: chat.id }
})

function bad2(msg: string) {
  return new HttpError(400, msg)
}

get('/api/chats/:id/messages', async (ctx) => {
  const user = await requireUser(ctx.req)
  const chat = await member(ctx.params.id, user.id)
  const rows = await all(
    `SELECT m.id, m.body, m.image_url, m.sender_id, m.read_at, m.created_at, u.name AS sender_name, u.avatar AS sender_avatar
       FROM messages m JOIN users u ON u.id = m.sender_id
      WHERE m.chat_id = ? ORDER BY m.created_at ASC LIMIT 300`,
    [chat.id],
  )
  const product = await one<any>(
    `SELECT p.id, p.title, p.price, p.region, p.district,
            (SELECT url FROM product_images i WHERE i.product_id = p.id ORDER BY sort LIMIT 1) AS image
       FROM products p WHERE p.id = ?`,
    [chat.product_id],
  )
  const otherId = chat.buyer_id === user.id ? chat.seller_id : chat.buyer_id
  const other = await one<any>('SELECT id, name, avatar, verified, region FROM users WHERE id = ?', [otherId])
  return {
    chat: { id: chat.id, product, other: { ...other, verified: !!other?.verified }, role: chat.buyer_id === user.id ? 'buyer' : 'seller' },
    items: rows,
  }
})

async function saveMessage(chatId: string, senderId: string, bodyText: string, imageUrl: string | null) {
  const id = uid()
  await run('INSERT INTO messages (id, chat_id, sender_id, body, image_url, created_at) VALUES (?,?,?,?,?,?)', [id, chatId, senderId, bodyText, imageUrl, now()])
  await run('UPDATE chats SET last_message_at = ? WHERE id = ?', [now(), chatId])
  const msg = await one('SELECT m.*, u.name AS sender_name, u.avatar AS sender_avatar FROM messages m JOIN users u ON u.id = m.sender_id WHERE m.id = ?', [id])
  return msg
}

post('/api/chats/:id/messages', async (ctx) => {
  const user = await requireUser(ctx.req)
  const chat = await member(ctx.params.id, user.id)
  rateLimit(`msg:${user.id}`, 40, 600_000)
  const payload = await body<{ body?: string; image?: string }>(ctx.req)
  const messageText = clean(String(payload.body ?? '')).trim().slice(0, 2000)
  const image = payload.image && isAllowedImageUrl(String(payload.image)) ? String(payload.image) : null
  if (!messageText && !image) throw new HttpError(400, 'Xabar matni yoki rasm kerak')
  if (messageText) {
    const duplicate = await one<{ c: number }>(
      "SELECT COUNT(*) c FROM messages WHERE chat_id = ? AND sender_id = ? AND body = ? AND created_at > datetime('now', '-1 minute')",
      [chat.id, user.id, messageText],
    )
    if (Number(duplicate?.c ?? 0) >= 2) throw new HttpError(429, 'Bir xil xabar juda ko‘p yuborildi. Spam to‘xtatildi.', 'spam')
  }
  const msg = await saveMessage(chat.id, user.id, messageText, image)
  const otherId = chat.buyer_id === user.id ? chat.seller_id : chat.buyer_id
  await notify(otherId, 'message', 'Yangi xabar 💬', `${user.name}: ${messageText.slice(0, 80) || '📷 Rasm'}`, '/chatlar')
  broadcast(otherId, { type: 'message', chatId: chat.id, message: msg })
  broadcast(user.id, { type: 'message', chatId: chat.id, message: msg })
  return { message: msg }
})

post('/api/chats/:id/read', async (ctx) => {
  const user = await requireUser(ctx.req)
  const chat = await member(ctx.params.id, user.id)
  await run('UPDATE messages SET read_at = ? WHERE chat_id = ? AND sender_id != ? AND read_at IS NULL', [now(), chat.id, user.id])
  const otherId = chat.buyer_id === user.id ? chat.seller_id : chat.buyer_id
  broadcast(otherId, { type: 'read', chatId: chat.id, by: user.id })
  return { ok: true }
})

get('/api/chats/unread/count', async (ctx) => {
  const user = await requireUser(ctx.req)
  const r = await one<{ c: number }>(
    `SELECT COUNT(*) c FROM messages m JOIN chats c ON c.id = m.chat_id
      WHERE (c.buyer_id = ? OR c.seller_id = ?) AND m.sender_id != ? AND m.read_at IS NULL`,
    [user.id, user.id, user.id],
  )
  return { unread: Number(r?.c ?? 0) }
})
