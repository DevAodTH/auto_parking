import { Suspense } from "react";
import { io } from "next/cache";

import { EntryPreviewView } from "../_components/entry/entry-preview-view";

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-full flex-1 bg-page" />}>
      <KioskPageContent />
    </Suspense>
  );
}

async function KioskPageContent() {
  await io();

  return <EntryPreviewView initialTime={new Date().toISOString()} />;
}
