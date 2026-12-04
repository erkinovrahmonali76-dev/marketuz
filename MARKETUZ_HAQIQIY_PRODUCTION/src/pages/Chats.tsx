import { ArrowLeft, ImagePlus, MessageSquare, Send } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { api } from '../lib/api'
import { timeAgo, UZS } from '../lib/format'
import { Link, navigate, usePath } from '../lib/router'
import { useAuth, useSocket, useToast } from '../lib/store'
import { Avatar } from '../components/Layout'
import { Empty, Loading, SectionHead } from '../components/ui'

type ChatSummary = {
  id: string; product_title: string; product_price: number; product_image: string | null; counterpart_name: string;
  counterpart_avatar: string | null; last_message: string | null; last_image: string | null; last_at: string; unread: number
}
type Message = { id: string; body: string; image_url: string | null; sender_id: string; read_at: string | null; created_at: string; sender_name: string; sender_avatar: string | null }
type ChatRoom = {
  chat: { id: string; role: 'buyer' | 'seller'; product: { id: string; title: string; price: number; region: string; image: string | null }; other: { id: string; name: string; avatar: string | null; verified: boolean; region: string } }
  items: Message[]
}

export default function Chats() {
  const { me, loading } = useAuth()
  const { path } = usePath()
  const chatId = path.startsWith('/chatlar/') ? path.split('/')[2] : null

  if (loading) return <Loading />
  if (!me) { navigate('/kirish?next=/chatlar'); return null }
  return chatId ? <ChatRoom id={chatId} myId={me.id} /> : <ChatList />
}

