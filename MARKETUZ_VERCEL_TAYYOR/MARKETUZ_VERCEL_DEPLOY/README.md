# MARKETUZ

O‘zbekiston bozoriga mo‘ljallangan ko‘p sotuvchili onlayn marketplace.

## Asosiy imkoniyatlar

- Xaridor va sotuvchi akkauntlari; email orqali tasdiqlash talab qilinmaydi.
- Mahsulotlarni joylashtirish, tahrirlash va administrator moderatsiyasi.
- Katalog, kategoriya, qidiruv va filtrlar.
- Sevimlilar, buyurtmalar, chat va bildirishnomalar.
- Sotuvchi kabineti va administrator paneli.
- Ixtiyoriy AI va Telegram integratsiyalari.

## Production arxitekturasi

- Frontend: React + TypeScript + Vite.
- Vercel: frontend va `/api/*` Node.js Functions.
- Database: Turso (libSQL, SQLite-compatible).
- Rasm saqlash: Supabase Storage.
- Server funksiyalari: Node Web API; Bun faqat dependency installer sifatida ishlatiladi.

Vercel deployida WebSocket ishlatilmaydi: chat xabarlari taxminan 5 soniyada, suhbatlar ro‘yxati 10 soniyada, bildirishnomalar 45 soniyada yangilanadi. Telegram uchun Vercel'da webhook rejimini tanlang; doimiy long-polling/outbox fon jarayoni serverless rejimida ishlamaydi.

## Boshlang‘ich baza

Avtomatik ravishda soxta foydalanuvchi, mahsulot, buyurtma yoki reyting yaratilmaydi. Dastlab faqat 15 ta kategoriya va sozlamalar qo‘shiladi. Birinchi administrator `ADMIN_EMAIL` va `ADMIN_PASSWORD` orqali yaratiladi.

## Lokal ishga tushirish

Talab: Bun 1.4+.

```bash
bun install
cp .env.example .env
# .env ichiga Turso, Supabase va admin qiymatlarini kiriting
bun run dev:api
# boshqa terminalda
bun run dev
```

Frontend: `http://127.0.0.1:5273`. Backend: `http://127.0.0.1:8788`.

## Vercel deploy

Qadamlar `DEPLOY_VERCEL_UZ.md` faylida. Ushbu papka Vercel root sifatida tanlanadi. Deploy root ichida `package.json`, `bun.lock`, `vercel.json`, `api/`, `src/` va `server/` bir joyda bo‘lishi kerak.

## Hali ulanmagan xizmatlar

Ushbu kodda Click/Payme yoki boshqa real payment gateway, SMS, tashqi kuryer API va email jo‘natish integratsiyasi yo‘q. Buyurtma statuslari MARKETUZ ichida boshqariladi; to‘lov provayderi qo‘shilmaguncha sayt to‘lov qabul qilmaydi.

## Xavfsizlik

`TURSO_AUTH_TOKEN`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_PASSWORD`, AI/Telegram tokenlarini faqat Vercel Environment Variables yoki server `.env` ichida saqlang. Ularni GitHub'ga yoki `VITE_*` o‘zgaruvchilariga yozmang. Agar maxfiy kalit GitHub'ga chiqib ketgan bo‘lsa, uni darhol almashtiring.
