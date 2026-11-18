"use client";

import { useEffect, useState } from "react";

import { Pagination } from "@/components/tailgrids/core/pagination";

import { EntryDetectedView } from "./entry-detected-view";
import { EntryFailedView } from "./entry-failed-view";
import { EntryWaitingView } from "./entry-waiting-view";

const PAGE_COUNT = 3;

export function EntryPreviewView({ initialTime }: { initialTime: string }) {
  const [page, setPage] = useState(1);
  const [clock, setClock] = useState(() => new Date(initialTime));

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 1_000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="flex min-h-full flex-1 flex-col bg-page">
      <div className="min-h-0 flex-1">
        {page === 1 ? (
          <EntryWaitingView now={clock} />
        ) : page === 2 ? (
          <EntryDetectedView now={clock} />
        ) : (
          <EntryFailedView now={clock} />
        )}
      </div>
      <footer className="flex items-center justify-center gap-6 border-t border-line bg-surface px-6 py-3">
        <p className="text-control tabular-nums text-fg-2">
          ขั้นตอน {page} จาก {PAGE_COUNT}
        </p>
        <Pagination
          page={page}
          pageCount={PAGE_COUNT}
          onPageChange={setPage}
          label="ขั้นตอนทางเข้า"
          previousLabel="ขั้นตอนก่อนหน้า"
          nextLabel="ขั้นตอนถัดไป"
        />
      </footer>
    </div>
  );
}
