"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Archive,
  ArchiveRestore,
  ArrowLeftRight,
  Landmark,
  Loader2,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import type { Account, Transaction } from "@/types/database";
import { calculateAccountBalance } from "@/lib/finance-engine";
import { formatBRL } from "@/lib/money";
import { todayISO } from "@/lib/dates";
import { accountSchema, transferSchema } from "@/lib/validations";
import { COLOR_SWATCHES, getLucideIcon } from "@/lib/icons";
import {
  createAccountAction,
  createTransferAction,
  deleteAccountAction,
  toggleArchiveAccountAction,
  updateAccountAction,
} from "@/app/actions/finance";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectNative } from "@/components/ui/select-native";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";

const ACCOUNT_TYPE_LABELS: Record<Account["type"], string> = {
  checking: "Conta corrente",
  savings: "Poupança",
  cash: "Carteira / Dinheiro",
  digital: "Conta digital",
  investment: "Investimentos",
};

type AccountFormValues = z.infer<typeof accountSchema>;
type TransferFormValues = z.infer<typeof transferSchema>;

export function AccountsView({
  accounts,
  transactions,
}: {
  accounts: Account[];
  transactions: Transaction[];
}) {
  const router = useRouter();
  const [accountModalOpen, setAccountModalOpen] = React.useState(false);
  const [transferModalOpen, setTransferModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Account | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<Account | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const activeAccounts = accounts.filter((a) => !a.is_archived);
  const archivedAccounts = accounts.filter((a) => a.is_archived);

  const balances = React.useMemo(
    () => new Map(accounts.map((a) => [a.id, calculateAccountBalance(a, transactions)])),
    [accounts, transactions]
  );

  const totalActiveCents = activeAccounts.reduce(
    (sum, a) => sum + (balances.get(a.id) ?? 0),
    0
  );

  const accountForm = useForm<AccountFormValues>({
    resolver: zodResolver(accountSchema),
    defaultValues: {
      name: "",
      institution: "",
      type: "checking",
      initial_balance: "0,00",
      color: "#059669",
      icon: "landmark",
    },
  });

  const transferForm = useForm<TransferFormValues>({
    resolver: zodResolver(transferSchema),
    defaultValues: {
      account_id: activeAccounts[0]?.id ?? "",
      destination_account_id: activeAccounts[1]?.id ?? "",
      amount: "",
      description: "Transferência entre contas",
      competence_date: todayISO(),
      notes: "",
    },
  });

  function openCreateAccount() {
    setEditing(null);
    accountForm.reset({
      name: "",
      institution: "",
      type: "checking",
      initial_balance: "0,00",
      color: "#059669",
      icon: "landmark",
    });
    setAccountModalOpen(true);
  }

  function openEditAccount(acc: Account) {
    setEditing(acc);
    accountForm.reset({
      name: acc.name,
      institution: acc.institution ?? "",
      type: acc.type,
      initial_balance: (acc.initial_balance_cents / 100).toFixed(2).replace(".", ","),
      color: acc.color,
      icon: acc.icon,
    });
    setAccountModalOpen(true);
  }

  async function onSubmitAccount(values: AccountFormValues) {
    setSubmitting(true);
    try {
      const res = editing
        ? await updateAccountAction(editing.id, values)
        : await createAccountAction(values);
      if (!res.ok) {
        toast.error(res.error ?? "Erro ao salvar conta.");
        return;
      }
      toast.success(editing ? "Conta atualizada!" : "Conta cadastrada!");
      setAccountModalOpen(false);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function onSubmitTransfer(values: TransferFormValues) {
    setSubmitting(true);
    try {
      const res = await createTransferAction(values);
      if (!res.ok) {
        toast.error(res.error ?? "Erro na transferência.");
        return;
      }
      toast.success("Transferência realizada!");
      setTransferModalOpen(false);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleArchiveToggle(acc: Account) {
    const res = await toggleArchiveAccountAction(acc.id, !acc.is_archived);
    if (!res.ok) {
      toast.error(res.error ?? "Erro ao alterar conta.");
      return;
    }
    toast.success(acc.is_archived ? "Conta reativada." : "Conta arquivada.");
    router.refresh();
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      const res = await deleteAccountAction(deleteTarget.id);
      if (!res.ok) {
        toast.error(res.error ?? "Erro ao excluir.");
        return;
      }
      toast.success("Conta excluída.");
      setDeleteTarget(null);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Contas financeiras</h1>
          <p className="text-sm text-muted-foreground">
            Saldo consolidado em contas ativas:{" "}
            <strong className="font-mono tabular-nums text-foreground">
              {formatBRL(totalActiveCents)}
            </strong>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            disabled={activeAccounts.length < 2}
            onClick={() => {
              transferForm.reset({
                account_id: activeAccounts[0]?.id ?? "",
                destination_account_id: activeAccounts[1]?.id ?? "",
                amount: "",
                description: "Transferência entre contas",
                competence_date: todayISO(),
                notes: "",
              });
              setTransferModalOpen(true);
            }}
          >
            <ArrowLeftRight className="h-4 w-4" />
            Transferir
          </Button>
          <Button onClick={openCreateAccount}>
            <Plus className="h-4 w-4" />
            Nova conta
          </Button>
        </div>
      </div>

      {accounts.length === 0 ? (
        <EmptyState
          icon={Landmark}
          title="Nenhuma conta cadastrada"
          description="Adicione suas contas correntes, digitais, poupança, carteira ou investimentos para acompanhar seu saldo real."
          action={
            <Button onClick={openCreateAccount}>
              <Plus className="h-4 w-4" />
              Cadastrar primeira conta
            </Button>
          }
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {activeAccounts.map((acc) => {
              const Icon = getLucideIcon(acc.icon);
              const currentBalance = balances.get(acc.id) ?? 0;
              return (
                <Card key={acc.id}>
                  <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-white"
                        style={{ backgroundColor: acc.color }}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <CardTitle className="truncate">{acc.name}</CardTitle>
                        <CardDescription className="truncate">
                          {ACCOUNT_TYPE_LABELS[acc.type]}
                          {acc.institution ? ` · ${acc.institution}` : ""}
                        </CardDescription>
                      </div>
                    </div>
                    <Badge variant="success">Ativa</Badge>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <p className="text-xs text-muted-foreground">Saldo atual</p>
                      <p
                        className={`text-2xl font-mono tabular-nums font-semibold ${
                          currentBalance < 0 ? "text-destructive" : ""
                        }`}
                      >
                        {formatBRL(currentBalance)}
                      </p>
                    </div>
                    <div className="flex items-center justify-end gap-1 pt-2 border-t border-border">
                      <Button variant="ghost" size="sm" onClick={() => openEditAccount(acc)}>
                        <Pencil className="h-3.5 w-3.5" />
                        Editar
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => handleArchiveToggle(acc)}>
                        <Archive className="h-3.5 w-3.5" />
                        Arquivar
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                        aria-label="Excluir conta"
                        onClick={() => setDeleteTarget(acc)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {archivedAccounts.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-muted-foreground">
                Contas arquivadas ({archivedAccounts.length})
              </h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {archivedAccounts.map((acc) => (
                  <Card key={acc.id} className="opacity-75">
                    <CardContent className="p-4 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-medium truncate">{acc.name}</p>
                        <p className="text-xs font-mono tabular-nums text-muted-foreground">
                          {formatBRL(balances.get(acc.id) ?? 0)}
                        </p>
                      </div>
                      <Button variant="outline" size="sm" onClick={() => handleArchiveToggle(acc)}>
                        <ArchiveRestore className="h-3.5 w-3.5" />
                        Reativar
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* Create / Edit Account Dialog */}
      <Dialog open={accountModalOpen} onOpenChange={setAccountModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Editar conta" : "Nova conta financeira"}</DialogTitle>
            <DialogDescription>
              Informe os dados da conta e o saldo inicial para acompanhar o saldo real.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={accountForm.handleSubmit(onSubmitAccount)} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="acc-name">Nome da conta</Label>
                <Input id="acc-name" placeholder="Ex: Nubank Principal" {...accountForm.register("name")} />
                {accountForm.formState.errors.name && (
                  <p className="text-xs text-destructive">{accountForm.formState.errors.name.message}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="acc-type">Tipo</Label>
                <SelectNative id="acc-type" {...accountForm.register("type")}>
                  <option value="checking">Conta corrente</option>
                  <option value="digital">Conta digital</option>
                  <option value="savings">Poupança</option>
                  <option value="cash">Carteira / Dinheiro</option>
                  <option value="investment">Investimentos</option>
                </SelectNative>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="acc-inst">Instituição (opcional)</Label>
                <Input id="acc-inst" placeholder="Ex: Itaú, Inter..." {...accountForm.register("institution")} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="acc-bal">Saldo inicial (R$)</Label>
                <Input id="acc-bal" inputMode="decimal" {...accountForm.register("initial_balance")} />
              </div>
              <div className="space-y-1.5">
                <Label>Cor</Label>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {COLOR_SWATCHES.slice(0, 8).map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => accountForm.setValue("color", hex)}
                      className={`h-6 w-6 rounded-full cursor-pointer transition-transform ${
                        accountForm.watch("color") === hex ? "ring-2 ring-offset-2 ring-foreground scale-110" : ""
                      }`}
                      style={{ backgroundColor: hex }}
                      aria-label={`Selecionar cor ${hex}`}
                    />
                  ))}
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAccountModalOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Salvar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Transfer Dialog */}
      <Dialog open={transferModalOpen} onOpenChange={setTransferModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Transferência entre contas</DialogTitle>
            <DialogDescription>
              Debita a conta de origem e credita a conta de destino sem contabilizar como receita ou despesa.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={transferForm.handleSubmit(onSubmitTransfer)} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="tr-from">Conta de origem</Label>
                <SelectNative id="tr-from" {...transferForm.register("account_id")}>
                  {activeAccounts.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </SelectNative>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tr-to">Conta de destino</Label>
                <SelectNative id="tr-to" {...transferForm.register("destination_account_id")}>
                  {activeAccounts.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </SelectNative>
                {transferForm.formState.errors.destination_account_id && (
                  <p className="text-xs text-destructive">
                    {transferForm.formState.errors.destination_account_id.message}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tr-amount">Valor (R$)</Label>
                <Input id="tr-amount" placeholder="0,00" inputMode="decimal" {...transferForm.register("amount")} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tr-date">Data</Label>
                <Input id="tr-date" type="date" {...transferForm.register("competence_date")} />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="tr-desc">Descrição</Label>
                <Input id="tr-desc" {...transferForm.register("description")} />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setTransferModalOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Confirmar transferência
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Excluir conta"
        description={`Deseja excluir permanentemente a conta "${deleteTarget?.name ?? ""}"? Contas com transações vinculadas devem ser arquivadas.`}
        confirmLabel="Excluir"
        loading={submitting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
