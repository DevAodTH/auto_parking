/**
 * Layout ของ Customer Pay (Figma mobile width 390); บังคับธีมสว่างตามข้อกำหนดระบบ
 * children คือ route ค้นหาและ checkout; การเลื่อนเนื้อหาอยู่ภายใน layout นี้
 */
// Customer Pay ใช้ธีมสว่างเสมอและให้เนื้อหาเลื่อนภายใน layout นี้
export default function PayLayout({ children }: LayoutProps<"/">) {
  return (
    <div data-theme="light" className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      {children}
    </div>
  );
}
