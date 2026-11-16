import { audit } from "@/db/audit/audit";

// ข้อมูลก่อนและหลังเปลี่ยนที่ใช้แสดงรายละเอียดใน Audit Logs
export type SettingsAuditChange = {
  field: string;
  before: string;
  after: string;
};

// ข้อมูลเฉพาะของเหตุการณ์แต่ละครั้งที่แท็บ Settings ส่งเข้ามา
type SettingsAuditEntry = {
  actor: string;
  role: "Superadmin" | "Admin";
  action: "สร้าง" | "แก้ไข" | "ลบ";
  detail: string;
  target: string;
  title: string;
  changes?: SettingsAuditChange[];
};

// ใช้ข้อมูลร่วมของ Audit Log ให้เหมือนกันทุกแท็บในหน้า Settings
export function logSettingsAction(entry: SettingsAuditEntry): void {
  audit({
    ip: "127.0.0.1",
    actor: entry.actor,
    role: entry.role,
    action: entry.action,
    page: "System Settings",
    detail: entry.detail,
    target: entry.target,
    device: "Admin Web",
    result: "สำเร็จ",
    title: entry.title,
    changes: entry.changes,
  });
}
