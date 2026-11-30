import type { Metadata } from "next";
import { getFinancialSnapshot } from "@/lib/data";
import { GoalsView } from "@/components/finance/goals-view";

export const metadata: Metadata = {
  title: "Metas Financeiras",
};

export default async function GoalsPage() {
  const snapshot = await getFinancialSnapshot();
  return (
    <GoalsView
      goals={snapshot.goals}
      contributions={snapshot.goalContributions}
    />
  );
}
