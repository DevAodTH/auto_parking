<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# AGENTS.md — AUTO PARKING

กฎสำหรับ AI coding agent ที่ทำงานใน repo นี้ อ่านให้จบก่อนแก้โค้ดทุกครั้ง
ไฟล์นี้เป็นสรุปแบบบังคับใช้ รายละเอียดเต็มอยู่ใน:

| ไฟล์ | ใช้เมื่อ |
|---|---|
| [README.md](./README.md) | โครงโปรเจกต์ · route ↔ เฟรม Figma ↔ ผู้รับผิดชอบ · checklist ฟังก์ชันรายหน้า (ข้อ 6) · mock data · ข้อตัดสินใจ |
| [DESIGN-STYLE.md](./DESIGN-STYLE.md) | สี · ตัวอักษร · ระยะ · component · layout · globals.css · checklist รีวิว |
| Figma `AoPiNS1OO38plLtnHvInSz` | หน้าตาและข้อความจริงของทุกหน้า (**source of truth**) |

**ลำดับความสำคัญเมื่อขัดกัน:** คำสั่งของผู้ใช้ → Figma → DESIGN-STYLE.md → README.md → ไฟล์นี้
ถ้าเอกสารกับ Figma ไม่ตรงกัน หรือ Figma ไม่มี state ที่ต้องใช้ **ให้หยุดแล้วถามผู้ใช้** ห้ามเดาเอง

---

## 1. ข้อเท็จจริงของโปรเจกต์

- **ชื่อแบรนด์:** AUTO PARKING (อ่านจาก config ห้าม hard-code) · โดเมนใน mock: `autoparking.co`
- **ขอบเขตตอนนี้: frontend อย่างเดียว** ไม่มี backend · seed อยู่ใน `src/db/<โดเมน>/*.json` · ข้อมูลที่เกิดระหว่างใช้งานเก็บ localStorage ผ่าน `src/db/store.ts` เท่านั้น · ห้ามเพิ่ม API route, ฐานข้อมูล หรือ auth จริงถ้าไม่ได้สั่ง
- **ขอบเขตของ localStorage:** เก็บข้อมูลธุรกรรม (session รถ, การชำระเงิน, สถานะช่องจอดที่ผู้ดูแลตั้ง, audit log) และค่าที่ผู้ดูแลแก้ (Settings: ข้อมูลสาขา / ค่าจอด, ประเภทช่องจอด, ประเภทลานจอด, ผังที่จอดที่กดบันทึก) และค่าที่ผู้ใช้เลือก (โดเมน `prefs`: ธีมของ Admin ผูกกับบัญชี) · **user และสิทธิ์:** ไฟล์ seed คงที่ไม่ถูกแก้ · การเปลี่ยนแปลงจากหน้า User & Permissions เก็บในหน่วยความจำของ server (ต่อ process) เพื่อให้การเช็กสิทธิ์ใน `page.tsx` ฝั่ง server ทำงานต่อได้ และมีสำเนารายชื่อ/สิทธิ์ (ไม่มีรหัสผ่าน) ใน localStorage โดเมน `users` ที่ส่งกลับให้ server ฟื้นหลัง restart (ดูกฎข้อ 11)
- **localStorage ผูกกับ browser และโดเมนเดียว:** การ demo 3 ฝั่ง (Admin / Customer / Kiosk) ต้องเปิดใน browser เดียวกัน
- **3 ฝั่ง:** Admin Web (Desktop 1440) · Customer Web (มือถือ 390, `/pay`) · Kiosk ทางเข้า / ทางออก (จอหลัก 21.5 นิ้วแนวนอน 16:9 เป้าหมาย 1920×1080 · layout responsive ตามเฟรม Kiosk · Responsive รองรับแนวตั้ง 1080×1920 และ 5:4 1280×1024)
- **Stack:** Next.js (App Router) + TypeScript · Tailwind CSS v4 · TailGrids (`src/components/tailgrids/core/`) · next-themes · Recharts · Fabric.js · SheetJS (Export Excel)
- **Role:** มีแค่ `Superadmin` และ `Admin` · Admin เห็นหน้าตามสิทธิ์ที่ Superadmin ตั้ง: `ไม่มีสิทธิ์ / แก้ไขได้` (2 ระดับ ไม่มี "ดูได้")
- **System Settings** มี 3 แท็บ: ข้อมูลสาขา · ประเภทช่องจอด · ค่าจอดและการชำระเงิน · แต่ละแท็บมีสิทธิ์ของตัวเอง (`settings.branch` · `settings.slot-types` · `settings.fees`) · การจัดการประเภทลานจอด (อาคาร) อยู่ในแท็บประเภทช่องจอดและใช้สิทธิ์ `settings.slot-types` ร่วมกัน ไม่มีแท็บและไม่มีสิทธิ์แยก (PM อนุญาตเมื่อ 16 พ.ย. 2026) · รายการแท็บอยู่ใน `settings/_components/settings-tabs.ts` (`SETTINGS_TABS` · `tabsFor(user)`) · หน้า User & Permissions เป็นของ Superadmin เท่านั้น
- **สถานะรถ (session):** มีแค่ `จอดอยู่` และ `ออกแล้ว` ห้ามเพิ่ม "เกินเวลาออก" หรือ "ชำระซ้ำ"
- **สถานะช่องจอด:** ว่าง / ไม่ว่าง มาจากเซนเซอร์เท่านั้น · ปิดใช้งาน / ซ่อมบำรุง ผู้ดูแลตั้งเองได้ · ไม่มีระบบจอง
- **ประเภทช่องจอดตั้งต้น:** รถยนต์ทั่วไป · EV · ผู้พิการ · VIP (เพิ่มเองได้ใน Settings)
- **เวลาออกหลังจ่าย:** 15 นาที · เกินเวลา ประตูไม่เปิดจนกว่าจะจ่ายส่วนที่เกิน · ถ้าเปิดสวิตช์ "คิดค่าจอดใหม่" ให้คิดใหม่ **นับจากเวลาที่จ่ายครั้งล่าสุด** ถึงเวลาออกจริง
- **Customer Web:** กรอก **ทะเบียนรถ + จังหวัด** (2 ช่อง · จังหวัดเป็น dropdown พิมพ์ค้นหาได้ · 17 / 17.1 / 17.14 / 17.15) → ตรวจสอบ (17.3) → เลือกวิธีชำระ **QR PromptPay / Mobile Banking** (17.9–17.13 · 17.12 ไม่สำเร็จ / ยกเลิก · 17.13 หมดเวลา)
  - **ความเป็นส่วนตัว (ตัดสิน 9 พ.ย.):** ค้นด้วยทะเบียน + จังหวัดที่ตรงกันทั้งคู่ · **ไม่มีหน้าเลือกรถจากรายการ (ยกเลิก 17.8) และห้ามแสดงรูปตอนเข้า / เวลาเข้า / จังหวัดของรถคันอื่นบน Customer Web** · ข้อความ "ไม่พบรถ" ห้ามบอกใบ้ว่ามีรถทะเบียนคล้ายกันอยู่
  - จังหวัดเลือกจากรายการ 77 จังหวัดเท่านั้น (ห้ามพิมพ์อิสระ)
  - **Mobile Banking ใช้ mock เท่านั้น** ห้ามต่อ payment gateway หรือ deep link เข้าแอปธนาคารจริงเอง
  - โลโก้ธนาคารใช้ตาม Figma 17.10: ไอคอนจริง 4 แห่ง (ไทยพาณิชย์ · กรุงเทพ · กรุงไทย · ทีทีบี) และวงสี + อักษรย่อสำหรับกสิกรไทยและกรุงศรี (สีต้องเป็น token ห้าม hex) · **ไฟล์โลโก้ต้องมาจากเว็บไซต์ทางการของธนาคารนั้น หรือไฟล์ที่ PM ส่งให้เท่านั้น** ห้ามใช้เว็บรวมโลโก้ · แหล่งที่มาของแต่ละไฟล์อยู่ใน README §6.12
  - Kiosk ทางออกยังชำระด้วย QR PromptPay อย่างเดียว
