'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Flag, Heart, MessageCircle, Pencil, Phone, Send, Share2, ShoppingCart } from 'lucide-react'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase/client'
import { formatPhone, REPORT_REASONS } from '@/lib/format'
import { Button } from '@/components/ui/button'

type Props = {
  productId: string
  sellerId: string
  phone: string
  telegram: string | null
  isOwner: boolean
  isLoggedIn: boolean
  initialFavorite: boolean
  available: boolean
}

export function ProductActions({ productId, sellerId, phone, telegram, isOwner, isLoggedIn, initialFavorite, available }: Props) {
  const router = useRouter()
  const [fav, setFav] = useState(initialFavorite)
  const [showPhone, setShowPhone] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [reportOpen, setReportOpen] = useState(false)

  const requireLogin = () => {
    router.push(`/auth/login?next=/product/${productId}`)
  }

  const toggleFav = async () => {
    if (!isLoggedIn) return requireLogin()
    const supabase = createClient()
    const next = !fav
    setFav(next)
    const { data } = await supabase.auth.getUser()
    const { error } = next
      ? await supabase.from('favorites').insert({ user_id: data.user!.id, product_id: productId })
      : await supabase.from('favorites').delete().eq('product_id', productId)
    if (error) {
      setFav(!next)
      toast.error('Saqlab bo‘lmadi')
    }
  }

  const addToCart = async () => {
    if (!isLoggedIn) return requireLogin()
    setBusy('cart')
    const supabase = createClient()
    const { data: cart } = await supabase.from('carts').select('id').single()
    const { error } = cart
      ? await supabase.from('cart_items').upsert({ cart_id: cart.id, product_id: productId, quantity: 1 }, { onConflict: 'cart_id,product_id', ignoreDuplicates: true })
      : { error: new Error('no cart') }
    setBusy(null)
    if (error) return toast.error('Savatga qo‘shib bo‘lmadi')
    toast.success('Savatga qo‘shildi', { action: { label: 'Savat', onClick: () => router.push('/cart') } })
    router.refresh()
  }

  const startChat = async () => {
    if (!isLoggedIn) return requireLogin()
    setBusy('chat')
    const supabase = createClient()
    const { data, error } = await supabase.rpc('start_conversation', { p_product: productId, p_seller: sellerId })
    setBusy(null)
    if (error) return toast.error(error.message)
    router.push(`/chat/${data}`)
  }

  const share = async () => {
    const url = window.location.href
    if (navigator.share) await navigator.share({ url }).catch(() => {})
    else {
      await navigator.clipboard.writeText(url)
      toast.success('Havola nusxalandi')
    }
  }

  if (isOwner) {
    return (
      <div className="flex gap-2">
        <Button asChild className="h-11 flex-1">
          <Link href={`/dashboard/products/${productId}/edit`}>
            <Pencil className="size-4" aria-hidden="true" />
            Tahrirlash
          </Link>
        </Button>
        <Button variant="outline" className="h-11" onClick={share} aria-label="Ulashish">
          <Share2 className="size-4" />
        </Button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <Button className="h-11 flex-1 text-base" onClick={addToCart} disabled={!available || busy === 'cart'}>
          <ShoppingCart className="size-4" aria-hidden="true" />
          Savatga
        </Button>
        <Button variant="outline" className="h-11" onClick={toggleFav} aria-pressed={fav} aria-label={fav ? 'Sevimlilardan olib tashlash' : 'Sevimlilarga qo‘shish'}>
          <Heart className={`size-5 ${fav ? 'fill-destructive text-destructive' : ''}`} />
        </Button>
        <Button variant="outline" className="h-11" onClick={share} aria-label="Ulashish">
          <Share2 className="size-4" />
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" className="h-11" onClick={startChat} disabled={busy === 'chat'}>
          <MessageCircle className="size-4" aria-hidden="true" />
          Yozish
        </Button>
        {showPhone ? (
          <Button variant="secondary" className="h-11" asChild>
            <a href={`tel:${phone}`}>
              <Phone className="size-4" aria-hidden="true" />
              {formatPhone(phone)}
            </a>
          </Button>
        ) : (
          <Button variant="secondary" className="h-11" onClick={() => (isLoggedIn ? setShowPhone(true) : requireLogin())}>
            <Phone className="size-4" aria-hidden="true" />
            Raqamni ko‘rish
          </Button>
        )}
      </div>
      {telegram && (
        <Button variant="outline" className="h-11" asChild>
          <a href={`https://t.me/${telegram}`} target="_blank" rel="noopener noreferrer">
            <Send className="size-4" aria-hidden="true" />
            Telegram: @{telegram}
          </a>
        </Button>
      )}
      <button
        type="button"
        onClick={() => (isLoggedIn ? setReportOpen((o) => !o) : requireLogin())}
        className="flex items-center gap-1.5 self-start text-xs text-muted-foreground hover:text-destructive"
        aria-expanded={reportOpen}
      >
        <Flag className="size-3.5" aria-hidden="true" />
        Shikoyat qilish
      </button>
      {reportOpen && <ReportForm productId={productId} sellerId={sellerId} onDone={() => setReportOpen(false)} />}
    </div>
  )
}

function ReportForm({ productId, sellerId, onDone }: { productId: string; sellerId: string; onDone: () => void }) {
  const [pending, setPending] = useState(false)
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    setPending(true)
    const supabase = createClient()
    const { data } = await supabase.auth.getUser()
    const { error } = await supabase.from('reports').insert({
      reporter_id: data.user!.id,
      product_id: productId,
      reported_user_id: sellerId,
      reason: String(fd.get('reason')),
      details: String(fd.get('details') || '').slice(0, 1000) || null,
    })
    setPending(false)
    if (error) return toast.error('Yuborib bo‘lmadi')
    toast.success('Shikoyatingiz adminga yuborildi')
    onDone()
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3">
      <label htmlFor="report-reason" className="text-sm font-medium">
        Sabab
      </label>
      <select id="report-reason" name="reason" className="h-10 rounded-lg border border-input bg-background px-3 text-sm" required>
        {Object.entries(REPORT_REASONS).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
      <label htmlFor="report-details" className="sr-only">
        Tafsilotlar
      </label>
      <textarea id="report-details" name="details" maxLength={1000} rows={3} placeholder="Qo‘shimcha ma‘lumot (ixtiyoriy)" className="rounded-lg border border-input bg-background p-3 text-sm" />
      <Button type="submit" variant="destructive" disabled={pending}>
        Yuborish
      </Button>
    </form>
  )
}
