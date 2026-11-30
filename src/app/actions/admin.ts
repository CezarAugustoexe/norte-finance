"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { AuditLog, Profile } from "@/types/database";
import type { ActionResult } from "./finance";

/**
 * Validação obrigatória de permissão ADMIN exclusivamente no servidor e banco.
 * Nunca confia em papel enviado pelo cliente.
 */
async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Não autenticado.");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, role, is_active, email")
    .eq("id", user.id)
    .single();

  if (!profile || profile.role !== "ADMIN" || !profile.is_active) {
    throw new Error("Acesso negado: privilégio administrativo obrigatório.");
  }

  return { adminProfile: profile, adminClient: createAdminClient() };
}

export type AdminUserSummary = Pick<
  Profile,
  "id" | "full_name" | "email" | "role" | "is_active" | "created_at"
>;

export async function listAdminUsersAction(): Promise<
  ActionResult<{ users: AdminUserSummary[]; auditLogs: AuditLog[] }>
> {
  try {
    const { adminClient } = await requireAdmin();

    // Consulta APENAS metadados de perfis (nunca acessa dados financeiros privados de usuários)
    const [usersRes, logsRes] = await Promise.all([
      adminClient
        .from("profiles")
        .select("id, full_name, email, role, is_active, created_at")
        .order("created_at", { ascending: false }),
      adminClient
        .from("audit_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50),
    ]);

    if (usersRes.error) return { ok: false, error: usersRes.error.message };
    return {
      ok: true,
      data: {
        users: (usersRes.data ?? []) as AdminUserSummary[],
        auditLogs: (logsRes.data ?? []) as AuditLog[],
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Erro ao carregar usuários.",
    };
  }
}

export async function toggleUserStatusAdminAction(
  targetUserId: string,
  nextActive: boolean
): Promise<ActionResult> {
  try {
    const { adminProfile, adminClient } = await requireAdmin();

    if (targetUserId === adminProfile.id) {
      return { ok: false, error: "Você não pode desativar sua própria conta ADMIN." };
    }

    const { error } = await adminClient
      .from("profiles")
      .update({ is_active: nextActive })
      .eq("id", targetUserId);

    if (error) return { ok: false, error: error.message };

    await adminClient.from("audit_logs").insert({
      actor_id: adminProfile.id,
      action: nextActive ? "USER_ACTIVATED" : "USER_DEACTIVATED",
      target_user_id: targetUserId,
      metadata: { is_active: nextActive },
    });

    revalidatePath("/admin");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Erro ao alterar status da conta.",
    };
  }
}

export async function deleteUserAdminAction(targetUserId: string): Promise<ActionResult> {
  try {
    const { adminProfile, adminClient } = await requireAdmin();

    if (targetUserId === adminProfile.id) {
      return { ok: false, error: "Você não pode excluir sua própria conta ADMIN." };
    }

    const { data: targetProfile } = await adminClient
      .from("profiles")
      .select("email, role")
      .eq("id", targetUserId)
      .single();

    if (targetProfile?.role === "ADMIN") {
      return { ok: false, error: "Não é permitido excluir outra conta ADMIN pela interface." };
    }

    const { error } = await adminClient.auth.admin.deleteUser(targetUserId);
    if (error) return { ok: false, error: error.message };

    await adminClient.from("audit_logs").insert({
      actor_id: adminProfile.id,
      action: "USER_DELETED",
      target_user_id: targetUserId,
      metadata: { email: targetProfile?.email ?? null },
    });

    revalidatePath("/admin");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Erro ao excluir usuário.",
    };
  }
}
