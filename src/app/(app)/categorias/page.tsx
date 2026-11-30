import type { Metadata } from "next";
import { getFinancialSnapshot } from "@/lib/data";
import { CategoriesView } from "@/components/finance/categories-view";

export const metadata: Metadata = {
  title: "Categorias",
};

export default async function CategoriesPage() {
  const snapshot = await getFinancialSnapshot();
  return <CategoriesView categories={snapshot.categories} />;
}