- **ชื่อเมนู:** ใช้ **Activity Log** ห้ามใช้ "Traffic Activity"
- **ธีม:** Admin มี **สว่าง / มืด** เท่านั้น (ไม่มี "ตามระบบ") บันทึกผูกกับบัญชี (เก็บใน store โดเมน `prefs` ใช้ user id เป็น key เพราะ user เป็น seed คงที่) · Customer และ Kiosk สว่างเท่านั้น
- **Kiosk** ไม่มีปุ่มเรียกพนักงาน และไม่มี hover

---

## 2. โครงสร้างและไฟล์

```
src/
├─ app/
│  ├─ layout.tsx · page.tsx · not-found.tsx · globals.css · _components/ (not-found-view · boot-sync)
│  ├─ (admin)/   layout.tsx + _components/ + 403 · account · activity-log · audit-logs · dashboard ·
│  │             financial-overview · heat-map · parking-layout · settings · users
│  ├─ (auth)/    layout.tsx + _components/ + login · forgot-password · set-password
│  ├─ (customer)/pay/   layout.tsx · page.tsx (ค้นทะเบียน + จังหวัด) · _components/ (pay-search-view · pay-checkout-view · pay-session-checkout-view · pay-session-detail-view · pay-method-view · pay-qr-view · pay-bank-wait-view · pay-status-views)
│  │                    checkout/ → route คงที่ ไม่มี [sessionId] · รายละเอียด / method / QR / Mobile Banking / success · failed · expired อยู่ใน query (`vehicle` `step` `method` `bank` `state` `ref` `paidAt`)
│  └─ kiosk/     layout.tsx · entry · exit · _components/ (kiosk-gate-view = state + การบันทึกร่วมกัน · kiosk-screen-shell · entry/ = waiting · detected · failed · preview (ตัวอย่างอย่างเดียว) · exit/ = waiting · edit · saved · preview · demo/ = หน้า `/kiosk/demo` ทดลองรถเข้า–ออกกับผังฝั่ง Admin)
├─ components/
│  ├─ tailgrids/core/   component ที่ใช้หลายหน้า (ดึงจาก TailGrids แล้วแปลงเป็น token ของเรา)
│  ├─ admin-nav.ts      รายการเมนูของ Admin
│  ├─ sidebarmenu.tsx   เมนูด้านซ้ายของ Admin
│  └─ error-card.tsx    การ์ดแจ้ง error (403 / 404)
├─ config/site.ts       ชื่อแบรนด์ (siteConfig.brandName)
├─ db/                  store.ts (ชั้นกลางของ localStorage) · 1 โดเมน = 1 โฟลเดอร์ (ฟังก์ชันกลาง + seed JSON)
│                       settings/ · prefs/ · audit/ · user/ · auth/ · boot/ · floors/ · slot-types/ · parking-lot-types/ · sessions/ · customer/ · payments/ · banks/ · reports/ (ชนิดข้อมูลและค่าคงที่ของรายงาน ไม่มี fixture ตัวเลข)
│                       (store.ts ใช้โดย audit · settings · prefs · sessions · payments · slot-types · floors · แต่ละโดเมนมีไฟล์ `*-store.ts` ของตัวเอง)
└─ utils/               cn.ts · id.ts (newSessionId) · format.ts (formatBaht · formatInt · formatShare · formatMinutes · signed) · thai-date.ts (shortDate · datesEndingOn) · user-agent.ts · generate-password.ts · reload-to.ts
```

