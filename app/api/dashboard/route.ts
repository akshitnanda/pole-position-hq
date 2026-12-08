import { getResilientDashboardData } from "@/lib/resilient-dashboard";

export const revalidate = 0;
export const runtime = "nodejs";

export async function GET() {
  const dashboard = await getResilientDashboardData();

  return Response.json(dashboard, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
