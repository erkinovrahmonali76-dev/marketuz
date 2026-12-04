import { motion } from 'framer-motion'
import {
  ArrowRight, BadgeCheck, Bot, Boxes, Clock, Eye, Flame, Gift, MapPin, MessageSquare,
  PackageCheck, ScanLine, ShieldCheck, Sparkles, Store, TrendingUp, Truck, Users, Zap,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { api, type Category, type Product } from '../lib/api'
import { discountPercent, UZS } from '../lib/format'
import { Link, navigate } from '../lib/router'
import { useAuth } from '../lib/store'
import { ProductCard, ProductCardSkeleton } from '../components/ProductCard'
import { SectionHead, Stars } from '../components/ui'
import { Avatar } from '../components/Layout'

type HomeData = {
  categories: Category[]
  newest: Product[]
  popular: Product[]
  recommended: Product[]
  discounted: Product[]
  trusted: { id: string; name: string; avatar: string | null; region: string; products: number; rating: number }[]
  local: Product[]
  daily: Product | null
  banners: { id: string; title: string; subtitle: string; cta: string; link: string; theme: string }[]
  stats: { users: number; sellers: number; products: number; views: number; regions: number; reviews: number }
  region: string | null
}

/**
 * The API can temporarily return partial data while the database is being
 * configured or migrated. Normalize every collection before rendering so a
 * missing `banners` / `discounted` field cannot crash the entire React tree.
 */
function normalizeHomeData(input: unknown): HomeData {
  const raw = input && typeof input === 'object' ? input as Record<string, unknown> : {}
  const source = raw.data && typeof raw.data === 'object'
    ? raw.data as Record<string, unknown>
    : raw
  const statsRaw = source.stats && typeof source.stats === 'object'
    ? source.stats as Record<string, unknown>
    : {}
  const numberOrZero = (value: unknown) => {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : 0
  }
  const asArray = <T,>(value: unknown): T[] => Array.isArray(value) ? value as T[] : []

  return {
    categories: asArray<Category>(source.categories),
    newest: asArray<Product>(source.newest),
    popular: asArray<Product>(source.popular),
    recommended: asArray<Product>(source.recommended),
    discounted: asArray<Product>(source.discounted),
    trusted: asArray<HomeData['trusted'][number]>(source.trusted),
    local: asArray<Product>(source.local),
    daily: source.daily && typeof source.daily === 'object' ? source.daily as Product : null,
    banners: asArray<HomeData['banners'][number]>(source.banners),
    stats: {
      users: numberOrZero(statsRaw.users),
      sellers: numberOrZero(statsRaw.sellers),
      products: numberOrZero(statsRaw.products),
      views: numberOrZero(statsRaw.views),
      regions: numberOrZero(statsRaw.regions),
      reviews: numberOrZero(statsRaw.reviews),
    },
    region: typeof source.region === 'string' ? source.region : null,
  }
}

const ICONS: Record<string, React.ReactNode> = {
  Smartphone: <span>📱</span>, Laptop: <span>💻</span>, Cpu: <span>🔌</span>, Shirt: <span>👕</span>,
  Footprints: <span>👟</span>, Lamp: <span>🏠</span>, WashingMachine: <span>🧺</span>, Dumbbell: <span>🏋️</span>,
  Car: <span>🚗</span>, Sparkles: <span>💅</span>, Baby: <span>🍼</span>, Watch: <span>⌚</span>,
  BookOpen: <span>📚</span>, Sofa: <span>🛋️</span>, Package: <span>📦</span>,
}

export default function Home() {
  const { me } = useAuth()
  const [data, setData] = useState<HomeData | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api<unknown>('/api/home')
      .then((result) => setData(normalizeHomeData(result)))
      .catch((e) => setError(e instanceof Error ? e.message : 'Ma’lumotlarni yuklab bo‘lmadi'))
  }, [])

  if (error) return <div className="mx-auto max-w-3xl px-4 py-20 text-center text-sm" style={{ color: 'var(--danger)' }}>{error}</div>
  if (!data) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10">
        <div className="skeleton h-72 w-full rounded-3xl" />
        <div className="mt-8 product-grid">
          {Array.from({ length: 8 }).map((_, i) => <ProductCardSkeleton key={i} />)}
        </div>
      </div>
    )
  }

  const { stats } = data

  return (
    <div>
      {/* hero */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 grid-noise opacity-[0.35]" />
        <div className="relative mx-auto max-w-7xl px-4 pb-10 pt-10 sm:pt-16">
          <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55 }} className="mx-auto max-w-3xl text-center">
            <span className="chip mx-auto" style={{ color: 'var(--accent)' }}>
              <Sparkles size={12} /> AI bilan ishlaydigan marketplace
            </span>
            <h1 className="mt-4 font-display text-[2rem] font-extrabold leading-[1.08] sm:text-5xl lg:text-[3.4rem]">
              O‘zingizga kerakli <span className="gradient-text">mahsulotni toping!</span>
            </h1>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed sm:text-base" style={{ color: 'var(--muted)' }}>
              Soting, xarid qiling va yangi imkoniyatlarni kashf eting.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
              <Link to="/katalog" className="btn btn-primary px-6 py-3">
                Mahsulotlarni ko‘rish <ArrowRight size={16} />
              </Link>
              <Link to="/sotish" className="btn btn-ghost px-6 py-3">
                <Store size={16} /> Mahsulot joylashtirish
              </Link>
            </div>
            <HeroSearch />
            <div className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[0.72rem]" style={{ color: 'var(--muted)' }}>
              <span className="inline-flex items-center gap-1.5"><ShieldCheck size={13} style={{ color: 'var(--success)' }} /> Admin tekshiruvi</span>
              <span className="inline-flex items-center gap-1.5"><Bot size={13} style={{ color: 'var(--accent-2)' }} /> AI tavsiyalar</span>
              <span className="inline-flex items-center gap-1.5"><ScanLine size={13} style={{ color: 'var(--accent)' }} /> QR kod</span>
              <span className="inline-flex items-center gap-1.5"><MessageSquare size={13} style={{ color: 'var(--accent)' }} /> Real-time chat</span>
            </div>
          </motion.div>

          {data.banners.length > 0 && (
            <div className="mt-10 grid gap-3 sm:grid-cols-2">
              {data.banners.slice(0, 2).map((b, i) => (
                <motion.div key={b.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.08 }}>
                  <Link
                    to={b.link || '/katalog'}
                    className="group relative flex min-h-[132px] flex-col justify-between overflow-hidden rounded-2xl border p-5"
                    style={{
                      borderColor: 'var(--border)',
                      background:
                        b.theme === 'cyan'
                          ? 'linear-gradient(120deg, rgba(6,182,212,.16), rgba(37,99,235,.12))'
                          : 'linear-gradient(120deg, rgba(37,99,235,.18), rgba(139,92,246,.12))',
                    }}
                  >
                    <div className="pointer-events-none absolute -right-8 -top-10 h-40 w-40 rounded-full opacity-40 blur-2xl" style={{ background: 'var(--accent)' }} />
                    <div>
                      <h3 className="font-display text-lg font-bold sm:text-xl">{b.title}</h3>
                      <p className="mt-1 max-w-sm text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>{b.subtitle}</p>
                    </div>
                    <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                      {b.cta} <ArrowRight size={13} className="transition group-hover:translate-x-1" />
                    </span>
                  </Link>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* categories */}
      <section className="mx-auto max-w-7xl px-4 py-8">
        <SectionHead eyebrow="Katalog" title="Mashhur kategoriyalar" action={<Link to="/katalog" className="btn btn-ghost btn-sm">Barchasi <ArrowRight size={13} /></Link>} />
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5 lg:grid-cols-8">
          {data.categories.map((c, i) => (
            <motion.div key={c.id} initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.025 }}>
              <Link to={`/katalog?category=${c.slug}`} className="card group flex flex-col items-center gap-1.5 px-2 py-4 text-center transition hover:-translate-y-1">
                <span className="grid h-10 w-10 place-items-center rounded-xl text-xl" style={{ background: `color-mix(in srgb, ${c.color} 16%, transparent)` }}>
                  {ICONS[c.icon] ?? <Boxes size={18} style={{ color: c.color }} />}
                </span>
                <span className="line-clamp-2 text-[0.7rem] font-semibold leading-tight">{c.name}</span>
                <span className="text-[0.62rem]" style={{ color: 'var(--muted)' }}>{c.count} ta</span>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>

      {/* daily product */}
      {data.daily && (
        <section className="mx-auto max-w-7xl px-4 py-8">
          <div className="card relative overflow-hidden p-0">
            <div className="grid gap-0 md:grid-cols-2">
              <div className="relative h-64 md:h-full md:min-h-[320px]">
                <img src={data.daily.images?.[0] ?? data.daily.image ?? ''} alt={data.daily.title} className="h-full w-full object-cover" />
                <span className="badge absolute left-4 top-4" style={{ background: 'var(--accent)', color: '#fff' }}>
                  <Zap size={11} /> KUN MAHSULOTI
                </span>
              </div>
              <div className="flex flex-col justify-center gap-3 p-6 sm:p-8">
                <div className="flex items-center gap-2 text-[0.7rem]" style={{ color: 'var(--muted)' }}>
                  <span>{data.daily.category_name}</span>
                  {data.daily.seller_verified && <span className="inline-flex items-center gap-1" style={{ color: 'var(--accent-2)' }}><BadgeCheck size={12} /> Ishonchli</span>}
                </div>
                <h3 className="font-display text-2xl font-bold sm:text-3xl">{data.daily.title}</h3>
                <div className="flex items-center gap-2">
                  <Stars value={data.daily.rating} count={data.daily.rating_count} />
                  <span className="text-[0.7rem]" style={{ color: 'var(--muted)' }}>{data.daily.views} ko‘rish</span>
                </div>
                <p className="line-clamp-3 text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>{data.daily.description}</p>
                <div className="flex items-end gap-3">
                  <span className="font-display text-2xl font-extrabold">{UZS(data.daily.price)}</span>
                  {data.daily.old_price && <span className="text-sm line-through" style={{ color: 'var(--muted)' }}>{UZS(data.daily.old_price)}</span>}
                  {discountPercent(data.daily) > 0 && <span className="badge" style={{ background: 'var(--success)', color: '#fff' }}>−{discountPercent(data.daily)}%</span>}
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Link to={`/mahsulot/${data.daily.id}`} className="btn btn-primary">Batafsil <ArrowRight size={14} /></Link>
                  <span className="chip"><MapPin size={11} /> {data.daily.region}</span>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* new products */}
      <ProductsSection eyebrow="Yangi" title="Yangi mahsulotlar" items={data.newest} icon={<Clock size={14} />} link="/katalog?sort=newest" />

      {/* discounts */}
      {data.discounted.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-8">
          <SectionHead eyebrow="Chegirmalar" title="Chegirmadagi mahsulotlar" note="Narxlar cheklangan vaqt uchun" action={<Link to="/katalog?discount=1" className="btn btn-ghost btn-sm"><Gift size={13} /> Barchasi</Link>} />
          <div className="product-grid">
            {data.discounted.map((p) => <ProductCard key={p.id} p={p} />)}
          </div>
        </section>
      )}

      {/* popular */}
      <ProductsSection eyebrow="Trendda" title="Eng ko‘p ko‘rilganlar" items={data.popular} icon={<Flame size={14} />} link="/katalog?sort=popular" />

      {/* recommended */}
      <section className="mx-auto max-w-7xl px-4 py-8">
        <SectionHead
          eyebrow="AI tavsiya"
          title="Sizga tavsiya etilganlar"
          note={me ? 'Qiziqishlaringiz va ko‘rgan mahsulotlaringiz asosida' : 'Reytingi yuqori mahsulotlar'}
          action={<Link to="/katalog?ai=1" className="btn btn-ghost btn-sm"><Sparkles size={13} /> AI qidiruv</Link>}
        />
        <div className="product-grid">
          {data.recommended.map((p) => <ProductCard key={p.id} p={p} />)}
        </div>
      </section>

      {/* trusted sellers */}
      <section className="mx-auto max-w-7xl px-4 py-8">
        <SectionHead eyebrow="Ishonch" title="Ishonchli sotuvchilar" note="Admin tomonidan tekshirilgan do‘konlar" action={<Link to="/sotuvchilar" className="btn btn-ghost btn-sm">Barchasi</Link>} />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {data.trusted.map((s) => (
            <Link key={s.id} to={`/sotuvchi/${s.id}`} className="card flex flex-col items-center gap-2 p-4 text-center transition hover:-translate-y-1">
              <Avatar name={s.name} src={s.avatar} size={44} />
              <div className="line-clamp-1 text-xs font-semibold">{s.name}</div>
              <div className="text-[0.65rem]" style={{ color: 'var(--muted)' }}>{s.region}</div>
              <div className="flex items-center gap-1 text-[0.65rem]">
                <BadgeCheck size={12} style={{ color: 'var(--accent-2)' }} /> {s.products} mahsulot
              </div>
              <Stars value={s.rating} size={10} />
            </Link>
          ))}
        </div>
      </section>

      {/* local */}
      <ProductsSection
        eyebrow="Yaqin atrofda"
        title={data.region ? `${data.region} viloyatidagi mahsulotlar` : 'Hududingizdagi mahsulotlar'}
        items={data.local}
        icon={<MapPin size={14} />}
        link="/katalog"
      />

      {/* stats */}
      <section className="mx-auto max-w-7xl px-4 py-8">
        <div className="card relative overflow-hidden p-6 sm:p-10">
          <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full opacity-30 blur-3xl" style={{ background: 'var(--accent-2)' }} />
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Foydalanuvchilar', value: stats.users, icon: <Users size={16} /> },
              { label: 'Sotuvchilar', value: stats.sellers, icon: <Store size={16} /> },
              { label: 'Mahsulotlar', value: stats.products, icon: <Boxes size={16} /> },
              { label: 'Ko‘rishlar', value: stats.views, icon: <Eye size={16} /> },
            ].map((s) => (
              <div key={s.label} className="flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-xl" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>{s.icon}</span>
                <div>
                  <div className="font-display text-2xl font-extrabold">{new Intl.NumberFormat('uz-UZ').format(s.value)}</div>
                  <div className="text-[0.7rem]" style={{ color: 'var(--muted)' }}>{s.label}</div>
                </div>
              </div>
            ))}
          </div>
          <p className="mt-6 text-[0.7rem]" style={{ color: 'var(--muted)' }}>
            Barcha raqamlar platformaning real bazasidan olinadi · {stats.regions} viloyat qamrab olingan · {stats.reviews} izoh
          </p>
        </div>
      </section>

      {/* advantages */}
      <section className="mx-auto max-w-7xl px-4 py-8">
        <SectionHead eyebrow="Afzalliklar" title="Nega MARKETUZ?" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[
            { icon: <ShieldCheck size={18} />, title: 'Admin tekshiruvi', text: 'Har bir e’lon admin tomonidan ko‘rib chiqiladi, shubhali e’lonlar bloklanadi.' },
            { icon: <Bot size={18} />, title: 'MARKETUZ AI', text: 'Til bilan qidiruv, tavsiyalar, tavsif yozish va tarjima — bitta yordamchida.' },
            { icon: <MessageSquare size={18} />, title: 'Real-time chat', text: 'Sotuvchi bilan to‘g‘ridan-to‘g‘ri yozishing — xabarlar bir zumda yetib boradi.' },
            { icon: <Truck size={18} />, title: 'Yetkazib berish', text: 'Viloyat va tumanni tanlang, buyurtma holatini real vaqtda kuzatib boring.' },
            { icon: <ScanLine size={18} />, title: 'QR kod', text: 'Har bir tasdiqlangan mahsulot uchun QR kod — do‘stlaringiz bilan ulashing.' },
            { icon: <PackageCheck size={18} />, title: 'Sotuvchi kabineti', text: 'Statistika, ko‘rishlar, sevimlilar va arizalar holati — hammasi bir joyda.' },
          ].map((f) => (
            <div key={f.title} className="card p-5">
              <span className="grid h-10 w-10 place-items-center rounded-xl" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>{f.icon}</span>
              <h3 className="mt-3 text-sm font-bold">{f.title}</h3>
              <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-7xl px-4 py-10">
        <div className="relative overflow-hidden rounded-3xl border p-8 text-center sm:p-12" style={{ borderColor: 'var(--border)', background: 'linear-gradient(120deg, rgba(37,99,235,.18), rgba(6,182,212,.12))' }}>
          <div className="pointer-events-none absolute inset-0 grid-noise opacity-20" />
          <h2 className="relative font-display text-2xl font-extrabold sm:text-3xl">Mahsulotingizni bugun soting</h2>
          <p className="relative mx-auto mt-2 max-w-lg text-sm" style={{ color: 'var(--muted)' }}>
            Ro‘yxatdan o‘ting, e’loningizni joylashtiring va AI yordamida professional tavsif yarating. Joylashtirish bepul.
          </p>
          <div className="relative mt-5 flex flex-wrap justify-center gap-2">
            <Link to="/sotish" className="btn btn-primary px-6 py-3"><Store size={16} /> Mahsulot joylashtirish</Link>
            <Link to="/royxatdan-otish?role=seller" className="btn btn-ghost px-6 py-3">Sotuvchi bo‘lish <TrendingUp size={15} /></Link>
          </div>
        </div>
      </section>
    </div>
  )
}

function HeroSearch() {
  const [q, setQ] = useState('')
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        navigate(q.trim() ? `/katalog?ai=${encodeURIComponent(q.trim())}` : '/katalog')
      }}
      className="mx-auto mt-6 flex max-w-xl items-center gap-2 rounded-2xl border p-1.5"
      style={{ borderColor: 'var(--border-strong)', background: 'var(--panel)', backdropFilter: 'blur(14px)' }}
    >
      <Sparkles size={16} className="ml-2 shrink-0" style={{ color: 'var(--accent-2)' }} />
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Masalan: 2 million so‘mgacha telefon kerak…"
        className="w-full bg-transparent px-1 py-2 text-sm outline-none"
        aria-label="AI qidiruv"
      />
      <button className="btn btn-primary btn-sm shrink-0" type="submit">AI qidiruv</button>
    </form>
  )
}

function ProductsSection({ eyebrow, title, items, icon, link }: { eyebrow: string; title: string; items: Product[]; icon?: React.ReactNode; link: string }) {
  return (
    <section className="mx-auto max-w-7xl px-4 py-8">
      <SectionHead
        eyebrow={eyebrow}
        title={title}
        action={<Link to={link} className="btn btn-ghost btn-sm">{icon} Barchasi <ArrowRight size={13} /></Link>}
      />
      <div className="product-grid">
        {items.slice(0, 8).map((p) => <ProductCard key={p.id} p={p} />)}
      </div>
    </section>
  )
}
