# MARKETUZ — haqiqiy production deploy (mavjud GitHub repository bilan)

Bu konfiguratsiya demo/free emas: SQLite baza va yuklangan mahsulot rasmlari Render persistent diskida saqlanadi. Demo xaridorlar, sotuvchilar, buyurtmalar va soxta mahsulotlar avtomatik yaratilmaydi (`SEED_DEMO=0`).

## 1. Mavjud GitHub repository'ni yangilash

1. `MARKETUZ_HAQIQIY_PRODUCTION.zip` faylini kompyuterga yuklang va `Extract All` qiling.
2. Chiqarilgan papkaning ICHIDAGI barcha fayl va papkalarni avvaldan ishlatayotgan `marketuz` GitHub repository'sining bosh sahifasiga yuklang. Yangi GitHub repository ochish shart emas.
3. Mavjud fayllar so'ralsa ustidan yozing. GitHub bosh sahifasida `Dockerfile`, `package.json`, `bun.lock`, `render.yaml`, `src/`, `server/`, `public/` ko'rinishi kerak.
4. `.env` faylini va maxfiy tokenlarni GitHub'ga hech qachon yuklamang. Faqat `.env.example` namunaviy fayl.
5. `Commit changes` ni bosing.

## 2. Render'da production xizmatini yaratish

1. Render Dashboard → **New** → **Blueprint**.
2. O'sha mavjud `marketuz` GitHub repository'sini tanlang.
3. Blueprint file path: `render.yaml`.
4. Render ko'rsatadigan xizmatni tekshiring: `marketuz-live`, Docker runtime, plan `0.5c-512mb`, `/app/data` da 1 GB persistent disk.
5. `ADMIN_EMAIL` uchun admin sifatida ishlatadigan email manzilingizni kiriting.
6. `ADMIN_PASSWORD` uchun faqat MARKETUZ uchun yangi, kamida 12 belgili kuchli parol kiriting. Uni hech kimga yubormang.
7. Narx va billing ma'lumotlarini Render oynasida ko'rib, keyingina **Deploy Blueprint** ni tasdiqlang.

## 3. Narx va doimiy saqlash

Ushbu loyiha SQLite va serverdagi `data/uploads` papkasidan foydalanadi. Haqiqiy akkauntlar, buyurtmalar va yuklangan rasmlar yo'qolmasligi uchun Render Free emas, persistent diskli pullik web service ishlatiladi.

Joriy Render narx sahifasida `0.5c-512mb` web service $7/oy, persistent disk $0.25/GB/oy deb ko'rsatilgan. 1 GB disk bilan taxminiy boshlang'ich jami $7.25/oy (soliq, ortiqcha bandwidth yoki boshqa qo'shimcha xarajatlarsiz). Narxni Deploy oldidan Render Dashboard'da yana tekshiring.

## 4. Ishga tushganini tekshirish

1. Render service `Live` bo'lgach ko'rsatgan URL'ni oching.
2. `https://SAYT-MANZILI/api/health` ni oching. `{"ok":true}` javobi server sog'lomligini bildiradi.
3. Admin kirishini tekshiring; login ma'lumotlari Blueprint yaratishda o'zingiz kiritgan `ADMIN_EMAIL` va `ADMIN_PASSWORD`.
4. Birinchi ishga tushishda bazada kategoriyalar va siz kiritgan admin akkaunti yaratiladi. Demo mahsulotlar yoki demo xaridor/sotuvchi akkauntlari yaratilmaydi. Sotuvchilar keyin haqiqiy e'lonlarni joylashtiradi.

## 5. Muhim funksional chegaralar

Deployning o'zi to'lov, SMS, email xabarnoma yoki tashqi kuryer xizmatlarini ulab bermaydi. Ushbu kod bazasida onlayn to'lov, SMS, email jo'natish va tashqi kuryer API hozircha ulanmagan; ulanishlar alohida ishlab chiqilishi kerak. AI ishlashi uchun admin panelda yoki Render Environment'da haqiqiy `AI_API_KEY` sozlang. Telegram admin xabarlari uchun bot tokenini admin paneldagi integratsiyadan ulang.

## 6. Render sozlamasындағы үндсэн утгууд

- Runtime: Docker (Dockerfile)
- Root Directory: bo'sh (repository root)
- Blueprint file: `render.yaml`
- Database: `/app/data/marketuz.db`
- Uploads: `/app/data/uploads`
- Persistent disk mount: `/app/data`
- Seed: `SEED_DEMO=0`
