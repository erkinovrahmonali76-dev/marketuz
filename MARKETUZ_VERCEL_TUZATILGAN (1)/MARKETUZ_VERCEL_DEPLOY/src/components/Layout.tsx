import { AnimatePresence, motion } from 'framer-motion'
import {
  Bell, Heart, Home, LayoutGrid, LogOut, MessageSquare, Package, PlusCircle, Search, Shield, Sparkles,
  Store, User, X, Menu, CheckCheck, ChevronRight,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { api } from '../lib/api'
import { Link, navigate, usePath } from '../lib/router'
import { useAuth, useNotify, useSocket, useToast } from '../lib/store'
import { ThemeToggle } from './ui'
import { initials, timeAgo } from '../lib/format'

const NAV = [
  { to: '/', label: 'Bosh sahifa' },
  { to: '/katalog', label: 'Kategoriyalar' },
  { to: '/katalog?sort=newest', label: 'Mahsulotlar' },
  { to: '/sotish', label: 'Sotuvchi bo‘lish' },
  { to: '/haqida', label: 'Biz haqimizda' },
]

export function Layout({ children }: { children: React.ReactNode }) {
  const { me } = useAuth()
  const { push } = useToast()
  const { refresh: refreshNotifications } = useNotify()
  const [query, setQuery] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [bellOpen, setBellOpen] = useState(false)
  const { path } = usePath()

  useSocket((msg) => {
    if (msg.type === 'message') {
      push('Yangi xabar keldi 💬', 'info')
      refreshNotifications()
    }
    if (msg.type === 'notification') refreshNotifications()
  })

  useEffect(() => {
    setMenuOpen(false)
    setProfileOpen(false)
    setBellOpen(false)
  }, [path])

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    navigate(query.trim() ? `/katalog?q=${encodeURIComponent(query.trim())}` : '/katalog')
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-50">
        <div className="glass border-b pb-0" style={{ borderTop: 0, borderLeft: 0, borderRight: 0 }}>
          <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4">
            <Link to="/" className="flex shrink-0 items-center gap-2.5" ariaLabel="MARKETUZ bosh sahifa">
              <LogoMark />
              <span className="hidden flex-col leading-none sm:flex">
                <span className="font-display text-[1.05rem] font-extrabold tracking-tight">MARKETUZ</span>
                <span className="text-[0.58rem] font-medium uppercase tracking-[0.16em]" style={{ color: 'var(--muted)' }}>marketplace</span>
              </span>
            </Link>

            <nav className="ml-3 hidden items-center gap-1 lg:flex">
              {NAV.map((n) => (
                <Link key={n.to} to={n.to} className="link-underline rounded-lg px-2.5 py-2 text-[0.8rem] font-medium" title={n.label}>
                  {n.label}
                </Link>
              ))}
            </nav>

            <form onSubmit={submit} className="ml-auto hidden w-full max-w-md items-center gap-1.5 md:flex">
              <div className="relative w-full">
                <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
                <input
                  className="input pl-9 pr-16"
                  placeholder="Mahsulot, brend yoki kategoriya…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  aria-label="Qidiruv"
                />
                <button type="submit" className="btn btn-primary btn-sm absolute right-1.5 top-1/2 -translate-y-1/2">Qidirish</button>
              </div>
            </form>

            <div className="ml-auto flex items-center gap-1.5 md:ml-0">
              <Link to="/katalog?ai=1" className="icon-btn" title="AI qidiruv" ariaLabel="AI qidiruv">
                <Sparkles size={17} style={{ color: 'var(--accent-2)' }} />
              </Link>
              <Link to="/sevimlilar" className="icon-btn relative hidden sm:inline-flex" title="Sevimlilar" ariaLabel="Sevimlilar">
                <Heart size={17} />
              </Link>
              <div className="relative">
                <button className="icon-btn relative" onClick={() => setBellOpen((o) => !o)} aria-label="Bildirishnomalar">
                  <Bell size={17} />
                  {me && <UnreadDot />}
                </button>
                {bellOpen && <NotificationsPanel onClose={() => setBellOpen(false)} />}
              </div>
              <ThemeToggle />
              {me ? (
                <div className="relative">
                  <button onClick={() => setProfileOpen((o) => !o)} className="ml-1 flex items-center gap-2 rounded-xl border px-1.5 py-1" style={{ borderColor: 'var(--border)' }} aria-label="Profil menyusi">
                    <Avatar name={me.name} src={me.avatar} size={26} />
                    <span className="hidden max-w-[7rem] truncate text-xs font-semibold sm:block">{me.name.split(' ')[0]}</span>
                  </button>
                  {profileOpen && <ProfileMenu onClose={() => setProfileOpen(false)} />}
                </div>
              ) : (
                <Link to="/kirish" className="btn btn-primary btn-sm ml-1 hidden sm:inline-flex">Kirish</Link>
              )}
              <button className="icon-btn lg:hidden" onClick={() => setMenuOpen((o) => !o)} aria-label="Menyu">
                {menuOpen ? <X size={18} /> : <Menu size={18} />}
              </button>
            </div>
          </div>

          <form onSubmit={submit} className="px-4 pb-3 md:hidden">
            <div className="relative">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
              <input className="input pl-9" placeholder="Qidirish…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Qidiruv" />
            </div>
          </form>

          <AnimatePresence>
            {menuOpen && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden lg:hidden">
                <div className="grid gap-1 border-t px-4 py-3">
                  {NAV.map((n) => (
                    <Link key={n.to} to={n.to} className="rounded-lg px-2 py-2.5 text-sm font-medium">{n.label}</Link>
                  ))}
                  <Link to="/sevimlilar" className="rounded-lg px-2 py-2.5 text-sm font-medium">Sevimlilar</Link>
                  {me?.role === 'admin' && <Link to="/admin" className="rounded-lg px-2 py-2.5 text-sm font-medium" >Admin panel</Link>}
                  {!me && <Link to="/kirish" className="btn btn-primary mt-2">Kirish</Link>}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </header>

      <main className="flex-1 pb-24 lg:pb-10">{children}</main>
      <Footer />
      <MobileNav />
      {me && <FloatingChat />}
    </div>
  )
}

function UnreadDot() {
  const { unread } = useNotify()
  if (!unread) return null
  return (
    <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full px-1 text-[0.6rem] font-bold text-white" style={{ background: 'var(--danger)' }}>
      {unread > 9 ? '9+' : unread}
    </span>
  )
}

function NotificationsPanel({ onClose }: { onClose: () => void }) {
  const { items, unread, markAll } = useNotify()
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [onClose])
  return (
    <div ref={ref} className="card absolute right-0 top-12 z-50 w-[min(92vw,22rem)] overflow-hidden p-0">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <div className="text-sm font-semibold">Bildirishnomalar {unread > 0 && <span className="ml-1 text-xs" style={{ color: 'var(--accent)' }}>{unread} yangi</span>}</div>
        <button onClick={markAll} className="inline-flex items-center gap-1 text-[0.7rem]" style={{ color: 'var(--accent)' }}><CheckCheck size={13} /> O‘qildi</button>
      </div>
      <div className="max-h-[60vh] overflow-y-auto">
        {items.length === 0 && <div className="px-4 py-8 text-center text-xs" style={{ color: 'var(--muted)' }}>Hozircha bildirishnoma yo‘q</div>}
        {items.slice(0, 12).map((n) => (
          <Link key={n.id} to={n.link || '/'} className="block border-b px-4 py-3 transition hover:bg-white/5" onClick={onClose}>
            <div className="flex items-start gap-2">
              {!n.read_at && <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: 'var(--accent)' }} />}
              <div className={!n.read_at ? '' : 'opacity-70'}>
                <div className="text-xs font-semibold">{n.title}</div>
                <div className="mt-0.5 line-clamp-2 text-[0.72rem]" style={{ color: 'var(--muted)' }}>{n.body}</div>
                <div className="mt-1 text-[0.62rem]" style={{ color: 'var(--muted)' }}>{timeAgo(n.created_at)}</div>
              </div>
            </div>
          </Link>
        ))}
      </div>
      <Link to="/kabinet#bildirishnomalar" className="flex items-center justify-center gap-1 px-4 py-2.5 text-[0.72rem] font-semibold" style={{ color: 'var(--accent)' }}>
        Barchasini ko‘rish <ChevronRight size={12} />
      </Link>
    </div>
  )
}

