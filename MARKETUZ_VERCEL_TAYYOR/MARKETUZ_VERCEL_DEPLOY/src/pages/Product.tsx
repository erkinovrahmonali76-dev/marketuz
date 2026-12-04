import { AnimatePresence, motion } from 'framer-motion'
import {
  BadgeCheck, ChevronLeft, Download, Flag, Heart, Languages, MapPin, MessageSquare, Package,
  QrCode, ShieldCheck, ShoppingBag, Sparkles, Store, Truck, Weight, Eye, Share2,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { api, ApiError, type Product } from '../lib/api'
import { CONDITIONS, discountPercent, REGIONS, timeAgo, UZS, weight } from '../lib/format'
import { Link, navigate } from '../lib/router'
import { useAuth, useToast } from '../lib/store'
import { ProductCard } from '../components/ProductCard'
import { Empty, Field, Loading, Modal, SectionHead, Stars, ToastInline } from '../components/ui'
import { Avatar } from '../components/Layout'

type Detail = Product & {
  description: string
  images: string[]
  reviews: { id: string; rating: number; text: string; created_at: string; user_name: string; user_avatar: string | null; verified_deal: number }[]
  seller: { id: string; name: string; avatar: string | null; region: string; verified: boolean; since: string; products: number; views: number; rating: number; reviews: number }
  canReview: boolean
  chatAllowed: boolean
  extra?: string
}

export default function ProductPage({ id }: { id: string }) {
  const { me } = useAuth()
  const { push } = useToast()
  const [p, setP] = useState<Detail | null>(null)
  const [similar, setSimilar] = useState<Product[]>([])
  const [compare, setCompare] = useState<{ offers: Product[] } | null>(null)
  const [img, setImg] = useState(0)
  const [error, setError] = useState('')
  const [fav, setFav] = useState(false)
  const [orderOpen, setOrderOpen] = useState(false)
  const [qrOpen, setQrOpen] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const [translation, setTranslation] = useState<{ lang: string; text: string } | null>(null)
  const [translating, setTranslating] = useState(false)

  useEffect(() => {
    setP(null)
    setTranslation(null)
    api<Detail>(`/api/products/${id}`)
      .then((data) => {
        setP(data)
        setFav(Boolean(data.favorite))
        document.title = `${data.title} — MARKETUZ`
        api(`/api/products/${id}/view`, { method: 'POST', body: {} }).catch(() => {})
      })
      .catch((e) => setError(e.message))
    api<{ items: Product[] }>(`/api/products/${id}/similar`).then((d) => setSimilar(d.items)).catch(() => {})
    api<{ offers: Product[] }>(`/api/products/${id}/compare`).then(setCompare).catch(() => {})
  }, [id])

  if (error) return <div className="mx-auto max-w-3xl px-4 py-20"><Empty title="Mahsulot topilmadi" note={error} action={<Link to="/katalog" className="btn btn-primary btn-sm">Katalogga qaytish</Link>} /></div>
  if (!p) return <Loading label="Mahsulot yuklanmoqda…" />

  const discount = discountPercent(p)

  const toggleFav = async () => {
    if (!me) return navigate('/kirish')
    try {
      const res = await api<{ favorite: boolean }>(`/api/favorites/${p.id}`, { method: 'POST', body: {} })
      setFav(res.favorite)
      push(res.favorite ? 'Sevimlilarga qo‘shildi' : 'Olib tashlandi', 'ok')
    } catch (e) {
      push((e as Error).message, 'err')
    }
  }

  const openChat = async () => {
    if (!me) return navigate('/kirish?next=' + encodeURIComponent(`/mahsulot/${p.id}`))
    try {
      const res = await api<{ chatId: string }>('/api/chats', { body: { productId: p.id } })
      navigate(`/chatlar/${res.chatId}`)
    } catch (e) {
      push((e as Error).message, 'err')
    }
  }

  const translate = async (lang: string) => {
    setTranslating(true)
    try {
      const res = await api<{ translation: string }>('/api/ai/translate', { body: { text: `${p.title}\n\n${p.description}`, target: lang } })
      setTranslation({ lang, text: res.translation })
    } catch (e) {
      push(e instanceof ApiError ? e.message : 'Tarjima xatosi', 'err')
    } finally {
      setTranslating(false)
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <button onClick={() => navigate('/katalog')} className="mb-4 inline-flex items-center gap-1 text-xs font-semibold" style={{ color: 'var(--muted)' }}>
        <ChevronLeft size={14} /> Katalog
      </button>

      <div className="grid gap-6 lg:grid-cols-[1.15fr_1fr]">
        {/* gallery */}
        <div className="space-y-3">
          <div className="card overflow-hidden p-0">
            <div className="relative aspect-[4/3] w-full" style={{ background: 'var(--surface)' }}>
              <AnimatePresence mode="wait">
                <motion.img
                  key={img}
                  src={p.images[img] ?? p.image ?? ''}
                  alt={p.title}
                  initial={{ opacity: 0, scale: 1.01 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 h-full w-full object-contain"
                />
              </AnimatePresence>
              {discount > 0 && <span className="badge absolute left-3 top-3 px-2 py-1 text-xs" style={{ background: 'var(--danger)', color: '#fff' }}>−{discount}%</span>}
            </div>
          </div>
          {p.images.length > 1 && (
            <div className="scroll-x">
              {p.images.map((url, i) => (
                <button key={url + i} onClick={() => setImg(i)} className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2" style={{ borderColor: i === img ? 'var(--accent)' : 'var(--border)' }}>
                  <img src={url} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}

          <div className="card space-y-3 p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold">Tavsif</h2>
              <div className="flex items-center gap-1">
                <Languages size={13} style={{ color: 'var(--accent-2)' }} />
                <button onClick={() => translate('ru')} className="chip text-[0.65rem]">RU</button>
                <button onClick={() => translate('en')} className="chip text-[0.65rem]">EN</button>
                <button onClick={() => translate('uz')} className="chip text-[0.65rem]">UZ</button>
              </div>
            </div>
            {translating && <div className="text-[0.7rem]" style={{ color: 'var(--muted)' }}>MARKETUZ AI tarjima qilmoqda…</div>}
            <p className="whitespace-pre-line text-sm leading-relaxed" style={{ color: translation ? 'var(--text)' : 'var(--text)' }}>
              {translation ? translation.text : p.description}
            </p>
            {translation && (
              <div className="flex items-center gap-2 text-[0.65rem]" style={{ color: 'var(--muted)' }}>
                <Sparkles size={11} style={{ color: 'var(--accent-2)' }} /> AI tarjimasi ({translation.lang.toUpperCase()})
                <button onClick={() => setTranslation(null)} className="underline">asl matn</button>
              </div>
            )}
            {p.extra && <div className="rounded-xl p-3 text-xs" style={{ background: 'var(--accent-soft)' }}>{p.extra}</div>}
            <div className="grid grid-cols-2 gap-2 pt-1 text-xs sm:grid-cols-4">
              <Spec label="Kategoriya" value={p.category_name} />
              <Spec label="Brend" value={p.brand || '—'} />
              <Spec label="Holati" value={CONDITIONS[p.condition] ?? p.condition} />
              <Spec label="Og‘irligi" value={weight(p.weight_g)} icon={<Weight size={11} />} />
            </div>
          </div>
        </div>

        {/* right column */}
        <div className="space-y-3">
          <div className="card p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[0.7rem] font-semibold" style={{ color: 'var(--accent)' }}>{p.category_name}</div>
                <h1 className="mt-1 font-display text-xl font-bold leading-snug sm:text-2xl">{p.title}</h1>
              </div>
              <button onClick={toggleFav} className="icon-btn shrink-0" aria-label="Sevimlilar" style={fav ? { color: '#fb7185' } : undefined}>
                <Heart size={16} fill={fav ? '#fb7185' : 'transparent'} />
              </button>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[0.72rem]" style={{ color: 'var(--muted)' }}>
              <Stars value={p.rating} count={p.rating_count} />
              <span className="inline-flex items-center gap-1"><Eye size={11} /> {p.views}</span>
              <span className="inline-flex items-center gap-1"><Heart size={11} /> {p.favorites_count}</span>
              <span className="inline-flex items-center gap-1"><MapPin size={11} /> {p.region}, {p.district}</span>
              <span>{timeAgo(p.created_at)}</span>
            </div>

            <div className="mt-4 flex flex-wrap items-end gap-2">
              <span className="font-display text-2xl font-extrabold sm:text-3xl">{UZS(p.price)}</span>
              {p.old_price && <span className="text-sm line-through" style={{ color: 'var(--muted)' }}>{UZS(p.old_price)}</span>}
            </div>

            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              <button className="btn btn-primary" onClick={() => (me ? setOrderOpen(true) : navigate('/kirish'))}>
                <ShoppingBag size={15} /> Xarid qilish
              </button>
              <button className="btn btn-ghost" onClick={openChat} disabled={!p.chatAllowed}>
                <MessageSquare size={15} /> Sotuvchi bilan chat
              </button>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2">
              <button className="btn btn-ghost btn-sm" onClick={() => setQrOpen(true)}><QrCode size={13} /> QR</button>
              <button
                className="btn btn-ghost btn-sm"
                onClick={async () => {
                  const url = window.location.href
                  try {
                    if (navigator.share) await navigator.share({ title: p.title, url })
                    else {
                      await navigator.clipboard.writeText(url)
                      push('Havola nusxalandi', 'ok')
                    }
                  } catch {
                    /* cancelled */
                  }
                }}
              >
                <Share2 size={13} /> Ulashish
              </button>
              <button className="btn btn-ghost btn-sm" onClick={() => (me ? setReportOpen(true) : navigate('/kirish'))}><Flag size={13} /> Shikoyat</button>
            </div>
            <div className="mt-3 flex items-center gap-1.5 text-[0.68rem]" style={{ color: 'var(--muted)' }}>
              <Truck size={12} /> {UZS(25000)} dan yetkazib berish · admin tasdiqlagan e’lon
            </div>
          </div>

          {/* seller */}
          <div className="card p-4">
            <div className="flex items-center gap-3">
              <Avatar name={p.seller.name} src={p.seller.avatar} size={42} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <Link to={`/sotuvchi/${p.seller.id}`} className="truncate text-sm font-bold">{p.seller.name}</Link>
                  {p.seller.verified && <BadgeCheck size={14} style={{ color: 'var(--accent-2)' }} />}
                </div>
                <div className="text-[0.68rem]" style={{ color: 'var(--muted)' }}>
                  {p.seller.region} · {p.seller.products} mahsulot · {p.seller.rating || '—'} ★ ({p.seller.reviews} izoh)
                </div>
              </div>
              <Link to={`/sotuvchi/${p.seller.id}`} className="btn btn-ghost btn-sm"><Store size={13} /> Profil</Link>
            </div>
            {p.seller.verified && (
              <div className="mt-3 flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[0.68rem]" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
                <ShieldCheck size={12} /> Admin tomonidan tekshirilgan sotuvchi
              </div>
            )}
          </div>

          {/* delivery */}
          <div className="card p-4 text-xs" style={{ color: 'var(--muted)' }}>
            <div className="mb-2 flex items-center gap-1.5 text-sm font-bold" style={{ color: 'var(--text)' }}><Package size={14} /> Yetkazib berish</div>
            <p className="leading-relaxed">
              Buyurtma bergach sotuvchi tasdiqlaydi, keyin admin yoki sotuvchi holatni yangilab boradi:
              yangi → tasdiqlangan → tayyorlanmoqda → yo‘lda → yetkazilgan. Muammo bo‘lsa bekor qilish mumkin.
            </p>
          </div>
        </div>
      </div>

      {/* price comparison */}
      {compare && compare.offers.length > 1 && (
        <section className="mt-10">
          <SectionHead eyebrow="Narx solishtirish" title="O‘xshash mahsulotlar narxi" note="Turli sotuvchilardagi takliflar — eng arzonini tanlang" />
          <div className="card overflow-x-auto p-0">
            <table className="w-full min-w-[620px] text-left text-xs">
              <thead style={{ background: 'color-mix(in srgb, var(--surface) 70%, transparent)' }}>
                <tr>
                  {['Mahsulot', 'Narx', 'Holati', 'Hudud', 'Sotuvchi', ''].map((h) => <th key={h} className="px-4 py-3 font-semibold" style={{ color: 'var(--muted)' }}>{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {compare.offers.map((o) => (
                  <tr key={o.id} className="border-t" style={o.id === p.id ? { background: 'var(--accent-soft)' } : undefined}>
                    <td className="px-4 py-3">
                      <Link to={`/mahsulot/${o.id}`} className="flex items-center gap-2">
                        {o.image && <img src={o.image} alt="" className="h-8 w-8 rounded-md object-cover" />}
                        <span className="line-clamp-1 max-w-[220px] font-medium">{o.title}</span>
                      </Link>
                    </td>
                    <td className="px-4 py-3 font-bold">{UZS(o.price)}</td>
                    <td className="px-4 py-3">{CONDITIONS[o.condition] ?? o.condition}</td>
                    <td className="px-4 py-3">{o.region}</td>
                    <td className="px-4 py-3">{o.seller_name} {o.seller_verified && <BadgeCheck size={11} className="inline" style={{ color: 'var(--accent-2)' }} />}</td>
                    <td className="px-4 py-3"><Link to={`/mahsulot/${o.id}`} className="btn btn-ghost btn-sm">Ko‘rish</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* reviews */}
      <section className="mt-10 grid gap-4 lg:grid-cols-[1fr_320px]">
        <div>
          <SectionHead eyebrow="Izohlar" title={`Fikrlar (${p.reviews.length})`} />
          <div className="space-y-2">
            {p.reviews.length === 0 && <div className="card px-4 py-8 text-center text-xs" style={{ color: 'var(--muted)' }}>Hozircha izoh yo‘q. Birinchi bo‘lib fikr qoldiring.</div>}
            {p.reviews.map((r) => (
              <div key={r.id} className="card p-4">
                <div className="flex items-center gap-2">
                  <Avatar name={r.user_name} src={r.user_avatar} size={28} />
                  <div className="flex-1">
                    <div className="text-xs font-semibold">{r.user_name}</div>
                    <div className="flex items-center gap-2"><Stars value={r.rating} size={11} /><span className="text-[0.62rem]" style={{ color: 'var(--muted)' }}>{timeAgo(r.created_at)}</span></div>
                  </div>
                  {r.verified_deal ? <span className="badge" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>Tasdiqlangan xarid</span> : null}
                </div>
                {r.text && <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>{r.text}</p>}
              </div>
            ))}
          </div>
        </div>
        <div className="card h-fit p-4">
          <h3 className="text-sm font-bold">Fikr qoldirish</h3>
          {p.canReview ? <ReviewForm productId={p.id} onDone={() => api<Detail>(`/api/products/${p.id}`).then(setP)} /> : (
            <p className="mt-2 text-[0.7rem] leading-relaxed" style={{ color: 'var(--muted)' }}>
              Baho faqat tasdiqlangan savdodan keyin (buyurtma yetkazilganda) yoki sotuvchi chatda javob berganidan keyin ochiladi — bu soxta reytinglarning oldini oladi.
            </p>
          )}
        </div>
      </section>

      {!!similar.length && (
        <section className="mt-10">
          <SectionHead eyebrow="O‘xshash" title="Sizga ham yoqishi mumkin" />
          <div className="product-grid">{similar.map((s) => <ProductCard key={s.id} p={s} />)}</div>
        </section>
      )}

      <OrderModal open={orderOpen} onClose={() => setOrderOpen(false)} product={p} />
      <Modal open={qrOpen} onClose={() => setQrOpen(false)} title="Mahsulot QR kodi">
        <div className="flex flex-col items-center gap-3">
          <img src={`/api/products/${p.id}/qr.svg`} alt="QR kod" className="h-56 w-56 rounded-xl bg-white p-2" />
          <p className="text-center text-[0.72rem]" style={{ color: 'var(--muted)' }}>QR kodni skanerlaganda shu mahsulot sahifasi ochiladi.</p>
          <a href={`/api/products/${p.id}/qr.png`} download className="btn btn-primary btn-sm"><Download size={13} /> PNG yuklab olish</a>
        </div>
      </Modal>
      <ReportModal open={reportOpen} onClose={() => setReportOpen(false)} targetId={p.id} targetType="product" />
    </div>
  )
}

function Spec({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) {
  return (
    <div className="rounded-lg p-2" style={{ background: 'color-mix(in srgb, var(--surface) 60%, transparent)' }}>
      <div className="text-[0.6rem] uppercase tracking-wide" style={{ color: 'var(--muted)' }}>{label}</div>
      <div className="mt-0.5 flex items-center gap-1 font-semibold">{icon}{value}</div>
    </div>
  )
}

function ReviewForm({ productId, onDone }: { productId: string; onDone: () => void }) {
  const { push } = useToast()
  const [rating, setRating] = useState(5)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <form
      className="mt-3 space-y-2"
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        try {
          await api(`/api/products/${productId}/reviews`, { body: { rating, text } })
          push('Fikringiz saqlandi. Rahmat!', 'ok')
          setText('')
          onDone()
        } catch (err) {
          push((err as Error).message, 'err')
        } finally {
          setBusy(false)
        }
      }}
    >
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button type="button" key={n} onClick={() => setRating(n)} aria-label={`${n} yulduz`} className="text-lg" style={{ color: n <= rating ? '#fbbf24' : 'var(--border-strong)' }}>★</button>
        ))}
      </div>
      <textarea className="textarea text-xs" placeholder="Tajribangiz haqida yozing…" value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} />
      <button className="btn btn-primary btn-sm w-full" disabled={busy}>{busy ? 'Saqlanmoqda…' : 'Yuborish'}</button>
    </form>
  )
}

function OrderModal({ open, onClose, product }: { open: boolean; onClose: () => void; product: Detail }) {
  const { me } = useAuth()
  const { push } = useToast()
  const [form, setForm] = useState({ region: me?.region ?? 'Toshkent', district: me?.district ?? '', address: '', phone: me?.phone ?? '', comment: '' })
  const [qty, setQty] = useState(1)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<{ code: string } | null>(null)
  const fee = 25000

  useEffect(() => {
    if (open && me) setForm((f) => ({ ...f, region: me.region || f.region, district: me.district || f.district, phone: me.phone || f.phone }))
    if (!open) setDone(null)
  }, [open, me])

  return (
    <Modal open={open} onClose={onClose} title="Buyurtma berish">
      {done ? (
        <div className="space-y-3 text-center">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-full" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}><ShoppingBag size={22} /></div>
          <div className="font-display text-lg font-bold">Buyurtma qabul qilindi</div>
          <p className="text-sm" style={{ color: 'var(--muted)' }}>Kod: <b>#{done.code}</b>. Sotuvchi tasdiqlagach holat yangilanadi.</p>
          <div className="flex justify-center gap-2">
            <Link to="/buyurtmalar" className="btn btn-primary btn-sm">Buyurtmalarim</Link>
            <button className="btn btn-ghost btn-sm" onClick={onClose}>Yopish</button>
          </div>
        </div>
      ) : (
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault()
            setBusy(true)
            try {
              const res = await api<{ order: { code: string } }>('/api/orders', { body: { productId: product.id, qty, ...form } })
              setDone(res.order)
              push('Buyurtma yaratildi', 'ok')
            } catch (err) {
              push((err as Error).message, 'err')
            } finally {
              setBusy(false)
            }
          }}
        >
          <div className="flex items-center gap-2 rounded-xl border p-2.5">
            {product.image && <img src={product.image} alt="" className="h-10 w-10 rounded-lg object-cover" />}
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold">{product.title}</div>
              <div className="text-[0.7rem]" style={{ color: 'var(--muted)' }}>{UZS(product.price)} × {qty}</div>
            </div>
            <div className="flex items-center gap-1">
              <button type="button" className="icon-btn h-7 w-7" onClick={() => setQty((q) => Math.max(1, q - 1))}>−</button>
              <span className="w-6 text-center text-xs font-bold">{qty}</span>
              <button type="button" className="icon-btn h-7 w-7" onClick={() => setQty((q) => Math.min(20, q + 1))}>+</button>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Viloyat" required>
              <select className="select text-xs" value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })}>
                {REGIONS.map((r) => <option key={r}>{r}</option>)}
              </select>
            </Field>
            <Field label="Tuman" required>
              <input className="input text-xs" value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} placeholder="Chilonzor" required minLength={2} />
            </Field>
          </div>
          <Field label="Manzil" required>
            <input className="input text-xs" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Ko‘cha, uy, xonadon" required minLength={5} />
          </Field>
          <Field label="Telefon" required>
            <input className="input text-xs" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+998 90 123 45 67" required />
          </Field>
          <Field label="Izoh">
            <textarea className="textarea text-xs" value={form.comment} onChange={(e) => setForm({ ...form, comment: e.target.value })} maxLength={500} />
          </Field>
          <div className="space-y-1 rounded-xl p-3 text-xs" style={{ background: 'color-mix(in srgb, var(--surface) 60%, transparent)' }}>
            <Row label="Mahsulot" value={UZS(product.price * qty)} />
            <Row label="Yetkazib berish" value={UZS(fee)} />
            <Row label="Jami" value={UZS(product.price * qty + fee)} bold />
          </div>
          <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Yuborilmoqda…' : 'Buyurtmani tasdiqlash'}</button>
          <p className="text-center text-[0.62rem]" style={{ color: 'var(--muted)' }}>To‘lov yetkazib berishda naqd yoki kelishuv bo‘yicha amalga oshiriladi.</p>
        </form>
      )}
    </Modal>
  )
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className="flex justify-between" style={{ color: bold ? 'var(--text)' : 'var(--muted)', fontWeight: bold ? 700 : 400 }}>
      <span>{label}</span><span>{value}</span>
    </div>
  )
}

function ReportModal({ open, onClose, targetId, targetType }: { open: boolean; onClose: () => void; targetId: string; targetType: string }) {
  const { push } = useToast()
  const [reason, setReason] = useState('Shubhali e’lon')
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <Modal open={open} onClose={onClose} title="Shikoyat yuborish">
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault()
          setBusy(true)
          try {
            await api('/api/reports', { body: { target_type: targetType, target_id: targetId, reason, text } })
            push('Shikoyat admin ko‘rib chiqishiga yuborildi', 'ok')
            onClose()
            setText('')
          } catch (err) {
            push((err as Error).message, 'err')
          } finally {
            setBusy(false)
          }
        }}
      >
        <Field label="Sabab" required>
          <select className="select text-xs" value={reason} onChange={(e) => setReason(e.target.value)}>
            {['Shubhali e’lon', 'Firibgar sotuvchi', 'Noto‘g‘ri narx', 'Taqrorlangan e’lon', 'Nomaqbul kontent', 'Boshqa'].map((r) => <option key={r}>{r}</option>)}
          </select>
        </Field>
        <Field label="Qo‘shimcha izoh">
          <textarea className="textarea text-xs" value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} />
        </Field>
        <ToastInline kind="ok">Shikoyatlar admin panelida ko‘rib chiqiladi. Yolg‘on shikoyat hisobingizga ta’sir qilishi mumkin.</ToastInline>
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Yuborilmoqda…' : 'Yuborish'}</button>
      </form>
    </Modal>
  )
}
