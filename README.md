# AUTO PARKING — Frontend

ระบบจัดการที่จอดรถ ชื่อแบรนด์ **AUTO PARKING** (ไฟล์ Figma ยังชื่อ ParkPlan แต่ทุกหน้าจอเปลี่ยนเป็น AUTO PARKING แล้ว)
ใช้กล้องอ่านป้ายทะเบียนแทนบัตรจอด มี 3 ฝั่ง:

| ฝั่ง | ผู้ใช้ | อุปกรณ์ |
|---|---|---|
| **Admin Web** | เจ้าหน้าที่ / ผู้ดูแลระบบ | Desktop (ออกแบบที่ 1440px) |
| **Customer Web** | ลูกค้าที่มาจอด (สแกน QR → กรอกทะเบียน + เลือกจังหวัด → ตรวจสอบ → จ่ายด้วย QR PromptPay หรือ Mobile Banking) | มือถือ (ออกแบบที่ 390px) |
| **Kiosk** | จอที่ทางเข้า / ทางออก | จอหลัก 21.5 นิ้วแนวนอน (16:9 · เป้าหมาย 1920×1080) |

> **ขอบเขต:** frontend + mock data ยังไม่มี backend, กล้อง/เซนเซอร์, payment gateway หรือไม้กั้นจริง ข้อมูลอยู่ใน JSON seed, browser storage และ server memory สำหรับ user/auth demo
>
> ตรวจและอัปเดตจากโค้ดใน branch ปัจจุบัน **16 พ.ย. 2026** เอกสารแผนและหมายเหตุเทียบ Figma วันที่เก่าเป็นข้อมูลอ้างอิง ไม่ใช่หลักฐานว่าฟังก์ชันหรือ UAT ล่าสุดผ่านแล้ว

**สถานะปัจจุบัน**

- Parking Layout มี View / Edit / Developer Mode ทั้ง Edit และ Dev ใช้ฉบับร่างและ **กดบันทึกเอง** มี Undo/Redo และเตือนก่อนออกโดยไม่บันทึก รวม Restore Default ที่ต้องกด Save ด้วย
- มีหมุนซ้าย/ขวา 45° และ 90°, คีย์ลัด Ctrl/Cmd, ลากครอบหลายรายการ, ย้าย/ลบเป็นชุด, เพิ่ม/ลบชั้น และ collision แบบ SAT รองรับช่องเอียง ระบบไม่มีถนน รวม Default B1
- Settings เป็นเจ้าของขนาด ประเภทช่อง ประเภทอาคาร และจำนวนสูงสุด Layout กรองประเภทตามอาคารและจำกัดจำนวนรวมทุกชั้น ดูวิธีใช้และคีย์ลัดในข้อ 6.8
- หลัง refresh/server restart เก็บผัง ประเภทช่อง ประเภทอาคาร และ capacity ต่อ ส่วนข้อมูลสาขา/ค่าจอดและ demo transactions ยัง reset ตามนโยบาย ดูข้อ 8
- Customer ค้นด้วยทะเบียน + จังหวัดที่เลือกจาก 77 จังหวัด โค้ดใช้ route คงที่ `/pay/checkout?vehicle=<session-id>&step=detail` ไม่มี route `[sessionId]` แล้ว การค้นหาปัจจุบันเลือกเฉพาะรถที่ยังจอด (รถที่จ่ายแล้วแต่ยังไม่ออกเปิดสถานะชำระแล้ว) จึงค้นจาก seed ได้เฉพาะรถที่ยังจอด 3 คันใน `sessions.json` (รถ Customer สำหรับสาธิต วันที่ 16 พ.ย. 2026) และรถที่บันทึกที่ `/kiosk/demo` (Customer seed 22 คันออกแล้วทั้งหมด) · Kiosk ทางเข้า `/kiosk/entry` เป็นหน้าตัวอย่างและไม่สร้าง session
- Kiosk ทางเข้าเป็นหน้าตัวอย่างอย่างเดียว (3 สถานะเลือกด้วย pagination: รอรถ · อ่านทะเบียนสำเร็จ · อ่านไม่สำเร็จ) ไม่สร้าง session · Kiosk ทางออกยังมี waiting → edit → saved ผ่าน `?step=edit|saved` และบันทึกการชำระ/ปิด session แบบ mock · ไม่มีการเชื่อมอุปกรณ์จริง
- Dashboard, Heat Map, Financial Overview และ Settings อ่านผังผ่าน `useParkingLayout()` (ผังที่บันทึกพร้อมช่องที่มีรถจอดอยู่แสดงเป็น "ไม่ว่าง" ตาม sessions แบบ realtime ข้ามแท็บ); หน้า Customer อ่านผังใน checkout และ Kiosk อ่านในหน้ารอรถเข้า
- ข้อมูลความร้อนมีเฉพาะ B1; seed ปัจจุบันมี 63 ช่อง: รถยนต์ 51, EV 6, ผู้พิการ 2, VIP 4 และไม่มีถนน Settings seed มีอาคาร A หนึ่งอาคาร เพิ่มอาคารอื่นได้
- ข้อจำกัด/รายการที่ต้องทำต่อระบุในแต่ละหน้า อย่าตีความว่าเปิดหน้าได้แปลว่าตรง Figma หรือทำครบทุก state แล้ว รายละเอียดการตรวจผังอยู่ใน [PARKING-RELIABILITY.md](./PARKING-RELIABILITY.md)
- [PLAN-REALTIME-DEMO.md](./PLAN-REALTIME-DEMO.md) เป็นแผนงานของทีม บางส่วนยังเป็นแผน เช่น polling boot ID, ข้ามอุปกรณ์ และการผูกสถานะช่องกับ Kiosk ให้ตรวจ implementation ก่อนนำไปอ้าง

---

## สารบัญ

