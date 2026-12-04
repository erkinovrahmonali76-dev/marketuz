import { AnimatePresence, motion } from 'framer-motion'
import { useEffect } from 'react'
import { Layout } from './components/Layout'
import { AIWidget } from './components/AIWidget'
import { useAuth } from './lib/store'
import { Link, matchPath, usePath } from './lib/router'
import Home from './pages/Home'
import Catalog from './pages/Catalog'
import ProductPage from './pages/Product'
import Sell from './pages/Sell'
import Auth from './pages/Auth'
import Account from './pages/Account'
import Favorites from './pages/Favorites'
import Orders from './pages/Orders'
import SellerDashboard from './pages/SellerDashboard'
import Chats from './pages/Chats'
import About from './pages/About'
import Admin from './pages/Admin'
import { SellersList, SellerProfile } from './pages/Sellers'

const TITLES: Record<string, string> = {
  '/': 'MARKETUZ — Savdo uchun yangi imkoniyat!',
  '/katalog': 'Katalog — MARKETUZ',
  '/sotish': 'Mahsulot joylashtirish — MARKETUZ',
  '/haqida': 'MARKETUZ haqida',
  '/kirish': 'Kirish — MARKETUZ',
  '/royxatdan-otish': 'Ro‘yxatdan o‘tish — MARKETUZ',
  '/kabinet': 'Profil — MARKETUZ',
  '/kabinet/sotuvchi': 'Sotuvchi kabineti — MARKETUZ',
  '/sevimlilar': 'Sevimlilar — MARKETUZ',
  '/buyurtmalar': 'Buyurtmalar — MARKETUZ',
  '/chatlar': 'Xabarlar — MARKETUZ',
  '/sotuvchilar': 'Sotuvchilar — MARKETUZ',
  '/admin': 'Admin panel — MARKETUZ',
}

function render(path: string) {
  if (path === '/') return <Home />
  if (path === '/katalog') return <Catalog />
  if (path === '/sotish') return <Sell />
  if (path === '/haqida') return <About />
  if (path === '/kirish') return <Auth mode="login" />
  if (path === '/royxatdan-otish') return <Auth mode="register" />
  if (path === '/kabinet') return <Account />
  if (path === '/kabinet/sotuvchi') return <SellerDashboard />
  if (path === '/kabinet/tarix') return <Favorites tab="history" />
  if (path === '/sevimlilar') return <Favorites />
  if (path === '/buyurtmalar') return <Orders />
  if (path === '/chatlar') return <Chats />
  if (path.startsWith('/chatlar/')) return <Chats />
  if (path === '/sotuvchilar') return <SellersList />
  if (path === '/admin' || path.startsWith('/admin/')) return <Admin />

  const productId = matchPath('/mahsulot/:id', path)
  if (productId) return <ProductPage id={productId.id} />
  const sellerId = matchPath('/sotuvchi/:id', path)
  if (sellerId) return <SellerProfile id={sellerId.id} />

  return (
    <div className="mx-auto max-w-lg px-4 py-24 text-center">
      <div className="font-display text-6xl font-extrabold gradient-text">404</div>
      <h1 className="mt-2 font-display text-xl font-bold">Sahifa topilmadi</h1>
      <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>Havola noto‘g‘ri yoki sahifa ko‘chirilgan bo‘lishi mumkin.</p>
      <Link to="/" className="btn btn-primary mt-5">Bosh sahifaga qaytish</Link>
    </div>
  )
}

export default function App() {
  const { path, full } = usePath()
  const { loading } = useAuth()

  useEffect(() => {
    document.title = TITLES[path] ?? (path.startsWith('/mahsulot/') ? 'Mahsulot — MARKETUZ' : 'MARKETUZ')
  }, [path])

  return (
    <Layout>
      <AnimatePresence mode="wait">
        <motion.div
          key={full}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
        >
          {loading ? <div className="mx-auto max-w-7xl px-4 py-16"><div className="skeleton h-64 w-full rounded-2xl" /></div> : render(path)}
        </motion.div>
      </AnimatePresence>
      <AIWidget />
    </Layout>
  )
}
