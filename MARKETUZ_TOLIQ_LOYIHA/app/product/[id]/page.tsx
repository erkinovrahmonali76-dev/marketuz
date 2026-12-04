import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Eye, MapPin, Package, Scale, Star, Truck } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { getSession } from '@/lib/auth'
import { formatPrice, PRODUCT_STATUS, productImage, timeAgo } from '@/lib/format'
import { PRODUCT_CARD_FIELDS, type Product, type ProductCardData } from '@/lib/types'
import { ProductGallery } from '@/components/product/product-gallery'
import { ProductActions } from '@/components/product/product-actions'
import { ProductGrid } from '@/components/product/product-card'
import { ReviewForm } from '@/components/product/review-form'
import { Avatar } from '@/components/layout/site-header'

const UUID = /^[0-9a-f-]{36}$/i

async function load(id: string) {
  if (!UUID.test(id)) return null
  const supabase = await createClient()
  const { data } = await supabase
    .from('products')
    .select('*, categories(slug,name_uz), subcategories(name_uz), seller:profiles!products_seller_id_fkey(id,full_name,avatar_url,region,rating_avg,rating_count,created_at)')
    .eq('id', id)
    .maybeSingle()
  return data as
    | (Product & {
        categories: { slug: string; name_uz: string } | null
        subcategories: { name_uz: string } | null
        seller: { id: string; full_name: string; avatar_url: string | null; region: string | null; rating_avg: number; rating_count: number; created_at: string }
      })
    | null
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params
  const p = await load(id)
  if (!p) return { title: 'Topilmadi' }
  return {
    title: p.title,
    description: `${formatPrice(p.price)} — ${p.description.slice(0, 150)}`,
    openGraph: { title: p.title, images: p.images.slice(0, 1) },
  }
}

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const product = await load(id)
  if (!product) notFound()

  const { supabase, user } = await getSession()
  const isOwner = user?.id === product.seller_id
  if (product.status === 'approved' && !isOwner) await supabase.rpc('increment_product_view', { pid: product.id })

  const [{ data: reviews }, { data: similar }, fav, canReview] = await Promise.all([
    supabase
      .from('reviews')
      .select('id,rating,comment,created_at,buyer:profiles!reviews_buyer_id_fkey(full_name)')
      .eq('product_id', product.id)
      .order('created_at', { ascending: false })
      .limit(20),
    supabase
      .from('products')
      .select(PRODUCT_CARD_FIELDS)
      .eq('status', 'approved')
      .eq('category_id', product.category_id)
      .neq('id', product.id)
      .limit(10),
    user ? supabase.from('favorites').select('product_id').eq('product_id', product.id).maybeSingle() : Promise.resolve({ data: null }),
    user && !isOwner
      ? supabase
          .from('order_items')
          .select('id, orders!inner(buyer_id,status)')
          .eq('product_id', product.id)
          .eq('orders.buyer_id', user.id)
          .eq('orders.status', 'delivered')
          .limit(1)
      : Promise.resolve({ data: [] }),
  ])
  const myReview = user
    ? (await supabase.from('reviews').select('id').eq('product_id', product.id).eq('buyer_id', user.id).maybeSingle()).data
    : null

  const discount = product.old_price && product.old_price > product.price ? Math.round((1 - product.price / product.old_price) * 100) : 0

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    image: product.images,
    description: product.description.slice(0, 500),
    offers: { '@type': 'Offer', price: product.price, priceCurrency: 'UZS', availability: 'https://schema.org/InStock' },
  }

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-10 px-4 py-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />

      <nav aria-label="Yo‘l" className="text-sm text-muted-foreground">
        <Link href="/" className="hover:text-foreground">
          Bosh sahifa
        </Link>
        {product.categories && (
          <>
            {' / '}
            <Link href={`/search?category=${product.categories.slug}`} className="hover:text-foreground">
              {product.categories.name_uz}
            </Link>
          </>
        )}
      </nav>

      {product.status !== 'approved' && (
        <div role="status" className="rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm">
          Holati: <strong>{PRODUCT_STATUS[product.status]}</strong>
          {product.rejection_reason && <> — {product.rejection_reason}</>}. Bu e‘lon faqat sizga va adminga ko‘rinadi.
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[1fr_420px]">
        <ProductGallery images={product.images.length ? product.images : [productImage([])]} title={product.title} />

        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <h1 className="text-2xl leading-snug font-bold text-balance">{product.title}</h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
              <span className="flex items-center gap-1">
                <MapPin className="size-4" aria-hidden="true" />
                {product.region}
                {product.district ? `, ${product.district}` : ''}
              </span>
              <span className="flex items-center gap-1">
                <Eye className="size-4" aria-hidden="true" />
                {product.views} marta ko‘rildi
              </span>
              <span>{timeAgo(product.created_at)}</span>
            </div>
          </div>

          <div className="flex flex-col gap-1 rounded-2xl bg-secondary p-5 text-secondary-foreground">
            <div className="flex items-baseline gap-3">
              <p className="font-heading text-3xl font-bold">{formatPrice(product.price)}</p>
              {discount > 0 && <span className="rounded-md bg-destructive px-2 py-0.5 text-sm font-bold text-primary-foreground">-{discount}%</span>}
            </div>
            {discount > 0 && <p className="text-sm line-through opacity-70">{formatPrice(product.old_price)}</p>}
          </div>

          <ProductActions
            productId={product.id}
            sellerId={product.seller_id}
            phone={product.phone}
            telegram={product.telegram}
            isOwner={isOwner}
            isLoggedIn={!!user}
            initialFavorite={!!fav.data}
            available={product.status === 'approved'}
          />

          <dl className="grid grid-cols-2 gap-3 text-sm">
            <Spec icon={Package} label="Holati" value={product.condition === 'new' ? 'Yangi' : 'Ishlatilgan'} />
            <Spec icon={Truck} label="Yetkazib berish" value={product.delivery ? 'Bor' : 'Yo‘q'} />
            {product.weight_kg && <Spec icon={Scale} label="Og‘irligi" value={`${product.weight_kg} kg`} />}
            {product.subcategories && <Spec icon={Package} label="Bo‘lim" value={product.subcategories.name_uz} />}
          </dl>

          <Link href={`/seller/${product.seller.id}`} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 hover:bg-muted">
            <Avatar name={product.seller.full_name} url={product.seller.avatar_url} size="lg" />
            <div className="flex min-w-0 flex-col gap-0.5">
              <p className="truncate font-semibold">{product.seller.full_name || 'Sotuvchi'}</p>
              <p className="flex items-center gap-1 text-sm text-muted-foreground">
                <Star className="size-4 fill-accent text-accent" aria-hidden="true" />
                {Number(product.seller.rating_avg).toFixed(1)} · {product.seller.rating_count} ta sharh
              </p>
              <p className="text-xs text-muted-foreground">MARKETUZ’da {new Date(product.seller.created_at).getFullYear()} yildan</p>
            </div>
          </Link>
        </div>
      </div>

      <section aria-labelledby="desc" className="flex max-w-3xl flex-col gap-3">
        <h2 id="desc" className="text-xl font-bold">
          Tavsif
        </h2>
        <p className="leading-relaxed whitespace-pre-line text-pretty">{product.description}</p>
      </section>

      <section aria-labelledby="reviews" className="flex max-w-3xl flex-col gap-4">
        <h2 id="reviews" className="text-xl font-bold">
          Sharhlar ({reviews?.length ?? 0})
        </h2>
        {(canReview.data?.length ?? 0) > 0 && !myReview && <ReviewForm productId={product.id} sellerId={product.seller_id} />}
        {reviews?.length ? (
          <ul className="flex flex-col gap-3">
            {(reviews as unknown as { id: string; rating: number; comment: string | null; created_at: string; buyer: { full_name: string } | null }[]).map((r) => (
              <li key={r.id} className="flex flex-col gap-1.5 rounded-xl border border-border bg-card p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{r.buyer?.full_name || 'Xaridor'}</span>
                  <span className="text-xs text-muted-foreground">{timeAgo(r.created_at)}</span>
                </div>
                <div className="flex" aria-label={`${r.rating} yulduz`}>
                  {Array.from({ length: 5 }, (_, i) => (
                    <Star key={i} className={`size-4 ${i < r.rating ? 'fill-accent text-accent' : 'text-border'}`} aria-hidden="true" />
                  ))}
                </div>
                {r.comment && <p className="text-sm leading-relaxed">{r.comment}</p>}
                <span className="text-xs font-medium text-success">Tasdiqlangan xarid</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Hali sharh yo‘q. Sharhni faqat mahsulotni xarid qilgan foydalanuvchilar qoldira oladi.</p>
        )}
      </section>

      {similar && similar.length > 0 && (
        <section aria-labelledby="similar" className="flex flex-col gap-4">
          <h2 id="similar" className="text-xl font-bold">
            O‘xshash e‘lonlar
          </h2>
          <ProductGrid products={similar as ProductCardData[]} />
        </section>
      )}
    </div>
  )
}

function Spec({ icon: Icon, label, value }: { icon: typeof Package; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2.5">
      <Icon className="size-4 shrink-0 text-primary" aria-hidden="true" />
      <div className="flex flex-col">
        <dt className="text-xs text-muted-foreground">{label}</dt>
        <dd className="font-medium">{value}</dd>
      </div>
    </div>
  )
}