1. [เริ่มต้นใช้งาน](#1-เริ่มต้นใช้งาน)
2. [Tech stack](#2-tech-stack)
3. [โครงสร้างโปรเจกต์](#3-โครงสร้างโปรเจกต์)
4. [Routes ↔ Figma ↔ ผู้รับผิดชอบ](#4-routes--figma--ผู้รับผิดชอบ)
5. [ก่อนลงมือทำฟังก์ชัน: อ่าน Figma ก่อน](#5-ก่อนลงมือทำฟังก์ชัน-อ่าน-figma-ก่อน)
6. [Figma อ้างอิงรายหน้า](#6-figma-อ้างอิงรายหน้า)
7. [กติกาการเขียนโค้ด](#7-กติกาการเขียนโค้ด)
8. [Mock data](#8-mock-data)
9. [Git และ Pull Request](#9-git-และ-pull-request)
10. [เรื่องที่ตัดสินแล้ว / ยังรอตัดสินใจ](#10-เรื่องที่ตัดสินแล้ว--ยังรอตัดสินใจ)
11. [แผนงานและกำหนดส่ง](#11-แผนงานและกำหนดส่ง)

---

## 1. เริ่มต้นใช้งาน

ต้องใช้ **Node.js 22.22.2+, 24.15+ หรือ 26+** (แนะนำ 24 LTS) · Node 20, 23 และ 25 ใช้ไม่ได้ เพราะ Vitest (ผ่าน Vite 8) ต้องใช้เวอร์ชันนี้ (ตาม `engines` ใน `package.json`)

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # build สำหรับ production
npm run start      # รันเวอร์ชันที่ build แล้ว (ต้อง npm run build ก่อน) http://localhost:3000 · เดโมต้องรันแบบนี้ process เดียว: boot ID ต่อ process และ BootSync ใช้มันตรวจ restart
npm run lint       # ตรวจโค้ดด้วย ESLint
npm test           # รัน test ทั้งหมดครั้งเดียว (Vitest) · npm run test:watch = โหมด watch
```

> `npx tsc --noEmit` ครั้งแรกหลัง clone อาจฟ้อง `Cannot find name 'PageProps'` / `'LayoutProps'` เพราะชนิดนี้ Next.js เป็นผู้สร้าง · รัน `npx next typegen` (หรือ `npm run build`) หนึ่งครั้งก่อน แล้ว `tsc` จะผ่าน

> ไฟล์ test (`*.test.ts` / `*.test.tsx`) **ไม่ขึ้น repo** (อยู่ใน `.gitignore`) แต่ละคนเขียนและรันในเครื่องตัวเอง · clone ใหม่อาจไม่มี test; `passWithNoTests: true` ทำให้ exit สำเร็จได้ จึงต้องดูจำนวน test ที่รันจริงด้วย

> ตรวจ local ล่าสุด 16 พ.ย. 2026 (ชุด test ของเครื่อง PM หลังรวม branch `feat/parking-layout-developer-tools` เข้า `dev`): **1,105 tests / 90 ไฟล์ผ่าน**, `npx tsc --noEmit` ผ่าน, lint 0 error และ production build ผ่าน · จำนวน test ต่างกันได้ตามเครื่องเพราะไฟล์ test ไม่ขึ้น repo (ชุดของ Nongryuu ที่ตรวจผังได้ 168 tests / 14 ไฟล์) · ไม่ได้ใช้แทน UAT ของ Customer/Kiosk หรือการเทียบภาพ Figma ทุกหน้า

หน้าเริ่มต้นที่ควรลองเปิด:

| URL | หน้า |
|---|---|
| `/login` | เข้าสู่ระบบ · บัญชี demo: `superadmin` / `pass` (Superadmin แก้ไขได้ทุกหน้า) · `admin` / `pass` (Admin แก้ไขได้ทุกหน้า ยกเว้น Users) · seed อยู่ใน `src/db/user/` |
| `/dashboard` | หน้าแรกหลัง login |
| `/pay` | เว็บลูกค้า (เปิดด้วยมือถือหรือ DevTools โหมดมือถือ) |
| `/kiosk/entry` · `/kiosk/exit` | จอ Kiosk ทางเข้า / ทางออก · ทางเข้าเป็นหน้าตัวอย่าง (pagination) · ทางออกมี 3 ขั้นผ่าน `?step=edit|saved` · เป้าหมายหลัก 21.5 นิ้วแนวนอน 16:9 |

---

## 2. Tech stack

| ส่วน | ใช้ |
|---|---|
| Framework | Next.js (App Router) + TypeScript |
| Styling | Tailwind CSS + token ตาม [DESIGN-STYLE.md](./DESIGN-STYLE.md) |
| UI components | TailGrids (ติดตั้งผ่าน `tailgrids.config.json` แล้วเก็บไว้ใน `src/components/tailgrids/core/`) ปรับสีและขนาดให้ตรง Figma ก่อนใช้ |
| ไอคอน | lucide-react (import ตรง ไม่ต้องห่อเป็น component) |
| ผังที่จอด | ผังที่แก้ในหน้า Parking Layout เป็นข้อมูลตัวเดียว (store `floors`) ที่ทุกหน้าอ่าน · Heat Map คำนวณจากรถทุกคันต่อช่องของชั้น/อาคารที่เลือก (ทุกอาคารและชั้น ไม่ผูกกับชั้น B1) |
| Primitive ของ component | react-aria-components (Dialog, Popover, Select ฯลฯ ที่ห่อไว้ใน `tailgrids/core/`) |
| กราฟ | Recharts |
| ธีม | next-themes (**สว่าง / มืด** ใช้กับ Admin เท่านั้น บันทึกผูกกับบัญชี) |
| รวม className | clsx + tailwind-merge ผ่าน `cn()` ใน `src/utils/cn.ts` |
| Export Excel | SheetJS (`xlsx`) |
| ฟอนต์ | Inter + Noto Sans Thai (`next/font/google`) |
| Backend (ภายหลัง) | MariaDB + Prisma |

---

## 3. โครงสร้างโปรเจกต์

```
auto_parking/
├─ public/                        # banks/ (โลโก้ธนาคาร 6 แห่ง) · parking-layout/ (stairs.svg)
├─ src/
│  ├─ app/                        # routing ของ Next.js
│  │  ├─ layout.tsx               # root: <html lang="th">, ฟอนต์ (ThemeProvider อยู่ใน (admin) ไม่ใช่ที่นี่)
│  │  ├─ page.tsx                 # redirect → /dashboard
│  │  ├─ not-found.tsx            # 404 ไม่พบหน้า (URL ไม่มีอยู่ หรือ page เรียก notFound())
│  │  ├─ _components/             # not-found-view (เนื้อหาหน้า 404 ของ not-found.tsx) · boot-sync (เช็ก boot ID ของ server แล้ว reset localStorage เมื่อ server เพิ่ง restart)
│  │  ├─ globals.css              # token สี / ตัวอักษร / ระยะ ตาม DESIGN-STYLE.md
│  │  ├─ favicon.ico
│  │  │
│  │  ├─ (admin)/                 # หลังบ้าน ต้อง login (วงเล็บ = ไม่อยู่ใน URL)
│  │  │  ├─ layout.tsx            # ธีม Admin (AdminThemeProvider) + Sidebar · เช็ก session / สิทธิ์ทำใน page.tsx ของแต่ละหน้าผ่าน requirePage
│  │  │  ├─ _components/          # admin-theme-provider · session-sidebar · sidebar-skeleton · theme-sync
│  │  │  ├─ 403/                  # ไม่มีสิทธิ์เข้าถึง
│  │  │  ├─ account/              # บัญชีของฉัน
│  │  │  ├─ activity-log/         # รถเข้า–ออก (เดิมชื่อ Traffic Activity)
│  │  │  ├─ audit-logs/           # ประวัติการใช้งานระบบ
│  │  │  ├─ dashboard/
│  │  │  ├─ financial-overview/
│  │  │  ├─ heat-map/
│  │  │  ├─ parking-layout/
│  │  │  ├─ settings/             # แท็บ: branch · slot-types (รวมการจัดการประเภทลานจอด / อาคาร) · fees (สิทธิ์แยกรายแท็บ 3 แท็บ) · settings-tabs.ts = รายการแท็บ + tabsFor()
│  │  │  └─ users/                # User & Permissions
│  │  │
│  │  ├─ (auth)/                  # login · forgot-password · set-password
│  │  │  ├─ layout.tsx            # โครงหน้า auth (BrandPanel ซ้าย + ฟอร์มขวา)
│  │  │  └─ _components/          # brand-panel · branch-name
│  │  ├─ (customer)/
│  │  │  └─ pay/                  # layout.tsx (ธีมสว่าง) · page.tsx (ค้นทะเบียน) · _components/ แยกโฟลเดอร์ย่อย: search/ (pay-search-view) · detail/ (pay-session-detail-view · pay-detail-status-views) · payment/ (pay-method-view · pay-qr-view · pay-bank-wait-view · pay-success-view) · และ pay-checkout-view · pay-session-checkout-view · pay-checkout-utils ที่ระดับบน
│  │  │     └─ checkout/          # route คงที่ (ไม่มี [sessionId]); vehicle/step/method/state อยู่ใน query
│  │  └─ kiosk/                   # layout.tsx (ธีมสว่าง) · entry/ · exit/ · demo/ (หน้าเดโม `/kiosk/demo` ใช้ฝั่ง Admin ทดลองรถเข้า–ออกกับผัง) · assets/demo-car.png · _components/kiosk-gate-view.tsx (state + การบันทึกร่วมกัน) · kiosk-screen-shell.tsx · use-kiosk-compact-viewport.ts · entry/ (waiting · detected · failed · preview · preview-states · entry-screen-shell) · exit/ (waiting · edit · saved · preview · preview-states)
│  │
│  ├─ components/
│  │  ├─ tailgrids/core/          # component ที่ใช้หลายหน้า ดึงจาก TailGrids แล้วแปลงเป็น token ของเรา
│  │  ├─ admin-nav.ts             # รายการเมนูของ Admin (ใช้กับ Sidebar, หน้า 403 / 404, Account และ Users)
│  │  ├─ sidebarmenu.tsx          # เมนูด้านซ้ายของ Admin
│  │  └─ error-card.tsx           # การ์ดแจ้ง error (403 / 404)
│  │
│  ├─ config/
│  │  └─ site.ts                  # ชื่อแบรนด์ (siteConfig.brandName)
│  │
│  ├─ db/                         # ข้อมูลแทนฐานข้อมูลไปก่อน · 1 โดเมน = 1 โฟลเดอร์ (ฟังก์ชันกลาง + seed)
│  │  ├─ store.ts                 # ชั้นกลางของ localStorage (createStore / resetStore) · ใช้โดย 11 โดเมนในข้อ 8
│  │  ├─ settings/                # settings.ts · settings.json
│  │  ├─ prefs/                   # prefs.ts (ธีมของแต่ละบัญชี)
│  │  ├─ user/                    # users.ts (type + getUsers / getUserById / findUserByIdentifier)
│  │  │                           # user-store.ts (ข้อมูลใน memory ฝั่ง server · import user.json ที่เดียว)
│  │  │                           # user-actions.ts (createUser / updateUser / deleteUser / restoreUsers) · access.ts · validation.ts
│  │  │                           # users-store.ts (สำเนารายชื่อใน localStorage · client) · restore-saved-users.ts (ส่งสำเนากลับให้ server หลัง restart)
│  │  │                           # user.json · credentials.json (รหัสผ่าน demo, ฝั่ง server เท่านั้น)
│  │  ├─ auth/                    # auth.ts (getCurrentUser, requirePage, getPasswordSetter)
│  │  │                           # auth-actions.ts (login, logout, requestPasswordReset, setPassword, changePassword)
│  │  │                           # login-attempts.ts · audit-info.ts · password-rules.ts · password-store.ts
│  │  ├─ audit/                   # audit.ts (audit() + Audit Log ใน store) · audit-logs.json · audit-actions.ts (exportAuditInfo)
│  │  ├─ boot/                    # boot.ts (BOOT_ID ฝั่ง server เท่านั้น) · boot-actions.ts (getBootId)
│  │  ├─ floors/                  # floors.ts · floors.json (อาคาร / ชั้น / ช่องจอด · seed) · helper findFloor / slotOf / hasSlot
│  │  │                           # parking-layout-store.ts (ผังที่แก้จาก Parking Layout · useParkingLayout = ผัง + รถที่จอดอยู่ / useStoredParkingLayout = ผังที่บันทึกล้วน / getParkingLayout / saveParkingLayout) · occupancy.ts (`applyOccupancy` ช่อง free ที่มีรถจอดเป็น occupied) · demo-parking-store.ts (`pickDemoParkingSlot` สุ่มช่องว่างให้รถ Demo ไม่เขียนผัง)
│  │  │                           # layout-collision.ts (SAT) · layout-geometry.ts · layout-merge.ts (three-way merge ตอน Save) · layout-migrations.ts (ลบ `lane` ของผังรุ่นเก่า) · layout-settings.ts (ประเภทช่อง / capacity ต่ออาคาร)
│  │  ├─ slot-types/              # slot-types.ts · slot-types.json · slot-types-store.ts (useSlotTypes)
│  │  ├─ parking-lot-types/       # ประเภทอาคาร · useParkingLotTypes
│  │  ├─ slot-capacities/         # จำนวนสูงสุดต่อประเภท · API เดิม Settings.totalSlotsByType
│  │  ├─ sessions/                # sessions.ts · session-schema.ts · sessions.json (รถเข้า–ออก · seed) · sessions-store.ts (useSessions / createSession / updateSession)
│  │  ├─ payments/                # payments.ts · payments.json (seed) · payments-store.ts (usePayments · recordMockPayment)
│  │  ├─ banks/                   # banks.ts · banks.json
│  │  └─ reports/                 # reports.ts (ชนิดข้อมูลของรายงานและค่าคงที่ประเภทรถ · ไม่มี fixture แล้ว)
│  │
│  └─ utils/                      # ฟังก์ชันช่วย
│     ├─ cn.ts                    # รวม className (clsx + tailwind-merge ที่รู้จัก token ของเรา)
│     ├─ id.ts                    # newSessionId() รหัสสุ่มจาก Web Crypto
│     ├─ format.ts                # formatBaht() · formatInt() · formatShare() · formatMinutes() · signed()
│     ├─ thai-date.ts             # THAI_MONTHS · shortDate() · datesEndingOn()
│     ├─ user-agent.ts            # describeUserAgent() → "Chrome 130 · Windows"
│     ├─ generate-password.ts     # generatePassword() รหัสผ่านเริ่มต้นของผู้ใช้ใหม่
│     └─ reload-to.ts             # reloadTo() โหลดหน้าใหม่ทั้งหน้า ล้างสถานะฝั่ง client (ใช้หลังตั้ง / เปลี่ยนรหัสผ่าน)
│
├─ AGENTS.md                      # คำแนะนำสำหรับ AI coding agent
├─ CLAUDE.md                      # ค่าตั้งของ Claude Code (ชี้ไป AGENTS.md)
├─ DESIGN-STYLE.md                # กติกา UI ทั้งหมด (สี ตัวอักษร component layout)
├─ README.md
├─ eslint.config.mjs
├─ next.config.ts
├─ package.json
├─ tailgrids.config.json
├─ tsconfig.json
├─ vitest.config.mts              # ตั้งค่า Vitest (อยู่ใน repo)
└─ vitest.setup.ts                # setup ของ Vitest (อยู่ใน repo) · ไฟล์ *.test.ts(x) ไม่ขึ้น repo
```

**กติกาโฟลเดอร์ `app/`**

- ใน `app/` มีได้แค่ไฟล์ของ Next.js (`page.tsx`, `layout.tsx`, `loading.tsx`, `error.tsx`, `not-found.tsx`) และโฟลเดอร์ `_components/` (ขึ้นต้นด้วย `_` ไม่กลายเป็น route)
- `not-found.tsx` ที่ root รับทุก URL ที่ไม่มีอยู่ ถ้า route checkout ได้ ID ที่ไม่ถูกต้อง ให้เรียก `notFound()` จาก `next/navigation` ใน `page.tsx` แทนการเขียนหน้า "ไม่พบ" เอง
- `page.tsx` ทำแค่ 3 อย่าง: เช็กสิทธิ์ของหน้า → อ่าน `searchParams` → render component
- ตัวกรอง, ช่วงวัน, เลขหน้า และโหมดดู / แก้ไข เก็บใน URL (`?floor=B1&mode=edit`) refresh แล้วไม่หาย และส่งลิงก์ให้กันได้
- `layout.tsx` ใส่ได้แค่ของที่ทุกหน้าในโฟลเดอร์ใช้ร่วมกัน **ห้ามเช็กสิทธิ์ราย page ใน layout** เพราะ layout ไม่ทำงานซ้ำเมื่อเปลี่ยนหน้า
- component ที่ใช้หน้าเดียว เก็บไว้ข้างหน้านั้นใน `app/(admin)/<page>/_components/` (โฟลเดอร์ขึ้นต้นด้วย `_` ไม่กลายเป็น route) ถ้ามีหน้าที่สองต้องใช้ ค่อยย้ายไป `src/components/tailgrids/core/`

---

## 4. Routes ↔ Figma ↔ ผู้รับผิดชอบ

Figma: [AUTO PARKING / ParkPlan](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=2-2) · หน้า **📐 Screens** (หน้าจอ) และ **🎨 Design System** (component + สี)

| Route | หน้า | เฟรมหลักใน Figma | ผู้รับผิดชอบ |
|---|---|---|---|
| `/login` | เข้าสู่ระบบ | [09.7](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=58-12887) | อ๊อด (PM) |
| `/forgot-password` | ลืมรหัสผ่าน | [09.8](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=58-13040) | อ๊อด |
| `/set-password` | ตั้งรหัสผ่านใหม่ | [09.9](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=58-13189) | อ๊อด |
| — (ทุกหน้า Admin) | Sidebar + Profile menu | [09](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=56-10145) | อ๊อด |
| `/account` | บัญชีของฉัน | [09.2](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=57-12581) | อ๊อด |
| `/users` | User & Permissions | [07](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=37-6912) | อ๊อด |
| `/403` | ไม่มีสิทธิ์ | [07.9](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=39-8866) | อ๊อด |
| — (URL ที่ไม่มีอยู่) | ไม่พบหน้า 404 (`not-found.tsx`) | [07.10](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=396-49736) | อ๊อด |
| `/audit-logs` | Audit Logs | [08](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=50-9390) · [08.19 หน้า 2](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=364-49773) | อ๊อด |
| `/dashboard` | Dashboard | [12](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=156-28177) · [12.35 หน้า 2](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=353-47787) | ตาล |
| `/financial-overview` | Financial Overview | [13](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=145-24919) | ตาล |
| `/parking-layout` | Parking Layout | [01](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=16-3034) · [02](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=16-6185) | ริว |
| `/activity-log` | Activity Log | [14](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=103-16043) | ฟ่า |
| `/heat-map` | Parking Heat Map | [15](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=140-22253) · [15.9 Export](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=350-46134) | ฟ่า |
| `/settings?tab=<tab>` | System Settings (สิทธิ์รายแท็บ) | [10](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=59-13184) · [10.26 มุมมอง Admin](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=396-50004) | ต้น |
| `/pay` · `/pay/checkout` | Customer Web | [17](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=233-43072) · [17.14–17.15 เลือกจังหวัด](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=655-52345) · [17.9–17.13 วิธีชำระ](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=437-50236) | ต้น |
| `/kiosk/entry` | Kiosk ทางเข้า | [18](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=239-44453) · [Kiosk · Responsive](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=587-51177) | ต้น |
| `/kiosk/exit` | Kiosk ทางออก | [16](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=234-43291) · [Kiosk · Responsive](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=587-51177) | ต้น |

แก้ไฟล์ในโฟลเดอร์ของคนอื่น ต้องให้เจ้าของหน้านั้นรีวิว ส่วน `layout.tsx` ระดับกลุ่ม, `components/` และ `globals.css` เป็นของอ๊อด

---

## 5. ก่อนลงมือทำฟังก์ชัน: อ่าน Figma ก่อน

ทำตามลำดับนี้ทุกครั้งก่อนเริ่มเขียนฟังก์ชันใหม่

1. **เปิดเฟรมหลักของหน้า** จากตารางในข้อ 4
2. **ไล่ดูเฟรมย่อยทุกเลข** (เช่น 14.1 – 14.15) แต่ละเฟรมคือ **state ที่โค้ดต้องรองรับ** เช่น dropdown เปิด, ผลการกรอง, ไม่พบผลลัพธ์, hover, error
3. **ดู prototype** (ปุ่ม ▶ Present มุมขวาบนใน Figma แล้วเลือก flow ตามชื่อหน้า) เพื่อดูว่าการกดแต่ละจุดพาไปที่ไหน
4. **ดู section `Components · <ชื่อหน้า>`** ข้างเฟรม และหน้า 🎨 Design System
   - ใช้ component ที่มีอยู่แล้ว
   - ถ้าโค้ดยังไม่มี ให้สร้างใน `components/` ตามสเปก **ห้ามสร้างหน้าตาใหม่เอง**
5. **จดข้อมูลที่หน้าต้องใช้** แล้วเพิ่ม mock ใน `src/db/` (ใช้ตัวเลขชุดเดียวกับในเฟรม จะเทียบหน้าจอได้ง่าย)
6. **ใช้ข้อความตาม Figma ทุกตัวอักษร** (หัวข้อ, ปุ่ม, placeholder, error) ห้ามคิดคำใหม่เอง
7. **เขียนตาม [DESIGN-STYLE.md](./DESIGN-STYLE.md)** ใช้เฉพาะ token ไม่ใส่สี hex ไม่ใช้ค่า arbitrary
8. **ก่อนเปิด PR** แคปหน้าจอจริงคู่กับเฟรม Figma ที่เลขเดียวกัน แนบใน PR

> ถ้า Figma กับสิ่งที่ต้องทำไม่ตรงกัน หรือ Figma ไม่มี state ที่ต้องใช้ **ให้ถาม PM ก่อนทำ** อย่าเดาเอง

---

## 6. Figma อ้างอิงรายหน้า

> สถานะฟังก์ชันอ่านจากโค้ดปัจจุบัน ลิงก์เปิดเฟรม Figma; หมายเหตุเทียบภาพวันที่ 9 พ.ย. เป็นประวัติการตรวจและยังไม่ได้ยืนยันซ้ำรอบนี้ · ☑ = ทำแล้ว · ☐ = ยังไม่ได้ทำ · ข้อที่ทำไปบางส่วนยังเป็น ☐ และมีหมายเหตุสั้น ๆ ว่าทำอะไรแล้ว ขาดอะไร (สรุปจากเฟรม)

### 6.1 Login / ลืมรหัสผ่าน / ตั้งรหัสใหม่ — อ๊อด

เฟรม: [09.7 Login](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=58-12887) · [09.8 ลืมรหัสผ่าน](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=58-13040) · [09.9 ตั้งรหัสผ่านใหม่](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=58-13189) · [09.16 ก่อนส่ง](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=492-51025) · [09.17 เงื่อนไขยังไม่ผ่าน](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=492-51331) · [09.18 ไม่พบ email](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=492-51178)

- ☑ Login ด้วย Username **หรือ** Email + รหัสผ่าน
- ☑ ช่องรหัสผ่านทุกช่องมีปุ่มแสดง / ซ่อน (`PasswordInput` · modal เพิ่มผู้ใช้ใช้ปุ่มแยกข้างช่องตาม 07.6)
- ☑ ใส่รหัสผิดครบ 5 ครั้งติดกัน → ล็อกการเข้าสู่ระบบ 15 นาที (ตัวนับอยู่ในหน่วยความจำของ server ใน `src/db/auth/login-attempts.ts` restart แล้วรีเซ็ต)
- ☐ ลืมรหัสผ่าน: กรอก email → แสดง "ส่งลิงก์แล้ว" (ซ่อนบางส่วนของ email) + ปุ่มส่งอีกครั้ง · ลิงก์อายุ 24 ชม.
  - ทำแล้วบางส่วน: กรอก email → ตั้งรหัสใหม่ได้ (ลิงก์รีเซ็ตอายุ 24 ชม.) · ที่ยังขาดคือ state "ส่งลิงก์แล้ว" (09.8)
  - mock ไม่ส่งอีเมล: ถ้า email ตรงกับบัญชีจะไปหน้า `/set-password` ทันที · ใครรู้ email ของบัญชีก็ตั้งรหัสใหม่ให้บัญชีนั้นได้ **ใช้สำหรับ demo เท่านั้น**
  - ยังไม่ทำ state "ส่งลิงก์แล้ว" (09.8) · เก็บไว้ใน Figma สำหรับตอนมีระบบส่งอีเมลจริง
- ☑ ตั้งรหัสใหม่: ใช้ทั้งจากอีเมลเชิญและลืมรหัสผ่าน · เช็กเงื่อนไขทีละข้อแบบ real-time:
  - อย่างน้อย 8 ตัวอักษร
  - มีตัวพิมพ์ใหญ่และตัวพิมพ์เล็ก
  - มีตัวเลขอย่างน้อย 1 ตัว
  - มีอักขระพิเศษ
  - รหัสผ่านทั้งสองช่องตรงกัน
- mock: รหัสผ่านที่ตั้งใหม่เก็บในหน่วยความจำของ server · restart server แล้วรหัสกลับเป็น `pass`
- ☑ ผู้ใช้ใหม่ต้องตั้งรหัสใหม่ก่อนเข้าระบบครั้งแรก
- ☑ บันทึกลง Audit Logs ทั้งกรณีเข้าสู่ระบบสำเร็จและไม่สำเร็จ

### 6.2 Sidebar + Profile menu — อ๊อด

เฟรม: [09 Profile menu](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=56-10145) · [09.1 เลือกธีม](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=56-10458) · [09.5 ยืนยันออก](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=56-10805) · [09.6 ออกขณะผังยังไม่บันทึก](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=56-11033) · [09.11 มุมมอง Admin](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=163-29575) · [11 ธีมมืด](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=59-14500)

- ☑ เมนูเรียงตามนี้ (รายการเมนูอยู่ใน `src/components/admin-nav.ts`):
  - เมนูหลัก: Dashboard → Parking Layout → Financial Overview → Activity Log → Parking Heat Map
  - จัดการระบบ: User & Permissions → System Settings → Audit Logs
- ☑ ซ่อนเมนูที่ผู้ใช้ไม่มีสิทธิ์ · System Settings แสดงเมื่อมีสิทธิ์อย่างน้อย 1 แท็บ · หัวกลุ่มที่ไม่เหลือเมนูให้ซ่อนด้วย
- ☑ Profile menu มี 3 รายการ: บัญชีของฉัน · ธีม (**สว่าง / มืด** บันทึกผูกกับบัญชี ไม่ใช่แค่ในเครื่อง) · ออกจากระบบ (มี dialog ยืนยัน · บันทึกลง Audit Logs เป็น "ออกจากระบบ")
- ☐ ถ้ากดออกจากระบบขณะแก้ผังที่ยังไม่บันทึก ต้องมีให้เลือก "บันทึกและออก" หรือ "ออกโดยไม่บันทึก"
  - ทำแล้วบางส่วน: Parking Layout มี dialog "มีการแก้ไขที่ยังไม่บันทึก" (ปุ่ม "ออกโดยไม่บันทึก") เมื่อสลับกลับโหมดดู และเตือนก่อนปิด / refresh หน้า · ที่ยังขาดคือปุ่มออกจากระบบใน Sidebar ยังไม่ตรวจผังที่ยังไม่บันทึก

### 6.3 บัญชีของฉัน — อ๊อด

เฟรม: [09.2 Superadmin](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=57-12581) · [09.3 Admin](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=57-13060) · [09.4 เปลี่ยนรหัสสำเร็จ](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=57-13273)

- ☑ แสดงข้อมูลบัญชี (Username, Email, Role, วันที่สร้าง) และ "สิทธิ์ของฉัน" ราย page รวม System Settings
- ☑ เปลี่ยนรหัสผ่าน (เงื่อนไขเดียวกับ 6.1 · ทุกช่องมีปุ่มแสดง / ซ่อน)

### 6.4 User & Permissions — อ๊อด (เฉพาะ Superadmin)

เฟรม: [07 รายการ](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=37-6912) · [07.1](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=39-7201)–[07.3](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=39-8323) กรอง · [07.4 แก้ไข (Drawer)](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=40-7811) · [07.5 ยืนยันเปลี่ยน Role](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=40-8335) · [07.6 เพิ่มผู้ใช้](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=41-8544) · [07.7 ยืนยันลบ](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=41-8895) · [07.8 Toast](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=41-9418) · [07.9 หน้า 403](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=39-8866) · [07.10 หน้า 404](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=396-49736)

- ☑ ตารางผู้ใช้: ค้นหา username / email · กรองตาม "สิทธิ์การเห็นหน้า" (มีตัวเลือก System Settings) · ป้ายสิทธิ์รายหน้า (Page Access Chip) · แบ่งหน้า
- ☑ เพิ่มผู้ใช้:
  - Username ใช้ได้ a–z, 0–9, `.`, `_` และแก้ภายหลังไม่ได้
  - ระบบสร้างรหัสผ่านเริ่มต้นให้
  - เลือก Role
  - ติ๊กส่งอีเมลเชิญได้ (mock: บันทึกลง Audit Logs แต่ไม่ได้ส่งอีเมลจริง)
  - ถ้าเป็น Admin ให้เปิด drawer ตั้งสิทธิ์ต่อทันที
- ☑ แก้ไข (Drawer):
  - แก้ email
  - เปลี่ยน Role (ต้องยืนยันก่อน)
  - ตั้งสิทธิ์ราย page เป็น ไม่มีสิทธิ์ / แก้ไขได้
  - **System Settings มี 3 แท็บ:** ข้อมูลสาขา · ประเภทช่องจอด · ค่าจอดและการชำระเงิน (แยกสิทธิ์ทีละแท็บ · ในหน้า User & Permissions มีแถวย่อย 3 แถวตามเฟรม 07.4) · การจัดการประเภทลานจอด (อาคาร) อยู่ในแท็บประเภทช่องจอดและใช้สิทธิ์ `settings.slot-types` ร่วมกัน (เคยแยกเป็นสิทธิ์ที่ 4 `settings.parking-lot-types` ใน PR #70 แล้วถอนเมื่อรวม branch `feat/parking-layout-developer-tools` ที่ซ่อนแท็บนั้น)
  - ส่วนเนื้อหาของ drawer ต้อง scroll ได้ (รายการสิทธิ์ยาวเกินจอแล้ว)
  - ปุ่มลัด "แก้ไขได้ทุกหน้า" / "ล้างทั้งหมด"
- ☑ ลบผู้ใช้ (ยืนยัน → ลบถาวร → แสดง toast)
- ☑ Admin ที่เข้าหน้านี้ต้องไปหน้า 403
- ☑ ทุกการเปลี่ยนแปลงบันทึกลง Audit Logs
- mock: การเพิ่ม / แก้ไข / ลบผู้ใช้เก็บในหน่วยความจำของ server (ตัวตัดสินสิทธิ์ของทุกหน้า) และมีสำเนาใน localStorage ของ browser (store `users`, `autoparking:v1:users`) · restart server แล้ว server กลับเป็น `user.json` แต่หน้าแรกที่ browser เปิด (รวม `/login`) ส่งสำเนาไปให้ server ฟื้นคืน (`restoreUsers`) จึงเห็นผู้ใช้และสิทธิ์เดิมต่อ · ผู้ใช้ที่สร้างเองและถูกฟื้นเข้าได้ด้วยรหัสผ่าน `pass` แล้วต้องตั้งรหัสใหม่ (รหัสผ่านไม่ถูกเก็บใน localStorage) · demo transactions กลับ seed ส่วนผังและ configuration เก็บต่อ · ข้อจำกัด: server เชื่อรายชื่อที่ browser ส่งมา ใครแก้ localStorage ก็ตั้งสิทธิ์ตัวเองได้ (mock หน้าบ้าน) · browser เครื่องอื่นที่ไม่มีสำเนาจะเห็นแค่ seed หลัง restart

### 6.5 Audit Logs — อ๊อด

เฟรม: [08 รายการ](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=50-9390) · [08.2 รายละเอียด](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=52-10037) · [08.4](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=68-14298)–[08.13](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=69-16829) ตัวกรอง · [08.14](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=196-42130)–[08.18](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=196-43094) ปฏิทิน

- ☑ ตัวกรอง: ช่วงวันที่ (ค่าเริ่มต้น 7 วันล่าสุด / กำหนดเอง) · หน้า (9 ตัวเลือก: การเข้าสู่ระบบ, บัญชีของฉัน และ 7 หน้าในเมนู) · การกระทำ (สร้าง / แก้ไข / ลบ / เข้าสู่ระบบ / **ออกจากระบบ** / ล้มเหลว / **ส่งออก**) · ค้นหารายละเอียดหรือ username
- ☑ ตาราง: เวลา + IP · ผู้กระทำ + Role · การกระทำ · หน้า · รายละเอียด
- ☑ กดแถวเพื่อเปิด drawer รายละเอียด:
  - เลข `#AL-xxxxx`, เป้าหมาย, IP, อุปกรณ์
  - ตารางเทียบก่อน → หลัง
  - ปุ่มคัดลอกลิงก์ (ใช้ `?id=` ใน URL)
  - มีเฟรมรายละเอียดครบทุกเคส [08.20–08.38](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=366-46007) · แถว "ผลลัพธ์" อยู่ท้ายสุดและมีเส้นคั่นก่อน
- ☑ ข้อมูลตัวอย่าง 20 เคสไม่ซ้ำกัน แบ่ง 2 หน้า (08, [08.19](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=364-49773)) ใช้ mock ชุดนี้ให้ตรงกับ Figma · ตอนแสดงผลจะเลื่อนวันที่ให้รายการล่าสุดเป็น "เมื่อวาน" (เวลาในวันคงเดิม) จึงเห็นใน 7 วันล่าสุดเสมอ
- ☑ Export Excel แสดงให้ทุกคนที่เปิดหน้า Audit Logs ได้ (ไม่มีป้ายดูอย่างเดียวแล้ว · ลบเฟรม 08.3 ออกจาก Figma แล้ว)
  - ส่งออกทุกแถวที่ผ่านตัวกรอง (ไม่ใช่แค่หน้าที่เห็น) เป็น `.xlsx` พร้อม Toast มุมขวาบน และลงรายการ "ส่งออก" ใน log
  - Server Action `exportAuditInfo()` เช็กสิทธิ์ของ `audit-logs` ก่อน (ต้องเปิดหน้านี้ได้ คือ `edit`) · ไม่มีสิทธิ์ → ไม่ส่งออก
- ☑ log **แก้ไขหรือลบไม่ได้**
- ☑ มี `audit()` กลางให้ทุกหน้าเรียกใช้ (เขียนลง localStorage ผ่าน `src/db/store.ts` โดเมน `audit` หน้า Audit Logs จึงเห็นรายการจากการใช้งานจริงต่อจาก seed 20 เคส)
  - เรียกจาก: login · logout · Users · เปลี่ยนรหัสผ่าน · Settings ทั้ง 3 แท็บ · Parking Layout (ตอนกดบันทึก) · Customer Web (ชำระค่าจอด)
  - Export ทุกหน้า (Audit Logs · Financial Overview · Activity Log · Heat Map) เรียก Server Action `exportAuditInfo()` · `exportFinancialInfo()` · `exportActivityInfo()` · `exportHeatMapInfo()` ใน `src/db/audit/audit-actions.ts` ซึ่งเช็กสิทธิ์ของหน้านั้นก่อน แล้วลง log "ส่งออก"
- ☑ การแก้ผังที่ยังไม่บันทึก **ไม่ลง log** บันทึกเฉพาะตอนกดบันทึก

> **เทียบ Figma (9 พ.ย.):** เฟรม 08 ตรงกัน · ต่างที่รูปแบบ IP ของรายการจริงซึ่งแสดงเป็น `::ffff:127.0.0.1` (seed แสดง IPv4) → B-38 ใน [PLAN-REALTIME-DEMO.md](./PLAN-REALTIME-DEMO.md)

### 6.6 Dashboard — ตาล

เฟรม: [12 หลัก](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=156-28177) · [12.1–12.2 hover](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=156-28719) · [12.3–12.22 การ์ดเปรียบเทียบ](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=174-33160) · [12.23–12.25 ช่วงวัน](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=176-37780) · [12.26–12.34 กำหนดเอง](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=183-38203) · [Components · Dashboard](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=156-28158) · [Components · Date range picker](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=196-40068)

- ☑ ช่วงเวลาของทั้งหน้า: วันนี้ / เมื่อวาน / 7 วัน / 30 วัน / กำหนดเอง
  - กำหนดเองใช้ปฏิทิน (Date Range Picker กลาง) เลื่อนดูเดือนก่อนได้
  - ช่วงที่เลือกเก็บใน URL (`?range=7d` · `?range=custom&from=…&to=…`)
- ☑ KPI 4 ใบ: ช่องว่างตอนนี้ · รายรับ · รถเข้า · เวลาจอดเฉลี่ย (+ % เทียบช่วงก่อน)
- ☑ กราฟรถเข้า–ออกรายชั่วโมง (เข้า / ออก / เข้าเมื่อวาน) + hover tooltip
- ☑ การ์ดช่องจอดตอนนี้ · รายรับ 14 วันล่าสุด · แจ้งเตือน (ไม่ทราบสถานะ / ปิดใช้งาน)
  - ช่องจอดตอนนี้ แจ้งเตือน และ "ว่างแยกตามประเภท" คำนวณจากผังที่แก้ใน Parking Layout (ไม่ใช่ seed)
  - "ว่างแยกตามประเภท" แสดงเฉพาะประเภทที่มีช่องในผัง ตามลำดับประเภทใน Settings · ตัวเลข seed เริ่มต้นคือ 24/51 · 2/6 · 1/2 · 1/4 ซึ่งต่างจากที่ Figma พิมพ์ (24/50 · 1/3) PM ตัดสินใจให้ตามผัง
- ☑ การ์ดเปรียบเทียบประเภทรถ:
  - เลือก 2–4 ประเภท
  - เลือกช่วงวัน
  - สลับดูรถเข้า / เวลาจอดเฉลี่ย / รายรับ
  - ตารางสรุปด้านล่าง
- Dashboard ไม่มีการ์ดความเคลื่อนไหวล่าสุด
- ☑ **Date Range Picker เป็น component กลาง** (`tailgrids/core/date-range-picker.tsx`) ใช้ใน Dashboard · Activity Log · Audit Logs
- แหล่งข้อมูล: `sessions/sessions.json` · `payments/payments.json` · `floors/floors.json` (อ่านผ่าน store `floors`) · คำนวณใน `dashboard-stats.ts` · Pagination กลางอยู่ที่ `tailgrids/core/pagination.tsx`
- หมายเหตุ: ตัวเลขทั้งหน้าคำนวณจาก sessions/payments (ไม่มี fixture ตัวเลขตามเฟรม Figma แล้ว)

> **เทียบ Figma (9 พ.ย.):** โครงและข้อความตรงเฟรม 12 · ต่างที่ความสูงกราฟ (รถเข้า–ออก 320px เทียบ 270 · รายรับ 14 วัน 288 เทียบ 240 · เปรียบเทียบ 288 เทียบ 260) · คอลัมน์ขวากว้าง 363 เทียบ 380px · ตารางสรุปการ์ดเปรียบเทียบแถวสูง 56 เทียบ 52px · ตัวแบ่งหน้า 5 ปุ่ม (Figma 3) → B-22–B-24 ใน [PLAN-REALTIME-DEMO.md](./PLAN-REALTIME-DEMO.md)

### 6.7 Financial Overview — ตาล

เฟรม: [13 หลัก](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=145-24919) · [13.1 วันก่อน](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=145-25483) · [13.2 รายเดือน](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=145-26051) · [13.3 รายปี](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=145-26619) · [13.4 หน้า 2](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=145-27181) · [13.5 Export](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=145-27745) · [Components · Financial](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=145-24900)

- ☑ มุมมอง รายวัน / รายเดือน / รายปี + ตัวเลือกวันที่ + ปุ่ม ‹ ›
- ☑ KPI: รายรับรวม · จำนวนรายการชำระ · ค่าจอดเฉลี่ยต่อครั้ง · ช่วงที่รายรับสูงสุด
- ☑ กราฟรายรับรายชั่วโมง / รายวัน / รายเดือน (ตามมุมมอง)
- ☑ แยกรายรับตามประเภทช่องจอด และตามระยะเวลาจอด
- ☑ ตารางรายการชำระ + แบ่งหน้า
  - คอลัมน์ประเภทช่องอ่านจากผังที่แก้ (ช่องที่ถูกลบหรือประเภทที่ถูกลบจะแสดงว่าง ไม่ error)
  - ความกว้างคอลัมน์ตามเฟรม 13 ที่ 1440px ไม่ล้นการ์ด
- ☑ Export Excel ตามช่วงที่เลือก (เฉพาะผู้มีสิทธิ์แก้ไขได้) · ลง Audit Logs ผ่าน `exportFinancialInfo()`
- แหล่งข้อมูล: `payments/payments.json` · `sessions/sessions.json` · `floors/floors.json` · รายการชำระที่ลูกค้าจ่ายระหว่างใช้งานอยู่ใน store `payments` · คำนวณใน `financial-live-data.ts`

> **เทียบ Figma (9 พ.ย.):** เฟรม 13 โครงตรง · ต่างที่แกน Y ของกราฟรายรับ (฿1.6k / 1.2k / 800 / 400 เทียบ ฿1.5k / 1k / 500) · การ์ดกราฟสูง 514 เทียบ 480px · ตัวเลือกวันที่กว้าง 215 เทียบ 170px · ตัวแบ่งหน้า 5 ปุ่ม → B-24, B-25 ใน [PLAN-REALTIME-DEMO.md](./PLAN-REALTIME-DEMO.md)

### 6.8 Parking Layout — ริว

เฟรม: [01 โหมดดู](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=16-3034) · [01.1 popover](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=7-158) · [01.2 ตัวกรอง](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=16-3776) · [01.3 กรองแล้ว](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=16-4596) · [01.4 เลือกชั้น](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=16-5381) · [01.5 ชั้นว่าง](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=19-6742) · [02 โหมดแก้ไข](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=16-6185) · [02.1 เลือกประเภท](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=10-744) · [02.2 วางเป็นแถว](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=16-7117) · [03 ตั้งค่าช่อง](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=11-1402) · [04 เพิ่มชั้น](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=12-2051) · [05 empty state](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=12-3024) · [06 states ประกอบ](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=13-2950)

**โหมดดู**

- เลือกอาคาร/ชั้น กรองประเภทและสถานะ ซูม 50%–200% และเต็มจอ
- คลิกช่องเปิด popover เลขช่อง/ประเภท/สถานะ ข้อมูลบนผังเป็น mock
- แผงขวา: ภาพรวมชั้น อัตราการใช้ ช่องว่างแยกประเภท รายการค้นหา และกิจกรรมล่าสุด

**Edit และ Developer Mode**

- ทั้งสองโหมดแก้ในฉบับร่าง กด **บันทึก** หรือ **Ctrl/Cmd+S** จึงเขียน store และ Audit Logs Save ล้มเหลวยังคงฉบับร่างและไม่แจ้งสำเร็จ
- Exit Developer Mode / สลับดูผังเมื่อยังมีงานค้าง มี **ยกเลิก** และ **ออกโดยไม่บันทึก** การ refresh/ปิดหน้าต่างมีคำเตือนของ browser; Sidebar/logout ยังไม่มีตัวกันเปลี่ยน route ที่ใช้ร่วมกัน
- เข้า Dev: ผู้ใช้ต้องมีสิทธิ์ Parking Layout → คลิก **แก้ไขผัง 5 ครั้งติด** → ↑ ↑ ↓ ↓ ← → ← → B A Enter; คีย์ตัวอักษรรองรับแป้นไทยและอังกฤษ Superadmin และ Admin ที่มีสิทธิ์หน้านี้ใช้ได้ Secret Code เป็นการซ่อนเครื่องมือ ไม่ใช่ระบบรักษาความปลอดภัย
- เปิด Dev ระหว่างมีฉบับร่างจะนำงานเดิมไปแก้ต่อโดยไม่ Save อัตโนมัติ Dev เปลี่ยน Free/Occupied/Disabled/Unknown ได้ เป็น Mock Override ที่อาจไม่มี Session หลัง refresh ต้องปลดล็อก Dev ใหม่
- วางช่องเดี่ยว/เป็นแถว ทางเข้า ทางออก ประตู ลูกศร เสา ลิฟต์ บันได ไม่มีเครื่องมือถนน และ migrate ผังรุ่นเก่าโดยลบเฉพาะถนน
- ขนาดช่องมาจาก **System Settings → ประเภทช่องจอด** แก้ขนาดตรง Layout ไม่ได้ ชื่อช่องสูงสุด 12 ตัวอักษร ห้ามซ้ำในชั้น
- แผงช่องมีหมุนซ้าย/ขวา 45° และ 90°; แถบเครื่องมือมีหมุนซ้าย/ขวา 90° สำหรับช่องหรือวัตถุที่เลือก
- กริด 0.5 × 0.5 ม.; ช่อง 2.5 × 5 ม. ใช้ 5 × 10 ตาราง รองรับปิด snap เพื่อวางละเอียด
- ลากครอบ/Shift+คลิกเลือกได้ทั้งช่องและวัตถุ ย้าย/ลบทั้งชุดได้ Copy/Paste รองรับช่องจอดและรักษาระยะกลุ่ม ไม่ให้ paste ประเภทข้ามอาคาร
- SAT ป้องกัน Slot–Slot ซ้อนตามมุมจริง ขอบแตะกันได้ Drag ชนมี preview เตือนและปล่อยกลับเดิมทั้งชุด ไม่เพิ่มข้อห้าม Slot–Object ที่ทำให้ seed เสีย ตัวช่วยวางแถวยังเลี่ยงวัตถุประกอบตามกฎเดิม
- ประเภทช่องเลือกได้เฉพาะของอาคารนั้น จำนวนสูงสุดนับรวมทุกชั้นต่ออาคาร เกินแล้วมี popup และปฏิเสธทั้งรายการ
- เพิ่มชั้นพร้อมชื่อ/ลำดับ/ขนาด และลบชั้นพร้อมช่อง/วัตถุได้โดยยืนยัน ต้องเหลืออย่างน้อยหนึ่งชั้นต่ออาคาร อัปโหลดแปลนยังไม่ได้ทำ
- Undo/Redo เป็นประวัติฉบับร่าง แก้ใหม่หลัง Undo จะตัด Redo; “ย้อนกลับทั้งหมด” อ่านผังที่บันทึกล่าสุดโดยยังอยู่ในโหมดเดิม
- **Restore Default Layout** ยืนยันแล้วโหลด immutable seed มาแทนฉบับร่างและล้างประวัติ กด Save จึงใช้จริง ออกโดยไม่บันทึกยังคงผังเดิม Configuration ใน Settings ไม่ถูก reset; กรณีจำนวน seed สูงกว่า capacity อนุญาตคืนจำนวนเดิม แต่ไม่อนุญาตเพิ่มเกินอีก
- Save รวมข้อมูล Base/Draft/Store ล่าสุดตาม field ถ้าคนละ field รวมได้ ถ้าชน field เดียวกันหรือ add/delete/rename ขัดแย้ง จะหยุดพร้อมเก็บฉบับร่าง ตรวจ collision/capacity หลังรวมอีกครั้ง localStorage ไม่มี atomic transaction จึงไม่ใช่ concurrency ระดับ production

| คีย์ลัด (ขณะไม่ได้พิมพ์ในฟอร์มหรือเปิด dialog) | การทำงาน |
|---|---|
| Ctrl/Cmd+C · Ctrl/Cmd+V | คัดลอก/วางช่องที่เลือก |
| Ctrl/Cmd+D | ทำสำเนาช่องที่เลือก |
| Ctrl/Cmd+A | เลือกช่องจอดทั้งหมดในชั้น |
| Ctrl/Cmd+S | Save ทั้ง Edit และ Dev |
| Ctrl/Cmd+Z | Undo |
| Ctrl/Cmd+Shift+Z · Ctrl/Cmd+Y | Redo |
| Delete / Backspace | ขอคำยืนยันลบที่เลือก รวมวัตถุ |
| Esc | ล้างการเลือก/ยกเลิกการลาก |

คีย์ลัดตัวอักษรใช้ได้ทั้งแป้นไทยและอังกฤษ และมีคำใบ้ใต้ชื่อชั้น/tooltip ปุ่ม

**ไฟล์หลัก:** `parking-layout-view.tsx` ประกอบหน้า · `use-parking-editor.ts` ดูแลฉบับร่าง/history/Save · `developer-toolbar.tsx` ปุ่ม Dev/Save · `slot-editor-panel.tsx` ชื่อ/ประเภท/หมุน · `use-editor-shortcuts.ts` คีย์ลัด · `floor-map-view.tsx` วาด/ลาก · `src/db/floors/layout-collision.ts` ตรวจชน · `layout-merge.ts` รวมข้อมูล · `parking-layout-store.ts` persist

Heat Map ยังวาดเองใน `heat-map-canvas.tsx` แต่ใช้ผัง store เดียวกัน รายละเอียดและข้อจำกัดอยู่ใน [PARKING-RELIABILITY.md](./PARKING-RELIABILITY.md)

### 6.9 Activity Log — ฟ่า

เฟรม: [14 หลัก](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=103-16043) · [14.1 วันที่](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=109-16362) · [14.2 เวลา](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=109-17301) · [14.3 ประเภทรถ](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=109-18090) · [14.5–14.8 ค้นทะเบียน](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=109-20414) · [14.9 ตามวัน](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=109-24597) · [14.10 Export](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=109-25730) · [14.11–14.13 ปฏิทิน](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=114-20142) · [Components · Activity Log](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=103-15981)

- ☑ ตัวกรอง: วันที่เริ่ม–สิ้นสุด · เวลาเริ่ม–สิ้นสุด · ประเภทรถ · ทะเบียน → ปุ่มค้นหา / ล้าง (ค่าเริ่มต้น 7 วันล่าสุด)
- ☑ KPI: รถเข้า · รถออก · จอดอยู่ตอนนี้ · เวลาจอดเฉลี่ย
- ☑ ช่วงเวลาหนาแน่น (ตารางสี วัน × ชั่วโมง)
- ☑ กราฟประเภทรถตามช่วงเวลา (สลับตามชั่วโมง / ตามวัน) + ตารางสรุปตามประเภท
- ☑ ตารางรายการเข้า–ออก (สถานะมีแค่ **จอดอยู่ / ออกแล้ว**) + แบ่งหน้า
- คอลัมน์ช่องจอดถูกนำออกจากตารางและ Excel export
- ☑ กรณีไม่พบผลลัพธ์ (14.8)
- ☑ Export Excel ตามตัวกรอง · ลง Audit Logs ผ่าน `exportActivityInfo()`
- แหล่งข้อมูล: `sessions/sessions.json` · คำนวณใน `activity-stats.ts` (`computeSummary`) · ใช้ Date Range Picker และ Pagination กลาง

> **เทียบ Figma (9 พ.ย.):** เฟรม 14 ตรงกัน · ต่างเฉพาะตัวแบ่งหน้า 5 ปุ่ม (Figma 3) → B-24 ใน [PLAN-REALTIME-DEMO.md](./PLAN-REALTIME-DEMO.md)

### 6.10 Parking Heat Map — ฟ่า

เฟรม: [15 หลัก](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=140-22253) · [15.1 hover](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=140-22886) · [15.2 ชั่วโมงรวม](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=140-23519) · [15.3 อัตราการใช้](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=140-24152) · [15.4 7 วัน](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=140-24785) · [15.6 ประเภท](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=140-26052) · [15.8 เลือกช่อง](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=140-27286) · [15.9 Export Excel](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=350-46134) · [Components · Heat Map](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=140-22192)

- ☑ ตัวกรอง: อาคาร · ชั้น · 7 / 30 / 90 วัน · ค่าที่ใช้ระบายสี (จำนวนครั้ง / ชั่วโมงจอดรวม / อัตราการใช้) · ประเภทช่อง
  - ทุกช่วงเวลาเลือกดูได้ครบทั้ง 3 ค่า · ชั่วโมงจอดรวมของ 7/90 วันคำนวณประมาณจากจำนวนครั้ง × ชั่วโมงจอดเฉลี่ยต่อครั้งของข้อมูล 30 วัน · อัตราการใช้คำนวณจากชั่วโมงรวม ÷ จำนวนชั่วโมงทั้งหมดของช่วงนั้น และแสดงคำกำกับว่าเป็นค่าประมาณ
- ☑ ผังระบายสี 6 ระดับ (วาดใน `heat-map-canvas.tsx` จากผังที่แก้) + hover tooltip
- ☑ คลิกช่องเพื่อเปิดรายละเอียด: จำนวนครั้ง, ชั่วโมงรวม, อัตราการใช้, เวลาจอดเฉลี่ย, สถานะตอนนี้, กราฟช่วงเวลาที่เริ่มจอด
- ☑ อันดับช่องที่ใช้บ่อยที่สุด / น้อยที่สุด · ค่าเฉลี่ยตามแถว (แถว A–D)
- ☑ **Export Excel** → Toast "กำลังสร้างไฟล์ Excel" บอกขอบเขตข้อมูล (เช่น 63 ช่องจอด · ชั้น B1 · 30 วัน) · ลง Audit Logs ผ่าน `exportHeatMapInfo()`
- ☑ **อ่านผังที่แก้:** แผนที่และอันดับตามผังใน store `floors` · ข้อมูลความร้อนเป็น seed ของชั้น B1 ผูกกับ slot id ดังนั้น
  - ช่องที่เพิ่มใหม่ในผังแสดง 0 ครั้ง · ช่องที่ถูกลบหายจากแผนที่และอันดับ
  - ชั้นอื่นที่ไม่ใช่ B1 ไม่มีข้อมูลความร้อน แสดง "ชั้นนี้ยังไม่มีช่องจอด" และไม่มีปุ่ม Export ใช้งานได้
  - ตัวกรองประเภทที่ผังไม่มีช่องแล้วจะกลับเป็น "ทุกประเภทช่อง"
  - URL ที่ระบุชั้นหรือช่องที่มีเฉพาะในผังที่แก้ จะ fallback เป็น B1 / ช่องแรก
- แหล่งข้อมูล: `sessions/sessions.json` · `floors/floors.json` (อ่านผ่าน store `floors`) · คำนวณต่อชั้นของอาคารที่เลือกใน `heat-data.ts` (`buildHeatData`) จากรถที่เวลาเข้าอยู่ใน 7/30/90 วันที่จบวันนี้ · ชั่วโมงของรถที่ยังจอดอยู่นับถึงเวลาปัจจุบัน

> **เทียบ Figma (9 พ.ย.):** เฟรม 15 ตรงกัน ยกเว้น **เสาของผัง** ที่ Figma วาดเหนือช่อง 5 ต้น แต่แอปเห็นแค่เสาริมเพราะช่องบัง → B-26 ใน [PLAN-REALTIME-DEMO.md](./PLAN-REALTIME-DEMO.md)

### 6.11 System Settings — ต้น (Superadmin + Admin ตามสิทธิ์รายแท็บ)

เฟรม: [10 ข้อมูลสาขา](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=59-13184) · [10.1 ประเภทช่องจอด](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=59-13582) · [10.2 แก้ไขประเภท](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=59-14098) · [10.3 ค่าจอด](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=66-14208) · [10.4–10.6 โลโก้](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=172-29898) · [10.7–10.22 จัดการประเภท](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=172-30204) · [10.23–10.24 บันทึก / error](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=172-34799)

- ☑ **สิทธิ์รายแท็บ** ([10.26](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=396-50004) แก้ไขได้ ตัวอย่างผู้ใช้ ops.mint · เฟรม 10.25 "ดูได้" ลบออกแล้ว):
  - แท็บที่ไม่มีสิทธิ์ให้ซ่อน เปิดหน้ามาให้อยู่แท็บแรกที่มีสิทธิ์
  - แท็บที่มีสิทธิ์ใช้งานได้ครบ ไม่มีโหมดดูอย่างเดียว
  - Sidebar แสดงเฉพาะหน้าที่มีสิทธิ์
- ☑ คำอธิบายใต้ชื่อหน้า: "Admin เห็นเฉพาะแท็บที่ได้รับสิทธิ์ · การเปลี่ยนแปลงทั้งหมดถูกบันทึกลง Audit Logs"
- ☑ แท็บข้อมูลสาขา: ชื่อสาขา + โลโก้ (PNG / SVG สี่เหลี่ยมจัตุรัส ≥ 256 px ≤ 1 MB) + ตัวอย่างการแสดงผล
- ☑ แท็บประเภทช่องจอด:
  - เพิ่ม / แก้ไขชื่อ, ไอคอน, สี, ขนาดตั้งต้น
  - แก้ไขจำนวนช่องทั้งหมดแยกตามประเภทในฟอร์มประเภทช่องจอด · เก็บใน store `slot-capacities` และอ่านผ่าน API `Settings.totalSlotsByType` เดิม
  - ช่องที่ใช้อยู่คำนวณจากช่องทุกช่องในผังที่บันทึก ไม่ใช่จำนวนรถที่จอดอยู่ · ถ้ายังไม่เคยกำหนดจำนวนทั้งหมดจะแสดงค่าจากผัง และเมื่อบันทึกประเภทจะบันทึกค่าเริ่มต้นของประเภทอื่นจากผังด้วย
  - แก้ไขและลบได้ทุกประเภท
  - เมื่อลบประเภท จะลบค่าจำนวนช่องทั้งหมดของประเภทนั้น แต่ไม่ลบช่องในผังที่ยังอ้างถึงประเภทนั้น
- ☑ ประเภทลานจอด (อาคาร) จัดการในแท็บประเภทช่องจอด ไม่มีแท็บแยกและไม่มีสิทธิ์แยก: เลือกอาคารจาก dropdown แล้วเพิ่ม / แก้ไข / ลบอาคารได้ · ประเภทช่องแต่ละประเภทผูกกับอาคาร (`parkingLotTypeId`; ข้อมูลรุ่นเก่าที่ไม่มีค่านี้จัดอยู่กับอาคารแรก) · ลบอาคารแล้วลบราคาที่ตั้งไว้ของอาคารนั้นด้วย · seed ปัจจุบัน `อาคารA` (`lot-a`) หนึ่งอาคาร; เพิ่มอาคารแล้วเลือกได้ใน Layout
- ☑ แท็บค่าจอด:
  - ราคาต่อชั่วโมงตั้งต้น (> 0, ทศนิยมได้ 2 ตำแหน่ง) และตั้งราคาแยกตามประเภทลานจอดได้ · ช่องที่เว้นว่างใช้ราคาตั้งต้น
  - **จำนวนชั่วโมงที่จอดฟรี:** ฟรีชั่วโมงแรกของแต่ละ session, ค่าเริ่มต้น 0, ไม่นับใหม่หลังชำระ · ลูกค้าเห็นยอด 0 บาทและไม่ต้องเลือกวิธีชำระเมื่ออยู่ในช่วงฟรี
  - เวลาออกหลังชำระ (นาที, > 0)
  - **สวิตช์คิดค่าจอดใหม่เมื่อออกเกินเวลา** (10.3, 10.23, 10.24) เปิด = คิดค่าจอดใหม่นับจากเวลาที่ชำระครั้งล่าสุดถึงเวลาออกจริง ตามราคาต่อชั่วโมง แล้วสร้าง QR ให้จ่ายส่วนที่เกิน · ปิด = เกินเวลาแล้วออกได้โดยไม่คิดเงินเพิ่ม
  - ตัวอย่างการคำนวณค่าจอดและช่วงเวลาออก
  - error เมื่อกรอกค่าผิด
- การเชื่อมต่อข้อมูล: Customer/Kiosk ยังใช้อัตรา `pricePerHour` ส่วน `totalSlotsByType` ใช้จำกัดช่องต่อประเภทใน Parking Layout รวมทุกชั้นต่ออาคารแล้ว Settings เปลี่ยนขนาดประเภทแล้ว project มาที่ Layout ทันที โดยปฏิเสธขนาดที่วางไม่พอดีหรือสร้างช่องซ้อน
- ☑ ทุกการบันทึกลง Audit Logs
- **คลังไอคอนช่องจอด:** การ์ด "แก้ไขไอคอน" ใต้ตารางประเภทช่องจอด ใช้สิทธิ์เดียวกับแท็บนี้ · ไอคอนมาตรฐาน 6 แบบมีชื่อประเภทตายตัวและมี tooltip · ปุ่ม `+` เปิดไอคอนที่ผู้ดูแลเพิ่มเองในกริด 3×3 สูงสุด 9 อัน · อัปโหลด SVG รูปทรงล้วนไม่เกิน 64 KB และเลือกสีจาก token · คลังเก็บใน `slot-icons` ผ่าน `store.ts` อยู่ต่อหลัง server restart; `resetStore()` แบบเต็มยังล้างคลังด้วย · แก้ชื่อ/สีในคลังจะอัปเดตประเภทที่อ้างไอคอนนั้นโดยคง ID/ขนาด/จำนวนช่องเดิม
- ☑ ใช้ schema ประเภทช่องจอดร่วมกันระหว่าง Settings และ Parking Layout
- seed/store: `settings/settings.json` · `slot-types/slot-types.json` · `parking-lot-types/parking-lot-types.json` และ store `slot-types` / `parking-lot-types` · หน้า Settings อยู่ใน `src/app/(admin)/settings/`

> **เทียบ Figma (9 พ.ย.):** ข้อมูลสาขา (10) ต่างที่ไอคอนโลโก้ตั้งต้น (แอปเป็นรูปอาคาร Figma เป็น "P") · ดอกจันของ "ชื่อสาขา" ตกบรรทัดใหม่ · ข้อความท้ายการ์ด ("แก้ไขล่าสุดโดย …" ใน Figma) · ค่าจอด (10.3) แอปมีส่วนที่เฟรมไม่มี (ราคาแยกประเภท · ชั่วโมงจอดฟรี) เพราะเฟรมยังไม่อัปเดตตามการตัดสินใจของ PM → B-30–B-32 ใน [PLAN-REALTIME-DEMO.md](./PLAN-REALTIME-DEMO.md)

### 6.12 Customer Web — ต้น

เฟรม: [17 ค้นหา](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=233-43072) · [17.1 กรอกแล้ว](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=233-43137) · [17.2 ไม่พบ](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=233-43201) · [17.3 รอชำระ](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=233-43270) · [17.4 ชำระแล้ว](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=233-43348) · [17.5 สแกนจ่าย](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=233-43424) · [17.6 ไม่สำเร็จ](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=233-43485) · [17.7 สำเร็จ](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=233-43542)

เพิ่มใหม่ (3 พ.ย.): [17.9 เลือกวิธีชำระ (QR)](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=437-50236) · [17.10 เลือกวิธีชำระ (Mobile Banking)](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=437-50346) · [17.11 รอยืนยันในแอปธนาคาร](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=437-50519) · เพิ่ม 6 พ.ย.: [17.12 ชำระผ่านแอปไม่สำเร็จ / ยกเลิก](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=581-51214) · [17.13 หมดเวลารอยืนยัน](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=581-51268) · เพิ่ม 9 พ.ย.: [17.14 เลือกจังหวัด (ค้นหาในรายการ)](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=655-52345) · [17.15 เลือกจังหวัด (ไม่พบจังหวัด)](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=655-52416)

> **ยกเลิกเฟรม 17.8 (9 พ.ย.):** หน้า "เลือกรถของคุณ" ถูกลบออกจาก Figma เพราะแสดงรูปตอนเข้าและเวลาเข้าของรถคันอื่นที่ทะเบียนคล้ายกัน ขัดกับเรื่องความเป็นส่วนตัว · ห้ามเพิ่มหน้ารายการเลือกรถหรือรูปตอนเข้าบน Customer Web กลับมาโดยไม่ถาม PM

Flow: 17 → 17.1 (กรอกทะเบียน + เลือกจังหวัด · dropdown เปิด 17.14 / ไม่พบจังหวัด 17.15) → 17.3 → 17.9 → QR 17.5 หรือ Mobile Banking 17.10 → 17.11 → สำเร็จ 17.7 / ไม่สำเร็จหรือยกเลิก 17.12 / หมดเวลา 17.13 · ไม่พบรถ → 17.2

**สถานะจากโค้ดปัจจุบัน**

- หน้า `/pay` มีทะเบียนและจังหวัด Combobox ค้นจาก `THAI_PROVINCES` 77 จังหวัดใน `src/components/functions.tsx` ต้องเลือกจากรายการ ปุ่มค้นหาปิดจนกรอกครบ
- normalize ทะเบียนโดยตัดช่องว่าง เทียบตรงทั้งทะเบียน+จังหวัด ค้นเฉพาะรถที่ยังจอด ไม่ใช้การค้นบางส่วน ไม่แสดงรายการรถใกล้เคียงหรือรูปตอนเข้า · รถที่จ่ายแล้วแต่ยังจอดอยู่เปิดรายละเอียดสถานะชำระแล้วพร้อม `ref` และ `paidAt` จากรายการชำระล่าสุด เพื่อคำนวณเวลาออกและยอดเพิ่มเมื่อเกินเวลา
- ไม่พบรถ: แสดง error ที่ฟอร์ม คำค้นอยู่ใน component state ไม่ได้เก็บ `q/province` ใน URL จึงหายเมื่อ refresh หน้าค้นหา
- พบรถ: ไป `/pay/checkout?vehicle=<session-id>&step=detail` ใช้ ID seed หรือ `sess_<UUID>` ของรถที่สร้างใหม่ ไม่ใส่ทะเบียนใน URL
- checkout เป็น route คงที่ มี `step=detail|method|qr|bank-wait|success`, `method=qr|bank`, `bank`, `state`, `ref`, `paidAt` ใน query หน้า server ตรวจรูปแบบ/seed ID ก่อนให้ client หา runtime session
- แสดงรายละเอียดคันที่ค้นถูกต้อง ยอดค่าจอด ชั่วโมงฟรี การชำระ/QR/Mobile Banking และผลสำเร็จ/ล้มเหลว/หมดเวลา เป็น mock เท่านั้น `openBankApp()` ไม่เปิดแอปหรือรับเงินจริง
- คำนวณด้วย `settings.pricePerHour`, `freeParkingHours`, `exitGraceMinutes`, `recalcOvertime`; ราคาแยกตามอาคารยังไม่ได้ใช้คำนวณใน Customer/Kiosk
- การชำระเรียก `recordMockPayment()` เขียน payments/session fee/audit ผ่าน store ต้องตรวจข้อจำกัด integration ของ payment validator ใน [PARKING-RELIABILITY.md](./PARKING-RELIABILITY.md) แยกจากชุดทดสอบ Parking Layout
- ใช้ `useSessions()` (seed ทั้งหมดรวมรถ Customer 22 คัน + sessions จาก Kiosk); ธีมสว่างและความกว้างสูงสุด 480px
- ไฟล์หลัก: `pay-search-view.tsx`, `pay-session-checkout-view.tsx`, `pay-checkout-view.tsx` และ view ย่อยใน `src/app/(customer)/pay/_components/`
- โลโก้ธนาคารมาจากไฟล์ที่ PM ส่งให้: `public/banks/Kplus-logo.png`, `SCB-logo.png`, `bbl.webp`, `Krung_Thai_Bank_logo.svg`, `Krungsri.webp`, `ttb-logo.webp` ยังเป็น assets สำหรับ demo

### 6.13 Kiosk ทางเข้า / ทางออก — ต้น

ทางเข้า: [18 รอรถ](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=239-44453) · [18.1 อ่านป้าย](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=239-44618) · [18.2 บันทึกเวลาเข้า](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=239-44790) · [18.3 อ่านไม่สำเร็จ](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=239-44978) · [18.4 ที่จอดเต็ม](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=239-45160)
ทางออก: [16 รอรถ](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=234-43291) · [16.1 อ่านป้าย](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=234-43413) · [16.2 ค่าจอด + QR](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=234-43541) · [16.3 ชำระสำเร็จ](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=234-43684) · [16.4 ชำระทางเว็บแล้ว](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=234-43817) · [16.5 อ่านไม่สำเร็จ](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=234-43950) · [Components · Kiosk](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=220-42845)

- ☑ **Flow ทางเข้า (ตัวอย่างหน้าจอ):** แสดง 3 สถานะด้วย pagination เท่านั้น — รอรถ · อ่านทะเบียนสำเร็จ/แสดง QR · อ่านทะเบียนไม่สำเร็จ · เปลี่ยนหน้าด้วย pagination ภายในหน้า ไม่มีการแก้ไขหรือบันทึกข้อมูล
- โค้ดแยกตามหน้าจออยู่ใน `src/app/kiosk/_components/entry/` และ `src/app/kiosk/_components/exit/` · `EntryPreviewView` ดูแล pagination ของตัวอย่างทางเข้า · `kiosk-gate-view.tsx` ดูแล state และการบันทึกข้อมูลทางออก
- ☑ **ขนาดจอหลัก Kiosk:** 21.5 นิ้วแนวนอน สัดส่วน 16:9 (เป้าหมาย 1920×1080) · หน้า Entry Waiting วางกล้องและข้อมูล AI/ช่องว่างทางซ้าย ส่วนข้อมูลรถและคำต้อนรับอยู่ทางขวา
- หน้าจออื่นยังใช้ layout responsive ตามเฟรม [Kiosk · Responsive](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=587-51177) · รองรับแนวตั้ง 1080×1920 และ 5:4 1280×1024
- **ทางเข้า:** ทั้ง 3 หน้าเป็น mock สำหรับแสดงภาพเท่านั้น · ไม่มีการอ่านทะเบียนจริง เปิดไม้กั้นจริง หรือสร้าง session / audit log
- **ทางออก:** หน้าแรกไม่มีรถที่ทางออก · หน้าสองเลือกได้เฉพาะ session ที่ `exitAt === null` และแก้เวลาเข้า/ออกได้ · แสดงสถานะชำระและคำนวณยอดจาก Settings · ถ้าต้องจ่ายแสดง QR จำลอง และปุ่มบันทึกจะเพิ่ม mock payment ก่อนกำหนด `exitAt` · หน้า 3 ยืนยันผล
- ทางออกบันทึกการเปลี่ยนแปลง session, payment และ Audit Log ผ่าน store กลาง · หน้า Customer อ่านข้อมูลจาก seed และ store เดียวกัน · กล้องและ QR เป็น mock
- ☑ **ไม่มีปุ่มเรียกพนักงาน** · ไม่มี hover · ธีมสว่างเท่านั้น
- หมายเหตุ: กล้องและ QR เป็น mock สำหรับทดสอบ ไม่เชื่อม CCTV, payment gateway หรือรับชำระเงินจริง
- **`/kiosk/demo`:** ฟอร์มข้อมูลแยกจากหน้าจอ Preview (เป็นทางหลักที่สร้างและปิด session ของ demo · ไม่ต้อง login) · **ฟอร์มรถเข้า:** ทะเบียน (จัดช่องว่างซ้ำให้เป็นช่องเดียวด้วย `formatPlate()` ไม่ตรวจรูปแบบ) · จังหวัด · **ประเภทรถ** (Sedan · SUV · Pickup · Hatchback · Van / MPV · ระบบไม่มีประเภท "รถไฟฟ้า" แล้ว) · **อาคาร** (เลือกอาคารแรกไว้ให้ รายการมาจากผังที่บันทึก ตรงกับ Settings) · เวลาเข้า · ช่องจอดสุ่มเฉพาะช่องว่างในอาคารที่เลือกและเหมาะกับประเภทรถ (ถ้าอาคารนั้นไม่มีประเภทช่องที่ตรงกติกา เช่นอาคารที่ผู้ดูแลสร้างเอง จะสุ่มช่องว่างอะไรก็ได้ในอาคารนั้น · `slotTypePreference`: Van / MPV → รถตู้ก่อนแล้วรถยนต์ทั่วไป · อื่น ๆ → รถยนต์ทั่วไป · ไม่ใช้ช่องผู้พิการ / VIP / มอเตอร์ไซค์ · ไม่มีช่องเหมาะสมแจ้งที่จอดเต็ม) · **ค่าจอดคิดตามราคาต่อชั่วโมงของอาคารที่รถจอด** (Settings → ค่าจอด · อาคารที่ไม่มีราคาเฉพาะใช้ราคาตั้งต้น) ผ่าน `rateForSession` / `settingsForSession` ใน `src/db/settings/session-rate.ts` ที่ใช้ร่วมกับ `/pay` และ Kiosk ทางออก รถคันเดียวกันจึงยอดเท่ากันทุกทาง · รถ seed และรถ Customer ที่ไม่มีอาคารนับเป็นอาคารแรก · ตารางรถและรายการเลือกรถออกแสดงชื่ออาคาร · **ฟอร์มรถออก:** เลือกรถที่ยังจอด เห็นค่าจอด ณ เวลาออกตามกติกาเดียวกับ `/pay` (`amountDueAtExit` ใน `settings.ts`) · บันทึกเวลาออกได้เมื่อไม่มียอดค้าง · ปุ่ม "ชำระจำลอง (QR)" บันทึกรายการชำระ หรือจ่ายที่ `/pay` ในอีกแท็บแล้วสถานะเปลี่ยนทันที · รถเข้าสุ่มช่องที่ `free` จากผังที่บันทึกไว้ แล้วเก็บอาคาร/ชั้น/ช่องและ token ผู้ครอบครองไว้ใน Session · ตอนออก `updateSession()` คืนเฉพาะช่องที่ token ตรงกัน (รวมการออกผ่าน Operate); ไม่เปิดช่องที่ผู้ดูแลปิดใช้งานภายหลังและไม่สุ่มช่องอื่นแทนช่องที่ถูกลบ · เมื่อ boot reset ล้าง Sessions จะคืนช่อง Demo ในผังที่เก็บต่อด้วย · Demo ไม่ลง Audit Logs ทั้งรถเข้า รถออก และชำระจำลอง (`recordMockPayment({ audit: false })`) แต่ **บันทึกรายการชำระจริงใน store `payments`** เพื่อให้เฟส 4 มีรายรับ; log เก่าที่ `page` เป็น `Kiosk Demo` ถูกกรองออกตอนอ่าน storage โดยไม่แตะ Audit แหล่งอื่น

> **ขอบเขต:** Flow นี้เป็น mock สำหรับนำเสนอและทดสอบข้อมูลใน browser · ไม่เชื่อมกล้อง, payment gateway หรือไม้กั้นจริง · หน้าจอและข้อความอาจต่างจาก Figma ตาม flow ที่สั่งใหม่

---

## 7. กติกาการเขียนโค้ด

กติกา UI ทั้งหมดอยู่ใน **[DESIGN-STYLE.md](./DESIGN-STYLE.md)** สรุปข้อที่พลาดบ่อย:

- ใช้ utility ที่อิง token เช่น `bg-surface`, `text-fg-2`, `border-line`, `rounded-xl`, `text-body`
- **ห้าม** ใส่สี hex ในไฟล์ `.tsx` · ห้ามใช้ค่า arbitrary (`text-[15px]`) · ห้ามใช้ `dark:` ใน component
- component จาก TailGrids ต้องแปลง class เป็น token ของเราก่อนใช้ (ตารางแปลงอยู่ใน DESIGN-STYLE.md ข้อ 1)
- ใช้ component กลางใน `src/components/tailgrids/core/` เสมอ ไม่สร้างปุ่ม / input / badge ใหม่ในหน้า
- รวม className ผ่าน `cn()` (`src/utils/cn.ts`) ไม่ต่อ string เอง ไม่อย่างนั้นขนาดตัวอักษรอย่าง `text-body` จะหายเมื่อเจอสี `text-fg`
- เรียกหน้า รถเข้า–ออก ว่า **Activity Log** ทุกที่ (ชื่อเดิม Traffic Activity เลิกใช้แล้ว)
- ตัวเลข, เงิน, เวลา ใส่ `tabular-nums` · รูปแบบ: `฿10,080` · `1 ชม. 58 น.` · `ส. 17 ต.ค. 2026` · `21:56`
- สถานะรถมีแค่ **จอดอยู่** และ **ออกแล้ว**
- ชื่อแบรนด์ **AUTO PARKING** อ่านจาก config ห้าม hard-code

สำหรับ AI coding agent: อ่าน [AGENTS.md](./AGENTS.md) และ DESIGN-STYLE.md ก่อนเขียนโค้ด

---

## 8. Mock data

ช่วงหน้าบ้านล้วน ข้อมูลแบ่งเป็น 2 ชั้น:
- **seed** = JSON ใน `src/db/<โดเมน>/*.json` ค่าตั้งต้นตรงกับ Figma **ห้ามแก้ตามการใช้งาน** · แต่ละโดเมนมีโฟลเดอร์ของตัวเอง (ฟังก์ชันกลาง + seed) ส่วน `store.ts` อยู่ที่ `src/db/`
- **store** = ข้อมูลที่เพิ่ม / แก้ระหว่างใช้งาน เก็บ localStorage ผ่าน `src/db/store.ts` ชั้นเดียว (key `autoparking:v1:<โดเมน>`) · เปิดครั้งแรกยังไม่มี key จะโหลดจาก seed · กติกาเต็มอยู่ใน [AGENTS.md](./AGENTS.md) ข้อ 2 กฎข้อ 11

| ไฟล์ seed | ข้อมูล | เก็บระหว่างใช้งาน (store) | ใช้ที่ |
|---|---|---|---|
| `user/user.json` | ผู้ใช้ demo 2 บัญชี `superadmin` · `admin` (อีเมล `@autoparking.co`), Role, สิทธิ์ราย page (10 key: 7 หน้า + Settings 3 แท็บ `settings.branch` · `settings.slot-types` · `settings.fees` แยกสิทธิ์ทีละแท็บ), ธีมตั้งต้น · **ไม่มีรหัสผ่าน** (ไฟล์นี้ import ได้เฉพาะ `user-store.ts` ฝั่ง server แต่ type ใน `users.ts` ที่ client import ได้ จึงห้ามเก็บรหัสผ่านใน JSON เด็ดขาด) | `users` · สำเนารายชื่อ/สิทธิ์ (ไม่มีรหัสผ่าน) ใน `autoparking:v1:users` เก็บต่อหลัง restart แล้วส่งกลับให้ server ผ่าน `restoreUsers` · การเพิ่ม / แก้ / ลบผู้ใช้ยังเก็บในหน่วยความจำของ server ซึ่งตัดสินสิทธิ์ (restart แล้วกลับเป็น seed จนกว่าจะฟื้นจากสำเนา) · ธีมที่เลือกเก็บที่ `prefs` (key = user id) | Login, Users, Account, Sidebar |
| `user/credentials.json` | รหัสผ่าน demo (`pass`) ราย user id | ไม่เก็บ · **import ได้เฉพาะ `src/db/auth/auth-actions.ts`** (ฝั่ง server) · รหัสผ่านที่ตั้งใหม่เก็บในหน่วยความจำของ server (`password-store.ts`) | Login, Set password, Account |
| `floors/floors.json` | อาคาร A → ชั้น B1 (48 × 32 ม., 63 ช่อง A–D พร้อมสถานะ / ประเภท / `note` (seed ไม่มีช่อง `occupied`: ช่องไม่ว่างคำนวณจากรถที่จอดอยู่ ส่วน `occupied` ที่ผู้ดูแลตั้งเองใน Developer Mode ยังเก็บได้), วัตถุบนผัง: ลูกศร เสา ทางเข้า–ออก ลิฟต์ บันได ประตู) และ B2 (ว่าง) · พิกัดเป็นเมตรจากมุมซ้ายบนของชั้น · อ่านผ่าน `getFloors()` (`countSlotsByType` / `countSlotsByStatus` นับจากช่อง) | `floors` · เก็บผังที่กดบันทึกจากหน้า Parking Layout ใน `autoparking:v1:floors` (`parking-layout-store.ts`) · ตัวตรวจรับประเภทช่องที่เพิ่มจาก Settings ได้ · ทุกหน้าที่แสดงผังอ่านจากที่นี่ผ่าน `useParkingLayout()` (ไม่เรียก `getFloors()` ตรง ๆ ยกเว้นตัวตรวจ seed ฝั่ง server) | Parking Layout, Dashboard, Heat Map, Settings, Financial Overview, Kiosk, Customer Web |
| `slot-types/slot-types.json` | ประเภทช่องจอด 6 แบบ: รถยนต์ทั่วไป · EV · ผู้พิการ · VIP · รถตู้ / รถใหญ่ · มอเตอร์ไซค์ — ไอคอน lucide, ชื่อ token สี, ขนาดตั้งต้น (ม.) · อ่าน seed ผ่าน `getSlotTypes()` · แก้ไขและลบได้ทุกประเภท · เมื่อลบประเภท ลบค่าจำนวนช่องทั้งหมด แต่ไม่ลบช่องในผังที่อ้างถึง ID นั้น | seed คงที่และการเปลี่ยนแปลงชื่อ / ไอคอน / สี / ขนาดเก็บใน `autoparking:v1:slot-types` · จำนวนสูงสุดแยกตาม ID เก็บใน `autoparking:v1:slot-capacities` ผ่าน API `Settings.totalSlotsByType` · ช่องที่ใช้อยู่คำนวณสดจาก `floors` | Settings, Parking Layout, โมดูลอื่น |
| `parking-lot-types/parking-lot-types.json` | ประเภทลานจอดตั้งต้น `อาคารA` (`lot-a`) หนึ่งอาคาร (ID คงที่, ชื่ออย่างเดียว) · `parking-lot-types-store.ts` ให้ `useParkingLotTypes()` / `getParkingLotTypes()` และฟังก์ชันเพิ่ม / แก้ไข / ลบ สำหรับ Settings และหน้าอื่น · ลบประเภทแล้วลบราคาที่ตั้งไว้ให้ประเภทนั้น | `parking-lot-types` · ค่าที่แก้ไขเก็บใน `autoparking:v1:parking-lot-types` | Settings, โมดูลอื่น |
| `sessions/sessions.json` | **รวมรถ Customer 22 คัน (`sess_customer_001`…, ออกแล้วทั้งหมด, ทุกคันมีรายการชำระใน `payments.json`) ไว้ในไฟล์เดียวกัน (1,612 แถว) · `floor` / `slot` ครบทุกแถว ยกเว้น 25 แถวที่เป็น `null` (รถ Customer 22 คัน + Figma-era 3 คัน) · ประเภท "รถไฟฟ้า" ถูกลบออกจากระบบ (`VEHICLE_TYPES` เหลือ 5 แบบ): 72 แถวเดิมเปลี่ยนเป็นประเภทอื่นโดยทะเบียน+จังหวัดเดียวกันได้ประเภทเดียวกัน และคงช่องเดิม (รวมช่อง EV 52 แถว) · session ที่เก็บในเบราว์เซอร์ด้วย "รถไฟฟ้า" ถูกแปลงเป็น Sedan ตอนโหลด · ประวัติ 2 เดือน (18 ก.ย. – 18 พ.ย. 2026): รถ 1,542 คัน `sess_101` ขึ้นไป ออกแล้วทุกคัน (วันที่ 16 พ.ย. ใช้ข้อมูลเดิม (15 และ 17 พ.ย. เติมให้ครบเพราะข้อมูลเดิมมีน้อย/ไม่มี) วันนี้จบก่อน 16:00) ทะเบียนเดียวกันไม่ซ้อนเวลา ค่าจอด = ปัดชั่วโมงขึ้น × ฿20 · ประวัตินี้ถูกนับใน KPI / กราฟของหน้ารายงาน; Heat Map นับ session ที่มี `floor` / `slot`** · รถเข้า–ออก 48 คัน (ทะเบียนตาม Figma 14 / 14.14 / 14.15, Dashboard 12 / 12.35, Financial 13 / 13.4 / 13.13) · **วันของ seed คือ 16 พ.ย. 2026** (branch `dashboard-financial` เลื่อนจาก 17 ต.ค. ไปข้างหน้า 30 วัน ทั้ง session · fixture รายงาน · Dashboard `TODAY` · Activity Log `REFERENCE_NOW`) · **จอดอยู่ 3 คัน** (รถ Customer สำหรับสาธิต `/pay` · ไม่มีช่อง · `exitAt` · `fee` · `exitGate` เป็น `null`) และออกแล้ว 45 คัน: 15 คันที่เคยจอดในช่อง (`sess_019` … `sess_048`) ถูกให้ออกเย็นวันที่ 16 พ.ย. (อยู่ 1–3 ชม. ค่าจอด ฿20 ต่อชั่วโมงที่เริ่ม พร้อมรายการชำระใน `payments.json`) ผัง Parking Layout จึงว่างทั้งหมดจนกว่าจะมีรถจาก `/kiosk/demo` · เวลาเข้าของ 5 แถว (`คธ 9487` · `ฉด 9756` · `หร 6388` · `หข 9327` · `งร 6118`) เป็นช่วงบ่ายและยอดค่าจอดบางแถวต่างจาก Figma · `id` เรียงตามไฟล์ ไม่เรียงตามเวลาเข้าแล้ว · **ทุกคันมี `vehicleType` แล้ว** (Phase 4 · PM สั่งเติม 20 คันที่เคยเป็น `null`) แต่ schema ยังรับ `null` ได้ · ฟิลด์ `id` (`sess_001`…) `plate` `province` `vehicleType` `floor` `slot` `entryAt` `exitAt` `entryGate` `exitGate` `entryImage` `fee` · `vehicleType`, `floor`, `slot` เป็น `null` ได้เมื่อยังไม่ทราบ · ช่อง `slot` ที่ระบุจะต้องมี `floor` และอยู่ในผัง · gate เข้า/ออกใช้ได้เฉพาะ `ประตู 1`–`ประตู 4`; รถที่ยังอยู่ต้องมี `exitGate: null` · ทะเบียนเดียวกันในจังหวัดเดียวกันเริ่ม session ใหม่ได้เมื่อรอบก่อนออกแล้วก่อนเวลาเข้ารอบใหม่ · สถานะจ่ายอ่านจากรายการ `payments` ผ่าน `getSessionPaymentStatus()`; `exitAt` แยกสถานะออกจากสถานะจ่าย · `fee` เก็บยอดชำระสะสมของ session และเป็น `null` ก่อนชำระครั้งแรก · อ่านผ่าน `getSessions()` / `isParked()` · ตรวจ schema ด้วย `session-schema.ts` ถ้าข้อมูลไม่ผ่านจะ throw | `sessions` · **Parking Heat Map คำนวณจาก session ที่มี `floor` / `slot` ตรงกับอาคารและชั้นที่เลือก (`buildHeatData` ใน `heat-data.ts`)** · **Activity Log (KPI · heat grid · กราฟตามชั่วโมง/วัน/ประเภท · ตารางสรุปตามประเภท · แถบ "N รายการ") คำนวณจากรถรายคันทั้งหมดเสมอ (`computeSummary` ใน `activity-stats.ts`) ไม่อ่าน `activity.json` แล้ว · ค่าเริ่มต้น = 7 วันล่าสุดที่จบวันนี้ · heat grid เป็นค่าเฉลี่ยต่อวันในสัปดาห์ × ชั่วโมงและแสดงทศนิยม 1 ตำแหน่งเมื่อช่วงมีวันเดียวกันมากกว่า 1 ครั้ง** · **Financial Overview (KPI · กราฟรายรับ · แยกตามประเภทช่อง/ระยะเวลาจอด · % เทียบช่วงก่อน) คำนวณจาก payments และ sessions ทั้งหมด (seed กับรถสดนับเหมือนกัน) ไม่อ่าน `financial.json` แล้ว (`buildFinancialData` ใน `financial-live-data.ts`) · ช่วงที่เลือกได้ = วันนี้ย้อน 14 วัน · เดือนและปีที่มีข้อมูล (ก.ย. – พ.ย. · ปี 2026) · เปิดที่วันนี้ตามนาฬิกาจริง** · **Dashboard (KPI · กราฟรถเข้า–ออก · รายรับ 14 วัน · การ์ดเปรียบเทียบตามประเภทรถ) คำนวณจาก sessions/payments ทั้งหมดตามนาฬิกา demo (`dashboard-stats.ts`) ไม่อ่าน fixture แล้ว · ช่วง "กำหนดเอง" และช่วงวันที่ของการ์ดเปรียบเทียบเลือกได้ถึงวันนี้** · **หน้า Admin (ตาราง Activity Log · ความเคลื่อนไหวล่าสุดของ Dashboard · ตารางและตัวเลขของ Financial Overview) อ่านผ่าน `useSessions()` = seed + sessions ที่เก็บไว้ใน store และใช้นาฬิกาจริงจาก `src/db/clock/` (`useDemoNow()`) ส่วน KPI / กราฟของ Activity Log · Dashboard ยังเป็น fixture ของวันที่ 16 พ.ย.** · รถเข้า–ออกที่เพิ่ม / แก้ระหว่างใช้งาน (`createSession` · `updateSession`) เก็บใน `autoparking:v1:sessions` · ตัวตรวจฝั่ง browser รับข้อมูลที่ไม่ทราบชั้น/ช่อง และตรวจ timeline ของทะเบียน+จังหวัดทั้งชุด | Activity Log, Dashboard, Financial Overview, Customer Web |
| `payments/payments.json` | **เพิ่มการชำระของประวัติ 1,542 รายการ (1 รายการต่อรถ `sess_101` ขึ้นไป · ยอด = ค่าจอด · ชำระก่อนออกไม่เกิน 15 นาที · QR ราว 54% ที่เหลือ Mobile Banking · ref `PAY-YYYYMMDD-NNNN` ไม่ซ้ำ)** และรายการเดิม 52 รายการ: 30 รายการของ session ที่ออกแล้วใน `sessions.json` (1 รายการต่อ session ยอดรวม = `fee` · รถที่ยังจอด 3 คันยังไม่มีรายการชำระ) + 22 รายการของ Customer session (รวม 3 คัน `sess_customer_003` · `004` · `022` ที่จอดและชำระเมื่อ 15 พ.ย. 2026) · เรียงตามเวลาชำระ วันที่ 15–17 พ.ย. 2026 · ชำระด้วย QR 28 รายการและ Mobile Banking 24 รายการ (KBANK · SCB · BBL · KTB · BAY · TTB) · **ref เป็น `PAY-YYYYMMDD-NNNN` แล้ว ไม่ใช่ `PP…` ตาม Figma** (ตัวเลข Financial 13 / 13.4 / 13.13 จึงไม่ตรงกับ seed นี้) · ฟิลด์ `ref` `sessionId` `amount` `method` (`"qr"` \| `"bank"`) `bank` `paidAt` · รองรับ QR และ bank ตาม schema; runtime reference ใช้ `PAY-YYYYMMDD-NNNN` และ migrate ref seed รุ่นเก่าเมื่ออ่านผ่าน `usePayments()` · `amount` คือยอดของแต่ละรายการชำระ จึงมีหลายรายการและหลายยอดต่อ session ได้ · สถานะ paid/unpaid คำนวณจากรายการชำระล่าสุดและเวลาผ่อนผันผ่าน `getSessionPaymentStatus()` · อ่านผ่าน `getPayments()` / `paymentForSession()` · `payments.ts` ตรวจด้วย `isPaymentList` ตอนโหลด ถ้าไม่ผ่านจะ throw · Customer Web จำลองผลชำระผ่าน query และ `openBankApp()` ไม่ได้ต่อแอปธนาคารจริง | `payments` · รายการชำระใหม่จากฝั่ง Customer (`recordMockPayment()`) เก็บใน `autoparking:v1:payments` ต่อหน้ารายการ seed · อ้างอิง session ด้วย `sessionId` | Financial Overview, Dashboard, Customer Web |
| `banks/banks.json` | ธนาคารสำหรับ Mobile Banking 6 แห่งตามลำดับ 17.10: `KBANK` กสิกรไทย · `SCB` ไทยพาณิชย์ · `BBL` กรุงเทพ · `KTB` กรุงไทย · `BAY` กรุงศรี · `TTB` ทีทีบี (`id` + `name`) · อ่านผ่าน `getBanks()` | ไม่เก็บ (seed คงที่) | Customer Web |
| `audit/audit-logs.json` | ประวัติการใช้งาน 20 เคสตาม Figma 08 / 08.19 พร้อมข้อมูล drawer 08.2, 08.20–08.38 (`title`, `changes`, `extras`) · `audit.ts` ตรวจด้วย `isAuditLog` ตอนโหลด ถ้าไม่ผ่านจะ throw · ในไฟล์เป็นวันที่ตาม Figma (16–17 ต.ค. 2026 = `FIGMA_AUDIT_SEED`) แต่ `AUDIT_SEED` ที่แอปแสดงเลื่อนวันด้วย `shiftSeedDates()` ให้วันล่าสุดเป็นเมื่อวานของนาฬิกาจริง · ข้อความที่มีวันที่อยู่ในตัว (เช่น "11–17 ต.ค. 2026") ไม่เลื่อน | `audit` (ทุกครั้งที่เรียก `audit()`) · seed ไม่ถูกเขียนลง store แต่แสดงต่อท้ายรายการที่เก็บไว้ | Audit Logs |
| (ไม่มีไฟล์ `reports/*.json` แล้ว) | ตัวเลขสรุปของ 4 หน้า (Dashboard · Financial Overview · Activity Log · Parking Heat Map) **คำนวณจาก sessions/payments/ผัง ทั้งหมด** (seed กับรถสดนับเหมือนกัน) ตามนาฬิกา demo จึงตรงกับแถวในตารางและตรงกันข้ามหน้า · เกณฑ์ "ตรงตัวเลขเฟรม Figma" ถูกยกเลิก (PM สั่ง 18 พ.ย. 2026 เพื่อให้เป็น realtime จริง) · `reports.ts` เหลือเฉพาะชนิดข้อมูลและค่าคงที่ประเภทรถ | Dashboard, Financial Overview, Activity Log, Parking Heat Map |
| `settings/settings.json` | ชื่อสาขา (`branchName` "สาขาสยาม"), โลโก้สาขา (`branchLogo` เป็น data URL หรือ `null`), ราคาตั้งต้นต่อชั่วโมง (`pricePerHour` 20 บาท), ราคาแยกตามประเภทลานจอด (`pricePerHourByParkingLotType`, ค่าว่างใช้ราคาตั้งต้น), จำนวนช่องทั้งหมดแยกตามประเภทช่องจอด (`totalSlotsByType`), ชั่วโมงจอดฟรี (`freeParkingHours` ค่าเริ่มต้น 0), เวลาออกหลังชำระ (`exitGraceMinutes` 15 นาที), คิดค่าจอดใหม่เมื่อออกเกินเวลา (`recalcOvertime` เปิด) · `settings.ts` ตรวจ seed / ข้อมูลที่บันทึก · อัตราตามประเภทลานจอดอ่านผ่าน `getPricePerHourForParkingLotType(settings, id)` | `settings` · เก็บข้อมูลสาขา/ค่าจอดใน `autoparking:v1:settings`; `totalSlotsByType` อ่านรวมจาก store `slot-capacities` ที่แยกเก็บแล้ว | Login / Sidebar อ่านชื่อสาขา · Customer Web / Kiosk อ่านค่าจอดตั้งต้น · Settings อ่านและแก้ไขทั้งหมด; Layout ใช้จำนวนสูงสุดผ่าน API เดิมแล้ว ส่วนราคาแยกตามลานยังไม่ได้ใช้ใน Customer/Kiosk |
| `slot-capacities/slot-capacities.json` | จำนวนช่องสูงสุดต่อประเภท ตั้งต้น `{}` และเติมตาม seed usage เมื่อเปิด Layout/Settings · schema รับจำนวนเต็มตั้งแต่ 0 | `slot-capacities` · เก็บ configuration ต่อหลัง restart · migrate จาก `settings.totalSlotsByType` รุ่นเก่าผ่าน `store.ts` ก่อน reset · `settings.ts` ยังคง API `Settings.totalSlotsByType` ให้ทุกหน้าใช้เหมือนเดิม | Settings, Parking Layout |

กติกา:
- ใช้ตัวเลขชุดเดียวกับใน Figma (เช่น ทะเบียน `ผบ 9370`, ช่อง `B-07`, รายรับ `฿10,080`) จะเทียบหน้าจอกับเฟรมได้ง่าย
- หน้าห้าม import JSON ตรง ๆ และห้ามเรียก `localStorage` / `sessionStorage` เอง ให้เรียกผ่านฟังก์ชันกลาง (ข้อยกเว้นเดียวคือ `next-themes` ที่เขียน key `autoparking:v1:theme` เอง) วันที่มี backend จะแก้แค่ฟังก์ชันนั้น ส่วนหน้าไม่ต้องแตะ
- localStorage ผูกกับ browser และโดเมน · demo 3 ฝั่ง (Admin / Customer / Kiosk) ต้องเปิดใน browser เดียวกัน · `resetStore()` แบบสั่งเองล้างทุกโดเมนกลับ seed · เมื่อ server restart `syncBootId()` เก็บ `floors`, `slot-types`, `parking-lot-types`, `slot-capacities`, `users` ต่อ แต่ reset ข้อมูลสาขา/ค่าจอด, sessions, payments, audit, prefs และ demo อื่นตามเดิม · ย้ายจำนวนช่องรุ่นเก่าก่อน reset แม้เปิดหน้าอื่นก่อน Settings; ถ้าเขียน migration ไม่ได้ จะเก็บ Settings เก่าชั่วคราวและลองใหม่ใน boot sync ครั้งถัดไป · รายละเอียดใน [PARKING-RELIABILITY.md](./PARKING-RELIABILITY.md) · **ข้อจำกัด:** ใช้กับ `next start` process เดียว หลาย instance ยังมี boot id คนละค่า
- **Deploy บน Vercel:** ข้อมูลสาธิตเก็บใน localStorage ของแต่ละ browser จึงไม่ปนกันระหว่างผู้ใช้ · `BOOT_ID` ใช้ `VERCEL_DEPLOYMENT_ID` (รองลงมา `VERCEL_GIT_COMMIT_SHA`) ทุก instance ของ deployment เดียวกันจึงได้ id เดียวกัน และข้อมูลสาธิตของทุกคนรีเซ็ตเป็น seed **เฉพาะเมื่อ deploy ใหม่** (ไม่รีเซ็ตเมื่อ instance หลับ / ตื่นหรือมีหลาย instance) · ต้องเปิด "Automatically expose System Environment Variables" ในโปรเจกต์ Vercel (เปิดอยู่โดยปริยาย) ไม่เช่นนั้นจะกลับไปใช้ id สุ่มต่อ instance และเกิดการรีเซ็ตซ้ำ ๆ · **ข้อจำกัดที่ยอมรับ:** รายชื่อผู้ใช้ รหัสผ่านที่ตั้งใหม่ และตัวนับการล็อกอินผิด เก็บในหน่วยความจำของ instance เดียว บน Vercel ผู้ใช้ที่ admin เพิ่มใหม่หรือรหัสผ่านที่เปลี่ยนอาจใช้ไม่ได้บางครั้ง จึงควรสาธิตด้วยผู้ใช้ seed (superadmin / admin)
- **วันของข้อมูลตัวอย่างเลื่อนตามนาฬิกาเครื่อง (B-46):** ไฟล์ JSON ยังลงวันที่เดิม (วันสุดท้าย 18 พ.ย. 2026) แต่ตอนโหลด `src/db/clock/seed-shift.ts` เลื่อนวันที่ทุกแถวของ sessions / payments (รวมวันที่ใน `ref` `PAY-YYYYMMDD-NNNN`) ด้วยจำนวนวันเดียวกัน ให้วันสุดท้ายของข้อมูลตรงกับ "เมื่อวาน" ของเครื่อง จึงมีข้อมูลครบ 7 / 30 / 90 วันเสมอ (ขณะ test เลื่อน 0 วัน) · ค่านี้คำนวณครั้งเดียวตอนเริ่มโปรเซส ข้ามเที่ยงคืนต้อง **restart (และ build ใหม่ถ้าใช้ `next start`) ก่อนสาธิตทุกวัน** · ข้อมูลที่เก็บใน localStorage แล้วไม่ถูกเลื่อนซ้ำ (restart เซิร์ฟเวอร์ = reset ข้อมูลตามปกติ)
- **ข้อจำกัดหลายแท็บ:** localStorage ไม่ atomic ข้าม process ถ้าสองแท็บบันทึก sessions พร้อมกันภายใน < 10 ms จะเสียหนึ่งรายการโดยไม่มีข้อความ error (วัดจริงใน Chrome · ห่างกัน ≥ 25 ms ผ่านทุกครั้ง) ทุกการเขียน sessions / payments / audit จึงอ่านจาก storage ล่าสุดก่อนเขียน · ถ้า storage ถูกปิด (privacy mode) หน้าเปิดได้แต่ไม่ซิงก์ข้ามแท็บ
- **ขนาดข้อมูลใน localStorage:** หลังสร้างรถ 1 คัน sessions ≈ 369 KB · payments ≈ 185 KB รวมทั้ง origin ≈ 0.56 MB (โควต้า ~5 MB) รถหนึ่งคันพร้อมการชำระ ≈ 0.35 KB จึงต้องสร้างอีกหลายพันคันกว่าจะใกล้เต็ม · **audit เป็น store เดียวที่โตไม่จำกัด** จึงเก็บล่าสุด 1,000 รายการที่แอปเขียน (`AUDIT_MAX_STORED` ใน `src/db/audit/audit.ts` · ไม่รวม seed จาก Figma) ตัดรายการเก่าสุดเมื่อเกิน · ถ้า storage เต็ม `createStore` ตกไปใช้หน่วยความจำ
- **เวลาคำนวณรายงาน (วัด 18 พ.ย. 2026 ที่ 1,612 sessions / 1,594 payments · Vitest ใน Node):** Dashboard วันนี้ 0.7 ms · 30 วัน 2.1 ms · ช่วงกำหนดเอง 60 วัน 2.1 ms · การ์ดเปรียบเทียบ 60 วัน 1.7 ms · Activity (ค่าเริ่มต้น) 0.3 ms · 60 วัน + เรียง 1.7 ms · Heat Map 90 วัน 1.2 ms · Financial เดือน/ปี 2.0 ms · อ่าน sessions จาก storage 0.7 ms (เวลาโตเป็นเส้นตรงตามจำนวนแถว ราว 14 ms ที่ 10,000 sessions) จึงไม่ใช้ memo ในหน้ารายงาน
- ผังที่จอด: ฟังก์ชันที่คำนวณจากผัง (เช่น `slotCounts()` · `freeByType()` · `paymentRows()` · ตัวจัดอันดับ Heat Map) รับ `buildings` เป็น parameter และ client component ส่งค่าจาก `useParkingLayout()` เข้ามา · โมดูลฝั่ง server (`floors.ts` · `reports.ts` · `session-schema.ts` · `heat-map-model.ts` · `page.tsx`) ห้าม import `parking-layout-store.ts` เพราะเป็น client module
- ห้ามใส่ข้อมูลจริงของคน (ชื่อ, อีเมล, ทะเบียนจริง) ลงใน mock
- รูปตอนเข้าใช้ภาพตัวอย่างใน `public/mock/entry/` ห้ามใช้รูปรถจริงที่เห็นทะเบียน (โฟลเดอร์นี้ยังไม่มี และทุก session มี `entryImage` เป็น `null` ไปก่อน) · **Customer Web ไม่แสดงรูปตอนเข้า** (ยกเลิก 17.8 เมื่อ 9 พ.ย.) ฟิลด์นี้เหลือใช้ฝั่ง Admin เท่านั้น

---

## 9. Git และ Pull Request

- Branch: `feat/<route>-<เรื่อง>` เช่น `feat/activity-log-filters` · `fix/kiosk-exit-timer`
- มี PR template ที่ `.github/pull_request_template.md` (GitHub ใส่ให้อัตโนมัติ · กรอกเฟรม Figma · ภาพหน้าจอ · state ที่ยังไม่ทำ · checklist) · 1 PR = 1 เรื่อง · ผู้รีวิวขั้นต่ำ: อ๊อด (PM) + เจ้าของหน้า (ถ้าแก้ของคนอื่น)
- **ในคำอธิบาย PR ต้องมี:**
  - เลขเฟรม Figma ที่ทำ (เช่น `14, 14.1–14.4`)
  - ภาพหน้าจอจริงคู่กับเฟรม
  - state ที่ยังไม่ได้ทำ (ถ้ามี)
- ชนิด branch (`feat/` `fix/` `ui/` `refactor/` `docs/` `chore/`) และ PR ที่ต้องชี้ไป `dev` ดูใน [AGENTS.md](./AGENTS.md) ข้อ 5
- ก่อนเปิด PR: `npm run lint` ผ่าน (และ `npm test` ในเครื่องถ้ามีไฟล์ test ของตัวเอง) และเปิดหน้า Admin ทั้งธีมสว่างและมืดแล้วอ่านได้ทุกจุด

---

## 10. เรื่องที่ตัดสินแล้ว / ยังรอตัดสินใจ

PM (อ๊อด) เป็นผู้ตัดสิน ระหว่างนี้ให้ทำตาม Figma ปัจจุบัน

**ตัดสินแล้ว**

| เรื่อง | ข้อสรุป |
|---|---|
| สถานะรถ (session) | มีแค่ **จอดอยู่ / ออกแล้ว** ไม่มี "เกินเวลาออก" หรือ "ชำระซ้ำ" |
| Role | **Superadmin / Admin** (Owner ใช้ Superadmin · Admin, Management, Staff ใช้ Admin ตามสิทธิ์) |
| ธีม | สว่าง / มืด เท่านั้น |
| System Settings | Admin เข้าได้ตามสิทธิ์รายแท็บ |
| ไฟล์ส่งออก | Excel (.xlsx) ตามที่ออกแบบใน Figma |
| ชื่อแบรนด์ | **AUTO PARKING** (โดเมนตัวอย่างใน mock: `autoparking.co`) |
| เวลาออกหลังจ่าย (Grace period) | **15 นาที** ตรงกันทั้ง Settings (10.3), Kiosk (16.2–16.4) และ Customer (17.7) |
| เกินเวลาออก | ประตูไม่เปิดจนกว่าจะจ่ายส่วนที่เกิน · **คิดค่าจอดใหม่นับจากเวลาที่จ่ายครั้งล่าสุด** (เปิด / ปิดได้ใน Settings) |
| ทะเบียนซ้ำ / คล้ายกัน (ลูกค้า) | **ค้นด้วยทะเบียน + จังหวัดที่ตรงกัน** (17 / 17.1) จึงไม่มีหน้าเลือกรถและไม่แสดงรูป / เวลาเข้าของรถคันอื่น · ยกเลิก 17.8 เมื่อ 9 พ.ย. 2026 เพื่อความเป็นส่วนตัว (เดิม PM ตัดสินให้แสดงรูป จังหวัด เวลาเข้าของทุกคันที่ตรง) |
| วิธีชำระ (ลูกค้า) | **QR PromptPay** และ **Mobile Banking** · Kiosk ทางออกยังเป็น QR PromptPay อย่างเดียว |
| โลโก้ธนาคาร | ใช้ไอคอนทั้ง 6 แห่งจากไฟล์ที่ PM ส่งให้ (7 พ.ย. 2026) · การใช้งานจริงนอก demo อาจต้องขออนุญาตธนาคาร |
| Mobile Banking | การเปิดแอปธนาคารจากเว็บต้องผ่านผู้ให้บริการชำระเงิน ทีมทำแค่ frontend จึง **ใช้ mock ไปก่อน** |
| ระดับสิทธิ์ | **2 ระดับ: ไม่มีสิทธิ์ / แก้ไขได้** · เลิกใช้ "ดูได้" เมื่อ 6 พ.ย. 2026 · ใครเปิดหน้าได้ก็ใช้ทุกปุ่มในหน้านั้นได้ · ประวัติใน Audit Logs ที่เขียนว่า "ดูได้" คงไว้ตามเดิมเพราะเป็นเหตุการณ์ที่เกิดแล้ว |
| ความยาวรหัสผ่าน | **อย่างน้อย 8 ตัวอักษร** (Figma ปรับตามแล้ว ดู DESIGN-STYLE.md v2.2) |
| ล็อกการเข้าสู่ระบบ | ใส่รหัสผิดครบ **5 ครั้ง** ล็อก **15 นาที** (ตัวนับอยู่ในหน่วยความจำของ server) |
| user และสิทธิ์ | อยู่ในหน่วยความจำของ server ทับ seed `user.json` ที่คงที่ และมีสำเนาใน localStorage (store `users`) · restart แล้ว server กลับเป็น seed แต่หน้าแรกที่ browser เปิดจะส่งสำเนากลับให้ฟื้น (PM อนุมัติ 16 พ.ย. 2026 · server เชื่อรายชื่อที่ browser ส่ง) · demo stores รีเซ็ตเมื่อเปิดหน้าถัดไป ส่วน configuration ของผังยังอยู่ตามข้อ 8 |
| ไฟล์ test | `*.test.ts(x)` ไม่ commit (ต่างคนต่างเก็บในเครื่อง) · `vitest.config.mts` กับ `vitest.setup.ts` อยู่ใน repo |
| ตัวเลขของ seed / รายงาน | ตัวเลขสรุปของ Dashboard · Financial Overview · Activity Log · Parking Heat Map **คำนวณจาก sessions / payments / ผัง ทั้งหมด** (seed กับรถสดนับเหมือนกัน) จึงตรงกับแถวในตารางและตรงกันข้ามหน้า ไม่ใช่ตัวเลขตามเฟรม Figma (PM สั่ง 18 พ.ย. 2026 เพื่อให้เป็น realtime จริง · ดูข้อ 8) · ข้อมูลตัวอย่างมี 2 ชุด: seed ยุค Figma (16 พ.ย. 2026 · sessions 48 + customer 22 + payments 52 · ยังคงไว้ตามเดิม) และประวัติ 2 เดือน (18 ก.ย. – 18 พ.ย. 2026 · รถ 1,542 คัน + การชำระ) |
| สิทธิ์ System Settings | 3 สิทธิ์ตาม 3 แท็บ (ข้อมูลสาขา · ประเภทช่องจอด · ค่าจอด) · ประเภทลานจอดอยู่ในแท็บประเภทช่องจอดและไม่มีสิทธิ์แยก · PM อนุญาตการซ่อนแท็บ "ประเภทลานจอด" ของ branch `feat/parking-layout-developer-tools` เมื่อ 16 พ.ย. 2026 จึงถอนสิทธิ์ `settings.parking-lot-types` ที่เพิ่มใน PR #70 |
| ผังที่จอด | ผังที่แก้ในหน้า Parking Layout เป็นข้อมูลตัวเดียว (store `floors`) ที่ทุกหน้าอ่าน · ข้อมูลความร้อนของ Heat Map เป็นของชั้น B1 เท่านั้น |
| Realtime Demo — ความหมาย | หลายแท็บใน browser เดียวกัน (โดเมนเดียว ห้าม Private / Incognito) อัปเดตทันทีเมื่อ localStorage เปลี่ยน · ข้ามอุปกรณ์เป็นงานช่วง backend |
| แผน Realtime Demo ของรายงาน (D1) | **ทำแล้ว (Phase 4 และงานแทรกก่อน Phase 6):** ทุกหน้ารายงานคำนวณจากข้อมูลจริง ไม่มี fixture (ทาง A เดิมที่ใช้ fixture เป็นฐานถูกยกเลิก) · ข้อจำกัดที่ยังอยู่: B-46 ข้อมูลตัวอย่างจบวันที่ 18 พ.ย. ขณะนาฬิกาเดินต่อ · ข้อ 7.2 ของ PLAN มีผลทดสอบหลายแท็บ |
| สถานะช่อง / การรวมข้อมูล | ช่อง "ไม่ว่าง" คำนวณจากรถที่จอดอยู่ใน sessions (ไม่มี `occupySlot/releaseSlot` และไม่เขียนผังตอนรถเข้า/ออก); Dev แก้ Mock Override ใน draft แล้ว Save เอง การ Save ทั้งสองโหมดใช้ three-way merge เพื่อคง field ของอีกแท็บที่ไม่ได้แก้ |
| เวลา | หน้ารายงาน · Kiosk · Customer ใช้นาฬิกา demo (`useDemoNow()` · เวลาจริงของเครื่อง) ส่วน sessions / payments seed เลื่อนวันตอนโหลดให้วันสุดท้ายของข้อมูล = เมื่อวาน (`seed-shift.ts` · B-46) และ `SEED_NOW` = สิ้นวันนั้น · audit seed มีการเลื่อนวันของตัวเอง |
| Kiosk ทางเข้า / ทางออก | ทางเข้าเป็นหน้าตัวอย่าง 3 สถานะด้วย pagination (ไม่สร้าง session · SKT-cloud · PM อนุญาตเมื่อ 18 พ.ย. 2026) · ทางออกแบ่ง 3 ขั้นด้วย `?step=edit|saved` · ทางออกเลือกรถที่ยังจอดอยู่ ปรับเวลาเข้า/ออก คำนวณยอดจาก Settings จ่าย QR แบบ mock เมื่อจำเป็น แล้วบันทึก `exitAt` · พื้นที่กล้องเว้นไว้ใส่ภาพ |
| Realtime Demo — Kiosk (D4 D5 D8) | ทางเข้าและทางออกเป็น flow จำลองที่บันทึก session / payment ลง store · พื้นที่กล้องเว้นไว้ใส่ภาพ · ไม่มีปุ่มหรือ URL สำหรับเปิดโหมดตัวอย่างแบบเดิม |
| Restart ที่ทำแล้ว | `BootSync` ตรวจ boot ID ตอน mount และ **ซ้ำทุก 5 วินาทีขณะแท็บมองเห็น + ทันทีเมื่อแท็บกลับมาแสดง (`visibilitychange`)** · ถ้า ID ต่างจากที่หน้านี้เห็นครั้งแรก (เก็บในหน่วยความจำ ไม่ใช่ localStorage จึงไม่ reload วนเมื่อ storage ถูกบล็อก) → reset + ส่งรายชื่อ users คืน server + `location.reload()` เต็มหน้า ไม่มี Toast · server ดับ/ช้า → ไม่ทำอะไร ลองซ้ำที่ 5 วินาทีหนึ่งครั้ง แล้วถอยจังหวะ 10 → 20 → 40 → 60 วินาที · แท็บที่ซ่อนอยู่ไม่ถามเอง แต่ store ของมันรีเซ็ตตามผ่าน `storage` event และ reload ตอนถูกแสดง · restart ที่ server กลับมาภายในไม่กี่วินาที แท็บที่เห็นอยู่ reload ภายในราว 6–10 วินาที ถ้า server ดับนานกว่านั้นอาจนานถึง 60 วินาที · เก็บ floors, slot-types, parking-lot-types, slot-capacities และ reset demo อื่นตามข้อ 8 |

**ยังรอตัดสินใจ**

| เรื่อง | รอ |
|---|---|
| ผู้ให้บริการชำระเงินจริง (payment gateway) สำหรับ Mobile Banking | ช่วงทำ backend |

---

## 11. แผนงานและกำหนดส่ง

ตารางนี้เป็น **กำหนดเดิม** ถึง 15 พ.ย. 2026 ไม่ใช่สถานะงานล่าสุดหรือหลักฐานว่า deploy/UAT แล้ว ความคืบหน้าปัจจุบันให้ยึดโค้ดและข้อ 6

รายละเอียดและงานย่อยของแต่ละหน้าอยู่ใน ClickUp (space **Auto_Parking**) ใช้ tag ชื่อคนกรองงานของตัวเอง

| ช่วง | วันที่ | สิ่งที่ต้องเสร็จ |
|---|---|---|
| Setup Library / Node · วาง Layout | 2 – 6 พ.ย. | repo, globals.css, `cn()`, layout ทุกกลุ่ม, `components/tailgrids/core`, `sidebarmenu.tsx` |
| Page | 5 – 12 พ.ย. | ทุกหน้าตามข้อ 6 · **12 พ.ย. ทุกหน้าเปิด PR แล้ว** |
| Testing | 12 – 14 พ.ย. | Unit, Integration, UAT (เทียบ Figma, ทดสอบสิทธิ์, ธีมมืด, มือถือ) |
| Deployment | 13 – 15 พ.ย. | merge, build, deploy demo, อัปเดตเอกสาร · **ส่งงาน 15 พ.ย. 2026** |
# Dashboard-financial
