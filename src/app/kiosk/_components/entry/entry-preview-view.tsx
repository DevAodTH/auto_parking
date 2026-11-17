"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { EntryDetectedView } from "./entry-detected-view";
import { EntryFailedView } from "./entry-failed-view";
import { EntryFullView, EntryReadingView } from "./entry-preview-states";
import { EntryWaitingView } from "./entry-waiting-view";

const PAGE_COUNT = 5;

function EntryStepPagination({
  page,
  onPageChange,
}: {
  page: number;
  onPageChange: (page: number) => void;
}) {
  return (
    <nav aria-label="ขั้นตอนทางเข้า" className="flex items-center gap-2">
      <span className="px-2 text-control tabular-nums text-fg-2">
        ขั้นตอน {page} / {PAGE_COUNT}
      </span>
      <button
        type="button"
        aria-label="ขั้นตอนก่อนหน้า"
        disabled={page === 1}
        onClick={() => onPageChange(page - 1)}
        className="grid size-10 place-items-center rounded-lg border border-line bg-surface text-fg-2 disabled:opacity-50"
      >
        <ChevronLeft size={18} aria-hidden />
      </button>
      {Array.from({ length: PAGE_COUNT }, (_, index) => index + 1).map((step) => (
        <button
          key={step}
          type="button"
          aria-label={`ไปขั้นตอน ${step}`}
          aria-current={page === step ? "step" : undefined}
          onClick={() => onPageChange(step)}
          className={
            page === step
              ? "hidden size-10 place-items-center rounded-lg bg-primary text-on-primary sm:grid"
              : "hidden size-10 place-items-center rounded-lg border border-line bg-surface text-fg-2 sm:grid"
          }
        >
          {step}
        </button>
      ))}
      <button
        type="button"
        aria-label="ขั้นตอนถัดไป"
        disabled={page === PAGE_COUNT}
        onClick={() => onPageChange(page + 1)}
        className="grid size-10 place-items-center rounded-lg border border-line bg-surface text-fg-2 disabled:opacity-50"
      >
        <ChevronRight size={18} aria-hidden />
      </button>
    </nav>
  );
}

export function EntryPreviewView({ initialTime }: { initialTime: string }) {
  const [page, setPage] = useState(1);
  const [clock, setClock] = useState(() => new Date(initialTime));

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 1_000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="grid h-dvh min-h-0 w-full grid-rows-[minmax(0,1fr)_auto] overflow-hidden bg-page">
      <div className="min-h-0 overflow-hidden">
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
      <footer className="flex items-center justify-end border-t border-line bg-surface px-2 py-1.5 sm:px-4 sm:py-2">
        <EntryStepPagination
          page={page}
          onPageChange={setPage}
        />
      </footer>
    </div>
  );
}