**กฎ**
1. ใน `app/` มีได้แค่ไฟล์ของ Next.js: `page.tsx`, `layout.tsx`, `loading.tsx`, `error.tsx`, `not-found.tsx` และโฟลเดอร์ `_components/` (ขึ้นต้นด้วย `_` เป็น private ไม่กลายเป็น route)
2. `page.tsx` ทำแค่ 3 อย่าง: **เช็กสิทธิ์ของหน้า → อ่าน `searchParams` → render component**
   - หน้าที่ต้องอ่านข้อมูลจาก localStorage: `page.tsx` (Server Component) เช็กสิทธิ์ + อ่าน `searchParams` แล้วส่งต่อให้ Client Component (`"use client"`) ใน `_components/` เป็นคนอ่านข้อมูล
3. **ห้ามเช็กสิทธิ์ราย page ใน `layout.tsx`** (layout ไม่ทำงานซ้ำเมื่อเปลี่ยนหน้า) · ไม่มีสิทธิ์ → redirect `/403`
   - เช็กด้วย `await requirePage("<page-key>")` จาก `@/db/auth/auth` ใน `page.tsx` (Server Component, ไม่มี `"use client"`) · สิทธิ์มี 2 ระดับ (ไม่มีสิทธิ์ / แก้ไขได้) จึงไม่มีอาร์กิวเมนต์ระดับสิทธิ์ · ไม่มี session → `/login` · สิทธิ์ไม่พอ → `/403`
   - `requirePage` รับ array ได้ด้วย (ผ่านถ้ามีสิทธิ์ในหน้าใดหน้าหนึ่ง) เช่น `requirePage(SETTINGS_PAGES)` ของหน้า Settings ที่เข้าได้เมื่อมีสิทธิ์อย่างน้อย 1 แท็บ
   - `/account` ไม่มี page-key: ผู้ใช้ที่ login แล้วเปิดได้ทุกคน (`AccountView` อ่าน session แล้ว redirect ไป `/login` เองถ้าไม่มี)
   - page-key: `dashboard` · `parking-layout` · `financial-overview` · `activity-log` · `heat-map` · `users` · `audit-logs` · `settings.branch` · `settings.slot-types` · `settings.fees`
   - ต้องการข้อมูลผู้ใช้ที่ login อยู่ (ชื่อ, Role) ใช้ค่าที่ `requirePage` คืนมา หรือ `getCurrentUser()`
