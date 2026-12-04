import { motion } from 'framer-motion'
import { Check, ImagePlus, Loader2, Sparkles, Store, Trash2, UploadCloud, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { api, type Category, type Me } from '../lib/api'
import { CONDITIONS, REGIONS, UZS, weight } from '../lib/format'
import { Link } from '../lib/router'
import { useAuth, useToast } from '../lib/store'
import { Field, Modal, SectionHead, ToastInline } from '../components/ui'

type Form = {
  title: string; categoryId: string; description: string; price: string; oldPrice: string; weight: string; weightUnit: 'g' | 'kg';
  brand: string; condition: string; region: string; district: string; sellerName: string; phone: string; telegram: string; extra: string
}

const DEFAULTS: Form = {
  title: '', categoryId: '', description: '', price: '', oldPrice: '', weight: '', weightUnit: 'g', brand: '',
  condition: 'new', region: 'Toshkent', district: '', sellerName: '', phone: '', telegram: '', extra: '',
}

export default function Sell() {
  const { me, loading } = useAuth()
  const { push } = useToast()
  const [categories, setCategories] = useState<Category[]>([])
  const [form, setForm] = useState<Form>(DEFAULTS)
  const [images, setImages] = useState<string[]>([])
  const [uploading, setUploading] = useState(false)
  const [aiBusy, setAiBusy] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState<{ product: { id: string }; status: string; telegram: { configured: boolean } | null } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    api<{ items: Category[] }>('/api/categories').then((d) => setCategories(d.items)).catch(() => {})
  }, [])

  useEffect(() => {
    if (!me) return
    setForm((f) => ({
      ...f,
      sellerName: f.sellerName || me.name,
      phone: f.phone || me.phone || '',
      telegram: f.telegram || me.telegram || '',
      region: me.region || f.region,
      district: f.district || me.district || '',
    }))
  }, [me])

  if (loading) return null
  if (!me) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <div className="card p-8 text-center">
          <Store size={28} className="mx-auto" style={{ color: 'var(--accent)' }} />
          <h1 className="mt-3 font-display text-xl font-bold">Mahsulot joylashtirish</h1>
          <p className="mt-2 text-sm" style={{ color: 'var(--muted)' }}>E’lon joylash uchun tizimga kiring yoki sotuvchi sifatida ro‘yxatdan o‘ting. Bu bepul.</p>
          <div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row">
            <Link to={`/kirish?next=${encodeURIComponent('/sotish')}`} className="btn btn-primary">Kirish</Link>
            <Link to="/royxatdan-otish?role=seller" className="btn btn-ghost">Sotuvchi bo‘lish</Link>
          </div>
        </div>
      </div>
    )
  }

  if (me.role === 'buyer') {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <div className="card p-8 text-center">
          <Store size={28} className="mx-auto" style={{ color: 'var(--accent)' }} />
          <h1 className="mt-3 font-display text-xl font-bold">Sotuvchi hisobi kerak</h1>
          <p className="mt-2 text-sm" style={{ color: 'var(--muted)' }}>
            Hozir siz xaridor sifatida tizimga kirgansiz. Mahsulot joylashtirish uchun yangi sotuvchi hisobi yarating yoki administratorga murojaat qiling.
          </p>
          <Link to="/royxatdan-otish?role=seller" className="btn btn-primary mt-5">Sotuvchi sifatida ro‘yxatdan o‘tish</Link>
        </div>
      </div>
    )
  }

  const set = (key: keyof Form, value: string) => setForm((f) => ({ ...f, [key]: value }))

  const upload = async (files: FileList | null) => {
    if (!files?.length) return
    if (images.length >= 5) {
      push('Ko‘pi bilan 5 ta rasm', 'err')
      return
    }
    const picked = Array.from(files).slice(0, 5 - images.length)
    setUploading(true)
    try {
      // Upload one image per request to stay within Vercel's request body limit.
      for (const file of picked) {
        const formData = new FormData()
        formData.append('file', file)
        const res = await api<{ urls: string[] }>('/api/uploads', { form: formData })
        setImages((prev) => [...prev, ...res.urls].slice(0, 5))
      }
    } catch (err) {
      push((err as Error).message, 'err')
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const generate = async () => {
    if (!form.title.trim()) return push('Avval mahsulot nomini kiriting', 'info')
    const cat = categories.find((c) => c.id === form.categoryId)?.name ?? 'umumiy'
    setAiBusy(true)
    try {
      const res = await api<{ description: string }>('/api/ai/describe', {
        body: { title: form.title, category: cat, brand: form.brand, condition: CONDITIONS[form.condition], features: form.extra, price: form.price, region: form.region },
      })
      set('description', res.description)
      push('AI tavsif yaratdi — tekshirib tahrirlang', 'ok')
    } catch (err) {
      push((err as Error).message, 'err')
    } finally {
      setAiBusy(false)
    }
  }

  const validate = (): string | null => {
    if (form.title.trim().length < 4) return 'Mahsulot nomi kamida 4 belgi bo‘lishi kerak'
    if (!form.categoryId) return 'Kategoriyani tanlang'
    if (form.description.trim().length < 20) return 'Tavsif kamida 20 belgi bo‘lishi kerak'
    if (!form.price || Number(form.price) < 1000) return 'Narxni to‘g‘ri kiriting (kamida 1 000 so‘m)'
    if (!form.weight || Number(form.weight) <= 0) return 'Og‘irlikni kiriting'
    if (!form.district.trim()) return 'Tumanni kiriting'
    if (!/^\+?\d{9,15}$/.test(form.phone.replace(/[\s\-()]/g, ''))) return 'Telefon raqami noto‘g‘ri'
    if (!images.length) return 'Kamida 1 ta rasm yuklang'
    return null
  }

  const submit = async () => {
    const problem = validate()
    if (problem) {
      push(problem, 'err')
      setConfirmOpen(false)
      return
    }
    setSubmitting(true)
    try {
      const res = await api<any>('/api/products', {
        body: {
          title: form.title, categoryId: form.categoryId, description: form.description, price: Number(form.price),
          oldPrice: form.oldPrice ? Number(form.oldPrice) : undefined, weight: Number(form.weight), weightUnit: form.weightUnit,
          brand: form.brand, condition: form.condition, region: form.region, district: form.district,
          sellerName: form.sellerName, phone: form.phone, telegram: form.telegram, extra: form.extra, images,
        },
      })
      setResult({ product: res.product, status: res.status, telegram: res.telegram })
      setConfirmOpen(false)
      push(res.status === 'approved' ? 'Mahsulot tasdiqlandi va katalogda!' : 'Ariza yuborildi — admin tekshiradi', 'ok')
    } catch (err) {
      push((err as Error).message, 'err')
      setConfirmOpen(false)
    } finally {
      setSubmitting(false)
    }
  }

  if (result) {
    const approved = result.status === 'approved'
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="card p-8 text-center">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-full" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
            <Check size={26} />
          </div>
          <h1 className="mt-4 font-display text-xl font-bold">{approved ? 'Mahsulot joylandi!' : 'Ariza qabul qilindi'}</h1>
          <p className="mt-2 text-sm" style={{ color: 'var(--muted)' }}>
            {approved
              ? 'Mahsulotingiz darhol katalogda ko‘rinadi.'
              : 'Ariza bazaga saqlandi va admin ko‘rib chiqadi. Telegram bot sozlangan bo‘lsa, admin darhol xabar oladi.'}
          </p>
          {!approved && result.telegram && !result.telegram.configured && (
            <div className="mt-3"><ToastInline kind="err">Telegram bot hali sozlanmagan — ariza faqat admin panelida ko‘rinadi. Administrator TELEGRAM_BOT_TOKEN va ADMIN_CHAT_ID ni .env ga qo‘shishi kerak.</ToastInline></div>
          )}
          <div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row">
            <Link to="/kabinet/sotuvchi" className="btn btn-primary">Kabinetga o‘tish</Link>
            <button className="btn btn-ghost" onClick={() => { setResult(null); setForm(DEFAULTS); setImages([]) }}>Yana bitta joylash</button>
          </div>
        </motion.div>
      </div>
    )
  }

  const catName = categories.find((c) => c.id === form.categoryId)?.name ?? '—'

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <SectionHead eyebrow="Sotuvchilar uchun" title="Mahsulot joylashtirish" note="Ma’lumotlarni to‘ldiring, rasm yuklang va AI yordamida tavsif yarating." />

      <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
        <div className="space-y-4">
          <div className="card space-y-3 p-5">
            <Field label="Mahsulot nomi" required hint="Aniq nom yozing: brend + model">
              <input className="input" value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="Masalan: iPhone 15 128GB" maxLength={120} />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Kategoriya" required>
                <select className="select" value={form.categoryId} onChange={(e) => set('categoryId', e.target.value)}>
                  <option value="">Tanlang…</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </Field>
              <Field label="Brend">
                <input className="input" value={form.brand} onChange={(e) => set('brand', e.target.value)} placeholder="Apple, Samsung…" maxLength={60} />
              </Field>
            </div>

            <Field label="Batafsil tavsif" required hint="Kamida 20 belgi. AI tugmasi professional tavsif yozadi.">
              <textarea className="textarea" value={form.description} onChange={(e) => set('description', e.target.value)} maxLength={4000} placeholder="Mahsulot holati, xususiyatlari, kafolat…" />
            </Field>
            <button type="button" onClick={generate} className="btn btn-ghost btn-sm" disabled={aiBusy}>
              {aiBusy ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} style={{ color: 'var(--accent-2)' }} />} AI bilan tavsif yozish
            </button>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Narx (so‘m)" required>
                <input className="input" inputMode="numeric" value={form.price} onChange={(e) => set('price', e.target.value.replace(/\D/g, ''))} placeholder="5000000" />
              </Field>
              <Field label="Eski narx (chegirma uchun)">
                <input className="input" inputMode="numeric" value={form.oldPrice} onChange={(e) => set('oldPrice', e.target.value.replace(/\D/g, ''))} placeholder="6000000" />
              </Field>
            </div>
            {form.price && <div className="text-[0.72rem]" style={{ color: 'var(--accent)' }}>Narx: {UZS(Number(form.price))}</div>}

            <div className="grid gap-3 sm:grid-cols-[1fr_110px]">
              <Field label="Og‘irligi" required>
                <input className="input" inputMode="decimal" value={form.weight} onChange={(e) => set('weight', e.target.value.replace(/[^\d.]/g, ''))} placeholder="200" />
              </Field>
              <Field label="Birlik">
                <select className="select" value={form.weightUnit} onChange={(e) => set('weightUnit', e.target.value as 'g' | 'kg')}>
                  <option value="g">gramm</option>
                  <option value="kg">kg</option>
                </select>
              </Field>
            </div>

            <Field label="Mahsulot holati" required>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(CONDITIONS).map(([k, v]) => (
                  <button type="button" key={k} className={`chip ${form.condition === k ? 'chip-active' : ''}`} onClick={() => set('condition', k)}>{v}</button>
                ))}
              </div>
            </Field>
          </div>

          <div className="card p-5">
            <div className="mb-2 flex items-center justify-between">
              <div className="text-sm font-bold">Rasmlar <span style={{ color: 'var(--danger)' }}>*</span></div>
              <span className="text-[0.65rem]" style={{ color: 'var(--muted)' }}>{images.length}/5 · JPG, PNG, WEBP · 4 MB gacha</span>
            </div>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {images.map((url, i) => (
                <div key={url} className="group relative aspect-square overflow-hidden rounded-xl border">
                  <img src={url} alt="" className="h-full w-full object-cover" />
                  <div className="absolute inset-x-0 bottom-0 flex justify-between gap-1 bg-black/50 p-1 opacity-0 transition group-hover:opacity-100">
                    <button
                      type="button"
                      className="rounded bg-white/20 px-1 text-[0.6rem] text-white"
                      onClick={() => {
                        const input = document.createElement('input')
                        input.type = 'file'
                        input.accept = 'image/*'
                        input.onchange = async () => {
                          const f = input.files?.[0]
                          if (!f) return
                          const fd = new FormData()
                          fd.append('file', f)
                          try {
                            const res = await api<{ urls: string[] }>('/api/uploads', { form: fd })
                            setImages((prev) => prev.map((u, idx) => (idx === i ? res.urls[0] : u)))
                          } catch (err) {
                            push((err as Error).message, 'err')
                          }
                        }
                        input.click()
                      }}
                    >
                      almashtirish
                    </button>
                    <button type="button" className="rounded bg-white/20 px-1 text-white" onClick={() => setImages((prev) => prev.filter((_, idx) => idx !== i))} aria-label="O‘chirish">
                      <Trash2 size={11} />
                    </button>
                  </div>
                  {i === 0 && <span className="absolute left-1 top-1 rounded bg-black/60 px-1 text-[0.55rem] text-white">asosiy</span>}
                </div>
              ))}
              {images.length < 5 && (
                <button type="button" onClick={() => fileRef.current?.click()} className="grid aspect-square place-items-center rounded-xl border border-dashed" style={{ borderColor: 'var(--border-strong)', color: 'var(--muted)' }} disabled={uploading}>
                  {uploading ? <Loader2 size={18} className="animate-spin" /> : <><ImagePlus size={18} /><span className="mt-1 text-[0.6rem]">Qo‘shish</span></>}
                </button>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => upload(e.target.files)} />
            <p className="mt-2 flex items-center gap-1 text-[0.65rem]" style={{ color: 'var(--muted)' }}><UploadCloud size={11} /> Birinchi rasm katalogda asosiy sifatida ko‘rinadi.</p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="card space-y-3 p-5">
            <div className="text-sm font-bold">Aloqa ma’lumotlari</div>
            <Field label="Sotuvchi ismi" required>
              <input className="input" value={form.sellerName} onChange={(e) => set('sellerName', e.target.value)} maxLength={60} />
            </Field>
            <Field label="Telefon raqami" required>
              <input className="input" value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+998 90 123 45 67" />
            </Field>
            <Field label="Telegram username">
              <input className="input" value={form.telegram} onChange={(e) => set('telegram', e.target.value.replace('@', ''))} placeholder="username" maxLength={32} />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Viloyat" required>
                <select className="select" value={form.region} onChange={(e) => set('region', e.target.value)}>
                  {REGIONS.map((r) => <option key={r}>{r}</option>)}
                </select>
              </Field>
              <Field label="Tuman" required>
                <input className="input" value={form.district} onChange={(e) => set('district', e.target.value)} placeholder="Yaypan" maxLength={60} />
              </Field>
            </div>
            <Field label="Qo‘shimcha ma’lumot">
              <textarea className="textarea" value={form.extra} onChange={(e) => set('extra', e.target.value)} maxLength={1000} placeholder="Kafolat, yetkazib berish shartlari…" />
            </Field>
          </div>

          <div className="card p-5">
            <div className="text-sm font-bold">Tekshirish</div>
            <div className="mt-2 space-y-1.5 text-xs" style={{ color: 'var(--muted)' }}>
              {[
                ['Nomi', form.title || '—'],
                ['Kategoriya', catName],
                ['Narx', form.price ? UZS(Number(form.price)) : '—'],
                ['Og‘irlik', form.weight ? weight(form.weightUnit === 'kg' ? Number(form.weight) * 1000 : Number(form.weight)) : '—'],
                ['Hudud', `${form.region}, ${form.district || '—'}`],
                ['Rasmlar', `${images.length} ta`],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3 border-b pb-1.5 last:border-0">
                  <span>{k}</span><span className="max-w-[60%] truncate text-right font-medium" style={{ color: 'var(--text)' }}>{v}</span>
                </div>
              ))}
            </div>
            <button className="btn btn-primary mt-4 w-full" onClick={() => { const problem = validate(); if (problem) return push(problem, 'err'); setConfirmOpen(true) }}>
              Arizani tekshirish va yuborish
            </button>
            <p className="mt-2 text-center text-[0.62rem]" style={{ color: 'var(--muted)' }}>Yuborishdan oldin barcha ma’lumotlar tasdiqlash oynasida ko‘rsatiladi.</p>
          </div>
        </div>
      </div>

      <Modal open={confirmOpen} onClose={() => setConfirmOpen(false)} title="Ma’lumotlarni tasdiqlang" wide>
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-[200px_1fr]">
            <div className="grid grid-cols-2 gap-1.5">
              {images.map((u) => <img key={u} src={u} alt="" className="aspect-square w-full rounded-lg object-cover" />)}
            </div>
            <div className="space-y-1.5 text-xs">
              <div className="font-display text-base font-bold">{form.title}</div>
              <div className="font-bold" style={{ color: 'var(--accent)' }}>{UZS(Number(form.price))}{form.oldPrice ? ` (eski: ${UZS(Number(form.oldPrice))})` : ''}</div>
              <div style={{ color: 'var(--muted)' }}>{catName} · {CONDITIONS[form.condition]} · {weight(form.weightUnit === 'kg' ? Number(form.weight) * 1000 : Number(form.weight))}</div>
              <div style={{ color: 'var(--muted)' }}>{form.region}, {form.district}</div>
              <div style={{ color: 'var(--muted)' }}>{form.sellerName} · {form.phone}{form.telegram ? ` · @${form.telegram}` : ''}</div>
              <p className="mt-2 max-h-32 overflow-y-auto rounded-lg p-2 text-[0.7rem] leading-relaxed" style={{ background: 'color-mix(in srgb, var(--surface) 60%, transparent)' }}>{form.description}</p>
            </div>
          </div>
          <ToastInline kind="ok">Ariza bazaga saqlanadi va Telegram orqali adminga yuboriladi. Tasdiqlangach katalogda ko‘rinadi.</ToastInline>
          <div className="flex flex-col gap-2 sm:flex-row">
            <button className="btn btn-primary flex-1" onClick={submit} disabled={submitting}>
              {submitting ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} Tasdiqlash va yuborish
            </button>
            <button className="btn btn-ghost" onClick={() => setConfirmOpen(false)}><X size={14} /> Tahrirlashga qaytish</button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

export type { Form as SellForm, Me as SellMe }