function ChatList() {
  const [items, setItems] = useState<ChatSummary[] | null>(null)
  useEffect(() => {
    api<{ items: ChatSummary[] }>('/api/chats').then((d) => setItems(d.items)).catch(() => setItems([]))
  }, [])
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <SectionHead eyebrow="Xabarlar" title="Suhbatlar" note="Xaridor va sotuvchi o‘rtasidagi real-time chat" />
      {!items ? <Loading /> : items.length === 0 ? (
        <Empty title="Suhbat yo‘q" note="Mahsulot sahifasidagi «Sotuvchi bilan chat» tugmasidan suhbat boshlang." action={<Link to="/katalog" className="btn btn-primary btn-sm">Katalog</Link>} />
      ) : (
        <div className="card divide-y p-0">
          {items.map((c) => (
            <Link key={c.id} to={`/chatlar/${c.id}`} className="flex items-center gap-3 p-3 transition hover:bg-white/5">
              <Avatar name={c.counterpart_name} src={c.counterpart_avatar} size={40} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-bold">{c.counterpart_name}</span>
                  <span className="text-[0.6rem]" style={{ color: 'var(--muted)' }}>{timeAgo(c.last_at)}</span>
                </div>
                <div className="truncate text-[0.7rem]" style={{ color: 'var(--muted)' }}>{c.last_message || (c.last_image ? '📷 Rasm' : '—')}</div>
                <div className="mt-0.5 truncate text-[0.62rem]" style={{ color: 'var(--accent)' }}>{c.product_title} · {UZS(c.product_price)}</div>
              </div>
              {c.unread > 0 && <span className="badge" style={{ background: 'var(--accent)', color: '#fff' }}>{c.unread}</span>}
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

function ChatRoom({ id, myId }: { id: string; myId: string }) {
  const { push } = useToast()
  const [data, setData] = useState<ChatRoom | null>(null)
  const [error, setError] = useState('')
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [typing, setTyping] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const load = () => api<ChatRoom>(`/api/chats/${id}/messages`).then((d) => {
    setData(d)
    api(`/api/chats/${id}/read`, { method: 'POST', body: {} }).catch(() => {})
  }).catch((e) => setError(e.message))

  useEffect(() => { load() }, [id])

  useSocket((msg) => {
    if (msg.type === 'message' && msg.chatId === id) {
      setData((d) => (d ? { ...d, items: [...d.items.filter((m) => m.id !== msg.message.id), msg.message] } : d))
      if (msg.message.sender_id !== myId) api(`/api/chats/${id}/read`, { method: 'POST', body: {} }).catch(() => {})
    }
    if (msg.type === 'read') setData((d) => (d ? { ...d, items: d.items.map((m) => (m.sender_id === myId ? { ...m, read_at: new Date().toISOString() } : m)) } : d))
    if (msg.type === 'typing' && msg.chatId === id) {
      setTyping(true)
      setTimeout(() => setTyping(false), 1500)
    }
  })

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [data?.items.length])

  const send = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!text.trim() || sending) return
    setSending(true)
    const body = text.trim()
    setText('')
    try {
      const res = await api<{ message: Message }>(`/api/chats/${id}/messages`, { body: { body } })
      setData((d) => (d ? { ...d, items: [...d.items.filter((m) => m.id !== res.message.id), res.message] } : d))
    } catch (err) {
      push((err as Error).message, 'err')
      setText(body)
    } finally {
      setSending(false)
    }
  }

  const sendImage = async (file?: File) => {
    if (!file) return
    try {
      const fd = new FormData()
      fd.append('file', file)
      const up = await api<{ urls: string[] }>('/api/uploads', { form: fd })
      await api(`/api/chats/${id}/messages`, { body: { image: up.urls[0], body: '' } })
      load()
    } catch (err) {
      push((err as Error).message, 'err')
    }
  }

  if (error) return <div className="mx-auto max-w-2xl px-4 py-16"><Empty title="Suhbat topilmadi" note={error} action={<Link to="/chatlar" className="btn btn-ghost btn-sm">Suhbatlar</Link>} /></div>
  if (!data) return <Loading />

  return (
    <div className="mx-auto flex h-[calc(100vh-9rem)] max-w-3xl flex-col px-4 py-4 lg:h-[calc(100vh-6rem)]">
      <div className="card mb-2 flex items-center gap-2 p-2.5">
        <button onClick={() => navigate('/chatlar')} className="icon-btn h-8 w-8" aria-label="Orqaga"><ArrowLeft size={15} /></button>
        <Avatar name={data.chat.other.name} src={data.chat.other.avatar} size={34} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1 text-xs font-bold">{data.chat.other.name} {data.chat.other.verified && <span style={{ color: 'var(--accent-2)' }}>✓</span>}</div>
          <div className="text-[0.62rem]" style={{ color: 'var(--muted)' }}>{data.chat.other.region} · {data.chat.role === 'buyer' ? 'Sotuvchi' : 'Xaridor'}</div>
        </div>
        <Link to={`/mahsulot/${data.chat.product.id}`} className="flex items-center gap-1.5 rounded-lg border p-1 pr-2 text-[0.62rem]">
          {data.chat.product.image && <img src={data.chat.product.image} alt="" className="h-8 w-8 rounded object-cover" />}
          <span className="max-w-[90px] truncate">{data.chat.product.title}</span>
        </Link>
      </div>

      <div ref={scrollRef} className="flex-1 space-y-2 overflow-y-auto rounded-xl p-2" style={{ background: 'color-mix(in srgb, var(--surface) 35%, transparent)' }}>
        {data.items.map((m) => {
          const mine = m.sender_id === myId
          return (
            <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <div className="max-w-[78%]">
                <div className="rounded-2xl px-3 py-2 text-xs leading-relaxed" style={mine ? { background: 'var(--accent)', color: '#fff', borderBottomRightRadius: 4 } : { background: 'var(--surface)', border: '1px solid var(--border)', borderBottomLeftRadius: 4 }}>
                  {m.image_url && <img src={m.image_url} alt="" className="mb-1 max-h-52 rounded-lg object-cover" />}
                  {m.body && <div className="whitespace-pre-line">{m.body}</div>}
                </div>
                <div className={`mt-0.5 flex gap-1 text-[0.55rem] ${mine ? 'justify-end' : ''}`} style={{ color: 'var(--muted)' }}>
                  {timeAgo(m.created_at)}{mine && (m.read_at ? ' · o‘qilgan ✓✓' : ' · yuborilgan ✓')}
                </div>
              </div>
            </div>
          )
        })}
        {typing && <div className="text-[0.62rem]" style={{ color: 'var(--muted)' }}>yozmoqda…</div>}
        {data.items.length === 0 && <div className="grid h-full place-items-center text-center text-xs" style={{ color: 'var(--muted)' }}><div><MessageSquare size={22} className="mx-auto mb-2" />Suhbatni boshlang</div></div>}
      </div>

      <form onSubmit={send} className="mt-2 flex items-center gap-1.5">
        <button type="button" className="icon-btn" onClick={() => fileRef.current?.click()} aria-label="Rasm yuborish"><ImagePlus size={16} /></button>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => sendImage(e.target.files?.[0])} />
        <input className="input" placeholder="Xabar yozing…" value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} aria-label="Xabar" />
        <button className="btn btn-primary h-10 w-10 p-0" disabled={!text.trim() || sending} aria-label="Yuborish"><Send size={15} /></button>
      </form>
    </div>
  )
}
