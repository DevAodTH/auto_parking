"use client";

/**
 * ข้อมูลสาขาตาม System Settings เฟรม 10 และ flow อัปโหลดโลโก้ 10.4–10.6
 * ค่าเดิมมาจาก settings/settings.json หรือ Settings store ผ่าน useSettings()
 * ฟอร์มเก็บ draft ใน component ก่อน; save() จึงเขียน setSettings() และลง Audit
 * SettingsView เป็นผู้เรียก component นี้และแสดง toast ผ่าน onSaved หลังบันทึก
 */
import Image from "next/image";
import { useRef, useState, type ChangeEvent } from "react";

import { Button } from "@/components/tailgrids/core/button";
import { Input } from "@/components/tailgrids/core/input";
import { siteConfig } from "@/config/site";
import { setSettings, useSettings } from "@/db/settings/settings";
import { cn } from "@/utils/cn";
import { logSettingsAction } from "../setting-functions";

// จำกัดไฟล์โลโก้ไว้ที่ 1 MB เพื่อไม่ให้ data URL ที่เก็บใน Settings มีขนาดใหญ่เกินจำเป็น
const MAX_FILE_SIZE = 1024 * 1024;

// อ่านไฟล์รูปภาพแล้วแปลงเป็น data URL เพื่อบันทึกใน Settings ได้โดยไม่ต้องใช้ไฟล์บน server
function readAsDataUrl(file: Blob): Promise<string> {
  // คืน Promise เพื่อให้ผู้เรียก await ผลการอ่าน หรือรับ error ผ่าน catch ได้
  return new Promise((resolve, reject) => {
    // FileReader เป็น API ของ browser สำหรับอ่านข้อมูลจากไฟล์ที่ผู้ใช้เลือก
    const reader = new FileReader();
    // เมื่ออ่านเสร็จ ให้นำผลลัพธ์ไปใช้ต่อเฉพาะกรณีที่ได้เป็นข้อความ data URL
    reader.onload = () =>
      typeof reader.result === "string"
        ? resolve(reader.result)
        : reject(new Error("อ่านไฟล์รูปภาพไม่สำเร็จ"));
    // แจ้ง error กลับไปยังผู้เรียก หาก browser อ่านไฟล์ไม่สำเร็จ
    reader.onerror = () => reject(new Error("อ่านไฟล์รูปภาพไม่สำเร็จ"));
    // เริ่มอ่านไฟล์เป็นข้อความรูปแบบ data:image/...;base64,...
    reader.readAsDataURL(file);
  });
}

