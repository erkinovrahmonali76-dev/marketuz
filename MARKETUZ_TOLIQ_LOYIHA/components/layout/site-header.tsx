import Link from 'next/link'
import { Heart, MessageCircle, Plus, Search, ShoppingCart, User } from 'lucide-react'
import { getSession } from '@/lib/auth'
import { getT } from '@/lib/i18n'
import { Logo } from '@/components/layout/logo'
import { NotificationBell } from '@/components/layout/notification-bell'
import { LangSwitch } from '@/components/layout/lang-switch'
import { ThemeToggle } from '@/components/layout/theme-toggle'

export async function SiteHeader() {
  const { supabase, user, profile } = await getSession()
  const { t, lang } = await getT()

  let unread = 0
  let cartCount = 0
  if (user) {
    const [{ count: n }, { count: c }] = await Promise.all([
      supabase.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null),
      supabase.from('cart_items').select('id', { count: 'exact', head: true }),
    ])
    unread = n ?? 0
    cartCount = c ?? 0
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur">
      <div className="ikat-band h-1.5" aria-hidden="true" />
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3">
        <Link href="/" aria-label="MARKETUZ bosh sahifa" className="shrink-0">
          <Logo />
        </Link>

        <form action="/search" className="relative hidden flex-1 md:flex" role="search">
          <label htmlFor="header-search" className="sr-only">
            {t('search')}
          </label>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            id="header-search"
            name="q"
            type="search"
            placeholder={t('search')}
            className="h-10 w-full rounded-full border border-input bg-card pr-4 pl-9 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
          />
        </form>

        <nav aria-label="Asosiy" className="ml-auto flex items-center gap-1">
          <div className="hidden items-center gap-1 lg:flex">
            <LangSwitch lang={lang} />
            <ThemeToggle />
          </div>
          {user ? (
            <>
              <HeaderIcon href="/favorites" label={t('favorites')}>
                <Heart className="size-5" />
              </HeaderIcon>
              <HeaderIcon href="/chat" label={t('chat')}>
                <MessageCircle className="size-5" />
              </HeaderIcon>
              <NotificationBell userId={user.id} initialCount={unread} label={t('notifications')} />
              <HeaderIcon href="/cart" label={t('cart')} count={cartCount}>
                <ShoppingCart className="size-5" />
              </HeaderIcon>
              <Link
                href="/dashboard"
                className="ml-1 hidden items-center gap-2 rounded-full border border-border py-1 pr-3 pl-1 text-sm font-medium hover:bg-muted md:flex"
              >
                <Avatar name={profile?.full_name} url={profile?.avatar_url} />
                <span className="max-w-28 truncate">{profile?.full_name || t('profile')}</span>
              </Link>
            </>
          ) : (
            <Link href="/auth/login" className="flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium hover:bg-muted">
              <User className="size-4" aria-hidden="true" />
              {t('login')}
            </Link>
          )}
          <Link
            href="/sell"
            className="ml-1 hidden items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground hover:brightness-95 md:flex"
          >
            <Plus className="size-4" aria-hidden="true" />
            {t('sell')}
          </Link>
        </nav>
      </div>

      <form action="/search" className="relative px-4 pb-3 md:hidden" role="search">
        <label htmlFor="mobile-search" className="sr-only">
          {t('search')}
        </label>
        <Search className="pointer-events-none absolute top-1/2 left-7 size-4 -translate-y-[70%] text-muted-foreground" aria-hidden="true" />
        <input
          id="mobile-search"
          name="q"
          type="search"
          placeholder={t('search')}
          className="h-10 w-full rounded-full border border-input bg-card pr-4 pl-9 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
        />
      </form>
    </header>
  )
}

function HeaderIcon({ href, label, count, children }: { href: string; label: string; count?: number; children: React.ReactNode }) {
  return (
    <Link href={href} aria-label={label} className="relative hidden size-10 items-center justify-center rounded-full hover:bg-muted md:flex">
      {children}
      {count ? (
        <span className="absolute top-1 right-1 flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] leading-4 font-bold text-primary-foreground">
          {count > 99 ? '99+' : count}
        </span>
      ) : null}
    </Link>
  )
}

export function Avatar({ name, url, size = 'sm' }: { name?: string | null; url?: string | null; size?: 'sm' | 'lg' }) {
  const cls = size === 'lg' ? 'size-16 text-xl' : 'size-7 text-xs'
  if (url) return <img src={url || '/placeholder.svg'} alt="" className={`${cls} rounded-full object-cover`} />
  return (
    <span className={`${cls} flex items-center justify-center rounded-full bg-primary font-bold text-primary-foreground`} aria-hidden="true">
      {(name || '?').trim().charAt(0).toUpperCase()}
    </span>
  )
}
