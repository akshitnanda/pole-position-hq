import { Suspense } from "react";
import { DashboardClient } from "@/components/dashboard-client";
import { DashboardLoading } from "@/components/dashboard-loading";
import { getResilientDashboardData } from "@/lib/resilient-dashboard";

async function DashboardPage() {
  const dashboard = await getResilientDashboardData();

  return <DashboardClient initialData={dashboard} />;
}

export default function Home() {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <DashboardPage />
    </Suspense>
  );
}
