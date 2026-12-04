# MARKETUZ — Savdo uchun yangi imkoniyat!

O‘zbekiston uchun ko‘p sotuvchili marketplace: sotuvchilar mahsulot joylashtiradi, admin ularni (saytda **yoki Telegram botda**) tasdiqlaydi, xaridorlar AI yordamida qidiradi, sotuvchi bilan real-time chatlashadi va buyurtma beradi.

Bitta bajariladigan loyiha: **React + TypeScript + Tailwind v4 + Framer Motion** frontend va **Bun** runtime’dagi REST + WebSocket backend, SQLite bazasi bilan.

---

## 1. Nima ishlaydi

| Bo‘lim | Holat |
| --- | --- |
| Bosh sahifa: hero, kategoriyalar, kun mahsuloti, chegirmalar, trendlar, AI tavsiya, ishonchli sotuvchilar, hudud, statistika, afzalliklar | ✅ real API ma’lumotlari bilan |
| 15 kategoriya (admin qo‘shadi/tahrirlaydi/o‘chiradi) | ✅ |
| Mahsulot joylashtirish: 1–5 rasm (yuklash, almashtirish, o‘chirish), og‘irlik g/kg, holat, hudud, tasdiqlash oynasi | ✅ |
| Ariza → baza → Telegram admin (inline tugmalar) → tasdiqlash/rad etish/tahrir/kontakt | ✅ (bot admin panelda ulanadi; token bo‘lmasa ariza bazada qoladi va navbatga tushadi) |
| Sotuvchi kabineti: profil, mahsulotlar, holatlar, tahrir, o‘chirish, ko‘rishlar/sevimlilar statistikasi, grafik | ✅ |
| Xaridor kabineti: profil, sevimlilar, ko‘rilganlar, bildirishnomalar, buyurtmalar, chat, shikoyat | ✅ |
| AI: xarid yordamchisi, tavsif yozish, aqlli qidiruv, tavsiyalar, tarjima (uz/ru/en) | ✅ real API bilan; kalit yo‘q bo‘lsa halol 503 |
| AI ovozli qidiruv | ✅ brauzer Web Speech API (uz-UZ) |
| AI rasm orqali qidiruv | ⚠️ `AI_VISION_MODEL` sozlansa ishlaydi, aks holda aniq xabar |
| Qidiruv + filtr: nom, kategoriya, narx, hudud, sotuvchi, holat, og‘irlik, reyting, brend; 6 xil saralash | ✅ |
| Real-time chat: WebSocket, tarix, o‘qilgan/o‘qilmagan, rasm, spam himoyasi | ✅ |
| Ishonchli sotuvchi belgisi (admin beradi), reyting faqat tasdiqlangan savdo/aloqadan keyin | ✅ |
| Narxlarni solishtirish (o‘xshash mahsulotlar jadvali) | ✅ |
| Sevimlilar + narx o‘zgarsa bildirishnoma | ✅ |
| Izohlar va moderatsiya | ✅ |
| Yetkazib berish: 6 holat, admin/sotuvchi yangilaydi | ✅ |
| QR kod (SVG ko‘rish + PNG yuklab olish) | ✅ |
| Firibgarlikdan himoya: xavf bahosi, takroriy e’lon, shikoyat, blok, validatsiya | ✅ (yakuniy qaror adminda) |
| Admin panel: 17 bo‘lim (moderatsiya navbati, ommaviy amallar, chatlar, bildirishnoma, audit, integratsiyalar) | ✅ |
| Bildirishnomalar markazi | ✅ |
| Dark/Light rejim, tanlov saqlanadi, glassmorphism, animatsiyalar, responsive | ✅ |
| «MARKETUZ haqida» taqdimot sahifasi | ✅ |

**Haqiqiy emas / hali ulanmagan:** onlayn to‘lov, SMS, tashqi kuryer API, email yuborish, mobil ilova. Bu joylarda soxta oqim yo‘q — interfeys buni ochiq aytadi.

---

## 2. Texnologiyalar

| Qatlam | Texnologiya |
| --- | --- |
| Frontend | React 19, TypeScript, Vite 8, **Tailwind CSS v4**, Framer Motion, Lucide, custom glass dizayn tizimi |
| Backend | **Bun** (`Bun.serve`), REST + WebSocket, Argon2id parol hash (`Bun.password`) |
| Baza | SQLite (`bun:sqlite`), WAL, 25+ jadval, idempotent migratsiya |
| AI | Istalgan OpenAI-mos `/chat/completions` (OpenAI, Freebuff, OpenRouter, Groq…) |
| Telegram | Bot API, inline keyboard, webhook, retry navbati |
| Deploy | Docker, Render (`render.yaml`), istalgan Bun/Node host |

