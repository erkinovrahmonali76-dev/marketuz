import { AnimatePresence, motion } from 'framer-motion'
import { BarChart3, Edit3, Eye, Heart, Package, PlusCircle, Trash2, TrendingUp, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { PRODUCT_STATUS, timeAgo, UZS } from '../lib/format'
import { Link, navigate } from '../lib/router'
import { useAuth, useToast } from '../lib/store'
import { Empty, Field, Loading, Pill, SectionHead, Stat, ToastInline } from '../components/ui'

type MyProduct = {
  id: string; title: string; price: number; status: string; views: number; favorites_count: number;
  created_at: string; image: string | null; image_count: number; reject_reason: string | null;
  description: string; category_name: string; category_id: string; region: string; district: string
  condition: string; brand: string | null; weight_g: number; old_price: number | null
}

export default function SellerDashboard() {
  const { me, loading } = useAuth()
  const { push } = useToast()
  const [status, setStatus] = useState('all')
  const [items, setItems] = useState<MyProduct[] | null>(null)
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [stats, setStats] = useState<{ stats: any; chart: { day: string; views: number }[] } | null>(null)
  const [editing, setEditing] = useState<MyProduct | null>(null)

  const load = () => {
    api<{ items: MyProduct[]; counts: Record<string, number> }>(`/api/my/products?status=${status}`)
      .then((d) => { setItems(d.items); setCounts(d.counts || {}) })
      .catch(() => setItems([]))
  }

  useEffect(() => {
    if (!me) return
    load()
    api<{ stats: any; chart: { day: string; views: number }[] }>('/api/my/stats').then(setStats).catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me, status])

  if (loading) return <Loading />
  if (!me) { navigate('/kirish?next=/kabinet/sotuvchi'); return null }
  if (me.role === 'buyer') {
    return <div className="mx-auto max-w-lg px-4 py-16"><Empty title="Sotuvchi hisobi kerak" note="Bu bo‘lim faqat sotuvchilar uchun." action={<Link to="/royxatdan-otish?role=seller" className="btn btn-primary btn-sm">Sotuvchi bo‘lish</Link>} /></div>
  }

  const remove = async (p: MyProduct) => {
    if (!confirm(`«${p.title}» o‘chirilsinmi? Bu amalni qaytarib bo‘lmaydi.`)) return
    try {
      await api(`/api/products/${p.id}`, { method: 'DELETE' })
      push('Mahsulot o‘chirildi', 'ok')
      load()
    } catch (err) {
      push((err as Error).message, 'err')
    }
  }

  const s = stats?.stats ?? {}
  const max = Math.max(1, ...(stats?.chart ?? []).map((c) => c.views))

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <SectionHead
        eyebrow="Sotuvchi kabineti"
        title="Mening do‘konim"
        note={`${me.shop?.shop_name || me.name} · ${me.verified ? 'Ishonchli sotuvchi' : 'Tasdiqlash kutilmoqda'}`}
        action={<Link to="/sotish" className="btn btn-primary btn-sm"><PlusCircle size={14} /> Yangi mahsulot</Link>}
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Faol mahsulot" value={s.products ?? 0} icon={<Package size={14} />} />
        <Stat label="Umumiy ko‘rishlar" value={s.views ?? 0} icon={<Eye size={14} />} />
        <Stat label="Sevimlilarga qo‘shilish" value={s.favorites ?? 0} icon={<Heart size={14} />} />
        <Stat label="Savdo (yetkazilgan)" value={UZS(s.revenue ?? 0)} note={`${s.orders ?? 0} buyurtma`} icon={<TrendingUp size={14} />} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div>
          <div className="mb-3 flex gap-1.5 overflow-x-auto no-scrollbar">
            {[
              ['all', 'Barchasi', counts.total],
              ['approved', 'Tasdiqlangan', counts.approved],
              ['pending', 'Kutilmoqda', counts.pending],
              ['rejected', 'Rad etilgan', counts.rejected],
              ['hidden', 'Yashirilgan', counts.hidden],
            ].map(([k, label, count]) => (
              <button key={String(k)} className={`chip ${status === k ? 'chip-active' : ''}`} onClick={() => setStatus(String(k))}>
                {label} {Number(count ?? 0) > 0 && <span className="opacity-70">{count}</span>}
              </button>
            ))}
          </div>

          {!items ? <Loading /> : items.length === 0 ? (
            <Empty title="Mahsulot yo‘q" note="Birinchi e’loningizni joylashtiring — AI tavsif yozishda yordam beradi." action={<Link to="/sotish" className="btn btn-primary btn-sm">Mahsulot joylashtirish</Link>} />
          ) : (
            <div className="space-y-2">
              {items.map((p) => (
                <div key={p.id} className="card flex flex-wrap items-center gap-3 p-3">
                  {p.image ? <img src={p.image} alt="" className="h-14 w-14 rounded-lg object-cover" /> : <span className="grid h-14 w-14 place-items-center rounded-lg" style={{ background: 'var(--accent-soft)' }}><Package size={16} /></span>}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link to={`/mahsulot/${p.id}`} className="truncate text-xs font-bold">{p.title}</Link>
                      <Pill value={p.status} label={PRODUCT_STATUS[p.status] ?? p.status} />
                      <span className="text-[0.6rem]" style={{ color: 'var(--muted)' }}>{timeAgo(p.created_at)}</span>
                    </div>
                    <div className="mt-0.5 text-[0.68rem]" style={{ color: 'var(--muted)' }}>
                      {UZS(p.price)} · {p.category_name} · {p.views} ko‘rish · {p.favorites_count} sevimli · {p.image_count} rasm
                    </div>
                    {p.reject_reason && <div className="mt-1 text-[0.65rem]" style={{ color: 'var(--danger)' }}>Sabab: {p.reject_reason}</div>}
                  </div>
                  <div className="flex gap-1.5">
                    <button className="btn btn-ghost btn-sm" onClick={() => setEditing(p)}><Edit3 size={12} /> Tahrirlash</button>
                    <button className="btn btn-danger btn-sm" onClick={() => remove(p)}><Trash2 size={12} /></button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-3">
          <div className="card p-4">
            <div className="mb-2 flex items-center gap-1.5 text-sm font-bold"><BarChart3 size={14} /> Kunlik ko‘rishlar</div>
            {stats?.chart?.length ? (
              <div className="flex h-28 items-end gap-1">
                {stats.chart.map((c) => (
                  <div key={c.day} className="flex-1 rounded-t" title={`${c.day}: ${c.views}`} style={{ height: `${Math.max(4, (c.views / max) * 100)}%`, background: 'linear-gradient(to top, var(--accent), var(--accent-2))' }} />
                ))}
              </div>
            ) : <div className="text-[0.7rem]" style={{ color: 'var(--muted)' }}>Ma’lumot yo‘q</div>}
            <div className="mt-1 flex justify-between text-[0.6rem]" style={{ color: 'var(--muted)' }}>
              <span>{stats?.chart?.[0]?.day ?? ''}</span><span>{stats?.chart?.[stats.chart.length - 1]?.day ?? ''}</span>
            </div>
          </div>
          <div className="card p-4">
            <div className="text-sm font-bold">Reyting</div>
            <div className="mt-1 font-display text-2xl font-extrabold">{Number(s.rating ?? 0).toFixed(1)} ★</div>
            <div className="text-[0.68rem]" style={{ color: 'var(--muted)' }}>{s.reviews ?? 0} izoh asosida</div>
            <div className="mt-2 text-[0.65rem]" style={{ color: 'var(--muted)' }}>
              Izohlar faqat tasdiqlangan savdo yoki chatdagi javobdan keyin qoldiriladi.
            </div>
          </div>
          <div className="card p-4 text-[0.7rem]" style={{ color: 'var(--muted)' }}>
            <div className="mb-1 text-sm font-bold" style={{ color: 'var(--text)' }}>Ariza holati</div>
            <div className="flex justify-between"><span>Kutilmoqda</span><b style={{ color: 'var(--warn)' }}>{counts.pending ?? 0}</b></div>
            <div className="flex justify-between"><span>Rad etilgan</span><b style={{ color: 'var(--danger)' }}>{counts.rejected ?? 0}</b></div>
            <div className="mt-2">Tahrirlashdan keyin mahsulot qayta admin tekshiruviga yuboriladi.</div>
          </div>
        </div>
      </div>

      <AnimatePresence>{editing && <EditProduct product={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load() }} />}</AnimatePresence>
    </div>
  )
}

function EditProduct({ product, onClose, onSaved }: { product: MyProduct; onClose: () => void; onSaved: () => void }) {
  const { push } = useToast()
  const [title, setTitle] = useState(product.title)
  const [price, setPrice] = useState(String(product.price))
  const [description, setDescription] = useState(product.description ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await api(`/api/products/${product.id}`, { method: 'PATCH', body: { title, price: Number(price), description, categoryId: product.category_id, condition: product.condition, region: product.region, district: product.district, weight: product.weight_g, weightUnit: 'g', brand: product.brand, phone: '998900000000' } })
      push('Yangilandi — admin qayta tekshiradi', 'ok')
      onSaved()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <motion.div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.form onSubmit={save} className="panel-solid w-full max-w-lg space-y-3 rounded-2xl p-5" initial={{ y: 20 }} animate={{ y: 0 }} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-bold">Mahsulotni tahrirlash</h3>
          <button type="button" onClick={onClose} className="icon-btn h-7 w-7"><X size={13} /></button>
        </div>
        <Field label="Nomi" required><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} minLength={4} required /></Field>
        <Field label="Narx (so‘m)" required><input className="input" value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, ''))} required /></Field>
        <Field label="Tavsif" required><textarea className="textarea" value={description} onChange={(e) => setDescription(e.target.value)} minLength={20} required /></Field>
        {error && <ToastInline kind="err">{error}</ToastInline>}
        <ToastInline kind="ok">Saqlangach mahsulot «Kutilmoqda» holatiga qaytadi va Telegram orqali adminga qayta yuboriladi.</ToastInline>
        <div className="flex gap-2">
          <button className="btn btn-primary flex-1" disabled={busy}>{busy ? 'Saqlanmoqda…' : 'Saqlash'}</button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>Bekor</button>
        </div>
      </motion.form>
    </motion.div>
  )
}