// ตรวจชนิด ขนาด และรูปทรงของโลโก้ ก่อนส่งไฟล์ให้หน้าแสดงผล
async function validateLogo(file: File): Promise<string> {
  // ตรวจขนาดก่อนอ่านเนื้อหา เพื่อลดการประมวลผลไฟล์ที่ไม่ผ่านเงื่อนไข
  if (file.size > MAX_FILE_SIZE) throw new Error("ไฟล์ต้องมีขนาดไม่เกิน 1 MB");

  // PNG ตรวจขนาดจริงจาก bitmap ที่ browser ถอดรหัสได้
  if (file.type === "image/png") {
    const bitmap = await createImageBitmap(file);
    try {
      // โลโก้ต้องเป็นสี่เหลี่ยมและแต่ละด้านยาวอย่างน้อย 256 พิกเซล
      if (bitmap.width < 256 || bitmap.height < 256 || bitmap.width !== bitmap.height) {
        throw new Error("รูปโลโก้ต้องเป็นสี่เหลี่ยมจัตุรัส ขนาดอย่างน้อย 256 × 256 px");
      }
    } finally {
      // คืนหน่วยความจำของ bitmap เสมอ ทั้งกรณีตรวจผ่านและกรณี throw error
      bitmap.close();
    }
    // ส่ง PNG ที่ตรวจแล้วไปแปลงเป็น data URL
    return readAsDataUrl(file);
  }

  // รับเฉพาะ SVG เพิ่มเติมจาก PNG เพื่อจำกัดชนิดไฟล์ที่ระบบต้องจัดการ
  if (file.type !== "image/svg+xml") {
    throw new Error("รองรับเฉพาะไฟล์ PNG หรือ SVG");
  }

  // อ่าน SVG เป็นข้อความเพื่อ parse และตรวจเนื้อหาก่อนอนุญาตให้แสดง
  const source = await file.text();
  // แปลงข้อความ SVG เป็น DOM เพื่ออ่านขนาดและลบ element/attribute ที่ไม่ต้องการ
  const document = new DOMParser().parseFromString(source, "image/svg+xml");
  // element แรกของไฟล์ที่ parse แล้วควรเป็น <svg>
  const root = document.documentElement;
  // parsererror หมายถึงเนื้อหาไม่ใช่ SVG XML ที่ถูกต้อง
  if (root.localName !== "svg" || document.querySelector("parsererror")) {
    throw new Error("ไฟล์ SVG ไม่ถูกต้อง");
  }

  // ถ้ามี viewBox ให้ใช้ค่าความกว้าง/สูง 2 ช่องท้าย มิฉะนั้นอ่านจาก width/height
  const viewBox = root.getAttribute("viewBox")?.trim().split(/[\s,]+/).map(Number);
  const width = viewBox?.length === 4 ? viewBox[2] : Number.parseFloat(root.getAttribute("width") ?? "");
  const height = viewBox?.length === 4 ? viewBox[3] : Number.parseFloat(root.getAttribute("height") ?? "");
  // ปฏิเสธค่าที่อ่านไม่ได้ รูปที่ไม่ใช่สี่เหลี่ยม หรือขนาดต่ำกว่าเกณฑ์
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 256 || height < 256 || width !== height) {
    throw new Error("รูปโลโก้ต้องเป็นสี่เหลี่ยมจัตุรัส ขนาดอย่างน้อย 256 × 256 px");
  }

  // ลบ element ที่ไม่จำเป็นต่อโลโก้และอาจมีเนื้อหาที่ทำงานหรือฝังเนื้อหาอื่นได้
  document.querySelectorAll("script,foreignObject,iframe,object,embed,style").forEach((node) => node.remove());
  // ตรวจทุก element เพื่อเอา attribute ที่อาจผูก event หรือโหลดเนื้อหาภายนอกออก
  document.querySelectorAll("*").forEach((element) => {
    // สร้าง snapshot ของ attribute เพื่อให้ลบ attribute ระหว่างวนตรวจได้ปลอดภัย
    [...element.attributes].forEach((attribute) => {
      // แปลงชื่อและค่าเป็นตัวพิมพ์เล็กเพื่อให้ตรวจเงื่อนไขได้ไม่ขึ้นกับตัวพิมพ์
      const name = attribute.name.toLowerCase();
      const value = attribute.value.trim().toLowerCase();
      // ลบ event handler, ลิงก์ที่ไม่ใช่ fragment ภายในไฟล์, CSS url() และ @import
      if (
        name.startsWith("on") ||
        (name.endsWith("href") && value && !value.startsWith("#")) ||
        value.includes("url(") ||
        value.includes("@import")
      ) {
        element.removeAttribute(attribute.name);
      }
    });
  });

  // สร้าง SVG ใหม่จาก DOM ที่ตรวจและทำความสะอาดแล้ว ก่อนแปลงเป็น data URL
  return readAsDataUrl(new Blob([new XMLSerializer().serializeToString(root)], {
    type: "image/svg+xml",
  }));
}

// แสดงรูปจาก data URL เมื่อมีโลโก้ หรือใช้ไอคอน Building2 แทนเมื่อไม่มีโลโก้
// ขนาดกรอบรับจาก prop เพื่อใช้ทั้งตัวอย่างเล็กและรูปโลโก้ขนาดใหญ่ในฟอร์ม
function BrandMark({
  logo,
  size = "size-9",
}: {
  logo: string | null; // data URL ของโลโก้ หรือ null เมื่อยังไม่ได้ตั้งค่า
  size?: string; // class สำหรับกำหนดขนาดกรอบให้เหมาะกับตำแหน่งที่นำไปแสดง
}) {
  return (
    <span className={cn("relative grid shrink-0 place-items-center overflow-hidden rounded-lg bg-primary text-on-primary", size)}>
      {logo ? (
        <Image src={logo} alt="" fill unoptimized sizes="64px" className="object-contain" />
      ) : (
        <i className="bi bi-building text-h3 leading-none" aria-hidden="true" />
      )}
    </span>
  );
}

