import { useEffect, useState } from 'react'

const listeners = new Set<() => void>()

export function navigate(to: string, opts: { replace?: boolean } = {}) {
  if (to === window.location.pathname + window.location.search) return
  if (opts.replace) window.history.replaceState(null, '', to)
  else window.history.pushState(null, '', to)
  window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  listeners.forEach((l) => l())
}

export function useLocation() {
  const [, force] = useState(0)
  useEffect(() => {
    const update = () => force((n) => n + 1)
    listeners.add(update)
    window.addEventListener('popstate', update)
    return () => {
      listeners.delete(update)
      window.removeEventListener('popstate', update)
    }
  }, [])
  return window.location.pathname + window.location.search
}

export function usePath() {
  const loc = useLocation()
  const [path, search] = loc.split('?')
  return { path, params: new URLSearchParams(search ?? ''), full: loc }
}

export function matchPath(pattern: string, path: string): Record<string, string> | null {
  const p = pattern.split('/').filter(Boolean)
  const a = path.split('/').filter(Boolean)
  if (p.length !== a.length) return null
  const out: Record<string, string> = {}
  for (let i = 0; i < p.length; i++) {
    if (p[i].startsWith(':')) out[p[i].slice(1)] = decodeURIComponent(a[i])
    else if (p[i] !== a[i]) return null
  }
  return out
}

type LinkProps = {
  to: string
  children: React.ReactNode
  className?: string
  onClick?: () => void
  activeClassName?: string
  title?: string
  ariaLabel?: string
  style?: React.CSSProperties
}

export function Link({ to, children, className = '', onClick, title, ariaLabel, style }: LinkProps) {
  const { path } = usePath()
  const active = to === '/' ? path === '/' : path === to || path.startsWith(to + '/')
  return (
    <a
      href={to}
      title={title}
      aria-label={ariaLabel}
      data-active={active}
      className={className}
      style={style}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return
        e.preventDefault()
        onClick?.()
        navigate(to)
      }}
    >
      {children}
    </a>
  )
}
