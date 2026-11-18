# Parking Layout reliability — 16 พ.ย. 2026

**สถานะปัจจุบัน (16 พ.ย. 2026):** งานในเอกสารนี้อยู่ใน branch `feat/parking-layout-developer-tools` (Nongryuu / SKT-cloud) ซึ่งรวมเข้า `dev` ผ่าน branch `chore/merge-parking-layout-developer-tools` หลัง PM อนุญาตทั้ง branch เอกสารด้านล่างเป็นรายงานของผู้ทำ ณ ตอนส่งมอบ ส่วนที่ต่างจากโค้ดบน `dev` ตอนนี้:

- System Settings เหลือ 3 แท็บและ 3 สิทธิ์ (`settings.branch` · `settings.slot-types` · `settings.fees`) · การจัดการประเภทลานจอดอยู่ในแท็บประเภทช่องจอด · สิทธิ์ `settings.parking-lot-types` ที่เพิ่มใน PR #70 ถูกถอนตอนรวม
- seed `sessions.json` / `payments.json` ถูกเปลี่ยนใน branch นี้ (ทุก session ออกแล้ว, ref `PAY-YYYYMMDD-NNNN`, 67 payments) จึงไม่ตรงตัวเลข Figma Financial 13 อีก · `floors.json` เอาวัตถุ `lane` ออกแล้ว (kind `lane` เลิกใช้ และ `layout-migrations.ts` ลบ lane ออกจากผังรุ่นเก่า)
- ชุด test ท้ายเอกสารเป็นของ branch เดิม (168 tests / 14 ไฟล์) · ชุด local หลังรวม `dev` ของ PM ผ่าน 1,105 tests / 90 ไฟล์

อ้างอิงโค้ดตอนส่งมอบบน `feat/parking-layout-editing-tools` ที่เริ่มจาก `df99146` ไม่ได้ commit หรือ push งานนี้ ก่อนแก้ working tree สะอาด และตรวจ `git ls-remote` แล้วหัว branch บน GitHub ตรงกับเครื่อง ตัวเชื่อม GitHub ตอบ 404 จึงตรวจผ่าน Git แบบอ่านอย่างเดียว

## สาเหตุและการแก้

| เรื่อง | สาเหตุที่พบจริง | การแก้ในงานนี้ |
|---|---|---|
| ช่องชนกัน | ตัวตรวจแถวใช้ AABB ของตัวเอง ส่วนเครื่องมืออื่นตรวจเฉพาะขอบเขตและกริด | ใช้ SAT กลางในทุก operation และตรวจซ้ำก่อน persist |
| สถานะอีกแท็บหาย | Save เขียน draft ทั้งก้อน แม้จะอ่าน store ล่าสุดก่อนเขียน | Three-way merge: baseline ตอนเริ่มแก้ / draft / store ล่าสุด รวมตาม field |
| event ข้ามแท็บยังมาไม่ถึง | store cache อาจเก่ากว่า localStorage ขณะกด Save/Undo | เพิ่ม synchronous `getFresh()` และอ่านล่าสุดก่อน transaction |
| Undo ของ Dev ทับข้อมูลใหม่ | เดิม Undo เขียน snapshot ลง store ทันที | หลังปรับเป็น manual Save ทั้งสองโหมด Undo/Redo แก้เฉพาะฉบับร่าง Save จะ merge กับ store ล่าสุดก่อนเขียน |
| การลากระหว่างอีกแท็บลบ/ย้าย | drag เก็บวัตถุเก่าไว้ และ group preview อาจหา slot ไม่พบ | ตรวจ geometry/identity ของสมาชิกก่อน move/drop ยกเลิกอย่างปลอดภัย |
| เปลี่ยนขนาดใน Settings แล้วชน | เปลี่ยนประเภททีเดียวกระทบทุกช่อง แต่เดิมตรวจเพียงขอบเขต | ตรวจผังที่ project ด้วยขนาดใหม่ก่อนรับค่า |
| Restart ทำ reference หาย | `syncBootId()` เก็บ `floors` แต่ reset configuration ที่ผังอ้างถึง | หลังริวอนุมัติ เก็บ configuration ของผัง 4 โดเมน แยก capacity ออกจาก Settings และ migrate ค่ารุ่นเก่าก่อน reset |

## Collision policy ที่ใช้

