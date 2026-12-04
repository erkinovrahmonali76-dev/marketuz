MARKETUZ — GitHub / Render upload package

MUHIM: ZIP ichidagi fayllar repository root darajasida joylashgan. ZIPni GitHub'ga ZIP fayl sifatida yuklamang. Avval Extract All qiling, so‘ng ZIP ichidagi app, components, lib, public papkalari va package.json kabi fayllarni repository bosh sahifasiga joylang.

To‘g‘ri tuzilma:
app/
components/
lib/
public/
package.json
pnpm-lock.yaml
next.config.mjs
tsconfig.json

Render sozlamalari (repository root to‘g‘ri joylanganidan keyin):
Root Directory: bo‘sh
Build Command: pnpm install --frozen-lockfile && pnpm build
Start Command: pnpm start

Supabase sozlamalari alohida talab qilinadi. Render Environment Variables ichiga o‘zingizning Supabase loyiha qiymatlaringizni kiriting:
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_URL
SUPABASE_SERVICE_ROLE_KEY

XAVFSIZLIK: SUPABASE_SERVICE_ROLE_KEY maxfiy kalit. Uni GitHub'ga, frontend kodiga yoki ommaviy joyga joylamang. .env fayli ushbu ZIPga ataylab kiritilmagan.

Eslatma: ZIPda SQL schema/migration fayli yo‘q. Supabase bazasidagi kerakli jadvallar alohida sozlanishi kerak. Bu paket manba fayllarini tartibli yetkazadi, lekin deploy 100% muvaffaqiyatli bo‘lishini yoki Supabase bazasi tayyorligini kafolatlamaydi.
