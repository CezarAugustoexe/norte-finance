import type { Metadata } from "next";
import { getFinancialSnapshot } from "@/lib/data";
import { BudgetsView } from "@/components/finance/budgets-view";

export const metadata: Metadata = {
  title: "Orçamentos",
};

export default async function BudgetsPage() {
  const snapshot = await getFinancialSnapshot();
  return (
    <BudgetsView
      budgets={snapshot.budgets}
      categories={snapshot.categories}
      transactions={snapshot.transactions}
    />
  );
}
