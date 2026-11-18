# PLAN — ระบบ Realtime Demo (จำลองทั้งระบบผ่าน Kiosk)

> เอกสารส่งมอบงานให้ทีมที่รับช่วงต่อ · เขียนจากโค้ดบน `dev` ที่ commit `25db90b` (9 พ.ย. 2026)
> ทุกข้อที่ระบุ "ตรวจจากโค้ด" มีไฟล์และบรรทัดกำกับ · ข้อที่ยังไม่ได้ตรวจ (เช่น เทียบกับ Figma) เขียนไว้ชัดว่ายังไม่ตรวจ
> อ่านคู่กับ [README.md](./README.md) (ข้อ 4, 6, 8) และ [AGENTS.md](./AGENTS.md) (กฎของ store, สิทธิ์, Git)

> **สถานะล่าสุด (16 พ.ย. 2026 · หลังรวม branch `feat/parking-layout-developer-tools` เข้า `dev` ตามที่ PM อนุญาตทั้ง branch):**
>
> - **Kiosk (แก้ 18 พ.ย. หลังรวม `dashboard-financial`):** ทางเข้าเปลี่ยนเป็นหน้าตัวอย่าง 3 สถานะด้วย pagination **ไม่สร้าง session แล้ว** · ทางออกยังใช้ flow 3 ขั้น `waiting → edit → saved` (`?step=edit|saved`) ที่ปิด session และบันทึก payment แบบ mock · **ไม่มี `?demo=1` และไม่มีปุ่มจำลองแบบเดิมแล้ว** (D8 ถูกแทนที่) · จังหวัดเลือกจาก `THAI_PROVINCES` 77 จังหวัด (D5 ส่วนจังหวัด) · ทางเข้ายังไม่มีช่องเลือกประเภทรถ (D4 ยังไม่ตรง: `vehicleType` / `floor` / `slot` เป็น `null`)
> - **สถานะ 19 พ.ย. 2026 (หลังจบ Phase 1–6 และงานแทรก):** ทุกหน้ารายงานคำนวณจาก sessions / payments / ผังทั้งหมด **ไม่มี fixture** (ทาง A ของ D1 ถูกแทนที่ตามคำสั่ง PM 18 พ.ย.) · รถ / การชำระที่จำลองปรากฏทันทีข้ามแท็บ (ผลหลายแท็บใต้ตาราง 7.2) · `BootSync` ตรวจ restart ขณะแท็บเปิดค้าง · audit มีเพดาน 1,000 รายการ · Kiosk Demo มี a11y ครบ · **สถานะช่องจอดเป็น realtime แล้ว (19 พ.ย.):** "ไม่ว่าง" คำนวณจากรถที่ยังจอดอยู่ใน sessions (`occupancy.ts`) ไม่เขียนลงผัง · เลิกใช้ `demoClaimId` / `releaseDemoParkingSlot` (แทน D2 `occupySlot` / `releaseSlot`) · ผังกันลบ / ย้าย / เปลี่ยนเลขช่องที่มีรถจอดจาก sessions · **ที่ยังค้าง:** B-45 ความเข้มของตัวอักษรระดับ 3 · B-39 ถึง B-44 (งานค้างจาก PR #68 · ต้องให้ PM ตัดสินรายข้อ) · ความต่างจาก Figma B-22 ถึง B-38 (เจ้าของหน้า) · PR #100 ของ SKT-cloud ลบการ์ด "ความเคลื่อนไหวล่าสุด" ออกจาก Dashboard แล้ว
> - **เปลี่ยนแล้วที่กระทบแผน:** store เป็น 11 โดเมน (เพิ่ม `slot-icons` ตอนรวม `feat/parking-demo-slot-icons` และ `parking-lot-types` · `slot-capacities` และ `users` ซึ่งเก็บสำเนารายชื่อผู้ใช้ไว้รอดการ restart) · restart server เก็บ `floors` `slot-types` `parking-lot-types` `slot-capacities` ต่อ ส่วนอื่น reset (`syncBootId`) · route `/pay/[sessionId]` ถูกแทนด้วย `/pay/checkout?vehicle=…&step=…` · Settings เหลือ 3 แท็บ 3 สิทธิ์ (ประเภทลานจอดอยู่ในแท็บประเภทช่องจอด) · seed `sessions.json` (ทุกคันออกแล้ว) และ `payments.json` (67 รายการ ref `PAY-…`) ถูกเปลี่ยน ไม่ตรง Figma Financial 13 อีก · เอาวัตถุ `lane` ออกจากผัง · เพิ่มโหมด Developer และ collision SAT ใน Parking Layout ([PARKING-RELIABILITY.md](./PARKING-RELIABILITY.md))
>
> รายละเอียดด้านล่างที่อธิบายปุ่มตัวอย่างและฟอร์มเดิมเป็นประวัติของแผน ไม่ใช่สเปกปัจจุบัน · ข้อที่ถูกแทนที่มีหมายเหตุ **สถานะ 16 พ.ย.** กำกับ

---

## 0. สรุปสั้น

**เป้าหมาย:** ทำให้ทั้งโปรเจกต์ทำงานเหมือนระบบจริงแบบ realtime ในหน้าบ้านล้วน โดย

1. ข้อมูลทั้งหมดอยู่ใน `localStorage` (ผ่าน `src/db/store.ts`) เริ่มจาก **seed** เป็นข้อมูลตั้งต้น
2. **restart server ทุกครั้ง → ข้อมูลกลับเป็น seed** (ทำไว้แล้วระดับ "เปิดหน้าถัดไป" ดูข้อ 2.1 · งานนี้ทำให้ครอบคลุมแท็บที่เปิดค้างอยู่ด้วย)
3. **Kiosk ทางเข้า** มีปุ่มจำลอง → ขึ้นฟอร์มให้กรอก **ทะเบียน · จังหวัด · ประเภทรถ · ช่องจอด**
4. **Kiosk ทางออก** มีปุ่มจำลอง → ขึ้นฟอร์มให้กรอก **ทะเบียน · จังหวัด**
5. รถเข้า / ออก / ชำระเงินที่จำลอง ต้องไปปรากฏ **ทันที** ในทุกหน้าที่เกี่ยวข้อง (Dashboard · Parking Layout · Activity Log · Financial Overview · Heat Map · Customer Web `/pay` · Audit Logs) โดยไม่ต้อง refresh

**"Realtime" ในเอกสารนี้ = หลายแท็บ / หลายหน้าต่างใน browser เดียวกัน** อัปเดตทันทีเมื่อ localStorage เปลี่ยน (ใช้ event `storage` ที่ `createStore` ทำไว้แล้ว + การแจ้งภายในแท็บเดียวกัน) · realtime ข้ามอุปกรณ์ต้องมี backend อยู่นอกขอบเขต (ดูข้อ 10)

**ขนาดงาน (ประมาณ):** Phase 1–3 ≈ 6–8 วันคนทำ · Phase 4 (ตัวเลขสรุปของรายงาน) ≈ 6–9 วัน · Phase 5–6 ≈ 3–4 วัน · ผู้ตัดสินใจเรื่องออกแบบ: PM (อ๊อด) ข้อ 3

---

## 1. ขอบเขต

### 1.1 ทำ (In scope)

| # | งาน | เหตุผล |
|---|---|---|
| 1 | ฟอร์มจำลอง Kiosk ขาเข้า / ขาออก | เป็นจุดเริ่มของข้อมูลทั้งระบบ |
| 2 | ให้ Kiosk เปลี่ยนสถานะช่องจอดในผัง (ว่าง ↔ ไม่ว่าง) | ผัง · Dashboard · Heat Map ต้องขยับตามรถ |
| 3 | ทุกหน้าที่ยังอ่าน seed (`getSessions()` · `getPayments()` · fixture ใน `reports/*.json`) ให้อ่านข้อมูลสด | ข้อ 2.2 |
| 4 | ตัวเลขสรุป (KPI · กราฟ · อันดับ) เปลี่ยนตามรถ / เงินที่จำลอง | ข้อ 3 (D1) |
| 5 | restart server แล้วแท็บที่เปิดค้างก็กลับเป็น seed | ข้อ 2.1 |
| 6 | แก้บั๊กและความไม่สอดคล้องที่ตรวจเจอ (ข้อ 8) | ส่งมอบให้สะอาด |
| 7 | ตารางตรวจเทียบ Figma รายเฟรมให้เจ้าของหน้า (ข้อ 9) | เทียบ UI ที่ยังไม่ได้ตรวจ |

### 1.2 ไม่ทำ (Out of scope)

- realtime ข้ามเครื่อง / ข้ามอุปกรณ์ · backend, ฐานข้อมูลจริง, WebSocket, API route (ห้ามตาม AGENTS ข้อ "ขอบเขตตอนนี้")
- กล้อง CCTV, AI อ่านป้าย, payment gateway จริง (ทุกอย่างเป็น mock)
- แก้ **ข้อมูลใน seed** ให้ตรงกันข้ามหน้า (README ข้อ 8: แต่ละหน้าใช้ตัวเลขตามเฟรมของตัวเอง) · ความไม่ตรงของ **ข้อมูล** กับ Figma ไม่นับเป็นบั๊กในเอกสารนี้
- `proxy.ts` (ทีมถือว่าเป็นงาน backend)
- การเทียบทุกเฟรมย่อยของ Figma ให้ครบ: รอบแรก (9 พ.ย.) เทียบเฉพาะเฟรมหลักและ state สำคัญ (ข้อ 8.2) ส่วนที่เหลืออยู่ในข้อ 8.1 และข้อ 9

### 1.3 เกณฑ์สำเร็จของทั้งงาน (Definition of Done)

1. ทำตาม **สคริปต์สาธิต** (ข้อ 6) ได้ครบทุกขั้นโดยไม่ refresh หน้าใดเลย
2. restart `next start` แล้ว เปิดหน้าใดก็ได้ (หรือแท็บที่เปิดค้างหลังไม่เกิน 10 วินาที) ข้อมูลทุกโดเมนกลับเป็น seed
3. ไม่มีหน้าไหนอ่านข้อมูลธุรกรรมจาก seed ตรง ๆ (`getSessions()` · `getPayments()` · `getFloors()`) ยกเว้นตัวตรวจ seed ฝั่ง server ที่ระบุไว้
4. `npx tsc --noEmit` · `npm run lint` (0 error) · `npm test` · `npm run build` ผ่าน
5. ตรวจที่ 1440px (Admin) · 390px (Customer) · 1920×1080 / 1080×1920 / 1280×1024 (Kiosk) ทั้งธีมสว่างและมืด (ไม่ overflow · console ไม่มี error · ไม่มี hydration warning)
6. บั๊กระดับ High / Medium ในข้อ 8 ถูกแก้หรือมีเหตุผลที่ PM รับทราบ

---

## 2. สถานะปัจจุบัน (As-is) — ตรวจจากโค้ด

### 2.1 สิ่งที่มีอยู่แล้ว (ต่อยอดได้ ไม่ต้องสร้างใหม่)

| เรื่อง | ที่อยู่ | หมายเหตุ |
|---|---|---|
| Store ใน localStorage | `src/db/store.ts` (`createStore`) | key `autoparking:v1:<โดเมน>` · อ่านครั้งแรกจาก seed · ตรวจรูปแบบก่อนใช้ · fallback in-memory · `subscribe` / `useSyncExternalStore` |
| ซิงก์ข้ามแท็บ | `store.ts` → `onStorage` (`window.addEventListener("storage")`) | แท็บอื่นอ่านค่าใหม่ทันทีที่แท็บหนึ่งเขียน · **ใช้ได้แล้วกับทุก store** |
| Store 11 โดเมน | `audit` · `settings` · `prefs` · `users` · `slot-icons` · `sessions` · `payments` · `slot-types` · `parking-lot-types` · `slot-capacities` · `floors` | โดเมนอื่นเป็น seed ล้วน (README ข้อ 8) · **สถานะ 16 พ.ย.:** เดิมเขียนว่า 7 โดเมน · เพิ่ม `parking-lot-types` (PR #68) และ `slot-capacities` (branch developer-tools) |
| Reset เมื่อ restart | `BootSync` (`src/app/_components/boot-sync.tsx`) → `getBootId()` → `syncBootId()` | **ทำงานครั้งเดียวตอนโหลดหน้า** (`useEffect` ครั้งเดียว) แท็บที่เปิดค้างไม่เห็นการ restart จนกว่าจะโหลดใหม่ |
| โหมดจำลอง Kiosk | `/kiosk/entry?demo=1` · `/kiosk/exit?demo=1` (`kiosk-gate-view.tsx`) | ปุ่ม "จำลองอ่านป้ายทะเบียน" · "จำลองรับชำระเงิน" · "จำลองรถออกจากลานจอด" · "เปิดหน้าชำระเงิน" · ไม่มีฟอร์มกรอก | **สถานะ 16 พ.ย.: แทนที่แล้วด้วย flow 3 ขั้นโดยไม่มี `?demo=1` (ดูหัวเอกสาร)**
| session / payment สด | `sessions-store.ts` (`createSession` · `updateSession`) · `payments-store.ts` (`recordMockPayment`) | Kiosk สร้าง session · `/pay` จ่ายแล้วบันทึก payment + ตั้ง `fee` + Audit |
| ผังที่แก้ได้ | `parking-layout-store.ts` (`useParkingLayout` · `saveParkingLayout`) | Dashboard · Heat Map · Settings · Financial · Kiosk · `/pay` อ่านผังนี้แล้ว (PR #60) |
| Audit | `audit()` ใน `src/db/audit/audit.ts` | เรียกจาก login/logout · Users · Settings · Parking Layout · Kiosk · Customer · Export |
| ตัวตรวจ session ฝั่ง browser | `sessions-store.ts` (`isStoredSessionList`) | ยอมรับช่องที่อยู่ในผังที่แก้ **หรือ** ใน seed → ลบช่องไม่ทำให้ sessions ถูก reset |

### 2.2 แผนที่ข้อมูล: หน้าไหนอ่านอะไร (ช่องว่างของ realtime)

✅ = อ่านข้อมูลสด (store hook) · ⚠️ = อ่านบางส่วนสด · ❌ = อ่าน seed / fixture (ไม่ขยับ)

| หน้า | ข้อมูล | แหล่งปัจจุบัน | Realtime | ไฟล์ |
|---|---|---|---|---|
| Parking Layout | ผัง / สถานะช่อง | store `floors` | ✅ | `parking-layout-view.tsx` |
| Dashboard | จำนวนช่อง · แจ้งเตือน · ว่างแยกประเภท | store `floors` | ✅ | `dashboard-data.ts` (`slotCounts` · `slotAlerts` · `freeByType`) |
| Dashboard | KPI (รายรับ · รถเข้า · เวลาจอดเฉลี่ย) · กราฟเข้า–ออกรายชั่วโมง · รายรับ 14 วัน · การ์ดเปรียบเทียบ | fixture `reports/dashboard.json` + `financial.json` | ❌ | `dashboard-view.tsx` · `reports.ts` (`getDashboard` · `getDailyRevenue` · `getVehicleComparison`) |
| Dashboard | ความเคลื่อนไหวล่าสุด (แถว) | `getSessions()` = **seed** | ❌ | `dashboard-data.ts:65` (`recentActivity`) |
| Dashboard | ความเคลื่อนไหวล่าสุด (ตัวนับ "190 รายการ") | fixture | ❌ | `getRecentActivityCount()` |
| Dashboard | ข้อความ "ข้อมูลล่าสุด 17 ต.ค. 2026 22:00" | ค่าคงที่ | ❌ | `dashboard-view.tsx:30` |
| Financial Overview | แถวรายการชำระ | `getSessions()` + `getPayments()` = **seed** | ❌ | `payment-rows.ts:44,51` |
| Financial Overview | KPI · กราฟ · แยกตามประเภท / ระยะเวลา | fixture `reports/financial.json` | ❌ | `reports.ts` (`getFinancial`) |
| Activity Log | ตารางรายการเข้า–ออก | `getSessions()` = **seed** | ❌ | `activity-log-view.tsx:132` |
| Activity Log | KPI · ช่วงเวลาหนาแน่น · กราฟประเภทรถ | คำนวณจาก seed sessions + fixture | ❌ | `activity-stats.ts` · `reports/activity.json` |
| Heat Map | แผนที่ / อันดับ (ตามผัง) | store `floors` (รูปทรง) + fixture `reports/heat-map.json` (จำนวนครั้ง) | ⚠️ | `heat-map-view.tsx` · `reports.ts` |
| Heat Map | หัวกราฟ "… ครั้งที่จอด" · จำนวนครั้ง / ชั่วโมง / อัตราการใช้ | fixture | ❌ | `data.header` ใน `heat-map.json` |
| Customer Web `/pay` | ค้นหาทะเบียน | `useSessions()` = seed + store `sessions` | ✅ | `sessions-store.ts` |
| Customer Web `/pay/checkout` (เดิม `/pay/[sessionId]`) | ตรวจ session ฝั่ง server | seed + รูปแบบ id (`sess_<uuid v4>`) ผ่าน query `vehicle` | ⚠️ (session สดผ่านด้วยรูปแบบ id) | `pay/checkout/page.tsx` · **สถานะ 16 พ.ย.:** route `[sessionId]` ถูกลบแล้ว |
| Kiosk | ช่องว่างแยกประเภท · ค่าจอด | store `floors` · `settings` · `payments` | ✅ | `kiosk-gate-view.tsx` |
| Audit Logs | รายการ | store `audit` | ✅ | `audit-logs-view.tsx` |
| Settings | ค่า · ประเภทช่อง · ตัวนับช่องที่ใช้อยู่ | store `settings` · `slot-types` · `floors` | ✅ | `*-settings-tab.tsx` |

> สรุป: **ธุรกรรมสด (session / payment) มีแล้วใน store แต่หน้า Admin เกือบทั้งหมดยังไม่อ่าน** และตัวเลขสรุปทั้งหมดเป็น fixture ที่คำนวณไว้แล้ว นี่คือก้อนงานใหญ่ที่สุด (Phase 3–4)

---

## 3. ข้อตัดสินใจเรื่องออกแบบ

### 3.0 คำตอบของ PM (P0-1 · 9 พ.ย. 2026)

| ข้อ | เรื่อง | คำตอบ |
|---|---|---|
| D1 | ตัวเลขสรุปของรายงาน | **A: fixture + ผลจากรถ / เงินที่เกิดหลัง boot** (ตัวเลขเริ่มต้นตรง Figma) |
| D2 | สถานะช่องจอด | Kiosk เขียนผ่าน `occupySlot` / `releaseSlot` ใน store `floors` · ตัวแก้ผังนำสถานะล่าสุดทับ draft ตอนบันทึก · **ไม่แยก store** |
| D3 | นาฬิกา / เวลาของ seed | ใช้เวลาจริง · เลื่อนวันที่ seed sessions / payments ตอนโหลด · เลิกใช้ `demoNow` |
| D4 | ประเภทรถของรถที่จำลอง | **ฟอร์มขาเข้ามีช่องเลือกประเภทรถ** (เปลี่ยนจากคำแนะนำเดิมที่ให้ใช้ `null`) |
| D5 | ทะเบียนซ้ำ / จังหวัด | จังหวัดเลือกจาก 77 จังหวัด · ทะเบียน + จังหวัดซ้ำกับรถที่ยังจอดอยู่ → ปฏิเสธ · ต่างจังหวัดคือคนละคัน · ขาออกไม่พบ → "อ่านไม่สำเร็จ" |
| D6 | reset ในแท็บที่เปิดค้าง | `BootSync` เช็กทุก 5 วินาที + `visibilitychange` · เจอเปลี่ยน → reset + reload + Toast (ข้อความตอนทำ Phase 5 ให้ PM อนุมัติ) |
| D7 | แท็บเดโม | 4–5 แท็บใน browser เดียว โดเมนเดียว · ห้าม Private/Incognito |
| D8 | ปุ่มจำลอง | อยู่หลัง `?demo=1` · README ข้อ 1 ระบุ URL เดโม |

> ข้อ 3.1 ด้านล่างเก็บเหตุผลและทางเลือกเดิมไว้เป็นบันทึก · ที่ขัดกับตารางนี้ให้ถือตารางนี้

### 3.1 ที่มา: ทางเลือกและเหตุผลของแต่ละข้อ

> แต่ละข้อมี **คำแนะนำ** ของผู้เขียนเอกสาร (PM ตัดสินครบแล้วตามข้อ 3.0)

### D1 — ตัวเลขสรุปของรายงานจะ "ขยับตามรถที่จำลอง" อย่างไร (ใหญ่ที่สุด · กระทบ Phase 4)

ปัญหา: Dashboard / Financial / Activity / Heat Map ใช้ fixture ที่คำนวณไว้ให้ตรงเฟรม Figma (เช่น "รถเข้า 181 คัน", "รายรับ ฿10,080") ซึ่ง **ไม่ได้มาจาก** `sessions.json` (48 คัน) ถ้าคำนวณใหม่จาก sessions ล้วน ตัวเลขตามเฟรม Figma จะหาย

| ทางเลือก | วิธี | ข้อดี | ข้อเสีย |
|---|---|---|---|
| **A (แนะนำ) Delta overlay** | ค่าที่แสดง = fixture (ตั้งต้นตาม Figma) + ผลจาก session/payment ที่เกิดหลัง boot (id ไม่อยู่ใน seed) | ตอนเปิดครั้งแรกตรง Figma ทุกตัวเลข · รถที่จำลองทำให้ตัวเลขขยับถูกทิศ · ไม่ต้องแก้ seed | ต้องเขียนตัวรวมค่า (aggregator) ต่อ widget · ค่า "เวลาจอดเฉลี่ย" ต้องรวมแบบถ่วงน้ำหนัก |
| B คำนวณใหม่ทั้งหมดจาก sessions | ทุกตัวเลขมาจาก sessions/payments | โค้ดสะอาด ตรงกันทุกหน้า | ตัวเลข Figma หายตั้งแต่เปิดครั้งแรก ต้องปรับ seed ให้ครบทุกช่วงเวลา (วัน/สัปดาห์/เดือน/ปี) |
| C ตัวเลขสรุปไม่ขยับ | เฉพาะตารางรายการขยับ | งานน้อยที่สุด | ไม่ตรงเป้าหมาย "จำลองทุกอย่าง" |

ผลต่อแผน: ถ้าเลือก A งาน Phase 4 ตามข้อ 5.4 · ถ้าเลือก B ต้องเพิ่มงานสร้าง seed ใหม่ (+5–8 วัน) และตัดข้อ "ตรงเฟรม Figma" ออกจากเกณฑ์สำเร็จ

### D2 — ใครเป็นผู้เขียน "สถานะช่อง" และจะไม่ชนกับตัวแก้ผัง

ปัญหา: ตอนนี้สถานะช่อง (`free | occupied | disabled | unknown`) อยู่ใน store `floors` พร้อมรูปทรงผัง และหน้า Parking Layout (โหมดแก้ไข) ถือ **ฉบับร่าง (draft)** ทั้งผังไว้ในหน่วยความจำจนกดบันทึก · ถ้า Kiosk เปลี่ยนสถานะช่องระหว่างที่คนแก้ผังค้างอยู่ แล้วกดบันทึก ฉบับร่างจะ **เขียนทับสถานะใหม่** (race)

คำแนะนำ: ให้ Kiosk เขียนผ่านฟังก์ชันเฉพาะ `occupySlot` / `releaseSlot` ใน `parking-layout-store.ts` และให้ตัวแก้ผังตอน **บันทึก** นำสถานะล่าสุดจาก store มาทับสถานะใน draft ของช่องที่ id ตรงกัน (สถานะไม่ใช่สิ่งที่ผู้แก้ผังกำหนดอยู่แล้ว: แผงตั้งค่าช่องเขียนว่า "ว่าง / ไม่ว่าง จะมาจากเซนเซอร์ IoT") · ช่องที่ผู้แก้ผังกด "ปิดใช้งาน/ซ่อมบำรุง" (`disabled`) ยังเป็นของผู้แก้ผัง

ทางเลือกอื่น: เก็บสถานะแยก store (`slot-status`) แล้วให้ทุกหน้าคำนวณ "สถานะจริง = overlay ?? สถานะในผัง" — สะอาดกว่าแต่แตะทุก reader ของผังอีกรอบ (≈ +2–3 วัน)

### D3 — นาฬิกาของระบบ และเวลาของ seed session

ปัญหา: `kiosk-gate-view.tsx:115` (`demoNow`) ล็อกเวลาเป็น **17 ต.ค. 2026 21:55** สำหรับ session ที่เข้าวันที่ 17 ต.ค. เพราะ seed `sessions.json` อ้างวันที่ตามเฟรม Figma · ถ้าใช้เวลาจริง (วันนี้ 9 พ.ย.) รถที่ "ยังจอดอยู่" ตั้งแต่ 17 ต.ค. จะมีค่าจอดหลายพันบาท · ส่วน Audit seed แก้ปัญหานี้ด้วย `shiftSeedDates()` (เลื่อนวันที่ให้รายการล่าสุดเป็น "เมื่อวาน")

คำแนะนำ: ใช้นาฬิกาจริงทุกที่ แล้วเลื่อนวันที่ของ seed sessions / payments ตอนโหลด (ฝั่ง client เหมือน `shiftSeedDates`) ให้ session ที่ยังจอดอยู่เริ่มภายใน 2–6 ชั่วโมงก่อน "ตอนนี้" ถ้าไม่เลื่อน ต้องคง `demoNow` ไว้และให้ session ที่จำลองใช้เวลาจริง (สองระบบเวลาในหน้าเดียว → ยุ่งกว่า)

### D4 — ประเภทรถ (`vehicleType`) ของรถที่จำลอง — **PM ตัดสินแล้ว: ฟอร์มขาเข้ามีช่องเลือกประเภทรถ**

ตัดสินใจ (9 พ.ย. 2026): ฟอร์มจำลองขาเข้ามี **ช่อง "ประเภทรถ"** นอกเหนือจาก ทะเบียน · จังหวัด · ช่องจอด เพื่อให้รถที่จำลองนับในการ์ดเปรียบเทียบประเภทรถ (Dashboard) และกราฟประเภทรถ (Activity Log)

รายละเอียดที่ผู้เขียนเอกสารกำหนดเอง (PM ปรับได้ตอนทำ Phase 2):
- ตัวเลือก = `VEHICLE_TYPES` ใน `src/db/sessions/session-schema.ts` (5 แบบ: Sedan · SUV · Pickup · Hatchback · Van / MPV · **19 พ.ย.: ลบประเภท "รถไฟฟ้า" ออกจากระบบตามคำสั่ง PM**) ซึ่งแมปกับ `ActivityVehicleType` (`sedan · suv · pickup · hatchback · van`) ของ Dashboard / Activity Log อยู่แล้ว
- **บังคับเลือก** (ไม่มีค่า `null` ในฟอร์ม) ค่าเริ่มต้นว่าง เพื่อให้ผู้จำลองเลือกเอง · `null` ยังคงใช้ได้ใน seed (กล้องไม่จัดประเภท)
- **ไม่ผูกกับประเภทช่อง** (รถไฟฟ้าจอดช่อง EV หรือช่องทั่วไปก็ได้) เพื่อไม่เพิ่มกฎที่ Figma ไม่มี · ถ้า PM ต้องการให้ช่อง EV / ผู้พิการจำกัดประเภทรถ ให้แจ้งก่อน P2-3
- ขาออก **ไม่ถามประเภทรถ** (ใช้ค่าจาก session ที่ค้นเจอ)
- ชื่อป้าย/ข้อความของช่องนี้ต้องให้ PM อนุมัติ (Figma ไม่มี) · ใช้ component เลือกค่ากลาง ไม่ออกแบบใหม่

### D5 — "ทะเบียนซ้ำ" และ "จังหวัด"

- จังหวัด: เลือกจากรายการ **77 จังหวัด** (ไฟล์ใหม่ P2-1) ไม่ให้พิมพ์เอง เพื่อให้ชื่อจังหวัดตรงกันทุกหน้า · หมายเหตุ (อัปเดต 9 พ.ย.): Figma ปรับให้การค้นที่ `/pay` เทียบ **ทะเบียน + จังหวัดตรงกันทั้งคู่** (ช่องจังหวัดเป็น Combobox ใช้รายการ 77 จังหวัดของ P2-1 ร่วมกับฟอร์มจำลอง Kiosk · เฟรม 17.14 / 17.15) และยกเลิกหน้าเลือกรถ 17.8 เพื่อความเป็นส่วนตัว · **โค้ดยังเป็นแบบเดิม** (เทียบทะเบียนอย่างเดียว ตัดช่องว่าง + ตัวพิมพ์ใหญ่ แล้วใช้ `includes` · `normalizePlate()` อยู่ใน `pay-search-view.tsx:39`) ต้องเปลี่ยนเป็นเท่ากันทั้งค่าและเพิ่มเงื่อนไขจังหวัด → งานใหม่ P2-10 ด้านล่าง
- รถเข้าซ้ำ: ถ้า ทะเบียน (normalize) + จังหวัด ตรงกับรถที่ **ยังจอดอยู่** → ปฏิเสธ ขึ้น state "อ่านไม่สำเร็จ" พร้อมข้อความอธิบายในฟอร์ม (ไม่สร้าง session ซ้ำ) · ทะเบียนเดียวกันต่างจังหวัดถือเป็นคนละคัน (ตรงกับกรณี กข 1234 กรุงเทพฯ / นนทบุรี ใน seed)
- ขาออกไม่พบรถที่จอดอยู่ → state "อ่านไม่สำเร็จ" (เฟรม 16.5 · ตรวจข้อความกับ Figma)

### D6 — การ reset เมื่อ restart ในแท็บที่เปิดค้าง

คำแนะนำ: ให้ `BootSync` เช็ก `getBootId()` ซ้ำทุก 5 วินาที และเมื่อแท็บกลับมา visible (`visibilitychange`) · ถ้า boot ID เปลี่ยน → `resetStore()` แล้ว `location.reload()` พร้อม Toast สั้น ๆ (ข้อความต้องผ่าน PM เพราะ Figma ไม่มี) · ต้นทุน: Server Action 1 ครั้ง / 5 วินาที / แท็บ ยอมรับได้สำหรับ demo · ถ้า server ดับอยู่ (`fetch` ล้มเหลว) ไม่ทำอะไร (เหมือนเดิม)

### D7 — เดโมต้องเปิดแท็บไหนบ้าง

คำแนะนำสคริปต์สาธิต (ข้อ 6): แท็บ 1 Admin (`/dashboard`) · แท็บ 2 Kiosk ขาเข้า · แท็บ 3 Kiosk ขาออก · แท็บ 4 Customer `/pay` (หน้าต่างมือถือ) · ทุกแท็บอยู่ใน **browser เดียวกัน โดเมนเดียวกัน** (ข้อจำกัดของ localStorage) · ห้ามเปิด Private/Incognito คนละหน้าต่าง

### D8 — ปุ่มจำลองต้องอยู่ที่ไหน และใช้ได้กับใคร

คำแนะนำ: คงหน้า Kiosk แบบ production (`/kiosk/entry`) ไว้ปราศจากปุ่มจำลอง และให้ปุ่มจำลองอยู่หลัง `?demo=1` เหมือนเดิม (ไม่มีระบบสิทธิ์ที่ฝั่ง Kiosk) · อัปเดต README ข้อ 1 ให้บอก URL เดโม

### 3.2 คำตัดสินของ PM ต่อ PR #68 "Update Setting Page" (14 พ.ย. 2026)

PR #68 ของ SKT-cloud (branch `feat/settings-parking-lot-types` · merge แล้วเมื่อ 14 พ.ย. 2026) เปลี่ยนโมเดลราคาจาก "ตามประเภทช่องจอด" เป็น "ตามประเภทลานจอด" ผลตรวจ (tsc · lint · test · build ผ่าน · ดูหน้าจริงที่ 1440px ไม่มี error) พบ 6 เรื่อง **PM อนุญาตทั้ง 6 ข้อ** (ตีความ: ยอมรับพฤติกรรมของ PR ตามที่เป็น ไม่ต้องแก้ก่อน merge · แต่ข้อ 1–4 ต้องมีงานต่อ ดูตารางด้านล่าง · ถ้า PM หมายถึงอย่างอื่น ให้แก้ตารางนี้ก่อนเริ่มงาน)

| # | เรื่อง | พฤติกรรมของ PR #68 | งานต่อ (เจ้าของ) |
|---|---|---|---|
| 1 | ราคาตามประเภทลานจอดยังไม่มีผลกับระบบ | `/pay` ยังเรียก `getPricePerHourForSlotType()` ซึ่งตอนนี้เป็น stub คืน `settings.pricePerHour` เสมอ · ไม่มีข้อมูลโยงช่อง / ชั้น / session ไปยังประเภทลานจอด · ราคาแยกตามประเภทช่องที่เคยใช้กับ `/pay` (PR #58) ถูกถอด · README ของผู้เขียนระบุว่า Customer Web / Kiosk ยังไม่ใช้ | B-39 · P6-7 |
| 2 | ลบประเภทช่องที่ยังมีช่องใช้อยู่ได้ | เดิมห้ามลบ (README 6.11) ตอนนี้ลบได้ทุกประเภท · ช่องที่ใช้ประเภทนั้นกลายเป็นประเภทที่ไม่มีแล้ว (หน้าไม่พัง: Dashboard ข้ามแถว · Parking Layout แสดงไอคอน / ป้าย "ประเภทช่องจอด" ทั่วไป · Financial แสดงว่าง) | B-40 · P6-8 |
| 3 | `totalSlotsByType` เป็นแหล่งข้อมูลที่สอง | จำนวนช่องทั้งหมดต่อประเภทเก็บและแก้ใน `settings.totalSlotsByType` แต่ผัง (`floors`) คือความจริงเดียวของจำนวนช่อง · ยังไม่มีหน้าไหนใช้ค่านี้ | B-41 · P6-9 | · **สถานะ 16 พ.ย.:** branch developer-tools ย้ายค่านี้ไป store `slot-capacities` (Settings.totalSlotsByType ยังเป็น API เดิม) และ Layout ใช้จำกัดจำนวนช่องต่ออาคารแล้ว แต่ผังยังเป็นความจริงเดียวของช่องที่วาง
| 4 | การ์ดตัวอย่างแท็บค่าจอดไม่มี "ช่วงเวลาออกจากที่จอด" | ไทม์ไลน์ 14:00 → ≤ 14:15 → 14:16 ของ Figma 10.3 หายไป (ข้อความนี้เหลือ 0 ครั้งใน branch) | B-42 · P6-10 |
| 5 | ไฟล์ใหม่ `src/components/functions.tsx` ไม่มีใครใช้ | มี `useCurrentDateTime` และ `THAI_PROVINCES` (77 จังหวัด) อยู่ในโฟลเดอร์ของ PM (`src/components/`) · ไม่มี import ที่ไหน · ใช้ `THAI_PROVINCES` เป็นรายการจังหวัดของ P2-1 / P2-10 ได้ | B-43 · P2-1 · P6-11 | · **สถานะ 16 พ.ย.:** ใช้แล้วโดย `/pay` (`formatMoney` · `PayCountdown` · `ParkingDetails` · `THAI_PROVINCES`) และ Kiosk (`THAI_PROVINCES`)
| 6 | แท็บ "ประเภทลานจอด" ใช้สิทธิ์เดียวกับ "ประเภทช่องจอด" | **สถานะ 16 พ.ย. (แทนที่ผล 14 พ.ย.):** เดิมแก้แล้วโดยเพิ่มสิทธิ์ `settings.parking-lot-types` (PR #70) · ต่อมา branch `feat/parking-layout-developer-tools` ซ่อนแท็บนี้และย้ายการจัดการอาคารเข้าแท็บประเภทช่องจอด PM อนุญาตทั้ง branch จึง **ถอนสิทธิ์ที่ 4 กลับเป็น 3 สิทธิ์** (`settings.slot-types` คุมอาคารด้วย) | ไม่มี · B-44 ปิดแล้ว |

ผลต่อแผนนี้: Settings มี 3 แท็บ (สถานะ 16 พ.ย. · เดิมเขียน 4) · store เป็น 11 โดเมน · ฟอร์มจำลอง Kiosk และงาน Realtime Phase 1–5 ไม่ขึ้นกับ PR นี้ ยกเว้น P2-1 ที่ใช้รายการจังหวัดร่วมกันได้ (ใช้แล้ว)

---

## 4. สถาปัตยกรรมที่เสนอ (สั้น)

```
 ┌──────────────┐   createSession / occupySlot / audit
 │ Kiosk entry  │ ───────────────────────────────┐
 └──────────────┘                                 ▼
 ┌──────────────┐   updateSession(exitAt) / releaseSlot       localStorage (autoparking:v1:*)
 │ Kiosk exit   │ ───────────────────────────────►  sessions · payments · floors · audit
 └──────────────┘                                 ▲   │  storage event → ทุกแท็บอ่านใหม่
 ┌──────────────┐   recordMockPayment             │   ▼
 │ Customer /pay│ ────────────────────────────────┘  useSessions · usePayments · useParkingLayout · useAuditLog
 └──────────────┘                                      │
                                                       ▼
                       ฟังก์ชันคำนวณ (pure) รับ sessions / payments / buildings เป็น parameter
                       → Dashboard · Activity Log · Financial · Heat Map (ผ่าน `useXxx()` ใน client component)
```

กฎที่ต้องรักษา (เหมือน PR #60 / AGENTS ข้อ 11):
- ฟังก์ชันคำนวณเป็น **pure** รับข้อมูลเป็น parameter · โมดูลฝั่ง server (`floors.ts` · `reports.ts` · `session-schema.ts` · `page.tsx`) **ห้าม import** `*-store.ts` (เป็น client module)
- อ่าน store ใน client component ผ่าน hook เท่านั้น (ห้ามอ่านตอน render บน server → hydration mismatch)
- ห้ามเรียก `localStorage` ตรง ๆ นอก `store.ts`

---

## 5. แผนงานแยกเฟส

> ขนาด: S ≤ 0.5 วัน · M 1–2 วัน · L 3+ วัน · "เจ้าของ" คือคนที่เสนอตาม README ข้อ 4 (ปรับได้)
> ทุก task: เขียน test ในเครื่อง (ไฟล์ `*.test.ts(x)` ไม่ commit) · PR เล็ก 1 เรื่อง · ชนิด branch ตาม AGENTS ข้อ 5

### Phase 0 — เตรียม (อ๊อด)

| ID | งาน | ขนาด | ผลลัพธ์ |
|---|---|---|---|
| P0-1 ☑ | PM ตอบ D1–D8 (ข้อ 3) | S | ตารางคำตอบข้อ 3.0 (9 พ.ย. 2026) |
| P0-2 ☑ | Authorize Figma MCP แล้วเทียบเฟรมตามข้อ 9 | M | ทำแล้ว 9 พ.ย. 2026: เทียบเฟรมหลักและ state สำคัญของทุกหน้า (ข้อ 8.2) · เฟรมย่อยที่เหลือดูข้อ 8.1 |
| P0-3 ☑ | ตั้ง checklist PR: lint · test · build · ตรวจ 1440/390/Kiosk ทั้ง 2 ธีม | S | `.github/pull_request_template.md` (GitHub ใส่ให้อัตโนมัติทุก PR) |
| P0-4 ☑ | แจ้งทุกคน: รันครั้งแรกหลัง pull ต้อง `npx next typegen` ก่อน `tsc` (ถ้ายังไม่เคย `npm run build`) | S | โน้ตใน README |

### Phase 1 — ฐานข้อมูลสดและเวลา (ต้น + ริว)

| ID | งาน | ไฟล์ | ขนาด | Acceptance |
|---|---|---|---|---|
| P1-1 | เพิ่ม `occupySlot(floorId, slotId): boolean` และ `releaseSlot(floorId, slotId): boolean` เขียนสถานะช่อง (`occupied` / `free`) ลง store `floors` · คืน `false` ถ้าช่องไม่มี / ไม่ว่าง (occupy) / ไม่ได้ `occupied` (release) · ห้ามแตะช่อง `disabled` / `unknown` | `src/db/floors/parking-layout-store.ts` | M | test: occupy ช่องว่าง → `true` และ `getParkingLayout()` เห็น · occupy ซ้ำ → `false` · release ช่องที่ไม่ถูกครอง → `false` · layout ที่บันทึกยัง valid | · **สถานะ 18 พ.ย.: ทำแล้วด้วยรูปแบบอื่น** — `claimDemoParkingSlot` / `releaseDemoParkingSlot` (`demo-parking-store.ts`) เขียน `occupied` + token `demoClaimId` ลงผัง และ `sessions-store` คืนช่องเมื่อ session ปิด (ใช้ token แทน `floorId + slotId` เพื่อให้ผู้ดูแลเปลี่ยนเลขช่องได้) · ไม่เพิ่ม `occupySlot` / `releaseSlot` ซ้ำ
| P1-2 | ตัวแก้ผังตอนกดบันทึก นำสถานะ `free`/`occupied` ล่าสุดจาก store มาทับ draft ตาม id (D2) | `parking-layout-view.tsx` (`save`) · `parking-editor-model.ts` | M | test: แก้ผังค้างไว้ → จำลองรถเข้า → กดบันทึก → ช่องนั้นยัง `occupied` | · **สถานะ 18 พ.ย.: ทำแล้ว** — Save รวมแบบ three-way merge (`layout-merge.ts`) จึงคงสถานะที่เปลี่ยนจากอีกแท็บ · มี test ยืนยันใน `layout-claims.test.ts` (ในเครื่อง)
| P1-3 | ช่องที่ถูกครอบครองแล้วถูกลบจากผัง: ให้ editor ถามยืนยัน (มี session จอดอยู่) หรือบล็อกการลบ | `parking-layout-view.tsx` (ลบช่อง) | S | ไม่มี session ค้างที่ชี้ช่องที่ไม่มีใน layout ใหม่โดยไม่มีเตือน | · **สถานะ 18 พ.ย.: ทำแล้วแบบ "ห้าม"** — `parkingLayoutChangeError` ปฏิเสธการลบ / ย้ายข้ามชั้นของช่องที่มีรถจอดอยู่ (`claimedSlotError`) · เปลี่ยนเลขช่องและคืนช่องตอนรถออกยังทำได้ · การลบช่องใน draft ที่ชนกับรถที่เพิ่งเข้าจากอีกแท็บขึ้นเป็น conflict ของ merge
| P1-4 | เวลา (D3): เลิกใช้ `demoNow` · เลื่อนวันที่ seed ของ sessions / payments ตอนโหลดฝั่ง client เหมือน `shiftSeedDates` | `kiosk-gate-view.tsx` · `src/db/sessions/*` · `src/db/payments/*` | M | session seed ที่ยังจอดอยู่ได้ค่าจอดสมเหตุสมผล (ไม่กี่ชั่วโมง) · ทดสอบ `?state=fee` ของ Kiosk ยังได้ตัวเลขใกล้เฟรม 16.2 | · **สถานะ 18 พ.ย.: ย้ายไปทำพร้อม Phase 4 · ตอนรวม `dashboard-financial` (PR ถัดมา) ทีมเลื่อนวัน seed แบบคงที่ +30 วัน จาก 17 ต.ค. เป็น 16 พ.ย. 2026 ทั้ง sessions / customer / payments / fixture รายงาน / `TODAY` / `REFERENCE_NOW` จึงยังไม่ใช่การเลื่อนตามเวลาจริง (D3) แต่ทำให้ seed อยู่ใกล้วันปัจจุบัน** — หน้าต่าง ๆ ยึดวันที่ตายตัว 17 ต.ค. (`TODAY` ใน Dashboard, `REFERENCE_NOW` ใน Activity Log, คีย์ช่วงของ Financial, `reports.ts`) ถ้าเลื่อน seed ก่อนแก้หน้าเหล่านี้ รายการ seed จะหายจากช่วงที่เลือก · ต้องเลื่อน fixture กับ anchor ของหน้าให้พร้อมกัน (และ seed ลูกค้า 3 คันวันที่ 15 พ.ย. ต้องเลื่อนด้วยเดลตาเดียวกัน)
| P1-5 | `useSessions()` / `usePayments()` / `useParkingLayout()` เป็นแหล่งเดียวของข้อมูลธุรกรรม · เพิ่ม eslint rule หรือ test กัน `getSessions()` / `getPayments()` ในโค้ดหน้า (นอกตัวตรวจ seed) | `eslint.config.mjs` หรือ test ใน `src/db` | S | grep ไม่เจอการเรียกตรงนอกที่อนุญาต | · **สถานะ 18 พ.ย.: ยังไม่ทำ** — Phase 3 แก้ตารางของสามหน้าให้อ่านผ่าน `useAllSessions()` / `usePayments()` แล้ว แต่ KPI / กราฟยังเรียก `getSessions()` / `getActivity()` (Phase 4) จึงเพิ่มกฎห้ามอ่าน seed ตรงหลัง Phase 4

### Phase 2 — Kiosk simulator (ต้น)

ผู้ใช้เห็นอะไร (ตรงที่ PM กำหนด):
- `/kiosk/entry?demo=1`: ปุ่ม **"จำลองรถเข้า"** → dialog กรอก **ทะเบียนรถ · จังหวัด · ประเภทรถ · ช่องจอด**
- `/kiosk/exit?demo=1`: ปุ่ม **"จำลองรถออก"** → dialog กรอก **ทะเบียนรถ · จังหวัด**
- หลังกด "ยืนยัน" จึงเดิน flow เดิมของจอ (อ่านป้าย 1.5 วิ → ผลลัพธ์)

| ID | งาน | ไฟล์ | ขนาด | Acceptance |
|---|---|---|---|---|
| P2-1 | รายการ 77 จังหวัด + ตัวตรวจ · **ถ้า PR #68 merge แล้ว ให้ใช้ `THAI_PROVINCES` (77 รายการ) จาก `src/components/functions.tsx` เป็นแหล่งเดียว** แทนการสร้างรายการซ้ำ (ย้ายไป `src/db/provinces/provinces.ts` แล้ว re-export ได้ ดูข้อ 3.2 รายการ 5) | ใหม่ `src/db/provinces/provinces.ts` (`getProvinces()` · `isProvince()`) | S | มี 77 รายการ ไม่ซ้ำ · ชื่อตรงกับที่ seed ใช้ ("กรุงเทพมหานคร" · "นนทบุรี" ฯลฯ) · test | · **สถานะ 18 พ.ย.: ทำแล้ว** (ใช้ `THAI_PROVINCES` จาก `src/components/functions.tsx`)
| P2-2 | ตัวช่วยทะเบียน: **ย้าย** `normalizePlate()` ที่มีอยู่ใน `pay-search-view.tsx:39` ไป `src/utils/plate.ts` แล้วเพิ่ม `isPlate()` (รูปแบบไทย `กข 1234` · `1กข 1234` · `ผบ 9370`) · ให้ `/pay` และ Kiosk ใช้ตัวเดียวกัน | ใหม่ `src/utils/plate.ts` · `pay-search-view.tsx` | M | เทียบแล้ว "กข1234" = "กข 1234" · test กรณีขอบ (ตัวเลขนำ · ช่องว่างเกิน · อักขระแปลก) · `/pay` ยังค้นได้เหมือนเดิม | · **สถานะ 18 พ.ย.: ทำแล้ว** — `src/utils/plate.ts` (`normalizePlate` เทียบ · `formatPlate` จัดช่องว่าง) ใช้ใน `/pay` Kiosk และ demo · ไม่ตรวจรูปแบบทะเบียน (PM ตัดสิน) จึงไม่มี `isPlate()`
| P2-3 | ฟอร์มจำลองขาเข้า (dialog `react-aria`) · ช่อง "ประเภทรถ" (บังคับเลือกจาก `VEHICLE_TYPES` · D4) · ช่อง "ช่องจอด" เลือกได้เฉพาะช่อง `free` ของชั้น `b1` จัดกลุ่มตามประเภทช่อง · ปุ่มยืนยันปิดจนกว่าฟอร์มถูกต้อง · error ใต้ช่อง | ใหม่ `src/app/kiosk/_components/entry-sim-dialog.tsx` | M | ครบ 4 ช่อง (ทะเบียน · จังหวัด · ประเภทรถ · ช่องจอด) · ตรวจรูปแบบ · ไม่ให้ส่งซ้ำ · ใช้ component กลาง (`Input` · `Button` · `Dialog`) · token ล้วน | · **สถานะ 18 พ.ย.: ทำที่ `/kiosk/demo`** (ไม่ใช่ dialog ในหน้า Kiosk) — เพิ่มช่อง "ประเภทรถ" บังคับเลือก · ช่องจอดสุ่มเฉพาะช่องที่เหมาะกับประเภทรถ (`slotTypePreference`) ไม่มีให้เลือกช่องเอง (PM ตัดสิน)
| P2-4 | ฟอร์มจำลองขาออก | ใหม่ `src/app/kiosk/_components/exit-sim-dialog.tsx` | M | ครบ 2 ช่อง · เสนอรายการรถที่จอดอยู่เป็นตัวช่วย (autocomplete) ไม่บังคับ | · **สถานะ 18 พ.ย.: ทำที่ `/kiosk/demo`** — เลือกรถที่ยังจอด เห็นยอดค่าจอด ออกได้เมื่อชำระแล้ว + ปุ่ม "ชำระจำลอง (QR)" (ไม่ลง Audit)
| P2-5 | เครื่องสถานะขาเข้า: `waiting → reading → success / full / failed` · success: `createSession` (มี `slot`) + `occupySlot` + Audit · ถ้า `occupySlot` คืน `false` (ถูกจองระหว่างกรอก) → `failed` · ทะเบียนซ้ำ (D5) → `failed` พร้อมสาเหตุ | `kiosk-gate-view.tsx` (`startRead` แยกเป็น module ย่อย) | L | test: เข้าสำเร็จ 1 คัน → `sessions` +1 · ช่องเป็น `occupied` · Audit +1 · ซ้ำ → ไม่สร้าง | · **สถานะ 18 พ.ย.: ยกเลิก** — `/kiosk/entry` คงเป็นหน้าตัวอย่าง (PM ตัดสิน) การสร้าง session + `occupied` ทำที่ `/kiosk/demo`
| P2-6 | เครื่องสถานะขาออก: ค้นรถจาก ทะเบียน+จังหวัด (ไม่ใช่ "คันล่าสุด") · ไม่พบ → `failed` · พบ → `fee` / `web-paid` (คำนวณจาก `settings` + payments ด้วยเวลาจริง) · เมื่อจ่ายเสร็จและครบเวลา → `updateSession(exitAt)` + `releaseSlot` + Audit | `kiosk-gate-view.tsx` | L | test: เข้า → ออกไม่จ่าย → เห็น `fee` · จ่ายจาก `/pay` ในอีกแท็บ → Kiosk เปลี่ยนเป็น `web-paid` ทันที · ออกแล้วช่องกลับ `free` | · **สถานะ 18 พ.ย.: ทำที่ `/kiosk/demo`** (ค้นจากรายการรถที่ยังจอด ไม่ใช่ทะเบียน+จังหวัด) · `/kiosk/exit` คงเป็นหน้าตัวอย่าง
| P2-7 | ลบค่า hard-code: ทะเบียน "ผบ 9370" · `sess_demo` · `sess_016` · `vehicleType: "Sedan"` · ใช้ `?state=` เดิมสำหรับเทียบเฟรมเท่านั้น (ข้อมูลตัวอย่างอยู่ในไฟล์เล็กแยก `kiosk-fixtures.ts`) | `kiosk-gate-view.tsx` | M | ไม่มีสตริงทะเบียนตัวอย่างใน flow จริง · `?state=` ทุกค่ายังเปิดได้ | · **สถานะ 18 พ.ย.: ยกเลิก** — หน้า Kiosk จริงเป็นหน้าตัวอย่าง
| P2-8 | แก้ UI Kiosk ให้ตรง Figma ตามข้อ 8.2 (B-01 · B-02 · B-33–B-36): การ์ดสถานะและข้อความ state `failed` · ชิปมุมขวาบน · ป้ายทะเบียนใช้ `Plate` กลาง + จังหวัด + ประเภทรถ + ช่องจอด · วันที่เต็มในเวลาเข้า/ออก · การ์ดค่าจอด + QR · ภาพกล้อง | `kiosk-gate-view.tsx` (`statusHeading` · `CameraScene` · การ์ดทะเบียน / ค่าจอด) | L | เทียบเฟรม 18.2 · 18.3 · 16.2 · 16.5 ผ่าน (แคปคู่กัน) · ข้อความใหม่ที่ Figma ไม่มีต้องได้รับอนุมัติ | · **สถานะ 18 พ.ย.: ยกเลิก** — ไม่แตะงาน SKT-cloud
| P2-9 | Responsive 3 ขนาดจอของ dialog (1920×1080 · 1080×1920 · 1280×1024) | `entry-sim-dialog.tsx` · `exit-sim-dialog.tsx` | S | ไม่ล้น · ปุ่มกดได้ทุกจอ | · **สถานะ 18 พ.ย.: ไม่จำเป็น** (ไม่มี dialog)
| P2-10 | Customer `/pay` ค้นด้วย **ทะเบียน + จังหวัด** ตาม Figma 17 / 17.1 / 17.2 / 17.14 / 17.15 (9 พ.ย.): เพิ่มช่อง "จังหวัด" เป็น Combobox พิมพ์ค้นหาได้ (ใช้ `getProvinces()` จาก P2-1) · เปลี่ยนการค้นเป็นทะเบียน (normalize) เท่ากันทั้งค่า **และ** จังหวัดตรงกัน · เจอ 1 คัน → 17.3 · ไม่พบ → 17.2 · ปุ่มค้นหากดไม่ได้จนเลือกจังหวัด · **ลบ** `PlateMatchCard` · `EntrySnapshot` · รายการผลการค้นหาหลายคัน (17.8 ยกเลิกเพื่อความเป็นส่วนตัว) | `pay-search-view.tsx` · ใหม่ `src/components/tailgrids/core/combobox.tsx` · `customer-sessions.json` (ตรวจว่ายังมีเคสทดสอบ) | M | ทะเบียนตรงแต่จังหวัดต่าง = ไม่พบ · ไม่มีหน้ารายการเลือกรถ · ไม่แสดงรูป / เวลาเข้าของรถคันอื่น · ตรงเฟรม 17.14 / 17.15 | · **สถานะ 18 พ.ย.: ทำแล้ว** (ทะเบียน + จังหวัด 77 จังหวัด · ไม่มีหน้ารายการรถคล้าย)

### Phase 3 — ให้หน้าอ่านข้อมูลธุรกรรมสด (ตาล + ฟ่า)

| ID | งาน | ไฟล์ | ขนาด | Acceptance |
|---|---|---|---|---|
| P3-1 | Activity Log ตารางใช้ `useSessions()` (เรียก `filterSessions(sessions, criteria)` ที่รับ parameter อยู่แล้ว) | `activity-log-view.tsx:132` | S | จำลองรถเข้า → แถวใหม่ในตารางทันที (แท็บอื่น) · สถานะ "จอดอยู่" | · **สถานะ 18 พ.ย.: ทำแล้ว** — อ่านผ่าน `useAllSessions()` (Customer seed ∪ store ไม่ซ้ำตาม id) · ช่วงเริ่มต้นยังเป็น 7 วันของ seed (PM เลือกคง seed ที่ 16 พ.ย.) จึงเพิ่มปุ่ม "วันนี้" ตั้งช่วงเป็นวันจริง · เวลาจอดของรถที่ยังอยู่นับถึงนาฬิกาจริง (`useDemoNow()`)
| P3-2 | Dashboard "ความเคลื่อนไหวล่าสุด" ใช้ `useSessions()` · ตัวนับ "ทั้งหมด N รายการ" มาจากจำนวนแถวจริง (ไม่ใช่ fixture 190) | `dashboard-data.ts` (`recentActivity(sessions)`) · `dashboard-view.tsx` · `recent-activity-card.tsx` | M | แถวใหม่ขึ้นบนสุดทันที · เลขหน้ารวมถูก | · **สถานะ 18 พ.ย.: ทำแล้ว** — เรียงด้วยเวลาเต็ม (ไม่ใช่แค่ HH:mm) · แถวที่ไม่ใช่วันนี้แสดงวันที่ใต้เวลา · ตัวนับ = จำนวนแถวจริง (เลิกใช้ `getRecentActivityCount()` ในหน้า)
| P3-3 | Financial `paymentRows(period, slotTypes, buildings, sessions, payments)` · view ใช้ `useSessions()` + `usePayments()` | `payment-rows.ts` · `financial-overview-view.tsx` | M | จ่ายที่ `/pay` → แถวใหม่ใน "รายการชำระเงิน" ของช่วงวันนี้ทันที · Export Excel มีแถวใหม่ | · **สถานะ 18 พ.ย.: ทำแล้ว** — view รวม sessions ผ่าน `useAllSessions()` · ช่วงวัน "วันนี้" (วันจริงที่หลังวัน seed ล่าสุด) อยู่ในตัวเลือก เริ่มจากตัวเลข 0 แล้วคำนวณจาก payments (`emptyDayFinancial`) · หน้าเปิดที่วัน seed ล่าสุดเหมือนเดิม · ยังไม่ได้เปลี่ยน signature ของ `paymentRows`
| P3-4 | `/pay/[sessionId]` ฝั่ง server ไม่ต้องรู้ session สด (ผ่านด้วยรูปแบบ id) แต่ฝั่ง client ต้องหา session จาก `useSessions()` · ถ้าไม่พบหลังโหลด → state "ไม่พบ" ตามเฟรม 17.2 (ไม่ใช่ error เปล่า) | `pay-session-checkout-view.tsx` | M | รถที่ Kiosk เพิ่งสร้าง → ค้นที่ `/pay` เจอ → จ่ายได้ · session id ที่ไม่มีจริง → state ไม่พบ |
| P3-5 | Activity Log / Dashboard อ่านจังหวัด / ทะเบียนที่ผ่านฟอร์ม (รูปแบบ normalize) ให้การแสดงผลไม่ต่างจาก seed (`Plate` กลาง) | `activity-log-view.tsx` (ลบ `Plate` ซ้ำ ใช้ `core/plate.tsx` ดู B-09) | S | UI เดิมไม่เปลี่ยน | · **สถานะ 18 พ.ย.: ยังไม่ทำ** — ตั้งใจไว้ Phase 4 (ลบ `Plate` ซ้ำ)

### Phase 4 — ตัวเลขสรุปขยับตามรถ (ตาล + ฟ่า + ต้น) — ตาม D1 ทางเลือก A

โครง: สร้างโมดูล pure `src/db/reports/live.ts` (ไม่ import store) ที่คำนวณ **delta** จาก `sessions` / `payments` ที่ **ไม่อยู่ใน seed** (เทียบ id กับ seed) แล้วให้ `getXxx(period, delta)` รวมกับ fixture · ทุก widget มีฟังก์ชัน `applyDelta` แยกเพื่อ test ได้

| ID | Widget | วิธีรวม | ขนาด | Acceptance |
|---|---|---|---|---|
| P4-1 | โมดูล `live.ts` + ชนิดข้อมูล `LiveDelta` (`entries` · `exits` · `revenue` · `stayMinutes[]` · รายชั่วโมง/วัน) + `splitSeedAndLive(sessions, payments)` | — | L | test ครบ: ไม่มี live → delta ศูนย์ → ผลเท่า fixture ทุกตัวเลข (snapshot) | · **สถานะ 18 พ.ย.: ทำแล้ว (PR Dashboard)** — `src/db/reports/live.ts` (pure) + `live-store.ts` (`useLiveDelta()`) · ฟังก์ชันรวม: `entriesBetween` · `revenueBetween` · `stayBetween` · `hourlyCounts` · `dailyCounts` · `dailyRevenue` · `mergeAverage` · ใช้ซ้ำใน PR Financial / Activity / Heat Map · สร้างแล้วเพียงส่วนที่ Dashboard ใช้
| P4-2 | Dashboard KPI: รถเข้า · รายรับ · เวลาจอดเฉลี่ย (ถ่วงน้ำหนัก) + % เทียบช่วงก่อน (คิดฐานเดิมจาก fixture) | `dashboard-view.tsx` · `reports.ts` | M | รถเข้า +1 ที่ Kiosk → "รถเข้า" +1 ใน ≤ 1 วินาที · จ่าย ฿X → "รายรับ" +X | · **สถานะ 18 พ.ย.: ทำแล้ว** — `applyRangeDelta` ใน `dashboard-live.ts` · เฉลี่ยเวลาจอดแบบถ่วงน้ำหนัก (ฐาน = จำนวน "รถเข้า" ของ fixture) · % คำนวณใหม่จากฐานที่ถอยกลับจาก fixture · "วันนี้" = วันจริง (fixture เป็นฐานของวันนี้/เมื่อวาน · คงช่วงกำหนดเอง = ไม่มีข้อมูล)
| P4-3 | Dashboard กราฟเข้า–ออกรายชั่วโมง · รายรับ 14 วัน (วันนี้) · การ์ดเปรียบเทียบประเภทรถ (รถที่จำลองมี `vehicleType` ทุกคัน · D4) | `in-out-chart.tsx` · `revenue-14d-card.tsx` · `compare-card.tsx` | L | แท่ง/เส้นของชั่วโมงปัจจุบันขยับ · tooltip ตรง | · **สถานะ 18 พ.ย.: ทำแล้วเฉพาะกราฟรถเข้า–ออก และรายรับ 14 วัน** (วันที่ของ fixture เลื่อนให้ 16 พ.ย. = วันนี้จริง) · **การ์ดเปรียบเทียบตามประเภทรถ (`compare-card.tsx`) เลื่อนไปทำพร้อม Activity Log** เพราะอ่านข้อมูลชุดเดียวกับ Activity (`activity.json` รายประเภท/รายวัน) · **อัปเดต 18 พ.ย. (PR Activity Log): การ์ดเปรียบเทียบตามประเภทรถทำแล้ว** — ใช้ `applyActivityDelta` ชุดเดียวกับ Activity Log · ช่วงเริ่มต้น = 7 วันล่าสุดจบวันจริง (ช่วงอื่น = ไม่มีข้อมูลตามเดิม) · รายรับต่อประเภทบวกการชำระสดผ่าน `liveRevenueByType` เฉพาะประเภทที่ fixture มีรายรับ (Sedan · SUV)
| P4-4 | Financial KPI · กราฟรายรับ · แยกประเภทช่อง / ระยะเวลาจอด (ช่วงวันนี้ / เดือนนี้ / ปีนี้) | `financial-overview-view.tsx` · `breakdown-card.tsx` · `revenue-chart.tsx` | L | ช่วงที่ไม่รวมวันนี้ ไม่เปลี่ยน · ช่วงที่รวมวันนี้ขยับ | · **สถานะ 18 พ.ย.: ทำแล้ว (PR Financial)** — `financialInputs()` + `buildFinancialData(inputs, …)` ใน `financial-live-data.ts`: ช่วงที่มี fixture = fixture + การชำระสด (ref ไม่อยู่ใน `payments.json`) · วันที่ไม่มี fixture (วันนี้) = คำนวณจาก payments ทั้งหมดของวันนั้น · ไม่เลื่อนวันที่ fixture (ต่างจาก Dashboard) จึง "วันนี้" ของ Financial ≠ "วันนี้" ของ Dashboard · ตัวเลข 16 พ.ย. เปลี่ยนจาก ฿2,740 / 48 รายการ (คำนวณจาก payments 52 แถว) เป็น ฿10,080 / 161 ตาม fixture · ตารางรายการชำระนับตามแถวที่มีจริง
| P4-5 | Activity Log KPI (เข้า · ออก · จอดอยู่ · เวลาจอดเฉลี่ย) · ช่วงเวลาหนาแน่น (heat grid) · กราฟประเภทรถ + ตารางสรุปตามประเภท | `activity-stats.ts` · `heat-grid.tsx` · `type-chart.tsx` | L | ตัวกรองวันที่/เวลา/ทะเบียนทำงานกับแถวสดด้วย | · **สถานะ 18 พ.ย.: ทำแล้ว (PR Activity Log)** — ช่วงเริ่มต้น = 7 วันล่าสุดที่จบวันจริง (`defaultCriteria(today)` · `today` ส่งจาก `page.tsx`) · ค่าเริ่มต้น = fixture (เลื่อนวันที่ให้ 16 พ.ย. = วันนี้) + รถสดผ่าน `applyActivityDelta` (KPI · เวลาจอดเฉลี่ยถ่วงน้ำหนัก · heat grid · กราฟรายชั่วโมง/รายวัน/รายประเภท · ตารางสรุปตามประเภท · แถบ "N รายการ") · **ตัวกรองอื่นคำนวณจากรถรายคันทั้งหมดตามเดิม จึงตัวเลขเล็กกว่าค่าเริ่มต้นมาก (fixture ไม่มีข้อมูลรายคันให้ตัดช่วงย่อย · ไม่เพิ่มข้อความเตือนในหน้า)** · ปุ่ม "วันนี้" (เฟส 3) ยังอยู่ · ข้อความ "ค่าตั้งต้น: 7 วันล่าสุด" กลับเป็นข้อความของ Figma
| P4-6 | Heat Map: จำนวนครั้ง / ชั่วโมงรวม / อัตราการใช้ของช่องที่รถจอดจริง (บวกจาก session สดตามช่อง) · หัวกราฟ "… ครั้งที่จอด" · อันดับ · ค่าเฉลี่ยตามแถว · ช่วงเวลาที่เริ่มจอด | `heat-map-model.ts` · `reports.ts` | L | ช่องที่รถเข้า → จำนวนครั้ง +1 · สีระดับเปลี่ยนตามช่วง legend | · **สถานะ 18 พ.ย.: ทำแล้ว (PR Heat Map)** — `applyHeatDelta` + `liveVisits` ใน `heat-live.ts`: รถสดที่เวลาเข้าอยู่ใน 7/30/90 วันที่จบวันจริง นับเป็นครั้งของช่อง (จับคู่อาคาร + ชั้น + ช่อง · รถ seed ที่ไม่มีข้อมูลอาคาร = อาคารแรก) · ชั่วโมงรวมนับถึงเวลาออก/เวลาปัจจุบัน ปัดต่อช่อง · อัตราการใช้ = ชั่วโมง ÷ (วัน × 24) · legend/สี/อันดับ/ใช้บ่อย-น้อย/ค่าเฉลี่ยตามแถว/การ์ดช่อง/Export อ่านข้อมูลที่รวมแล้ว (ฟังก์ชันใน `reports.ts` รับ `data` เป็นอาร์กิวเมนต์ท้ายแบบไม่บังคับ) · ชั้นที่ไม่มี fixture แสดง heat จากรถสดล้วน · ช่องที่ไม่มี panel แต่มีรถสดแสดงกราฟชั่วโมงเริ่มจอดจากรถสดล้วน (บางส่วน)
| P4-7 | ข้อความเวลา "ข้อมูลล่าสุด …" ของ Dashboard ใช้เวลาจริง (หรือตัดออกถ้า Figma ไม่ต้องการ · ถาม PM) · ถ้าเพิ่ม `LiveBadge` ที่การ์ดอื่น ต้องมั่นใจว่าการ์ดนั้นอ่านข้อมูลสดแล้ว | `dashboard-view.tsx` | S | — | · **สถานะ 18 พ.ย.: ทำแล้ว** — "ข้อมูลล่าสุด" ใช้ `useDemoNow()` · "วันนี้ถึง HH:mm" ของการ์ดรายรับ 14 วันใช้เวลาจริง
| P4-8 | เอกสาร: README ข้อ 8 (ตาราง `reports`) · AGENTS ข้อ 11 (แหล่งข้อมูลสด · ห้ามอ่าน seed ตรง) | `README.md` · `AGENTS.md` | S | — |

### Phase 5 — Restart reset ครอบคลุมแท็บที่เปิดค้าง (อ๊อด)

| ID | งาน | ไฟล์ | ขนาด | Acceptance |
|---|---|---|---|---|
| P5-1 | `BootSync` เช็ก boot ID ทุก 5 วินาที + `visibilitychange` · เจอเปลี่ยน → `resetStore()` + `location.reload()` (D6) | `src/app/_components/boot-sync.tsx` · `src/db/store.ts` | M | restart `next start` ขณะเปิด 4 แท็บ → ทุกแท็บกลับ seed ภายใน ≤ 10 วินาที · ไม่ลูป reload | · **สถานะ 18 พ.ย.: ทำแล้ว (PR Phase 5)** — `boot-sync.tsx` (`delayAfter`) + `reload-page.ts` · เช็กเฉพาะแท็บที่เห็นอยู่ + ทันทีตอนแสดง · reload เต็มหน้า ไม่มี Toast · ทดสอบจริง (2 รอบ): restart ที่ server ดับ ~1 วินาที → แท็บที่เห็นอยู่ reload ภายในราว 6 วินาทีหลังสั่งเปิด server (ล้มครั้งแรกลองซ้ำที่ 5 วินาที) · ถ้า server ดับนานจนถอยจังหวะ อาจนานถึง 60 วินาที
| P5-2 | กรณี server ดับ/ช้า: ไม่ reset · ไม่ spam คำขอ (backoff) | เดียวกัน | S | ปิด server แล้วเปิดคืน → ไม่ error ใน console | · **สถานะ 18 พ.ย.: ทำแล้ว** — ล้มครั้งแรกลองซ้ำที่ 5 วินาที แล้วถอย 10 → 20 → 40 → 60 วินาที · ไม่ reset ไม่มี error ใน console
| P5-3 | คำเตือนใน README ข้อ 1: เดโมต้องรัน `npm run build && npm run start` process เดียว (boot ID ต่อ process) | `README.md` | S | — | · **สถานะ 18 พ.ย.: ทำแล้ว** (README ข้อ 1 + ตาราง restart · AGENTS)

### งานแทรกก่อน Phase 6 — ข้อมูลประวัติ 2 เดือน และรายงานคำนวณจากข้อมูลจริง (PM สั่ง 18 พ.ย.)

PM ต้องการ realtime จริง จึงยกเลิกทางเลือก A (fixture เป็นฐาน) ของ Phase 4 : เพิ่มรถ ~1,500 คัน + การชำระ ช่วง 18 ก.ย. – 18 พ.ย. 2026 แล้วให้รายงานทั้ง 4 หน้าคำนวณจาก sessions/payments ทั้งหมด (seed กับรถสดนับเหมือนกัน) แล้วลบ fixture `activity.json` · `dashboard.json` · `financial.json` · `heat-map.json` · เกณฑ์ "ตรงเฟรม Figma" ถูกยกเลิก · แบ่ง 5 PR: (1) ข้อมูล JSON + test ความสัมพันธ์ (`chore/mock-history-data` · **ทำแล้ว** · รายงานยังใช้ fixture) (2) Financial (**ทำแล้ว** · `buildFinancialData` คำนวณจากข้อมูลล้วน ไม่อ่าน `financial.json` · ตัวอ่านและไฟล์ fixture ยังอยู่เพราะ Dashboard รายรับ 14 วันยังใช้ จะลบใน PR 3/5) (3) Dashboard + การ์ดเปรียบเทียบ (**ทำแล้ว** · `dashboard-stats.ts` · ช่วงกำหนดเองและการ์ดเปรียบเทียบเลือกช่วงได้ถึงวันนี้ · ลบ `dashboard.json` `financial.json` และตัวอ่านใน `reports.ts` · เติมรถวันที่ 15 และ 17 พ.ย. ให้ครบ · แก้ `/dashboard?range=custom…` ที่ error เพราะส่ง CalendarDate ข้ามจาก Server Component) (4) Activity Log (**ทำแล้ว** · `computeSummary` ทางเดียว ลบ `activity.json` `applyActivityDelta` `getSummary` `totalRows` · heat grid ทศนิยม 1 ตำแหน่ง · แถบ N รายการ = จำนวนแถวจริง) (5) Heat Map (**ทำแล้ว** · `buildHeatData` จากรถทุกคันต่อช่อง ลบ `heat-map.json` · `live.ts` · `live-store.ts` · ไม่เหลือ fixture รายงานแล้ว · `shiftDate` ย้ายไป `utils/thai-date.ts` · แก้ B-15) + ลบ fixture · Financial: รายวัน = วันนี้ย้อน 14 วัน · รายเดือน = ก.ย./ต.ค./พ.ย. · รายปี = 2026 เท่านั้น

### Phase 6 — Hardening และ QA (ทุกคน)

| ID | งาน | ขนาด |
|---|---|---|
| P6-1 | Test matrix หลายแท็บ (ข้อ 7.2) | M | · **สถานะ 19 พ.ย.: ทำแล้ว** — ผลอยู่ใต้ตาราง 7.2 (ผ่านทุกชุดที่รัน · ข้อจำกัดคือสองแท็บเขียนห่างกัน < 10 ms เสียหนึ่งรายการ · ยังไม่ได้รัน: ตัวแก้ผังค้างร่างใน Chrome · จ่ายที่ `/pay` ให้ Kiosk เห็นตลอดสาย)
| P6-2 | ขนาดข้อมูล: sessions / audit โตขึ้นระหว่างเดโมยาว (≥ 500 รายการ) ต้องไม่ชนโควต้า localStorage (~5 MB) · ถ้าเกินให้ตัดรายการเก่า (กำหนดนโยบายกับ PM) และ `createStore` ต้องไม่ทำให้ UI พัง (มี fallback in-memory อยู่แล้ว) | M | · **สถานะ 18 พ.ย.: ทำแล้ว (PR chore/audit-cap-and-measures)** — เพดาน audit 1,000 รายการที่แอปเขียน (`AUDIT_MAX_STORED`) · sessions/payments ไม่ตัด (หลังสร้างรถ 1 คัน store ทั้ง origin ≈ 0.56 MB · test: เพิ่ม 3,000 คันและ audit เต็ม < 4 MB)
| P6-3 | Performance: คำนวณ aggregate ใหม่ทุกครั้งที่ store เปลี่ยน — ต้องไม่เกิน 16 ms ที่ 500 sessions (ใช้ `useMemo` ตาม reference ของ store) | M | · **สถานะ 18 พ.ย.: ปิดด้วยการวัด** — ทุกการคำนวณรายงาน 0.1–2.2 ms ที่ 1,612 sessions (ตัวเลขใน README ข้อ 8) ผ่านเกณฑ์ ≤ 16 ms ไม่เพิ่ม memo
| P6-4 | A11y: dialog ฟอร์มจำลอง (โฟกัสเข้า/ออก · `aria-invalid` · ข้อความ error อ่านได้) | S | · **สถานะ 19 พ.ย.: ทำแล้ว** — ตรวจฟอร์ม `/kiosk/demo` ใน Chrome จริง 12 ข้อ (ชื่อของทุกช่อง · ลำดับ Tab · select เนทีฟ · ปุ่ม submit · `role=alert`/`role=status` · วงโฟกัส) เจอบกพร่อง 2 ข้อและแก้แล้ว: ช่องที่ผิดไม่มี `aria-invalid`/`aria-describedby` และโฟกัสไม่ย้ายไปช่องนั้น → `DemoFormError` ระบุฟิลด์ (`plate` · `province` · `vehicleType` · `entryTime` · `exitSession` · `exitTime`) · ผลหลังแก้ 12/12
| P6-5 | ตรวจธีมสว่าง/มืด + ขนาดจอทุกแบบ (เกณฑ์สำเร็จข้อ 5) | M | · **สถานะ 19 พ.ย.: ทำแล้ว** — ผลอยู่ใต้ตารางด้านล่าง (ไม่มีหน้าล้นจอหรือ error ใน console · ความต่างของสีตัวอักษรระดับ 3 บันทึกเป็น B-45 · วันที่ของข้อมูลเลื่อนห่างจากนาฬิกาจริงบันทึกเป็น B-46)
| P6-6 | อัปเดต README (ตาราง 6.x · ข้อ 8) · AGENTS · รายงาน Obsidian ต่อ branch | S |
| P6-7 | ต่อราคาตามประเภทลานจอดเข้ากับการคิดเงิน: ตัดสินวิธีโยงช่อง / ชั้น / session ไปยังประเภทลานจอด (เช่น เพิ่ม `lotTypeId` ที่ชั้นหรือช่อง) แล้วให้ `/pay` · Kiosk ทางออก ใช้ `getPricePerHourForParkingLotType()` · ลบ `getPricePerHourForSlotType()` ที่เป็น stub | M | `/pay` · Kiosk ทางออก · Financial คิดตามราคาประเภทลานจอด · test ครอบ (รายการ 1 ข้อ 3.2) |
| P6-8 | ตัดสิน / คืนกฎลบประเภทช่องที่มีช่องใช้อยู่ (README 6.11) หรือจัดการช่องที่กลายเป็น "ประเภทที่ไม่มีแล้ว" (เตือนก่อนลบ · ย้ายไปประเภทอื่น) | S | ไม่มีช่องค้างประเภทที่ไม่มีแล้ว โดยไม่มีเตือน (รายการ 2 ข้อ 3.2) |
| P6-9 | รวม `settings.totalSlotsByType` กับผัง: ใช้ผังเป็นความจริงเดียว หรืออธิบายความต่าง (ช่องที่กำหนด / ช่องที่ติดตั้งจริง) และให้หน้าที่แสดงจำนวนช่องใช้ค่าเดียวกัน | S | ไม่มีตัวเลขจำนวนช่องสองค่าที่ขัดกัน (รายการ 3 ข้อ 3.2) |
| P6-10 | คืนส่วน "ช่วงเวลาออกจากที่จอด" ในการ์ดตัวอย่างแท็บค่าจอด (Figma 10.3) | S | ไทม์ไลน์ 3 ขั้นกลับมาและอ่านค่าจาก `exitGraceMinutes` (รายการ 4 ข้อ 3.2) |
| P6-11 | ย้าย / ลบ `src/components/functions.tsx`: ย้าย `THAI_PROVINCES` ไป `src/db/provinces/` ลบหรือย้าย `useCurrentDateTime` ให้ตรงที่ใช้ (Kiosk นาฬิกา) | S | ไม่มีไฟล์ที่ไม่มีใครใช้ใน `src/components/` (รายการ 5 ข้อ 3.2) | · **สถานะ 16 พ.ย.: `functions.tsx` มีผู้ใช้แล้ว ยังไม่ย้าย**

**ผล QA ธีม / ขนาดจอ (19 พ.ย. 2026 · Chrome headless · Phase 6 P6-5):** สคริปต์ CDP เก็บนอก repo ตรวจต่อหน้า: ล้นจอแนวนอน · error / warning ใน console · สีตัวอักษรเทียบพื้น (WCAG ตามขนาดตัวอักษร) · ภาพหน้าจอ

| หน้า | ขนาด | ธีม | ล้นจอ | error ใน console | หมายเหตุ |
|---|---|---|---|---|---|
| Dashboard · Financial · Activity Log · Heat Map · Parking Layout · Audit Logs | 1440×900 | สว่างและมืด | ไม่มี | ไม่มี | ดูภาพ Dashboard และ Heat Map ธีมสว่าง: อ่านได้ครบ ไม่ทับกัน |
| `/kiosk/demo` · `/kiosk/entry` · `/kiosk/exit` | 1920×1080 · 1080×1920 · 1280×1024 | สว่าง (Kiosk ใช้ธีมสว่างเท่านั้น) | ไม่มี | ไม่มี | ดูภาพ `/kiosk/demo` ที่ 1080×1920 และ 1280×1024 แล้ว |
| `/pay` · `/pay/checkout` | 390×844 | สว่าง | ไม่มี | ไม่มี | |

**สิ่งที่เจอและยังไม่แก้ (ไม่ใช่ข้อบกพร่องของงาน Realtime):**
- **B-45 · Med · ทุกหน้า:** ตัวอักษรระดับ 3 (`text-fg-3`: ป้ายกลุ่มเมนู 11px · หมายเหตุใต้ KPI · ป้ายแกน/legend) สัดส่วนสีต่อพื้นหลัง 2.2–3.7 : 1 (เกณฑ์ WCAG AA 4.5 : 1 สำหรับตัวเล็ก) มากสุดในธีมสว่าง (เช่น "เมนูหลัก" 2.54 · ป้ายใน Kiosk/`/pay` 2.31) อ่านได้ในภาพแต่บาง · เป็นค่า token ของดีไซน์ ต้องให้ผู้ออกแบบตัดสิน (เจ้าของ DESIGN-STYLE)
- **B-46 · High · ข้อมูล:** ข้อมูลประวัติจบวันที่ 18 พ.ย. 2026 แต่นาฬิกาเป็นเวลาจริง ตั้งแต่ 19 พ.ย. "วันนี้" ของ Dashboard / Financial / Activity Log ว่างจนกว่าจะมีรถจาก Demo และช่อง 7 / 30 / 90 วันค่อย ๆ เลื่อนห่างข้อมูล (7 วันหมดข้อมูลเมื่อ 25 พ.ย.) · เป็นผลของการตัดสินใจที่ไม่เลื่อน seed ตามนาฬิกา (D3) · ทางแก้ที่เสนอ: เลื่อนวันที่ของ sessions / payments / ref `PAY-YYYYMMDD` ตอนโหลดให้วันสุดท้ายของข้อมูลเท่ากับ "เมื่อวาน" (ต้องให้ PM ตัดสิน) · **สถานะ 19 พ.ย.: แก้แล้ว** — PM อนุมัติ: `src/db/clock/seed-shift.ts` เลื่อนวันที่ของ sessions / payments / `ref` ตอนโหลดให้วันสุดท้ายของข้อมูล (18 พ.ย.) = เมื่อวานตามเครื่อง · เลื่อนเท่ากันทุกแถว (รถที่จอดอยู่ยังจอดอยู่) · test = 0 วัน · `SEED_NOW` = สิ้นวันนั้น · ข้ามเที่ยงคืนต้อง restart ก่อนสาธิตทุกวัน · ตรวจใน Chrome ด้วยเวลา +0 และ +3 วัน: "เมื่อวาน" / 7 / 30 วันได้ตัวเลขเท่ากัน

---

## 6. สคริปต์สาธิต (Acceptance Walkthrough)

เตรียม: `npm run build && npm run start` · เปิด 4 แท็บใน browser เดียว · login `superadmin` / `pass`

| ขั้น | ทำที่ | สิ่งที่ต้องเห็น (ในแท็บอื่น โดยไม่ refresh) |
|---|---|---|
| 1 | แท็บ A `/dashboard`: จด "ช่องว่างตอนนี้" · "รถเข้า" · "รายรับ" · แท็บ B `/parking-layout`: จดช่องว่าง | — |
| 2 | แท็บ C `/kiosk/entry?demo=1` → "จำลองรถเข้า" → กรอก **กข 1234 · กรุงเทพมหานคร · Sedan · B-07** (ช่องที่ว่าง) | Kiosk: "กำลังอ่านป้าย" → "บันทึกเวลาเข้าแล้ว" · A: ช่องว่าง −1, "รถเข้า" +1, แถวใหม่บนสุดใน "ความเคลื่อนไหวล่าสุด" · B: ช่อง B-07 เป็น "ไม่ว่าง" · Audit Logs: "บันทึกเวลาเข้ารถทะเบียน กข 1234" |
| 3 | ลองกรอกซ้ำ กข 1234 · กรุงเทพมหานคร อีกครั้ง | ปฏิเสธ ขึ้นสาเหตุ · ไม่มี session ใหม่ |
| 4 | แท็บ D `/pay` (หน้าต่างมือถือ) ค้น "กข 1234" | เจอรถคันที่เพิ่งเข้า (รวมกับรถ seed ที่ทะเบียนเดียวกันต่างจังหวัด) · เห็นยอดตามเวลาจอด |
| 5 | แท็บ E `/kiosk/exit?demo=1` → "จำลองรถออก" → กรอก **กข 1234 · กรุงเทพมหานคร** | Kiosk: ค่าจอด + QR PromptPay |
| 6 | แท็บ D: จ่ายผ่าน QR (จำลอง) | Kiosk ขาออกเปลี่ยนเป็น "ยืนยันชำระเงินทางเว็บแล้ว" → "ไม้กั้นเปิด" · Financial Overview: แถวใหม่ + "รายรับรวม" ขยับ · Dashboard: "รายรับ" + ยอดที่จ่าย |
| 7 | ดูแท็บ B / A | ช่อง B-07 กลับ "ว่าง" · ช่องว่างกลับเท่าเดิม · Activity Log: สถานะ "ออกแล้ว" |
| 8 | ลองกรอกขาออกด้วยทะเบียนที่ไม่มีรถ | state "อ่านไม่สำเร็จ" |
| 9 | แก้ผังค้างไว้ในโหมดแก้ไข แล้วทำขั้น 2 จากแท็บ C แล้วกดบันทึกผัง | ช่อง B-07 ยัง "ไม่ว่าง" (D2) |
| 10 | restart server (`Ctrl+C` แล้ว `npm run start`) | ภายใน ≤ 10 วินาที ทุกแท็บกลับค่า seed (รถ กข 1234 หาย · ช่องว่างกลับเดิม · Audit กลับ 20 รายการ seed) |

---

## 7. แผนทดสอบ

### 7.1 Unit test (ในเครื่อง · ไม่ commit)

ไฟล์ `*.test.ts(x)` ไม่ขึ้น repo (README ข้อ 9) · ทุก PR แนบผลรันในคำอธิบาย PR · ต้องมีอย่างน้อย:
- `parking-layout-store`: `occupySlot` / `releaseSlot` ทุกกรณี (ช่องไม่มี · ไม่ว่าง · `disabled`)
- `plate.ts` · `provinces.ts`
- ตัวตรวจ session: ช่องที่อยู่เฉพาะในผัง / เฉพาะ seed / ไม่มีทั้งสอง (มีอยู่แล้วใน `sessions.test.ts` ของ PR #60 — ถ้าเสียหายไปให้เขียนใหม่)
- `live.ts`: delta ศูนย์ = fixture เท่าเดิมทุกตัวเลข (snapshot ต่อ widget) · เพิ่มรถ 1 คัน / จ่าย 1 ครั้ง / ออก 1 คัน
- `paymentRows` · `recentActivity` · `filterSessions` กับข้อมูลสด
- เครื่องสถานะ Kiosk (ฟังก์ชัน pure ของ transition แยกจาก React)

### 7.2 Test matrix หลายแท็บ (manual)

| ชุด | ขั้น | คาดหวัง |
|---|---|---|
| 2 แท็บ Admin + Kiosk | ข้อ 6 ขั้น 2 | A เห็นเปลี่ยน ≤ 1 วินาที |
| 3 แท็บ + `/pay` | ขั้น 4–6 | Kiosk ↔ `/pay` ซิงก์สองทาง |
| แท็บที่ซ่อน (background) | เปลี่ยนข้อมูลแล้วกลับมาแท็บ | อัปเดตเมื่อกลับมา (event `storage` + `visibilitychange`) |
| ตัวแก้ผังค้าง | ข้อ 6 ขั้น 9 | ไม่เขียนทับสถานะ |
| restart | ข้อ 6 ขั้น 10 | ทุกแท็บ reset · ไม่ลูป |
| ปิด localStorage (privacy mode) | เปิดทุกหน้า | หน้าไม่พัง (in-memory fallback) แต่ไม่ซิงก์ข้ามแท็บ — บันทึกเป็นข้อจำกัด |
| ข้อมูลเสีย | แก้ key `autoparking:v1:sessions` ใน DevTools ให้ผิดรูป | ตัวตรวจ reset เฉพาะ key นั้นเป็น seed · หน้าไม่พัง |

**ผลทดสอบจริง (Chrome headless · 5–6 แท็บ · 19 พ.ย. 2026 · Phase 6 P6-1):** สคริปต์ CDP เก็บนอก repo

| ชุด | ผล | หมายเหตุ |
|---|---|---|
| Kiosk Demo + Dashboard + Activity Log + Heat Map + Financial (แท็บซ่อน 4 แท็บ) · สร้างรถ | ผ่าน | Dashboard "รถเข้า" +1 ใน 146 ms · Activity (รายการ +1 · จอดอยู่ +1) 107 ms · Heat Map (ครั้งที่จอด +1) 106 ms · ช่องว่าง −1 · Financial ไม่เปลี่ยน (ยังไม่ชำระ) |
| ชำระจำลอง | ผ่าน | Dashboard รายรับ และ Financial (รายการ +1 · รายรับเพิ่ม) อัปเดตทันที (< 10 ms หลังชำระ) |
| บันทึกเวลาออก | ผ่าน | Dashboard ช่องว่างกลับ · Activity รถออก +1 · จอดอยู่กลับ |
| Kiosk Demo 2 แท็บ บันทึกคนละคันห่างกัน ≥ 25 ms | ผ่าน | บันทึกครบทั้งสองคันทุกรอบ (200 / 100 / 50 / 25 ms) ช่องจอดไม่ซ้ำ |
| Kiosk Demo 2 แท็บ ห่างกัน < 10 ms | **ข้อจำกัด** | เสียหนึ่งรายการ (localStorage ไม่ atomic ข้าม process) ไม่มีข้อความ error · มนุษย์กดห่างกันเกิน 100 ms จึงไม่เกิดจริง |
| ทะเบียนเดียวกันสองแท็บพร้อมกัน | ผ่าน | เหลือรถที่จอดอยู่ 1 คันเสมอ |
| รถที่ออกในแท็บ A หายจากรายการออกของแท็บ A2 | ผ่าน | |
| Kiosk ↔ `/pay` | ผ่าน (บางส่วน) | รถที่สร้างที่ Kiosk ค้นที่ `/pay` ด้วยทะเบียน + จังหวัดเจอ แสดงยอด ฿40 · แท็บ Kiosk ที่ซ่อนอยู่เห็นรถและยอดค้างเมื่อแสดงอีกครั้ง · ยังไม่ได้รันตลอดถึงจ่ายที่ `/pay` แล้ว Kiosk เห็น "ชำระแล้ว" |
| แท็บที่ซ่อน | ผ่าน | แท็บ Dashboard / Activity / Heat Map / Financial ถูกซ่อนตลอดการทดสอบ อัปเดตตามทุกครั้ง |
| restart server | ผ่าน | ตรวจใน Phase 5 (2 แท็บ ภายใน ~6 วินาที ไม่ลูป) |
| ปิด localStorage (จำลอง privacy mode) | ผ่าน | `/kiosk/demo` · `/pay` · `/login` เปิดได้ ไม่มี error (ไม่ซิงก์ข้ามแท็บตามที่คาด) |
| ข้อมูลเสีย (`sessions` / `payments` ผิดรูป) | ผ่าน | หน้า Activity Log เปิดได้ และสองคีย์กลับเป็น seed (1,590 / 1,594 แถว) |
| ตัวแก้ผังค้างร่าง | ไม่ได้รันใน Chrome | ครอบด้วย test `layout-claims.test.ts` (ในเครื่อง) |

**แก้ระหว่างทดสอบ:** ทุกการเขียน sessions · payments · audit อ่านจาก storage ล่าสุดก่อนเขียน (`getFresh`) เพื่อไม่ทับรายการที่อีกแท็บเพิ่งบันทึกกรณีเหตุการณ์ `storage` มาช้า (test `multi-tab.test.ts`) ที่ Chrome จริงผลเท่ากับก่อนแก้ (ที่ ≥ 25 ms ผ่านอยู่แล้ว · ที่ < 10 ms ยังเสียหนึ่งรายการ)

### 7.3 เช็กลิสต์ก่อนเปิด PR (ย่อ · ฉบับเต็มอยู่ AGENTS ข้อ 7)

`npm run lint` · `npx tsc --noEmit` · `npm test` · `npm run build` · เปิดหน้าที่แก้ทั้งธีมสว่างและมืดที่ขนาดจอที่เกี่ยวข้อง · แนบภาพหน้าจอคู่เลขเฟรม Figma · ระบุ state ที่ยังไม่ได้ทำ

---

## 8. ทะเบียนบั๊กและความไม่สอดคล้อง (Bug Register)

> ตรวจจากโค้ดเมื่อ 9 พ.ย. 2026 · **ไม่รวมความไม่ตรงของข้อมูลกับ Figma** (ตามที่ PM กำหนด) · ความรุนแรง: **High** = ทำให้เดโม/ฟังก์ชันผิด · **Med** = UI ผิดสถานะ/ข้อความ · **Low** = ความสะอาดโค้ด/การดูแล
> B-01 ถึง B-21 ตรวจจากโค้ด · B-22 ถึง B-38 ได้จากการเทียบเฟรม Figma กับหน้าจริง (ข้อ 8.2) · B-01 และ B-02 ยืนยันกับ Figma แล้ว

| ID | ระดับ | หน้า | บั๊ก / ความไม่สอดคล้อง | ตำแหน่ง | แนวแก้ | แก้ใน |
|---|---|---|---|---|---|---|
| B-01 | **High** | Kiosk ทางเข้า | **ยืนยันกับ Figma 18.3 แล้ว:** state `failed` แสดงการ์ดล่างว่า **"บันทึกเวลาเข้าแล้ว"** (ผิด) เพราะ `statusHeading` ของขาเข้ามีแค่ waiting / full / reading แล้วตกไปค่าเริ่มต้น · Figma แสดงการ์ดสีเหลือง "กรุณาเลื่อนรถให้ป้ายทะเบียนอยู่ในกรอบ — ขยับรถเข้าใกล้เส้นหยุดเล็กน้อย ระบบจะอ่านป้ายทะเบียนอีกครั้งและเปิดไม้กั้นให้" · รายละเอียดอื่นของ state นี้ดู B-35 | `kiosk-gate-view.tsx` `statusHeading` (entry) | เพิ่มกิ่ง `failed` ตามข้อความเฟรม 18.3 | P2-8 |
| B-02 | **High** | Kiosk ทางออก | **ยืนยันกับ Figma 16.5 แล้ว:** state `failed` แสดงการ์ดล่างว่า **"ชำระเงินสำเร็จ — ขอบคุณที่ใช้บริการ AUTO PARKING"** (ผิด) เพราะกิ่งสุดท้ายของ `statusHeading` / คำอธิบายรับทุก state ที่ไม่ใช่ waiting/reading/fee/web-paid · Figma แสดงการ์ดสีเหลือง "กรุณาเลื่อนรถให้ป้ายทะเบียนอยู่ในกรอบ — … ระบบจะอ่านป้ายทะเบียนอีกครั้งและแสดงค่าจอดให้" · รายละเอียดอื่นดู B-36 | `kiosk-gate-view.tsx` `statusHeading` (exit) และข้อความใต้หัว | เพิ่มกิ่ง `failed` ตามเฟรม 16.5 | P2-8 |
| B-03 | High | Kiosk ทางเข้า | รถที่จำลองเป็น **ผบ 9370 / กรุงเทพมหานคร / Sedan / ประตู 1 และ `slot: null` เสมอ** — ไม่มีช่องจอด ผังไม่ขยับ | `kiosk-gate-view.tsx` `startRead` (entry) | ฟอร์มจำลอง (P2-3/P2-5) | Phase 2 |
| B-04 | High | Kiosk ทางออก | เลือกรถด้วย **"คันที่เข้าล่าสุดที่ยังจอดอยู่"** (`activeSessions[length-1]`) ไม่ใช่ตามทะเบียน · และมี special-case `sess_016` เป็นตัวอย่าง | `kiosk-gate-view.tsx` `startRead` (exit) · `sampleSession` | P2-6 / P2-7 | Phase 2 |
| B-05 | High | Kiosk / เวลา | `demoNow()` ล็อกเวลา **17 ต.ค. 2026 21:55** เมื่อ session เข้าวันที่ 17 ต.ค. → ค่าจอด/เวลาจอดของ seed ไม่เกี่ยวกับเวลาจริง เดโม realtime ใช้ไม่ได้ | `kiosk-gate-view.tsx:115` | D3 / P1-4 | Phase 1 |
| B-06 | Med | Dashboard | ข้อความ **"ข้อมูลล่าสุด 17 ต.ค. 2026 22:00"** เป็นค่าคงที่ · ตัวนับ "ความเคลื่อนไหวล่าสุด" เป็น fixture 190 แต่แถวมาจาก sessions จึงไม่เท่ากัน (ป้าย "ข้อมูลสด" ที่การ์ดช่องจอดตอนนี้ / แจ้งเตือน ตอนนี้ถูกต้องแล้ว เพราะอ่านผังสด) | `dashboard-view.tsx:30` · `getRecentActivityCount()` | P3-2 · P4-7 | Phase 3–4 | **สถานะ 18 พ.ย.: ตัวนับ + แถวแก้แล้วใน Phase 3 · ข้อความ "ข้อมูลล่าสุด" ยังคงที่** **สถานะ 19 พ.ย.: แก้แล้ว** — ข้อความ "ข้อมูลล่าสุด" ใช้นาฬิกา demo · การ์ด "ความเคลื่อนไหวล่าสุด" ถูกลบโดย PR #100
| B-07 | High | Dashboard · Activity Log · Financial | อ่าน `getSessions()` / `getPayments()` ซึ่งเป็น **seed ตายตัว** รถ/เงินที่เกิดระหว่างใช้งานไม่โผล่ | `dashboard-data.ts:65` · `activity-log-view.tsx:132` · `payment-rows.ts:44,51` | P3-1 / P3-2 / P3-3 | Phase 3 | **สถานะ 18 พ.ย.: ตารางสามหน้าแก้แล้วใน Phase 3 (KPI / กราฟยังเป็น fixture → Phase 4)** **สถานะ 19 พ.ย.: แก้แล้ว** — ทุกหน้าอ่านผ่าน `useAllSessions()` / `usePayments()`
| B-08 | High | Heat Map · Dashboard · Financial · Activity | ตัวเลขสรุปทั้งหมดเป็น fixture ไม่ตอบสนองต่อรถ/เงินที่เกิดใหม่ | `reports/*.json` | D1 / Phase 4 | Phase 4 | **สถานะ 19 พ.ย.: แก้แล้ว** — ตัวเลขสรุปคำนวณจากข้อมูลจริง ลบ fixture ทั้ง 4 ไฟล์
| B-09 | Low | Activity Log | ประกาศคอมโพเนนต์ `Plate` ซ้ำในไฟล์ (ขอบ `border-[1.5px]` ซ้ำกับ `tailgrids/core/plate.tsx`) แทนที่จะใช้ตัวกลาง (DESIGN-STYLE: ใช้ component กลาง) · `brand-panel.tsx:56` ใช้ `border-[1.5px]` เฉพาะที่ | `activity-log-view.tsx:95-100` | ใช้ `core/plate.tsx` | P3-5 |
| B-10 | Low | Kiosk · Settings · Customer | ค่า arbitrary ที่ **ไม่มีใน DESIGN-STYLE** (ข้อ 7 ของ README ห้ามใช้): `top-[58%]` (`kiosk-gate-view.tsx:268`) · `max-w-[240px]` (`pay-checkout-view.tsx:1007`) · `grid-cols-[minmax(0,1.4fr)_minmax(18rem,0.9fr)]` (`fee-settings-tab.tsx:223`) · `grid-cols-[minmax(0,1fr)_minmax(9rem,auto)]` (`fee-settings-tab.tsx:271`) · `grid-cols-[…]` (`branch-settings-tab.tsx:182`) · ที่ **มีใน DESIGN-STYLE แล้ว** (ไม่ใช่บั๊ก): `max-w-[480px]` (Customer), `border-[1.5px]` (Plate/Checkbox) | ไฟล์ตามที่ระบุ | **PM ตัดสินแล้ว (9 พ.ย. 2026): ใช้ token / grid ที่มี ไม่เพิ่มค่าลง DESIGN-STYLE** · แก้โค้ดด้วย utility มาตรฐาน (`top-3/5` · `max-w-60` · flex + `lg:w-100` · flex + `w-36`) ใน branch `ui/replace-arbitrary-values` | ต้น + อ๊อด |
| B-11 | Low | ทั้งระบบ | ตาราง icon/สีของประเภทช่องซ้ำ 4 ไฟล์ (`slot-type-chip.tsx` · `floor-overview.tsx` · `floor-map-view.tsx` · `slot-types-settings-tab.tsx`) และมี `SlotTypeIcon` ชื่อเดียวกัน 2 ตัว (`slot-type-chip.tsx` · `floor-overview.tsx`) · เพิ่มไอคอนใหม่ต้องแก้ 4 ที่ ถ้าลืมจะตกเป็นรถ (`Car`) บางหน้า · Dashboard import ข้าม route จาก `heat-map/_components` | ไฟล์ตามที่ระบุ · `slot-status-card.tsx:3` | รวมเป็นที่เดียวใน `src/components/` (refactor branch ของตัวเอง) | Phase 6 |
| B-12 | Low | โค้ดตาย | `getFreeByType()` · `DashboardFreeByType` · ตัวตรวจ + บล็อก `freeByType` ใน `dashboard.json` ไม่มีหน้าไหนเรียกแล้ว (ใช้แค่ test) | `reports.ts` · `dashboard.json` | ลบ หรือเก็บเป็นบันทึก Figma (PM ตัดสิน) | Phase 6 | **สถานะ 19 พ.ย.: ปิดแล้ว** — `dashboard.json` และ `getFreeByType()` ถูกลบพร้อม fixture
| B-13 | Low | Dependency | `fabric` อยู่ใน `package.json` แต่ไม่มีโค้ด import (ผังที่จอดใช้ SVG) | `package.json` | ลบ (ต้องได้รับอนุญาตก่อนแตะ `package.json` ตาม AGENTS) | Phase 6 |
| B-14 | Low | Audit (mock) | รายการ Audit จาก Kiosk / Customer ใส่ `ip: "127.0.0.1"` และ `device` เป็นชื่อคงที่ | `kiosk-gate-view.tsx` · `payments-store.ts` | ยอมรับได้สำหรับ mock · อาจใช้ `describeUserAgent()` เหมือนหน้า Admin | Phase 6 |
| B-15 | Med | Heat Map | ชั้นอื่นที่ไม่ใช่ B1 ที่มีช่องแล้ว แสดงข้อความ "ชั้นนี้ยังไม่มีช่องจอด" (ไม่ตรงข้อเท็จจริง: ช่องมีแต่ไม่มีประวัติ) · URL ที่ระบุชั้น/ช่องที่มีเฉพาะในผังที่แก้ fallback เป็น B1 | `heat-map-view.tsx` · `heat-map-model.ts` (`heatDataFor` · `parseHeatQuery`) | ต้องมีข้อความ/ดีไซน์จาก PM (ไม่คิดเอง) · P4-6 อาจแก้โดยมีข้อมูลสดต่อช่อง | Phase 4 | **สถานะ 19 พ.ย.: แก้แล้ว** — Heat Map คำนวณต่อชั้นของทุกอาคาร ไม่ผูกกับชั้น `b1`
| B-16 | Med | Parking Layout | ช่องที่เพิ่มใหม่ในโหมดแก้ไขได้สถานะ `unknown` → Kiosk เลือกไม่ได้ (เลือกได้เฉพาะ `free`) ผู้ใช้ไม่รู้ว่าทำไม | `parking-editor-model.ts` (สร้างช่องใหม่ `status: "unknown"`) | ให้ช่องใหม่เป็น `free` (ถ้า PM ยืนยัน) หรืออธิบายในฟอร์ม Kiosk | P1 / P2-3 |
| B-17 | Med | Parking Layout | ยังไม่ทำตามเฟรม: popover เมื่อคลิกช่อง (01.1) · อัปโหลดแปลนตอนเพิ่มชั้น (04) · ปุ่มออกจากระบบใน Sidebar ไม่เช็กผังที่ยังไม่บันทึก (09.6) | README ข้อ 6.2 / 6.8 (☐) | ตามเฟรม | ริว / อ๊อด |
| B-18 | Med | Customer Web | หน้า `/pay/[sessionId]` ฝั่ง server ตรวจแค่รูปแบบ id ของ session สด · ฝั่ง client ถ้า session หาย (เช่น reset ตอน restart) ต้องแสดง state "ไม่พบ" ไม่ใช่หน้าว่าง | `pay/[sessionId]/page.tsx` · `pay-session-checkout-view.tsx` | P3-4 | Phase 3 | **สถานะ 16 พ.ย.: route นี้ถูกลบ · ตรวจรูปแบบ id ที่ `pay/checkout/page.tsx` แทน**
| B-19 | Med | BootSync | ตรวจ boot ID ครั้งเดียวตอนโหลดหน้า แท็บที่ค้างอยู่ไม่ reset หลัง restart (ข้อมูลใหม่ในแท็บอาจเขียนทับ key หลัง reset) | `boot-sync.tsx` | P5-1 | Phase 5 | **สถานะ 18 พ.ย.: แก้แล้วใน Phase 5**
| B-20 | Low | การทดสอบ | `PR #60` เพิ่มฟังก์ชันใหม่ (`findFloor` · `slotOf` · `hasSlot` · `heatDataFor` · `effectiveType` · `createSessionListValidator` ฯลฯ) แต่ไม่มี test ใน repo เพราะ test อยู่ในเครื่อง (ของผู้เขียนหายไปตอนลบ worktree) | — | เขียน test ในเครื่องใหม่ตามข้อ 7.1 | Phase 6 |
| B-21 | Low | เอกสาร | AGENTS ข้อ 2 / README ข้อ 4 บอกเจ้าของหน้า (อ๊อด ตาล ริว ฟ่า ต้น) แต่การแก้ข้ามหน้าในรอบนี้ (PR #60) แตะไฟล์หลายคน · ไม่มีการรีวิวจากเจ้าของ | PR #60 | แจ้งเจ้าของหน้าให้ตรวจไฟล์ที่ถูกแตะ (ดูข้อ 9) | P0 |
| B-22 | Med | Dashboard | **กราฟสูงกว่า Figma** (วัดจากหน้าจริงที่ 1440px เทียบเฟรม 12): กราฟรถเข้า–ออก 320px (Figma 270) · รายรับ 14 วัน 288px (Figma 240) · กราฟเปรียบเทียบ 288px (Figma 260) ทำให้การ์ดสูงกว่า Figma 26–47px และทั้งหน้ายาวกว่า (2,615 เทียบ 2,527px) | `in-out-chart.tsx` · `revenue-14d-card.tsx` · `compare-card.tsx` | ปรับความสูงกราฟตามเฟรม 12 | ตาล |
| B-23 | Low | Dashboard | แถวการ์ด 2 คอลัมน์ใช้กริด 2:1 (ขวา 363px ที่ 1440 รวม scrollbar) แต่ Figma ล็อกคอลัมน์ขวา 380px (ซ้าย 740px) · แถบแสดงช่องว่างแยกประเภทเว้นแถวละ ≈48px (Figma ≈42px) · ตารางสรุปการ์ดเปรียบเทียบ แถวสูง 56px / หัวตาราง 44px (Figma 52 / 40) | `dashboard-view.tsx` (กริด) · `slot-status-card.tsx` · `compare-card.tsx` | ปรับตามเฟรม 12 | ตาล |
| B-24 | Low | Dashboard · Financial · Activity Log | ตัวแบ่งหน้าแสดงเลขหน้า **5 ปุ่ม** (1–5) แต่ Figma (12, 13, 14) แสดง **3 ปุ่ม** (1–3) | `src/components/tailgrids/core/pagination.tsx` | จำกัดจำนวนเลขหน้าที่แสดงเป็น 3 หรือถามเจ้าของ Figma ว่า 5 ได้ | อ๊อด |
| B-25 | Low | Financial Overview | แกน Y ของกราฟรายรับรายชั่วโมงต่างจาก Figma (แอป ฿1.6k / ฿1.2k / ฿800 / ฿400 / ฿0 เส้นกริด 4 เส้น · Figma ฿1.5k / ฿1k / ฿500 / ฿0) · การ์ดกราฟสูง 514px (Figma 480px) · ตัวเลือกวันที่กว้าง 215px (Figma 170px) | `revenue-chart.tsx` · `financial-overview-view.tsx` | ปรับการคำนวณขั้นแกน Y และขนาดตามเฟรม 13 | ตาล |
| B-26 | Med | Heat Map | **เสาของผังถูกช่องจอดบัง:** Figma วาดเสา 5 ต้นเหนือช่อง (แนวรอยต่อแถว B/C) แต่แอปเห็นแค่เสาริมซ้าย–ขวา เสากลางอยู่ใต้ช่อง (ลำดับการวาดผิด) | `heat-map-canvas.tsx` | วาดวัตถุ (เสา ฯลฯ) หลังช่อง | ฟ่า |
| B-27 | Med | Parking Layout | **ระยะขอบหน้าไม่ตรง:** ขอบหน้า 24px (การ์ดผังเริ่ม y=25 · x=281) แต่ Figma 16px (การ์ดเริ่ม y=16 · x=273) ทำให้ผังเล็กลง (กว้าง 750px เทียบ 774px) | `parking-layout-view.tsx` (ระยะห่างรอบหน้า) | ใช้ขอบ 16px เหมือนเฟรม 01 / 02 | ริว |
| B-28 | Med | Parking Layout | **แผงขวา:** รายการช่องจอดเลื่อนได้ทั้ง 63 ช่องและมี scrollbar เนทีฟสีเข้ม (เห็นแม้ในธีมสว่าง ต้องยืนยันด้วยการเลือกธีมจากเมนูโปรไฟล์) · Figma แสดง 5 แถวพร้อมข้อความท้าย "แสดง 5 จาก 63 ช่อง · คลิกแถวเพื่อไฮไลต์บนผัง" ไม่มี scrollbar · **แก้ไข 14 พ.ย.:** แอปมีข้อความท้ายอยู่แล้ว ("แสดง 63 จาก 63 ช่อง · คลิกแถวเพื่อไฮไลต์บนผัง") ที่ตกอยู่ใต้ขอบภาพรอบแรก ที่ต่างจริงคือจำนวนแถวและ scrollbar | `floor-overview.tsx` | แสดงตามเฟรม 01 หรือทำ scrollbar ให้ตรงธีม + เติมข้อความท้าย | ริว |
| B-29 | Med | Parking Layout (โหมดแก้ไข) | เทียบเฟรม 02: ① แถบเครื่องมือตัดบรรทัด **"บันทึก" ลงแถวที่สอง** (Figma อยู่แถวเดียวกันชิดขวา) ② เครื่องมือวางวัตถุ 9 ปุ่ม (แยก ทางเข้า / ทางออก) แต่ Figma 8 ปุ่ม (ทางเข้า–ออก ปุ่มเดียว) ③ เส้นกริดบนผังมองไม่เห็นแม้เปิด "แสดงกริด" (Figma เห็นเส้นกริดจาง) ④ มีข้อความเพิ่ม "1 ช่องตาราง = 0.5 × 0.5 ม. · ยึดเข้ากริด" ที่ Figma ไม่มี ⑤ แท็บเริ่มต้นของแผงขวาเป็น "รายการช่องจอด" (Figma เป็น "กิจกรรมล่าสุด" พร้อมรายการ "ยังไม่บันทึก" และลิงก์ "ดูทั้งหมดใน Audit Logs") | `parking-layout-view.tsx` · `floor-map-view.tsx` · `floor-overview.tsx` | ตามเฟรม 02 (ข้อ ② ให้ PM ตัดสินว่ายึดโค้ดหรือ Figma เพราะผลต่อการใช้งานจริง) | ริว |
| B-30 | Low | Settings · ข้อมูลสาขา | ดอกจันสีแดงของ "ชื่อสาขา *" ตกลงบรรทัดใหม่ใต้ป้าย (Figma อยู่บรรทัดเดียวกัน) | `branch-settings-tab.tsx` | ทำให้ป้ายและ `*` อยู่แถวเดียวกัน | ต้น |
| B-31 | Med | Settings · ข้อมูลสาขา | ไอคอนโลโก้ตั้งต้นเป็นรูปอาคาร แต่ Figma (10) ใช้ "P" ในกรอบสีน้ำเงิน (เหมือน Sidebar) · ข้อความข้างปุ่มอัปโหลด "ยังไม่ได้ตั้งค่า" แทนลิงก์ "ใช้โลโก้ตั้งต้น" · ข้อความท้ายการ์ด "การเปลี่ยนแปลงจะบันทึกลง Audit Logs" แทน "แก้ไขล่าสุดโดย admin · 2026-10-17 11:52" | `branch-settings-tab.tsx` | ตามเฟรม 10 (ข้อความ "แก้ไขล่าสุด" ต้องมีข้อมูลผู้แก้ล่าสุดใน store) | ต้น |
| B-32 | Med | Settings · ค่าจอด | แอปมีส่วนที่ **Figma 10.3 ไม่มี**: ราคาแยกตามประเภทช่อง · จำนวนชั่วโมงที่จอดฟรี · ชื่อหัวข้อ "ราคาต่อชั่วโมง (ค่าตั้งต้น)" · การ์ดตัวอย่าง "จอด 3 ชั่วโมง · ฟรี 0 ชั่วโมง" และไม่มีข้อความท้ายการ์ด "มีผลกับการชำระเงินครั้งถัดไป · แก้ไขล่าสุดโดย …" (ฟีเจอร์เหล่านี้ PM ตัดสินใจไว้แล้ว README ข้อ 6.11 แต่เฟรม Figma ยังไม่อัปเดต) | `fee-settings-tab.tsx` | อัปเดตเฟรม 10.3 ให้ตรงโค้ด (หน้าที่ PM / นักออกแบบ) · เติมข้อความท้ายการ์ด | PM |
| B-33 | **High** | Kiosk ทางเข้า (state `failed` · เฟรม 18.3) | นอกจากการ์ดล่างผิด (B-01): ① ชิปมุมขวาบนเป็น "ระบบพร้อมใช้งาน" (Figma: "กำลังอ่านป้ายใหม่" สีส้ม) ② กล่องทะเบียนสีแดง (Figma สีเหลืองอำพัน) หัวข้อสีดำ (Figma สีส้ม) ข้อความ "กรุณาหยุดรถให้ตรงจุดอ่านป้ายทะเบียน" (Figma "ป้ายอาจสกปรกหรือมีแสงสะท้อน ระบบจะอ่านป้ายใหม่อัตโนมัติ") ③ การ์ด "ทะเบียนที่อ่านได้ (AI)" แสดง "—" และแถบว่าง (Figma "อ่านไม่สำเร็จ" สีแดง · แถบความมั่นใจ 38% · เวลาที่อ่าน) ④ ภาพกล้อง: ไม่มีแบนเนอร์ "ENTRANCE · ทางเข้า" ไม่มีกรอบป้ายพร้อมป้าย "อ่านไม่ได้ · 38%" รถวาดเล็กกว่า | `kiosk-gate-view.tsx` (`CameraScene` · การ์ดทะเบียน · การ์ดสถานะ) | ตามเฟรม 18.3 | ต้น |
| B-34 | **High** | Kiosk ทางออก (state `failed` · เฟรม 16.5) | เช่นเดียวกับ B-33 และ B-02: ชิป "ระบบพร้อมใช้งาน" (Figma "กำลังอ่านป้ายใหม่") · กล่องทะเบียนสี/ข้อความต่าง · การ์ด AI แสดง "—" (Figma "อ่านไม่สำเร็จ" 41%) · ภาพกล้องไม่ตรง | `kiosk-gate-view.tsx` | ตามเฟรม 16.5 | ต้น |
| B-35 | **High** | Kiosk ทางออก (state `fee` · เฟรม 16.2) | ① ช่องทะเบียนเป็นกล่องเขียวธรรมดา "กข 1234" ไม่มีจังหวัด / ประเภทรถ / ช่องจอด (Figma: ป้ายทะเบียนใหญ่ขอบดำ + จังหวัด + "Sedan" + "จอดที่ช่อง B-07") ② เวลาเข้า / ออกแสดงเฉพาะ HH:MM (Figma เต็ม "17 ต.ค. 2026 · 19:58") ③ การ์ดค่าจอด: Figma แสดง "ค่าจอดที่ต้องชำระ ฿40" ตัวใหญ่สีน้ำเงิน + "20 บาท/ชม. · คิด 2 ชม. (ปัดเศษขึ้น…)" + ✓ "หลังชำระแล้วออกจากพื้นที่ได้ภายใน 15 นาที" วางข้าง QR · แอปแสดง QR กลางการ์ด ยอด ฿80 ใต้ QR และมีการ์ดเพิ่ม "กรุณาชำระค่าจอดก่อนออก" ที่ Figma ไม่มี ④ ภาพกล้องไม่มีกรอบป้าย "ผบ 9370 · 98%" | `kiosk-gate-view.tsx` | ตามเฟรม 16.2 (ใช้ `Plate` กลางแทนกล่องเขียว) | ต้น |
| B-36 | **High** | Kiosk ทางเข้า (state `success` · เฟรม 18.2) | ① ช่องทะเบียนเป็นกล่องเขียวธรรมดา (Figma ป้ายใหญ่ + จังหวัด + "Sedan · จัดประเภทอัตโนมัติจากกล้อง") ② ป้ายสถานะ "บันทึกเวลาเข้าแล้ว" ควรเป็นพิลล์เขียวมุมขวาบนของการ์ด ③ เวลาเข้าแสดง HH:MM (Figma เต็มวัน) และ "เริ่มนับเวลาจอด" แสดง "—" (Figma "18:42 น.") ④ การ์ดล่างของ Figma เป็นกล่องเขียว "ไม้กั้นกำลังเปิด เชิญเข้าจอดได้" + คำอธิบาย + QR "autoparking.co/pay" · แอปมี 2 การ์ด (QR "สแกน QR เพื่อค้นหาทะเบียนและชำระค่าจอด" และ "บันทึกเวลาเข้าแล้ว …") ⑤ ภาพกล้อง: Figma ยกไม้กั้นเฉียง + แบนเนอร์ "ENTRANCE · ทางเข้า" + กรอบป้ายพร้อมค่าที่อ่าน · แอปไม้กั้นแนวนอนสีเขียว ไม่มีแบนเนอร์ | `kiosk-gate-view.tsx` | ตามเฟรม 18.2 | ต้น |
| B-37 | Low | Customer Web | ① ข้อความใต้ช่องค้นหา "ไม่ต้องเว้นวรรคระหว่างตัวอักษรและตัวเลข เว้นวรรคหรือไม่ก็ได้" (Figma 17: "ใส่หมวดอักษรและตัวเลข เว้นวรรคหรือไม่ก็ได้") ② ข้อความท้ายหน้า "ค่าจอดตามประเภทช่อง · ปัดเศษขึ้นเป็นชั่วโมง" (Figma "อัตราค่าจอด 20 บาท/ชม. · ปัดเศษขึ้นเป็นชั่วโมง" ซึ่งเก่ากว่าฟีเจอร์ราคาแยกประเภท) ③ ~~เปิด `/pay?q=ผบ 9370` แสดงหน้ารายการ "เลือกรถของคุณ"~~ (ยกเลิก: 17.8 ถูกลบ 9 พ.ย. ดู P2-10) ④ หน้ารายละเอียดไม่มีปุ่ม "ย้อนกลับ" มุมซ้ายบนที่ Figma 17.3 มี | `pay-search-view.tsx` · `pay-checkout-view.tsx` | ตามเฟรม 17 / 17.3 (ข้อ ② ต้องให้ PM ยืนยันข้อความ) | ต้น |
| B-38 | Low | Audit Logs | รายการที่เกิดจากการใช้งานจริงแสดง IP เป็น **`::ffff:127.0.0.1`** (IPv6-mapped) ขณะ seed แสดง IPv4 (`10.0.4.21`) | `src/db/auth/audit-info.ts:23` (ค่าจาก header `x-forwarded-for`) | ปรับรูปแบบ IP (ตัด `::ffff:`) ก่อนบันทึก | อ๊อด |
| B-39 | Med | Settings · ค่าจอด · `/pay` | ราคาตามประเภทลานจอดไม่ถูกใช้: `getPricePerHourForSlotType()` เป็น stub คืนราคาตั้งต้น และไม่มีข้อมูลโยงช่อง / ชั้น / session ไปยังประเภทลานจอด (PR #68 · ผู้เขียนระบุเองใน README) | `settings.ts` · `pay-checkout-view.tsx` | P6-7 | SKT-cloud + ต้น |
| B-40 | Med | Settings · ประเภทช่องจอด | ลบประเภทที่ยังมีช่องใช้อยู่ได้ (เดิมห้าม) ช่องกลายเป็นประเภทที่ไม่มีแล้ว แถวประเภทนั้นหายจาก Dashboard / แผงขวา Parking Layout | `slot-types-store.ts` · `slot-types-settings-tab.tsx` | P6-8 (PM อนุญาต 14 พ.ย.) | ต้น |
| B-41 | Med | Settings · ประเภทช่องจอด | `settings.totalSlotsByType` เป็นแหล่งข้อมูลที่สองของจำนวนช่อง (ผังเป็นความจริงเดียว) | `settings.ts` · `slot-types-settings-tab.tsx` | P6-9 | ต้น | **สถานะ 16 พ.ย.: บางส่วน — ค่าไปอยู่ store `slot-capacities` และจำกัดช่องใน Layout แล้ว แต่ผังยังเป็นความจริงเดียวของช่องที่วาง**
| B-42 | Med | Settings · ค่าจอด | การ์ดตัวอย่างไม่มี "ช่วงเวลาออกจากที่จอด" ตาม Figma 10.3 | `fee-settings-tab.tsx` | P6-10 | ต้น |
| B-43 | Low | ทั้งระบบ | `src/components/functions.tsx` (`useCurrentDateTime` · `THAI_PROVINCES`) ไม่มีใครใช้ และอยู่ในโฟลเดอร์ที่เป็นของ PM | `src/components/functions.tsx` | P6-11 · P2-1 | อ๊อด | **สถานะ 16 พ.ย.: ปิดแล้ว — ไฟล์มีผู้ใช้ (`/pay` และ Kiosk) ส่วนการอยู่ใน `src/components/` (ของ PM) PM อนุญาตทั้ง branch แล้ว**
| B-44 | Low | Settings · สิทธิ์ | แท็บ "ประเภทลานจอด" ใช้ page-key `settings.slot-types` ร่วมกับประเภทช่องจอด (ยังไม่มี key แยก) · **แก้แล้ว 14 พ.ย.:** เพิ่ม `settings.parking-lot-types` (`access.ts` · `users.ts` · `user.json` · `edit-user-drawer.tsx` · `settings-tabs.ts`) | `settings-tabs.ts` · `access.ts` | ติดตามที่ Figma 07.4: เพิ่มแถว "ประเภทลานจอด" | อ๊อด | **สถานะ 16 พ.ย.: ปิดแล้วแบบอื่น — PM อนุญาตให้ซ่อนแท็บ จึงถอนสิทธิ์ที่ 4 และใช้ `settings.slot-types` ร่วมกัน**

### 8.1 สิ่งที่ยังไม่ได้ตรวจ

- เฟรมย่อยของแต่ละหน้า (เช่น 08.2–08.38 · 10.1–10.24 · 12.x · 13.1–13.5 · 14.x · 15.x · 16.1–16.4 · 17.4–17.13 · 18.1 · 18.4 · 09.x) ยังไม่ได้เทียบทีละเฟรม · เทียบเฉพาะเฟรมหลักและ state ในข้อ 8.2
- Drawer · Dialog · Toast · Popover และ state hover / focus / error ของแต่ละหน้า
- เฟรม Kiosk แนวตั้ง 1080×1920 และ 5:4 1280×1024 (section Kiosk · Responsive) และ Customer ที่ 360 / 430px
- ธีมมืดทุกหน้า (เทียบเฉพาะธีมสว่าง · Figma มีเฟรมธีมมืดเฉพาะบางหน้า เช่น 11)
- การวัดขนาดละเอียด (px) ทำเฉพาะ Dashboard ส่วนหน้าอื่นเทียบด้วยตาจากภาพ ควรวัดซ้ำเมื่อแก้
- การแสดงผลบนอุปกรณ์จริง (มือถือจริง · จอ Kiosk จริง)
- scrollbar แผงขวาของ Parking Layout ในธีมสว่าง (ข้อ B-28): ผลที่เห็นมาจากการทดสอบที่ตั้งธีมผ่านสคริปต์ ให้ยืนยันซ้ำด้วยการเลือกธีมจากเมนูโปรไฟล์

### 8.2 ผลเทียบ Figma (9 พ.ย. 2026 · ใช้ Figma MCP เทียบกับหน้าจริง dev `6b766c4` ที่ธีมสว่าง)

เทียบ **ความต่างของ UI** ไม่รวมความต่างของข้อมูล · ระดับ: ✅ ตรงกัน · ◐ ต่างเล็กน้อย · ❌ ต่างมาก

| หน้า (เฟรม) | ผล | สรุป | บั๊กที่เกี่ยวข้อง |
|---|---|---|---|
| Login (09.7) | ✅ | ตรงกัน (ต่างไม่เกิน 3px แนวตั้ง) | — |
| User & Permissions (07) | ✅ | ตรงกัน | — |
| Audit Logs (08) | ✅ | ตรงกัน (ต่างที่รูปแบบ IP ของรายการจริง) | B-38 |
| บัญชีของฉัน (09.2) | ✅ | ตรงกัน | — |
| Dashboard (12) | ◐ | โครงและข้อความตรง · กราฟ / ตารางสูงกว่า Figma · ตัวแบ่งหน้า 5 ปุ่ม | B-22 · B-23 · B-24 |
| Financial Overview (13) | ◐ | โครงตรง · แกน Y ของกราฟและขนาดต่างเล็กน้อย | B-24 · B-25 |
| Activity Log (14) | ✅ | ตรงกัน (ต่างเฉพาะตัวแบ่งหน้า) | B-24 |
| Parking Heat Map (15) | ◐ | ตรงกัน ยกเว้นเสาถูกช่องบัง | B-26 |
| Parking Layout โหมดดู (01) | ◐ | ระยะขอบหน้า 24 เทียบ 16px · แผงขวาไม่มีข้อความท้ายรายการ | B-27 · B-28 |
| Parking Layout โหมดแก้ไข (02) | ❌ | แถบเครื่องมือ · กริด · แท็บเริ่มต้นต่าง | B-27 · B-29 |
| Settings ข้อมูลสาขา (10) | ◐ | ไอคอนโลโก้ · ข้อความท้ายการ์ด · ดอกจัน | B-30 · B-31 |
| Settings ค่าจอด (10.3) | ◐ | แอปมีฟีเจอร์เกินเฟรม (Figma ยังไม่อัปเดต) · หลัง PR #68 การ์ดตัวอย่างขาดไทม์ไลน์ "ช่วงเวลาออกจากที่จอด" | B-32 · B-42 |
| Customer ค้นหา (17) · ไม่พบ (17.2) · รายละเอียด (17.3) | ✅ / ◐ | โครงตรง · ต่างที่ข้อความบางจุดและปุ่มย้อนกลับ · **Figma มี 2 ช่อง (ทะเบียน + จังหวัด) แล้ว แต่โค้ดยังช่องเดียว** + เฟรมใหม่ 17.14 / 17.15 ที่โค้ดยังไม่มี (P2-10) | B-37 · P2-10 |
| Kiosk ทางเข้า อ่านไม่สำเร็จ (18.3) | ❌ | การ์ด ชิป สี ข้อความ ภาพกล้องต่าง | B-01 · B-33 |
| Kiosk ทางเข้า สำเร็จ (18.2) | ❌ | ป้ายทะเบียน การ์ด QR ภาพกล้องต่าง | B-36 |
| Kiosk ทางออก ค่าจอด (16.2) | ❌ | ป้ายทะเบียน เวลา การ์ดค่าจอดต่าง | B-35 |
| Kiosk ทางออก อ่านไม่สำเร็จ (16.5) | ❌ | เหมือน 18.3 | B-02 · B-34 |

**สรุป:** หน้า Admin ส่วนใหญ่ตรง Figma (ต่างเล็กน้อยด้านขนาด) · **Kiosk ทั้งสองจอห่างจาก Figma มากที่สุด** แนะนำให้ถือเป็นงานแก้ UI ก้อนเดียวใน Phase 2 (ข้อ 5) ควบคู่กับฟอร์มจำลอง เพราะแตะไฟล์เดียวกัน (`kiosk-gate-view.tsx`)

---

## 9. ตารางตรวจเทียบ Figma (สำหรับเจ้าของหน้า)

### 9.1 วิธีทำ

1. เปิดเฟรมจาก README ข้อ 4 และข้อ 6 (เลขเฟรมเดียวกัน) ไล่ **ทุกเฟรมย่อย** (state)
2. เปิดหน้าจริงที่ขนาดออกแบบ (Admin 1440px · Customer 390px · Kiosk 1920×1080 / 1080×1920 / 1280×1024) ทั้งธีมสว่างและมืด
3. เทียบ 6 เรื่อง: **ข้อความ · ลำดับ/โครง · ระยะ/ขนาด · สี (token) · ไอคอน · state (hover / error / ว่าง / โหลด)**
4. พบความต่าง → เพิ่มแถวในข้อ 8 (ID ใหม่ `B-xx`) · อย่าแก้ข้อมูล (ตัวเลขใน seed) ตามที่ PM กำหนด
5. ติ๊ก ☑ เมื่อเทียบแล้วไม่มีความต่างที่ไม่ได้รับอนุมัติ

### 9.2 ตาราง

| หน้า / Route | เฟรมหลัก (ดู README ข้อ 4) | จุดเสี่ยงที่ควรดูก่อน | เจ้าของ | เทียบแล้ว |
|---|---|---|---|---|
| `/login` · `/forgot-password` · `/set-password` | 09.7 · 09.8 · 09.9 · 09.16–09.18 | state "ส่งลิงก์แล้ว" (09.8) ยังไม่ทำ · ข้อความ error | อ๊อด | ◐ 09.7 ✅ (ข้อ 8.2) |
| Sidebar + Profile | 09 · 09.1 · 09.5 · 09.6 · 09.11 · 11 | 09.6 ออกขณะผังไม่บันทึก (ดู B-17) | อ๊อด | ☐ |
| `/account` | 09.2–09.4 | — | อ๊อด | ◐ 09.2 ✅ (ข้อ 8.2) |
| `/users` | 07–07.10 | drawer สิทธิ์แยก 3 แท็บ | อ๊อด | ◐ 07 ✅ (ข้อ 8.2) |
| `/403` · 404 | 07.9 · 07.10 | — | อ๊อด | ☐ |
| `/audit-logs` | 08–08.38 | drawer รายละเอียดทุกเคส · รูปแบบ IP (B-38) | อ๊อด | ◐ 08 ✅ (ข้อ 8.2) |
| `/dashboard` | 12–12.35 | KPI · hover · การ์ดเปรียบเทียบ · ปฏิทิน · ความสูงกราฟ (B-22) | ตาล | ◐ 12 เทียบแล้ว (B-22–B-24) |
| `/financial-overview` | 13–13.5 | 1440px ความกว้างคอลัมน์ · แกน Y (B-25) · Export (13.5) | ตาล | ◐ 13 เทียบแล้ว (B-25) |
| `/parking-layout` | 01–06 | popover 01.1 · เพิ่มชั้น 04 · empty state 05 · 06 states ประกอบ · B-27–B-29 | ริว | ◐ 01 · 02 เทียบแล้ว (B-27–B-29) |
| `/activity-log` | 14–14.15 | ไม่พบผลลัพธ์ 14.8 · ปฏิทิน 14.11–14.13 | ฟ่า | ◐ 14 ✅ (ข้อ 8.2) |
| `/heat-map` | 15–15.9 | tooltip 15.1 · ค่าที่ใช้ระบายสี · Export 15.9 · เสาถูกบัง (B-26) | ฟ่า | ◐ 15 เทียบแล้ว (B-26) |
| `/settings` | 10–10.26 | โลโก้ 10.4–10.6 · จัดการประเภท 10.7–10.22 · บันทึก/error 10.23–10.24 · ค่า arbitrary (B-10) | ต้น | ◐ 10 · 10.3 เทียบแล้ว (B-30–B-32) |
| `/pay/*` (390px) | 17–17.7 · 17.9–17.15 (17.8 ยกเลิก 9 พ.ย.) | 17.2 ไม่พบ · 17.12 / 17.13 · 17.14 / 17.15 จังหวัด | ต้น | ◐ 17 · 17.2 · 17.3 เทียบแล้ว (B-37) · ค้นด้วยทะเบียน + จังหวัดรอปรับโค้ด (P2-10) |
| `/kiosk/entry` | 18–18.4 + Responsive | 18.3 อ่านไม่สำเร็จ (B-01 · B-33) · 18.2 (B-36) · 18.4 เต็ม | ต้น | ◐ 18.2 · 18.3 เทียบแล้ว ❌ |
| `/kiosk/exit` | 16–16.5 + Responsive | 16.5 อ่านไม่สำเร็จ (B-02 · B-34) · 16.2 (B-35) | ต้น | ◐ 16.2 · 16.5 เทียบแล้ว ❌ |
| **ฟอร์มจำลอง (ใหม่)** | ไม่มีใน Figma | PM ต้องอนุมัติหน้าตา (ใช้ component กลาง · ห้ามออกแบบเอง) | ต้น + อ๊อด | ☐ |

> ข้อความใหม่ที่ Figma ไม่มี (ฟอร์มจำลอง · Toast restart · ข้อความปฏิเสธรถซ้ำ) ต้องให้ PM ยืนยันก่อนใช้ ตามกฎ "ใช้ข้อความตาม Figma ห้ามคิดเอง" (README ข้อ 5)

---

## 10. ความเสี่ยงและกรณีขอบ

| เรื่อง | ความเสี่ยง | แนวรับมือ |
|---|---|---|
| Race ของ localStorage | 2 แท็บเขียน key เดียวพร้อมกัน (last write wins) เช่น 2 Kiosk จำลองพร้อมกัน | เขียนแบบ read-modify-write ในฟังก์ชันเดียวที่อ่านค่าล่าสุดก่อนเขียน (`store.get()` ก่อน `set`) · ยอมรับสำหรับ demo ผู้ใช้คนเดียว · ระบุข้อจำกัดไว้ |
| 2 รถจองช่องเดียวกัน | แท็บ C กับแท็บ E เลือกช่องเดียวกันพร้อมกัน | `occupySlot` ตรวจสถานะล่าสุดก่อนเขียน · ถ้าไม่ว่างแล้ว → `failed` พร้อมให้เลือกใหม่ |
| โควต้า localStorage (~5 MB) | audit / sessions โตเมื่อเดโมนาน | P6-2 นโยบายตัดรายการเก่า · `createStore` มี fallback |
| Hydration mismatch | server render ด้วย seed แล้ว client อ่านข้อมูลสด | ใช้ `useSyncExternalStore` + `getServerSnapshot` (ทำอยู่แล้ว) · ห้ามอ่าน store ใน render ฝั่ง server |
| ความถูกต้องของ id | `sessionId` ใน URL ของ `/pay` ต้องเป็น `sess_<uuid v4>` และห้ามเป็นทะเบียน (AGENTS ข้อ 9) | สร้างด้วย `newSessionId()` เสมอ · ห้ามใช้ `Math.random()` |
| เขตเวลา | Intl / `Date` ใช้เวลาเครื่อง browser · seed ไทย (UTC+7) | ใช้ฟังก์ชันจัดรูปแบบกลาง (`utils/format.ts` · `thai-date.ts`) · ทดสอบเครื่องตั้ง UTC |
| Reset ลูป | `BootSync` reload แล้วเช็กซ้ำ | เก็บ boot ID ที่ reset แล้วใน key `autoparking:v1:boot` ก่อน reload (ทำอยู่แล้ว) · test กันลูป |
| ลบช่องที่มีรถ | ผู้ดูแลลบช่องที่ session กำลังจอด | P1-3 · ตัวตรวจ session ยอมรับช่องใน seed อยู่แล้ว (ไม่ reset) แต่แสดงช่องที่ไม่มีในผัง → ต้องแสดง "-" ไม่ error |
| เปลี่ยนค่า Settings ระหว่างจอด | ราคา/ชั่วโมงฟรีเปลี่ยนหลังรถเข้า | ใช้ค่า ณ เวลาคิด (ปัจจุบัน) ตามที่ทำอยู่ · บันทึกใน README ถ้า PM ต้องการตรึงราคาตอนเข้า |
| การนับถอยหลัง / timer | `window.setTimeout` ใน Kiosk ค้างเมื่อเปลี่ยน state เร็ว | ล้าง timer ใน cleanup ของ `useEffect` (มีบางจุด) · ตรวจทุกจุดใน P2-5/P2-6 |

---

## 11. อนาคต: ย้ายไป backend จริง (ไม่ทำในรอบนี้)

เพื่อให้ผู้รับช่วงไม่ต้องรื้อ: โครงการออกแบบให้ "โดเมนละ 1 store + ฟังก์ชันกลาง" ไว้แล้ว (AGENTS ข้อ 7) · ตอนมี backend (MariaDB + Prisma ตาม README ข้อ 2) แทนที่ใน `src/db/<โดเมน>/` โดยหน้าไม่ต้องแตะ

| Store ปัจจุบัน | ตาราง / ทรัพยากรที่คาด | realtime จริงที่ต้องใช้ |
|---|---|---|
| `sessions` | `parking_sessions` (plate, province, floor, slot, entry_at, exit_at, fee, entry_image) | WebSocket / Server-Sent Events / polling |
| `payments` | `payments` (ref, session_id, amount, method, bank, paid_at) | webhook จาก payment gateway |
| `floors` | `buildings` / `floors` / `slots` (+ `slot_status` จากเซนเซอร์) | MQTT / stream จากเซนเซอร์ |
| `audit` | `audit_logs` (append-only) | — |
| `settings` · `slot-types` · `prefs` | ตารางตั้งค่า | — |

จุดที่ต้องรื้อเมื่อมี backend: `occupySlot` / `releaseSlot` (เซนเซอร์เป็นผู้เขียนจริง) · เวลา (ใช้เวลาเซิร์ฟเวอร์) · `BootSync` (เลิกใช้) · ฟอร์มจำลอง Kiosk (ใช้เฉพาะโหมดทดสอบ)

---

## 12. ภาคผนวก

### 12.1 API ที่ต้องเพิ่ม (ร่างลายเซ็น)

```ts
// src/db/floors/parking-layout-store.ts
export function occupySlot(floorId: string, slotId: string): boolean;   // free → occupied
export function releaseSlot(floorId: string, slotId: string): boolean;  // occupied → free

// src/db/provinces/provinces.ts
export const PROVINCES: readonly string[];  // 77 จังหวัด
export function isProvince(value: string): boolean;

// src/utils/plate.ts
export function normalizePlate(value: string): string;  // ตัดช่องว่างซ้ำ · รูปแบบเปรียบเทียบเดียวกับ /pay
export function isPlate(value: string): boolean;

// src/db/reports/live.ts  (pure · ไม่ import store)
export type LiveDelta = { entries: number; exits: number; revenue: number; stayMinutes: number[]; /* รายชั่วโมง/วัน/ช่อง */ };
export function splitSeedAndLive(sessions: readonly Session[], payments: readonly Payment[]): { seed: …; live: … };
export function liveDelta(live: …, period: …): LiveDelta;

// ฟังก์ชันที่เปลี่ยน signature (เพิ่มพารามิเตอร์ข้อมูลสด)
recentActivity(sessions: readonly Session[]): ActivityRow[];
paymentRows(period, slotTypeList, buildings, sessions, payments): PaymentRow[];
```

### 12.2 ไฟล์สำคัญ

| เรื่อง | ไฟล์ |
|---|---|
| Store ฐาน | `src/db/store.ts` · `*-store.ts` ในแต่ละโดเมน |
| Kiosk | `src/app/kiosk/_components/kiosk-gate-view.tsx` · `entry/page.tsx` · `exit/page.tsx` |
| Customer | `src/app/(customer)/pay/**` · `src/db/sessions/sessions-store.ts` |
| รายงาน | `src/db/reports/reports.ts` · `reports/*.json` |
| ผัง | `src/db/floors/*` · `src/app/(admin)/parking-layout/**` |
| Reset | `src/app/_components/boot-sync.tsx` · `src/db/boot/*` · `syncBootId` ใน `store.ts` |

### 12.3 คำสั่งที่ใช้บ่อย

```bash
npm run dev                 # พัฒนา
npm run build && npm run start   # เดโม (boot ID ต่อ process เดียว)
npx next typegen            # สร้างชนิด PageProps/LayoutProps ก่อนรัน tsc ครั้งแรก
npx tsc --noEmit
npm run lint
npm test                    # ไฟล์ test อยู่ในเครื่อง (ไม่ commit)
```

### 12.4 กติกาที่ห้ามพลาด (ย่อจาก AGENTS)

- เรียก `localStorage` ผ่าน `src/db/store.ts` เท่านั้น (ข้อยกเว้น: key ธีมของ `next-themes`)
- token class เท่านั้น: ห้ามสี hex · ห้าม `dark:` · ห้ามค่า arbitrary นอก DESIGN-STYLE
- ใช้ component กลางใน `src/components/tailgrids/core/` · ใช้ข้อความตาม Figma
- ห้ามเพิ่ม dependency / แก้ `package.json` / `layout.tsx` ระดับกลุ่ม / `globals.css` โดยไม่ถาม PM
- 1 PR = 1 เรื่อง · ชนิด branch `feat/` `fix/` `ui/` `refactor/` `docs/` `chore/` · PR ชี้ไป `dev` · ห้าม commit ตรงเข้า `main` / `dev`
- ห้ามใส่ข้อมูลจริงของคน (ชื่อ อีเมล ทะเบียนจริง) ลงใน mock

### 12.5 ลำดับแนะนำสำหรับผู้รับช่วง

1. อ่านข้อ 0–3 → ขอให้ PM ตอบ D1–D8
2. ทำ Phase 1 (ฐาน) ก่อนอย่างอื่น แล้ว Phase 2 (Kiosk) เพื่อให้มีข้อมูลสดให้ทดสอบ
3. Phase 3 (หน้าตารางสด) → Phase 4 (ตัวเลขสรุป · งานใหญ่สุด) → Phase 5 (reset) → Phase 6
4. ระหว่างทำ ให้เจ้าของหน้าทำตารางข้อ 9 ขนานกันไป (เมื่อ Figma authorize แล้ว)
5. จบแต่ละ Phase: อัปเดตสถานะในเอกสารนี้ (☐ → ☑) และเขียนรายงาน Obsidian ต่อ branch

---

*ปรับปรุงล่าสุด 9 พ.ย. 2026 · อ้างอิง `dev` 25db90b*
