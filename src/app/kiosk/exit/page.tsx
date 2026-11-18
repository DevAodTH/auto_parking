import { Suspense } from "react";
import { io } from "next/cache";

import { KioskGateView } from "../_components/kiosk-gate-view";
import { ExitPreviewView } from "../_components/exit/exit-preview-view";

export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ step?: string | string[]; mode?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-full flex-1 bg-page" />}>
      <KioskPageContent searchParams={searchParams} />
    </Suspense>
  );
}

async function KioskPageContent({
  searchParams,
}: {
  searchParams: Promise<{ step?: string | string[]; mode?: string | string[] }>;
}) {
  await io();
  const { step, mode } = await searchParams;
  const selectedMode = Array.isArray(mode) ? mode[0] : mode;

  if (selectedMode !== "operate") {
    return <ExitPreviewView initialTime={new Date().toISOString()} />;
  }

  return (
    <KioskGateView
      initialTime={new Date().toISOString()}
      initialStep={Array.isArray(step) ? step[0] ?? "" : step ?? ""}
    />
  );
}
