'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Star } from 'lucide-react'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'

export function ReviewForm({ productId, sellerId }: { productId: string; sellerId: string }) {
  const router = useRouter()
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  const [pending, setPending] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setPending(true)
    const supabase = createClient()
    const { data } = await supabase.auth.getUser()
    const { error } = await supabase.from('reviews').insert({
      product_id: productId,
      seller_id: sellerId,
      buyer_id: data.user!.id,
      rating,
      comment: comment.trim() || null,
    })
    setPending(false)
    if (error) return toast.error('Sharh qoldirib bo‘lmadi')
    toast.success('Rahmat! Sharhingiz qo‘shildi')
    router.refresh()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">Bahoyingiz</legend>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" onClick={() => setRating(n)} aria-label={`${n} yulduz`} aria-pressed={rating === n}>
              <Star className={`size-7 ${n <= rating ? 'fill-accent text-accent' : 'text-border'}`} />
            </button>
          ))}
        </div>
      </fieldset>
      <label htmlFor="review-comment" className="sr-only">
        Izoh
      </label>
      <textarea
        id="review-comment"
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        maxLength={1000}
        rows={3}
        placeholder="Mahsulot haqida fikringiz"
        className="rounded-lg border border-input bg-background p-3 text-sm"
      />
      <Button type="submit" disabled={pending} className="self-start">
        Sharh qoldirish
      </Button>
    </form>
  )
}
