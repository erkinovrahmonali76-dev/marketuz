import { motion } from 'framer-motion'
import { ArrowRight, Lock, Mail, MapPin, Phone, Store, User } from 'lucide-react'
import { useState } from 'react'
import { api, ApiError } from '../lib/api'
import { REGIONS } from '../lib/format'
import { Link, navigate, usePath } from '../lib/router'
import { useAuth, useToast } from '../lib/store'
import { Field, ToastInline } from '../components/ui'
import { LogoMark } from '../components/Layout'

export default function Auth({ mode }: { mode: 'login' | 'register' }) {
  const { login, register } = useAuth()
  const { push } = useToast()
  const { params } = usePath()
  const next = params.get('next') || '/'
  const [role, setRole] = useState(params.get('role') === 'seller' ? 'seller' : 'buyer')
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '', region: '', district: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      if (mode === 'login') await login(form.email, form.password)
      else await register({ ...form, role })
      push(mode === 'login' ? 'Xush kelibsiz!' : 'Hisob yaratildi', 'ok')
      navigate(mode === 'register' && role === 'seller' ? '/sotish' : next)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Xatolik yuz berdi')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto grid max-w-5xl gap-6 px-4 py-10 lg:grid-cols-[1fr_420px] lg:items-center">
      <div className="hidden lg:block">
        <span className="chip"><Sparkles /> AI bilan ishlaydigan marketplace</span>
        <h1 className="mt-4 font-display text-4xl font-extrabold leading-tight">
          MARKETUZ’da <span className="gradient-text">savdo yangi bosqichga</span> chiqadi
        </h1>
        <p className="mt-3 max-w-md text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
          Mahsulot joylashtiring, AI yordamida professional tavsif yarating, xaridorlar bilan real vaqtda yozishing va savdoni boshqaring.
        </p>
        <div className="mt-6 grid grid-cols-3 gap-3">
          {[
            ['15', 'Kategoriya'],
            ['100%', 'O‘zbek tilida'],
            ['AI', 'Yordamchi'],
          ].map(([v, l]) => (
            <div key={l} className="card p-3 text-center">
              <div className="font-display text-xl font-extrabold">{v}</div>
              <div className="text-[0.65rem]" style={{ color: 'var(--muted)' }}>{l}</div>
            </div>
          ))}
        </div>
        <div className="mt-5 space-y-2 text-xs" style={{ color: 'var(--muted)' }}>
          {['Admin har bir e’lonni tekshiradi', 'Sotuvchi bilan to‘g‘ridan-to‘g‘ri chat', 'QR kod orqali ulashish'].map((t) => (
            <div key={t} className="flex items-center gap-2"><span style={{ color: 'var(--accent)' }}>✓</span> {t}</div>
          ))}
        </div>
      </div>

      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="card p-6 sm:p-7">
        <div className="mb-5 flex items-center gap-2.5">
          <LogoMark size={34} />
          <div>
            <div className="font-display text-lg font-extrabold leading-none">MARKETUZ</div>
            <div className="text-[0.62rem] uppercase tracking-[0.16em]" style={{ color: 'var(--muted)' }}>marketplace</div>
          </div>
        </div>
        <h2 className="font-display text-xl font-bold">{mode === 'login' ? 'Tizimga kirish' : 'Ro‘yxatdan o‘tish'}</h2>
        <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>
          {mode === 'login' ? 'Hisobingizga kirib davom eting.' : 'Bir daqiqada hisob yarating — bepul.'}
        </p>

        <form onSubmit={submit} className="mt-4 space-y-3">
          {mode === 'register' && (
            <>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { v: 'buyer', label: 'Xaridor', icon: <User size={14} /> },
                  { v: 'seller', label: 'Sotuvchi', icon: <Store size={14} /> },
                ].map((r) => (
                  <button type="button" key={r.v} onClick={() => setRole(r.v)} className="flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold"
                    style={role === r.v ? { borderColor: 'var(--accent)', background: 'var(--accent-soft)', color: 'var(--accent)' } : { borderColor: 'var(--border)' }}>
                    {r.icon} {r.label}
                  </button>
                ))}
              </div>
              <Field label="To‘liq ism" required>
                <div className="relative">
                  <User size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
                  <input className="input pl-9" value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Akmal Akramov" required minLength={2} />
                </div>
              </Field>
            </>
          )}
          <Field label="Email" required>
            <div className="relative">
              <Mail size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
              <input className="input pl-9" type="email" value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="siz@example.com" required autoComplete="email" />
            </div>
          </Field>
          <Field label="Parol" required hint={mode === 'register' ? 'Kamida 8 belgi, harf va raqam' : undefined}>
            <div className="relative">
              <Lock size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
              <input className="input pl-9" type="password" value={form.password} onChange={(e) => set('password', e.target.value)} placeholder="••••••••" required minLength={8} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
            </div>
          </Field>
          {mode === 'register' && (
            <div className="grid gap-2 sm:grid-cols-2">
              <Field label="Telefon">
                <div className="relative">
                  <Phone size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
                  <input className="input pl-9" value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+998901234567" />
                </div>
              </Field>
              <Field label="Viloyat">
                <div className="relative">
                  <MapPin size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
                  <select className="select pl-9" value={form.region} onChange={(e) => set('region', e.target.value)}>
                    <option value="">Tanlang</option>
                    {REGIONS.map((r) => <option key={r}>{r}</option>)}
                  </select>
                </div>
              </Field>
            </div>
          )}
          {error && <ToastInline kind="err">{error}</ToastInline>}
          <button className="btn btn-primary w-full py-2.5" disabled={busy}>
            {busy ? 'Tekshirilmoqda…' : mode === 'login' ? 'Kirish' : 'Hisob yaratish'} <ArrowRight size={15} />
          </button>
        </form>

        <div className="mt-4 text-center text-xs" style={{ color: 'var(--muted)' }}>
          {mode === 'login' ? (
            <>Hisobingiz yo‘qmi? <Link to="/royxatdan-otish" className="font-semibold" style={{ color: 'var(--accent)' }}>Ro‘yxatdan o‘tish</Link></>
          ) : (
            <>Hisobingiz bormi? <Link to="/kirish" className="font-semibold" style={{ color: 'var(--accent)' }}>Kirish</Link></>
          )}
        </div>
      </motion.div>
    </div>
  )
}

function Sparkles() {
  return <span style={{ color: 'var(--accent-2)' }}>✦</span>
}

export function demoLogin(email: string) {
  return api('/api/auth/login', { body: { email, password: 'Marketuz2026!' } })
}
