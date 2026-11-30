"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Search,
  Shield,
  ShieldAlert,
  Trash2,
  UserCheck,
  UserX,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import type { AuditLog } from "@/types/database";
import type { AdminUserSummary } from "@/app/actions/admin";
import {
  deleteUserAdminAction,
  toggleUserStatusAdminAction,
} from "@/app/actions/admin";
import { formatDateBR } from "@/lib/dates";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectNative } from "@/components/ui/select-native";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export function AdminView({
  currentAdminId,
  users,
  auditLogs,
}: {
  currentAdminId: string;
  users: AdminUserSummary[];
  auditLogs: AuditLog[];
}) {
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<"all" | "active" | "inactive">("all");
  const [deleteTarget, setDeleteTarget] = React.useState<AdminUserSummary | null>(null);
  const [busy, setBusy] = React.useState(false);

  const activeCount = users.filter((u) => u.is_active).length;

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (
        q &&
        !u.full_name.toLowerCase().includes(q) &&
        !u.email.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (statusFilter === "active" && !u.is_active) return false;
      if (statusFilter === "inactive" && u.is_active) return false;
      return true;
    });
  }, [users, query, statusFilter]);

  async function handleToggle(u: AdminUserSummary) {
    const res = await toggleUserStatusAdminAction(u.id, !u.is_active);
    if (!res.ok) {
      toast.error(res.error ?? "Erro ao atualizar usuário.");
      return;
    }
    toast.success(u.is_active ? "Conta desativada." : "Conta reativada.");
    router.refresh();
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      const res = await deleteUserAdminAction(deleteTarget.id);
      if (!res.ok) {
        toast.error(res.error ?? "Erro ao excluir usuário.");
        return;
      }
      toast.success("Usuário excluído e registrado na auditoria.");
      setDeleteTarget(null);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <Shield className="h-5 w-5 text-primary" />
          <h1 className="text-2xl font-semibold tracking-tight">Painel Administrativo</h1>
        </div>
        <p className="text-sm text-muted-foreground mt-0.5">
          Gestão de contas cadastradas e trilha de auditoria. O painel não exibe transações
          financeiras particulares dos usuários.
        </p>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between">
              <span>Total de usuários</span>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardDescription>
            <CardTitle className="text-2xl font-mono tabular-nums">{users.length}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between">
              <span>Contas ativas</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </CardDescription>
            <CardTitle className="text-2xl font-mono tabular-nums text-emerald-600">
              {activeCount}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between">
              <span>Contas inativas</span>
              <ShieldAlert className="h-4 w-4 text-amber-500" />
            </CardDescription>
            <CardTitle className="text-2xl font-mono tabular-nums">
              {users.length - activeCount}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Pesquisar por nome ou e-mail..."
              className="pl-9"
            />
          </div>
          <SelectNative
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="sm:w-48"
          >
            <option value="all">Todos os status</option>
            <option value="active">Somente ativos</option>
            <option value="inactive">Somente inativos</option>
          </SelectNative>
        </CardContent>
      </Card>

      {/* Users Table */}
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="px-4 py-3 font-medium">Usuário</th>
                <th className="px-4 py-3 font-medium">Papel</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Cadastro</th>
                <th className="px-4 py-3 font-medium text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((u) => {
                const isSelf = u.id === currentAdminId;
                return (
                  <tr key={u.id}>
                    <td className="px-4 py-3">
                      <p className="font-medium">{u.full_name || "—"}</p>
                      <p className="text-xs text-muted-foreground">{u.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={u.role === "ADMIN" ? "default" : "secondary"}>
                        {u.role}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={u.is_active ? "success" : "destructive"}>
                        {u.is_active ? "Ativa" : "Desativada"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground font-mono">
                      {formatDateBR(u.created_at.slice(0, 10))}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {!isSelf && u.role !== "ADMIN" ? (
                        <div className="inline-flex items-center gap-1">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleToggle(u)}
                          >
                            {u.is_active ? (
                              <>
                                <UserX className="h-3.5 w-3.5" />
                                Desativar
                              </>
                            ) : (
                              <>
                                <UserCheck className="h-3.5 w-3.5" />
                                Ativar
                              </>
                            )}
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            aria-label="Excluir usuário"
                            onClick={() => setDeleteTarget(u)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">Protegido</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Audit Logs */}
      <Card>
        <CardHeader>
          <CardTitle>Logs de auditoria administrativa</CardTitle>
          <CardDescription>Últimas 50 operações administrativas registradas</CardDescription>
        </CardHeader>
        <CardContent>
          {auditLogs.length === 0 ? (
            <p className="text-xs text-muted-foreground">Nenhum evento registrado ainda.</p>
          ) : (
            <div className="divide-y divide-border text-xs">
              {auditLogs.map((log) => (
                <div key={log.id} className="flex items-center justify-between py-2.5 gap-3">
                  <div>
                    <Badge variant="outline" className="mr-2 font-mono text-[10px]">
                      {log.action}
                    </Badge>
                    <span className="text-muted-foreground">
                      Alvo: {log.target_user_id ?? "—"}
                    </span>
                  </div>
                  <span className="font-mono text-muted-foreground shrink-0">
                    {formatDateBR(log.created_at.slice(0, 10))}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Excluir usuário permanentemente"
        description={`Tem certeza que deseja excluir a conta de ${deleteTarget?.email ?? ""}? Todos os dados vinculados serão removidos e a ação será registrada na auditoria.`}
        confirmLabel="Excluir usuário"
        loading={busy}
        onConfirm={handleDelete}
      />
    </div>
  );
}
