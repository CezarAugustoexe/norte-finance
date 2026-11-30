import type { Metadata } from "next";
import { getFinancialSnapshot } from "@/lib/data";
import { AccountsView } from "@/components/finance/accounts-view";

export const metadata: Metadata = {
  title: "Contas",
};

export default async function AccountsPage() {
  const snapshot = await getFinancialSnapshot();
  return (
    <AccountsView
      accounts={snapshot.accounts}
      transactions={snapshot.transactions}
    />
  );
}