- หน่วยเมตร หมุนรอบศูนย์กลางเหมือน SVG ใช้ SAT บนแกนของสี่เหลี่ยมทั้งสอง พร้อม broad phase AABB จึงไม่ปฏิเสธเพียงเพราะกรอบ AABB ของช่องเอียงทับกัน
- tolerance `1e-7` เมตร ขอบ/มุมแตะกันวางได้
- บังคับ Slot–Slot สำหรับ add, move, geometry update, rotate, duplicate, paste, group move, row placement และ save
- คู่ช่องที่ซ้อนอยู่ใน baseline อนุญาตให้คงอยู่ ไม่มีการย้ายหรือแก้ seed อัตโนมัติ การแก้ชื่อ/หมายเหตุ/สถานะจึงไม่ติดเพราะ overlap เก่า
- ไม่ตรวจชนตัวเอง สมาชิกกลุ่มเคลื่อนด้วย delta เดียวกันทั้งหมด ถ้าชนสมาชิกนอกกลุ่มปฏิเสธทั้งชุด รวมวัตถุที่เลือกด้วย
- ตอน drag มีเส้นประสี danger และข้อความ ไม่ใช้สีสื่อความหมายอย่างเดียว ปล่อยที่ตำแหน่งชนจะคืนตำแหน่งเดิมโดยไม่สร้าง history/audit
- Duplicate/Paste หาตำแหน่งว่าง โดยรักษาระยะสัมพัทธ์ รวมการวางกลุ่มจากชั้นใหญ่ลงชั้นเล็ก หากหาไม่ได้ไม่สร้างบางส่วน
- คงกฎ Slot–Object เดิม: การวางด้วยมือ/ย้ายไม่เพิ่มข้อห้ามใหม่กับวัตถุ ส่วนตัวช่วยหาแถวเลี่ยงวัตถุที่ไม่ใช่ arrow เหมือนเดิม แต่ใช้ SAT ตามมุมจริง กฎบังคับร่วมของทุกเครื่องมือคือ Slot–Slot การบังคับให้เสา ประตู gate ลิฟต์ ฯลฯ block ทุกเครื่องมือต้องให้ PM ตัดสินใจก่อน
- Save ตรวจ schema, ID ซ้ำแบบไม่สนตัวพิมพ์, ขอบเขตหลังหมุน, ownership ของประเภท, capacity รวมทุกชั้นต่ออาคาร และ collision ใหม่ Seed B1 63 ช่องยังโหลด/บันทึกได้

## การบันทึกและข้อมูลข้ามแท็บ

Normal Edit เก็บ baseline แยกจาก history เมื่อ Save ใช้ identity `Building ID → Floor ID → Slot/Object ID` แล้วเทียบแต่ละ field ถ้าแก้ต่าง field/ต่าง slot จะรวมกัน ถ้าแก้ field เดียวกันต่างค่า, เพิ่ม ID เดียวกันต่างข้อมูล, ลบชนกับแก้, หรือ rename ที่กำกวม จะไม่เขียน พร้อมแจ้งบริเวณที่ขัดแย้งและเก็บ draft/history ไว้

Rename ถือเป็น delete + add อย่างระมัดระวัง จึงไม่เดาว่า slot คนละ ID เป็นวัตถุเดียวกันเมื่ออีกแท็บแก้ slot เก่า Rename ปกติที่อีกแท็บไม่ได้แตะ slot นั้นยังทำได้ สองแท็บ rename slot เดียวกันคนละชื่อจะ conflict

หลัง merge ตรวจ geometry/capacity/ownership อีกครั้ง เพราะ draft ที่ถูกต้องแยกกันอาจชนหรือเกินจำนวนเมื่อรวมกัน หลังเขียนสำเร็จจึงเปลี่ยน baseline ล้าง Undo/Redo และเรียก audit callback หากเขียนไม่สำเร็จ draft ยังอยู่ และไม่แจ้งบันทึกสำเร็จ/ไม่ลง audit สำเร็จ

Developer Mode ใช้ฉบับร่างและกด Save เองเช่นเดียวกับ Edit (แก้ตามคำสั่งล่าสุดของริว) เปลี่ยน Free/Occupied/Disabled/Unknown แล้วแสดง preview แต่ยังไม่เขียน store/audit จน Save สำเร็จ Dirty exit มี cancel/discard และก่อน refresh มี native browser warning ไม่มีการเก็บสถานะเปิด Dev ใน storage หลัง refresh/remount ต้องปลดล็อกใหม่ เปิด Dev จาก Edit จะเก็บฉบับร่างเดิมไว้ UI ระบุว่า Free/Occupied เป็น Mock Override อาจไม่มี Session และไม่ใช่ Sensor จริง