4. ตัวกรอง, ช่วงวัน, เลขหน้า, โหมดดู / แก้ไข เก็บใน URL (`?floor=B1&mode=edit`)
5. หาข้อมูลไม่เจอใน route แบบ `[id]` → เรียก `notFound()` จาก `next/navigation` ไม่เขียนหน้า "ไม่พบ" เอง
6. component ที่ใช้หน้าเดียว → `app/(admin)/<page>/_components/` · ใช้ตั้งแต่ 2 หน้า → ย้ายไป `src/components/tailgrids/core/`
7. หน้าห้าม import JSON ใน `src/db/` ตรง ๆ ให้เรียกผ่านฟังก์ชันกลาง (วันที่มี backend จะแก้ที่ฟังก์ชันเดียว) · import JSON ได้เฉพาะไฟล์ใน `src/db/` (`store.ts` และฟังก์ชันอ่าน seed)
   - **ห้ามเรียก `localStorage` / `sessionStorage` ตรง ๆ นอก `src/db/store.ts`** หน้าและ component เรียกผ่านฟังก์ชันกลาง เช่น `getSessions()`, `getAuditLog()`, `getSettings()` / `setSettings()` เท่านั้น (ฟังก์ชันเขียนอยู่ในไฟล์ `*-store.ts` ของโดเมนนั้น เช่น `createSession()` · `updateSession()` · `recordMockPayment()` · `saveParkingLayout()` · hook อ่านคือ `useSessions()` · `usePayments()` · `useSlotTypes()` · `useParkingLayout()`) · **ข้อยกเว้นเดียว:** `next-themes` ใน `AdminThemeProvider` เขียน key `autoparking:v1:theme` เอง (ห้ามอ่านหรือเขียน key นี้จากที่อื่น ค่าธีมของบัญชีจริงอยู่ในโดเมน `prefs` ผ่าน `store.ts`)
   - 1 โดเมน = 1 โฟลเดอร์ `src/db/<โดเมน>/` (ฟังก์ชันกลาง `<โดเมน>.ts` + seed JSON) · import ผ่าน `@/db/<โดเมน>/<ไฟล์>` · `store.ts` อยู่ที่ `src/db/` ที่เดียว
   - **`src/db/user/credentials.json` import ได้เฉพาะ `src/db/auth/auth-actions.ts`** (ฝั่ง server) ห้าม client component หรือไฟล์ที่ client import ดึงไปใช้ เพราะรหัสผ่านจะหลุดไปอยู่ใน bundle ของ browser · ตรวจหลัง build ว่า `.next/static` ไม่มีเนื้อหาของไฟล์นี้
8. mock ใช้ตัวเลขชุดเดียวกับ Figma (เช่น ทะเบียน `ผบ 9370`, ช่อง `B-07`, รายรับ `฿10,080`) · ห้ามใส่ข้อมูลจริงของคน
9. `sessionId` ใน URL ของหน้าลูกค้าต้องเป็นรหัสสุ่ม **ห้ามใช้ทะเบียนรถ** (คำค้นเก็บใน `?q=` ได้ แต่ห้ามใช้เป็น id ใน path)
   - สร้างด้วย `newSessionId()` จาก `@/utils/id` (ใช้ `crypto.randomUUID()` และ fallback เป็น `crypto.getRandomValues()` เมื่ออยู่นอก secure context) · **ห้ามใช้ `Math.random()`, ห้ามใช้ทะเบียน, ห้ามใช้ลำดับเลข**
   - วิธีชำระเก็บใน `?method=qr|bank` · ธนาคารที่เลือกเก็บใน `&bank=<รหัส>`
   - การเปิดแอปธนาคารและผลการชำระเรียกผ่านฟังก์ชันกลางที่คืนค่า mock เท่านั้น
