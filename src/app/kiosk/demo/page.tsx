import { Suspense } from "react";

import { KioskDemoView } from "./_components/kiosk-demo-view";

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-full flex-1 bg-page" />}>
      <KioskDemoView />
    </Suspense>
  );
}
