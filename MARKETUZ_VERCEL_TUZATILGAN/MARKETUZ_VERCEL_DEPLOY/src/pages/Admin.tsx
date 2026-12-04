import {
  Activity, AlertTriangle, BadgeCheck, BarChart3, Bell, Bot, Boxes, CheckCircle2, Copy, CreditCard, Eye,
  LayoutDashboard, MessageSquare, Package, Plus, Radio, RefreshCw, Search, Send, Settings as SettingsIcon,
  Shield, ShoppingBag, Store, Tags, Trash2, Users, XCircle, Zap,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { dateShort, ORDER_STATUS, PRODUCT_STATUS, timeAgo, UZS } from '../lib/format'
import { Link, navigate, usePath } from '../lib/router'
import { useAuth, useToast } from '../lib/store'
import { Empty, Field, Loading, Modal, Pill, Stat } from '../components/ui'

type Section =
  | 'dashboard' | 'products' | 'applications' | 'reports' | 'reviews' | 'sellers' | 'buyers' | 'orders' | 'chats'
  | 'categories' | 'banners' | 'discounts' | 'broadcast' | 'settings' | 'admins' | 'audit' | 'integrations'

type NavItem = { key: Section; label: string; icon: React.ReactNode }

const GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: 'Asosiy',
    items: [{ key: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard size={15} /> }],
  },
  {
    label: 'Moderatsiya',
    items: [
      { key: 'applications', label: 'Arizalar', icon: <Boxes size={15} /> },
      { key: 'products', label: 'Mahsulotlar', icon: <Package size={15} /> },
      { key: 'reports', label: 'Shikoyatlar', icon: <AlertTriangle size={15} /> },
      { key: 'reviews', label: 'Izohlar', icon: <MessageSquare size={15} /> },
    ],
  },
  {
    label: 'Foydalanuvchilar',
    items: [
      { key: 'sellers', label: 'Sotuvchilar', icon: <Store size={15} /> },
      { key: 'buyers', label: 'Xaridorlar', icon: <Users size={15} /> },
      { key: 'orders', label: 'Buyurtmalar', icon: <ShoppingBag size={15} /> },
      { key: 'chats', label: 'Chatlar', icon: <Radio size={15} /> },
    ],
  },
  {
    label: 'Kontent',
    items: [
      { key: 'categories', label: 'Kategoriyalar', icon: <Tags size={15} /> },
      { key: 'banners', label: 'Bannerlar', icon: <Activity size={15} /> },
      { key: 'discounts', label: 'Chegirmalar', icon: <CreditCard size={15} /> },
    ],
  },
  {
    label: 'Tizim',
    items: [
      { key: 'broadcast', label: 'Bildirishnoma', icon: <Bell size={15} /> },
      { key: 'settings', label: 'Sozlamalar', icon: <SettingsIcon size={15} /> },
      { key: 'admins', label: 'Adminlar', icon: <Shield size={15} /> },
      { key: 'audit', label: 'Audit log', icon: <BarChart3 size={15} /> },
      { key: 'integrations', label: 'Integratsiyalar', icon: <Zap size={15} /> },
    ],
  },
]

const ALL_SECTIONS = GROUPS.flatMap((g) => g.items)

export default function Admin() {
  const { me, loading } = useAuth()
  const { path } = usePath()
  const section = (path.split('/')[2] || 'dashboard') as Section
  const [overview, setOverview] = useState<any>(null)

  const loadOverview = () => {
    api<any>('/api/admin/overview').then(setOverview).catch(() => {})
  }
  useEffect(() => {
    if (me?.role === 'admin') loadOverview()
  }, [me?.id])

  if (loading) return <Loading />
  if (!me) { navigate('/kirish?next=/admin'); return null }
  if (me.role !== 'admin') {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <Empty title="Ruxsat yo‘q" note="Bu bo‘lim faqat administratorlar uchun." action={<Link to="/" className="btn btn-primary btn-sm">Bosh sahifa</Link>} />
      </div>
    )
  }

  const badge = (key: Section): number => {
    if (!overview) return 0
    if (key === 'applications') return Number(overview.kpi?.applications ?? 0)
    if (key === 'products') return Number(overview.kpi?.pending ?? 0)
    if (key === 'reports') return Number(overview.kpi?.open_reports ?? 0)
    return 0
  }

  const current = ALL_SECTIONS.find((s) => s.key === section) ?? ALL_SECTIONS[0]

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="mb-1 text-[0.7rem] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--accent)' }}>Administrator</div>
          <h1 className="font-display text-xl font-bold sm:text-2xl">{current.label}</h1>
          <p className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>{me.name} · barcha muhim harakatlar audit logga yoziladi</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!!badge('applications') && (
            <Link to="/admin/applications" className="badge" style={{ background: 'color-mix(in srgb, var(--warn) 16%, transparent)', color: 'var(--warn)' }}>
              {badge('applications')} yangi ariza
            </Link>
          )}
          {!!badge('reports') && (
            <Link to="/admin/reports" className="badge" style={{ background: 'color-mix(in srgb, var(--danger) 14%, transparent)', color: 'var(--danger)' }}>
              {badge('reports')} shikoyat
            </Link>
          )}
          <a href="/" target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm"><Eye size={13} /> Saytni ko‘rish</a>
          <button className="btn btn-ghost btn-sm" onClick={loadOverview}><RefreshCw size={13} /> Yangilash</button>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[236px_1fr]">
        <aside className="scroll-x lg:sticky lg:top-20 lg:flex lg:h-fit lg:flex-col lg:overflow-visible">
          {GROUPS.map((group) => (
            <div key={group.label} className="lg:mb-3">
              <div className="hidden px-3 pb-1 text-[0.58rem] font-semibold uppercase tracking-[0.16em] lg:block" style={{ color: 'var(--muted)' }}>{group.label}</div>
              <div className="flex gap-1 lg:flex-col lg:gap-0.5">
                {group.items.map((item) => {
                  const active = section === item.key
                  const count = badge(item.key)
                  return (
                    <Link
                      key={item.key}
                      to={`/admin/${item.key}`}
                      className="flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs transition-colors lg:w-full"
                      style={active
                        ? { background: 'var(--accent-soft)', color: 'var(--accent)', fontWeight: 600 }
                        : { color: 'var(--muted)', fontWeight: 500 }}
                    >
                      {item.icon}
                      <span>{item.label}</span>
                      {!!count && (
                        <span className="ml-auto rounded-full px-1.5 py-0.5 text-[0.58rem] font-bold" style={{ background: 'color-mix(in srgb, var(--warn) 20%, transparent)', color: 'var(--warn)' }}>{count}</span>
                      )}
                    </Link>
                  )
                })}
              </div>
            </div>
          ))}
        </aside>

        <div className="min-w-0">
          {section === 'dashboard' && <Dashboard overview={overview} reload={loadOverview} />}
          {section === 'products' && <Products onChange={loadOverview} />}
          {section === 'applications' && <Applications overview={overview} onChange={loadOverview} />}
          {section === 'reports' && <Reports onChange={loadOverview} />}
          {section === 'reviews' && <Reviews />}
          {section === 'sellers' && <UsersSection role="seller" onChange={loadOverview} />}
          {section === 'buyers' && <UsersSection role="buyer" onChange={loadOverview} />}
          {section === 'orders' && <OrdersAdmin />}
          {section === 'chats' && <ChatsAdmin />}
          {section === 'categories' && <Categories onChange={loadOverview} />}
          {section === 'banners' && <Banners />}
          {section === 'discounts' && <Discounts />}
          {section === 'broadcast' && <Broadcast total={Number(overview?.kpi?.users ?? 0)} />}
          {section === 'settings' && <Settings />}
          {section === 'admins' && <Admins />}
          {section === 'audit' && <AuditLog />}
          {section === 'integrations' && <Integrations />}
        </div>
      </div>
    </div>
  )
}

/* ── helpers ────────────────────────────────────────────────────────── */

function useLoad<T>(url: string, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState('')
  const load = () => api<T>(url).then((d) => { setData(d); setError('') }).catch((e) => setError(e.message))
  useEffect(() => { load() }, deps)
  return { data, error, reload: load }
}

function useDebounced<T>(value: T, delay = 350) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  return debounced
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <button type="button" onClick={onChange} className="flex items-center gap-2 text-xs" aria-pressed={checked}>
      <span className="relative h-5 w-9 rounded-full transition-colors" style={{ background: checked ? 'var(--accent)' : 'var(--border-strong)' }}>
        <span className="absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all" style={{ left: checked ? 18 : 2 }} />
      </span>
      <span>{label}</span>
    </button>
  )
}

function FilterChips({ value, options, onChange }: { value: string; options: { key: string; label: string; count?: number }[]; onChange: (v: string) => void }) {
  return (
    <div className="scroll-x flex gap-1.5">
      {options.map((o) => (
        <button key={o.key} className={`chip shrink-0 ${value === o.key ? 'chip-active' : ''}`} onClick={() => onChange(o.key)}>
          {o.label}
          {o.count !== undefined && <span className="ml-1 opacity-70">{o.count}</span>}
        </button>
      ))}
    </div>
  )
}

