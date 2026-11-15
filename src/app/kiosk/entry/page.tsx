import { Suspense } from "react";
import { io } from "next/cache";

import { KioskGateView } from "../_components/kiosk-gate-view";

export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ step?: string | string[] }>;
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
  searchParams: Promise<{ step?: string | string[] }>;
}) {
  await io();
  const { step } = await searchParams;

  return (
    <KioskGateView
      mode="entry"
      initialTime={new Date().toISOString()}
      initialStep={Array.isArray(step) ? step[0] ?? "" : step ?? ""}
    />
  );
}
