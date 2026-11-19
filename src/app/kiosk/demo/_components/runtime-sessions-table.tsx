"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { Card, CardBody, CardHeader } from "@/components/tailgrids/core/card";
import { Pagination } from "@/components/tailgrids/core/pagination";
import type { Building } from "@/db/floors/floors";
import type { Session } from "@/db/sessions/session-schema";
import { buildingNameOfSession } from "@/db/settings/session-rate";
import { cn } from "@/utils/cn";
import { formatInt } from "@/utils/format";

const PAGE_SIZE = 10;

export function RuntimeSessionsTable({ sessions, buildings }: { sessions: readonly Session[]; buildings: readonly Building[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const pageCount = Math.max(1, Math.ceil(sessions.length / PAGE_SIZE));
  const requested = Number(searchParams.get("page") ?? 1);
  const page = Number.isSafeInteger(requested) && requested > 0 ? Math.min(requested, pageCount) : 1;
  const start = (page - 1) * PAGE_SIZE;
  const rows = [...sessions].sort((a, b) => b.entryAt.localeCompare(a.entryAt)).slice(start, start + PAGE_SIZE);

  return (
    <Card>
      <CardHeader title="รายการรถ Runtime" description="รวมรถที่เพิ่มระหว่างใช้งานและรถจาก Customer ที่ถูกนำเข้า Store แล้ว" />
      {sessions.length === 0 ? (
        <CardBody><p className="py-6 text-center text-body text-fg-3">ยังไม่มีรายการรถ Runtime ลองเพิ่มรถเข้าจากฟอร์มด้านบน</p></CardBody>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-body text-fg">
              <caption className="sr-only">รายการรถ Runtime และสถานะการจอด</caption>
              <thead className="bg-subtle text-label text-fg-2">
                <tr>{["ทะเบียนรถ", "จังหวัด", "ประเภทรถ", "อาคาร", "ช่องจอด", "เวลาเข้า", "เวลาออก", "สถานะ"].map((label) => <th key={label} scope="col" className="whitespace-nowrap px-5 py-3 font-medium">{label}</th>)}</tr>
              </thead>
              <tbody>
                {rows.map((session) => (
                  <tr key={session.id} className="border-t border-line">
                    <th scope="row" className="whitespace-nowrap px-5 py-4 font-semibold tabular-nums">{session.plate}</th>
                    <td className="whitespace-nowrap px-5 py-4">{session.province}</td>
                    <td className="whitespace-nowrap px-5 py-4">{session.vehicleType ?? "ไม่ระบุ"}</td>
                    <td className="whitespace-nowrap px-5 py-4">{buildingNameOfSession(session, buildings)}</td>
                    <td className="whitespace-nowrap px-5 py-4 tabular-nums">{session.slot ?? "ยังไม่ระบุ"}</td>
                    <td className="whitespace-nowrap px-5 py-4 tabular-nums">{session.entryAt}</td>
                    <td className={cn("whitespace-nowrap px-5 py-4 tabular-nums", session.exitAt === null && "text-fg-3")}>{session.exitAt ?? "ยังไม่ออก"}</td>
                    <td className="px-5 py-4">
                      <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-label font-medium", session.exitAt === null ? "bg-primary-soft text-primary" : "bg-success-soft text-success")}>
                        <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
                        {session.exitAt === null ? "จอดอยู่" : "ออกแล้ว"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-4">
            <p className="text-body text-fg-2 tabular-nums">แสดง {formatInt(start + 1)}–{formatInt(Math.min(start + PAGE_SIZE, sessions.length))} จาก {formatInt(sessions.length)}</p>
            <Pagination page={page} pageCount={pageCount} label="หน้ารายการรถ Runtime" previousLabel="หน้าก่อนหน้า" nextLabel="หน้าถัดไป" onPageChange={(next) => {
              const query = new URLSearchParams(searchParams.toString());
              query.set("page", String(next));
              router.replace(`${pathname}?${query.toString()}`, { scroll: false });
            }} />
          </footer>
        </>
      )}
    </Card>
  );
}