Restore อ่าน immutable `getFloors()` จริงมาแทนฉบับร่างและล้างประวัติ ไม่ใช้ snapshot ที่เคย Save มาทำ default ต้องกด Save จึงเขียนผังจริง และ discard ยังรักษาผังที่บันทึกไว้ ส่วน configuration ยังเป็นของ Settings: ชื่ออาคาร/ขนาดประเภทยังคงใช้ค่าปัจจุบัน และอาคารที่เพิ่มใน Settings ยังปรากฏเป็นชั้นว่าง หากขนาดปัจจุบันทำให้ default ซ้อนกัน จะปฏิเสธ Restore พร้อมเหตุผล การยืนยัน Restore ให้ allowance เฉพาะจำนวนช่อง seed จึง Save คืนจำนวนเดิมได้แม้ capacity ต่ำกว่า seed โดยยังห้ามเพิ่มจำนวนเกินอีก

ข้อจำกัด: localStorage ไม่มี atomic transaction/CAS การอ่านล่าสุดและตรวจ expected snapshot ลด lost updates ที่ตรวจพบได้ แต่ยังมีช่วงแคบระหว่างตรวจและเขียนซึ่งอีกแท็บเขียนแทรกได้ งานนี้ไม่รับประกัน multi-user concurrency ระดับ production ไม่มี backend/lock ข้ามอุปกรณ์

## Restart — นโยบายที่อนุมัติและทำแล้ว

ริวอนุมัติ “เก็บ Configuration ของผังตามที่เสนอ” วันที่ 16 พ.ย. 2026 จึงเปลี่ยน `syncBootId()` ให้เก็บ `floors`, `slot-types`, `parking-lot-types`, `slot-capacities` ต่อ ประเภท custom, อาคาร, ชื่อ, ขนาด และจำนวนสูงสุดจึงยังอ้างอิงกันหลัง restart โดยไม่ preserve Settings ทั้งโดเมน

พฤติกรรมที่ใช้จริงหลังอนุมัติ:

| ข้อมูล | หลัง restart | ผลกระทบ |
|---|---|---|
| floors | เก็บต่อ | เหมือนปัจจุบัน |
| slot-types / parking-lot-types | เก็บ configuration ต่อ | Settings, Heat Map, Layout เห็นประเภท/อาคารเดียวกัน |
| slot-icons (เพิ่มภายหลังจาก `feat/parking-demo-slot-icons`) | เก็บต่อ (อยู่ในรายการ configuration ของ `syncBootId`) | ไอคอนช่องจอดที่ผู้ดูแลอัปโหลดไม่หายหลัง restart |
| users (เพิ่มภายหลัง · PM อนุมัติ 16 พ.ย.) | เก็บสำเนารายชื่อ/สิทธิ์ต่อ แล้ว `BootSync` ส่งให้ server ฟื้นด้วย `restoreUsers` | ผู้ใช้และสิทธิ์ที่แก้ไว้ไม่หายหลัง restart · ไม่เก็บรหัสผ่าน (ผู้ใช้ที่สร้างเองใช้ `pass` แล้วตั้งใหม่) |
| Settings.totalSlotsByType | API เดิม แต่เก็บใน `slot-capacities` พร้อม migrate ค่ารุ่นเก่า | จำนวนสูงสุดไม่หาย แต่ไม่ preserve Settings ทั้งก้อน |
| ชื่อสาขา โลโก้ ค่าจอด/การชำระเงิน | reset ตามเดิม | ไม่เปลี่ยน demo ของทีมอื่น |
| sessions / payments / audit และ demo อื่น | reset ตามเดิม | Mock Override ในผังอาจไม่มี session ซึ่ง UI ระบุชัด |
| resetStore() แบบสั่งเอง | full reset | ยังกลับไป seed ได้ |

การ migrate อยู่ใน `store.ts` ทั้งหมด: ใช้ `legacyField` อ่าน `settings.totalSlotsByType` เมื่อยังไม่มี key ใหม่ และ boot sync จะ copy ก่อนล้าง Settings แม้ Settings/ผังยังไม่ได้ถูก import การมี key ใหม่แล้ว รวมค่า `0` หรือ `{}` ถือว่าเป็น configuration ปัจจุบัน ไม่เอาสำเนาเก่ามาทับอีก Schema ผิดรูปแบบกลับเป็น seed ตามกฎ store

`useSettings()` subscribe ทั้ง Settings และ capacity ขณะ `getStoredSettings()` / `setSettings()` ยังคงรูปแบบ API เดิม จึงไม่ต้องแก้หน้าของทีมอื่น การเติม capacity ครั้งแรกและการลบประเภทแก้เฉพาะ store ใหม่นี้

