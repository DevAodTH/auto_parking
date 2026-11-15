import { audit } from "@/db/audit/audit";

// ข้อมูลก่อนและหลังเปลี่ยนที่ใช้แสดงรายละเอียดใน Audit Logs
export type SettingsAuditChange = {
  field: string; // ชื่อค่าที่ถูกแก้ เช่น ชื่อสาขาหรือราคาต่อชั่วโมง
  before: string; // ค่าเดิมในรูปแบบข้อความเพื่อแสดงใน log
  after: string; // ค่าใหม่ในรูปแบบข้อความเพื่อแสดงใน log
};

// ข้อมูลเฉพาะของเหตุการณ์แต่ละครั้งที่แท็บ Settings ส่งเข้ามา
type SettingsAuditEntry = {
  actor: string; // username ของผู้ทำรายการ
  role: "Superadmin" | "Admin"; // Role ขณะทำรายการ
  action: "สร้าง" | "แก้ไข" | "ลบ"; // ประเภทเหตุการณ์
  detail: string; // รายละเอียดข้อความสั้นสำหรับค้นหาและอ่าน log
  target: string; // ชื่อหน้าหรือรายการที่ถูกแก้
  title: string; // หัวข้อหลักในรายการ Audit
  changes?: SettingsAuditChange[]; // รายการก่อน/หลัง เปลี่ยนได้ตามประเภท action
};

// ใช้ข้อมูลร่วมของ Audit Log ให้เหมือนกันทุกแท็บในหน้า Settings
export function logSettingsAction(entry: SettingsAuditEntry): void {
  // ส่งข้อมูลไปยัง Audit store กลาง แท็บย่อยจึงไม่ต้องกำหนดข้อมูลระบบซ้ำกัน
  audit({
    ip: "127.0.0.1", // IP จำลองสำหรับระบบ demo ที่ยังไม่มี backend
    actor: entry.actor, // ผู้ใช้ที่ส่งมาจากแท็บที่บันทึก
    role: entry.role, // สิทธิ์ของผู้ใช้ที่ส่งมาจากแท็บที่บันทึก
    action: entry.action, // สร้าง แก้ไข หรือลบ
    page: "System Settings", // จัดกลุ่มรายการไว้ใต้หน้า Settings
    detail: entry.detail, // ข้อความอธิบายรายการ
    target: entry.target, // เป้าหมายที่มีการเปลี่ยนแปลง
    device: "Admin Web", // ระบุว่าทำรายการจากหน้า Admin
    result: "สำเร็จ", // log นี้ถูกสร้างหลังการบันทึกสำเร็จเท่านั้น
    title: entry.title, // หัวข้อที่ผู้ดูแลเห็นใน Audit Logs
    changes: entry.changes, // ส่ง before/after ถ้ามีข้อมูลเปรียบเทียบ
  });
}
