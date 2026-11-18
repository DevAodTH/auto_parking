"use client";

/**
 * ตัวควบคุม preview ทางเข้า (Figma 18, 18.1–18.4); pagination สลับภาพ mock เท่านั้น
 * page เลือก child state, clock ป้อน timestamp ให้กล้อง/header; ไม่มีการอ่านหรือเขียน DB
 */
import { useEffect, useState } from "react";

import { Pagination } from "@/components/tailgrids/core/pagination";

import { EntryDetectedView } from "./entry-detected-view";
import { EntryFailedView } from "./entry-failed-view";
import { EntryFullView, EntryReadingView } from "./entry-preview-states";
import { EntryWaitingView } from "./entry-waiting-view";

const PAGE_COUNT = 5;

export function EntryPreviewView({ initialTime }: { initialTime: string }) {
  // page เริ่มที่หน้า "รอรถ"; เปลี่ยนด้วย Pagination ของ TailGrids ด้านล่าง
  const [page, setPage] = useState(1);
  // clock เริ่มจากเวลาที่ server ส่งมา แล้ว effect อัปเดตเพื่อให้เวลาบน mock เดินต่อ
  const [clock, setClock] = useState(() => new Date(initialTime));

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 1_000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="grid h-dvh min-h-0 w-full grid-rows-[minmax(0,1fr)_auto] overflow-hidden bg-page">
      <div className="h-full min-h-0 overflow-hidden">
        {page === 1 ? (
          <EntryWaitingView now={clock} />
        ) : page === 2 ? (
          <EntryReadingView now={clock} />
        ) : page === 3 ? (
          <EntryDetectedView now={clock} />
        ) : page === 4 ? (
          <EntryFailedView now={clock} />
        ) : (
          <EntryFullView now={clock} />
        )}
      </div>
      <footer className="flex shrink-0 items-center justify-end p-2">
        <Pagination
          page={page}
          pageCount={PAGE_COUNT}
          onPageChange={setPage}
          label="ขั้นตอนทางเข้า"
          previousLabel="ขั้นตอนก่อนหน้า"
          nextLabel="ขั้นตอนถัดไป"
          className="shrink-0"
        />
      </footer>
    </div>
  );
}