### Muhim arxitektura izohi (stack farqi)

Topshiriqda Python **FastAPI + PostgreSQL** so‘ralgan edi. Bu kompyuterda Python ham, PostgreSQL ham o‘rnatilmagan — ya’ni yozilgan FastAPI kodini bir marta ham ishga tushirib, tekshirib bo‘lmasdi. “Haqiqiy ishlaydigan platforma” talabi ustuvor bo‘lgani uchun backend **Bun + TypeScript + SQLite** da yozildi: u shu muhitda to‘liq ishlaydi va tekshirildi, Docker bilan Render’ga ham shu holda chiqadi. REST API tuzilishi (`/api/...`) freymvorkdan mustaqil — FastAPI porti kerak bo‘lsa, marshrutlar va sxema (`server/migrations/001_init.sql`) to‘g‘ridan-to‘g‘ri ko‘chiriladi. Bu hal qilinmagan savol bo‘lib qolsa, ayting — FastAPI variantini ham yozib beraman.

---

## 3. Tez boshlash

Talab: [Bun](https://bun.sh) 1.3+ (boshqa hech narsa kerak emas).

```bash
cd marketuz
bun install
cp .env.example .env       # ixtiyoriy: AI/Telegram kalitlari
bun run dev:api            # backend  → http://127.0.0.1:8788
bun run dev                # frontend → http://127.0.0.1:5273
```

Yoki bitta jarayonda (build qilingan holda):

```bash
bun run build && bun run start   # http://127.0.0.1:8788
```

Birinchi ishga tushishda baza, 15 kategoriya, sozlamalar va siz belgilagan admin hisobi yaratiladi. Production sozlamasida (`SEED_DEMO=0`) demo mahsulotlar, soxta sotuvchilar, xaridorlar, buyurtmalar va sharhlar yaratilmaydi. Demo katalog faqat `SEED_DEMO=1` ni ataylab yoqsangiz lokal sinov uchun qo‘shiladi.

### Admin hisobi

Birinchi ishga tushishda admin login `ADMIN_EMAIL` va `ADMIN_PASSWORD` environment qiymatlaridan olinadi. Production muhitida ushbu qiymatlar majburiy; parol kamida 12 belgidan iborat bo‘lishi kerak. Kod ichida umumiy demo admin paroli ishlatilmaydi.

---

## 4. Muhit o‘zgaruvchilari

To‘liq ro‘yxat `.env.example` da. Asosiylari:

| O‘zgaruvchi | Vazifasi |
| --- | --- |
| `PORT` / `MARKETUZ_PORT` | Server porti (dev default 8788) |
| `DATABASE_PATH` | SQLite fayli (`./data/marketuz.db`) |
| `PUBLIC_ORIGIN` | Saytning ommaviy manzili — QR kod va Telegram rasm havolalari uchun |
| `SESSION_SECRET` | Sessiya siyosati uchun maxfiy qiymat |
| `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL` | AI provayder |
| `AI_VISION_MODEL` | Rasm orqali qidiruv (vision) modeli |
| `TELEGRAM_BOT_TOKEN`, `ADMIN_CHAT_ID`, `TELEGRAM_WEBHOOK_SECRET` | Telegram admin bot |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Birinchi admin hisobi |
| `SEED_DEMO` | `0` — demo ma’lumotlarni yaratmaslik (production default) |

`NODE_ENV=production` bo‘lsa cookie’ga `Secure` qo‘shiladi — HTTPS orqali xizmat qiling.

---

## 5. Telegram admin bot

Bot to‘liq **admin paneldan** ulanadi — `.env` ni tahrirlash yoki serverni qayta ishga tushirish shart emas. Token va chat ID bazada saqlanadi, panelda faqat niqoblangan ko‘rinishi chiqadi.

1. Admin panel → **Integratsiyalar** → **Telegram admin bot**.
2. [@BotFather](https://t.me/BotFather) → `/newbot` → tokenni «1. Bot tokeni» maydoniga qo‘ying va **Saqlash** (server `getMe` bilan darhol tekshiradi).
3. «2. Admin chatni bog‘lash» → **Ulanish kodini olish** → Telegramda botni ochib `/start KOD` yuboring. Chat ID avtomatik saqlanadi (yoki Chat ID ni qo‘lda kiritish mumkin).
4. «3. Yangilanishlarni qabul qilish»:
   - **Ommaviy HTTPS domen** bo‘lsa — **Webhookni ulash** (secret avtomatik yaratiladi va `X-Telegram-Bot-Api-Secret-Token` bilan tekshiriladi).
   - **Lokal / HTTPS yo‘q** bo‘lsa — **Long pollingni yoqish**; server 4 sekundda bir marta `getUpdates` orqali tugmalarni qabul qiladi.
5. **Test xabar** bilan tekshiring. Holat, navbat va oxirgi xatolar shu sahifada ko‘rinadi.

`.env` orqali ulash ham ishlaydi (`TELEGRAM_BOT_TOKEN`, `ADMIN_CHAT_ID`, `TELEGRAM_WEBHOOK_SECRET`) — env qiymatlari panel qiymatlaridan ustun turadi.

Xabar ichida `✅ Tasdiqlash`, `❌ Rad etish` (sabab so‘raladi), `✏️ Tahrirlash`, `📞 Sotuvchi bilan bog‘lanish` tugmalari bor. Faqat `ADMIN_CHAT_ID` dagi chat boshqara oladi; webhook `X-Telegram-Bot-Api-Secret-Token` bilan tekshiriladi. Yuborish xato bo‘lsa ariza bazada qoladi va `telegram_outbox` navbati eksponensial kechikish bilan qayta urinadi (panelda «Navbatni qayta yuborish»).

---

## 6. AI sozlash

```env
AI_API_KEY=...
AI_BASE_URL=https://api.openai.com/v1     # yoki https://freebuff.com/api/v1/paid
AI_MODEL=gpt-4o-mini
AI_VISION_MODEL=gpt-4o-mini               # ixtiyoriy: rasm orqali qidiruv
```

Kalit faqat serverda o‘qiladi, brauzerga chiqmaydi. Kalit bo‘lmasa AI endpointlari `503 {code:"ai_not_configured"}` va aniq o‘zbekcha xabar qaytaradi — **soxta javob yo‘q**. Admin panel → Integratsiyalar → «AI ulanishini tekshirish» haqiqiy so‘rov yuboradi.

---

## 7. Deploy

### Docker (tavsiya etiladi)

```bash
docker build -t marketuz .
docker run -p 8788:8788 -v marketuz-data:/data \
  -e PUBLIC_ORIGIN=https://marketuz.example.com \
  -e DATABASE_PATH=/data/marketuz.db \
  -e AI_API_KEY=... -e TELEGRAM_BOT_TOKEN=... -e ADMIN_CHAT_ID=... \
  marketuz
```

### Render

Render uchun ikkita Blueprint mavjud:
- `render.yaml` — bepul demo. Free xizmatda doimiy disk yo‘q; SQLite baza va yuklangan rasmlar restart, spin-down yoki redeploy paytida yo‘qolishi mumkin.
- `render.paid.yaml` — `0.5c-512mb` xizmat va `/app/data` dagi 1 GB persistent disk. Doimiy ma’lumot saqlash uchun shu variantni tanlang; deploydan oldin Dashboard'dagi narxni tekshiring.

Deploy qo‘llanmasi: `DEPLOY_UZ.md`. Docker build `bun.lock` asosida frontendni yig‘adi va Bun backendni ishga tushiradi. SQLite (`/app/data/marketuz.db`) hamda rasmlar (`/app/data/uploads`) bitta papkada saqlanadi.

### Freebuff Sites

```bash
bun run build
# deploy.json: entrypoint server/index.ts (Bun) — Sites Workers runtime’da ishlamaydi;
# shu sabab Sites uchun Cloudflare Worker porti alohida talab qilinadi.
```

Hozirgi backend Bun runtime talab qiladi (SQLite, WebSocket), shuning uchun **Workers/Sites emas, Docker/Render** nishoni tanlangan.

---

## 8. Xavfsizlik

- Argon2id parol hash, HttpOnly + SameSite=Lax sessiya cookie, 30 kunlik muddat, parol o‘zgarsa barcha sessiyalar bekor qilinadi.
- Rolga asoslangan ruxsat: `requireUser` / `requireSeller` / `requireAdmin`; admin endpointlari handler’gacha tekshiriladi.
- Barcha mutatsiyalar uchun same-origin tekshiruvi (403), API javoblari `no-store`.
- SQL so‘rovlari faqat bog‘langan parametrlar bilan (`db.query(...).all(...)`), injection testi smoke testda.
- Kiritish validatsiyasi: uzunlik, format, telefon, narx, og‘irlik, rasm MIME + magic-byte tekshiruvi (5 MB, JPG/PNG/WEBP).
- Rate limiting: login, register, AI, chat, upload, buyurtma, shikoyat.
- XSS: foydalanuvchi matni hech qachon `innerHTML` orqali chiqarilmaydi, faqat React matn sifatida.
- Fayl yo‘llari `safeFile()` bilan tekshiriladi (traversal/dotfile rad etiladi).
- Audit log: admin amallari (tasdiqlash, rad etish, tahrir, blok, sozlama) IP bilan yoziladi.
- Telegram tokeni va AI kalitlari faqat serverda; brauzer bundle’ida yo‘q.

**Baza backup:** SQLite fayli (`data/marketuz.db`) + `data/uploads`. Zaxira: `sqlite3 data/marketuz.db ".backup 'backup.db'"` yoki oddiy fayl nusxasi (WAL checkpoint bilan). Admin panelda hozircha backup tugmasi yo‘q — buni qo‘shish mumkin.

---

## 9. Testlar

```bash
bun run typecheck   # client + server TypeScript
bun run smoke       # to‘liq jarayon, ishlab turgan serverga qarshi
```

`scripts/smoke.ts` quyidagilarni haqiqiy HTTP orqali tekshiradi: ro‘yxatdan o‘tish, sessiya, rol himoyasi, fayl validatsiyasi, ariza yaratish, ommaviy ko‘rinmaslik, admin tasdiqlashi, katalogda paydo bo‘lishi, QR PNG/SVG, AI holati va halolligi, chat + o‘qilmagan + javob, sevimlilar, buyurtma → yetkazilgan → izoh → reyting, admin statistikasi, begona Origin 403, SQL injection, admin bo‘lmagan ruxsat.

Oxirgi natija: **40/40 o‘tdi** (pastdagi «Tekshirilgan» bo‘limiga qarang). Test oxirida o‘zi yaratgan mahsulotni o‘chiradi, shuning uchun demo katalog toza qoladi.

---

## 10. Loyiha tuzilishi

```
marketuz/
  server/
    index.ts          Bun.serve: router, static, WS upgrade, xavfsizlik sarlavhalari
    db.ts             sxema, migratsiya, seed, yordamchilar
    auth.ts           sessiya, rol, profil
    http.ts           JSON, cookie, validatsiya, rate limit, origin
    moderation.ts     tasdiqlash/rad etish, xavf bahosi, produkt yuklash
    telegram.ts       xabar formati, inline tugmalar, webhook, outbox retry
    ai.ts             OpenAI-mos klient + 7 AI funksiya
    search.ts         filtrlar, saralash, o‘xshashlar, narx solishtirish
    realtime.ts       WebSocket ulanishlari
    routes/           public, account, seller, chat, ai, admin
    migrations/001_init.sql
  src/
    lib/              api, format, router, store (auth/theme/toast/notifications/WS)
    components/       Layout, ProductCard, AIWidget, ui
    pages/            Home, Catalog, Product, Sell, Auth, Account, Favorites,
                      Orders, SellerDashboard, Chats, Sellers, About, Admin
    styles.css        dizayn tokenlari (dark/light), glass, animatsiyalar
  Dockerfile · render.yaml · .env.example · scripts/smoke.ts
```

---

## 11. Tekshirilgan / tekshirilmagan

**Bu muhitda haqiqatan tekshirildi:**
- `bun run typecheck` (client + server) — xatosiz.
- `bun run build` — 564 kB JS / 47 kB CSS, muvaffaqiyatli.
- `bun run smoke` — 40 tekshiruv o‘tdi (ro‘yxatdan o‘tish → mahsulot → ariza → admin tasdiqlash → katalog → chat → sevimli → buyurtma → yetkazilgan → izoh → admin statistika), shu jumladan 403/401, begona Origin, SQL injection va fayl validatsiyasi.
- Bosh sahifa, katalog, mahsulot sahifasi, admin API real bazadan ma’lumot qaytaradi.

**Tekshirilmagan (kalit/akkaunt kerak):**
- Haqiqiy AI provayder javobi (kalit yo‘q) — endpoint halol `503` qaytarishi tekshirildi, model sifati emas.
- Haqiqiy Telegram bot yetkazishi va inline tugmalar (token/chat id yo‘q) — ulash oqimi, xabar formati, outbox retry va long polling kodda tayyor, lekin real botga qarshi sinalmagan. Panelda token kiritilgach «Test xabar» bilan bir zumda tekshiriladi.
- Rasm orqali qidiruv (vision modeli sozlanmagan).
- Render/Docker deploy bu muhitda bajarilmagan; Dockerfile va blueprint tayyor.
- Brauzerda har bir tugma bosib chiqilmagan: asosiy oqim API darajasida tekshirildi, vizual tekshiruv foydalanuvchi tomonidan ko‘rilishi kerak.
