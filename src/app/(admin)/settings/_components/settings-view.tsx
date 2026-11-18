"use client";

/**
 * ตัวครอบ UI ของหน้า System Settings: ตรวจแท็บที่ Server อนุญาตไว้แล้ว,
 * เก็บสถานะแท็บ/Toast ชั่วคราว และส่งข้อมูลผู้ทำรายการให้ฟอร์มแต่ละแท็บ
 * การอ่าน/เขียนค่าตั้งค่าและการลง Audit อยู่ใน domain DB modules ของแท็บ
 * component นี้ไม่แตะ localStorage; เมื่อแท็บบันทึกสำเร็จจึงแสดง Toast
 */
import "bootstrap/dist/css/bootstrap-grid.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/tailgrids/core/button";
import { Toast } from "@/components/tailgrids/core/toast";
import { cn } from "@/utils/cn";
import { BranchSettingsTab } from "./branch/branch-settings-tab";
import { FeeSettingsTab } from "./fees/fee-settings-tab";
import type { SettingsTabId, SettingsTabOption } from "./settings-tabs";
import { SlotTypesSettingsTab } from "./slot-types/slot-types-settings-tab";

// ข้อมูลที่ Server Component ส่งเข้ามาให้หน้าฝั่ง Client แสดงและโต้ตอบ
type SettingsViewProps = {
  allowedTabs: readonly SettingsTabOption[]; // แท็บที่ผู้ใช้ได้รับสิทธิ์แก้ไข
  initialTab: SettingsTabId; // แท็บจาก query string หรือแท็บแรกที่อนุญาต
  actor: string; // ชื่อผู้ใช้สำหรับ Audit Log
  actorRole: "superadmin" | "admin"; // Role จากระบบ auth
};

