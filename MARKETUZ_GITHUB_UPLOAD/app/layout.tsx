import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Onest, Unbounded } from 'next/font/google'
import { Toaster } from 'sonner'
import { SiteHeader } from '@/components/layout/site-header'
import { SiteFooter } from '@/components/layout/site-footer'
import { MobileNav } from '@/components/layout/mobile-nav'
import { getLang } from '@/lib/i18n'
import './globals.css'

const onest = Onest({ subsets: ['latin', 'cyrillic'], variable: '--font-onest', display: 'swap' })
const unbounded = Unbounded({ subsets: ['latin', 'cyrillic'], variable: '--font-unbounded', weight: ['500', '700'], display: 'swap' })

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'https://marketuz.uz'),
  title: { default: 'MARKETUZ — O‘zbekistonning onlayn bozori', template: '%s | MARKETUZ' },
  description:
    'MARKETUZ — O‘zbekiston bo‘ylab mahsulotlarni sotish va sotib olish uchun ochiq marketplace. Bepul e‘lon joylang, sotuvchi bilan chatda gaplashing.',
  keywords: ['marketplace', 'O‘zbekiston', 'e‘lonlar', 'sotish', 'sotib olish', 'MARKETUZ', 'bozor'],
  openGraph: { type: 'website', siteName: 'MARKETUZ', locale: 'uz_UZ' },
  generator: 'v0.app',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#2b4fb3' },
    { media: '(prefers-color-scheme: dark)', color: '#141a2b' },
  ],
}

const themeScript = `try{var t=localStorage.getItem('theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const lang = await getLang()
  return (
    <html lang={lang} className={`${onest.variable} ${unbounded.variable} bg-background`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-dvh flex-col font-sans antialiased">
        <SiteHeader />
        <main className="flex-1 pb-20 md:pb-0">{children}</main>
        <SiteFooter />
        <MobileNav />
        <Toaster position="top-center" richColors />
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