10. ทุกการเปลี่ยนแปลงสำคัญ, การเข้า / ออกจากระบบ และการ Export ต้องเรียก `audit()` กลาง · การแก้ผังที่ยังไม่บันทึกไม่ต้องลง log
11. **กฎของ store** (`src/db/store.ts`)
    - key ขึ้นต้น `autoparking:v1:<โดเมน>` เพื่อ reset / migrate ได้
      - ตอนนี้มี store 11 โดเมน (เพิ่ม `slot-icons` = ไอคอนช่องจอดที่ผู้ดูแลอัปโหลด): `audit` · `settings` · `prefs` · `users` (สำเนารายชื่อผู้ใช้/สิทธิ์ของหน้า User & Permissions ใน browser · `src/db/user/users-store.ts` · ไม่เก็บรหัสผ่าน) · `sessions` (รถเข้า–ออก) · `payments` (รายการชำระ) · `slot-types` (ประเภทช่องจอด) · `parking-lot-types` (ประเภทลานจอด) · `slot-capacities` (จำนวนช่องสูงสุดต่อประเภท) · `floors` (ผังที่แก้จากหน้า Parking Layout · `parking-layout-store.ts`) · โดเมนอื่นเป็น seed อย่างเดียว
      - `floors` เป็นข้อมูลตัวเดียวของผังที่จอด: หน้าที่แสดงผังหรือสถานะช่อง (Dashboard · Heat Map · Settings · Financial Overview · Kiosk · `/pay`) ต้องอ่านผ่าน `useParkingLayout()` ห้ามเรียก `getFloors()` ตรง ๆ · **ช่อง "ไม่ว่าง" มาจากรถที่ยังจอดอยู่ใน sessions** (`applyOccupancy` ใน `src/db/floors/occupancy.ts`): `useParkingLayout()` คืนผังที่ใส่ occupancy แล้ว (ใช้แสดงผลเท่านั้น ห้ามบันทึกกลับ) ส่วนตัวแก้ผังอ่านผังที่บันทึกผ่าน `useStoredParkingLayout()` และห้ามเขียนสถานะ `occupied` จากรถลงผัง (`getFloors()` ใช้ได้เฉพาะตัวตรวจ seed ฝั่ง server เช่น `loadSessions` · `slotIdsOfB1` ใน `reports.ts`)
      - จำนวนช่องที่กำหนดทั้งหมดต่อประเภทเก็บใน store `slot-capacities` · หน้าอื่นยังอ่าน/แก้ผ่าน API `Settings.totalSlotsByType` เดิมได้ โดย `settings.ts` รวมค่าจากสอง store ให้ · migrate ค่ารุ่นเก่าจาก `settings.totalSlotsByType` ผ่าน `store.ts` · จำนวนช่องที่ใช้ในผังยังคำนวณจาก `useParkingLayout()` แยกกัน
      - ฟังก์ชันที่คำนวณจากผัง (เช่น `slotCounts` · `freeByType` · `paymentRows` · ตัวจัดอันดับ Heat Map) ต้องรับ `buildings` เป็น parameter แล้วให้ client component ส่งค่าจาก `useParkingLayout()` เข้ามา · โมดูลฝั่ง server ห้าม import `parking-layout-store.ts` (เป็น client module)
      - ตัวเลขสรุปของหน้ารายงาน (KPI · กราฟ · heat grid · อันดับ) ต้อง **คำนวณจาก sessions / payments / ผัง** ผ่านฟังก์ชันใน `_components/` ของหน้านั้น (`dashboard-stats.ts` · `financial-live-data.ts` · `activity-stats.ts` · `heat-data.ts`) โดยใช้นาฬิกา demo (`useDemoNow()` · เวลาของเครื่อง) · **ห้ามเพิ่ม fixture ตัวเลขสำเร็จรูป** และห้ามอ่านรายการ seed ตรง ๆ ในหน้า (ใช้ `useSessions()` · `usePayments()` · `useParkingLayout()`)
      - ตัวตรวจ session ฝั่ง browser (`sessions-store.ts`) รับช่องที่อยู่ในผังที่แก้หรือใน seed เพื่อให้การลบช่องไม่ทำให้ sessions ถูก reset · ข้อมูลความร้อนของ Heat Map เป็น seed ของชั้น `b1` เท่านั้น
    - อ่านครั้งแรกถ้ายังไม่มี key ให้ใช้ seed แล้วเขียนกลับ
    - ครอบทุกการอ่าน / เขียนด้วย `try/catch` และ fallback เป็น in-memory เมื่อ storage เต็มหรือถูกปิด
    - parse แล้วต้องตรวจรูปแบบข้อมูลก่อนใช้ (ผู้ใช้แก้ใน DevTools ได้) ถ้าไม่ผ่านให้ใช้ seed
    - อ่านใน `useEffect` หรือ `useSyncExternalStore` เท่านั้น ห้ามอ่านตอน render บน server เพื่อเลี่ยง hydration mismatch
    - เรียก `newSessionId()` ใน event handler หรือฟังก์ชันของ store เท่านั้น ห้ามเรียกใน body ของ component
    - `audit()` ต้องเขียนลง store เดียวกัน เพื่อให้หน้า Audit Logs เห็นรายการจากการใช้งานจริง
    - sync ข้ามแท็บด้วย event `storage` ได้
    - seed ที่ใช้ตรงกับ Figma ต้องมี `sessionId` ตายตัว (เช่น `sess_...`) ส่วนรายการที่สร้างใหม่ใช้ id สุ่ม
    - มีฟังก์ชัน `resetStore()` สำหรับ dev (ล้าง key `autoparking:v1:*` แล้วโหลด seed ใหม่)
    - restart server (แท็บที่เปิดค้าง · Phase 5): `BootSync` ถาม `getBootId()` ซ้ำทุก 5 วินาทีเฉพาะแท็บที่เห็นอยู่ + ทันทีเมื่อ `visibilitychange` เป็น visible · เทียบกับ ID แรกที่หน้านี้เห็น (หน่วยความจำ ไม่ใช่ localStorage) · ต่างกัน → `syncBootId` + `restoreSavedUsers` + `reloadPage()` (ไม่มี Toast) · ล้ม → ลองซ้ำที่ 5 วินาทีหนึ่งครั้ง แล้วถอย 10/20/40/60 วินาที ไม่ reset · และตอน mount `BootSync` เรียก `getBootId()` แล้วส่งให้ `syncBootId()` ใน `store.ts` เทียบกับ key `autoparking:v1:boot` · เก็บ `floors`, `slot-types`, `parking-lot-types`, `slot-capacities` ต่อ (ริวอนุมัติ 16 พ.ย. 2026) และ `users` (PM อนุมัติ 16 พ.ย. 2026 · หลัง `syncBootId()` ส่วน `BootSync` ส่งรายชื่อที่เก็บไว้ไปให้ Server Action `restoreUsers` แล้ว `router.refresh()`) · migrate จำนวนช่องรุ่นเก่าก่อน reset แม้ยังไม่ได้เปิด Settings · ข้อมูลสาขา/ค่าจอด, sessions, payments และ demo อื่นยัง reset ตามเดิม · ถ้า migration เขียนไม่ได้ จะเก็บ Settings เก่าชั่วคราวและไม่จำ boot id ใหม่ เพื่อไม่ลบสำเนาจำนวนช่องที่ยังย้ายไม่สำเร็จ · `resetStore()` แบบสั่งเองยังล้างทุกโดเมน · ใช้ได้กับ `next start` process เดียว
    - ห้ามเก็บข้อมูลจริงของคนใน localStorage (ตรงกับกฎข้อ 8)

