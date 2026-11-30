import type { Metadata } from "next";
import { getAuthenticatedContext, getFinancialSnapshot } from "@/lib/data";
import { DashboardView } from "@/components/finance/dashboard-view";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default async function DashboardPage() {
  const [{ profile }, snapshot] = await Promise.all([
    getAuthenticatedContext(),
    getFinancialSnapshot(),
  ]);

  return <DashboardView profile={profile} snapshot={snapshot} />;
}