function ProfileMenu({ onClose }: { onClose: () => void }) {
  const { me, logout } = useAuth()
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [onClose])
  if (!me) return null
  const items = [
    ...(me.role === 'seller' || me.role === 'admin' ? [{ to: '/kabinet/sotuvchi', label: 'Sotuvchi kabineti', icon: <Store size={14} /> }] : []),
    { to: '/kabinet', label: 'Profil va sozlamalar', icon: <User size={14} /> },
    { to: '/buyurtmalar', label: 'Buyurtmalarim', icon: <Package size={14} /> },
    { to: '/chatlar', label: 'Xabarlar', icon: <MessageSquare size={14} /> },
    { to: '/sevimlilar', label: 'Sevimlilar', icon: <Heart size={14} /> },
    ...(me.role === 'admin' ? [{ to: '/admin', label: 'Admin panel', icon: <Shield size={14} /> }] : []),
  ]
  return (
    <div ref={ref} className="card absolute right-0 top-12 z-50 w-60 overflow-hidden p-0">
      <div className="border-b px-4 py-3">
        <div className="text-sm font-semibold">{me.name}</div>
        <div className="text-[0.7rem]" style={{ color: 'var(--muted)' }}>{me.email}</div>
        <div className="mt-1.5 flex gap-1">
          <span className="chip text-[0.6rem]">{me.role === 'seller' ? 'Sotuvchi' : me.role === 'admin' ? 'Administrator' : 'Xaridor'}</span>
          {me.verified && <span className="chip text-[0.6rem]" style={{ color: 'var(--accent-2)' }}>✓ Ishonchli</span>}
        </div>
      </div>
      {items.map((i) => (
        <Link key={i.to} to={i.to} className="flex items-center gap-2 px-4 py-2.5 text-xs font-medium transition hover:bg-white/5" onClick={onClose}>
          {i.icon} {i.label}
        </Link>
      ))}
      <button
        onClick={async () => {
          await logout()
          onClose()
          navigate('/')
        }}
        className="flex w-full items-center gap-2 border-t px-4 py-2.5 text-xs font-medium"
        style={{ color: 'var(--danger)' }}
      >
        <LogOut size={14} /> Chiqish
      </button>
    </div>
  )
}