**ไฟล์ที่ห้ามแก้ถ้าไม่ได้สั่ง:** `layout.tsx` ระดับกลุ่ม, `src/components/`, `globals.css` (เจ้าของคือ PM) · บล็อก `nextjs-agent-rules` ด้านบนของไฟล์นี้ · `package.json` (ห้ามเพิ่ม dependency โดยไม่ถาม)

---

## 3. UI และสไตล์ (สรุปจาก DESIGN-STYLE.md)

**ต้องทำ**
- ใช้ utility ที่อิง token ของเราเท่านั้น: `bg-surface`, `bg-page`, `bg-subtle`, `text-fg`, `text-fg-2`, `text-fg-3`, `border-line`, `bg-primary`, `text-on-primary`, `rounded-xl`, `shadow-pop` ฯลฯ
- ขนาดตัวอักษรใช้สเกลของเรา: `text-nano · micro · caption · label · body · control · title · lead · h3 · h2 · h1 · kpi · kiosk-md · kiosk-lg · kiosk-xl` (ข้อความมาตรฐาน Admin = `text-body` 13px)
- spacing ใช้เฉพาะค่าในตาราง DESIGN-STYLE.md ข้อ 4
- รวม className ด้วย `cn()` จาก `@/utils/cn` เสมอ วาง `className` จากภายนอกไว้ท้ายสุด
- ใช้ component กลางใน `src/components/tailgrids/core/` ทุกครั้งที่มี ไม่สร้างปุ่ม / input / badge / select ใหม่ในหน้า (ตัวไหนมีแล้วและตัวไหนยังไม่มี ดู DESIGN-STYLE.md ต้นข้อ 8)
- ข้อความบน UI ใช้ **ตาม Figma ทุกตัวอักษร** (หัวข้อ, ปุ่ม, placeholder, error)
- ตัวเลข, เงิน, เวลา ใส่ `tabular-nums` · ข้อความไทย line-height ≥ 1.4
- ห้ามแยกความหมายด้วยสีอย่างเดียว ต้องมีจุด ไอคอน หรือข้อความประกอบ

**ห้ามทำ**
- ห้ามใส่สี hex / rgb ในไฟล์ `.tsx` (`bg-[#3758F9]`, `style={{color}}`) · สีอยู่ใน `globals.css` ที่เดียว
- ห้ามใช้ค่า arbitrary ของ font-size, radius, shadow, spacing (`text-[15px]`, `p-[7px]`) ยกเว้น `z-[60]` ของ toast
- ห้ามใช้ variant `dark:` ใน component (ธีมสลับผ่าน CSS variables)
- ห้ามใช้ class ของ TailGrids ตรง ๆ (`text-dark`, `text-body-color`, `border-stroke`, `bg-gray-*`, `shadow-1`) ต้องแปลงตามตารางใน DESIGN-STYLE.md ข้อ 1
- ห้ามใช้พาเลตต์ default ของ Tailwind (`bg-blue-500`, `text-gray-600`)
- ห้ามติดตั้ง preset / plugin / theme ของ TailGrids
- ห้ามใช้ `uppercase` กับข้อความไทย
- ห้ามสลับหน้าที่สี: `slot-occupied` = มีรถจอด · `danger` = error / ลบ · สีประเภทช่องจอดใช้กับไอคอนเท่านั้น

**รูปแบบข้อมูล**

| ข้อมูล | รูปแบบ |
|---|---|
| วันที่ | `ส. 17 ต.ค. 2026` · ในตาราง `2026-10-17 21:48` |
| เวลา | 24 ชม. `21:56` |
| ระยะเวลา | `1 ชม. 58 น.` |
| เงิน | `฿10,080` · หน้าชำระเงิน `฿60.00` |
| ช่องจอด | `B-07` |
| ค่าที่ยังไม่เกิด | เขียนเป็นคำ สี `text-fg-3` เช่น `ยังไม่ออก` · `ยังไม่ชำระ` (ห้ามใช้ "-") |
| ตาราง | แบ่งหน้าละ 10 แถว · "แสดง 1–10 จาก 190" |

**สิทธิ์บนหน้าจอ**
- ไม่มีสิทธิ์: ซ่อนเมนูใน Sidebar · เข้า URL ตรง → `/403`
- แก้ไขได้: ใช้ทุกปุ่มในหน้านั้นได้ครบ (ไม่มีโหมดดูอย่างเดียว ไม่มีป้าย "สิทธิ์ดูอย่างเดียว")
- Settings: ซ่อนแท็บที่ไม่มีสิทธิ์ และเปิดมาที่แท็บแรกที่มีสิทธิ์ (10.26)

---

## 4. ขั้นตอนก่อนเขียนฟังก์ชันใหม่