function PreviewLabel({
  children,
}: {
  children: React.ReactNode; // ข้อความบอกประเภทของตัวอย่างด้านล่าง
}) {
  // ใช้ข้อความขนาดเล็กสีรองเป็นหัวข้อบอกว่า preview ถัดไปเป็นของส่วนใด
  return <p className="text-label font-medium text-fg-3">{children}</p>;
}

// แสดงชื่อแบรนด์และสาขาในรูปแบบเดียวกับจุดที่ระบบนำข้อมูลนี้ไปใช้
function BrandPreview({
  logo,
  branchName,
  inverted = false,
}: {
  logo: string | null; // โลโก้ที่จะแสดง หรือ null เพื่อใช้ไอคอนสำรอง
  branchName: string; // ชื่อสาขาที่แสดงใต้ชื่อแบรนด์
  inverted?: boolean; // true เมื่อ preview อยู่บนพื้นหลังสีหลัก
}) {
  // inverted ใช้พื้นหลังสีหลักสำหรับตัวอย่างที่อยู่บนหน้าล็อกอิน
  return (
    <div className={cn("flex items-center gap-3 rounded-lg border border-line p-3", inverted && "bg-primary text-on-primary")}>
      <BrandMark logo={logo} />
      <span className="flex min-w-0 flex-col">
        {/* ชื่อแบรนด์อ่านจาก config กลาง ไม่กำหนดชื่อซ้ำใน Settings */}
        <span className={cn("truncate text-control font-bold", inverted ? "text-on-primary" : "text-fg")}>
          {siteConfig.brandName}
        </span>
        <span className={cn("truncate text-label", inverted ? "text-on-primary/80" : "text-fg-2")}>
          {branchName}
        </span>
      </span>
    </div>
  );
}

