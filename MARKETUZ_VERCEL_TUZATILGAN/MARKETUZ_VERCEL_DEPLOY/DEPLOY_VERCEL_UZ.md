# MARKETUZ — Vercel'ga joylash (o‘zbekcha)

> Muhim: Vercel Hobby (bepul) tarifi shaxsiy/notijorat loyihalar uchun. MARKETUZ'ni haqiqiy savdo va tijorat faoliyati uchun ishga tushirishda Vercel tarif shartlariga mos tijoriy hosting tanlang. Bepul Hobby'da faqat shaxsiy sinov/ishlab chiqish deployi qiling.

## 1. ZIP'ni eski GitHub repository'ga joylash

1. `MARKETUZ_VERCEL_TAYYOR.zip` faylini kompyuterda chiqaring.
2. Ichida `MARKETUZ_VERCEL_DEPLOY` degan to‘liq loyiha papkasi bor.
3. Eski `marketuz` repository'ni GitHub Desktop orqali kompyuterga Clone qiling.
4. ZIP ichidagi `MARKETUZ_VERCEL_DEPLOY` papkasini shu repository papkasiga, mavjud loyihalar bilan bir darajada ko‘chiring. Eski `MARKETUZ_TOLIQ_LOYIHA` yoki boshqa joriy papkani o‘chirib yubormang — yangi Vercel papkasi alohida turadi.
5. GitHub Desktop'da `Commit to main` va `Push origin` ni bosing.
6. Yangi repository ochmang. GitHub'da `MARKETUZ_VERCEL_DEPLOY` papkasini ochganda `package.json`, `bun.lock`, `vercel.json`, `api`, `src` va `server` yonma-yon ko‘rinishi shart.

## 2. Bepul Turso bazasini yaratish

1. https://turso.tech/ saytida hisob oching va Dashboard'ga kiring.
2. `Create Database` orqali `marketuz` nomli baza yarating.
3. Database URL'ni nusxalang (odatda `libsql://...turso.io`).
4. Database uchun auth token yarating va nusxalang.
5. Ikkalasini Vercel'da quyidagi environment variables sifatida saqlang:
   - `TURSO_DATABASE_URL`
   - `TURSO_AUTH_TOKEN`

Birinchi API so‘rovida loyiha jadvallar va kategoriyalarni o‘zi yaratadi.

## 3. Bepul Supabase Storage tayyorlash

1. https://supabase.com/ saytida yangi project yarating.
2. Project Settings → API / API Keys bo‘limidan Project URL va server-side secret/service-role key'ni oling.
3. Vercel Environment Variables'ga qo‘shing:
   - `SUPABASE_URL` — Project URL
   - `SUPABASE_SERVICE_ROLE_KEY` — service role/secret key
   - `SUPABASE_STORAGE_BUCKET` — `marketuz-images`
4. Rasm yuklanganda `marketuz-images` public bucket server tomonidan avtomatik yaratiladi.

`SUPABASE_SERVICE_ROLE_KEY` maxfiy: uni GitHub'ga, frontend kodiga yoki `VITE_` prefiksli o‘zgaruvchiga qo‘ymang.

## 4. Vercel'ga ulash

1. https://vercel.com/dashboard sahifasiga kiring.
2. `Add New → Project` ni bosing.
3. Eski `erkinovrahmonali76-dev/marketuz` repository'sini Import qiling.
4. Root Directory sifatida `MARKETUZ_VERCEL_DEPLOY` papkasini tanlang (agar project fayllari shu papka ichida turgan bo‘lsa). Agar `package.json` repository root'ida bo‘lsa, Root Directory'ni bo‘sh qoldiring.
5. Framework Preset: `Other` yoki `Vite`.
6. `vercel.json` build/install/output sozlamalarini beradi; install command `bun install`, build command `bun run build`.
7. Deploy bosing.

## 5. Vercel Environment Variables

Project → Settings → Environment Variables bo‘limida Production uchun quyidagilarni qo‘shing:

| Name | Qiymat |
| --- | --- |
| `TURSO_DATABASE_URL` | Turso'dan olgan libsql URL |
| `TURSO_AUTH_TOKEN` | Turso auth token |
| `SUPABASE_URL` | Supabase Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase server-side key |
| `SUPABASE_STORAGE_BUCKET` | `marketuz-images` |
| `ADMIN_EMAIL` | Admin uchun o‘zingiz tanlagan email |
| `ADMIN_PASSWORD` | O‘zingiz tanlagan kuchli, noyob, kamida 12 belgili parol |

Dastlab deploy qilingandan keyin Vercel bergan URL'ni `PUBLIC_ORIGIN` nomi bilan `https://...vercel.app` ko‘rinishida qo‘shing va qayta deploy qiling.

Ixtiyoriy:
- `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL`, `AI_VISION_MODEL` — AI uchun.
- `TELEGRAM_BOT_TOKEN`, `ADMIN_CHAT_ID`, `TELEGRAM_WEBHOOK_SECRET`, `TELEGRAM_ADMIN_USERNAME` — Telegram uchun. Vercel'da admin paneldan webhook rejimini tanlang; long-polling rejimi serverless deploymentda doimiy ishlamaydi.

## 6. Tekshirish

1. Vercel'dagi `Visit` tugmasi orqali saytni oching.
2. `https://SAYT-MANZILI.vercel.app/api/health` manzilini oching. JSON'da `ok: true` chiqishi kerak.
3. `/kirish` sahifasida Environment Variables'da belgilangan `ADMIN_EMAIL` va `ADMIN_PASSWORD` bilan admin sifatida kiring.
4. Yangi foydalanuvchi ro‘yxatdan o‘tishini, sotuvchi mahsulot joylashini va rasm yuklanishini sinang.
5. Birinchi mahsulotlar admin moderatsiyasidan o‘tadi; katalogda ko‘rinishi uchun admin paneldan tasdiqlang.

## Eslatmalar

- Saytga soxta foydalanuvchi, mahsulot yoki buyurtma seed qilinmaydi. Haqiqiy foydalanuvchi ro‘yxatdan o‘tgandan keyin ma’lumotlar bazada saqlanadi.
- Chat xabarlari har 5 soniyada, suhbatlar ro‘yxati 10 soniyada yangilanadi. Vercel Functions'da WebSocket ishlatilmaydi.
- Buyurtma tizimi mavjud, lekin real Click/Payme/bank karta to‘lovi integratsiyasi yo‘q. To‘lovni qabul qilmaydi.
- Telegram uchun `PUBLIC_ORIGIN` kiritilgandan keyin admin paneldagi webhook ulash funksiyasidan foydalaning.
- Admin birinchi marta faqat baza ichida admin yo‘q bo‘lsa yaratiladi. Admin parolini keyinchalik Vercel'da almashtirish allaqachon yaratilgan adminning parolini o‘zgartirmaydi; uni admin panel yoki alohida parol almashtirish oqimi orqali o‘zgartiring.
