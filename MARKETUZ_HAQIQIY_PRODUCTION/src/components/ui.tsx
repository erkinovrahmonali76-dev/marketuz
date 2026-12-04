import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, Loader2, Star, X } from 'lucide-react'
import { useEffect } from 'react'
import { useTheme } from '../lib/store'

export function Spinner({ size = 18 }: { size?: number }) {
  return <Loader2 size={size} className="animate-spin" style={{ color: 'var(--accent)' }} />
}

export function Loading({ label = 'Yuklanmoqda…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-sm" style={{ color: 'var(--muted)' }}>
      <Spinner /> {label}
    </div>
  )
}

export function SkeletonCard() {
  return (
    <div className="card overflow-hidden p-0">
      <div className="skeleton h-40 w-full rounded-none" />
      <div className="space-y-2 p-3">
        <div className="skeleton h-4 w-4/5" />
        <div className="skeleton h-4 w-1/2" />
        <div className="skeleton h-3 w-2/5" />
      </div>
    </div>
  )
}

export function Empty({ title, note, action }: { title: string; note?: string; action?: React.ReactNode }) {
  return (
    <div className="card flex flex-col items-center gap-3 px-6 py-14 text-center">
      <div className="grid h-12 w-12 place-items-center rounded-2xl" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
        <AlertTriangle size={22} />
      </div>
      <div className="font-display text-lg font-semibold">{title}</div>
      {note && <p className="max-w-md text-sm" style={{ color: 'var(--muted)' }}>{note}</p>}
      {action}
    </div>
  )
}

export function Stars({ value, size = 13, count }: { value: number; size?: number; count?: number }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span className="inline-flex">
        {[1, 2, 3, 4, 5].map((i) => (
          <Star key={i} size={size} strokeWidth={1.6} style={{ color: i <= Math.round(value) ? '#fbbf24' : 'var(--border-strong)', fill: i <= Math.round(value) ? '#fbbf24' : 'transparent' }} />
        ))}
      </span>
      {count !== undefined && <span className="text-[0.7rem]" style={{ color: 'var(--muted)' }}>({count})</span>}
    </span>
  )
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title?: string; children: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[90] flex items-end justify-center overflow-y-auto bg-black/55 p-0 backdrop-blur-sm sm:items-center sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="panel-solid w-full max-h-[92vh] overflow-y-auto rounded-t-3xl p-5 sm:rounded-2xl sm:p-6"
            style={{ maxWidth: wide ? 900 : 560 }}
            initial={{ y: 30, scale: 0.98, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: 20, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="mb-4 flex items-start justify-between gap-4">
              {title && <h3 className="font-display text-lg font-semibold">{title}</h3>}
              <button onClick={onClose} className="icon-btn ml-auto h-8 w-8" aria-label="Yopish"><X size={16} /></button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function Field({ label, hint, required, children }: { label: string; hint?: string; required?: boolean; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-center gap-1 text-xs font-semibold" style={{ color: 'var(--muted)' }}>
        {label} {required && <span style={{ color: 'var(--danger)' }}>*</span>}
      </span>
      {children}
      {hint && <span className="mt-1 block text-[0.7rem]" style={{ color: 'var(--muted)' }}>{hint}</span>}
    </label>
  )
}

export function Stat({ label, value, note, icon }: { label: string; value: string | number; note?: string; icon?: React.ReactNode }) {
  return (
    <div className="card p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-[0.72rem] font-medium uppercase tracking-wide" style={{ color: 'var(--muted)' }}>{label}</div>
          <div className="mt-1 font-display text-2xl font-bold">{value}</div>
          {note && <div className="mt-0.5 text-[0.72rem]" style={{ color: 'var(--muted)' }}>{note}</div>}
        </div>
        {icon && <div className="grid h-9 w-9 place-items-center rounded-xl" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>{icon}</div>}
      </div>
    </div>
  )
}

export function Pill({ value, label }: { value: string; label: string }) {
  const map: Record<string, string> = {
    approved: 'var(--success)', delivered: 'var(--success)', visible: 'var(--success)', resolved: 'var(--success)',
    pending: 'var(--warn)', new: 'var(--accent)', preparing: 'var(--warn)', confirmed: 'var(--accent)', shipping: 'var(--accent)',
    rejected: 'var(--danger)', cancelled: 'var(--danger)', hidden: 'var(--muted)', open: 'var(--warn)',
  }
  const color = map[value] ?? 'var(--muted)'
  return <span className="badge" style={{ background: `color-mix(in srgb, ${color} 14%, transparent)`, color }}>{label}</span>
}

export function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (p: number) => void }) {
  if (pages <= 1) return null
  return (
    <div className="mt-8 flex items-center justify-center gap-2">
      <button className="icon-btn" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Oldingi"><ChevronLeft size={16} /></button>
      <span className="px-3 text-sm" style={{ color: 'var(--muted)' }}>{page} / {pages}</span>
      <button className="icon-btn" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Keyingi"><ChevronRight size={16} /></button>
    </div>
  )
}

export function SectionHead({ eyebrow, title, note, action }: { eyebrow?: string; title: string; note?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        {eyebrow && <div className="mb-1 text-[0.72rem] font-semibold uppercase tracking-[0.14em]" style={{ color: 'var(--accent)' }}>{eyebrow}</div>}
        <h2 className="font-display text-xl font-bold sm:text-2xl">{title}</h2>
        {note && <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>{note}</p>}
      </div>
      {action}
    </div>
  )
}

export function ThemeToggle() {
  const { theme, toggle } = useTheme()
  return (
    <button className="icon-btn" onClick={toggle} aria-label="Rejimni almashtirish" title={theme === 'dark' ? 'Yorug‘ rejim' : 'Tungi rejim'}>
      {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
    </button>
  )
}

function SunIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  )
}
function MoonIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
    </svg>
  )
}

export function ToastInline({ kind, children }: { kind: 'ok' | 'err'; children: React.ReactNode }) {
  const color = kind === 'ok' ? 'var(--success)' : 'var(--danger)'
  return (
    <div className="flex items-start gap-2 rounded-xl px-3 py-2 text-xs" style={{ background: `color-mix(in srgb, ${color} 12%, transparent)`, color }}>
      {kind === 'ok' ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
      <span>{children}</span>
    </div>
  )
}