1. เปิดเฟรมหลักของหน้าจากตารางใน README.md ข้อ 4
2. ไล่ดูเฟรมย่อยทุกเลข (เช่น 14.1–14.15) แต่ละเฟรมคือ state ที่โค้ดต้องรองรับ
3. อ่าน checklist ☐ ของหน้านั้นใน README.md ข้อ 6
4. ใช้ component ที่มีอยู่แล้ว ถ้ายังไม่มีให้สร้างตามสเปกใน DESIGN-STYLE.md ข้อ 8 ห้ามออกแบบหน้าตาเอง
5. เพิ่ม mock ใน `src/db/` ด้วยตัวเลขเดียวกับเฟรม

---

## 5. Git workflow

โมเดล: Git Flow ย่อ ไม่มี `release/*` และ `hotfix/*`

```
main  ← production เท่านั้น (ติด tag v0.1, v0.2, v1.0 ...)
  └── dev  ← รวมงานจากทุก branch ย่อย
        ├── feat/*  ├── fix/*  ├── ui/*
        ├── refactor/*  ├── docs/*  └── chore/*
```

**กฎเหล็ก**
1. **ห้าม commit ตรงเข้า `main` หรือ `dev`** ทำงานใน branch ย่อยเสมอ
2. branch ย่อย **แตกจาก `dev` เท่านั้น** และ merge กลับเข้า `dev` ผ่าน Pull Request
3. **1 branch = 1 งาน** ถ้างานปนหลายประเภท ให้แยก branch
4. ลบ branch ทั้ง local และ remote ทันทีหลัง merge
5. ติด tag เฉพาะบน `main` รูปแบบ `vMAJOR.MINOR`
6. agent **ห้าม push, merge, ลบ branch หรือติด tag** ถ้าผู้ใช้ไม่ได้สั่ง

**เลือกประเภท branch** ตาม "ผลของงาน" ถามตามลำดับ หยุดที่ข้อแรกที่ใช่

| ลำดับ | คำถาม | Prefix | ตัวอย่าง |
|---|---|---|---|
| 1 | เพิ่มความสามารถใหม่ให้ผู้ใช้? | `feat/` | `feat/activity-log-filters` |
| 2 | แก้ของที่พังอยู่? | `fix/` | `fix/kiosk-exit-timer` |
| 3 | แก้เฉพาะหน้าตา ไม่แตะ logic? | `ui/` | `ui/sidebar-spacing` |
| 4 | จัดโค้ดใหม่ ผลลัพธ์เหมือนเดิม? | `refactor/` | `refactor/audit-service` |
| 5 | แก้เฉพาะเอกสาร? | `docs/` | `docs/agents-rules` |
| 6 | tooling, dependency, config? | `chore/` | `chore/extend-cn-tailwind-merge` |

**ตั้งชื่อ:** `<type>/<คำอธิบายสั้น>` ตัวพิมพ์เล็ก kebab-case ภาษาอังกฤษ 3–5 คำ ขึ้นต้นด้วยชื่อ route เมื่อเป็นงานของหน้า (`feat/heat-map-export`) · ใส่เลข ticket ได้ (`fix/123-cart-total`) · ห้ามชื่อกว้าง เช่น `feat/update`, `fix/bug`

**ขั้นตอน**
```bash
# เริ่มงาน
git checkout dev && git pull origin dev
git checkout -b feat/heat-map-export

# ระหว่างทำ (commit prefix ตรงกับประเภท branch)
git add <ไฟล์ที่แก้>
git commit -m "feat: add export excel button to heat map"

# dev เดินไปไกล
git fetch origin && git rebase origin/dev

# เสร็จงาน → push แล้วเปิด PR เป้าหมาย dev
git push -u origin feat/heat-map-export
```
Release: PR `dev` → `main` → ทดสอบผ่าน → merge → `git tag -a v1.0 -m "Release v1.0"`
แก้บั๊กด่วนบน production: ใช้ `fix/*` จาก `dev` ตามปกติแล้ว release ใหม่

**คำอธิบาย PR ต้องมี:** เลขเฟรม Figma ที่ทำ (เช่น `14, 14.1–14.4`) · ภาพหน้าจอจริงคู่กับเฟรม · state ที่ยังไม่ได้ทำ
**ผู้รีวิว:** PM (อ๊อด) + เจ้าของหน้า ถ้าแก้ไฟล์ในโฟลเดอร์ของคนอื่น

---

## 6. Definition of Done (ตรวจก่อนบอกว่าเสร็จ)

**โค้ด**
- [ ] `npm run lint`, `npm run build` และ `npm test` ผ่าน
  - ไฟล์ `*.test.ts(x)` อยู่ใน `.gitignore` ไม่ขึ้น repo (ต่างคนต่างเก็บในเครื่อง ห้าม commit) · ส่วน `vitest.config.mts` กับ `vitest.setup.ts` อยู่ใน repo