function FloatingChat() {
  return (
    <Link to="/chatlar" className="fixed bottom-24 right-4 z-40 hidden h-12 w-12 place-items-center rounded-full text-white shadow-xl lg:grid" ariaLabel="Xabarlar" title="Xabarlar">
      <span className="grid h-12 w-12 place-items-center rounded-full" style={{ background: 'linear-gradient(135deg, var(--accent), var(--accent-2))', boxShadow: '0 16px 40px -16px var(--accent)' }}>
        <MessageSquare size={20} />
      </span>
    </Link>
  )
}

function MobileNav() {
  const { path } = usePath()
  const { me } = useAuth()
  const items = [
    { to: '/', label: 'Bosh', icon: <Home size={19} /> },
    { to: '/katalog', label: 'Katalog', icon: <LayoutGrid size={19} /> },
    { to: '/sotish', label: 'Sotish', icon: <PlusCircle size={19} />, cta: true },
    { to: '/chatlar', label: 'Xabarlar', icon: <MessageSquare size={19} /> },
    { to: me ? '/kabinet' : '/kirish', label: me ? 'Profil' : 'Kirish', icon: <User size={19} /> },
  ]
  return (
    <nav className="glass safe-bottom fixed inset-x-0 bottom-0 z-50 border-t lg:hidden">
      <div className="grid grid-cols-5">
        {items.map((i) => {
          const active = i.to === '/' ? path === '/' : path.startsWith(i.to.split('?')[0])
          return (
            <Link key={i.to} to={i.to} className="flex flex-col items-center gap-1 py-2.5 text-[0.6rem] font-medium">
              <span className={i.cta ? 'grid h-9 w-9 place-items-center rounded-xl text-white' : ''} style={i.cta ? { background: 'linear-gradient(135deg, var(--accent), var(--accent-2))' } : { color: active ? 'var(--accent)' : 'var(--muted)' }}>
                {i.icon}
              </span>
              <span style={{ color: i.cta ? 'var(--text)' : active ? 'var(--accent)' : 'var(--muted)' }}>{i.label}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}

export function Footer() {
  const { me } = useAuth()
  const [phone, setPhone] = useState('')
  useEffect(() => {
    api<{ settings: { support_phone: string } }>('/api/status').then((d) => setPhone(d.settings.support_phone)).catch(() => {})
  }, [])
  return (
    <footer className="mt-10 border-t" style={{ background: 'color-mix(in srgb, var(--surface) 55%, transparent)' }}>
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <div className="flex items-center gap-2">
            <LogoMark />
            <span className="font-display text-base font-extrabold">MARKETUZ</span>
          </div>
          <p className="mt-3 max-w-xs text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
            O‘zbekiston uchun ko‘p sotuvchili marketplace. Soting, xarid qiling va yangi imkoniyatlarni kashf eting.
          </p>
          <div className="mt-3 flex gap-2">
            <a className="chip" href="https://t.me/akramovx7" target="_blank" rel="noreferrer">Telegram</a>
            <span className="chip">{phone || '+998 90 000 00 00'}</span>
          </div>
        </div>
        <div>
          <div className="mb-3 text-xs font-bold uppercase tracking-wide">Marketplace</div>
          <ul className="space-y-2 text-xs" style={{ color: 'var(--muted)' }}>
            <li><Link to="/katalog">Barcha mahsulotlar</Link></li>
            <li><Link to="/katalog?sort=popular">Eng ko‘p ko‘rilganlar</Link></li>
            <li><Link to="/katalog?discount=1">Chegirmalar</Link></li>
            <li><Link to="/sotuvchilar">Ishonchli sotuvchilar</Link></li>
          </ul>
        </div>
        <div>
          <div className="mb-3 text-xs font-bold uppercase tracking-wide">Sotuvchilar uchun</div>
          <ul className="space-y-2 text-xs" style={{ color: 'var(--muted)' }}>
            <li><Link to="/sotish">Mahsulot joylashtirish</Link></li>
            <li><Link to="/kabinet/sotuvchi">Sotuvchi kabineti</Link></li>
            <li><Link to="/haqida">Qanday ishlaydi</Link></li>
            <li><Link to="/haqida#ai">MARKETUZ AI</Link></li>
          </ul>
        </div>
        <div>
          <div className="mb-3 text-xs font-bold uppercase tracking-wide">Ma’lumot</div>
          <ul className="space-y-2 text-xs" style={{ color: 'var(--muted)' }}>
            <li><Link to="/haqida">Biz haqimizda</Link></li>
            <li><Link to="/buyurtmalar">Yetkazib berish</Link></li>
            <li><Link to="/kabinet">Profil</Link></li>
            {me?.role === 'admin' && <li><Link to="/admin">Admin panel</Link></li>}
          </ul>
        </div>
      </div>
      <div className="border-t px-4 py-4 text-center text-[0.7rem]" style={{ color: 'var(--muted)' }}>
        © {new Date().getFullYear()} MARKETUZ — Savdo uchun yangi imkoniyat! · Barcha narxlar UZS (so‘m)da.
      </div>
    </footer>
  )
}

export function LogoMark({ size = 34 }: { size?: number }) {
  return (
    <span className="grid place-items-center rounded-xl" style={{ width: size, height: size, background: 'linear-gradient(135deg, var(--accent), var(--accent-2))', boxShadow: '0 10px 26px -12px var(--accent)' }}>
      <svg width={size * 0.58} height={size * 0.58} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 19V7l6 5 2-2 2 2 6-5v12" opacity=".95" />
        <circle cx="18" cy="6" r="1.6" fill="#fff" stroke="none" />
      </svg>
    </span>
  )
}

export function Avatar({ name, src, size = 32 }: { name: string; src?: string | null; size?: number }) {
  if (src) return <img src={src} alt={name} width={size} height={size} className="rounded-full object-cover" style={{ width: size, height: size }} />
  return (
    <span className="grid place-items-center rounded-full text-[0.7rem] font-bold text-white" style={{ width: size, height: size, background: 'linear-gradient(135deg, var(--accent), var(--accent-2))' }}>
      {initials(name)}
    </span>
  )
}
