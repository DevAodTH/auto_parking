"use client";

/**
 * Preview ทางออกสำหรับ state Figma 16.x; pagination เปลี่ยนเฉพาะ mock component
 * page เลือกสถานะ, clock ป้อนเวลาให้ภาพ; ไม่อ่าน/เขียน session, payment หรือ Audit
 */
import { useEffect, useState } from "react";

import { Pagination } from "@/components/tailgrids/core/pagination";

import { ExitPreviewStates } from "./exit-preview-states";

const PAGE_COUNT = 5;

export function ExitPreviewView({ initialTime }: { initialTime: string }) {
  // page เริ่มที่รถยังไม่มาถึง และ Pagination เลือก 1 ใน 5 ภาพตัวอย่าง
  const [page, setPage] = useState(1);
  // นาฬิกาจำลองเริ่มจาก server timestamp แล้วอัปเดตหลัง client mount
  const [clock, setClock] = useState(() => new Date(initialTime));

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 1_000);
    return () => window.clearInterval(timer);
  }, []);

  // เลือก mock state จากหน้า; page 5 แสดงกรณีจ่ายผ่านเว็บมาแล้ว
  const pageContent =
    page === 1 ? (
      <ExitPreviewStates.Waiting now={clock} />
    ) : page === 2 ? (
      <ExitPreviewStates.Reading now={clock} />
    ) : page === 3 ? (
      <ExitPreviewStates.Unpaid now={clock} />
    ) : page === 4 ? (
      <ExitPreviewStates.PaymentSuccess now={clock} />
    ) : (
      <ExitPreviewStates.PaymentSuccess now={clock} alreadyPaid />
    );

  return (
    <div className="grid h-dvh min-h-0 w-full grid-rows-[minmax(0,1fr)_auto] overflow-hidden bg-page">
      <div className="h-full min-h-0 overflow-hidden">{pageContent}</div>
      <footer className="flex shrink-0 items-center justify-end p-2">
        <Pagination
          page={page}
          pageCount={PAGE_COUNT}
          onPageChange={setPage}
          label="ขั้นตอนทางออก"
          previousLabel="ขั้นตอนก่อนหน้า"
          nextLabel="ขั้นตอนถัดไป"
          className="shrink-0"
        />
      </footer>
    </div>
  );
}
