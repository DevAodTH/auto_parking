"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/tailgrids/core/button";
import { Toast } from "@/components/tailgrids/core/toast";
import { cn } from "@/utils/cn";
import { BranchSettingsTab } from "./branch-settings-tab";
import { FeeSettingsTab } from "./fee-settings-tab";
import { SlotTypesSettingsTab } from "./slot-types-settings-tab";

type SettingsTab = "branch" | "slot-types" | "fees";
type SettingsTabOption = {
  id: SettingsTab;
  label: string;
};

type SettingsViewProps = {
  allowedTabs: readonly SettingsTabOption[];
  initialTab: SettingsTab;
  actor: string;
  actorRole: "superadmin" | "admin";
};

export function SettingsView({
  allowedTabs,
  initialTab,
  actor,
  actorRole,
}: SettingsViewProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState(initialTab);
  const [toastOpen, setToastOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState("");

  // แสดงข้อความยืนยันหลังแท็บย่อยบันทึกข้อมูลสำเร็จ
  function showSaved(message: string) {
    setToastMessage(message);
    setToastOpen(true);
  }

  // เปลี่ยนแท็บเฉพาะแท็บที่ผู้ใช้มีสิทธิ์ และเก็บแท็บที่เลือกไว้ใน URL
  function selectTab(tab: SettingsTab) {
    if (!allowedTabs.some((item) => item.id === tab)) return;
    setActiveTab(tab);
    router.replace(`/settings?tab=${encodeURIComponent(tab)}`, { scroll: false });
  }

  function showBranchSaved() {
    showSaved("บันทึกข้อมูลสาขาแล้ว");
  }

  function showFeesSaved() {
    showSaved("บันทึกค่าจอดและการชำระเงินแล้ว");
  }

  function closeToast() {
    setToastOpen(false);
  }

  // แปลง Role จากรูปแบบ auth ให้ตรงกับรูปแบบ Audit ของแท็บต่าง ๆ
  const actorData = {
    actor,
    role: actorRole === "superadmin" ? "Superadmin" as const : "Admin" as const,
  };

  // ส่วน JSX ทำหน้าที่แสดงแท็บที่ได้รับอนุญาตและเนื้อหาของแท็บที่เลือก
  return (
    <main className="flex min-w-0 flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="text-h1 font-bold text-fg">System Settings</h1>
        <p className="text-body text-fg-2">
          Admin เห็นเฉพาะแท็บที่ได้รับสิทธิ์ · การเปลี่ยนแปลงทั้งหมดถูกบันทึกลง Audit Logs
        </p>
      </header>

      <div className="flex gap-4 overflow-x-auto overflow-y-hidden border-b border-line" role="tablist" aria-label="System Settings">
        {allowedTabs.map(({ id, label }) => {
          const selected = id === activeTab;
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

      {activeTab === "branch" && (
        <div id="settings-panel-branch" role="tabpanel" aria-labelledby="settings-tab-branch">
          <BranchSettingsTab {...actorData} onSaved={showBranchSaved} />
        </div>
      )}
      {activeTab === "slot-types" && (
        <div id="settings-panel-slot-types" role="tabpanel" aria-labelledby="settings-tab-slot-types">
          <SlotTypesSettingsTab {...actorData} onSaved={showSaved} />
        </div>
      )}
      {activeTab === "fees" && (
        <div id="settings-panel-fees" role="tabpanel" aria-labelledby="settings-tab-fees">
          <FeeSettingsTab {...actorData} onSaved={showFeesSaved} />
        </div>
      )}

      <Toast
        open={toastOpen}
        title={toastMessage}
        description="บันทึกการเปลี่ยนแปลงลง Audit Logs แล้ว"
        onClose={closeToast}
      />
    </main>
  );
}
