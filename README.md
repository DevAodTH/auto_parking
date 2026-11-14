# AUTO PARKING — Frontend

ระบบจัดการที่จอดรถ ชื่อแบรนด์ **AUTO PARKING** (ไฟล์ Figma ยังชื่อ ParkPlan แต่ทุกหน้าจอเปลี่ยนเป็น AUTO PARKING แล้ว)
ใช้กล้องอ่านป้ายทะเบียนแทนบัตรจอด มี 3 ฝั่ง:

| ฝั่ง | ผู้ใช้ | อุปกรณ์ |
|---|---|---|
| **Admin Web** | เจ้าหน้าที่ / ผู้ดูแลระบบ | Desktop (ออกแบบที่ 1440px) |
| **Customer Web** | ลูกค้าที่มาจอด (สแกน QR → กรอกทะเบียน + เลือกจังหวัด → ตรวจสอบ → จ่ายด้วย QR PromptPay หรือ Mobile Banking) | มือถือ (ออกแบบที่ 390px) |
| **Kiosk** | จอที่ทางเข้า / ทางออก | จอแนวนอน 1920×1080 · แนวตั้ง 1080×1920 · 5:4 1280×1024 |

> **ขอบเขตตอนนี้: หน้าบ้านอย่างเดียว** ยังไม่มี backend ข้อมูลทั้งหมดเป็น mock (JSON ใน `src/db/`)
>
> อัปเดตล่าสุด **9 พ.ย. 2026** · กำหนดส่ง **15 พ.ย. 2026** · แผนงานอยู่ใน ClickUp (space **Auto_Parking**)

**อัปเดตรอบนี้ (9 พ.ย.)**
- **Customer Web ค้นด้วย ทะเบียน + จังหวัด (Figma ปรับแล้ว · โค้ดยังไม่ปรับ):** ช่องค้นหามี 2 ช่อง "ทะเบียนรถ" และ "จังหวัด" (dropdown พิมพ์ค้นหาได้ · เฟรม 17 / 17.1 / 17.2 และ state ใหม่ 17.14 ค้นหาในรายการ · 17.15 ไม่พบจังหวัด) · **ยกเลิกเฟรม 17.8 (เลือกรถจากรูปตอนเข้า)** เพราะเปิดเผยรูปและเวลาเข้าของรถคันอื่น ขัดกับเรื่องความเป็นส่วนตัว · Customer Web ไม่แสดงรูปตอนเข้าอีก · ดูรายละเอียดข้อ 6.12
- **แผนระบบ Realtime Demo:** [PLAN-REALTIME-DEMO.md](./PLAN-REALTIME-DEMO.md) (Kiosk ขาเข้า / ขาออกมีปุ่มจำลองให้กรอกทะเบียน จังหวัด ประเภทรถ ช่องจอด · ทุกหน้าอัปเดตทันทีในหลายแท็บของ browser เดียว · restart server แล้วกลับเป็น seed) · PM ตัดสินครบ D1–D8 แล้ว (ข้อ 10) · Phase 0 เสร็จ ยังไม่เริ่ม Phase 1
- **เทียบ Figma รอบแรก (9 พ.ย.):** หน้า Admin ส่วนใหญ่ตรง Figma · Kiosk ทั้งสองจอและ Parking Layout โหมดแก้ไขต่างมาก · ผลอยู่ใน [PLAN-REALTIME-DEMO.md](./PLAN-REALTIME-DEMO.md) ข้อ 8.2 และหมายเหตุท้ายแต่ละหัวข้อในข้อ 6
- **PR template:** `.github/pull_request_template.md` (GitHub ใส่ให้ทุก PR อัตโนมัติ)
- **ทุกหน้า Admin ทำครบแล้ว:** Dashboard · Financial Overview · Activity Log · Parking Heat Map · Parking Layout (โหมดดูและโหมดแก้ไข) · System Settings 4 แท็บ · Export Excel ของทุกหน้าเรียก Server Action ที่เช็กสิทธิ์ แล้วลง Audit Logs เป็น "ส่งออก"
- **Customer Web กับ Kiosk ใช้ข้อมูลชุดเดียวกัน:** Kiosk ทางเข้า / ทางออกทำแล้ว (component เดียวกัน `kiosk-gate-view.tsx`) สร้าง session และรายการชำระลง localStorage ผ่าน store `sessions` · `payments` · ลูกค้าจ่ายเว็บแล้ว Kiosk เห็น และฝั่ง Admin (Financial / Activity Log / Dashboard) เห็นรายการเดียวกัน
- **ผังที่จอดที่แก้ได้ เป็นข้อมูลตัวเดียวที่ทุกหน้าอ่าน:** ผังที่กดบันทึกจากหน้า Parking Layout เก็บใน store `floors` (`parking-layout-store.ts`) · Dashboard · Heat Map · Settings (ตัวนับช่องที่ใช้อยู่) · Financial Overview (ประเภทช่อง) · Kiosk · `/pay` อ่านผังที่แก้ผ่าน `useParkingLayout()` · ฟังก์ชันคำนวณรับ `buildings` เป็น parameter ไม่ import store เอง
- **ตัวเลขที่เปลี่ยน:** การ์ด "ว่างแยกตามประเภท" บน Dashboard คำนวณจากผังแล้ว จึงเป็น 24/51 · 2/6 · 1/2 · 1/4 (เดิมเป็น fixture ตาม Figma 24/50 · 2/6 · 1/2 · 1/3) · Heat Map มีข้อมูลความร้อนของชั้น B1 เท่านั้น (เป็น seed ของ B1) ชั้นอื่นแสดง "ชั้นนี้ยังไม่มีช่องจอด" และช่องที่เพิ่มใหม่ในชั้น B1 แสดง 0
- **store ใหม่:** `sessions` · `payments` · `slot-types` · `parking-lot-types` · `floors` (เดิมมี `audit` · `settings` · `prefs`) · sessions ยอมรับช่องที่อยู่ในผังที่แก้หรือใน seed ดังนั้นการลบช่องไม่ทำให้ sessions ถูก reset
- **System Settings:** ประเภทช่องจอดจัดการได้ (ช่องที่ใช้อยู่คำนวณจากผังที่แก้, จำนวนช่องทั้งหมดกำหนดได้ใน Settings) · ชื่อและโลโก้สาขา · ค่าจอดแยกตามประเภทลานจอด · ชั่วโมงจอดฟรี

**รอบก่อน (6 พ.ย.)**
- **สิทธิ์เหลือ 2 ระดับ:** ไม่มีสิทธิ์ / แก้ไขได้ (เลิกใช้ "ดูได้" · ลบเฟรม 08.3 และ 10.25)
- **System Settings:** มี 4 แท็บ · กำหนดชั่วโมงจอดฟรีต่อการเข้าจอดหนึ่งครั้ง (ค่าเริ่มต้น 0 ชั่วโมง) และใช้คำนวณยอด Customer โดยชั่วโมงฟรีไม่เริ่มใหม่หลังชำระ
- **ค่าจอด:** ตั้งราคาต่อชั่วโมงแยกตามประเภทลานจอดได้ · ถ้าเว้นว่างจะใช้ราคาตั้งต้นส่วนกลาง (เริ่มต้น 20 บาท/ชม. ทุกประเภท)
- **รหัสผ่าน:** อย่างน้อย 8 ตัวอักษร (Figma แก้ตามแล้ว) · ทุกช่องรหัสผ่านมีปุ่มแสดง / ซ่อน (`PasswordInput`)
- **Audit Logs:** ปฏิทินกำหนดช่วงเอง · drawer รายละเอียด · Export Excel · seed แสดงใน 7 วันล่าสุดเสมอ
- **Mobile Banking (Figma):** เพิ่ม 17.12 ไม่สำเร็จ / ยกเลิก และ 17.13 หมดเวลา · ใช้ไอคอนธนาคารครบทั้ง 6 แห่งจากไฟล์ที่ PM ส่งให้
- **ข้อมูล:** seed ทุกหน้าเป็น JSON ใน `src/db/` (ข้อ 8) · restart server แล้ว localStorage ของ browser กลับเป็น seed ด้วย

**รอบก่อน (3 พ.ย.) · Customer Web**
- ~~**ทะเบียนซ้ำ / คล้ายกัน:** แสดงรายการพร้อมรูปตอนเข้าให้เลือก (เฟรม 17.8)~~ **ยกเลิกเมื่อ 9 พ.ย.** (ดูอัปเดตรอบนี้)
- **วิธีชำระ:** เพิ่มหน้าเลือก **QR PromptPay / Mobile Banking** และหน้ารอยืนยันในแอปธนาคาร (17.9–17.11)
- Design System เพิ่ม component: ~~Plate Match Card · Entry Snapshot~~ (เลิกใช้ 9 พ.ย.) · Payment Method Option · Bank Option · Radio
- ตัดสินแล้ว: ใช้ไฟล์โลโก้ธนาคารตามที่ PM ส่งให้ · Mobile Banking ใช้ mock (ข้อ 10) · ~~แสดงรูป จังหวัด และเวลาเข้าของทุกคันที่ตรง~~ (ยกเลิก 9 พ.ย. เพื่อความเป็นส่วนตัว)

