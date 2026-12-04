import Link from 'next/link'
import { Logo } from '@/components/layout/logo'

const groups = [
  {
    title: 'MARKETUZ',
    links: [
      { href: '/legal/about', label: 'Biz haqimizda' },
      { href: '/legal/contact', label: 'Aloqa' },
      { href: '/legal/faq', label: 'Ko‘p so‘raladigan savollar' },
    ],
  },
  {
    title: 'Hujjatlar',
    links: [
      { href: '/legal/terms', label: 'Foydalanish shartlari' },
      { href: '/legal/privacy', label: 'Maxfiylik siyosati' },
      { href: '/legal/rules', label: 'Sotuvchilar qoidalari' },
      { href: '/legal/returns', label: 'Qaytarish siyosati' },
      { href: '/legal/cookies', label: 'Cookie siyosati' },
    ],
  },
]

export function SiteFooter() {
  return (
    <footer className="mt-16 hidden border-t border-border bg-card md:block">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 md:grid-cols-4">
        <div className="flex flex-col gap-3 md:col-span-2">
          <Logo />
          <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
            O‘zbekiston bo‘ylab xaridor va sotuvchilarni bog‘lovchi ochiq onlayn bozor. Har bir e‘lon moderatsiyadan o‘tadi.
          </p>
          <a href="https://t.me/akramovx7" target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-primary hover:underline">
            Telegram: @akramovx7
          </a>
        </div>
        {groups.map((g) => (
          <div key={g.title} className="flex flex-col gap-3">
            <h2 className="font-heading text-sm font-bold">{g.title}</h2>
            <ul className="flex flex-col gap-2">
              {g.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-sm text-muted-foreground hover:text-foreground">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-border py-4 text-center text-xs text-muted-foreground">
        {'© '}
        {new Date().getFullYear()} MARKETUZ. Barcha huquqlar himoyalangan.
      </div>
    </footer>
  )
}
