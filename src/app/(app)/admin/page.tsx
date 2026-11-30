import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthenticatedContext } from "@/lib/data";
import { listAdminUsersAction } from "@/app/actions/admin";
import { AdminView } from "@/components/admin/admin-view";

export const metadata: Metadata = {
  title: "Administração",
};

export default async function AdminPage() {
  const { profile } = await getAuthenticatedContext();

  if (profile.role !== "ADMIN") {
    redirect("/dashboard?error=forbidden");
  }

  const res = await listAdminUsersAction();

  return (
    <AdminView
      currentAdminId={profile.id}
      users={res.data?.users ?? []}
      auditLogs={res.data?.auditLogs ?? []}
    />
  );
}