ถ้า copy ไป key ใหม่ล้มเหลว จะเก็บ Settings เก่าไว้ชั่วคราว ไม่จำ boot id ใหม่ และลองอีกครั้งใน boot sync ถัดไป การ Save Settings ก็เก็บฟิลด์สำรองไว้จนเขียน capacity ได้ เพื่อไม่ลบสำเนาที่ durable เพียงชุดเดียว เมื่อ Storage ใช้ได้ตามปกติ ข้อมูลสาขา/ค่าจอดจะกลับ seed ตามนโยบาย อาการ Storage ถูกปิด/เต็มยังใช้ in-memory fallback เหมือนเดิม จึงไม่รับประกันข้อมูลที่เขียนไม่ลง storage หลังปิด browser

ข้อมูล configuration ที่ถูกเวอร์ชันเก่า reset หายไปแล้วก่อนอัปเดตนี้ กู้คืนชื่อ/ขนาดจาก ID ในผังอย่างเดียวไม่ได้ ต้องตั้งกลับใน Settings

หากต้องการให้ Restore คืนขนาดประเภทและรายชื่ออาคารใน Settings ด้วย ต้องให้ PM ยืนยันขอบเขตแยก เพราะกระทบ configuration ของหน้าอื่น

อีกจุดที่พบขณะตรวจ dependency (**แก้แล้ว 18 พ.ย. 2026 ในเฟส 2 ของ Realtime:** `recordMockPayment()` ตรวจรายการด้วย session ชุดเดียวกับตัวตรวจของ store (Customer seed + runtime) และบวก `fee` หลังตรวจผ่านเท่านั้น เดิมใช้เฉพาะ session ใน store ทำให้ทุกการชำระโยน `Cannot save an invalid payment` เพราะ payment seed ของ Customer 22 รายการอ้าง session ที่ไม่อยู่ใน store): หลัง full reset มี payment seed 19 รายการอ้าง customer seed ที่ยังไม่ได้เข้า sessions store แต่ `recordMockPayment()` ตรวจทั้งรายการด้วย `getStoredSessions()` อย่างเดียว จึงพบ `Cannot save an invalid payment` ในการเรียกตรงจาก test และมีการ update fee ก่อน validation นี้ด้วย งานนี้ไม่แก้ payment business rules การทดสอบ restart ของ payments จึงใช้ mock transaction ผ่าน shared store และ validator ไม่ได้อ้างว่าทดสอบ flow ชำระเงินทั้งระบบผ่านแล้ว ควรแยกงานให้เจ้าของ Customer/Kiosk ตรวจต่อ

## ไฟล์ production ที่แก้และฟังก์ชันสำคัญ

| ไฟล์ | เหตุผล / ฟังก์ชัน |
|---|---|
| `src/db/floors/layout-collision.ts` (ใหม่) | `rectanglesOverlap`, `rectangleBounds`, `insideFloor`, `sameGeometry`, `newSlotCollision`, `layoutGeometryError`, `findCopyPlacement` |
| `src/db/floors/layout-merge.ts` (ใหม่) | `mergeParkingLayouts`, `layoutsEqual`, `conflictMessage` |
| `src/db/floors/parking-layout-store.ts` | `getLatestParkingLayout`, `parkingLayoutChangeError`, `persistParkingLayout`, `defaultParkingLayoutDraft`; boolean API เดิมยังใช้ได้ |
| `src/db/store.ts` | เพิ่ม `Store.getFresh()`, `legacyField`, migration ก่อน boot reset และนโยบายเก็บ configuration ตามที่อนุมัติ |
| `src/db/settings/settings.ts` | getter ล่าสุด, รวม capacity เข้า API เดิม, แยกการเขียนและเก็บสำเนาเมื่อ migration เขียนไม่ได้ |
| `src/db/slot-capacities/slot-capacities.ts` (ใหม่) | schema `isSlotCapacities`, `getSlotCapacitySeed`, constants สำหรับโดเมนและแหล่ง legacy |
| `src/db/slot-capacities/slot-capacities-store.ts` (ใหม่) | `getSlotCapacities`, `useSlotCapacities`, `setSlotCapacities`; store แยก configuration |
| `src/db/slot-capacities/slot-capacities.json` (ใหม่) | seed ว่าง `{}` ของโดเมนใหม่ โดยไม่แก้ seed เดิม |
| `README.md`, `AGENTS.md` | บันทึกนโยบาย restart ที่ผู้ใช้อนุมัติ โดยไม่แตะบล็อก `nextjs-agent-rules` |
| `src/db/slot-types/slot-types-store.ts` | getter ล่าสุดและตรวจ geometry ของทั้งประเภทก่อนเปลี่ยนขนาด |
| `src/db/parking-lot-types/parking-lot-types-store.ts` | getter ล่าสุด |
| `parking-layout/_components/parking-editor-model.ts` | add/move/update/duplicate ใช้ collision กลาง |
| `parking-layout/_components/parking-selection.ts` | `previewSelectionMove` แยก preview ออกจาก transaction; group/paste ตรวจทั้งชุด |
| `parking-layout/_components/parking-dialogs.tsx` | row placement ใช้ SAT กลางแทน AABB ของตัวเอง |
| `parking-layout/_components/use-parking-editor.ts` | baseline เป็น snapshot, three-way merge, validation, success-only audit, history ที่ปลอดภัย |
| `parking-layout/_components/floor-map-view.tsx` | invalid preview/drop, cancel stale drag, ข้อความสถานะจำลอง |
| `parking-layout/_components/parking-layout-view.tsx` | เชื่อมข้อความเตือน collision/พื้นที่ไม่พอ |
| `parking-layout/_components/developer-toolbar.tsx` | Mock Override + ปุ่ม Save และสถานะฉบับร่าง |
| `parking-layout/_components/slot-editor-panel.tsx` | หมุนซ้าย/ขวา 45°/90° + ข้อความ Mock |
| `parking-layout/_components/use-editor-shortcuts.ts` | Ctrl/Cmd shortcuts และ physical-key fallback รองรับแป้นไทย |