// หน้าครอบแท็บ Settings; แต่ละแท็บย่อยเป็นเจ้าของฟอร์มและการบันทึกของตัวเอง
export function SettingsView({
  allowedTabs,
  initialTab,
  actor,
  actorRole,
}: SettingsViewProps) {
  // ใช้ router เปลี่ยน query string เมื่อเลือกแท็บ โดยไม่ reload ทั้งหน้า
  const router = useRouter();
  // เก็บแท็บที่กำลังแสดง เริ่มต้นจากค่าที่ Server ตรวจสิทธิ์และ URL มาให้
  const [activeTab, setActiveTab] = useState(initialTab);
  // ควบคุมการเปิด/ปิด toast หลังแท็บย่อยบันทึกสำเร็จ
  const [toastOpen, setToastOpen] = useState(false);
  // เก็บข้อความเฉพาะของการบันทึกล่าสุด
  const [toastMessage, setToastMessage] = useState("");

  // แสดงข้อความยืนยันหลังแท็บย่อยบันทึกข้อมูลสำเร็จ
  function showSaved(message: string) {
    // อัปเดตหัวข้อของ toast ด้วยข้อความจากแท็บที่บันทึก
    setToastMessage(message);
    // สั่งให้ toast ปรากฏบนหน้าจอ
    setToastOpen(true);
  }

  // เปลี่ยนแท็บเฉพาะแท็บที่ผู้ใช้มีสิทธิ์ และเก็บแท็บที่เลือกไว้ใน URL
  function selectTab(tab: SettingsTabId) {
    // ป้องกันการเลือก tab ที่ไม่ได้อยู่ในรายการสิทธิ์ซึ่ง Server ส่งมา
    if (!allowedTabs.some((item) => item.id === tab)) return;
    // อัปเดตเนื้อหาที่เห็นทันที
    setActiveTab(tab);
    // บันทึกตัวเลือกลง URL เพื่อให้ refresh หรือแชร์ลิงก์แล้วกลับแท็บเดิมได้
    router.replace(`/settings?tab=${encodeURIComponent(tab)}`, { scroll: false });
  }

  // ปิด toast เมื่อผู้ใช้กดปิดหรือ toast หมดเวลา
  function closeToast() {
    setToastOpen(false);
  }

  // แปลง Role จากรูปแบบ auth ให้ตรงกับรูปแบบ Audit ของแท็บต่าง ๆ
  const actorData = {
    // ส่ง username เดิมให้แต่ละแท็บนำไปลง Audit Log
    actor,
    // Audit ใช้ชื่อ Role ที่ขึ้นต้นตัวใหญ่
    role: actorRole === "superadmin" ? "Superadmin" as const : "Admin" as const,
  };

  // ส่วน JSX ทำหน้าที่แสดงแท็บที่ได้รับอนุญาตและเนื้อหาของแท็บที่เลือก
  return (
    <main className="row g-0 flex min-w-0 flex-col gap-5">
      <header className="col-12 flex flex-col gap-1">
        <h1 className="text-h1 font-bold text-fg">System Settings</h1>
        <p className="text-body text-fg-2">
          Admin เห็นเฉพาะแท็บที่ได้รับสิทธิ์ · การเปลี่ยนแปลงทั้งหมดถูกบันทึกลง Audit Logs
        </p>
      </header>

      {/* แสดงเฉพาะรายการแท็บที่ Server ยืนยันแล้วว่าผู้ใช้แก้ไขได้ */}
      <div className="col-12 flex gap-4 overflow-x-auto overflow-y-hidden border-b border-line" role="tablist" aria-label="System Settings">
        {allowedTabs.map(({ id, label }) => {
          // ใช้สถานะนี้กำหนดสีและ accessibility state ของปุ่ม
          const selected = id === activeTab;
          // ปุ่มแต่ละอันสลับ panel และระบุความสัมพันธ์ tab/panel ให้ screen reader
          return (
            <Button
              key={id}
              type="button"
              variant="ghost"
              size="sm"
              role="tab"
              id={`settings-tab-${id}`}
              aria-selected={selected}
              aria-controls={`settings-panel-${id}`}
              onClick={() => selectTab(id)}
              className={cn(
                "-mb-px h-auto shrink-0 rounded-none border-b-2 px-1 py-3 text-body font-medium",
                selected
                  ? "border-primary text-primary"
                  : "border-transparent text-fg-2",
              )}
            >
              {label}
            </Button>
          );
        })}
      </div>

      {/* Render เฉพาะ panel ของแท็บปัจจุบัน เพื่อไม่ให้ฟอร์มอื่นแสดงพร้อมกัน */}
      {activeTab === "branch" && (
        <div className="col-12" id="settings-panel-branch" role="tabpanel" aria-labelledby="settings-tab-branch">
          <BranchSettingsTab
            {...actorData}
            onSaved={() => showSaved("บันทึกข้อมูลสาขาแล้ว")}
          />
        </div>
      )}
      {/* แท็บประเภทช่องจอดรวมการจัดการอาคารและประเภทช่องจอดไว้ด้วยกัน */}
      {activeTab === "slot-types" && (
        <div className="col-12" id="settings-panel-slot-types" role="tabpanel" aria-labelledby="settings-tab-slot-types">
          <SlotTypesSettingsTab {...actorData} onSaved={showSaved} />
        </div>
      )}
      {/* แท็บค่าจอดจัดการราคาตั้งต้น ราคาแยกอาคาร และเงื่อนไขการชำระ */}
      {activeTab === "fees" && (
        <div className="col-12" id="settings-panel-fees" role="tabpanel" aria-labelledby="settings-tab-fees">
          <FeeSettingsTab
            {...actorData}
            onSaved={() => showSaved("บันทึกค่าจอดและการชำระเงินแล้ว")}
          />
        </div>
      )}

      {/* Toast กลางใช้แสดงผลสำเร็จจากแท็บย่อยทั้งหมด */}
      <Toast
        open={toastOpen}
        title={toastMessage}
        description="บันทึกการเปลี่ยนแปลงลง Audit Logs แล้ว"
        onClose={closeToast}
      />
    </main>
  );
}
