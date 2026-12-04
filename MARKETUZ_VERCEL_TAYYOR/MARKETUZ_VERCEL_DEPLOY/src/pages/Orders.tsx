import { Package, Truck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { ORDER_STATUS, timeAgo, UZS } from '../lib/format'
import { Link, navigate } from '../lib/router'
import { useAuth, useToast } from '../lib/store'
import { Empty, Loading, Pill, SectionHead } from '../components/ui'

type Order = {
  id: string; code: string; status: string; total: number; delivery_fee: number; region: string; district: string;
  address: string; phone: string; created_at: string; title: string; image: string | null; counterpart_name: string;
  product_id: string | null; comment: string
}

const FLOW = ['new', 'confirmed', 'preparing', 'shipping', 'delivered']

export default function Orders() {
  const { me, loading } = useAuth()
  const { push } = useToast()
  const [tab, setTab] = useState<'buy' | 'sell'>('buy')
  const [data, setData] = useState<{ asBuyer: Order[]; asSeller: Order[] } | null>(null)

  const load = () => api<{ asBuyer: Order[]; asSeller: Order[] }>('/api/my/orders').then(setData).catch(() => setData({ asBuyer: [], asSeller: [] }))

  useEffect(() => {
    if (me) load()
  }, [me])

  if (loading) return <Loading />
  if (!me) {
    navigate('/kirish?next=/buyurtmalar')
    return null
  }

  const list = tab === 'buy' ? data?.asBuyer : data?.asSeller

  const update = async (id: string, status: string) => {
    try {
      await api(`/api/orders/${id}/status`, { method: 'PATCH', body: { status } })
      push('Holat yangilandi', 'ok')
      load()
    } catch (err) {
      push((err as Error).message, 'err')
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <SectionHead
        eyebrow="Buyurtmalar"
        title="Yetkazib berish va buyurtmalar"
        note="Holatni sotuvchi yoki admin yangilaydi: yangi → tasdiqlangan → tayyorlanmoqda → yo‘lda → yetkazilgan"
        action={
          <div className="flex gap-1.5">
            <button className={`chip ${tab === 'buy' ? 'chip-active' : ''}`} onClick={() => setTab('buy')}>Xaridlarim</button>
            <button className={`chip ${tab === 'sell' ? 'chip-active' : ''}`} onClick={() => setTab('sell')}>Savdolarim</button>
          </div>
        }
      />
      {!data ? <Loading /> : !list?.length ? (
        <Empty title="Buyurtma yo‘q" note={tab === 'buy' ? 'Mahsulot sahifasidan buyurtma bering.' : 'Mahsulotingizga buyurtma kelganda shu yerda ko‘rinadi.'} action={<Link to="/katalog" className="btn btn-primary btn-sm">Katalog</Link>} />
      ) : (
        <div className="space-y-2.5">
          {list.map((o) => (
            <div key={o.id} className="card p-4">
              <div className="flex flex-wrap items-start gap-3">
                {o.image ? <img src={o.image} alt="" className="h-14 w-14 rounded-lg object-cover" /> : <span className="grid h-14 w-14 place-items-center rounded-lg" style={{ background: 'var(--accent-soft)' }}><Package size={18} /></span>}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold">#{o.code}</span>
                    <Pill value={o.status} label={ORDER_STATUS[o.status] ?? o.status} />
                    <span className="text-[0.65rem]" style={{ color: 'var(--muted)' }}>{timeAgo(o.created_at)}</span>
                  </div>
                  <Link to={o.product_id ? `/mahsulot/${o.product_id}` : '#'} className="mt-1 block truncate text-sm font-semibold">{o.title}</Link>
                  <div className="mt-0.5 text-[0.7rem]" style={{ color: 'var(--muted)' }}>
                    {tab === 'buy' ? `Sotuvchi: ${o.counterpart_name}` : `Xaridor: ${o.counterpart_name} · ${o.phone}`} · {o.region}, {o.district} · {UZS(o.total)}
                  </div>
                  {o.address && <div className="text-[0.68rem]" style={{ color: 'var(--muted)' }}><Truck size={10} className="inline" /> {o.address}</div>}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(tab === 'sell' || me.role === 'admin') && FLOW.filter((s) => s !== o.status).map((s) => (
                    <button key={s} className="btn btn-ghost btn-sm" onClick={() => update(o.id, s)}>{ORDER_STATUS[s]}</button>
                  ))}
                  {o.status !== 'delivered' && o.status !== 'cancelled' && (
                    <button className="btn btn-danger btn-sm" onClick={() => update(o.id, 'cancelled')}>Bekor qilish</button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
