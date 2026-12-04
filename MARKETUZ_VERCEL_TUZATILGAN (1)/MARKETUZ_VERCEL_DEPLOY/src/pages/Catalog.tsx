import { motion } from 'framer-motion'
import { Bot, Filter, Mic, RotateCcw, Search, Sparkles, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { api, ApiError, type Category, type Product } from '../lib/api'
import { CONDITIONS, REGIONS, UZS } from '../lib/format'
import { navigate, usePath } from '../lib/router'
import { useToast } from '../lib/store'
import { ProductCard, ProductCardSkeleton } from '../components/ProductCard'
import { Empty, Pager, SectionHead, Spinner } from '../components/ui'

type Filters = {
  q: string; category: string; min: string; max: string; region: string; condition: string;
  brand: string; minWeight: string; maxWeight: string; minRating: string; verified: boolean;
  sort: string; page: number
}

const EMPTY: Filters = {
  q: '', category: '', min: '', max: '', region: '', condition: '', brand: '',
  minWeight: '', maxWeight: '', minRating: '', verified: false, sort: 'relevant', page: 1,
}

export default function Catalog() {
  const { params } = usePath()
  const { push } = useToast()
  const [filters, setFilters] = useState<Filters>(EMPTY)
  const [categories, setCategories] = useState<Category[]>([])
  const [meta, setMeta] = useState<{ regions: { region: string; c: number }[]; brands: string[]; priceRange: { min: number; max: number } } | null>(null)
  const [result, setResult] = useState<{ items: Product[]; total: number; page: number; pages: number } | null>(null)
  const [loading, setLoading] = useState(true)
  const [aiBusy, setAiBusy] = useState(false)
  const [aiNote, setAiNote] = useState<string>('')
  const [showFilters, setShowFilters] = useState(false)
  const [listening, setListening] = useState(false)
  const recognition = useRef<any>(null)
  const firstRun = useRef(true)

  const query = params.toString()

  useEffect(() => {
    api<{ items: Category[] }>('/api/categories').then((d) => setCategories(d.items)).catch(() => {})
    api('/api/products/filters').then(setMeta).catch(() => {})
  }, [])

  const load = useCallback(async (f: Filters) => {
    setLoading(true)
    const sp = new URLSearchParams()
    if (f.q) sp.set('q', f.q)
    if (f.category) sp.set('category', f.category)
    if (f.min) sp.set('min', f.min)
    if (f.max) sp.set('max', f.max)
    if (f.region) sp.set('region', f.region)
    if (f.condition) sp.set('condition', f.condition)
    if (f.brand) sp.set('brand', f.brand)
    if (f.minWeight) sp.set('minWeight', f.minWeight)
    if (f.maxWeight) sp.set('maxWeight', f.maxWeight)
    if (f.minRating) sp.set('minRating', f.minRating)
    if (f.verified) sp.set('verified', '1')
    sp.set('sort', f.sort)
    sp.set('page', String(f.page))
    try {
      const data = await api<{ items: Product[]; total: number; page: number; pages: number }>(`/api/products?${sp.toString()}`)
      setResult(data)
    } catch (err) {
      push((err as Error).message, 'err')
    } finally {
      setLoading(false)
    }
  }, [push])

  // sync URL → filters (first load / external navigation)
  useEffect(() => {
    if (!firstRun.current) return
    firstRun.current = false
    const p = new URLSearchParams(query)
    const next: Filters = {
      ...EMPTY,
      q: p.get('q') ?? '',
      category: p.get('category') ?? '',
      sort: p.get('sort') ?? 'relevant',
      region: p.get('region') ?? '',
      condition: p.get('condition') ?? '',
      min: p.get('min') ?? '',
      max: p.get('max') ?? '',
    }
    setFilters(next)
    load(next)
    if (p.get('ai')) runAI(p.get('ai')!)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query])

  useEffect(() => {
    if (firstRun.current) return
    load(filters)
  }, [filters, load])

  const set = <K extends keyof Filters>(key: K, value: Filters[K]) => setFilters((f) => ({ ...f, [key]: value, page: key === 'page' ? (value as number) : 1 }))

  const runAI = async (text: string) => {
    setAiBusy(true)
    setAiNote('')
    try {
      const res = await api<{ filters: Record<string, any>; items: Product[]; total: number; pages: number; page: number }>('/api/ai/search', { body: { query: text } })
      const f = res.filters || {}
      const next: Filters = {
        ...EMPTY,
        q: typeof f.q === 'string' ? f.q : '',
        category: typeof f.category === 'string' ? f.category : '',
        min: f.min ? String(f.min) : '',
        max: f.max ? String(f.max) : '',
        region: typeof f.region === 'string' ? f.region : '',
        condition: typeof f.condition === 'string' ? f.condition : '',
        sort: typeof f.sort === 'string' ? f.sort : 'relevant',
        page: 1,
      }
      setFilters(next)
      setResult({ items: res.items, total: res.total, page: res.page, pages: res.pages })
      setAiNote(`AI so‘rovni tushundi: ${describeFilters(f)}`)
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'AI xatosi'
      setAiNote(message)
      const fallback = { ...filters, q: text, page: 1 }
      setFilters(fallback)
    } finally {
      setAiBusy(false)
    }
  }

  const startVoice = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SR) {
      push('Bu brauzer ovozli qidiruvni qo‘llab-quvvatlamaydi (Chrome/Edge)', 'err')
      return
    }
    const rec = new SR()
    recognition.current = rec
    rec.lang = 'uz-UZ'
    rec.onresult = (e: any) => {
      setListening(false)
      const said = e.results[0][0].transcript
      set('q', said)
      push(`Ovoz: ${said}`, 'ok')
    }
    rec.onerror = () => setListening(false)
    rec.onend = () => setListening(false)
    rec.start()
    setListening(true)
  }

  const activeCount = useMemo(
    () => [filters.category, filters.min, filters.max, filters.region, filters.condition, filters.brand, filters.minWeight, filters.maxWeight, filters.minRating, filters.verified ? '1' : ''].filter(Boolean).length,
    [filters],
  )

  const categoryName = categories.find((c) => c.slug === filters.category)?.name

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <SectionHead
        eyebrow="Katalog"
        title={categoryName ? `${categoryName}` : 'Barcha mahsulotlar'}
        note={result ? `${result.total} ta mahsulot topildi` : 'Yuklanmoqda…'}
        action={
          <div className="flex gap-2">
            <button onClick={() => setShowFilters(true)} className="btn btn-ghost btn-sm lg:hidden">
              <Filter size={14} /> Filtr {activeCount > 0 && <span className="badge" style={{ background: 'var(--accent)', color: '#fff' }}>{activeCount}</span>}
            </button>
            <select className="select h-9 w-auto py-0 text-xs" value={filters.sort} onChange={(e) => set('sort', e.target.value)} aria-label="Saralash">
              <option value="relevant">Tavsiya etilgan</option>
              <option value="cheap">Arzonidan qimmatiga</option>
              <option value="expensive">Qimmatidan arzoniga</option>
              <option value="newest">Eng yangi</option>
              <option value="popular">Eng ko‘p ko‘rilgan</option>
              <option value="rating">Eng yuqori reyting</option>
            </select>
          </div>
        }
      />

      <div className="mb-4 grid gap-2 sm:grid-cols-[1fr_auto]">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            load(filters)
          }}
          className="relative"
        >
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
          <input className="input pl-9 pr-10" placeholder="Mahsulot nomi, brend yoki tavsif…" value={filters.q} onChange={(e) => set('q', e.target.value)} aria-label="Qidiruv" />
          <button type="button" onClick={startVoice} className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-lg" style={{ color: listening ? 'var(--danger)' : 'var(--muted)' }} aria-label="Ovozli qidiruv">
            <Mic size={14} />
          </button>
        </form>
        <button
          onClick={() => {
            const text = filters.q.trim()
            if (!text) {
              push('AI qidiruv uchun savol yozing', 'info')
              return
            }
            navigate(`/katalog?ai=${encodeURIComponent(text)}`)
            runAI(text)
          }}
          className="btn btn-ghost"
        >
          {aiBusy ? <Spinner size={14} /> : <Sparkles size={14} style={{ color: 'var(--accent-2)' }} />} AI qidiruv
        </button>
      </div>

      {aiNote && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs" style={{ borderColor: 'var(--border)', background: 'var(--accent-soft)' }}>
          <Bot size={14} style={{ color: 'var(--accent)' }} className="mt-0.5 shrink-0" />
          <span className="flex-1">{aiNote}</span>
          <button onClick={() => setAiNote('')} aria-label="Yopish"><X size={13} /></button>
        </div>
      )}

      <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        <button className={`chip ${!filters.category ? 'chip-active' : ''}`} onClick={() => set('category', '')}>Barchasi</button>
        {categories.map((c) => (
          <button key={c.id} className={`chip ${filters.category === c.slug ? 'chip-active' : ''}`} onClick={() => set('category', c.slug)}>
            {c.name} <span className="opacity-60">{c.count}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <aside className={`${showFilters ? 'fixed inset-0 z-[80] overflow-y-auto bg-black/50 p-4 backdrop-blur-sm lg:static lg:bg-transparent lg:p-0 lg:backdrop-blur-none' : 'hidden'} lg:block`}>
          <div className="card sticky top-24 space-y-4 p-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold">Filtrlar</span>
              <div className="flex items-center gap-1">
                <button className="text-[0.7rem] font-semibold" style={{ color: 'var(--accent)' }} onClick={() => { setFilters(EMPTY); setShowFilters(false) }}>
                  Tozalash
                </button>
                <button className="icon-btn h-7 w-7 lg:hidden" onClick={() => setShowFilters(false)} aria-label="Yopish"><X size={13} /></button>
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-[0.7rem] font-semibold" style={{ color: 'var(--muted)' }}>Narx (so‘m)</div>
              <div className="flex items-center gap-1.5">
                <input className="input h-9 py-0 text-xs" placeholder="dan" inputMode="numeric" value={filters.min} onChange={(e) => set('min', e.target.value.replace(/\D/g, ''))} aria-label="Minimal narx" />
                <span style={{ color: 'var(--muted)' }}>—</span>
                <input className="input h-9 py-0 text-xs" placeholder="gacha" inputMode="numeric" value={filters.max} onChange={(e) => set('max', e.target.value.replace(/\D/g, ''))} aria-label="Maksimal narx" />
              </div>
              {meta?.priceRange && <div className="mt-1 text-[0.62rem]" style={{ color: 'var(--muted)' }}>{UZS(meta.priceRange.min)} — {UZS(meta.priceRange.max)}</div>}
            </div>

            <div>
              <div className="mb-1.5 text-[0.7rem] font-semibold" style={{ color: 'var(--muted)' }}>Hudud</div>
              <select className="select h-9 py-0 text-xs" value={filters.region} onChange={(e) => set('region', e.target.value)} aria-label="Hudud">
                <option value="">Barcha viloyatlar</option>
                {REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>

            <div>
              <div className="mb-1.5 text-[0.7rem] font-semibold" style={{ color: 'var(--muted)' }}>Holati</div>
              <div className="flex flex-wrap gap-1.5">
                <button className={`chip ${!filters.condition ? 'chip-active' : ''}`} onClick={() => set('condition', '')}>Barchasi</button>
                {Object.entries(CONDITIONS).map(([k, v]) => (
                  <button key={k} className={`chip ${filters.condition === k ? 'chip-active' : ''}`} onClick={() => set('condition', k)}>{v}</button>
                ))}
              </div>
            </div>

            {!!meta?.brands.length && (
              <div>
                <div className="mb-1.5 text-[0.7rem] font-semibold" style={{ color: 'var(--muted)' }}>Brend</div>
                <select className="select h-9 py-0 text-xs" value={filters.brand} onChange={(e) => set('brand', e.target.value)} aria-label="Brend">
                  <option value="">Barcha brendlar</option>
                  {meta.brands.map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
              </div>
            )}

            <div>
              <div className="mb-1.5 text-[0.7rem] font-semibold" style={{ color: 'var(--muted)' }}>Og‘irlik (gramm)</div>
              <div className="flex items-center gap-1.5">
                <input className="input h-9 py-0 text-xs" placeholder="dan" inputMode="numeric" value={filters.minWeight} onChange={(e) => set('minWeight', e.target.value.replace(/\D/g, ''))} aria-label="Minimal og‘irlik" />
                <input className="input h-9 py-0 text-xs" placeholder="gacha" inputMode="numeric" value={filters.maxWeight} onChange={(e) => set('maxWeight', e.target.value.replace(/\D/g, ''))} aria-label="Maksimal og‘irlik" />
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-[0.7rem] font-semibold" style={{ color: 'var(--muted)' }}>Reyting</div>
              <select className="select h-9 py-0 text-xs" value={filters.minRating} onChange={(e) => set('minRating', e.target.value)} aria-label="Reyting">
                <option value="">Farqi yo‘q</option>
                <option value="3">3+ yulduz</option>
                <option value="4">4+ yulduz</option>
                <option value="4.5">4.5+ yulduz</option>
              </select>
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs">
              <input type="checkbox" checked={filters.verified} onChange={(e) => set('verified', e.target.checked)} />
              Faqat ishonchli sotuvchilar
            </label>

            <button className="btn btn-primary w-full lg:hidden" onClick={() => setShowFilters(false)}>Natijalarni ko‘rish</button>
            <button className="btn btn-ghost w-full" onClick={() => setFilters(EMPTY)}><RotateCcw size={13} /> Tozalash</button>
          </div>
        </aside>

        <div>
          {loading ? (
            <div className="product-grid">{Array.from({ length: 8 }).map((_, i) => <ProductCardSkeleton key={i} />)}</div>
          ) : result && result.items.length ? (
            <>
              <motion.div layout className="product-grid">
                {result.items.map((p) => <ProductCard key={p.id} p={p} />)}
              </motion.div>
              <Pager page={result.page} pages={result.pages} onPage={(page) => { setFilters((f) => ({ ...f, page })); window.scrollTo({ top: 0, behavior: 'smooth' }) }} />
            </>
          ) : (
            <Empty
              title="Hech narsa topilmadi"
              note="Filtrlarni yumshatib ko‘ring yoki boshqacha so‘z bilan qidiring."
              action={<button className="btn btn-primary btn-sm" onClick={() => setFilters(EMPTY)}>Filtrlarni tozalash</button>}
            />
          )}
        </div>
      </div>
    </div>
  )
}

function describeFilters(f: Record<string, any>) {
  const parts: string[] = []
  if (f.q) parts.push(`“${f.q}”`)
  if (f.category) parts.push(f.category)
  if (f.min || f.max) parts.push(`${f.min ? UZS(f.min) : '0'} – ${f.max ? UZS(f.max) : '∞'}`)
  if (f.region) parts.push(f.region)
  if (f.condition) parts.push(CONDITIONS[f.condition] ?? f.condition)
  if (f.sort) parts.push(`saralash: ${f.sort}`)
  return parts.join(' · ') || 'aniq filtrlar yo‘q'
}
