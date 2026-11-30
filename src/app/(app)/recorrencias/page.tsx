import type { Metadata } from "next";
import { getFinancialSnapshot } from "@/lib/data";
import { RecurringView } from "@/components/finance/recurring-view";

export const metadata: Metadata = {
  title: "Recorrências",
};

export default async function RecurringPage() {
  const snapshot = await getFinancialSnapshot();
  return (
    <RecurringView
      recurring={snapshot.recurring}
      accounts={snapshot.accounts}
      categories={snapshot.categories}
    />
  );
}