**รอบก่อนหน้านั้น (2 พ.ย.)**
- ธีมเหลือ **สว่าง / มืด** (ไม่มี "ตามระบบ")
- System Settings ให้ Admin เข้าได้ **ตามสิทธิ์รายแท็บ** (ไม่ได้เป็นของ Superadmin อย่างเดียวแล้ว)
- Dashboard: ตารางความเคลื่อนไหวล่าสุดแยก **เวลาเข้า / เวลาออก** มีกรณี "ยังไม่ออก" และแบ่งหน้าละ 10 แถว
- Parking Heat Map มี **Export Excel**
- Audit Logs มีการกระทำ **ออกจากระบบ / ส่งออก** และลิ้นชักรายละเอียดครบทุกเคส
- เพิ่ม `cn()` ใน `src/utils/` ทุก component ต้องใช้ (ดู DESIGN-STYLE.md ข้อ 1.1)
- ตัดสินแล้ว: สถานะรถมี 2 ค่า · Role มี Superadmin / Admin · ชื่อแบรนด์ AUTO PARKING · เวลาออกหลังจ่าย 15 นาที · เกินเวลาคิดค่าจอดใหม่นับจากเวลาจ่ายครั้งล่าสุด (ข้อ 10)
- Figma เพิ่มหน้า 404 (07.10), Settings มุมมอง Admin ที่มีสิทธิ์ไม่ครบแท็บ (10.26 · เฟรม 10.25 "ดูได้" ลบออกแล้ว) และสวิตช์คิดค่าจอดใหม่ใน 10.3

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
npm run start      # รันเวอร์ชันที่ build แล้ว (ต้อง npm run build ก่อน) http://localhost:3000
npm run lint       # ตรวจโค้ดด้วย ESLint
npm test           # รัน test ทั้งหมดครั้งเดียว (Vitest) · npm run test:watch = โหมด watch
```

> `npx tsc --noEmit` ครั้งแรกหลัง clone อาจฟ้อง `Cannot find name 'PageProps'` / `'LayoutProps'` เพราะชนิดนี้ Next.js เป็นผู้สร้าง · รัน `npx next typegen` (หรือ `npm run build`) หนึ่งครั้งก่อน แล้ว `tsc` จะผ่าน

> ไฟล์ test (`*.test.ts` / `*.test.tsx`) **ไม่ขึ้น repo** (อยู่ใน `.gitignore`) แต่ละคนเขียนและรันในเครื่องตัวเอง · clone ใหม่แล้วยังไม่มี test `npm test` ก็ยังผ่าน

หน้าเริ่มต้นที่ควรลองเปิด:

| URL | หน้า |
|---|---|
| `/login` | เข้าสู่ระบบ · บัญชี demo: `superadmin` / `pass` (Superadmin แก้ไขได้ทุกหน้า) · `admin` / `pass` (Admin แก้ไขได้ทุกหน้า ยกเว้น Users) · seed อยู่ใน `src/db/user/` |
| `/dashboard` | หน้าแรกหลัง login |
| `/pay` | เว็บลูกค้า (เปิดด้วยมือถือหรือ DevTools โหมดมือถือ) |
| `/kiosk/entry` · `/kiosk/exit` | จอ Kiosk (เปิดเต็มจอ · รองรับ 1920×1080, 1080×1920 และ 1280×1024) |
| `/kiosk/entry?demo=1` · `/kiosk/exit?demo=1` | โหมดจำลองสำหรับเดโม (มีปุ่มจำลอง · หน้าปกติไม่มี) · เปิดทุกหน้าใน browser เดียวกันและโดเมนเดียวกัน ห้ามใช้ Private / Incognito คนละหน้าต่าง · แผนระบบ realtime อยู่ใน [PLAN-REALTIME-DEMO.md](./PLAN-REALTIME-DEMO.md) |

---

## 2. Tech stack

| ส่วน | ใช้ |
|---|---|
| Framework | Next.js (App Router) + TypeScript |
| Styling | Tailwind CSS + token ตาม [DESIGN-STYLE.md](./DESIGN-STYLE.md) |
| UI components | TailGrids (ติดตั้งผ่าน `tailgrids.config.json` แล้วเก็บไว้ใน `src/components/tailgrids/core/`) ปรับสีและขนาดให้ตรง Figma ก่อนใช้ |
| ไอคอน | lucide-react (import ตรง ไม่ต้องห่อเป็น component) |
| ผังที่จอด | SVG วาดด้วย React (`parking-layout/_components/floor-map-view.tsx`) · `fabric` ยังอยู่ใน `package.json` แต่ยังไม่มีโค้ดเรียกใช้ |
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
│  │  │  ├─ settings/             # แท็บ: branch · slot-types · fees (สิทธิ์แยกรายแท็บ)
│  │  │  └─ users/                # User & Permissions
│  │  │
│  │  ├─ (auth)/                  # login · forgot-password · set-password
│  │  │  ├─ layout.tsx            # โครงหน้า auth (BrandPanel ซ้าย + ฟอร์มขวา)
│  │  │  └─ _components/          # brand-panel · branch-name
│  │  ├─ (customer)/
│  │  │  └─ pay/                  # layout.tsx (ธีมสว่าง) · page.tsx (ค้นทะเบียน) · _components/pay-search-view.tsx · pay-checkout-view.tsx · pay-session-checkout-view.tsx
│  │  │     └─ [sessionId]/       # checkout ใช้ sessionId สุ่ม
│  │  └─ kiosk/                   # layout.tsx (ธีมสว่าง) · entry/ · exit/ · _components/kiosk-gate-view.tsx (ใช้ร่วมกันทั้งทางเข้าและทางออก)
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
│  │  ├─ store.ts                 # ชั้นกลางของ localStorage (createStore / resetStore) · ใช้โดย audit · settings · prefs · sessions · payments · slot-types · floors
│  │  ├─ settings/                # settings.ts · settings.json
│  │  ├─ prefs/                   # prefs.ts (ธีมของแต่ละบัญชี)
│  │  ├─ user/                    # users.ts (type + getUsers / getUserById / findUserByIdentifier)
│  │  │                           # user-store.ts (ข้อมูลใน memory ฝั่ง server · import user.json ที่เดียว)
│  │  │                           # user-actions.ts (createUser / updateUser / deleteUser) · access.ts · validation.ts
│  │  │                           # user.json · credentials.json (รหัสผ่าน demo, ฝั่ง server เท่านั้น)
│  │  ├─ auth/                    # auth.ts (getCurrentUser, requirePage, getPasswordSetter)
│  │  │                           # auth-actions.ts (login, logout, requestPasswordReset, setPassword, changePassword)
│  │  │                           # login-attempts.ts · audit-info.ts · password-rules.ts · password-store.ts
│  │  ├─ audit/                   # audit.ts (audit() + Audit Log ใน store) · audit-logs.json · audit-actions.ts (exportAuditInfo)
│  │  ├─ boot/                    # boot.ts (BOOT_ID ฝั่ง server เท่านั้น) · boot-actions.ts (getBootId)
│  │  ├─ floors/                  # floors.ts · floors.json (อาคาร / ชั้น / ช่องจอด · seed) · helper findFloor / slotOf / hasSlot
│  │  │                           # parking-layout-store.ts (ผังที่แก้จาก Parking Layout · useParkingLayout / getParkingLayout / saveParkingLayout)
│  │  ├─ slot-types/              # slot-types.ts · slot-types.json · slot-types-store.ts (useSlotTypes)
│  │  ├─ sessions/                # sessions.ts · session-schema.ts · sessions.json (รถเข้า–ออก · seed) · sessions-store.ts (useSessions / createSession / updateSession)
│  │  ├─ customer/                # customer.ts · customer-sessions.json (mock Customer แยกจาก session หลัก) · customer-store.ts (useCustomerSessions รวม seed Customer กับ sessions ที่เก็บไว้)
│  │  ├─ payments/                # payments.ts · payments.json (seed) · payments-store.ts (usePayments · recordMockPayment)
│  │  ├─ banks/                   # banks.ts · banks.json
│  │  └─ reports/                 # reports.ts · activity.json · dashboard.json · financial.json · heat-map.json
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
- `not-found.tsx` ที่ root รับทุก URL ที่ไม่มีอยู่ ถ้าหน้าแบบ `[sessionId]` หาข้อมูลไม่เจอ ให้เรียก `notFound()` จาก `next/navigation` ใน `page.tsx` แทนการเขียนหน้า "ไม่พบ" เอง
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
| `/settings/*` | System Settings (สิทธิ์รายแท็บ) | [10](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=59-13184) · [10.26 มุมมอง Admin](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=396-50004) | ต้น |
| `/pay/*` | Customer Web | [17](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=233-43072) · [17.14–17.15 เลือกจังหวัด](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=655-52345) · [17.9–17.13 วิธีชำระ](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=437-50236) | ต้น |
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

> ลิงก์ทุกอันเปิดไปที่เฟรมใน Figma โดยตรง · ☑ = ทำแล้ว · ☐ = ยังไม่ได้ทำ · ข้อที่ทำไปบางส่วนยังเป็น ☐ และมีหมายเหตุสั้น ๆ ว่าทำอะไรแล้ว ขาดอะไร (สรุปจากเฟรม)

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
  - **System Settings มี 4 แท็บ:** ข้อมูลสาขา · ประเภทช่องจอด · ประเภทลานจอด · ค่าจอดและการชำระเงิน (แยกสิทธิ์ทีละแท็บ · ในหน้า User & Permissions มีแถวย่อย 4 แถว · เฟรม 07.4 ใน Figma ต้องเพิ่มแถว "ประเภทลานจอด")
  - ส่วนเนื้อหาของ drawer ต้อง scroll ได้ (รายการสิทธิ์ยาวเกินจอแล้ว)
  - ปุ่มลัด "แก้ไขได้ทุกหน้า" / "ล้างทั้งหมด"
- ☑ ลบผู้ใช้ (ยืนยัน → ลบถาวร → แสดง toast)
- ☑ Admin ที่เข้าหน้านี้ต้องไปหน้า 403
- ☑ ทุกการเปลี่ยนแปลงบันทึกลง Audit Logs
- mock: การเพิ่ม / แก้ไข / ลบผู้ใช้เก็บในหน่วยความจำของ server · restart server แล้วรายชื่อและสิทธิ์กลับเป็นค่าใน `user.json` และข้อมูลใน localStorage ของแต่ละ browser กลับเป็น seed ด้วยเมื่อเปิดหน้าครั้งถัดไป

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
  - เรียกจาก: login · logout · Users · เปลี่ยนรหัสผ่าน · Settings ทั้ง 4 แท็บ · Parking Layout (ตอนกดบันทึก) · Kiosk (บันทึกเวลาเข้า / ออก) · Customer Web (ชำระค่าจอด)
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
- ☑ ความเคลื่อนไหวล่าสุด (ข้อมูลวันนี้ 1 แถว = 1 รายการจอด เรียงตามการเคลื่อนไหวล่าสุด):
  - คอลัมน์: เวลาเข้า · เวลาออก · เหตุการณ์ · ทะเบียน · ประเภทรถ · ช่องจอด · ค่าจอด
  - รถที่ยังจอดอยู่: เวลาออก = "ยังไม่ออก" · ค่าจอด = "ยังไม่ชำระ" (สีจาง)
  - แบ่งหน้าละ 10 แถว "แสดง 1–10 จาก 190" (เฟรม 12 และ 12.35) + ลิงก์ไป Activity Log
- ☑ **Date Range Picker เป็น component กลาง** (`tailgrids/core/date-range-picker.tsx`) ใช้ใน Dashboard · Activity Log · Audit Logs
- seed: `reports/dashboard.json` · `sessions/sessions.json` · `floors/floors.json` (อ่านผ่าน store `floors`) · `payments/payments.json` · Pagination กลางอยู่ที่ `tailgrids/core/pagination.tsx`
- หมายเหตุ: `getFreeByType()` และ `freeByType` ใน `dashboard.json` ไม่มีหน้าไหนเรียกแล้ว (เก็บไว้เป็นบันทึกตัวเลขตาม Figma)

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
- seed: `reports/financial.json` · `payments/payments.json` · `sessions/sessions.json` · `floors/floors.json` · รายการชำระที่ลูกค้าจ่ายระหว่างใช้งานอยู่ใน store `payments`

> **เทียบ Figma (9 พ.ย.):** เฟรม 13 โครงตรง · ต่างที่แกน Y ของกราฟรายรับ (฿1.6k / 1.2k / 800 / 400 เทียบ ฿1.5k / 1k / 500) · การ์ดกราฟสูง 514 เทียบ 480px · ตัวเลือกวันที่กว้าง 215 เทียบ 170px · ตัวแบ่งหน้า 5 ปุ่ม → B-24, B-25 ใน [PLAN-REALTIME-DEMO.md](./PLAN-REALTIME-DEMO.md)

### 6.8 Parking Layout — ริว

เฟรม: [01 โหมดดู](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=16-3034) · [01.1 popover](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=7-158) · [01.2 ตัวกรอง](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=16-3776) · [01.3 กรองแล้ว](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=16-4596) · [01.4 เลือกชั้น](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=16-5381) · [01.5 ชั้นว่าง](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=19-6742) · [02 โหมดแก้ไข](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=16-6185) · [02.1 เลือกประเภท](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=10-744) · [02.2 วางเป็นแถว](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=16-7117) · [03 ตั้งค่าช่อง](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=11-1402) · [04 เพิ่มชั้น](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=12-2051) · [05 empty state](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=12-3024) · [06 states ประกอบ](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=13-2950)

**โหมดดู**
- ☑ เลือกอาคาร / ชั้น (dropdown)
- ☑ ตัวกรองประเภท + สถานะ (เลือกแล้วกดนำไปใช้)
- ☐ คลิกช่องเพื่อเปิด popover (เลขช่อง, ประเภท, สถานะ) · ตอนนี้ hover ที่ช่องแสดงชื่อช่อง และแผงขวาแสดงรายละเอียดของชั้น · ยังไม่ได้เทียบกับเฟรม 01.1
- ☑ แผงขวา:
  - ภาพรวมชั้น
  - อัตราการใช้งาน
  - ช่องว่างแยกประเภท
  - สัญลักษณ์สถานะ
  - แท็บรายการช่องจอด (ค้นหาเลขช่อง · คลิกแถวเพื่อไฮไลต์บนผัง)
  - แท็บกิจกรรมล่าสุด
- ☑ ซูม − / + / รีเซ็ต 100% / เต็มจอ (50%–200%)

**โหมดแก้ไข**
- ☑ แถบเครื่องมือ:
  - วางวัตถุ: ช่องจอด, วางเป็นแถว, ทางเข้า, ทางออก, ประตูคนเดิน, ลูกศร, เสา, ลิฟต์, บันได
  - จัดการวัตถุ: เลือก, เลื่อนผัง, หมุน 90°, จัดแนวเข้ากริด, คัดลอก, วางสำเนา, ลบ
  - ย้อนกลับ / ทำซ้ำ
  - แสดงกริด / ยึดเข้ากริด (1 ช่องตาราง = 0.5 × 0.5 ม.)
- ☑ วางเป็นแถว: ประเภท + Prefix + เลขเริ่ม + จำนวน + ทิศทาง → แสดงตัวอย่างเลขช่องก่อนวาง
- ☑ แผงตั้งค่าช่อง:
  - เลขช่อง (เตือนเมื่อซ้ำในชั้นเดียวกัน)
  - ประเภท (ประเภทที่เพิ่มใน Settings เลือกได้)
  - ขนาด
  - หมุน 90° / 45°
  - ปิดใช้งาน / ซ่อมบำรุง
  - ลบ (มีกล่องยืนยัน) / ทำสำเนา
- ☐ เพิ่มชั้น: ชื่อชั้น, ลำดับชั้น, ความกว้าง / ความยาวพื้นที่ (ม.) ทำแล้ว · ที่ยังขาดคืออัปโหลดแปลน (PNG / JPG / PDF ≤ 10 MB)
- ☑ แถบ "มีการแก้ไขที่ยังไม่บันทึก N รายการ" + ย้อนกลับทั้งหมด + บันทึก (ลง Audit Logs ตอนกดบันทึกเท่านั้น) · เตือนก่อนปิด / refresh หน้า และมี dialog "ออกโดยไม่บันทึก" เมื่อสลับกลับโหมดดู
- ☑ สถานะ ว่าง / ไม่ว่าง มาจากเซนเซอร์เท่านั้น ตั้งเองไม่ได้
- ☑ ผังที่บันทึกเก็บใน store `floors` (`parking-layout-store.ts`) และทุกหน้าที่ใช้ผังอ่านจากที่นี่ (ดูข้อ 8) · ผังที่บันทึกต้องผ่านตัวตรวจ: ช่องต้องอยู่ในขอบเขตของชั้น ขนาด > 0 และชนิดช่องเป็นข้อความที่ไม่ว่าง
- ☐ Heat Map ไม่ได้ใช้ `FloorMapView` ของหน้านี้ · Heat Map วาดเองใน `heat-map-canvas.tsx`
- seed: `floors/floors.json` · `slot-types/slot-types.json` · store: `floors` · `slot-types`

> **เทียบ Figma (9 พ.ย.):** โหมดดู (01) ต่างที่ขอบหน้า 24 เทียบ 16px ทำให้ผังเล็กลง (750 เทียบ 774px) และแผงขวาเลื่อนได้ทั้ง 63 ช่องโดยไม่มีข้อความท้าย "แสดง 5 จาก 63 ช่อง · คลิกแถวเพื่อไฮไลต์บนผัง" · โหมดแก้ไข (02) ต่างที่ปุ่ม "บันทึก" ตัดลงบรรทัดที่สอง · เครื่องมือวางทางเข้า / ทางออกแยก 2 ปุ่ม (Figma ปุ่มเดียว) · เส้นกริดมองไม่เห็น · ข้อความ "1 ช่องตาราง = 0.5 × 0.5 ม." ที่ Figma ไม่มี · แท็บเริ่มต้นของแผงขวา (Figma: "กิจกรรมล่าสุด") → B-27–B-29 ใน [PLAN-REALTIME-DEMO.md](./PLAN-REALTIME-DEMO.md)

### 6.9 Activity Log — ฟ่า

เฟรม: [14 หลัก](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=103-16043) · [14.1 วันที่](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=109-16362) · [14.2 เวลา](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=109-17301) · [14.3 ประเภทรถ](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=109-18090) · [14.5–14.8 ค้นทะเบียน](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=109-20414) · [14.9 ตามวัน](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=109-24597) · [14.10 Export](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=109-25730) · [14.11–14.13 ปฏิทิน](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=114-20142) · [Components · Activity Log](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=103-15981)

- ☑ ตัวกรอง: วันที่เริ่ม–สิ้นสุด · เวลาเริ่ม–สิ้นสุด · ประเภทรถ · ทะเบียน → ปุ่มค้นหา / ล้าง (ค่าเริ่มต้น 7 วันล่าสุด)
- ☑ KPI: รถเข้า · รถออก · จอดอยู่ตอนนี้ · เวลาจอดเฉลี่ย
- ☑ ช่วงเวลาหนาแน่น (ตารางสี วัน × ชั่วโมง)
- ☑ กราฟประเภทรถตามช่วงเวลา (สลับตามชั่วโมง / ตามวัน) + ตารางสรุปตามประเภท
- ☑ ตารางรายการเข้า–ออก (สถานะมีแค่ **จอดอยู่ / ออกแล้ว**) + แบ่งหน้า
- ☑ กรณีไม่พบผลลัพธ์ (14.8)
- ☑ Export Excel ตามตัวกรอง · ลง Audit Logs ผ่าน `exportActivityInfo()`
- seed: `reports/activity.json` · `sessions/sessions.json` · ใช้ Date Range Picker และ Pagination กลาง

> **เทียบ Figma (9 พ.ย.):** เฟรม 14 ตรงกัน · ต่างเฉพาะตัวแบ่งหน้า 5 ปุ่ม (Figma 3) → B-24 ใน [PLAN-REALTIME-DEMO.md](./PLAN-REALTIME-DEMO.md)

### 6.10 Parking Heat Map — ฟ่า

เฟรม: [15 หลัก](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=140-22253) · [15.1 hover](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=140-22886) · [15.2 ชั่วโมงรวม](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=140-23519) · [15.3 อัตราการใช้](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=140-24152) · [15.4 7 วัน](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=140-24785) · [15.6 ประเภท](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=140-26052) · [15.8 เลือกช่อง](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=140-27286) · [15.9 Export Excel](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=350-46134) · [Components · Heat Map](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=140-22192)

- ☑ ตัวกรอง: อาคาร · ชั้น · 7 / 30 / 90 วัน · ค่าที่ใช้ระบายสี (จำนวนครั้ง / ชั่วโมงจอดรวม / อัตราการใช้) · ประเภทช่อง
  - ชั่วโมงจอดรวมและอัตราการใช้มีเฉพาะ 30 วัน (Figma มีเฟรมเดียว) · 7 และ 90 วันแสดงจำนวนครั้งอย่างเดียว
- ☑ ผังระบายสี 6 ระดับ (วาดใน `heat-map-canvas.tsx` จากผังที่แก้) + hover tooltip
- ☑ คลิกช่องเพื่อเปิดรายละเอียด: จำนวนครั้ง, ชั่วโมงรวม, อัตราการใช้, เวลาจอดเฉลี่ย, สถานะตอนนี้, กราฟช่วงเวลาที่เริ่มจอด
- ☑ อันดับช่องที่ใช้บ่อยที่สุด / น้อยที่สุด · ค่าเฉลี่ยตามแถว (แถว A–D)
- ☑ **Export Excel** → Toast "กำลังสร้างไฟล์ Excel" บอกขอบเขตข้อมูล (เช่น 63 ช่องจอด · ชั้น B1 · 30 วัน) · ลง Audit Logs ผ่าน `exportHeatMapInfo()`
- ☑ **อ่านผังที่แก้:** แผนที่และอันดับตามผังใน store `floors` · ข้อมูลความร้อนเป็น seed ของชั้น B1 ผูกกับ slot id ดังนั้น
  - ช่องที่เพิ่มใหม่ในผังแสดง 0 ครั้ง · ช่องที่ถูกลบหายจากแผนที่และอันดับ
  - ชั้นอื่นที่ไม่ใช่ B1 ไม่มีข้อมูลความร้อน แสดง "ชั้นนี้ยังไม่มีช่องจอด" และไม่มีปุ่ม Export ใช้งานได้
  - ตัวกรองประเภทที่ผังไม่มีช่องแล้วจะกลับเป็น "ทุกประเภทช่อง"
  - URL ที่ระบุชั้นหรือช่องที่มีเฉพาะในผังที่แก้ จะ fallback เป็น B1 / ช่องแรก
- seed: `reports/heat-map.json` · `floors/floors.json` (อ่านผ่าน store `floors`)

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
  - แก้ไขจำนวนช่องทั้งหมดแยกตามประเภทในฟอร์มประเภทช่องจอด · เก็บใน `settings.totalSlotsByType` ให้หน้าอื่นอ่านต่อได้
  - ช่องที่ใช้อยู่คำนวณจากช่องทุกช่องในผังที่บันทึก ไม่ใช่จำนวนรถที่จอดอยู่ · ถ้ายังไม่เคยกำหนดจำนวนทั้งหมดจะแสดงค่าจากผัง และเมื่อบันทึกประเภทจะบันทึกค่าเริ่มต้นของประเภทอื่นจากผังด้วย
  - แก้ไขและลบได้ทุกประเภท
  - เมื่อลบประเภท จะลบค่าจำนวนช่องทั้งหมดของประเภทนั้น แต่ไม่ลบช่องในผังที่ยังอ้างถึงประเภทนั้น
- ☑ แท็บประเภทลานจอด: เพิ่ม / แก้ไข / ลบชื่อประเภท · ลบประเภทแล้วลบราคาที่ตั้งไว้ของประเภทนั้นด้วย · seed ตั้งต้น `อาคารจอดA` และ `อาคารจอดB` · ใช้สิทธิ์ `settings.parking-lot-types` (แยกจากประเภทช่องจอด)
- ☑ แท็บค่าจอด:
  - ราคาต่อชั่วโมงตั้งต้น (> 0, ทศนิยมได้ 2 ตำแหน่ง) และตั้งราคาแยกตามประเภทลานจอดได้ · ช่องที่เว้นว่างใช้ราคาตั้งต้น
  - **จำนวนชั่วโมงที่จอดฟรี:** ฟรีชั่วโมงแรกของแต่ละ session, ค่าเริ่มต้น 0, ไม่นับใหม่หลังชำระ · ลูกค้าเห็นยอด 0 บาทและไม่ต้องเลือกวิธีชำระเมื่ออยู่ในช่วงฟรี
  - เวลาออกหลังชำระ (นาที, > 0)
  - **สวิตช์คิดค่าจอดใหม่เมื่อออกเกินเวลา** (10.3, 10.23, 10.24) เปิด = คิดค่าจอดใหม่นับจากเวลาที่ชำระครั้งล่าสุดถึงเวลาออกจริง ตามราคาต่อชั่วโมง แล้วสร้าง QR ให้จ่ายส่วนที่เกิน · ปิด = เกินเวลาแล้วออกได้โดยไม่คิดเงินเพิ่ม
  - ตัวอย่างการคำนวณค่าจอดและช่วงเวลาออก
  - error เมื่อกรอกค่าผิด
- การเชื่อมต่อข้อมูล: `pricePerHourByParkingLotType` และ `totalSlotsByType` บันทึกใน Settings แล้ว แต่ Customer Web / Kiosk ยังใช้อัตราตั้งต้น `pricePerHour` และยังไม่อ่านราคาแยกตามลานจอด · `totalSlotsByType` ตอนนี้อ่านใน Settings เท่านั้น หน้าอื่นอ่านต่อได้ผ่าน `useSettings()`
- ☑ ทุกการบันทึกลง Audit Logs
- ☑ ใช้ schema ประเภทช่องจอดร่วมกันระหว่าง Settings และ Parking Layout
- seed/store: `settings/settings.json` · `slot-types/slot-types.json` · `parking-lot-types/parking-lot-types.json` และ store `slot-types` / `parking-lot-types` · หน้า Settings อยู่ใน `src/app/(admin)/settings/`

> **เทียบ Figma (9 พ.ย.):** ข้อมูลสาขา (10) ต่างที่ไอคอนโลโก้ตั้งต้น (แอปเป็นรูปอาคาร Figma เป็น "P") · ดอกจันของ "ชื่อสาขา" ตกบรรทัดใหม่ · ข้อความท้ายการ์ด ("แก้ไขล่าสุดโดย …" ใน Figma) · ค่าจอด (10.3) แอปมีส่วนที่เฟรมไม่มี (ราคาแยกประเภท · ชั่วโมงจอดฟรี) เพราะเฟรมยังไม่อัปเดตตามการตัดสินใจของ PM → B-30–B-32 ใน [PLAN-REALTIME-DEMO.md](./PLAN-REALTIME-DEMO.md)

### 6.12 Customer Web — ต้น

เฟรม: [17 ค้นหา](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=233-43072) · [17.1 กรอกแล้ว](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=233-43137) · [17.2 ไม่พบ](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=233-43201) · [17.3 รอชำระ](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=233-43270) · [17.4 ชำระแล้ว](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=233-43348) · [17.5 สแกนจ่าย](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=233-43424) · [17.6 ไม่สำเร็จ](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=233-43485) · [17.7 สำเร็จ](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=233-43542)

เพิ่มใหม่ (3 พ.ย.): [17.9 เลือกวิธีชำระ (QR)](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=437-50236) · [17.10 เลือกวิธีชำระ (Mobile Banking)](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=437-50346) · [17.11 รอยืนยันในแอปธนาคาร](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=437-50519) · เพิ่ม 6 พ.ย.: [17.12 ชำระผ่านแอปไม่สำเร็จ / ยกเลิก](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=581-51214) · [17.13 หมดเวลารอยืนยัน](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=581-51268) · เพิ่ม 9 พ.ย.: [17.14 เลือกจังหวัด (ค้นหาในรายการ)](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=655-52345) · [17.15 เลือกจังหวัด (ไม่พบจังหวัด)](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=655-52416)

> **ยกเลิกเฟรม 17.8 (9 พ.ย.):** หน้า "เลือกรถของคุณ" ถูกลบออกจาก Figma เพราะแสดงรูปตอนเข้าและเวลาเข้าของรถคันอื่นที่ทะเบียนคล้ายกัน ขัดกับเรื่องความเป็นส่วนตัว · ห้ามเพิ่มหน้ารายการเลือกรถหรือรูปตอนเข้าบน Customer Web กลับมาโดยไม่ถาม PM

Flow: 17 → 17.1 (กรอกทะเบียน + เลือกจังหวัด · dropdown เปิด 17.14 / ไม่พบจังหวัด 17.15) → 17.3 → 17.9 → QR 17.5 หรือ Mobile Banking 17.10 → 17.11 → สำเร็จ 17.7 / ไม่สำเร็จหรือยกเลิก 17.12 / หมดเวลา 17.13 · ไม่พบรถ → 17.2

> **สถานะโค้ด (9 พ.ย.):** รายการด้านล่างที่ทำเครื่องหมาย ☐ คือสิ่งที่ Figma ปรับแล้วแต่ `pay-search-view.tsx` ยังเป็นแบบเดิม (ช่องทะเบียนช่องเดียว + หน้ารายการเลือกรถ) ต้องปรับตาม

- ☑ ขั้นตอน ค้นหา → ตรวจสอบ → ชำระ (Step component) · 17.9–17.13 อยู่ขั้น "ชำระ"
- ☐ **ช่องค้นหา 2 ช่อง:** "ทะเบียนรถ" (Input lg · ไอคอนแว่นขยาย · ข้อความช่วย "ใส่หมวดอักษรและตัวเลข เว้นวรรคหรือไม่ก็ได้") และ "จังหวัด" (Input lg · ไอคอน map-pin · ลูกศรชี้ลง · placeholder "เลือกหรือพิมพ์ค้นหาจังหวัด")
- ☐ **จังหวัดเป็น Combobox ที่พิมพ์ค้นหาได้:** ใช้ Combobox Listbox / Combobox Option (Default / Selected มีเครื่องหมายถูก) / Combobox Empty ("ไม่พบจังหวัดที่ค้นหา") ของ Design System · ตัวเลือกมาจากรายการ 77 จังหวัด (`src/db/provinces/provinces.ts` ตาม [PLAN-REALTIME-DEMO.md](./PLAN-REALTIME-DEMO.md) P2-1 ใช้ร่วมกับฟอร์มจำลอง Kiosk) · ห้ามพิมพ์ชื่อจังหวัดอิสระ ต้องเลือกจากรายการ · สร้างด้วย `ComboBox` ของ react-aria-components ห่อใน `tailgrids/core/`
- ☐ ปุ่ม "ค้นหารถ" กดไม่ได้จนกว่าจะกรอกทะเบียนและเลือกจังหวัดครบ
- ☐ **ผลการค้นหา:** ทะเบียน (normalize ตัดช่องว่าง) **และจังหวัดต้องตรงกันทั้งคู่** กับรถที่ยังจอดอยู่ (เปลี่ยนจาก `includes` เป็นเท่ากันทั้งค่า) · เจอ 1 คัน → ไป 17.3 ทันที · ไม่พบ → 17.2 · ไม่มีกรณีหลายคันอีก
- ☐ **ไม่พบรถ (17.2):** error ใต้ช่องแจ้ง "ไม่พบรถทะเบียน {ทะเบียน} {จังหวัด} ในที่จอดตอนนี้" และกรอบแดงทั้งสองช่อง · ข้อความต้องไม่บอกใบ้ว่ามีรถทะเบียนคล้ายกันอยู่ · เก็บคำค้นใน `?q=` และจังหวัดใน `?province=`
- ☐ **ลบ UI เดิมที่ผูกกับ 17.8:** `PlateMatchCard` · `EntrySnapshot` · ส่วน "ผลการค้นหา · N คัน" · ปุ่ม "ยืนยัน · {ทะเบียน} {จังหวัด}" · "ไม่พบรถของฉัน · ค้นหาใหม่" ใน `pay-search-view.tsx`
- ☑ **เลือกวิธีชำระ (17.9 / 17.10):** กด "ชำระเงิน" ใน 17.3 แล้วมาที่หน้านี้ · ค่าเริ่มต้น QR PromptPay
  - QR PromptPay → ปุ่ม "ถัดไป · แสดง QR PromptPay" → 17.5
  - Mobile Banking → เลือกธนาคาร 6 แห่ง (กสิกรไทย, ไทยพาณิชย์, กรุงเทพ, กรุงไทย, กรุงศรี, ทีทีบี) → ปุ่ม "เปิดแอป{ธนาคาร} · ชำระ ฿60" → 17.11
  - โลโก้ธนาคาร (Figma 17.10) จากไฟล์ที่ PM ส่งให้: กสิกรไทย `public/banks/Kplus-logo.png` · ไทยพาณิชย์ `public/banks/SCB-logo.png` · กรุงเทพ `public/banks/bbl.webp` · กรุงไทย `public/banks/Krung_Thai_Bank_logo.svg` · กรุงศรี `public/banks/Krungsri.webp` · ทีทีบี `public/banks/ttb-logo.webp`
  - วิธีที่เลือกเก็บใน `?method=qr|bank&bank=<รหัส>` ย้อนกลับมาแล้วยังเลือกไว้เหมือนเดิม
- ☑ **รอยืนยันในแอปธนาคาร (17.11):**
  - ☑ นับถอยหลัง · ปุ่มเปิดแอปซ้ำ · ปุ่มเปลี่ยนวิธีชำระกลับ 17.10
  - ☑ หน้าบ้านไม่เปิดแอปจริง เรียก `openBankApp()` ที่คืนค่า mock · state จำลองผ่าน query
  - ☑ สำเร็จใช้หน้า 17.7 เดียวกับ QR
- ☑ **ชำระผ่านแอปไม่สำเร็จ / ยกเลิก (17.12):** แสดง error · เปิดแอปซ้ำและเปลี่ยนวิธีชำระ · จำลองด้วย `?state=failed`
- ☑ **หมดเวลารอยืนยัน (17.13):** แสดง `00:00` · ปุ่มเริ่มชำระใหม่สร้างเลขอ้างอิงใหม่ · เปลี่ยนวิธีชำระ · จำลองด้วย `?state=expired`
- ☑ รายละเอียด: ทะเบียน, ประเภทรถ, เวลาเข้า, เวลาจอด, ยอดพร้อมวิธีคิด · `?state=paid` แสดง "ไม่มียอดค้างชำระ"
- ☑ ยอดคำนวณจาก `settings.freeParkingHours` โดยคิดฟรีจากชั่วโมงแรกของ session เดิม · ชั่วโมงที่เกินปัดขึ้นตามชั่วโมงเริ่มต้น · ยอด 0 บาทแสดงสถานะไม่มียอดค้างชำระและไม่เปิดขั้นตอนชำระ
- ☑ หน้า QR: QR จำลอง PromptPay, นับถอยหลัง, ปุ่มบันทึกรูป และสร้าง QR ใหม่เมื่อหมดอายุหรือไม่สำเร็จ
- ☑ สำเร็จ: เลขที่ธุรกรรม + เวลาที่ต้องออก · จ่ายสำเร็จ (จำลอง) เรียก `recordMockPayment()` บันทึกรายการลง store `payments` ตั้ง `fee` ของ session และลง Audit Logs ("ชำระค่าจอด") · การคำนวณปัจจุบันใช้อัตราตั้งต้น `settings.pricePerHour`; ราคาแยกตามประเภทลานจอดที่บันทึกใน Settings ยังไม่ถูกเชื่อมกับ Customer Web
- ☑ จ่ายแล้วแต่ออกไม่ทันเวลา (15 นาที) → ถ้าเปิดสวิตช์คิดค่าจอดใหม่ แสดงยอดเพิ่ม (ปัดขึ้นเป็นชั่วโมงจากเวลาจ่ายล่าสุด) และปุ่มสร้าง QR · ทดสอบด้วย `?vehicle=sess_customer_003&step=detail&state=paid&paidAt=2026-10-17T20:30` (คำนวณ ณ 21:00) · ปิดสวิตช์แล้วไม่คิดเพิ่ม · ข้อความในหน้าสำเร็จ (17.7): "หากเกิน 15 นาที ต้องชำระค่าจอดเพิ่ม โดยคิดใหม่นับจากเวลาที่ชำระครั้งนี้"
- ☑ `sessionId` ใน URL เป็น UUID สุ่ม ไม่ใช่ทะเบียน
- ☑ ธีมสว่างเท่านั้น · กว้างสูงสุด 480px
- seed Customer: `customer/customer-sessions.json` มีทะเบียนตัวอย่างไม่ซ้ำ 20 ทะเบียน และรายการทะเบียนเดียวกันต่างจังหวัด / ต่างหมวด (ใช้ทดสอบว่าการค้นด้วยทะเบียน + จังหวัดต้องเจอแค่คันเดียว ไม่เจอคันที่จังหวัดหรือหมวดต่างกัน) · `useCustomerSessions()` (`customer-store.ts`) รวม seed ชุดนี้กับ session ที่เก็บใน store `sessions` (รถที่ Kiosk สร้างระหว่างใช้งานค้นเจอที่ `/pay`) · รถหลักของระบบและหน้าอื่นใช้ `sessions/sessions.json` · seed อื่น: `payments/payments.json` · `banks/banks.json` · `settings/settings.json` · หน้า Customer อยู่ที่ `/pay`

> **เทียบ Figma (9 พ.ย.):** ค้นหา (17) · ไม่พบ (17.2) · รายละเอียด (17.3) โครงตรง · ต่างที่ข้อความใต้ช่องค้นหา · ข้อความ "ค่าจอดตามประเภทช่อง" เป็นข้อความ UI; การคำนวณปัจจุบันยังใช้อัตราตั้งต้น ไม่ได้ใช้อัตราแยกตามประเภทลานจอด · Figma แสดง "20 บาท/ชม." · ปุ่มย้อนกลับ 17.3 → B-37 ใน [PLAN-REALTIME-DEMO.md](./PLAN-REALTIME-DEMO.md)

### 6.13 Kiosk ทางเข้า / ทางออก — ต้น

ทางเข้า: [18 รอรถ](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=239-44453) · [18.1 อ่านป้าย](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=239-44618) · [18.2 บันทึกเวลาเข้า](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=239-44790) · [18.3 อ่านไม่สำเร็จ](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=239-44978) · [18.4 ที่จอดเต็ม](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=239-45160)
ทางออก: [16 รอรถ](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=234-43291) · [16.1 อ่านป้าย](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=234-43413) · [16.2 ค่าจอด + QR](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=234-43541) · [16.3 ชำระสำเร็จ](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=234-43684) · [16.4 ชำระทางเว็บแล้ว](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=234-43817) · [16.5 อ่านไม่สำเร็จ](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=234-43950) · [Components · Kiosk](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=220-42845)

- ☐ โครงจอ (เทียบ Figma แล้วต่างมาก ดู [PLAN-REALTIME-DEMO.md](./PLAN-REALTIME-DEMO.md) ข้อ 8.2 · B-01 B-02 B-33–B-36): Top Bar 80px · ซ้ายเป็นภาพ CCTV จำลอง + ผลการอ่านป้ายด้วย AI (ทะเบียน, ความมั่นใจ %, เวลาอ่าน) · ขวาเป็นข้อมูลรถ + การ์ดสถานะ
- ☑ จังหวะ: โหมดจำลองอ่านป้าย ~1.5 วินาที · สำเร็จกลับหน้ารอรถหลัง 5 วินาที · อ่านไม่สำเร็จ / ที่จอดเต็มกลับหน้ารอหลัง 3 วินาที · เปิด state ตรงได้ด้วย `?state=`
- ☑ **รองรับ 3 ขนาดจอ** (เฟรมครบทุก state ใน section [Kiosk · Responsive](https://www.figma.com/design/AoPiNS1OO38plLtnHvInSz/ParkPlan?node-id=587-51177)):
  - แนวนอน 1920×1080 (เฟรม 16 / 18 เดิม): กล้องซ้าย 1080 · รายละเอียดขวา
  - แนวตั้ง 1080×1920: เรียงบนลงล่าง กล้อง → ผลอ่านป้าย → (ทางเข้า) ช่องว่าง → รายละเอียด
  - 5:4 1280×1024: ยังเป็นซ้าย–ขวา แต่กล้องกว้าง 640 · ข้อความที่ยาวเกินตัดบรรทัด · ทางเข้า: ป้ายประเภทช่องว่างขึ้นแถวใหม่ใต้ตัวเลข
- ☐ ทางเข้า (18.2 / 18.3 ต่างจาก Figma: ป้ายทะเบียน · การ์ดสถานะ · QR · ภาพกล้อง): แสดงอัตราตั้งต้น `settings.pricePerHour` + ช่องว่างแยกประเภทจากผังที่แก้ (สถานะว่าง / ไม่ว่างของช่องเป็น seed เซนเซอร์) · ราคาแยกตามประเภทลานจอดยังไม่ถูกเชื่อมกับ Kiosk · เต็มแล้วไม้กั้นไม่เปิด · บันทึกแล้วแสดง QR ไปหน้าลูกค้า
- ☐ ทางออก (16.2 / 16.5 ต่างจาก Figma: ป้ายทะเบียน · วันที่ในเวลาเข้า–ออก · การ์ดค่าจอด + QR · state อ่านไม่สำเร็จ):
  - แสดงเวลาเข้า–ออก, เวลาจอดทั้งหมด, ค่าจอด + PromptPay QR
  - จ่ายแล้ว → ไม้กั้นเปิด
  - จ่ายทางเว็บแล้ว → เปิดทันที
- ☑ **ไม่มีปุ่มเรียกพนักงาน** · ไม่มี hover · ธีมสว่างเท่านั้น
- ☑ ช่วงหน้าบ้านล้วน: รองรับ `?state=` เพื่อเปิดแต่ละ state ตรง ๆ (เช่น `/kiosk/exit?state=fee`) · `?demo=1` แสดงตัวควบคุมสำหรับทดสอบกล้อง / การชำระจำลอง
- ☑ ทางเข้าสร้าง session ใหม่ (`createSession()` · `slot` เป็น `null`) ลง store `sessions` และ Audit Logs ("บันทึกเวลาเข้ารถทะเบียน …") · ทางออกตั้ง `exitAt` และลง Audit Logs · ช่องว่างแยกประเภทที่ทางเข้าอ่านจากผังที่แก้ (ชั้น `b1`)
- ☑ seed: `sessions/sessions.json` · `floors/floors.json` · `settings/settings.json` · การสร้าง session / payment ใหม่เก็บใน localStorage ผ่าน `src/db/store.ts` เท่านั้น
- หมายเหตุ: กล้องและ QR เป็น mock สำหรับทดสอบ ไม่เชื่อม CCTV, payment gateway หรือรับชำระเงินจริง

> **เทียบ Figma (9 พ.ย.):** Kiosk ทั้งสองจอเป็นหน้าที่ห่างจาก Figma มากที่สุด · state อ่านไม่สำเร็จ (18.3 / 16.5) แสดงการ์ดล่างผิด ("บันทึกเวลาเข้าแล้ว" / "ชำระเงินสำเร็จ") · ฟอร์มจำลอง (ทะเบียน · จังหวัด · ประเภทรถ · ช่องจอด) และการแก้ UI อยู่ใน [PLAN-REALTIME-DEMO.md](./PLAN-REALTIME-DEMO.md) Phase 2 (P2-3 ถึง P2-8)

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
| `user/user.json` | ผู้ใช้ demo 2 บัญชี `superadmin` · `admin` (อีเมล `@autoparking.co`), Role, สิทธิ์ราย page (Settings มี 4 แท็บ; แยกสิทธิ์ทีละแท็บ รวม `settings.parking-lot-types`), ธีมตั้งต้น · **ไม่มีรหัสผ่าน** (ไฟล์นี้ import ได้เฉพาะ `user-store.ts` ฝั่ง server แต่ type ใน `users.ts` ที่ client import ได้ จึงห้ามเก็บรหัสผ่านใน JSON เด็ดขาด) | ไม่เก็บใน localStorage · การเพิ่ม / แก้ / ลบผู้ใช้เก็บในหน่วยความจำของ server (restart แล้วกลับเป็น seed) · ธีมที่เลือกเก็บที่ `prefs` (key = user id) | Login, Users, Account, Sidebar |
| `user/credentials.json` | รหัสผ่าน demo (`pass`) ราย user id | ไม่เก็บ · **import ได้เฉพาะ `src/db/auth/auth-actions.ts`** (ฝั่ง server) · รหัสผ่านที่ตั้งใหม่เก็บในหน่วยความจำของ server (`password-store.ts`) | Login, Set password, Account |
| `floors/floors.json` | อาคาร A → ชั้น B1 (48 × 32 ม., 63 ช่อง A–D พร้อมสถานะ / ประเภท / `note`, วัตถุบนผัง: เลน ลูกศร เสา ทางเข้า–ออก ลิฟต์ บันได ประตู) และ B2 (ว่าง) · พิกัดเป็นเมตรจากมุมซ้ายบนของชั้น · อ่านผ่าน `getFloors()` (`countSlotsByType` / `countSlotsByStatus` นับจากช่อง) | `floors` · เก็บผังที่กดบันทึกจากหน้า Parking Layout ใน `autoparking:v1:floors` (`parking-layout-store.ts`) · ตัวตรวจรับประเภทช่องที่เพิ่มจาก Settings ได้ · ทุกหน้าที่แสดงผังอ่านจากที่นี่ผ่าน `useParkingLayout()` (ไม่เรียก `getFloors()` ตรง ๆ ยกเว้นตัวตรวจ seed ฝั่ง server) | Parking Layout, Dashboard, Heat Map, Settings, Financial Overview, Kiosk, Customer Web |
| `slot-types/slot-types.json` | ประเภทช่องจอด 6 แบบ: รถยนต์ทั่วไป · EV · ผู้พิการ · VIP · รถตู้ / รถใหญ่ · มอเตอร์ไซค์ — ไอคอน lucide, ชื่อ token สี, ขนาดตั้งต้น (ม.) · อ่าน seed ผ่าน `getSlotTypes()` · แก้ไขและลบได้ทุกประเภท · เมื่อลบประเภท ลบค่าจำนวนช่องทั้งหมด แต่ไม่ลบช่องในผังที่อ้างถึง ID นั้น | seed คงที่และการเปลี่ยนแปลงชื่อ / ไอคอน / สี / ขนาดเก็บใน `autoparking:v1:slot-types` · จำนวนช่องทั้งหมดแยกตาม ID เก็บใน `settings.totalSlotsByType` (`autoparking:v1:settings`) · ช่องที่ใช้อยู่คำนวณสดจาก `floors` | Settings, Parking Layout, โมดูลอื่น |
| `parking-lot-types/parking-lot-types.json` | ประเภทลานจอดตั้งต้น `อาคารจอดA` และ `อาคารจอดB` (ID คงที่, ชื่ออย่างเดียว) · `parking-lot-types-store.ts` ให้ `useParkingLotTypes()` / `getParkingLotTypes()` และฟังก์ชันเพิ่ม / แก้ไข / ลบ สำหรับ Settings และหน้าอื่น · ลบประเภทแล้วลบราคาที่ตั้งไว้ให้ประเภทนั้น | `parking-lot-types` · ค่าที่แก้ไขเก็บใน `autoparking:v1:parking-lot-types` | Settings, โมดูลอื่น |
| `sessions/sessions.json` | รถเข้า–ออก 48 คัน (Figma 14 / 14.14 / 14.15, Dashboard 12 / 12.35, Financial 13 / 13.4 / 13.13) · ฟิลด์ `id` (`sess_001`…) `plate` `province` `vehicleType` `floor` `slot` `entryAt` `exitAt` `entryGate` `entryImage` `fee` · วันที่รูปแบบ `YYYY-MM-DD HH:MM` · `vehicleType` เป็น `null` ได้ (กล้องยังไม่จัดประเภท / Figma ไม่แสดง) และ `slot` เป็น `null` ได้ (ไม่ทราบช่อง ใช้กับกข 1234 กรุงเทพฯ / นนทบุรี / 1กข 1234 ซึ่งยังจอดอยู่) · `exitAt` เป็น `null` = ยังจอดอยู่ และ `fee` เป็น `null` = ยังไม่ชำระ · ช่อง `slot` ที่ไม่ใช่ `null` ต้องมีอยู่ในชั้น `floor` · อ่านผ่าน `getSessions()` / `isParked()` · ตรวจ schema ด้วย `session-schema.ts` ถ้าข้อมูลไม่ผ่านจะ throw | `sessions` · รถเข้า–ออกที่เพิ่ม / แก้ระหว่างใช้งาน (`createSession` · `updateSession`) เก็บใน `autoparking:v1:sessions` · ตัวตรวจฝั่ง browser ยอมรับช่องที่อยู่ในผังที่แก้หรือใน seed ส่วนตัวตรวจ seed ฝั่ง server (`loadSessions`) ตรวจกับ seed | Activity Log, Dashboard, Financial Overview, Kiosk, Customer Web |
| `customer/customer-sessions.json` | mock เฉพาะ Customer: 22 session ที่ยังจอด ครอบคลุมทะเบียนที่ไม่ซ้ำ 20 ทะเบียน และรายการทะเบียนซ้ำต่างจังหวัด / ต่างหมวด (กข 1234 มีหลายคัน แต่ค้นด้วยทะเบียน + จังหวัดจะเจอคันเดียว) · ใช้ schema / validator กลางจาก `sessions/session-schema.ts` โดยไม่โหลด seed `sessions.json` · อ่านผ่าน `getCustomerSessions()` | seed คงที่ ไม่มี store | Customer Web |
| `payments/payments.json` | รายการชำระ 30 รายการตาม Financial 13 / 13.4 / 13.13 · ฟิลด์ `ref` (`PP…`) `sessionId` `amount` `method` (`"qr"` \| `"bank"`) `bank` `paidAt` · ทุกแถวเป็น PromptPay QR (`bank` เป็น `null`) · `amount` ต้องเท่ากับ `fee` ของ session และ `bank` ต้องเป็นรหัสใน `banks.json` เมื่อ `method` เป็น `"bank"` · อ่านผ่าน `getPayments()` / `paymentForSession()` · `payments.ts` ตรวจด้วย `isPaymentList` ตอนโหลด ถ้าไม่ผ่านจะ throw · Customer Web จำลองสถานะชำระผ่าน query และ `openBankApp()` ไม่ได้อ่านรายการ seed นี้ | `payments` · รายการชำระใหม่จากฝั่ง Customer / Kiosk (`recordMockPayment()`) เก็บใน `autoparking:v1:payments` ต่อหน้ารายการ seed · ตรวจกับ session ที่เก็บไว้ | Financial Overview, Dashboard, Customer Web, Kiosk |
| `banks/banks.json` | ธนาคารสำหรับ Mobile Banking 6 แห่งตามลำดับ 17.10: `KBANK` กสิกรไทย · `SCB` ไทยพาณิชย์ · `BBL` กรุงเทพ · `KTB` กรุงไทย · `BAY` กรุงศรี · `TTB` ทีทีบี (`id` + `name`) · อ่านผ่าน `getBanks()` | ไม่เก็บ (seed คงที่) | Customer Web |
| `audit/audit-logs.json` | ประวัติการใช้งาน 20 เคสตาม Figma 08 / 08.19 พร้อมข้อมูล drawer 08.2, 08.20–08.38 (`title`, `changes`, `extras`) · `audit.ts` ตรวจด้วย `isAuditLog` ตอนโหลด ถ้าไม่ผ่านจะ throw · ในไฟล์เป็นวันที่ตาม Figma (16–17 ต.ค. 2026 = `FIGMA_AUDIT_SEED`) แต่ `AUDIT_SEED` ที่แอปแสดงเลื่อนวันด้วย `shiftSeedDates()` ให้วันล่าสุดเป็นเมื่อวานของนาฬิกาจริง · ข้อความที่มีวันที่อยู่ในตัว (เช่น "11–17 ต.ค. 2026") ไม่เลื่อน | `audit` (ทุกครั้งที่เรียก `audit()`) · seed ไม่ถูกเขียนลง store แต่แสดงต่อท้ายรายการที่เก็บไว้ | Audit Logs |
| `reports/*.json` (`dashboard` · `financial` · `activity` · `heat-map`) | ตัวเลขสรุปที่คำนวณไว้แล้วของ 4 หน้า (Dashboard 12, Financial 13, Activity Log 14, Parking Heat Map 15) ตามที่แต่ละเฟรมใน Figma แสดง **ไม่ปรับให้ตรงกันข้ามหน้า** (เช่น Heat Map 7 วัน 1,402 ครั้ง ส่วน Activity 1,395) · เก็บเฉพาะช่วงที่ Figma มีเฟรม `getXxx()` ใน `reports.ts` คืน `null` ถ้าไม่มีช่วงนั้น · ค่าที่อ่านจากเส้นกราฟมี `approx: true` · ค่าที่คำนวณได้ **ไม่เก็บ**: จำนวนช่อง / การแจ้งเตือน (จาก `floors`), อันดับช่องใช้มาก–น้อย, ค่าเฉลี่ยตามแถว, รายรับ 14 วัน (`getDailyRevenue` จากรายวันของ `financial`) | seed อย่างเดียว · ไม่มี store (ข้อมูลที่คำนวณจากผัง / session / ผลชำระ คำนวณสดในหน้า ไม่เก็บในไฟล์นี้) | Dashboard, Financial Overview, Activity Log, Parking Heat Map |
| `settings/settings.json` | ชื่อสาขา (`branchName` "สาขาสยาม"), โลโก้สาขา (`branchLogo` เป็น data URL หรือ `null`), ราคาตั้งต้นต่อชั่วโมง (`pricePerHour` 20 บาท), ราคาแยกตามประเภทลานจอด (`pricePerHourByParkingLotType`, ค่าว่างใช้ราคาตั้งต้น), จำนวนช่องทั้งหมดแยกตามประเภทช่องจอด (`totalSlotsByType`), ชั่วโมงจอดฟรี (`freeParkingHours` ค่าเริ่มต้น 0), เวลาออกหลังชำระ (`exitGraceMinutes` 15 นาที), คิดค่าจอดใหม่เมื่อออกเกินเวลา (`recalcOvertime` เปิด) · `settings.ts` ตรวจ seed / ข้อมูลที่บันทึก · อัตราตามประเภทลานจอดอ่านผ่าน `getPricePerHourForParkingLotType(settings, id)` | `settings` · เก็บค่าที่ผู้ดูแลแก้ไขใน `autoparking:v1:settings` | Login / Sidebar อ่านชื่อสาขา · Customer Web / Kiosk อ่านค่าจอดตั้งต้น · Settings อ่านและแก้ไขทั้งหมด; ราคาแยกตามลานและจำนวนช่องทั้งหมดบันทึกแล้วแต่ยังไม่ถูกใช้ในหน้าอื่น |

กติกา:
- ใช้ตัวเลขชุดเดียวกับใน Figma (เช่น ทะเบียน `ผบ 9370`, ช่อง `B-07`, รายรับ `฿10,080`) จะเทียบหน้าจอกับเฟรมได้ง่าย
- หน้าห้าม import JSON ตรง ๆ และห้ามเรียก `localStorage` / `sessionStorage` เอง ให้เรียกผ่านฟังก์ชันกลาง (ข้อยกเว้นเดียวคือ `next-themes` ที่เขียน key `autoparking:v1:theme` เอง) วันที่มี backend จะแก้แค่ฟังก์ชันนั้น ส่วนหน้าไม่ต้องแตะ
- localStorage ผูกกับ browser และโดเมน · demo 3 ฝั่ง (Admin / Customer / Kiosk) ต้องเปิดใน browser เดียวกัน · อยากกลับไปเป็นค่าตาม Figma ให้เรียก `resetStore()` · restart server แล้วเปิดหน้าใดก็ได้ใน browser จะเรียก `resetStore()` ให้เองหนึ่งครั้ง (เทียบ boot id ของ server กับค่าใน key `autoparking:v1:boot` ผ่าน `syncBootId()` ใน `store.ts` · ล้างทุก key `autoparking:v1:*` รวม key ธีมของ `next-themes`) · **ข้อจำกัด:** ถูกต้องเฉพาะ `next start` process เดียว ถ้ารันหลาย instance แต่ละตัวมี boot id ของตัวเอง browser จะรีเซ็ตบ่อยเกินไป
- ผังที่จอด: ฟังก์ชันที่คำนวณจากผัง (เช่น `slotCounts()` · `freeByType()` · `paymentRows()` · ตัวจัดอันดับ Heat Map) รับ `buildings` เป็น parameter และ client component ส่งค่าจาก `useParkingLayout()` เข้ามา · โมดูลฝั่ง server (`floors.ts` · `reports.ts` · `session-schema.ts` · `heat-map-model.ts` · `page.tsx`) ห้าม import `parking-layout-store.ts` เพราะเป็น client module
- ห้ามใส่ข้อมูลจริงของคน (ชื่อ, อีเมล, ทะเบียนจริง) ลงใน mock
- รูปตอนเข้าใช้ภาพตัวอย่างใน `public/mock/entry/` ห้ามใช้รูปรถจริงที่เห็นทะเบียน (โฟลเดอร์นี้ยังไม่มี และทุก session มี `entryImage` เป็น `null` ไปก่อน) · **Customer Web ไม่แสดงรูปตอนเข้า** (ยกเลิก 17.8 เมื่อ 9 พ.ย.) ฟิลด์นี้เหลือใช้ฝั่ง Admin / Kiosk เท่านั้น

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
| user และสิทธิ์ | อยู่ในหน่วยความจำของ server ทับ seed `user.json` ที่คงที่ · restart แล้วกลับเป็น seed (localStorage ของ browser ก็รีเซ็ตตามเมื่อเปิดหน้าถัดไป) |
| ไฟล์ test | `*.test.ts(x)` ไม่ commit (ต่างคนต่างเก็บในเครื่อง) · `vitest.config.mts` กับ `vitest.setup.ts` อยู่ใน repo |
| ตัวเลขของ seed | แต่ละหน้าใช้ตัวเลขตามที่เฟรมของหน้านั้นแสดงใน Figma **ไม่ปรับให้ตรงกันข้ามหน้า** (ดูข้อ 8) · ข้อยกเว้น: การ์ด "ว่างแยกตามประเภท" บน Dashboard ตามผังจริง (24/51 · 1/4) |
| ผังที่จอด | ผังที่แก้ในหน้า Parking Layout เป็นข้อมูลตัวเดียว (store `floors`) ที่ทุกหน้าอ่าน · ข้อมูลความร้อนของ Heat Map เป็นของชั้น B1 เท่านั้น |
| Realtime Demo — ความหมาย | หลายแท็บใน browser เดียวกัน (โดเมนเดียว ห้าม Private / Incognito) อัปเดตทันทีเมื่อ localStorage เปลี่ยน · ข้ามอุปกรณ์เป็นงานช่วง backend |
| Realtime Demo — ตัวเลขสรุปของรายงาน (D1) | **fixture ตาม Figma + ผลจากรถ / เงินที่เกิดหลัง boot** (ตัวเลขเริ่มต้นยังตรง Figma) |
| Realtime Demo — สถานะช่อง (D2) | Kiosk เขียนสถานะผ่าน `occupySlot` / `releaseSlot` ใน store `floors` · ตัวแก้ผังนำสถานะล่าสุดทับ draft ตอนบันทึก · ไม่แยก store |
| Realtime Demo — เวลา (D3) | ใช้เวลาจริง · เลื่อนวันที่ของ seed sessions / payments ตอนโหลด · เลิกใช้ `demoNow` |
| Realtime Demo — ฟอร์ม Kiosk (D4 D5 D8) | ขาเข้ากรอก ทะเบียน · จังหวัด (เลือกจาก 77 จังหวัด) · **ประเภทรถ (บังคับเลือก)** · ช่องจอด (เฉพาะช่องว่าง) · ขาออกกรอก ทะเบียน · จังหวัด · ทะเบียน + จังหวัดซ้ำกับรถที่ยังจอดอยู่ → ปฏิเสธ · ไม่พบรถขาออก → "อ่านไม่สำเร็จ" · ปุ่มจำลองอยู่หลัง `?demo=1` |
| Realtime Demo — restart (D6 D7) | `BootSync` เช็ก boot ID ทุก 5 วินาที + เมื่อแท็บกลับมา visible · เจอเปลี่ยน → reset + reload + Toast (ข้อความรอ PM อนุมัติ) · เดโมเปิด 4–5 แท็บใน browser เดียว |

**ยังรอตัดสินใจ**

| เรื่อง | รอ |
|---|---|
| ผู้ให้บริการชำระเงินจริง (payment gateway) สำหรับ Mobile Banking | ช่วงทำ backend |

---

## 11. แผนงานและกำหนดส่ง

รายละเอียดและงานย่อยของแต่ละหน้าอยู่ใน ClickUp (space **Auto_Parking**) ใช้ tag ชื่อคนกรองงานของตัวเอง

| ช่วง | วันที่ | สิ่งที่ต้องเสร็จ |
|---|---|---|
| Setup Library / Node · วาง Layout | 2 – 6 พ.ย. | repo, globals.css, `cn()`, layout ทุกกลุ่ม, `components/tailgrids/core`, `sidebarmenu.tsx` |
| Page | 5 – 12 พ.ย. | ทุกหน้าตามข้อ 6 · **12 พ.ย. ทุกหน้าเปิด PR แล้ว** |
| Testing | 12 – 14 พ.ย. | Unit, Integration, UAT (เทียบ Figma, ทดสอบสิทธิ์, ธีมมืด, มือถือ) |
| Deployment | 13 – 15 พ.ย. | merge, build, deploy demo, อัปเดตเอกสาร · **ส่งงาน 15 พ.ย. 2026** |
