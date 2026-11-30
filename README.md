# ระบบหลังบ้าน ร้านเค้ก (PUNPANG)

ระบบร้านเค้กครบวงจร: ออร์เดอร์ (ทั้งสั่งทำและเค้กสำเร็จ), ออร์เดอร์ล่วงหน้า (preorder), POS, ครัว/การผลิต, สต็อกวัตถุดิบ, สมาชิก/แต้ม/คูปอง, แชทกับลูกค้า, บัญชี/ภาษี, SMS และ Facebook/LINE

- **ฐานข้อมูลและ backend:** Supabase (Postgres + RLS + Edge Functions) เป็นระบบจริงบน production
- **หน้าเว็บ:** Vue 3 + Vite + Tailwind CSS v4 deploy บน Cloudflare Pages (`cake-order-admin.pages.dev`)
- **ไฟล์รูป/สลิป/ไฟล์แชท:** Cloudflare Worker `punpang-files` + R2
- **แอปร้าน (Android):** Capacitor, `appId` `com.punpang.cakeadmin`, ล็อกแนวนอน (ใช้บนเครื่อง POS)
- **หน้าลูกค้า:** build แยกด้วย mode `customer`

## รัน (ในเครื่อง)

```bash
npm install
cp .env.example .env.local   # ไม่ commit
npm run dev
```

- `VITE_USE_SUPABASE=0` (ค่าใน `.env.example`) = ใช้ข้อมูลตัวอย่างใน `src/data/store.js` ไม่ต่อฐานข้อมูล
- `VITE_USE_SUPABASE=1` + `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` (publishable key เท่านั้น ห้ามใส่ service_role) = ต่อ Supabase จริง
- `VITE_FILES_URL` ว่าง = เก็บไฟล์ใน Supabase Storage; ใส่ URL ของ Worker = ใช้ R2
- `VITE_TURNSTILE_SITE_KEY` ว่าง = ไม่แสดงตัวยืนยันหน้าเข้าสู่ระบบพนักงาน

## คำสั่ง build

```bash
npm run build                # เว็บหลัก -> dist/
npm run build:customer       # หน้าลูกค้า -> dist-customer/
npm run build:android        # สำหรับ Capacitor
npm run android:sync         # build:android + npx cap sync android
```

## ทดสอบ

```bash
npm test            # เทสต์ฝั่ง Node (src/**/*.test.mjs และอื่น ๆ)
npm run test:e2e    # Playwright (e2e/) ต้องมี Chromium ของ Playwright
npm run test:bundle # งบขนาด bundle (scripts/bundle-budget.mjs)
npm run test:deno   # _shared, Worker และเทสต์ Edge Function (ต้องมี Deno 2)
npm run test:db     # migration ทั้งหมดบน Postgres จริง + นโยบายความปลอดภัย
                    # (ต้องมี psql และ PGHOST/PGUSER/PGPASSWORD ที่สร้างฐาน/role ได้)
npm run test:all    # ทั้งหมดข้างต้น + build
```

CI (`.github/workflows/ci.yml`) รันอัตโนมัติเมื่อ **push เข้า `main`** และเมื่อเปิด Pull Request แบ่งเป็นงาน node, e2e (4 shard), deno และ database

## Deploy และ Release

งานเกือบทั้งหมดเป็น `workflow_dispatch` (รันเอง ไม่ deploy อัตโนมัติ):

- **Release (DB + Edge Functions):** `release.yml` รัน migration ที่ระบุและ deploy Edge Function ที่ระบุ ต้องพิมพ์ `RUN` ยืนยัน
- **Edge Function รายตัว:** `deploy-<ชื่อฟังก์ชัน>.yml` (เช่น `deploy-order-create.yml`, `deploy-customer-auth.yml`)
- **Migration รายชุด:** `deploy-db-*.yml` รัน migration ชุดที่ระบุ (เลือก branch `main` เท่านั้น, ต้องพิมพ์ `RUN` ยืนยัน, ใช้ secret `SUPABASE_DB_URL` ใน environment production)
- **Worker:** `deploy-worker.yml` (punpang-files)
- **แอป Android:** `build-android.yml`, `build-customer-android.yml`, `create-android-keystore.yml`
- **Backup:** `backup-db.yml` รันทุกวันเวลา 19:00 UTC (เข้ารหัส), `restore-test.yml` ทดสอบกู้คืน

หน้าเว็บ (Cloudflare Pages) build จาก `main` ตาม pipeline ที่ตั้งไว้ใน Cloudflare

## โครงสร้าง

```
src/
  App.vue, main.js, router.js   จุดเริ่มต้นและเส้นทาง
  views/                        หน้า: Pos, OrderList, OrderDetail, OrderCreate,
                                Production, Materials, Payments, Chat, PosBills,
                                manage/ (ตั้งค่าและจัดการ), accounting/ (บัญชี),
                                account/ (บัญชีลูกค้า), store/ (หน้าร้านออนไลน์)
  components/                   คอมโพเนนต์ที่ใช้ซ้ำ (POS, ออร์เดอร์, ชำระเงิน, แชท ฯลฯ)
  lib/                          ตรรกะ: ราคา, บันเดิล, คูปอง, สิทธิ์, sync และเทสต์ (*.test.mjs)
  data/                         ข้อมูลตัวอย่าง (store.js) และ store ของแต่ละฟีเจอร์
supabase/
  migrations/                   migration (ชื่อไฟล์ขึ้นต้นด้วย timestamp)
  functions/                    Edge Functions (เช่น order-create, customer-auth, preorder,
                                sms-send, fb-webhook, line-webhook, scheduled)
  tests/                        เทสต์ SQL (run.sh) และเทสต์ Edge Function
  deploy/                       สคริปต์ run-once สำหรับ release ที่ผ่านมา
worker/                         Cloudflare Worker punpang-files (R2)
android/                        โปรเจกต์ Capacitor Android
e2e/                            เทสต์ Playwright
scripts/                        สคริปต์ทดสอบ, bundle budget, build แอป Android/ลูกค้า
docs/                           เอกสารฟีเจอร์ (ดูด้านล่าง)
```

## เอกสาร

- `docs/worklog/WORKLOG.md`: บันทึกงานล่าสุดและสิ่งที่รอดำเนินการ (ส่วนเก่าอยู่ใน `WORKLOG-archive-*.md`)
- `docs/security.md`, `docs/pdpa.md`, `docs/permissions.md`: ความปลอดภัย, ข้อมูลส่วนบุคคล, สิทธิ์
- `docs/integrations.md`, `docs/sms-gateway-api.md`, `docs/customer-auth.md`: การเชื่อมต่อภายนอก
- `docs/accounting.md`, `docs/cake-code.md`, `docs/pos-*.md`, `docs/loyalty-*.md`, `docs/preorder*`: ฟีเจอร์รายด้าน
- `docs/superpowers/specs` และ `plans`: สเปกและแผนงานล่าสุด
- `docs/device-test-checklist.md`, `docs/deploy-checklist-2026-11-15.md`: เช็กลิสต์ทดสอบและ deploy

## ตัวแปรสภาพแวดล้อม

ดูรายการเต็มที่ `.env.example` ห้ามใส่ key ที่เป็นความลับ (service_role, secret ของ LINE/Facebook/SMS) ในโค้ดหรือไฟล์ที่ commit ค่าความลับตั้งใน Supabase secrets และ GitHub/Cloudflare secrets
