/** ไอคอนมาตรฐานมีชื่อประเภทตายตัว; สีทั้งหมดเป็น design token */
export const BUILTIN_SLOT_ICONS = [
  { id: "car", name: "รถยนต์ทั่วไป", color: "type-general" },
  { id: "zap", name: "EV", color: "type-ev" },
  { id: "accessibility", name: "ผู้พิการ", color: "type-accessible" },
  { id: "crown", name: "VIP", color: "type-vip" },
  { id: "truck", name: "รถตู้/รถใหญ่", color: "type-general" },
  { id: "bike", name: "มอเตอร์ไซค์", color: "type-general" },
] as const;

export const SLOT_ICON_COLORS = [
  { id: "type-general", label: "เทา", dot: "bg-type-general", text: "text-type-general" },
  { id: "type-ev", label: "ฟ้า", dot: "bg-type-ev", text: "text-type-ev" },
  { id: "type-accessible", label: "ม่วง", dot: "bg-type-accessible", text: "text-type-accessible" },
  { id: "type-vip", label: "ส้ม", dot: "bg-type-vip", text: "text-type-vip" },
  { id: "success", label: "เขียว", dot: "bg-success", text: "text-success" },
  { id: "danger", label: "แดง", dot: "bg-danger", text: "text-danger" },
  { id: "warning", label: "น้ำตาลส้ม", dot: "bg-warning", text: "text-warning" },
  { id: "primary", label: "น้ำเงิน", dot: "bg-primary", text: "text-primary" },
] as const;

export const MAX_CUSTOM_SLOT_ICONS = 9;
export const MAX_SLOT_ICON_BYTES = 64 * 1024;
export type CustomSlotIcon = { id: string; name: string; color: string; svg: string };