export function BranchSettingsTab({
  actor,
  role,
  onSaved,
}: {
  actor: string; // ชื่อผู้ใช้ที่นำไปบันทึกใน Audit Log
  role: "Superadmin" | "Admin"; // Role ของผู้ใช้ที่แก้ข้อมูล
  onSaved: () => void; // callback ให้ parent แสดงข้อความยืนยันหลังบันทึก
}) {
  // โหลดค่าที่บันทึกไว้จาก Settings store; การแก้ไขในฟอร์มจะยังไม่เขียนทับค่านี้ทันที
  const settings = useSettings();
  // เก็บ input ของไฟล์ที่ซ่อนไว้ เพื่อเปิด file picker เมื่อกดปุ่มอัปโหลด
  const fileInput = useRef<HTMLInputElement>(null);
  // draft เป็น null หมายถึงยังไม่มีการแก้ไข; เมื่อเริ่มแก้จะเก็บชื่อและโลโก้คู่กัน
  const [draft, setDraft] = useState<{ branchName: string; branchLogo: string | null } | null>(null);
  // error ใช้แสดงเหตุผลเมื่อชื่อว่างหรือไฟล์โลโก้ไม่ผ่านการตรวจ
  const [error, setError] = useState("");

  // ถ้ายังไม่มี draft ให้แสดงชื่อสาขาที่บันทึกอยู่; ถ้ามี draft ให้แสดงค่าที่ผู้ใช้กำลังแก้
  const branchName = draft?.branchName ?? settings.branchName;
  // ต้องเช็ก draft ก่อนเพราะ branchLogo ที่ผู้ใช้ตั้งใจลบมีค่า null ได้
  const branchLogo = draft ? draft.branchLogo : settings.branchLogo;

  // อ่านและตรวจไฟล์ก่อนเก็บไว้ใน draft เท่านั้น จนกว่าผู้ใช้จะกดบันทึก
  async function chooseLogo(file: File | undefined) {
    // หากผู้ใช้ปิด file picker โดยไม่เลือกไฟล์ ก็ไม่ต้องเปลี่ยนค่าใด ๆ
    if (!file) return;
    // เคลียร์ข้อความ error เดิมก่อนเริ่มตรวจไฟล์ใหม่
    setError("");
    try {
      // validateLogo ตรวจชนิด ขนาด รูปทรง และทำความสะอาด SVG ก่อนคืน data URL
      const logo = await validateLogo(file);
      // เก็บโลโก้ใหม่ลง draft และรักษาชื่อที่ผู้ใช้แก้ไว้ก่อนหน้า
      setDraft((current) => ({
        branchName: current?.branchName ?? settings.branchName,
        branchLogo: logo,
      }));
    } catch (reason) {
      // แสดง error ที่อ่านได้ หาก error ไม่ใช่ Error object ใช้ข้อความทั่วไปแทน
      setError(reason instanceof Error ? reason.message : "ไม่สามารถใช้ไฟล์นี้ได้");
    }
  }

  // บันทึกข้อมูลสาขาและลง Audit Log เมื่อข้อมูลผ่านการตรวจแล้ว
  function save() {
    // ตัดช่องว่างหัวท้ายก่อนเก็บชื่อจริง
    const name = branchName.trim();
    // ห้ามบันทึกชื่อว่าง เพื่อให้หน้าระบบยังมีชื่อสาขาสำหรับแสดงผล
    if (!name) {
      setError("กรุณากรอกชื่อสาขา");
      return;
    }

    // คงค่าตั้งค่าอื่นทั้งหมดไว้ แล้วแทนเฉพาะชื่อและโลโก้ของสาขา
    const next = { ...settings, branchName: name, branchLogo };
    // persist ค่าผ่าน Settings store กลาง ไม่เรียก localStorage จาก component
    setSettings(next);
    // บันทึกผู้กระทำและเฉพาะฟิลด์ที่เปลี่ยนลง Audit Logs
    logSettingsAction({
      actor, // ระบุว่าใครเป็นผู้แก้ไข
      role, // ระบุ Role ขณะทำรายการ
      action: "แก้ไข", // ประเภทเหตุการณ์ที่ Audit Logs ใช้จัดกลุ่ม
      detail: "แก้ไขข้อมูลสาขา", // คำอธิบายสั้นของการกระทำ
      target: "System Settings · ข้อมูลสาขา", // ตำแหน่งในระบบที่ถูกแก้ไข
      title: "แก้ไขข้อมูลสาขา", // หัวข้อที่แสดงในรายละเอียด Audit
      changes: [
        // เพิ่มรายการชื่อสาขาเฉพาะเมื่อค่าใหม่ไม่เหมือนค่าเดิม
        ...(settings.branchName !== name
          ? [{ field: "ชื่อสาขา", before: settings.branchName, after: name }]
          : []),
        // Audit เก็บเพียงว่ามี/ไม่มีโลโก้ ไม่บันทึกเนื้อหา data URL ลง log
        ...(settings.branchLogo !== branchLogo
          ? [{ field: "โลโก้", before: settings.branchLogo ? "ตั้งค่าแล้ว" : "ยังไม่ได้ตั้งค่า", after: branchLogo ? "ตั้งค่าแล้ว" : "ยังไม่ได้ตั้งค่า" }]
          : []),
      ],
    });
    // ล้าง draft หลังบันทึก เพื่อกลับไปแสดงค่าจาก store รอบถัดไป
    setDraft(null);
    // ล้าง error ที่อาจค้างจากการแก้ไขก่อนหน้า
    setError("");
    // แจ้ง SettingsView ให้แสดง toast ยืนยันการบันทึก
    onSaved();
  }

  // ยกเลิกการแก้ไขโดยทิ้ง draft; ข้อมูลใน store จึงไม่เปลี่ยน
  function cancel() {
    setDraft(null);
    setError("");
  }

  // เปลี่ยนชื่อใน draft และเก็บโลโก้ปัจจุบันไว้ หากยังไม่ได้เริ่มแก้ draft
  function updateBranchName(name: string) {
    setDraft((current) => ({
      branchName: name,
      branchLogo: current?.branchLogo ?? settings.branchLogo,
    }));
  }

  // เปลี่ยนโลโก้ใน draft และเก็บชื่อปัจจุบันไว้ เพื่อแก้ชื่อกับโลโก้แยกกันได้
  function updateBranchLogo(logo: string | null) {
    setDraft((current) => ({
      branchName: current?.branchName ?? settings.branchName,
      branchLogo: logo,
    }));
  }

  // เปิดหน้าต่างเลือกไฟล์ของ input ที่ซ่อนไว้
  function openLogoPicker() {
    fileInput.current?.click();
  }

  // รับไฟล์แรกที่เลือก แล้วล้าง input เพื่อให้เลือกไฟล์เดิมซ้ำได้
  function handleLogoFileChange(event: ChangeEvent<HTMLInputElement>) {
    void chooseLogo(event.currentTarget.files?.[0]);
    event.currentTarget.value = "";
  }

  // ตั้งโลโก้ใน draft เป็น null เพื่อให้ระบบกลับไปใช้ไอคอนสำรอง
  function removeLogo() {
    updateBranchLogo(null);
  }

  // ใช้ตัดสินว่ามีค่าใดเปลี่ยนจนควรเปิดปุ่มบันทึก/ยกเลิกหรือไม่
  const changed =
    branchName.trim() !== settings.branchName || branchLogo !== settings.branchLogo;

  // แสดงฟอร์มแก้ข้อมูลทางซ้ายและตัวอย่างผลลัพธ์ทางขวา โดยเรียงซ้อนกันบนจอแคบ
  return (
    <div className="flex min-w-0 flex-col items-start gap-4 lg:flex-row">
      {/* การ์ดหลักใช้แก้ชื่อสาขาและโลโก้ */}
      <section className="w-full min-w-0 overflow-hidden rounded-xl border border-line bg-surface lg:flex-1">
        {/* หัวข้อและคำอธิบายของการตั้งค่าข้อมูลสาขา */}
        <header className="border-b border-line px-5 py-4">
          <h2 className="text-h3 font-semibold text-fg">ข้อมูลสาขา</h2>
          <p className="mt-1 text-label text-fg-3">ใช้แสดงในระบบ (ระบบติดต่อแยกแต่ละสาขา)</p>
        </header>
        {/* เนื้อหาฟอร์ม ได้แก่ ชื่อสาขาและโลโก้ */}
        <div className="flex flex-col gap-5 px-5 py-5">
          {/* label ทำให้ข้อความกำกับและ input ชื่อสาขาเป็นกลุ่มเดียวกัน */}
          <label className="flex flex-col gap-2 text-body font-medium text-fg">
            ชื่อสาขา <span className="text-danger">*</span>
            {/* aria-label ช่วยระบุช่องให้ screen reader, value แสดง draft,
                onChange อัปเดต draft, placeholder เป็นข้อความตัวอย่าง
                และ maxLength จำกัดชื่อไว้ไม่เกิน 60 ตัวอักษร */}
            <Input
              aria-label="ชื่อสาขา"
              value={branchName}
              onChange={(event) => updateBranchName(event.target.value)}
              placeholder="ระบุชื่อสาขา"
              maxLength={60}
            />
            {/* อธิบายว่าชื่อสาขาจะถูกนำไปแสดงตรงไหน */}
            <span className="text-label font-normal text-fg-3">แสดงใต้โลโก้ใน sidebar และบนหน้าเข้าสู่ระบบ</span>
          </label>

          {/* กลุ่มควบคุมโลโก้: ตัวอย่างปัจจุบัน, อัปโหลด, ลบ และข้อความตรวจสอบ */}
          <div className="flex flex-col gap-2">
            <span className="text-body font-medium text-fg">โลโก้</span>
            <div className="flex flex-wrap items-center gap-3">
              {/* แสดงภาพที่เลือกไว้ หรือไอคอนสำรองถ้ายังไม่มีโลโก้ */}
              <BrandMark logo={branchLogo} size="size-16 rounded-xl" />
              {/* ref ให้ปุ่มเรียก input นี้, type กำหนดเป็นไฟล์,
                  accept จำกัดตัวเลือกเป็น PNG/SVG, sr-only ซ่อนช่องจริง,
                  aria-label ตั้งชื่อให้ screen reader และ onChange ตรวจไฟล์ที่เลือก */}
              <input
                ref={fileInput}
                type="file"
                accept="image/png,image/svg+xml"
                className="sr-only"
                aria-label="เลือกไฟล์โลโก้"
                onChange={handleLogoFileChange}
              />
              {/* ปุ่มนี้เปิด file picker ของ input ที่ซ่อนไว้ */}
              <Button variant="secondary" size="sm" onClick={openLogoPicker}>
                <i className="bi bi-upload text-control leading-none" aria-hidden="true" />
                อัปโหลดโลโก้
              </Button>
              {/* แสดงปุ่มลบเมื่อมีโลโก้; ถ้าไม่มีให้บอกสถานะปัจจุบัน */}
              {branchLogo ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={removeLogo}
                >
                  <i className="bi bi-x-lg text-control leading-none" aria-hidden="true" />
                  ลบโลโก้
                </Button>
              ) : (
                <span className="text-label text-fg-3">ยังไม่ได้ตั้งค่า</span>
              )}
            </div>
            {/* แจ้งข้อกำหนดของไฟล์ให้ผู้ใช้ก่อนเลือก */}
            <p className="text-label text-fg-3">
              PNG หรือ SVG · สี่เหลี่ยมจัตุรัสอย่างน้อย 256 × 256 px · ไม่เกิน 1 MB
            </p>
            {/* แสดงข้อความผิดพลาดจากการตรวจชื่อหรือไฟล์ */}
            {error && <p role="alert" className="text-label text-danger">{error}</p>}
          </div>
        </div>
        {/* แถบปุ่มด้านล่างแสดงสถานะ Audit และการยืนยัน/ทิ้ง draft */}
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-subtle px-5 py-3.5">
          <p className="text-label text-fg-3">การเปลี่ยนแปลงจะบันทึกลง Audit Logs</p>
          <div className="flex gap-2">
            {/* ยกเลิกได้เมื่อมีข้อมูลที่แก้จากค่าซึ่งบันทึกไว้ */}
            <Button variant="secondary" onClick={cancel} disabled={!changed}>ยกเลิก</Button>
            {/* บันทึกไม่ได้หากไม่มีการเปลี่ยนแปลงหรือชื่อยังว่าง */}
            <Button onClick={save} disabled={!changed || !branchName.trim()}>บันทึก</Button>
          </div>
        </footer>
      </section>

      {/* การ์ดตัวอย่างช่วยให้เห็นชื่อและโลโก้ก่อนบันทึกจริง */}
      <section className="w-full overflow-hidden rounded-xl border border-line bg-surface lg:w-100 lg:shrink-0">
        <header className="border-b border-line px-5 py-4">
          <h2 className="text-h3 font-semibold text-fg">ตัวอย่างการแสดงผล</h2>
        </header>
        <div className="flex flex-col gap-4 p-5">
          {/* ตัวอย่างที่แสดงบน sidebar */}
          <PreviewLabel>Sidebar</PreviewLabel>
          <BrandPreview logo={branchLogo} branchName={branchName || "ชื่อสาขา"} />
          {/* ตัวอย่างบนพื้นหลังสีหลักของหน้าเข้าสู่ระบบ */}
          <PreviewLabel>หน้าเข้าสู่ระบบ</PreviewLabel>
          <BrandPreview logo={branchLogo} branchName={branchName || "ชื่อสาขา"} inverted />
        </div>
      </section>
    </div>
  );
}
