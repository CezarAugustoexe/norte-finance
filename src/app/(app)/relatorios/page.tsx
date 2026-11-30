import type { Metadata } from "next";
import { getFinancialSnapshot } from "@/lib/data";
import { ReportsView } from "@/components/finance/reports-view";

export const metadata: Metadata = {
  title: "Relatórios",
};

export default async function ReportsPage() {
  const snapshot = await getFinancialSnapshot();
  return <ReportsView snapshot={snapshot} />;
}
