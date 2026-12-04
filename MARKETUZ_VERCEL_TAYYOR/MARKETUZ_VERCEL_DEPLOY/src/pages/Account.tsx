import { Bell, Eye, Heart, LogOut, Package, Save, Shield, Store } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { REGIONS, timeAgo } from '../lib/format'
import { Link, navigate } from '../lib/router'
import { useAuth, useNotify, useToast } from '../lib/store'
import { Avatar } from '../components/Layout'
import { Field, Loading, SectionHead, Stat, ToastInline } from '../components/ui'

export default function Account() {
  const { me, loading, refresh, logout } = useAuth()
  const { items, unread, markAll } = useNotify()
  const { push } = useToast()
  const [form, setForm] = useState({ name: '', phone: '', region: '', district: '', telegram: '', about: '', shop_name: '' })
  const [password, setPassword] = useState({ current: '', password: '' })
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)

  useEffect(() => {
    if (me) {
      setForm({
        name: me.name, phone: me.phone ?? '', region: me.region ?? '', district: me.district ?? '',
        telegram: me.telegram ?? '', about: me.about ?? '', shop_name: me.shop?.shop_name ?? '',
      })
    }
  }, [me])

  if (loading) return <Loading />
  if (!me) {
    navigate('/kirish?next=/kabinet')
    return null
  }

  const save = async () => {
    setBusy(true)
    setMsg(null)
    try {
      await api('/api/auth/me', { method: 'PATCH', body: form })
      await refresh()
      setMsg({ kind: 'ok', text: 'Profil saqlandi' })
    } catch (err) {
      setMsg({ kind: 'err', text: (err as Error).message })
    } finally {
      setBusy(false)
    }
  }

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setMsg(null)
    try {
      await api('/api/auth/me/password', { body: password })
      setPassword({ current: '', password: '' })
      setMsg({ kind: 'ok', text: 'Parol yangilandi' })
    } catch (err) {
      setMsg({ kind: 'err', text: (err as Error).message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <SectionHead eyebrow="Kabinet" title="Profil va sozlamalar" />
      <div className="card mb-4 flex flex-wrap items-center gap-4 p-5">
        <Avatar name={me.name} src={me.avatar} size={56} />
        <div className="min-w-0 flex-1">
          <div className="font-display text-lg font-bold">{me.name}</div>
          <div className="text-xs" style={{ color: 'var(--muted)' }}>{me.email} · {me.phone ?? 'telefon yo‘q'}</div>
          <div className="mt-1 flex flex-wrap gap-1.5">
            <span className="chip">{me.role === 'seller' ? 'Sotuvchi' : me.role === 'admin' ? 'Administrator' : 'Xaridor'}</span>
            {me.verified && <span className="chip" style={{ color: 'var(--accent-2)' }}>✓ Ishonchli sotuvchi</span>}
            <span className="chip">Ro‘yxatdan: {timeAgo(me.created_at)}</span>
          </div>
        </div>
        <div className="flex gap-2">
          {me.role !== 'buyer' && <Link to="/kabinet/sotuvchi" className="btn btn-ghost btn-sm"><Store size={13} /> Sotuvchi kabineti</Link>}
          {me.role === 'admin' && <Link to="/admin" className="btn btn-ghost btn-sm"><Shield size={13} /> Admin</Link>}
          <button className="btn btn-ghost btn-sm" onClick={async () => { await logout(); push('Chiqdingiz', 'ok'); navigate('/') }}><LogOut size={13} /> Chiqish</button>
        </div>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Mahsulotlar" value={me.stats.products} icon={<Package size={14} />} />
        <Stat label="Ko‘rishlar" value={me.stats.views} icon={<Eye size={14} />} />
        <Stat label="Sevimlilarga qo‘shilish" value={me.stats.favorites} icon={<Heart size={14} />} />
        <Stat label="Kutilayotgan ariza" value={me.stats.pending} icon={<Bell size={14} />} />
      </div>

      {msg && <div className="mb-4"><ToastInline kind={msg.kind}>{msg.text}</ToastInline></div>}

      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <div className="card space-y-3 p-5">
          <h2 className="text-sm font-bold">Profil ma’lumotlari</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Ism" required><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="Telefon"><input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+998901234567" /></Field>
            <Field label="Viloyat">
              <select className="select" value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })}>
                <option value="">Tanlang</option>
                {REGIONS.map((r) => <option key={r}>{r}</option>)}
              </select>
            </Field>
            <Field label="Tuman"><input className="input" value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} /></Field>
            <Field label="Telegram"><input className="input" value={form.telegram} onChange={(e) => setForm({ ...form, telegram: e.target.value.replace('@', '') })} /></Field>
            {me.role === 'seller' && <Field label="Do‘kon nomi"><input className="input" value={form.shop_name} onChange={(e) => setForm({ ...form, shop_name: e.target.value })} /></Field>}
          </div>
          <Field label="O‘zim haqimda"><textarea className="textarea" value={form.about} onChange={(e) => setForm({ ...form, about: e.target.value })} maxLength={500} /></Field>
          <button className="btn btn-primary btn-sm" onClick={save} disabled={busy}><Save size={13} /> Saqlash</button>
        </div>

        <div className="space-y-4">
          <form onSubmit={changePassword} className="card space-y-3 p-5">
            <h2 className="text-sm font-bold">Parolni almashtirish</h2>
            <Field label="Joriy parol" required><input className="input" type="password" value={password.current} onChange={(e) => setPassword({ ...password, current: e.target.value })} required /></Field>
            <Field label="Yangi parol" required hint="Kamida 8 belgi va raqam"><input className="input" type="password" value={password.password} onChange={(e) => setPassword({ ...password, password: e.target.value })} required minLength={8} /></Field>
            <button className="btn btn-ghost btn-sm" disabled={busy}>Yangilash</button>
          </form>

          <div className="card p-5" id="bildirishnomalar">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-sm font-bold">Bildirishnomalar {unread > 0 && <span style={{ color: 'var(--accent)' }}>({unread})</span>}</h2>
              <button className="text-[0.7rem] font-semibold" style={{ color: 'var(--accent)' }} onClick={markAll}>Hammasini o‘qildi</button>
            </div>
            <div className="max-h-72 space-y-1.5 overflow-y-auto">
              {items.length === 0 && <div className="py-6 text-center text-xs" style={{ color: 'var(--muted)' }}>Bildirishnoma yo‘q</div>}
              {items.map((n) => (
                <Link key={n.id} to={n.link || '/'} className="block rounded-lg border p-2.5 text-xs" style={!n.read_at ? { background: 'var(--accent-soft)' } : undefined}>
                  <div className="font-semibold">{n.title}</div>
                  <div style={{ color: 'var(--muted)' }}>{n.body}</div>
                  <div className="mt-0.5 text-[0.6rem]" style={{ color: 'var(--muted)' }}>{timeAgo(n.created_at)}</div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