ไม่ได้แก้ seed JSON เดิม (ตอนส่งมอบ · ต่อมา branch เดียวกันแก้ `floors.json` / `sessions.json` / `payments.json` ตามหัวเอกสาร), package/dependency, globals.css, shared components, auth, Kiosk หรือ Heat Map UI เพิ่มเพียง seed `{}` สำหรับโดเมน capacity ใหม่

## Tests และการตรวจสอบ

ชุดเดิมก่อนแก้: 83 ผ่าน / 0 ไม่ผ่าน เพิ่มไฟล์ local `layout-collision.test.ts`, `layout-merge.test.ts`, `parking-reliability.test.tsx`, `parking-boot.test.ts`, `slot-capacities.test.tsx` และเพิ่ม/ปรับ test เดิมให้ใช้ตำแหน่งที่วางได้จริง ไม่ยืนยันพฤติกรรมเก่าที่อนุญาตให้ช่องซ้อน

ครอบคลุม SAT 0/45/90/137/270 องศา, AABB false positive, edge/corner touching, floating-point, ขอบเขต/กริด, rigid group และ paste ข้ามขนาดชั้น, quota หลัง merge, duplicate ID, add/delete floor, Undo/Redo/ตัด redo branch, secret clicks + key sequence, manual Save ใน Dev, dirty exit, refresh/remount, staged restore/custom data, หมุนซ้าย/ขวา, คีย์ลัดภาษาไทย/อังกฤษ, write failure, queued storage event, conflict และ restart ของ layout/demo stores

ผลรอบส่งมอบล่าสุดหลังปรับ Dev เป็น manual Save: `npm test` ผ่าน **168 / 168** ใน 14 ไฟล์ ไม่ผ่าน 0 และไม่มี unhandled errors; `npm run lint`, `npm run build` (รวม TypeScript) และ `git diff --check` ผ่าน เพิ่มความครอบคลุม Dev draft/Save/dirty exit/Restore/rotation และคีย์ลัด Ctrl/Cmd ทั้งแป้นไทย/อังกฤษ โดยยังทดสอบ configuration/migration, cross-tab conflict, collision, refresh และ restart เดิมครบ Build มี warning เดิมเรื่อง package-lock ในโฟลเดอร์แม่อยู่นอก Git repository; diff มีเพียง warning LF/CRLF ไม่มี whitespace error ตรวจ interaction ด้วย Vitest/JSDOM ไม่ได้อ้างว่าได้ทดสอบสอง browser tab จริงหรือเทียบภาพธีมสว่าง/มืดด้วย browser แล้ว

Tests ยังเป็นไฟล์ local ที่ถูก ignore ตาม `AGENTS.md` และ `.gitignore` หากทีมต้องการให้ CI/GitHub มี tests ด้วย ต้องตกลงเปลี่ยนกติกา ignore ก่อน งานนี้ไม่แก้กติกานั้น