- [ ] ไม่มีสี hex / rgb, ค่า arbitrary, `dark:` หรือ class ของ TailGrids ในไฟล์ `.tsx`
- [ ] ใช้ component กลางและ `cn()` · ตัวเลขใส่ `tabular-nums` · รูปแบบข้อมูลตามข้อ 3
- [ ] เช็กสิทธิ์ใน `page.tsx` ด้วย `requirePage(page)` (ไม่มีสิทธิ์ → `/403`)
- [ ] ไม่มีคำว่า Traffic Activity หรือ ParkPlan หลงเหลือบน UI
- [ ] เปิดหน้า Admin ทั้งธีมสว่างและมืดแล้วอ่านได้ทุกจุด
- [ ] เทียบกับเฟรม Figma ที่มีเลขเดียวกันครบทุก state
- [ ] ไม่มีการเรียก `localStorage` / `sessionStorage` นอก `src/db/store.ts` (ยกเว้น key `autoparking:v1:theme` ที่ `next-themes` เขียนเอง)
- [ ] `sessionId` ใหม่สร้างผ่าน `newSessionId()` เท่านั้น ไม่ได้สร้างใน render
- [ ] เปิดหน้าแล้วไม่มี hydration warning ใน console
- [ ] ทดสอบหลังกด `resetStore()` แล้วข้อมูลกลับเป็น seed (ข้อมูลตัวอย่างใน JSON) · ตัวเลขสรุปของหน้ารายงานคำนวณจาก sessions / payments จึงไม่ต้องตรงกับเฟรม Figma
- [ ] ข้อมูลใน localStorage ที่ถูกแก้ผิดรูปแบบ ไม่ทำให้หน้าพัง
- [ ] หน้าลูกค้า: ทดสอบครบทุกกรณี
  - ทะเบียน + จังหวัดตรงกัน → ไป 17.3 ทันที · ไม่พบ → 17.2 · ทะเบียนตรงแต่จังหวัดต่าง → ไม่พบ (17.2) · จังหวัดค้นไม่เจอใน dropdown → 17.15 · ปุ่มค้นหากดไม่ได้ถ้ายังไม่เลือกจังหวัด
  - ชำระได้ทั้ง QR PromptPay และ Mobile Banking (mock)

**Git**
- [ ] อยู่บน branch ย่อยที่แตกจาก `dev` ชื่อตรงกติกา และทำงานเดียว
- [ ] commit message มี prefix ถูกต้อง (`feat:` `fix:` `ui:` `refactor:` `docs:` `chore:`)
- [ ] PR เป้าหมายคือ `dev` (ยกเว้น PR release ไป `main`) · ไม่มี conflict
- [ ] `refactor/*`: ยืนยันแล้วว่าพฤติกรรมเดิมไม่เปลี่ยน

---

## 7. เมื่อผู้ใช้สั่งงาน

- ผู้ใช้อธิบายงานโดยไม่บอกประเภท → เลือก prefix ตามตารางข้อ 5 บอกเหตุผลสั้น ๆ แล้วเสนอชื่อ branch พร้อมคำสั่ง git
- ผู้ใช้จะ commit / push ตรงเข้า `main` หรือ `dev` → เตือนว่าผิดกฎ แล้วเสนอแตก branch ย่อย
- งานใหญ่หรือปนหลายประเภท → เสนอแยกเป็นหลาย branch
- งานต้องเพิ่ม dependency, เปลี่ยน token ใน `globals.css` หรือแก้ component กลาง → ถามก่อน
- Figma ไม่มี state ที่ต้องใช้ → ทำตาม DESIGN-STYLE.md ข้อ 16 ถ้ายังไม่ครอบคลุมให้ถาม
- งานต้องต่อระบบชำระเงินจริง (payment gateway, deep link แอปธนาคาร, โลโก้ธนาคาร) → หยุดแล้วถาม เพราะขอบเขตตอนนี้เป็น mock
- งานที่ต้องให้ Superadmin แก้สิทธิ์ / user แล้วมีผลจริง → ทำแล้วผ่านที่เก็บในหน่วยความจำของ server (`src/db/user/user-store.ts`) ซึ่งยังเป็นตัวตัดสินสิทธิ์ของทุกหน้า · แก้ user ผ่าน Server Action ใน `src/db/user/user-actions.ts` เท่านั้น · **สำเนาใน localStorage (store `users`, PM อนุมัติ 16 พ.ย. 2026):** หน้า User & Permissions เขียนรายชื่อที่ server ส่งมาลง `autoparking:v1:users` (เฉพาะเมื่อ `isCustomized()` คือรายชื่อออกจาก seed แล้ว) และหลัง server restart `restoreUsers` รับรายชื่อนั้นกลับได้ครั้งเดียวและเฉพาะตอนรายชื่อยังเป็น seed · server เชื่อรายชื่อที่ browser ส่งมา (ใครแก้ localStorage ก็ตั้งสิทธิ์ตัวเองได้ ยอมรับเพราะเป็น mock หน้าบ้าน) · ห้ามเก็บรหัสผ่านหรือ session ใน localStorage · ผู้ใช้ที่สร้างเองแล้วถูกฟื้นใช้รหัสผ่านตั้งต้น `pass` และต้องตั้งรหัสใหม่
