import { AppShell } from "@/components/layout/app-shell";
import { getAuthenticatedContext, getFinancialSnapshot } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function ProtectedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [{ profile }, snapshot] = await Promise.all([
    getAuthenticatedContext(),
    getFinancialSnapshot(),
  ]);

  const unreadCount = snapshot.notifications.filter((n) => !n.is_read).length;

  return (
    <AppShell
      profile={profile}
      accounts={snapshot.accounts}
      categories={snapshot.categories}
      unreadCount={unreadCount}
    >
      {children}
    </AppShell>
  );
}
