import type { Metadata } from "next";
import { getAuthenticatedContext } from "@/lib/data";
import { SettingsView } from "@/components/finance/settings-view";

export const metadata: Metadata = {
  title: "Configurações",
};

export default async function SettingsPage() {
  const { profile } = await getAuthenticatedContext();
  return <SettingsView profile={profile} />;
}
