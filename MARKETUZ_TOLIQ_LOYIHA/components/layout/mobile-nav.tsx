'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Heart, Home, MessageCircle, Plus, User } from 'lucide-react'

const items = [
  { href: '/', label: 'Asosiy', icon: Home },
  { href: '/favorites', label: 'Sevimli', icon: Heart },
  { href: '/sell', label: 'E‘lon', icon: Plus, primary: true },
  { href: '/chat', label: 'Chat', icon: MessageCircle },
  { href: '/dashboard', label: 'Kabinet', icon: User },
]

export function MobileNav() {
  const pathname = usePathname()
  if (pathname.startsWith('/admin')) return null
  return (
    <nav aria-label="Mobil navigatsiya" className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 backdrop-blur md:hidden">
      <ul className="flex items-end justify-around px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {items.map(({ href, label, icon: Icon, primary }) => {
          const active = href === '/' ? pathname === '/' : pathname.startsWith(href)
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center gap-0.5 text-[11px] font-medium ${active ? 'text-primary' : 'text-muted-foreground'}`}
              >
                {primary ? (
                  <span className="-mt-5 flex size-12 items-center justify-center rounded-full bg-accent text-accent-foreground shadow-md">
                    <Icon className="size-6" />
                  </span>
                ) : (
                  <Icon className="size-5" />
                )}
                {label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
