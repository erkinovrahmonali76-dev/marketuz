import Link from 'next/link'
import { MapPin, Truck } from 'lucide-react'
import { formatPrice, productImage, timeAgo } from '@/lib/format'
import type { ProductCardData } from '@/lib/types'

export function ProductCard({ product }: { product: ProductCardData }) {
  const discount = product.old_price && product.old_price > product.price ? Math.round((1 - product.price / product.old_price) * 100) : 0
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-xl border border-border bg-card transition-shadow hover:shadow-lg">
      <div className="relative aspect-square overflow-hidden bg-muted">
        <img
          src={productImage(product.images) || '/placeholder.svg'}
          alt={product.title}
          loading="lazy"
          className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute top-2 left-2 flex flex-col items-start gap-1">
          {discount > 0 && <span className="rounded-md bg-destructive px-1.5 py-0.5 text-xs font-bold text-primary-foreground">-{discount}%</span>}
          {product.condition === 'used' && (
            <span className="rounded-md bg-background/90 px-1.5 py-0.5 text-xs font-medium text-foreground">B/U</span>
          )}
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <p className="font-heading text-base font-bold text-foreground">{formatPrice(product.price)}</p>
        {discount > 0 && <p className="-mt-1 text-xs text-muted-foreground line-through">{formatPrice(product.old_price)}</p>}
        <h3 className="line-clamp-2 font-sans text-sm leading-snug font-normal tracking-normal text-foreground">
          <Link href={`/product/${product.id}`} className="after:absolute after:inset-0">
            {product.title}
          </Link>
        </h3>
        <div className="mt-auto flex items-center justify-between gap-2 pt-1 text-xs text-muted-foreground">
          <span className="flex min-w-0 items-center gap-1">
            <MapPin className="size-3 shrink-0" aria-hidden="true" />
            <span className="truncate">{product.region}</span>
          </span>
          {product.delivery ? (
            <span className="flex items-center gap-1 text-success">
              <Truck className="size-3" aria-hidden="true" />
              <span className="sr-only">Yetkazib berish bor</span>
            </span>
          ) : (
            <span>{timeAgo(product.created_at)}</span>
          )}
        </div>
      </div>
    </article>
  )
}

export function ProductGrid({ products }: { products: ProductCardData[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-4 xl:grid-cols-5">
      {products.map((p) => (
        <ProductCard key={p.id} product={p} />
      ))}
    </div>
  )
}
