import { AnimatePresence, motion } from 'framer-motion'
import { ArrowUp, Bot, Mic, Sparkles, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { api, ApiError, type Product } from '../lib/api'
import { Link } from '../lib/router'
import { UZS } from '../lib/format'
import { useAuth } from '../lib/store'

type Msg = { role: 'user' | 'assistant'; text: string; products?: Product[]; error?: boolean }

const SUGGESTIONS = ['2 million so‘mgacha telefon kerak', 'Yugurish uchun krossovka', 'Bolamga velosiped', 'Arzon noutbuk']

export function AIWidget() {
  const { me } = useAuth()
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [messages, setMessages] = useState<Msg[]>([])
  const [listening, setListening] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const recognition = useRef<any>(null)

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, open])

  const send = async (text: string) => {
    const question = text.trim()
    if (!question || busy) return
    setMessages((m) => [...m, { role: 'user', text: question }])
    setInput('')
    setBusy(true)
    try {
      const history = messages.filter((m) => !m.error).slice(-6).map((m) => ({ role: m.role, content: m.text }))
      const res = await api<{ answer: string; products: Product[] }>('/api/ai/assistant', { body: { question, history } })
      setMessages((m) => [...m, { role: 'assistant', text: res.answer, products: res.products }])
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Xatolik yuz berdi'
      setMessages((m) => [...m, { role: 'assistant', text: message, error: true }])
    } finally {
      setBusy(false)
    }
  }

  const startVoice = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SR) {
      setMessages((m) => [...m, { role: 'assistant', text: 'Bu brauzer ovozli qidiruvni qo‘llab-quvvatlamaydi. Chrome yoki Edge dan foydalaning.', error: true }])
      return
    }
    const rec = new SR()
    recognition.current = rec
    rec.lang = 'uz-UZ'
    rec.interimResults = false
    rec.onresult = (event: any) => {
      const said = event.results[0][0].transcript
      setListening(false)
      send(said)
    }
    rec.onerror = () => setListening(false)
    rec.onend = () => setListening(false)
    rec.start()
    setListening(true)
  }

  return (
    <>
      <button
        onClick={() => setOpen((o) => !o)}
        className="fixed bottom-24 left-4 z-40 flex items-center gap-2 rounded-full px-4 py-3 text-xs font-bold text-white shadow-xl lg:bottom-6"
        style={{ background: 'linear-gradient(120deg, #2563eb, #06b6d4)', boxShadow: '0 20px 45px -18px rgba(37,99,235,.9)' }}
        aria-label="MARKETUZ AI"
      >
        <Sparkles size={16} /> MARKETUZ AI
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            className="card fixed bottom-40 left-4 z-[70] flex h-[min(70vh,540px)] w-[min(94vw,380px)] flex-col overflow-hidden p-0 lg:bottom-24"
          >
            <div className="flex items-center gap-2 border-b px-4 py-3">
              <span className="grid h-8 w-8 place-items-center rounded-xl text-white" style={{ background: 'linear-gradient(135deg,#2563eb,#06b6d4)' }}><Bot size={16} /></span>
              <div className="flex-1">
                <div className="text-sm font-bold">MARKETUZ AI</div>
                <div className="text-[0.65rem]" style={{ color: 'var(--muted)' }}>Xarid yordamchisi</div>
              </div>
              <button className="icon-btn h-7 w-7" onClick={() => setOpen(false)} aria-label="Yopish"><X size={13} /></button>
            </div>

            <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
              {messages.length === 0 && (
                <div>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                    Salom{me ? `, ${me.name.split(' ')[0]}` : ''}! Menga oddiy tilda yozing — masalan «2 million so‘mgacha telefon kerak». Mavjud mahsulotlardan mosini topaman.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {SUGGESTIONS.map((s) => (
                      <button key={s} className="chip text-left" onClick={() => send(s)}>{s}</button>
                    ))}
                  </div>
                </div>
              )}
              {messages.map((m, i) => (
                <div key={i} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
                  <div
                    className="max-w-[85%] rounded-2xl px-3 py-2 text-xs leading-relaxed"
                    style={
                      m.role === 'user'
                        ? { background: 'var(--accent)', color: '#fff', borderBottomRightRadius: 4 }
                        : m.error
                          ? { background: 'color-mix(in srgb, var(--danger) 12%, transparent)', color: 'var(--danger)', border: '1px solid color-mix(in srgb, var(--danger) 25%, transparent)' }
                          : { background: 'color-mix(in srgb, var(--surface) 80%, transparent)', border: '1px solid var(--border)', borderBottomLeftRadius: 4 }
                    }
                  >
                    {m.text}
                    {!!m.products?.length && (
                      <div className="mt-2 space-y-1.5">
                        {m.products.slice(0, 4).map((p) => (
                          <Link key={p.id} to={`/mahsulot/${p.id}`} className="flex items-center gap-2 rounded-lg border p-1.5" onClick={() => setOpen(false)}>
                            {p.image ? <img src={p.image} alt="" className="h-9 w-9 rounded-md object-cover" /> : <span className="h-9 w-9 rounded-md" style={{ background: 'var(--accent-soft)' }} />}
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[0.7rem] font-semibold">{p.title}</span>
                              <span className="block text-[0.65rem]" style={{ color: 'var(--muted)' }}>{UZS(p.price)}</span>
                            </span>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {busy && <div className="text-[0.7rem]" style={{ color: 'var(--muted)' }}>MARKETUZ AI o‘ylayapti…</div>}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault()
                send(input)
              }}
              className="flex items-center gap-1.5 border-t p-2.5"
            >
              <button type="button" onClick={startVoice} className="icon-btn h-9 w-9" aria-label="Ovoz bilan yozish" style={listening ? { background: 'var(--accent-soft)', color: 'var(--accent)' } : undefined}>
                <Mic size={15} />
              </button>
              <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Savolingizni yozing…" className="input h-9 py-0 text-xs" aria-label="AI savol" />
              <button type="submit" className="btn btn-primary h-9 w-9 p-0" disabled={busy || !input.trim()} aria-label="Yuborish"><ArrowUp size={15} /></button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
