import type { Metadata } from "next";
import { getFinancialSnapshot } from "@/lib/data";
import { CardsView } from "@/components/finance/cards-view";

export const metadata: Metadata = {
  title: "Cartões de Crédito",
};

export default async function CardsPage() {
  const snapshot = await getFinancialSnapshot();
  return (
    <CardsView
      cards={snapshot.cards}
      invoices={snapshot.invoices}
      transactions={snapshot.transactions}
      accounts={snapshot.accounts}
      categories={snapshot.categories}
    />
  );
}
