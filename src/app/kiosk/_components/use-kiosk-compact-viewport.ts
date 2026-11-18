"use client";

/**
 * ตรวจว่าความสูง viewport อยู่ในช่วงจอ Kiosk แนวนอนขนาดเตี้ยที่ต้องย่อระยะ
 * คืน boolean ให้ EntryScreenShell และสถานะ preview ทางออกเลือก spacing แบบ compact
 */
import { useEffect, useState } from "react";

export function useKioskCompactViewport() {
  // false เป็นค่าเริ่มต้นที่เหมือนกันระหว่าง SSR และ browser เพื่อป้องกัน hydration mismatch
  const [isCompact, setIsCompact] = useState(false);

  useEffect(() => {
    // ช่วง 40–60rem ตรงกับ kiosk viewport แนวนอนที่ต้องจัดเนื้อหาให้เห็นในจอเดียว
    const mediaQuery = window.matchMedia("(min-height: 40rem) and (max-height: 60rem)");
    // sync ค่าเริ่มต้นและติดตามการ resize/หมุนจอ โดยไม่ใช้ window ระหว่าง render
    const update = () => setIsCompact(mediaQuery.matches);

    update();
    mediaQuery.addEventListener("change", update);
    return () => mediaQuery.removeEventListener("change", update);
  }, []);

  return isCompact;
}
