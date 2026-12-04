'use client'

import { useState } from 'react'

export function ProductGallery({ images, title }: { images: string[]; title: string }) {
  const [active, setActive] = useState(0)
  return (
    <div className="flex flex-col gap-3">
      <div className="aspect-square overflow-hidden rounded-2xl border border-border bg-muted md:aspect-[4/3]">
        <img src={images[active] || '/placeholder.svg'} alt={`${title} — rasm ${active + 1}`} className="size-full object-contain" />
      </div>
      {images.length > 1 && (
        <ul className="flex gap-2 overflow-x-auto pb-1" aria-label="Rasmlar">
          {images.map((src, i) => (
            <li key={src} className="shrink-0">
              <button
                type="button"
                onClick={() => setActive(i)}
                aria-label={`Rasm ${i + 1}`}
                aria-current={i === active}
                className={`size-16 overflow-hidden rounded-lg border-2 md:size-20 ${i === active ? 'border-primary' : 'border-transparent opacity-70 hover:opacity-100'}`}
              >
                <img src={src || '/placeholder.svg'} alt="" className="size-full object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