/* ── dashboard ──────────────────────────────────────────────────────── */

function Dashboard({ overview, reload }: { overview: any; reload: () => void }) {
  const { push } = useToast()
  const { data: queue, reload: reloadQueue } = useLoad<any>('/api/admin/applications?status=pending')
  if (!overview) return <Loading />
  const { kpi, today, month, series, categories, topProducts, regions, recent } = overview
  const maxVisit = Math.max(1, ...series.map((s: any) => s.visits))
  const viewsTotal = series.reduce((a: number, s: any) => a + s.views, 0)
  const visitsTotal = series.reduce((a: number, s: any) => a + s.visits, 0)

  const decide = async (id: string, action: 'approve' | 'reject') => {
    let reason = ''
    if (action === 'reject') {
      reason = prompt('Rad etish sababini yozing:') || ''
      if (reason.trim().length < 3) return
    }
    try {
      await api(`/api/admin/products/${id}/decision`, { body: { action, reason } })
      push(action === 'approve' ? 'Tasdiqlandi' : 'Rad etildi', 'ok')
      reloadQueue(); reload()
    } catch (e) { push((e as Error).message, 'err') }
  }

  const pending = (queue?.items ?? []).slice(0, 5)

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <Stat label="Foydalanuvchilar" value={kpi.users} note={`${kpi.sellers} sotuvchi · ${kpi.buyers} xaridor`} icon={<Users size={14} />} />
        <Stat label="Mahsulotlar" value={kpi.products} note={`${kpi.approved} tasdiqlangan · ${kpi.pending} kutmoqda`} icon={<Package size={14} />} />
        <Stat label="Yangi arizalar" value={kpi.applications} note="ko‘rib chiqish kutilmoqda" icon={<Boxes size={14} />} />
        <Stat label="Ochiq shikoyat" value={kpi.open_reports} note={`${kpi.messages} chat xabari`} icon={<AlertTriangle size={14} />} />
      </div>
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <Stat label="Bugun ro‘yxatdan" value={today.signups} note={`${today.products} yangi e’lon`} />
        <Stat label="Bugungi buyurtma" value={today.orders} note={`bugun ${today.visits} tashrif`} />
        <Stat label="Oylik savdo" value={UZS(month.revenue)} note={`${month.orders} buyurtma`} />
        <Stat label="Jami ko‘rishlar" value={kpi.views} note="barcha mahsulotlar" />
      </div>

      <div className="grid gap-3 lg:grid-cols-[1.5fr_1fr]">
        <div className="card p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold">Tashriflar va ko‘rishlar · 14 kun</h3>
            <div className="flex items-center gap-3 text-[0.62rem]" style={{ color: 'var(--muted)' }}>
              <span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-sm" style={{ background: 'var(--accent)' }} /> {visitsTotal} tashrif</span>
              <span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-sm" style={{ background: 'rgba(34,211,238,.7)' }} /> {viewsTotal} ko‘rish</span>
            </div>
          </div>
          <div className="flex h-40 items-end gap-1.5">
            {series.map((s: any) => (
              <div key={s.day} className="group relative flex flex-1 flex-col items-center gap-1">
                <div className="relative flex w-full flex-1 items-end">
                  <div className="w-full rounded-t" style={{ height: `${(s.visits / maxVisit) * 100}%`, background: 'linear-gradient(to top, var(--accent), color-mix(in srgb, var(--accent-2) 70%, transparent))', minHeight: 3 }} />
                  <div className="absolute bottom-0 left-0 w-full rounded-t" style={{ height: `${(s.views / maxVisit) * 100}%`, background: 'rgba(34,211,238,.35)' }} />
                </div>
                <span className="text-[0.5rem]" style={{ color: 'var(--muted)' }}>{dateShort(s.day).split(' ')[0]}</span>
                <span className="pointer-events-none absolute -top-8 z-10 hidden whitespace-nowrap rounded bg-black/85 px-2 py-1 text-[0.6rem] text-white group-hover:block">{s.visits} tashrif · {s.views} ko‘rish</span>
              </div>
            ))}
          </div>
        </div>
        <div className="card p-4">
          <h3 className="mb-3 text-sm font-bold">Tezkor amallar</h3>
          <div className="grid grid-cols-2 gap-2">
            {[
              { to: '/admin/applications', label: 'Arizalar', icon: <Boxes size={15} />, note: `${kpi.applications} kutmoqda` },
              { to: '/admin/products', label: 'Mahsulotlar', icon: <Package size={15} />, note: `${kpi.pending} tasdiqlash` },
              { to: '/admin/integrations', label: 'Telegram', icon: <Bot size={15} />, note: 'botni ulash' },
              { to: '/admin/broadcast', label: 'Xabar yuborish', icon: <Bell size={15} />, note: `${kpi.users} obunachi` },
            ].map((q) => (
              <Link key={q.to} to={q.to} className="rounded-xl border p-2.5 transition-colors hover:border-[var(--accent)]">
                <div className="mb-1" style={{ color: 'var(--accent)' }}>{q.icon}</div>
                <div className="text-[0.72rem] font-semibold">{q.label}</div>
                <div className="text-[0.6rem]" style={{ color: 'var(--muted)' }}>{q.note}</div>
              </Link>
            ))}
          </div>
        </div>
      </div>

      <div className="card p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold">Moderatsiya navbati</h3>
          <Link to="/admin/applications" className="text-[0.68rem] font-semibold" style={{ color: 'var(--accent)' }}>Barchasi →</Link>
        </div>
        {!queue ? <Loading label="Yuklanmoqda…" /> : pending.length === 0 ? (
          <div className="flex items-center gap-2 py-4 text-xs" style={{ color: 'var(--muted)' }}><CheckCircle2 size={15} style={{ color: 'var(--success)' }} /> Navbat bo‘sh — barcha arizalar ko‘rib chiqilgan.</div>
        ) : (
          <div className="space-y-2">
            {pending.map((a: any) => (
              <div key={a.id} className="flex flex-wrap items-center gap-2 rounded-xl border p-2">
                {a.image ? <img src={a.image} alt="" className="h-10 w-10 rounded-lg object-cover" /> : <span className="h-10 w-10 rounded-lg" style={{ background: 'var(--accent-soft)' }} />}
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-semibold">{a.title}</div>
                  <div className="text-[0.62rem]" style={{ color: 'var(--muted)' }}>{a.seller_name} · {UZS(a.price)} · {a.region} · {timeAgo(a.created_at)}</div>
                </div>
                <div className="flex gap-1">
                  <button className="btn btn-ghost btn-sm" onClick={() => decide(a.product_id, 'approve')}><CheckCircle2 size={12} /> Tasdiq</button>
                  <button className="btn btn-danger btn-sm" onClick={() => decide(a.product_id, 'reject')}><XCircle size={12} /></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <div className="card p-4">
          <h3 className="mb-3 text-sm font-bold">Kategoriyalar bo‘yicha</h3>
          <div className="space-y-1.5">
            {categories.slice(0, 8).map((c: any) => {
              const max = Math.max(1, ...categories.map((x: any) => x.products))
              return (
                <div key={c.name} className="flex items-center gap-2 text-[0.7rem]">
                  <span className="w-24 truncate">{c.name}</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full" style={{ background: 'var(--border)' }}>
                    <div className="h-full rounded-full" style={{ width: `${(c.products / max) * 100}%`, background: c.color }} />
                  </div>
                  <span className="w-6 text-right" style={{ color: 'var(--muted)' }}>{c.products}</span>
                </div>
              )
            })}
          </div>
        </div>
        <div className="card p-4">
          <h3 className="mb-3 text-sm font-bold">Eng ko‘p ko‘rilgan</h3>
          <div className="space-y-1.5">
            {topProducts.map((p: any) => (
              <Link key={p.id} to={`/mahsulot/${p.id}`} className="flex items-center justify-between gap-2 text-[0.7rem]">
                <span className="truncate">{p.title}</span>
                <span style={{ color: 'var(--muted)' }}>{p.views} 👁 · {UZS(p.price)}</span>
              </Link>
            ))}
            {!topProducts.length && <div className="text-xs" style={{ color: 'var(--muted)' }}>Ma’lumot yo‘q</div>}
          </div>
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <div className="card p-4">
          <h3 className="mb-3 text-sm font-bold">Hududlar</h3>
          <div className="grid grid-cols-2 gap-1.5 text-[0.7rem]">
            {regions.map((r: any) => (
              <div key={r.region} className="flex justify-between rounded-lg border px-2 py-1.5"><span>{r.region}</span><span style={{ color: 'var(--muted)' }}>{r.products}</span></div>
            ))}
          </div>
        </div>
        <div className="card p-4">
          <h3 className="mb-3 text-sm font-bold">So‘nggi e’lonlar</h3>
          <div className="space-y-1.5">
            {recent.map((p: any) => (
              <div key={p.id} className="flex items-center justify-between gap-2 text-[0.7rem]">
                <span className="truncate">{p.title}</span>
                <Pill value={p.status} label={PRODUCT_STATUS[p.status]} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

/* ── products ───────────────────────────────────────────────────────── */

function Products({ onChange }: { onChange: () => void }) {
  const { push } = useToast()
  const [status, setStatus] = useState('pending')
  const [q, setQ] = useState('')
  const query = useDebounced(q)
  const { data, reload } = useLoad<any>(`/api/admin/products?status=${status}&q=${encodeURIComponent(query)}`, [status, query])
  const [edit, setEdit] = useState<any>(null)
  const [selected, setSelected] = useState<string[]>([])
  const { data: cats } = useLoad<any>('/api/admin/categories')

  const refresh = () => { reload(); onChange() }
  const decide = async (id: string, action: string) => {
    let reason = ''
    if (action === 'reject') {
      reason = prompt('Rad etish sababini yozing:') || ''
      if (reason.trim().length < 3) return
    }
    try {
      await api(`/api/admin/products/${id}/decision`, { body: { action, reason } })
      push('Bajarildi', 'ok')
      refresh()
    } catch (e) { push((e as Error).message, 'err') }
  }
  const remove = async (id: string) => {
    if (!confirm('Mahsulot butunlay o‘chirilsinmi?')) return
    await api(`/api/admin/products/${id}`, { method: 'DELETE' }).then(() => { push('O‘chirildi', 'ok'); refresh() }).catch((e) => push(e.message, 'err'))
  }
  const bulk = async (action: 'approve' | 'reject' | 'hide') => {
    if (!selected.length) return
    let reason = ''
    if (action === 'reject') {
      reason = prompt('Ommaviy rad etish sababi:') || ''
      if (reason.trim().length < 3) return
    }
    try {
      const r = await api<any>('/api/admin/products/bulk-decision', { body: { ids: selected, action, reason } })
      push(`${r.done} ta mahsulot yangilandi`, 'ok')
      setSelected([])
      refresh()
    } catch (e) { push((e as Error).message, 'err') }
  }

  const items = data?.items ?? []
  const allSelected = items.length > 0 && selected.length === items.length

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[180px] flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
          <input className="input h-9 py-0 pl-9 text-xs" placeholder="Nomi yoki sotuvchi bo‘yicha qidirish…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="select h-9 w-auto py-0 text-xs" value={status} onChange={(e) => { setStatus(e.target.value); setSelected([]) }}>
          <option value="all">Barchasi</option>
          {Object.entries(PRODUCT_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>

      {selected.length > 0 && (
        <div className="card flex flex-wrap items-center gap-2 p-2.5 text-xs" style={{ borderColor: 'var(--accent)' }}>
          <span className="font-semibold">{selected.length} ta tanlandi</span>
          <div className="ml-auto flex flex-wrap gap-1">
            <button className="btn btn-ghost btn-sm" onClick={() => bulk('approve')}><CheckCircle2 size={12} /> Tasdiqlash</button>
            <button className="btn btn-ghost btn-sm" onClick={() => bulk('hide')}>Yashirish</button>
            <button className="btn btn-danger btn-sm" onClick={() => bulk('reject')}>Rad etish</button>
            <button className="btn btn-ghost btn-sm" onClick={() => setSelected([])}>Bekor qilish</button>
          </div>
        </div>
      )}

      {!data ? <Loading /> : items.length === 0 ? <Empty title="Mahsulot topilmadi" note="Filtrni o‘zgartirib ko‘ring." /> : (
        <div className="space-y-2">
          <label className="flex items-center gap-2 px-1 text-[0.65rem]" style={{ color: 'var(--muted)' }}>
            <input
              type="checkbox"
              checked={allSelected}
              onChange={() => setSelected(allSelected ? [] : items.map((p: any) => p.id))}
            />
            Barchasini tanlash
          </label>
          {items.map((p: any) => (
            <div key={p.id} className="card flex flex-wrap items-center gap-3 p-3">
              <input
                type="checkbox"
                checked={selected.includes(p.id)}
                onChange={() => setSelected((s) => s.includes(p.id) ? s.filter((x) => x !== p.id) : [...s, p.id])}
              />
              {p.image ? <img src={p.image} alt="" className="h-12 w-12 rounded-lg object-cover" /> : <span className="h-12 w-12 rounded-lg" style={{ background: 'var(--accent-soft)' }} />}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Link to={`/mahsulot/${p.id}`} className="truncate text-xs font-bold">{p.title}</Link>
                  <Pill value={p.status} label={PRODUCT_STATUS[p.status]} />
                  {p.risk_score >= 30 && <span className="badge" style={{ background: 'color-mix(in srgb, var(--warn) 16%, transparent)', color: 'var(--warn)' }}>xavf {p.risk_score}</span>}
                  {p.image_count > 1 && <span className="badge">{p.image_count} rasm</span>}
                </div>
                <div className="text-[0.65rem]" style={{ color: 'var(--muted)' }}>{p.seller_name} · {UZS(p.price)} · {p.category_name} · {p.region} · {p.views} 👁 · {timeAgo(p.created_at)}</div>
                {p.reject_reason && <div className="text-[0.62rem]" style={{ color: 'var(--danger)' }}>{p.reject_reason}</div>}
              </div>
              <div className="flex flex-wrap gap-1">
                {p.status !== 'approved' && <button className="btn btn-ghost btn-sm" onClick={() => decide(p.id, 'approve')}><CheckCircle2 size={12} /> Tasdiqlash</button>}
                {p.status === 'pending' && <button className="btn btn-danger btn-sm" onClick={() => decide(p.id, 'reject')}><XCircle size={12} /> Rad</button>}
                {p.status === 'approved' && <button className="btn btn-ghost btn-sm" onClick={() => decide(p.id, 'hide')}>Yashirish</button>}
                <button className="btn btn-ghost btn-sm" onClick={() => setEdit(p)}>Tahrir</button>
                <button className="btn btn-danger btn-sm" onClick={() => remove(p.id)} aria-label="O‘chirish"><Trash2 size={12} /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={!!edit} onClose={() => setEdit(null)} title="Mahsulotni tahrirlash">
        {edit && <ProductEditor product={edit} categories={cats?.items ?? []} onDone={() => { setEdit(null); refresh() }} />}
      </Modal>
    </div>
  )
}

function ProductEditor({ product, categories, onDone }: { product: any; categories: any[]; onDone: () => void }) {
  const { push } = useToast()
  const [form, setForm] = useState({
    title: product.title,
    price: String(product.price),
    description: product.description ?? '',
    status: product.status,
    categoryId: product.category_id,
  })
  return (
    <form className="space-y-3" onSubmit={async (e) => {
      e.preventDefault()
      try {
        await api(`/api/admin/products/${product.id}`, {
          method: 'PATCH',
          body: { ...form, price: Number(form.price) },
        })
        push('Saqlandi', 'ok'); onDone()
      } catch (err) { push((err as Error).message, 'err') }
    }}>
      <Field label="Nomi"><input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Narx (so‘m)"><input className="input" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value.replace(/\D/g, '') })} /></Field>
        <Field label="Kategoriya">
          <select className="select" value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
            {categories.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
      </div>
      <Field label="Tavsif"><textarea className="textarea" rows={5} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
      <Field label="Holat">
        <select className="select" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
          {Object.entries(PRODUCT_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </Field>
      <button className="btn btn-primary w-full">Saqlash</button>
    </form>
  )
}

/* ── applications ───────────────────────────────────────────────────── */

function Applications({ overview, onChange }: { overview: any; onChange: () => void }) {
  const { push } = useToast()
  const [status, setStatus] = useState('pending')
  const { data, reload } = useLoad<any>(`/api/admin/applications?status=${status}`, [status])
  const refresh = () => { reload(); onChange() }

  const act = async (id: string, action: string) => {
    let reason = ''
    if (action === 'reject') {
      reason = prompt('Rad etish sababi:') || ''
      if (reason.length < 3) return
    }
    try { await api(`/api/admin/products/${id}/decision`, { body: { action, reason } }); push('Bajarildi', 'ok'); refresh() }
    catch (e) { push((e as Error).message, 'err') }
  }

  const retryTelegram = async (id: string) => {
    try {
      await api(`/api/admin/applications/${id}/telegram`, { body: {} })
      push('Telegramga yuborildi', 'ok'); refresh()
    } catch (e) { push((e as Error).message, 'err') }
  }

  return (
    <div className="space-y-3">
      <FilterChips
        value={status}
        onChange={setStatus}
        options={[
          { key: 'pending', label: 'Kutilmoqda', count: Number(overview?.kpi?.applications ?? 0) || undefined },
          { key: 'approved', label: 'Tasdiqlangan' },
          { key: 'rejected', label: 'Rad etilgan' },
          { key: 'all', label: 'Barchasi' },
        ]}
      />
      {!data ? <Loading /> : data.items.length === 0 ? <Empty title="Ariza yo‘q" note="Tanlangan holatda ariza topilmadi." /> : (
        <div className="space-y-2">
          {data.items.map((a: any) => (
            <div key={a.id} className="card p-3">
              <div className="flex flex-wrap items-center gap-2">
                {a.image ? <img src={a.image} alt="" className="h-14 w-14 rounded-lg object-cover" /> : <span className="h-14 w-14 rounded-lg" style={{ background: 'var(--accent-soft)' }} />}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate text-xs font-bold">{a.title}</span>
                    <Pill value={a.status} label={a.status} />
                    {a.risk_score >= 30 && <span className="badge" style={{ background: 'color-mix(in srgb, var(--warn) 16%, transparent)', color: 'var(--warn)' }}>xavf {a.risk_score}</span>}
                    <span className="badge" style={{ background: a.telegram_status === 'sent' ? 'color-mix(in srgb, var(--success) 14%, transparent)' : 'color-mix(in srgb, var(--muted) 14%, transparent)', color: a.telegram_status === 'sent' ? 'var(--success)' : 'var(--muted)' }}>
                      TG: {a.telegram_status === 'sent' ? 'yuborilgan' : a.telegram_status === 'queued' ? 'navbatda' : 'yuborilmagan'}
                    </span>
                  </div>
                  <div className="text-[0.65rem]" style={{ color: 'var(--muted)' }}>{a.seller_name} · {UZS(a.price)} · {a.region}, {a.district} · {timeAgo(a.created_at)}</div>
                  {a.reason && <div className="text-[0.62rem]" style={{ color: 'var(--danger)' }}>Izoh: {a.reason}</div>}
                </div>
                <div className="flex flex-wrap gap-1">
                  {a.product_status === 'pending' && (
                    <>
                      <button className="btn btn-primary btn-sm" onClick={() => act(a.product_id, 'approve')}><CheckCircle2 size={12} /> Tasdiqlash</button>
                      <button className="btn btn-danger btn-sm" onClick={() => act(a.product_id, 'reject')}><XCircle size={12} /> Rad etish</button>
                    </>
                  )}
                  <button className="btn btn-ghost btn-sm" onClick={() => retryTelegram(a.product_id)}><Send size={12} /> Telegram</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/* ── categories ─────────────────────────────────────────────────────── */

function Categories({ onChange }: { onChange: () => void }) {
  const { push } = useToast()
  const { data, reload } = useLoad<any>('/api/admin/categories')
  const [form, setForm] = useState({ name: '', icon: 'Package', color: '#3b82f6' })
  const [edit, setEdit] = useState<any>(null)

  const refresh = () => { reload(); onChange() }

  return (
    <div className="space-y-3">
      <form className="card grid gap-2 p-3 sm:grid-cols-[1fr_140px_90px_auto]" onSubmit={async (e) => {
        e.preventDefault()
        try { await api('/api/admin/categories', { body: form }); push('Qo‘shildi', 'ok'); setForm({ name: '', icon: 'Package', color: '#3b82f6' }); refresh() }
        catch (err) { push((err as Error).message, 'err') }
      }}>
        <input className="input h-9 py-0 text-xs" placeholder="Yangi kategoriya nomi" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        <input className="input h-9 py-0 text-xs" placeholder="icon (Package)" value={form.icon} onChange={(e) => setForm({ ...form, icon: e.target.value })} />
        <input className="input h-9 py-0" type="color" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} aria-label="Rang" />
        <button className="btn btn-primary btn-sm"><Plus size={13} /> Qo‘shish</button>
      </form>
      {!data ? <Loading /> : (
        <div className="card divide-y p-0">
          {data.items.map((c: any) => (
            <div key={c.id} className="flex flex-wrap items-center gap-2 p-2.5 text-xs">
              <span className="h-3 w-3 rounded-full" style={{ background: c.color }} />
              <span className="min-w-0 flex-1 truncate font-medium">{c.name} <span style={{ color: 'var(--muted)' }}>({c.slug})</span></span>
              <span style={{ color: 'var(--muted)' }}>{c.products} ta</span>
              <button className="btn btn-ghost btn-sm" onClick={() => setEdit(c)}>Tahrir</button>
              <button className="btn btn-ghost btn-sm" onClick={async () => {
                try { await api(`/api/admin/categories/${c.id}`, { method: 'PATCH', body: { active: !c.active } }); refresh() }
                catch (e) { push((e as Error).message, 'err') }
              }}>{c.active ? 'Faol' : 'O‘chiq'}</button>
              <button className="btn btn-danger btn-sm" onClick={async () => {
                if (!confirm('Kategoriya o‘chirilsinmi?')) return
                try { await api(`/api/admin/categories/${c.id}`, { method: 'DELETE' }); refresh() } catch (e) { push((e as Error).message, 'err') }
              }} aria-label="O‘chirish"><Trash2 size={12} /></button>
            </div>
          ))}
        </div>
      )}
      <Modal open={!!edit} onClose={() => setEdit(null)} title="Kategoriyani tahrirlash">
        {edit && (
          <form className="space-y-3" onSubmit={async (e) => {
            e.preventDefault()
            try {
              await api(`/api/admin/categories/${edit.id}`, {
                method: 'PATCH',
                body: { name: edit.name, name_ru: edit.name_ru, name_en: edit.name_en, icon: edit.icon, color: edit.color, sort: edit.sort },
              })
              push('Saqlandi', 'ok'); setEdit(null); refresh()
            } catch (err) { push((err as Error).message, 'err') }
          }}>
            <Field label="Nomi (uz)"><input className="input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Nomi (ru)"><input className="input" value={edit.name_ru ?? ''} onChange={(e) => setEdit({ ...edit, name_ru: e.target.value })} /></Field>
              <Field label="Nomi (en)"><input className="input" value={edit.name_en ?? ''} onChange={(e) => setEdit({ ...edit, name_en: e.target.value })} /></Field>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Field label="Icon"><input className="input" value={edit.icon} onChange={(e) => setEdit({ ...edit, icon: e.target.value })} /></Field>
              <Field label="Rang"><input className="input" type="color" value={edit.color} onChange={(e) => setEdit({ ...edit, color: e.target.value })} /></Field>
              <Field label="Tartib"><input className="input" value={edit.sort} onChange={(e) => setEdit({ ...edit, sort: Number(e.target.value.replace(/\D/g, '')) || 0 })} /></Field>
            </div>
            <button className="btn btn-primary w-full">Saqlash</button>
          </form>
        )}
      </Modal>
    </div>
  )
}

/* ── users ──────────────────────────────────────────────────────────── */

function UsersSection({ role, onChange }: { role: string; onChange: () => void }) {
  const { push } = useToast()
  const [q, setQ] = useState('')
  const query = useDebounced(q)
  const { data, reload } = useLoad<any>(`/api/admin/users?role=${role}&q=${encodeURIComponent(query)}`, [role, query])
  const patch = async (id: string, body: any) => {
    try { await api(`/api/admin/users/${id}`, { method: 'PATCH', body }); push('Yangilandi', 'ok'); reload(); onChange() }
    catch (e) { push((e as Error).message, 'err') }
  }
  return (
    <div className="space-y-3">
      <div className="relative">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
        <input className="input h-9 py-0 pl-9 text-xs" placeholder="Ism, email yoki telefon…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {!data ? <Loading /> : data.items.length === 0 ? <Empty title="Foydalanuvchi yo‘q" /> : (
        <div className="space-y-2">
          {data.items.map((u: any) => (
            <div key={u.id} className="card flex flex-wrap items-center gap-2 p-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
                  {u.name}
                  {u.verified && <BadgeCheck size={12} style={{ color: 'var(--accent-2)' }} />}
                  {u.blocked && <span className="badge" style={{ background: 'var(--danger)', color: '#fff' }}>bloklangan</span>}
                  <span className="badge">{u.role}</span>
                </div>
                <div className="text-[0.63rem]" style={{ color: 'var(--muted)' }}>{u.email ?? '—'} · {u.phone ?? '—'} · {u.region ?? '—'} · {timeAgo(u.created_at)}</div>
                <div className="text-[0.63rem]" style={{ color: 'var(--muted)' }}>{u.products} mahsulot · {u.views} ko‘rish · {u.purchases} xarid</div>
              </div>
              <select
                className="select h-7 w-auto py-0 text-[0.65rem]"
                value={u.role}
                onChange={(e) => patch(u.id, { role: e.target.value })}
                aria-label="Rol"
              >
                <option value="buyer">xaridor</option>
                <option value="seller">sotuvchi</option>
                <option value="admin">admin</option>
              </select>
              <button className="btn btn-ghost btn-sm" onClick={() => patch(u.id, { verified: !u.verified })}>{u.verified ? 'Belgini olib tashlash' : 'Ishonchli qilish'}</button>
              <button className={`btn btn-sm ${u.blocked ? 'btn-ghost' : 'btn-danger'}`} onClick={() => patch(u.id, { blocked: !u.blocked })}>{u.blocked ? 'Blokdan chiqarish' : 'Bloklash'}</button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/* ── orders & chats ─────────────────────────────────────────────────── */

function OrdersAdmin() {
  const { push } = useToast()
  const [status, setStatus] = useState('all')
  const [q, setQ] = useState('')
  const query = useDebounced(q)
  const { data, reload } = useLoad<any>(`/api/admin/orders?status=${status}`, [status])
  const setOrderStatus = async (id: string, value: string) => {
    try { await api(`/api/orders/${id}/status`, { method: 'PATCH', body: { status: value } }); push('Yangilandi', 'ok'); reload() }
    catch (e) { push((e as Error).message, 'err') }
  }
  if (!data) return <Loading />
  const items = data.items.filter((o: any) => !query || [o.code, o.title, o.buyer_name, o.seller_name].join(' ').toLowerCase().includes(query.toLowerCase()))
  const total = items.reduce((sum: number, o: any) => sum + Number(o.total), 0)
  return (
    <div className="space-y-3">
      <FilterChips
        value={status}
        onChange={setStatus}
        options={[{ key: 'all', label: 'Barchasi' }, ...Object.entries(ORDER_STATUS).map(([key, label]) => ({ key, label: String(label) }))]}
      />
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[180px] flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
          <input className="input h-9 py-0 pl-9 text-xs" placeholder="Kod, mahsulot, ism…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <span className="text-[0.7rem]" style={{ color: 'var(--muted)' }}>{items.length} buyurtma · {UZS(total)}</span>
      </div>
      <div className="card overflow-x-auto p-0">
        <table className="w-full min-w-[820px] text-left text-[0.7rem]">
          <thead style={{ background: 'color-mix(in srgb, var(--surface) 70%, transparent)' }}>
            <tr>{['Kod', 'Mahsulot', 'Xaridor', 'Sotuvchi', 'Summa', 'Sana', 'Holat'].map((h) => <th key={h} className="px-3 py-2 font-semibold" style={{ color: 'var(--muted)' }}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {items.map((o: any) => (
              <tr key={o.id} className="border-t">
                <td className="px-3 py-2 font-bold">#{o.code}</td>
                <td className="max-w-[200px] truncate px-3 py-2">{o.title}</td>
                <td className="px-3 py-2">{o.buyer_name}</td>
                <td className="px-3 py-2">{o.seller_name}</td>
                <td className="px-3 py-2">{UZS(o.total)}</td>
                <td className="px-3 py-2" style={{ color: 'var(--muted)' }}>{dateShort(o.created_at)}</td>
                <td className="px-3 py-2">
                  <select className="select h-7 w-auto py-0 text-[0.65rem]" value={o.status} onChange={(e) => setOrderStatus(o.id, e.target.value)}>
                    {Object.entries(ORDER_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {items.length === 0 && <div className="p-6 text-center text-xs" style={{ color: 'var(--muted)' }}>Buyurtma topilmadi</div>}
      </div>
    </div>
  )
}

function ChatsAdmin() {
  const { data } = useLoad<any>('/api/admin/chats')
  if (!data) return <Loading />
  if (!data.items.length) return <Empty title="Chat yo‘q" note="Xaridor va sotuvchi o‘rtasidagi yozishmalar shu yerda ko‘rinadi." />
  return (
    <div className="space-y-2">
      {data.items.map((c: any) => (
        <div key={c.id} className="card p-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold">{c.buyer_name}</span>
            <span style={{ color: 'var(--muted)' }}>→</span>
            <span className="font-bold">{c.seller_name}</span>
            <span className="badge ml-auto">{c.messages} xabar</span>
          </div>
          <div className="mt-0.5 text-[0.65rem]" style={{ color: 'var(--muted)' }}>{c.product_title} · oxirgi xabar {timeAgo(c.last_message_at)}</div>
          {c.last_message && <div className="mt-1 rounded-lg border px-2 py-1 text-[0.65rem]">{String(c.last_message).slice(0, 160)}</div>}
        </div>
      ))}
    </div>
  )
}

/* ── reports & reviews ──────────────────────────────────────────────── */

function Reports({ onChange }: { onChange: () => void }) {
  const { push } = useToast()
  const [status, setStatus] = useState('open')
  const { data, reload } = useLoad<any>(`/api/admin/reports?status=${status}`, [status])
  const resolve = async (id: string, value: string) => {
    try { await api(`/api/admin/reports/${id}`, { method: 'PATCH', body: { status: value } }); push('Saqlandi', 'ok'); reload(); onChange() }
    catch (e) { push((e as Error).message, 'err') }
  }
  return (
    <div className="space-y-3">
      <FilterChips
        value={status}
        onChange={setStatus}
        options={[{ key: 'open', label: 'Ochiq' }, { key: 'resolved', label: 'Hal qilingan' }, { key: 'rejected', label: 'Rad etilgan' }, { key: 'all', label: 'Barchasi' }]}
      />
      {!data ? <Loading /> : !data.items.length ? <Empty title="Shikoyat yo‘q" /> : (
        <div className="space-y-2">
          {data.items.map((r: any) => (
            <div key={r.id} className="card flex flex-wrap items-center gap-2 p-3 text-xs">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5 font-bold">{r.reason} <Pill value={r.status} label={r.status} /></div>
                <div className="text-[0.65rem]" style={{ color: 'var(--muted)' }}>{r.target_type}: {r.target_title ?? r.target_id} · {r.reporter_name ?? 'mehmon'} · {timeAgo(r.created_at)}</div>
                {r.text && <div className="text-[0.65rem]" style={{ color: 'var(--muted)' }}>{r.text}</div>}
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => resolve(r.id, 'resolved')}><CheckCircle2 size={12} /> Hal qilindi</button>
              <button className="btn btn-danger btn-sm" onClick={() => resolve(r.id, 'rejected')}>Rad</button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function Reviews() {
  const { push } = useToast()
  const [q, setQ] = useState('')
  const [rating, setRating] = useState('all')
  const query = useDebounced(q)
  const { data, reload } = useLoad<any>('/api/admin/reviews', [])
  const act = async (id: string, body?: any, method = 'PATCH') => {
    try { await api(`/api/admin/reviews/${id}`, { method, body }); reload() } catch (e) { push((e as Error).message, 'err') }
  }
  if (!data) return <Loading />
  const items = data.items.filter((r: any) => {
    if (rating !== 'all' && String(r.rating) !== rating) return false
    if (!query) return true
    return [r.user_name, r.product_title, r.text].join(' ').toLowerCase().includes(query.toLowerCase())
  })
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[180px] flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
          <input className="input h-9 py-0 pl-9 text-xs" placeholder="Izoh yoki mahsulot…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="select h-9 w-auto py-0 text-xs" value={rating} onChange={(e) => setRating(e.target.value)}>
          <option value="all">Barcha baholar</option>
          {[5, 4, 3, 2, 1].map((n) => <option key={n} value={String(n)}>{n} ★</option>)}
        </select>
      </div>
      {items.length === 0 && <Empty title="Izoh topilmadi" />}
      <div className="space-y-2">
        {items.map((r: any) => (
          <div key={r.id} className="card flex flex-wrap items-center gap-2 p-3 text-xs">
            <div className="min-w-0 flex-1">
              <div className="font-bold">{r.rating} ★ · {r.user_name} <Pill value={r.status === 'visible' ? 'visible' : 'hidden'} label={r.status} /></div>
              <div className="text-[0.65rem]" style={{ color: 'var(--muted)' }}>{r.product_title} · {timeAgo(r.created_at)}</div>
              {r.text && <div className="text-[0.65rem]">{r.text}</div>}
            </div>
            <button className="btn btn-ghost btn-sm" onClick={() => act(r.id, { status: r.status === 'visible' ? 'hidden' : 'visible' })}>{r.status === 'visible' ? 'Yashirish' : 'Ko‘rsatish'}</button>
            <button className="btn btn-danger btn-sm" onClick={() => act(r.id, undefined, 'DELETE')} aria-label="O‘chirish"><Trash2 size={12} /></button>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ── banners & discounts ────────────────────────────────────────────── */

const THEMES: Record<string, string> = {
  blue: 'linear-gradient(135deg, #2563eb, #22d3ee)',
  cyan: 'linear-gradient(135deg, #0891b2, #67e8f9)',
  violet: 'linear-gradient(135deg, #7c3aed, #ec4899)',
  emerald: 'linear-gradient(135deg, #059669, #34d399)',
}

function Banners() {
  const { push } = useToast()
  const { data, reload } = useLoad<any>('/api/admin/banners')
  const [open, setOpen] = useState(false)
  const [f, setF] = useState({ title: '', subtitle: '', cta: 'Batafsil', link: '/katalog', theme: 'blue' })
  return (
    <div className="space-y-3">
      <button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}><Plus size={13} /> Banner qo‘shish</button>
      {!data ? <Loading /> : (
        <div className="space-y-2">
          {data.items.map((b: any) => (
            <div key={b.id} className="card flex flex-wrap items-center gap-3 p-3 text-xs">
              <div className="flex h-12 w-24 flex-col justify-center rounded-lg px-2 text-white" style={{ background: THEMES[b.theme] ?? THEMES.blue }}>
                <span className="truncate text-[0.62rem] font-bold">{b.title}</span>
                <span className="truncate text-[0.52rem] opacity-80">{b.cta}</span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-bold">{b.title}</div>
                <div className="text-[0.65rem]" style={{ color: 'var(--muted)' }}>{b.subtitle}</div>
                <div className="text-[0.6rem]" style={{ color: 'var(--muted)' }}>{b.link} · {b.theme}</div>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={async () => {
                try { await api(`/api/admin/banners/${b.id}`, { method: 'PATCH', body: { active: !b.active } }); reload() } catch (e) { push((e as Error).message, 'err') }
              }}>{b.active ? 'Faol' : 'O‘chiq'}</button>
              <button className="btn btn-danger btn-sm" onClick={async () => {
                try { await api(`/api/admin/banners/${b.id}`, { method: 'DELETE' }); reload() } catch (e) { push((e as Error).message, 'err') }
              }} aria-label="O‘chirish"><Trash2 size={12} /></button>
            </div>
          ))}
          {!data.items.length && <Empty title="Banner yo‘q" />}
        </div>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title="Yangi banner">
        <form className="space-y-3" onSubmit={async (e) => {
          e.preventDefault()
          try { await api('/api/admin/banners', { body: f }); push('Qo‘shildi', 'ok'); setOpen(false); reload() } catch (err) { push((err as Error).message, 'err') }
        }}>
          <Field label="Sarlavha"><input className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} required /></Field>
          <Field label="Matn"><input className="input" value={f.subtitle} onChange={(e) => setF({ ...f, subtitle: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Tugma"><input className="input" value={f.cta} onChange={(e) => setF({ ...f, cta: e.target.value })} /></Field>
            <Field label="Havola"><input className="input" value={f.link} onChange={(e) => setF({ ...f, link: e.target.value })} /></Field>
          </div>
          <Field label="Mavzu">
            <div className="flex gap-2">
              {Object.keys(THEMES).map((t) => (
                <button type="button" key={t} onClick={() => setF({ ...f, theme: t })} className="h-8 flex-1 rounded-lg text-[0.6rem] text-white" style={{ background: THEMES[t], outline: f.theme === t ? '2px solid var(--accent)' : 'none', outlineOffset: 2 }}>{t}</button>
              ))}
            </div>
          </Field>
          <button className="btn btn-primary w-full">Saqlash</button>
        </form>
      </Modal>
    </div>
  )
}

function Discounts() {
  const { push } = useToast()
  const { data, reload } = useLoad<any>('/api/admin/discounts')
  const [f, setF] = useState({ code: '', percent: '10', maxUses: '0', endsAt: '' })
  return (
    <div className="space-y-3">
      <form className="card grid gap-2 p-3 sm:grid-cols-[1fr_90px_110px_150px_auto]" onSubmit={async (e) => {
        e.preventDefault()
        try {
          await api('/api/admin/discounts', {
            body: { code: f.code, percent: Number(f.percent), maxUses: Number(f.maxUses) || 0, endsAt: f.endsAt || undefined },
          })
          push('Qo‘shildi', 'ok'); setF({ code: '', percent: '10', maxUses: '0', endsAt: '' }); reload()
        } catch (err) { push((err as Error).message, 'err') }
      }}>
        <input className="input h-9 py-0 text-xs" placeholder="Kod, masalan MU15" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} required />
        <input className="input h-9 py-0 text-xs" placeholder="%" value={f.percent} onChange={(e) => setF({ ...f, percent: e.target.value.replace(/\D/g, '') })} />
        <input className="input h-9 py-0 text-xs" placeholder="Limit (0=∞)" value={f.maxUses} onChange={(e) => setF({ ...f, maxUses: e.target.value.replace(/\D/g, '') })} />
        <input className="input h-9 py-0 text-xs" type="date" value={f.endsAt} onChange={(e) => setF({ ...f, endsAt: e.target.value })} aria-label="Tugash sanasi" />
        <button className="btn btn-primary btn-sm"><Plus size={13} /> Qo‘shish</button>
      </form>
      {!data ? <Loading /> : (
        <div className="space-y-2">
          {data.items.map((d: any) => (
            <div key={d.id} className="card flex flex-wrap items-center gap-2 p-3 text-xs">
              <span className="flex-1 font-bold">{d.code} · {d.percent}% · {d.uses}/{d.max_uses || '∞'}</span>
              <span style={{ color: 'var(--muted)' }}>{d.ends_at ? `tugaydi: ${dateShort(d.ends_at)}` : 'muddatsiz'}</span>
              <button className="btn btn-ghost btn-sm" onClick={async () => {
                try { await api(`/api/admin/discounts/${d.id}`, { method: 'PATCH', body: { active: !d.active } }); reload() } catch (e) { push((e as Error).message, 'err') }
              }}>{d.active ? 'Faol' : 'O‘chiq'}</button>
              <button className="btn btn-danger btn-sm" onClick={async () => {
                try { await api(`/api/admin/discounts/${d.id}`, { method: 'DELETE' }); reload() } catch (e) { push((e as Error).message, 'err') }
              }} aria-label="O‘chirish"><Trash2 size={12} /></button>
            </div>
          ))}
          {!data.items.length && <Empty title="Chegirma yo‘q" />}
        </div>
      )}
    </div>
  )
}

/* ── broadcast ──────────────────────────────────────────────────────── */

function Broadcast({ total }: { total: number }) {
  const { push } = useToast()
  const [form, setForm] = useState({ title: '', body: '', link: '', role: 'all' })
  const [sent, setSent] = useState<number | null>(null)
  return (
    <div className="space-y-3">
      <form className="card space-y-3 p-4" onSubmit={async (e) => {
        e.preventDefault()
        try {
          const r = await api<any>('/api/admin/broadcast', { body: form })
          setSent(r.sent)
          push(`${r.sent} foydalanuvchiga yuborildi`, 'ok')
          setForm({ title: '', body: '', link: '', role: form.role })
        } catch (err) { push((err as Error).message, 'err') }
      }}>
        <h3 className="text-sm font-bold">Bildirishnoma yuborish</h3>
        <p className="text-[0.7rem]" style={{ color: 'var(--muted)' }}>Xabar saytdagi qo‘ng‘iroq (bildirishnomalar) bo‘limiga tushadi. Hozir {total} faol foydalanuvchi bor.</p>
        <Field label="Sarlavha" required><input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Masalan: Yangi chegirmalar boshlandi" required /></Field>
        <Field label="Matn"><textarea className="textarea" rows={3} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} placeholder="Qisqa izoh…" /></Field>
        <div className="grid gap-2 sm:grid-cols-2">
          <Field label="Havola" hint="/katalog kabi ichki manzil"><input className="input" value={form.link} onChange={(e) => setForm({ ...form, link: e.target.value })} placeholder="/katalog" /></Field>
          <Field label="Kimga">
            <select className="select" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option value="all">Barchaga</option>
              <option value="buyer">Xaridorlarga</option>
              <option value="seller">Sotuvchilarga</option>
              <option value="admin">Adminlarga</option>
            </select>
          </Field>
        </div>
        <button className="btn btn-primary btn-sm"><Send size={13} /> Yuborish</button>
        {sent !== null && <div className="text-[0.7rem]" style={{ color: 'var(--success)' }}>Oxirgi yuborish: {sent} qabul qiluvchi.</div>}
      </form>
    </div>
  )
}

/* ── settings, admins, audit ────────────────────────────────────────── */

const SETTING_LABELS: Record<string, string> = {
  site_name: 'Sayt nomi',
  tagline: 'Shior',
  support_phone: 'Qo‘llab-quvvatlash telefoni',
  support_telegram: 'Qo‘llab-quvvatlash Telegram',
  auto_approve: 'Xavfi past e’lonlarni avtomatik tasdiqlash',
  ai_enabled: 'AI funksiyalari',
  telegram_enabled: 'Telegram orqali boshqarish',
  delivery_base_fee: 'Yetkazib berish bazaviy narxi (so‘m)',
  moderation_strict: 'Qattiq moderatsiya',
  maintenance: 'Texnik xizmat rejimi',
}

const BOOLEAN_SETTINGS = new Set(['auto_approve', 'ai_enabled', 'telegram_enabled', 'moderation_strict', 'maintenance'])

function Settings() {
  const { push } = useToast()
  const { data, reload } = useLoad<any>('/api/admin/settings')
  const [values, setValues] = useState<Record<string, string>>({})
  useEffect(() => { if (data) setValues(Object.fromEntries(data.items.map((i: any) => [i.key, i.value]))) }, [data])
  if (!data) return <Loading />
  return (
    <div className="card space-y-4 p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {data.items.map((s: any) => {
          const editable = data.editable.includes(s.key)
          if (BOOLEAN_SETTINGS.has(s.key)) {
            return (
              <div key={s.key} className="rounded-xl border p-3">
                <div className="mb-2 text-xs font-semibold">{SETTING_LABELS[s.key] ?? s.key}</div>
                <Toggle
                  checked={values[s.key] === '1'}
                  label={values[s.key] === '1' ? 'Yoqilgan' : 'O‘chirilgan'}
                  onChange={() => editable && setValues({ ...values, [s.key]: values[s.key] === '1' ? '0' : '1' })}
                />
              </div>
            )
          }
          return (
            <Field key={s.key} label={SETTING_LABELS[s.key] ?? s.key} hint={editable ? undefined : 'faqat o‘qish'}>
              <input className="input text-xs" value={values[s.key] ?? ''} disabled={!editable} onChange={(e) => setValues({ ...values, [s.key]: e.target.value })} />
            </Field>
          )
        })}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button className="btn btn-primary btn-sm" onClick={async () => {
          try { await api('/api/admin/settings', { method: 'PATCH', body: values }); push('Sozlamalar saqlandi', 'ok'); reload() } catch (e) { push((e as Error).message, 'err') }
        }}>Saqlash</button>
        <span className="text-[0.65rem]" style={{ color: 'var(--muted)' }}>Avtomatik tasdiqlash faqat xavfi 20 dan past e’lonlarga ta’sir qiladi.</span>
      </div>
    </div>
  )
}

function Admins() {
  const { push } = useToast()
  const { data, reload } = useLoad<any>('/api/admin/admins')
  const [email, setEmail] = useState('')
  return (
    <div className="space-y-3">
      <form className="card flex flex-wrap gap-2 p-3" onSubmit={async (e) => {
        e.preventDefault()
        try { await api('/api/admin/admins', { body: { email } }); push('Admin qo‘shildi', 'ok'); setEmail(''); reload() } catch (err) { push((err as Error).message, 'err') }
      }}>
        <input className="input h-9 min-w-[200px] flex-1 py-0 text-xs" placeholder="Foydalanuvchi emaili" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <button className="btn btn-primary btn-sm">Qo‘shish</button>
      </form>
      {!data ? <Loading /> : (
        <div className="space-y-2">
          {data.items.map((a: any) => (
            <div key={a.id} className="card flex items-center gap-2 p-3 text-xs">
              <span className="min-w-0 flex-1 truncate font-bold">{a.name} <span style={{ color: 'var(--muted)' }}>{a.email}</span></span>
              <span className="chip">{a.level}</span>
              <button className="btn btn-danger btn-sm" onClick={async () => {
                try { await api(`/api/admin/admins/${a.id}`, { method: 'DELETE' }); reload() } catch (e) { push((e as Error).message, 'err') }
              }} aria-label="O‘chirish"><Trash2 size={12} /></button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function AuditLog() {
  const [q, setQ] = useState('')
  const { data } = useLoad<any>('/api/admin/audit?limit=200')
  const query = useDebounced(q)
  if (!data) return <Loading />
  const items = data.items.filter((a: any) => !query || [a.action, a.entity, a.admin_name, a.entity_id].join(' ').toLowerCase().includes(query.toLowerCase()))
  return (
    <div className="space-y-3">
      <div className="relative">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
        <input className="input h-9 py-0 pl-9 text-xs" placeholder="Amal, obyekt yoki admin…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="card divide-y p-0 text-xs">
        {items.map((a: any) => (
          <div key={a.id} className="flex flex-wrap items-center gap-2 p-2.5">
            <span className="font-mono text-[0.6rem]" style={{ color: 'var(--muted)' }}>{new Date(a.created_at).toLocaleString('uz-UZ')}</span>
            <span className="font-bold">{a.action}</span>
            <span style={{ color: 'var(--muted)' }}>{a.entity} {a.entity_id?.slice(0, 8)}</span>
            <span className="ml-auto" style={{ color: 'var(--muted)' }}>{a.admin_name ?? 'system'} · {a.ip}</span>
          </div>
        ))}
        {!items.length && <div className="p-6 text-center" style={{ color: 'var(--muted)' }}>Log bo‘sh</div>}
      </div>
    </div>
  )
}

/* ── integrations ───────────────────────────────────────────────────── */

function Integrations() {
  const { push } = useToast()
  const { data, reload } = useLoad<any>('/api/admin/integrations')
  const [token, setToken] = useState('')
  const [chatId, setChatId] = useState('')
  const [bind, setBind] = useState<any>(null)
  const [busy, setBusy] = useState('')

  const tg = data?.telegram
  const refresh = () => reload()

  /* keep watching while a bind code is waiting to be used */
  useEffect(() => {
    if (!bind) return
    const timer = setInterval(() => {
      api<any>('/api/admin/integrations?refresh=1').then((d) => {
        if (d.telegram?.admin_chat_set) { setBind(null); push('Telegram chat bog‘landi ✅', 'ok'); reload() }
      }).catch(() => {})
    }, 5000)
    return () => clearInterval(timer)
  }, [bind])

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key)
    try { await fn() } catch (e) { push((e as Error).message, 'err') } finally { setBusy('') }
  }

  if (!data) return <Loading />

  const saveToken = () => run('token', async () => {
    await api('/api/admin/integrations/telegram/config', { body: { token } })
    push('Token saqlandi va tekshirildi', 'ok')
    setToken('')
    refresh()
  })

  const saveChat = () => run('chat', async () => {
    await api('/api/admin/integrations/telegram/config', { body: { chatId } })
    push('Chat ID saqlandi', 'ok')
    setChatId('')
    refresh()
  })

  const getBind = () => run('bind', async () => {
    const r = await api<any>('/api/admin/integrations/telegram/bind', { body: {} })
    setBind(r)
    refresh()
  })

  const connectWebhook = () => run('webhook', async () => {
    await api('/api/admin/integrations/telegram/webhook', { body: {} })
    push('Webhook ulandi', 'ok'); refresh()
  })

  const enablePolling = () => run('poll', async () => {
    const r = await api<any>('/api/admin/integrations/telegram/poll', { body: {} })
    push(`Long polling yoqildi (${r.processed} yangilanish)`, 'ok'); refresh()
  })

  const test = () => run('test', async () => {
    await api('/api/admin/integrations/telegram/test', { body: {} })
    push('Test xabar yuborildi — Telegramni tekshiring', 'ok')
  })

  const retry = () => run('retry', async () => {
    const r = await api<any>('/api/admin/integrations/telegram/retry', { body: {} })
    push(`Qayta yuborildi: ${r.sent ?? 0}, xato: ${r.failed ?? 0}, navbatda: ${r.remaining}`, 'ok'); refresh()
  })

  const disconnect = () => {
    if (!confirm('Telegram uzilsinmi? Token va chat ID bazadan o‘chiriladi.')) return
    run('disconnect', async () => {
      await api('/api/admin/integrations/telegram/disconnect', { body: {} })
      push('Telegram uzildi', 'ok'); setBind(null); refresh()
    })
  }

  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); push('Nusxalandi', 'ok') }
    catch { push(`Nusxalab bo‘lmadi: ${text}`, 'err') }
  }

  const stepDone = (done: boolean) => (
    <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full text-[0.6rem] font-bold" style={{ background: done ? 'var(--success)' : 'var(--border)', color: done ? '#fff' : 'var(--muted)' }}>{done ? '✓' : ''}</span>
  )

  return (
    <div className="space-y-3">
      {/* Telegram */}
      <div className="card p-4">
        <div className="flex flex-wrap items-center gap-2">
          <MessageSquare size={16} style={{ color: 'var(--accent-2)' }} />
          <h3 className="text-sm font-bold">Telegram admin bot</h3>
          <span className="badge" style={{ background: tg.configured ? 'color-mix(in srgb, var(--success) 16%, transparent)' : 'color-mix(in srgb, var(--danger) 16%, transparent)', color: tg.configured ? 'var(--success)' : 'var(--danger)' }}>
            {tg.configured ? 'ulangan' : 'sozlanmagan'}
          </span>
          {tg.bot_username && <a className="text-[0.7rem] font-semibold" style={{ color: 'var(--accent)' }} href={`https://t.me/${tg.bot_username}`} target="_blank" rel="noreferrer">@{tg.bot_username}</a>}
          <span className="ml-auto text-[0.62rem]" style={{ color: 'var(--muted)' }}>Rejim: {tg.mode === 'webhook' ? 'webhook' : tg.mode === 'off' ? 'o‘chirilgan' : 'long polling'}</span>
        </div>
        {tg.last_error && <div className="mt-2 rounded-lg px-2 py-1.5 text-[0.65rem]" style={{ background: 'color-mix(in srgb, var(--danger) 12%, transparent)', color: 'var(--danger)' }}>{tg.last_error}</div>}

        <div className="mt-4 space-y-4">
          {/* 1. token */}
          <div>
            <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold">{stepDone(tg.token_set)} <span>1. Bot tokeni</span></div>
            <p className="mb-2 text-[0.65rem]" style={{ color: 'var(--muted)' }}>
              @BotFather → /newbot → tokenni shu yerga qo‘ying. Token faqat serverda, bazada saqlanadi.
              {tg.token_source === 'env' && ' Hozir .env dagi TELEGRAM_BOT_TOKEN ishlatilmoqda.'}
            </p>
            {tg.token_set && <div className="mb-2 text-[0.65rem]">Saqlangan: <code>{tg.token_masked}</code>{tg.bot_name ? ` · ${tg.bot_name}` : ''}</div>}
            <div className="flex flex-wrap gap-2">
              <input className="input h-9 min-w-[220px] flex-1 py-0 text-xs" type="password" autoComplete="off" placeholder={tg.token_set ? 'Yangi token (almashtirish uchun)' : '123456789:AA…'} value={token} onChange={(e) => setToken(e.target.value)} />
              <button className="btn btn-primary btn-sm" disabled={!token.trim() || busy === 'token'} onClick={saveToken}>{busy === 'token' ? 'Tekshirilmoqda…' : 'Saqlash'}</button>
            </div>
          </div>

          {/* 2. chat binding */}
          <div>
            <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold">{stepDone(tg.admin_chat_set)} <span>2. Admin chatni bog‘lash</span></div>
            <p className="mb-2 text-[0.65rem]" style={{ color: 'var(--muted)' }}>Kod oling, Telegramda botga <code>/start KOD</code> yuboring — chat ID avtomatik saqlanadi.</p>
            {tg.admin_chat_set ? (
              <div className="flex flex-wrap items-center gap-2 text-[0.65rem]">
                <span>Chat ID: <code>{tg.admin_chat_id}</code></span>
                <button className="btn btn-ghost btn-sm" onClick={() => copy(tg.admin_chat_id)}><Copy size={11} /> Nusxa</button>
              </div>
            ) : bind ? (
              <div className="rounded-xl border p-3">
                <div className="text-[0.65rem]" style={{ color: 'var(--muted)' }}>Kod (15 daqiqa amal qiladi):</div>
                <div className="my-1 flex items-center gap-2">
                  <span className="font-display text-2xl font-bold tracking-[0.2em]">{bind.code}</span>
                  <button className="btn btn-ghost btn-sm" onClick={() => copy(bind.code)}><Copy size={11} /></button>
                </div>
                <div className="text-[0.65rem]">Telegramda: <code>/start {bind.code}</code></div>
                {bind.deep_link && <a className="btn btn-primary btn-sm mt-2" href={bind.deep_link} target="_blank" rel="noreferrer">Botni ochish</a>}
                <div className="mt-2 text-[0.62rem]" style={{ color: 'var(--muted)' }}>Kutilmoqda… sahifa har 5 sekundda tekshiradi.</div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                <button className="btn btn-ghost btn-sm" disabled={!tg.token_set || busy === 'bind'} onClick={getBind}>Ulanish kodini olish</button>
                <input className="input h-9 w-40 py-0 text-xs" placeholder="yoki Chat ID" value={chatId} onChange={(e) => setChatId(e.target.value.replace(/[^\d-]/g, ''))} />
                <button className="btn btn-ghost btn-sm" disabled={!chatId || busy === 'chat'} onClick={saveChat}>Saqlash</button>
              </div>
            )}
          </div>

          {/* 3. delivery mode */}
          <div>
            <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold">{stepDone(tg.mode === 'webhook' || tg.mode === 'poll')} <span>3. Yangilanishlarni qabul qilish</span></div>
            <p className="mb-2 text-[0.65rem]" style={{ color: 'var(--muted)' }}>
              Tugmalar ishlashi uchun webhook yoki long polling kerak. Webhook uchun ommaviy HTTPS manzil talab qilinadi
              {tg.webhook_https ? '' : ' — hozir manzil lokal, shuning uchun long polling ishlatiladi'}.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button className="btn btn-ghost btn-sm" disabled={!tg.token_set || busy === 'webhook'} onClick={connectWebhook}>Webhookni ulash</button>
              <button className="btn btn-ghost btn-sm" disabled={!tg.configured || busy === 'poll'} onClick={enablePolling}>{busy === 'poll' ? 'Tekshirilmoqda…' : 'Long pollingni yoqish'}</button>
              <span className="text-[0.6rem]" style={{ color: 'var(--muted)' }}>Manzil: <code>{tg.webhook_url}</code></span>
            </div>
            {tg.webhook?.last_error && <div className="mt-1 text-[0.62rem]" style={{ color: 'var(--danger)' }}>Webhook xatosi: {tg.webhook.last_error}</div>}
          </div>

          {/* 4. actions */}
          <div>
            <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold">{stepDone(tg.configured)} <span>4. Tekshirish</span></div>
            <div className="flex flex-wrap gap-2">
              <button className="btn btn-primary btn-sm" disabled={!tg.configured || busy === 'test'} onClick={test}><Send size={12} /> Test xabar</button>
              <button className="btn btn-ghost btn-sm" disabled={!tg.configured || busy === 'retry'} onClick={retry}><RefreshCw size={12} /> Navbatni qayta yuborish</button>
              {tg.token_set && <button className="btn btn-danger btn-sm" disabled={busy === 'disconnect'} onClick={disconnect}>Uzish</button>}
            </div>
            <div className="mt-2 flex flex-wrap gap-3 text-[0.65rem]" style={{ color: 'var(--muted)' }}>
              <span>Navbat: <b>{tg.queue?.c ?? 0}</b></span>
              <span>Xato: <b>{tg.queue?.failed ?? 0}</b></span>
              <span>Secret: {tg.webhook_secret_set ? '✓' : '✗'}</span>
              <span>Admin: @{tg.admin_username}</span>
            </div>
          </div>

          {!!tg.recent?.length && (
            <div className="rounded-xl border p-2">
              <div className="mb-1 text-[0.65rem] font-semibold">Yuborish jurnali</div>
              <div className="space-y-1">
                {tg.recent.map((q: any) => (
                  <div key={q.id} className="flex flex-wrap items-center gap-2 text-[0.62rem]">
                    <span className="badge" style={{ background: q.status === 'sent' ? 'color-mix(in srgb, var(--success) 14%, transparent)' : q.status === 'failed' ? 'color-mix(in srgb, var(--danger) 14%, transparent)' : 'var(--border)', color: q.status === 'sent' ? 'var(--success)' : q.status === 'failed' ? 'var(--danger)' : 'var(--muted)' }}>{q.status}</span>
                    <span style={{ color: 'var(--muted)' }}>{q.attempts} urinish · {timeAgo(q.created_at)}</span>
                    {q.last_error && <span className="truncate" style={{ color: 'var(--danger)' }}>{q.last_error}</span>}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-xl p-2.5 text-[0.63rem]" style={{ background: 'color-mix(in srgb, var(--accent) 8%, transparent)', color: 'var(--muted)' }}>
            <b style={{ color: 'var(--text)' }}>Bot buyruqlari:</b> /holat — statistika · /kutilayotgan — navbat · /ariza &lt;id&gt; — arizani ochish · /rad &lt;id&gt; &lt;sabab&gt; — tez rad etish · /help
          </div>
        </div>
      </div>

      {/* AI */}
      <div className="card p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Bot size={16} style={{ color: 'var(--accent)' }} />
          <h3 className="text-sm font-bold">MARKETUZ AI</h3>
          <span className="badge" style={{ background: data.ai.configured ? 'color-mix(in srgb, var(--success) 16%, transparent)' : 'color-mix(in srgb, var(--danger) 16%, transparent)', color: data.ai.configured ? 'var(--success)' : 'var(--danger)' }}>{data.ai.configured ? 'ulangan' : 'sozlanmagan'}</span>
        </div>
        <div className="mt-2 grid gap-1 text-[0.7rem]" style={{ color: 'var(--muted)' }}>
          <div>Model: <b>{data.ai.model ?? '—'}</b></div>
          <div className="break-all">Base URL: <b>{data.ai_base}</b></div>
          <div>Vision: <b>{data.ai.vision ? 'faol' : 'sozlanmagan'}</b></div>
          <div>{data.ai.message}</div>
        </div>
        <button className="btn btn-ghost btn-sm mt-2" onClick={async () => {
          try { const r = await api<any>('/api/admin/integrations/ai/test', { method: 'POST', body: {} }); push('AI javob berdi: ' + r.sample.slice(0, 60) + '…', 'ok') }
          catch (e) { push((e as Error).message, 'err') }
        }}>AI ulanishini tekshirish</button>
      </div>
    </div>
  )
}
