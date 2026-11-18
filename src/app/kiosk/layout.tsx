/**
 * Layout ส่วนกลางของ Kiosk ทางเข้าและทางออก
 * บังคับธีมสว่างและให้เนื้อหา child ควบคุมการแบ่ง header/body/footer ตามขนาดจอ
 */
export default function KioskLayout({ children }: LayoutProps<"/">) {
  return (
    <div data-theme="light" className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      {children}
    </div>
  );
}
