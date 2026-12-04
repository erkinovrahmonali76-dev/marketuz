import Link from 'next/link'
import { ArrowRight, PackageOpen, ShieldCheck, MessageCircle, Truck } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { getT } from '@/lib/i18n'
import { PRODUCT_CARD_FIELDS, type Category, type ProductCardData } from '@/lib/types'
import { ProductGrid } from '@/components/product/product-card'
import { CategoryIcon } from '@/components/product/category-icon'
import { EmptyState } from '@/components/empty-state'

export default async function HomePage() {
  const supabase = await createClient()
  const { t, lang } = await getT()

  const [{ data: categories }, { data: latest }, { data: popular }, { data: banners }] = await Promise.all([
    supabase.from('categories').select('id,slug,name_uz,name_ru,icon,sort_order').order('sort_order'),
    supabase.from('products').select(PRODUCT_CARD_FIELDS).eq('status', 'approved').order('created_at', { ascending: false }).limit(15),
    supabase.from('products').select(PRODUCT_CARD_FIELDS).eq('status', 'approved').order('views', { ascending: false }).limit(10),
    supabase.from('banners').select('id,title,subtitle,image_url,link').eq('is_active', true).order('sort_order').limit(1),
  ])
  const banner = banners?.[0]

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-12 px-4 py-6 md:py-10">
      <section className="relative overflow-hidden rounded-3xl bg-primary text-primary-foreground">
        <div className="grid items-center gap-6 md:grid-cols-2">
          <div className="flex flex-col gap-5 p-6 md:p-12">
            <span className="w-fit rounded-full bg-primary-foreground/15 px-3 py-1 text-xs font-semibold tracking-wide uppercase">
              14 viloyat · 1 bozor
            </span>
            <h1 className="text-3xl leading-tight font-bold text-balance md:text-5xl">{banner?.title ?? t('heroTitle')}</h1>
            <p className="max-w-md text-base leading-relaxed text-pretty opacity-90">{t('heroText')}</p>
            <div className="flex flex-wrap gap-3">
              <Link
                href={banner?.link ?? '/sell'}
                className="flex items-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-bold text-accent-foreground hover:brightness-95"
              >
                {t('startSelling')}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <Link href="/search" className="rounded-full border border-primary-foreground/40 px-6 py-3 text-sm font-semibold hover:bg-primary-foreground/10">
                {t('browse')}
              </Link>
            </div>
          </div>
          <img
            src={banner?.image_url || '/hero-bazaar.png'}
            alt="Turli mahsulotlar: telefon, keramika, ipak mato, krossovka va asboblar"
            className="hidden h-full max-h-96 w-full object-cover md:block"
          />
        </div>
        <div className="ikat-band h-2" aria-hidden="true" />
      </section>

      <section aria-labelledby="cats" className="flex flex-col gap-4">
        <h2 id="cats" className="text-xl font-bold">
          {lang === 'ru' ? 'Категории' : 'Kategoriyalar'}
        </h2>
        <ul className="grid grid-cols-5 gap-2 md:grid-cols-10 md:gap-3">
          {(categories as Category[] | null)?.map((c) => (
            <li key={c.id}>
              <Link href={`/search?category=${c.slug}`} className="group flex flex-col items-center gap-2 text-center">
                <span className="flex size-14 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground md:size-16">
                  <CategoryIcon name={c.icon} className="size-6 md:size-7" />
                </span>
                <span className="text-[11px] leading-tight font-medium md:text-xs">{lang === 'ru' ? c.name_ru : c.name_uz}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="latest" className="flex flex-col gap-4">
        <div className="flex items-end justify-between">
          <h2 id="latest" className="text-xl font-bold">
            {lang === 'ru' ? 'Новые объявления' : 'Yangi e‘lonlar'}
          </h2>
          <Link href="/search" className="text-sm font-semibold text-primary hover:underline">
            {lang === 'ru' ? 'Все' : 'Barchasi'}
          </Link>
        </div>
        {latest?.length ? (
          <ProductGrid products={latest as ProductCardData[]} />
        ) : (
          <EmptyState icon={PackageOpen} title={t('empty')} text={t('emptyText')} action={{ href: '/sell', label: t('sell') }} />
        )}
      </section>

      {popular && popular.length > 4 && (
        <section aria-labelledby="popular" className="flex flex-col gap-4">
          <h2 id="popular" className="text-xl font-bold">
            {lang === 'ru' ? 'Популярное' : 'Ommabop'}
          </h2>
          <ProductGrid products={popular as ProductCardData[]} />
        </section>
      )}

      <section className="grid gap-4 md:grid-cols-3" aria-label="Afzalliklar">
        {[
          { icon: ShieldCheck, title: 'Moderatsiya', text: 'Har bir e‘lon admin tomonidan tekshiriladi.' },
          { icon: MessageCircle, title: 'To‘g‘ridan-to‘g‘ri chat', text: 'Sotuvchi bilan sayt ichida xavfsiz yozishing.' },
          { icon: Truck, title: 'Butun O‘zbekiston', text: 'Viloyat bo‘yicha qidiring, yetkazib berishni kelishing.' },
        ].map(({ icon: Icon, title, text }) => (
          <div key={title} className="flex items-start gap-4 rounded-2xl border border-border bg-card p-5">
            <Icon className="size-6 shrink-0 text-primary" aria-hidden="true" />
            <div className="flex flex-col gap-1">
              <h3 className="text-base font-bold">{title}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{text}</p>
            </div>
          </div>
        ))}
      </section>
    </div>
  )
}
