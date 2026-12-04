import { motion } from 'framer-motion'
import { Bot, Boxes, CheckCircle2, Languages, MapPin, Rocket, ScanLine, ShieldCheck, ShoppingBag, Store, Users, Zap } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { Link } from '../lib/router'
import { SectionHead } from '../components/ui'

export default function About() {
  const [stats, setStats] = useState<{ users: number; sellers: number; products: number; views: number; regions: number } | null>(null)
  useEffect(() => {
    api('/api/stats').then(setStats).catch(() => {})
    document.title = 'MARKETUZ haqida — Savdo uchun yangi imkoniyat!'
  }, [])

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="text-center">
        <span className="chip mx-auto" style={{ color: 'var(--accent)' }}>Musobaqa taqdimoti</span>
        <h1 className="mt-4 font-display text-3xl font-extrabold sm:text-4xl">
          MARKETUZ — <span className="gradient-text">savdo uchun yangi imkoniyat!</span>
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
          O‘zbekiston aholisi o‘z mahsulotlarini sotuvga qo‘yadigan, xaridorlar esa mahsulotlarni topib, sotuvchilar bilan bevosita bog‘lanadigan ko‘p sotuvchili marketplace.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link to="/katalog" className="btn btn-primary"><ShoppingBag size={15} /> Katalogni ko‘rish</Link>
          <Link to="/sotish" className="btn btn-ghost"><Store size={15} /> Mahsulot joylashtirish</Link>
        </div>
      </motion.div>

      {stats && (
        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            [stats.products, 'Faol mahsulot', <Boxes key="b" size={15} />],
            [stats.sellers, 'Sotuvchi', <Store key="s" size={15} />],
            [stats.users, 'Foydalanuvchi', <Users key="u" size={15} />],
            [stats.regions, 'Viloyat', <MapPin key="m" size={15} />],
          ].map(([v, l, icon]) => (
            <div key={String(l)} className="card p-4 text-center">
              <span className="mx-auto grid h-9 w-9 place-items-center rounded-xl" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>{icon as React.ReactNode}</span>
              <div className="mt-1 font-display text-2xl font-extrabold">{new Intl.NumberFormat('uz-UZ').format(Number(v))}</div>
              <div className="text-[0.65rem]" style={{ color: 'var(--muted)' }}>{l as string}</div>
            </div>
          ))}
        </div>
      )}

      <SectionHead eyebrow="Muammo va yechim" title="Qanday muammoni hal qilamiz?" />
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="card p-5">
          <h3 className="text-sm font-bold" style={{ color: 'var(--danger)' }}>Muammo</h3>
          <ul className="mt-2 space-y-2 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
            <li>• Mahalliy sotuvchilar o‘z mahsulotini keng auditoriyaga ko‘rsatishda qiyinchilikka uchraydi.</li>
            <li>• Xaridor narxlarni solishtirishga vaqt sarflaydi, firibgarlikdan qo‘rqadi.</li>
            <li>• E’lonlar sifati past, tavsiflar to‘liq emas, ishonch yo‘q.</li>
            <li>• Sotuvchi bilan bog‘lanish telefon raqami orqali — kuzatib bo‘lmaydi.</li>
          </ul>
        </div>
        <div className="card p-5">
          <h3 className="text-sm font-bold" style={{ color: 'var(--success)' }}>MARKETUZ yechimi</h3>
          <ul className="mt-2 space-y-2 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
            <li>• Admin tekshiruvidan o‘tgan e’lonlar — ishonchli katalog.</li>
            <li>• AI yordamida qidiruv, tavsiya va professional tavsif.</li>
            <li>• Real-time chat, QR kod, narxlarni solishtirish.</li>
            <li>• Hudud bo‘yicha filtrlash — yaqin atrofdagi mahsulotlar.</li>
          </ul>
        </div>
      </div>

      <SectionHead eyebrow="Jarayon" title="Qanday ishlaydi?" />
      <div className="space-y-2">
        {[
          ['Ro‘yxatdan o‘tish', 'Xaridor yoki sotuvchi sifatida bir daqiqada hisob yaratiladi.'],
          ['Mahsulot joylashtirish', 'Rasm, tavsif, narx, og‘irlik va hudud kiritiladi. AI tavsif yozadi.'],
          ['Ariza saqlanadi', 'Ma’lumotlar bazaga yoziladi va Telegram orqali adminga yuboriladi.'],
          ['Admin tasdiqlaydi', 'Tasdiqlash, rad etish (sabab bilan), tahrirlash — hammasi bot va panelda.'],
          ['Katalog va chat', 'Mahsulot katalogda paydo bo‘ladi, xaridor sotuvchi bilan chatlashadi.'],
          ['Buyurtma va yetkazish', 'Buyurtma holati yangi → yo‘lda → yetkazilgunga qadar yangilanadi.'],
        ].map(([t, d], i) => (
          <div key={t} className="card flex items-start gap-3 p-4">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold text-white" style={{ background: 'linear-gradient(135deg, var(--accent), var(--accent-2))' }}>{i + 1}</span>
            <div>
              <div className="text-xs font-bold">{t}</div>
              <div className="text-[0.72rem] leading-relaxed" style={{ color: 'var(--muted)' }}>{d}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-8 grid gap-3 sm:grid-cols-2">
        <div className="card p-5">
          <Store size={18} style={{ color: 'var(--accent)' }} />
          <h3 className="mt-2 text-sm font-bold">Sotuvchilar uchun</h3>
          <ul className="mt-2 space-y-1.5 text-xs" style={{ color: 'var(--muted)' }}>
            <li>✓ Bepul e’lon va shaxsiy kabinet</li>
            <li>✓ Ko‘rishlar, sevimlilar, savdo statistikasi</li>
            <li>✓ AI tavsif, Telegram orqali tasdiqlash</li>
            <li>✓ Ishonchli sotuvchi belgisi</li>
          </ul>
        </div>
        <div className="card p-5">
          <ShoppingBag size={18} style={{ color: 'var(--accent-2)' }} />
          <h3 className="mt-2 text-sm font-bold">Xaridorlar uchun</h3>
          <ul className="mt-2 space-y-1.5 text-xs" style={{ color: 'var(--muted)' }}>
            <li>✓ AI qidiruv va tavsiyalar</li>
            <li>✓ Narxlarni solishtirish</li>
            <li>✓ Sevimlilar va narx bildirishnomalari</li>
            <li>✓ Sotuvchi bilan to‘g‘ridan-to‘g‘ri chat</li>
          </ul>
        </div>
      </div>

      <div id="ai" className="mt-8">
        <SectionHead eyebrow="MARKETUZ AI" title="Sun’iy intellekt imkoniyatlari" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[
            { icon: <Bot size={16} />, t: 'Xarid yordamchisi', d: '«2 million so‘mgacha telefon» kabi savollarga katalogdan mos javob.' },
            { icon: <Zap size={16} />, t: 'Aqlli qidiruv', d: 'Tabiiy tilni filtrlarga aylantiradi: kategoriya, narx, hudud.' },
            { icon: <CheckCircle2 size={16} />, t: 'Tavsiyalar', d: 'Sevimlilar va ko‘rilganlar asosida shaxsiy takliflar.' },
            { icon: <Languages size={16} />, t: 'Tarjima', d: 'Tavsiflarni o‘zbek, rus va ingliz tillariga o‘giradi.' },
            { icon: <ScanLine size={16} />, t: 'Rasm orqali qidiruv', d: 'Vision model sozlangan bo‘lsa, rasm bo‘yicha o‘xshash mahsulot.' },
            { icon: <ShieldCheck size={16} />, t: 'Firibgarlik belgisi', d: 'Shubhali e’lonlarni xavf bahosi bilan belgilaydi, qaror adminda.' },
          ].map((f) => (
            <div key={f.t} className="card p-4">
              <span className="grid h-8 w-8 place-items-center rounded-lg" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>{f.icon}</span>
              <div className="mt-2 text-xs font-bold">{f.t}</div>
              <div className="mt-1 text-[0.7rem] leading-relaxed" style={{ color: 'var(--muted)' }}>{f.d}</div>
            </div>
          ))}
        </div>
        <p className="mt-2 text-[0.68rem]" style={{ color: 'var(--muted)' }}>
          AI API kaliti kiritilmagan bo‘lsa, tizim soxta javob bermaydi — xizmat sozlanmaganini aniq bildirradi.
        </p>
      </div>

      <div className="mt-8 card p-6">
        <Rocket size={18} style={{ color: 'var(--accent)' }} />
        <h3 className="mt-2 font-display text-lg font-bold">Kelajakdagi rivojlanish rejasi</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {[
            ['1-bosqich (hozir)', 'Marketplace yadrosi: e’lon, moderatsiya, chat, buyurtma, admin panel, AI.'],
            ['2-bosqich', 'Onlayn to‘lov integratsiyasi (Click/Payme), kuryer API, SMS bildirishnomalar.'],
            ['3-bosqich', 'Mobil ilova, sotuvchi reklama kabineti, obuna rejalari.'],
            ['4-bosqich', 'Mintaqaviy kengayish, logistika tarmog‘i, AI narx bashorati.'],
          ].map(([t, d]) => (
            <div key={t} className="rounded-xl border p-3">
              <div className="text-xs font-bold" style={{ color: 'var(--accent)' }}>{t}</div>
              <div className="mt-0.5 text-[0.72rem]" style={{ color: 'var(--muted)' }}>{d}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
