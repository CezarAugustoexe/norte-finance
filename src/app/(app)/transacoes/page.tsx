import type { Metadata } from "next";
import { Suspense } from "react";
import { getFinancialSnapshot } from "@/lib/data";
import { TransactionsView } from "@/components/finance/transactions-view";

export const metadata: Metadata = {
  title: "Transações",
};

export default async function TransactionsPage() {
  const snapshot = await getFinancialSnapshot();

  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-muted" />}>
      <TransactionsView
        transactions={snapshot.transactions}
        accounts={snapshot.accounts}
        categories={snapshot.categories}
        cards={snapshot.cards}
      />
    </Suspense>
  );
}
