import type { Metadata } from 'next'
import Link from 'next/link'
import { SearchX } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { getLang } from '@/lib/i18n'
import { REGIONS } from '@/lib/format'
import { PRODUCT_CARD_FIELDS, type Category, type ProductCardData, type Subcategory } from '@/lib/types'
import { ProductGrid } from '@/components/product/product-card'
import { EmptyState } from '@/components/empty-state'

type SP = Record<string, string | undefined>
const PAGE_SIZE = 30

export async function generateMetadata({ searchParams }: { searchParams: Promise<SP> }): Promise<Metadata> {
  const sp = await searchParams
  return { title: sp.q ? `“${sp.q}” — qidiruv` : 'Barcha e‘lonlar' }
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams
  const lang = await getLang()
  const supabase = await createClient()
  const page = Math.max(1, Number(sp.page) || 1)

  const [{ data: categories }, { data: subcategories }] = await Promise.all([
    supabase.from('categories').select('id,slug,name_uz,name_ru,icon,sort_order').order('sort_order'),
    supabase.from('subcategories').select('id,category_id,slug,name_uz,name_ru').order('sort_order'),
  ])
  const cat = (categories as Category[] | null)?.find((c) => c.slug === sp.category)
  const subs = ((subcategories as Subcategory[] | null) ?? []).filter((s) => s.category_id === cat?.id)
  const sub = subs.find((s) => s.slug === sp.sub)

  let query = supabase.from('products').select(PRODUCT_CARD_FIELDS, { count: 'exact' }).eq('status', 'approved')
  const q = sp.q?.trim().slice(0, 100)
  if (q) {
    const safe = q.replace(/[%_,()\\]/g, ' ')
    query = query.or(`title.ilike.%${safe}%,description.ilike.%${safe}%`)
  }
  if (cat) query = query.eq('category_id', cat.id)
  if (sub) query = query.eq('subcategory_id', sub.id)
  if (sp.region && (REGIONS as readonly string[]).includes(sp.region)) query = query.eq('region', sp.region)
  if (sp.condition === 'new' || sp.condition === 'used') query = query.eq('condition', sp.condition)
  if (sp.delivery === '1') query = query.eq('delivery', true)
  const min = Number(sp.min)
  const max = Number(sp.max)
  if (min > 0) query = query.gte('price', min)
  if (max > 0) query = query.lte('price', max)
  const sort = sp.sort ?? 'new'
  if (sort === 'cheap') query = query.order('price', { ascending: true })
  else if (sort === 'expensive') query = query.order('price', { ascending: false })
  else if (sort === 'popular') query = query.order('views', { ascending: false })
  else query = query.order('created_at', { ascending: false })

  const { data, count } = await query.range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1)
  const total = count ?? 0
  const pages = Math.ceil(total / PAGE_SIZE)
  const name = (c: { name_uz: string; name_ru: string }) => (lang === 'ru' ? c.name_ru : c.name_uz)

  const pageHref = (p: number) => {
    const params = new URLSearchParams(Object.entries(sp).filter(([, v]) => v) as [string, string][])
    params.set('page', String(p))
    return `/search?${params}`
  }

  const selectCls = 'h-10 w-full rounded-lg border border-input bg-card px-3 text-sm'

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 md:flex-row">
      <aside className="md:w-64 md:shrink-0">
        <form className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 md:sticky md:top-24" aria-label="Filtrlar">
          <h2 className="text-base font-bold">Filtrlar</h2>
          <input type="hidden" name="q" value={sp.q ?? ''} />
          <div className="flex flex-col gap-1.5">
            <label htmlFor="f-cat" className="text-sm font-medium">
              Kategoriya
            </label>
            <select id="f-cat" name="category" defaultValue={sp.category ?? ''} className={selectCls}>
              <option value="">Barchasi</option>
              {(categories as Category[] | null)?.map((c) => (
                <option key={c.id} value={c.slug}>
                  {name(c)}
                </option>
              ))}
            </select>
          </div>
          {subs.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="f-sub" className="text-sm font-medium">
                Bo‘lim
              </label>
              <select id="f-sub" name="sub" defaultValue={sp.sub ?? ''} className={selectCls}>
                <option value="">Barchasi</option>
                {subs.map((s) => (
                  <option key={s.id} value={s.slug}>
                    {name(s)}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="f-region" className="text-sm font-medium">
              Viloyat
            </label>
            <select id="f-region" name="region" defaultValue={sp.region ?? ''} className={selectCls}>
              <option value="">Butun O‘zbekiston</option>
              {REGIONS.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </div>
          <fieldset className="flex flex-col gap-1.5">
            <legend className="mb-1.5 text-sm font-medium">Narx (so‘m)</legend>
            <div className="flex gap-2">
              <input name="min" type="number" min={0} inputMode="numeric" placeholder="dan" aria-label="Minimal narx" defaultValue={sp.min} className={selectCls} />
              <input name="max" type="number" min={0} inputMode="numeric" placeholder="gacha" aria-label="Maksimal narx" defaultValue={sp.max} className={selectCls} />
            </div>
          </fieldset>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="f-cond" className="text-sm font-medium">
              Holati
            </label>
            <select id="f-cond" name="condition" defaultValue={sp.condition ?? ''} className={selectCls}>
              <option value="">Barchasi</option>
              <option value="new">Yangi</option>
              <option value="used">Ishlatilgan</option>
            </select>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="delivery" value="1" defaultChecked={sp.delivery === '1'} className="size-4 accent-[var(--primary)]" />
            Yetkazib berish bor
          </label>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="f-sort" className="text-sm font-medium">
              Saralash
            </label>
            <select id="f-sort" name="sort" defaultValue={sort} className={selectCls}>
              <option value="new">Avval yangilari</option>
              <option value="cheap">Arzonroq</option>
              <option value="expensive">Qimmatroq</option>
              <option value="popular">Ommabop</option>
            </select>
          </div>
          <button type="submit" className="h-10 rounded-lg bg-primary text-sm font-semibold text-primary-foreground hover:opacity-90">
            Qo‘llash
          </button>
          <Link href="/search" className="text-center text-sm text-muted-foreground hover:text-foreground">
            Tozalash
          </Link>
        </form>
      </aside>

      <section className="flex min-w-0 flex-1 flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold text-balance">{q ? `“${q}”` : cat ? name(cat) : 'Barcha e‘lonlar'}</h1>
          <p className="text-sm text-muted-foreground">{total} ta e‘lon topildi</p>
        </div>
        {data?.length ? (
          <ProductGrid products={data as ProductCardData[]} />
        ) : (
          <EmptyState icon={SearchX} title="Hech narsa topilmadi" text="Filtrlarni o‘zgartirib yoki boshqa so‘z bilan qidirib ko‘ring." />
        )}
        {pages > 1 && (
          <nav aria-label="Sahifalar" className="flex items-center justify-center gap-2 pt-4">
            {page > 1 && (
              <Link href={pageHref(page - 1)} className="rounded-lg border border-border px-4 py-2 text-sm hover:bg-muted">
                Oldingi
              </Link>
            )}
            <span className="text-sm text-muted-foreground">
              {page} / {pages}
            </span>
            {page < pages && (
              <Link href={pageHref(page + 1)} className="rounded-lg border border-border px-4 py-2 text-sm hover:bg-muted">
                Keyingi
              </Link>
            )}
          </nav>
        )}
      </section>
    </div>
  )
}
