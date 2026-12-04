import { BadgeCheck, MapPin, Package } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api, type Product } from '../lib/api'
import { timeAgo } from '../lib/format'
import { Link } from '../lib/router'
import { ProductCard } from '../components/ProductCard'
import { Avatar } from '../components/Layout'
import { Empty, Loading, SectionHead, Stars } from '../components/ui'

type Seller = { id: string; name: string; avatar: string | null; region: string; district: string; verified: boolean; products: number; rating: number; reviews: number; created_at: string }

export function SellersList() {
  const [items, setItems] = useState<Seller[] | null>(null)
  useEffect(() => {
    api<{ items: Seller[] }>('/api/sellers').then((d) => setItems(d.items)).catch(() => setItems([]))
  }, [])
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <SectionHead eyebrow="Sotuvchilar" title="Sotuvchilar" note="Ishonchli belgisi admin tomonidan beriladi" />
      {!items ? <Loading /> : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((s) => (
            <Link key={s.id} to={`/sotuvchi/${s.id}`} className="card flex items-center gap-3 p-4 transition hover:-translate-y-0.5">
              <Avatar name={s.name} src={s.avatar} size={46} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5"><span className="truncate text-sm font-bold">{s.name}</span>{s.verified && <BadgeCheck size={14} style={{ color: 'var(--accent-2)' }} />}</div>
                <div className="text-[0.68rem]" style={{ color: 'var(--muted)' }}><MapPin size={9} className="inline" /> {s.region} · {s.products} mahsulot</div>
                <Stars value={s.rating} size={10} count={s.reviews} />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

export function SellerProfile({ id }: { id: string }) {
  const [data, setData] = useState<{ seller: Seller & { about: string }; stats: { products: number; views: number; favorites: number }; products: Product[] } | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    api(`/api/sellers/${id}`).then(setData).catch((e) => setError(e.message))
  }, [id])
  if (error) return <div className="mx-auto max-w-3xl px-4 py-16"><Empty title="Sotuvchi topilmadi" note={error} /></div>
  if (!data) return <Loading />
  const { seller, stats } = data
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="card flex flex-wrap items-center gap-4 p-6">
        <Avatar name={seller.name} src={seller.avatar} size={64} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h1 className="font-display text-xl font-bold">{seller.name}</h1>
            {seller.verified && <BadgeCheck size={18} style={{ color: 'var(--accent-2)' }} />}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-[0.7rem]" style={{ color: 'var(--muted)' }}>
            <span><MapPin size={10} className="inline" /> {seller.region}, {seller.district}</span>
            <span>·</span><Stars value={seller.rating} size={11} count={seller.reviews} />
            <span>·</span><span>{timeAgo(seller.created_at)} dan beri</span>
          </div>
          {seller.about && <p className="mt-2 max-w-xl text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>{seller.about}</p>}
        </div>
        <div className="flex gap-4 text-center">
          <div><div className="font-display text-lg font-bold">{stats.products}</div><div className="text-[0.62rem]" style={{ color: 'var(--muted)' }}>mahsulot</div></div>
          <div><div className="font-display text-lg font-bold">{stats.views}</div><div className="text-[0.62rem]" style={{ color: 'var(--muted)' }}>ko‘rish</div></div>
          <div><div className="font-display text-lg font-bold">{stats.favorites}</div><div className="text-[0.62rem]" style={{ color: 'var(--muted)' }}>sevimli</div></div>
        </div>
      </div>

      <SectionHead eyebrow="Do‘kon" title="Mahsulotlar" note={`${data.products.length} ta faol e’lon`} />
      {data.products.length ? <div className="product-grid">{data.products.map((p) => <ProductCard key={p.id} p={p} />)}</div> : (
        <Empty title="Mahsulot yo‘q" note="Bu sotuvchida hozircha tasdiqlangan mahsulot yo‘q." action={<Link to="/katalog" className="btn btn-ghost btn-sm"><Package size={13} /> Katalog</Link>} />
      )}
      <div className="mt-6"><button className="btn btn-ghost btn-sm" onClick={() => window.history.back()}>← Orqaga</button></div>
    </div>
  )
}
