"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/tailgrids/core/button";
import { ConfirmDialog } from "@/components/tailgrids/core/dialog";
import { Input } from "@/components/tailgrids/core/input";
import { audit } from "@/db/audit/audit";
import {
  addParkingLotType,
  deleteParkingLotType,
  updateParkingLotType,
  useParkingLotTypes,
} from "@/db/parking-lot-types/parking-lot-types-store";

export function ParkingLotTypesSettingsTab({
  actor,
  role,
  onSaved,
}: {
  actor: string;
  role: "Superadmin" | "Admin";
  onSaved: (message: string) => void;
}) {
  const types = useParkingLotTypes();
  const [name, setName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [error, setError] = useState("");

  function saveType() {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("กรุณากรอกชื่อประเภทลานจอด");
      return;
    }

    const duplicate = types.some(
      (type) =>
        type.id !== editingId &&
        type.name.toLocaleLowerCase() === trimmedName.toLocaleLowerCase(),
    );
    if (duplicate) {
      setError("มีชื่อประเภทลานจอดนี้แล้ว กรุณาใช้ชื่ออื่น");
      return;
    }

    if (editingId) {
      const current = types.find((type) => type.id === editingId);
      if (!current) return;
      updateParkingLotType(editingId, trimmedName);
      audit({
        ip: "127.0.0.1",
        actor,
        role,
        action: "แก้ไข",
        page: "System Settings",
        detail: `แก้ไขประเภทลานจอด ${current.name}`,
        target: `System Settings · ประเภทลานจอด · ${editingId}`,
        device: "Admin Web",
        result: "สำเร็จ",
        title: "แก้ไขประเภทลานจอด",
        changes: [{ field: "ชื่อประเภท", before: current.name, after: trimmedName }],
      });
      onSaved("บันทึกการแก้ไขประเภทลานจอดแล้ว");
    } else {
      const created = addParkingLotType(trimmedName);
      audit({
        ip: "127.0.0.1",
        actor,
        role,
        action: "สร้าง",
        page: "System Settings",
        detail: `เพิ่มประเภทลานจอด ${created.name}`,
        target: `System Settings · ประเภทลานจอด · ${created.id}`,
        device: "Admin Web",
        result: "สำเร็จ",
        title: "เพิ่มประเภทลานจอดแล้ว",
      });
      onSaved("เพิ่มประเภทลานจอดแล้ว");
    }

    setName("");
    setEditingId(null);
    setError("");
  }

  function editType(id: string) {
    const type = types.find((item) => item.id === id);
    if (!type) return;
    setEditingId(id);
    setName(type.name);
    setError("");
  }

  function removeType() {
    if (!deleteId) return;
    const type = types.find((item) => item.id === deleteId);
    if (!type) return;
    deleteParkingLotType(deleteId);
    audit({
      ip: "127.0.0.1",
      actor,
      role,
      action: "ลบ",
      page: "System Settings",
      detail: `ลบประเภทลานจอด ${type.name}`,
      target: `System Settings · ประเภทลานจอด · ${type.id}`,
      device: "Admin Web",
      result: "สำเร็จ",
      title: "ลบประเภทลานจอดแล้ว",
    });
    setDeleteId(null);
    if (editingId === type.id) {
      setEditingId(null);
      setName("");
    }
    onSaved("ลบประเภทลานจอดแล้ว");
  }

  return (
    <>
      <section className="overflow-hidden rounded-xl border border-line bg-surface">
        <header className="border-b border-line px-5 py-4">
          <h2 className="text-h3 font-semibold text-fg">ประเภทลานจอด</h2>
        </header>
        <form
          className="flex flex-wrap items-end gap-3 border-b border-line px-5 py-4"
          onSubmit={(event) => {
            event.preventDefault();
            saveType();
          }}
        >
          <label className="flex min-w-60 flex-1 flex-col gap-1.5 text-body font-medium text-fg">
            ชื่อประเภทลานจอด
            <Input
              value={name}
              maxLength={60}
              onChange={(event) => {
                setName(event.target.value);
                setError("");
              }}
              placeholder="ระบุชื่อประเภทลานจอด"
            />
          </label>
          <Button type="submit" size="sm" icon={editingId ? Pencil : Plus}>
            {editingId ? "บันทึก" : "เพิ่มประเภท"}
          </Button>
          {editingId && (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => {
                setEditingId(null);
                setName("");
                setError("");
              }}
            >
              ยกเลิก
            </Button>
          )}
          {error && <p role="alert" className="w-full text-label text-danger">{error}</p>}
        </form>

        <div className="overflow-x-auto">
          <table className="w-full min-w-100 border-collapse text-left">
            <thead>
              <tr className="bg-subtle text-label font-medium text-fg-3">
                <th scope="col" className="px-5 py-3">ชื่อประเภทลานจอด</th>
                <th scope="col" className="px-5 py-3 text-right">จัดการ</th>
              </tr>
            </thead>
            <tbody>
              {types.map((type) => (
                <tr key={type.id} className="border-t border-line text-body text-fg">
                  <td className="px-5 py-3 font-medium">{type.name}</td>
                  <td className="px-5 py-3">
                    <div className="flex justify-end gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        icon={Pencil}
                        aria-label={`แก้ไข ${type.name}`}
                        onClick={() => editType(type.id)}
                        className="size-8 p-0"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        icon={Trash2}
                        aria-label={`ลบ ${type.name}`}
                        onClick={() => setDeleteId(type.id)}
                        className="size-8 p-0"
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <ConfirmDialog
        isOpen={deleteId !== null}
        onOpenChange={(open) => !open && setDeleteId(null)}
        icon={Trash2}
        iconTone="danger"
        title={`ลบประเภท ${types.find((type) => type.id === deleteId)?.name ?? ""}?`}
        description="ประเภทลานจอดนี้จะถูกลบถาวร"
        confirmLabel="ลบประเภท"
        confirmVariant="danger-solid"
        onConfirm={removeType}
        showCloseButton
      />
    </>
  );
}
