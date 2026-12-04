import { Heart, MapPin, ShieldCheck, Eye } from 'lucide-react'
import { useState } from 'react'
import { api, type Product } from '../lib/api'
import { discountPercent, UZS, weight } from '../lib/format'
import { Link } from '../lib/router'
import { useAuth, useToast } from '../lib/store'

export function ProductCard({ p, compact }: { p: Product; compact?: boolean }) {
  const { me } = useAuth()
  const { push } = useToast()
  const [fav, setFav] = useState(Boolean(p.favorite))
  const [busy, setBusy] = useState(false)
  const discount = discountPercent(p)

  const toggleFav = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (!me) {
      push('Sevimlilarga qo‘shish uchun tizimga kiring', 'info')
      return
    }
    if (busy) return
    setBusy(true)
    try {
      const res = await api<{ favorite: boolean }>(`/api/favorites/${p.id}`, { method: 'POST', body: {} })
      setFav(res.favorite)
      push(res.favorite ? 'Sevimlilarga qo‘shildi' : 'Sevimlilardan olib tashlandi', 'ok')
    } catch (err) {
      push((err as Error).message, 'err')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Link to={`/mahsulot/${p.id}`} className="product-card group">
      <div className="relative overflow-hidden" style={{ background: 'color-mix(in srgb, var(--accent) 6%, var(--surface))' }}>
        <div className={compact ? 'h-32' : 'h-40 sm:h-44'}>
          {p.image ? (
            <img src={p.image} alt={p.title} loading="lazy" className="h-full w-full object-cover" />
          ) : (
            <div className="grid h-full w-full place-items-center text-4xl opacity-30">📦</div>
          )}
        </div>
        <div className="absolute left-2 top-2 flex flex-col gap-1">
          {discount > 0 && (
            <span className="badge" style={{ background: 'var(--danger)', color: '#fff' }}>−{discount}%</span>
          )}
          {p.condition !== 'new' && (
            <span className="badge" style={{ background: 'rgba(0,0,0,.55)', color: '#fff', backdropFilter: 'blur(6px)' }}>
              {p.condition === 'used' ? 'Ishlatilgan' : 'Qadoqlangan'}
            </span>
          )}
        </div>
        <button
          onClick={toggleFav}
          className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full transition"
          style={{ background: 'rgba(8,12,22,.55)', color: fav ? '#fb7185' : '#fff', backdropFilter: 'blur(8px)' }}
          aria-label={fav ? 'Sevimlilardan olib tashlash' : 'Sevimlilarga qo‘shish'}
        >
          <Heart size={15} fill={fav ? '#fb7185' : 'transparent'} />
        </button>
      </div>

      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <div className="flex items-center gap-1.5 text-[0.68rem]" style={{ color: 'var(--muted)' }}>
          <span className="truncate">{p.category_name}</span>
          {p.seller_verified && <ShieldCheck size={12} style={{ color: 'var(--accent-2)' }} />}
        </div>
        <h3 className="line-clamp-2 min-h-[2.4rem] text-[0.83rem] font-semibold leading-snug">{p.title}</h3>
        <div className="mt-auto flex items-end justify-between gap-2 pt-1">
          <div>
            <div className="font-display text-[0.95rem] font-bold leading-tight" style={{ color: 'var(--text)' }}>{UZS(p.price)}</div>
            {p.old_price ? (
              <div className="text-[0.68rem] line-through" style={{ color: 'var(--muted)' }}>{UZS(p.old_price)}</div>
            ) : (
              <div className="text-[0.68rem]" style={{ color: 'var(--muted)' }}>{weight(p.weight_g)}</div>
            )}
          </div>
          <div className="flex flex-col items-end gap-0.5 text-[0.65rem]" style={{ color: 'var(--muted)' }}>
            <span className="inline-flex items-center gap-1"><StarMini /> {p.rating > 0 ? p.rating.toFixed(1) : '—'}</span>
            <span className="inline-flex items-center gap-1"><Eye size={10} /> {p.views}</span>
          </div>
        </div>
        <div className="mt-1 flex items-center gap-1 text-[0.65rem]" style={{ color: 'var(--muted)' }}>
          <MapPin size={10} /> {p.region}
        </div>
      </div>
    </Link>
  )
}

function StarMini() {
  return <svg width="10" height="10" viewBox="0 0 24 24" fill="#fbbf24" stroke="none"><path d="M12 2l2.9 6.3 6.9.8-5 4.8 1.3 6.8L12 17.6 5.9 20.7 7.2 13.9 2.2 9.1l6.9-.8Z" /></svg>
}

export function ProductCardSkeleton() {
  return (
    <div className="product-card">
      <div className="skeleton h-40 w-full rounded-none" />
      <div className="space-y-2 p-3">
        <div className="skeleton h-3 w-1/3" />
        <div className="skeleton h-4 w-4/5" />
        <div className="skeleton h-4 w-1/2" />
      </div>
    </div>
  )
}
