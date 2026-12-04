import { Clock, Heart } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { UZS, timeAgo } from '../lib/format'
import { Link, navigate } from '../lib/router'
import { useAuth } from '../lib/store'
import { ProductCard } from '../components/ProductCard'
import { Empty, Loading, SectionHead } from '../components/ui'

type Fav = {
  id: string; title: string; price: number; old_price: number | null; image: string | null; region: string;
  rating: number; seller_name: string; saved_at: string; price_changed: boolean
}
type History = { id: string; title: string; price: number; image: string | null; viewed_at: string; category_name: string }

export default function Favorites({ tab = 'favorites' }: { tab?: 'favorites' | 'history' }) {
  const { me, loading } = useAuth()
  const [favorites, setFavorites] = useState<Fav[] | null>(null)
  const [history, setHistory] = useState<History[] | null>(null)

  useEffect(() => {
    if (!me) return
    api<{ items: Fav[] }>('/api/favorites').then((d) => setFavorites(d.items)).catch(() => setFavorites([]))
    api<{ items: History[] }>('/api/history').then((d) => setHistory(d.items)).catch(() => setHistory([]))
  }, [me, tab])

  if (loading) return <Loading />
  if (!me) {
    navigate('/kirish?next=/sevimlilar')
    return null
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <SectionHead
        eyebrow="Kabinet"
        title={tab === 'favorites' ? 'Sevimlilar' : 'Ko‘rilgan mahsulotlar'}
        note="Narx o‘zgarganda sizga bildirishnoma keladi"
        action={
          <div className="flex gap-1.5">
            <Link to="/sevimlilar" className={`chip ${tab === 'favorites' ? 'chip-active' : ''}`}><Heart size={12} /> Sevimlilar</Link>
            <Link to="/kabinet/tarix" className={`chip ${tab === 'history' ? 'chip-active' : ''}`}><Clock size={12} /> Tarix</Link>
          </div>
        }
      />

      {tab === 'favorites' ? (
        !favorites ? <Loading /> : favorites.length === 0 ? (
          <Empty title="Sevimlilar bo‘sh" note="Mahsulot kartochkasidagi yurak belgisini bosing — shu yerda saqlanadi." action={<Link to="/katalog" className="btn btn-primary btn-sm">Katalogga o‘tish</Link>} />
        ) : (
          <div className="product-grid">
            {favorites.map((f) => (
              <div key={f.id} className="relative">
                <ProductCard p={{ ...f, seller_verified: false, views: 0, rating_count: 0, favorites_count: 0, rating: f.rating ?? 0, weight_g: 0, condition: 'new', brand: null, category_name: 'Sevimli', category_slug: '', seller_id: '', seller_name: f.seller_name, status: 'approved', district: '', created_at: f.saved_at } as any} />
                {f.price_changed && <span className="badge absolute left-2 top-12" style={{ background: 'var(--warn)', color: '#1a1205' }}>Narx o‘zgardi</span>}
              </div>
            ))}
          </div>
        )
      ) : !history ? <Loading /> : history.length === 0 ? (
        <Empty title="Tarix bo‘sh" note="Mahsulotlarni ko‘rganingizda shu yerda paydo bo‘ladi." action={<Link to="/katalog" className="btn btn-primary btn-sm">Katalogga o‘tish</Link>} />
      ) : (
        <div className="card divide-y p-0">
          {history.map((h) => (
            <Link key={h.id} to={`/mahsulot/${h.id}`} className="flex items-center gap-3 p-3 transition hover:bg-white/5">
              {h.image ? <img src={h.image} alt="" className="h-12 w-12 rounded-lg object-cover" /> : <span className="h-12 w-12 rounded-lg" style={{ background: 'var(--accent-soft)' }} />}
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-semibold">{h.title}</div>
                <div className="text-[0.68rem]" style={{ color: 'var(--muted)' }}>{h.category_name} · {UZS(h.price)}</div>
              </div>
              <span className="text-[0.65rem]" style={{ color: 'var(--muted)' }}>{timeAgo(h.viewed_at)}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
