import { requirePage } from "@/db/auth/auth";
import { ParkingLayoutView } from "./_components/parking-layout-view";

// The guard reads the session cookie, so the route blocks on that read and renders per request.
// redirect() is delivered inside the stream (a client-side navigation on an HTTP 200);
// an HTTP 307 before any bytes would need a proxy.ts check.
export const instant = false;

export default async function Page({ searchParams }: PageProps<"/parking-layout">) {
  const user = await requirePage("parking-layout");
  const params = await searchParams;
  return <ParkingLayoutView initialParams={params} actor={{ username: user.username, role: user.role }} />;
}
