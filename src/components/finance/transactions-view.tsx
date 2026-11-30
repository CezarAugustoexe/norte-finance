"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeftRight,
  ArrowUpDown,
  CheckCircle2,
  Clock,
  Copy,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type { Account, Category, CreditCard, Transaction } from "@/types/database";
import { formatDateBR } from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import {
  deleteTransactionAction,
  duplicateTransactionAction,
  toggleTransactionStatusAction,
} from "@/app/actions/finance";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectNative } from "@/components/ui/select-native";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { TransactionModal } from "./transaction-modal";

interface TransactionsViewProps {
  transactions: Transaction[];
  accounts: Account[];
  categories: Category[];
  cards: CreditCard[];
}

export function TransactionsView({
  transactions,
  accounts,
  categories,
  cards,
}: TransactionsViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [query, setQuery] = React.useState(searchParams.get("q") ?? "");
  const [typeFilter, setTypeFilter] = React.useState("all");
  const [categoryFilter, setCategoryFilter] = React.useState("all");
  const [accountFilter, setAccountFilter] = React.useState("all");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [startDate, setStartDate] = React.useState("");
  const [endDate, setEndDate] = React.useState("");
  const [sortBy, setSortBy] = React.useState<"date_desc" | "date_asc" | "amount_desc" | "amount_asc">("date_desc");

  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Transaction | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<Transaction | null>(null);
  const [busy, setBusy] = React.useState(false);

  const catMap = React.useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const accMap = React.useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);
  const cardMap = React.useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = transactions.filter((tx) => {
      if (q && !tx.description.toLowerCase().includes(q) && !(tx.notes ?? "").toLowerCase().includes(q)) {
        return false;
      }
      if (typeFilter !== "all" && tx.type !== typeFilter) return false;
      if (categoryFilter !== "all" && tx.category_id !== categoryFilter) return false;
      if (
        accountFilter !== "all" &&
        tx.account_id !== accountFilter &&
        tx.destination_account_id !== accountFilter
      ) {
        return false;
      }
      if (statusFilter !== "all" && tx.status !== statusFilter) return false;
      if (startDate && tx.competence_date < startDate) return false;
      if (endDate && tx.competence_date > endDate) return false;
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === "date_desc") return b.competence_date.localeCompare(a.competence_date);
      if (sortBy === "date_asc") return a.competence_date.localeCompare(b.competence_date);
      if (sortBy === "amount_desc") return b.amount_cents - a.amount_cents;
      return a.amount_cents - b.amount_cents;
    });

    return list;
  }, [
    transactions,
    query,
    typeFilter,
    categoryFilter,
    accountFilter,
    statusFilter,
    startDate,
    endDate,
    sortBy,
  ]);

  const totals = React.useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of filtered) {
      if (tx.type === "income") income += tx.amount_cents;
      if (tx.type === "expense") expense += tx.amount_cents;
    }
    return { income, expense, net: income - expense };
  }, [filtered]);

  async function handleDuplicate(tx: Transaction) {
    const res = await duplicateTransactionAction(tx.id);
    if (!res.ok) {
      toast.error(res.error ?? "Erro ao duplicar.");
      return;
    }
    toast.success("Movimentação duplicada!");
    router.refresh();
  }

  async function handleToggleStatus(tx: Transaction) {
    const nextStatus =
      tx.status === "pending" ? (tx.type === "income" ? "received" : "paid") : "pending";
    const res = await toggleTransactionStatusAction(tx.id, nextStatus);
    if (!res.ok) {
      toast.error(res.error ?? "Erro ao alterar status.");
      return;
    }
    toast.success("Status atualizado.");
    router.refresh();
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      const res = await deleteTransactionAction(deleteTarget.id);
      if (!res.ok) {
        toast.error(res.error ?? "Erro ao excluir.");
        return;
      }
      toast.success("Movimentação excluída.");
      setDeleteTarget(null);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Transações</h1>
          <p className="text-sm text-muted-foreground">
            Histórico completo de receitas, despesas, transferências e faturas.
          </p>
        </div>
        <Button
          onClick={() => {
            setEditing(null);
            setModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Nova movimentação
        </Button>
      </div>

      {/* Summary strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <span className="text-xs text-muted-foreground">Receitas filtradas</span>
            <span className="font-mono tabular-nums text-sm font-semibold text-emerald-600 dark:text-emerald-400">
              {formatBRL(totals.income)}
            </span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <span className="text-xs text-muted-foreground">Despesas filtradas</span>
            <span className="font-mono tabular-nums text-sm font-semibold text-destructive">
              {formatBRL(totals.expense)}
            </span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <span className="text-xs text-muted-foreground">Saldo do recorte</span>
            <span className="font-mono tabular-nums text-sm font-semibold">
              {formatBRL(totals.net)}
            </span>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Pesquisar por descrição ou observação..."
              className="pl-9"
            />
          </div>

          <SelectNative value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} aria-label="Filtrar por tipo">
            <option value="all">Todos os tipos</option>
            <option value="income">Receitas</option>
            <option value="expense">Despesas</option>
            <option value="transfer">Transferências</option>
            <option value="invoice_payment">Pagamentos de fatura</option>
          </SelectNative>

          <SelectNative value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filtrar por status">
            <option value="all">Todos os status</option>
            <option value="paid">Pago</option>
            <option value="received">Recebido</option>
            <option value="pending">Pendente</option>
          </SelectNative>

          <SelectNative value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} aria-label="Filtrar por categoria">
            <option value="all">Todas as categorias</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </SelectNative>

          <SelectNative value={accountFilter} onChange={(e) => setAccountFilter(e.target.value)} aria-label="Filtrar por conta">
            <option value="all">Todas as contas</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </SelectNative>

          <div className="flex items-center gap-2">
            <Input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              aria-label="Data inicial"
            />
            <Input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              aria-label="Data final"
            />
          </div>

          <div className="flex items-center gap-2">
            <ArrowUpDown className="h-4 w-4 text-muted-foreground shrink-0" />
            <SelectNative
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              aria-label="Ordenar por"
            >
              <option value="date_desc">Mais recentes</option>
              <option value="date_asc">Mais antigas</option>
              <option value="amount_desc">Maior valor</option>
              <option value="amount_asc">Menor valor</option>
            </SelectNative>
          </div>
        </CardContent>
      </Card>

      {/* Results */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={ArrowLeftRight}
          title="Nenhuma movimentação encontrada"
          description="Ajuste os filtros ou registre uma nova receita ou despesa."
          action={
            <Button
              onClick={() => {
                setEditing(null);
                setModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Nova movimentação
            </Button>
          }
        />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Data</th>
                  <th className="px-4 py-3 font-medium">Descrição</th>
                  <th className="px-4 py-3 font-medium hidden md:table-cell">Categoria</th>
                  <th className="px-4 py-3 font-medium hidden lg:table-cell">Conta / Cartão</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium text-right">Valor</th>
                  <th className="px-4 py-3 font-medium text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((tx) => {
                  const cat = tx.category_id ? catMap.get(tx.category_id) : null;
                  const sourceName = tx.card_id
                    ? `Cartão ${cardMap.get(tx.card_id)?.name ?? ""}`
                    : tx.type === "transfer"
                    ? `${accMap.get(tx.account_id ?? "")?.name ?? ""} → ${accMap.get(tx.destination_account_id ?? "")?.name ?? ""}`
                    : accMap.get(tx.account_id ?? "")?.name ?? "—";

                  return (
                    <tr key={tx.id} className="hover:bg-secondary/40 transition-colors">
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-muted-foreground font-mono">
                        {formatDateBR(tx.competence_date)}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium leading-tight">{tx.description}</p>
                        {tx.notes && (
                          <p className="text-xs text-muted-foreground truncate max-w-xs">
                            {tx.notes}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 hidden md:table-cell">
                        {cat ? (
                          <span className="inline-flex items-center gap-1.5 text-xs">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: cat.color }}
                            />
                            {cat.name}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            {tx.type === "transfer"
                              ? "Transferência"
                              : tx.type === "invoice_payment"
                              ? "Fatura"
                              : "—"}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 hidden lg:table-cell text-xs text-muted-foreground">
                        {sourceName}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(tx)}
                          className="cursor-pointer"
                          title="Clique para alternar status"
                        >
                          <Badge variant={tx.status === "pending" ? "warning" : "success"}>
                            {tx.status === "pending" ? (
                              <Clock className="mr-1 h-3 w-3" />
                            ) : (
                              <CheckCircle2 className="mr-1 h-3 w-3" />
                            )}
                            {tx.status === "paid"
                              ? "Pago"
                              : tx.status === "received"
                              ? "Recebido"
                              : "Pendente"}
                          </Badge>
                        </button>
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                          tx.type === "income"
                            ? "text-emerald-600 dark:text-emerald-400"
                            : tx.type === "transfer"
                            ? "text-blue-600 dark:text-blue-400"
                            : ""
                        }`}
                      >
                        {tx.type === "income" ? "+" : tx.type === "expense" ? "-" : ""}
                        {formatBRL(tx.amount_cents)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {(tx.type === "income" || tx.type === "expense") && !tx.card_id && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              aria-label="Editar"
                              onClick={() => {
                                setEditing(tx);
                                setModalOpen(true);
                              }}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            aria-label="Duplicar"
                            onClick={() => handleDuplicate(tx)}
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            aria-label="Excluir"
                            onClick={() => setDeleteTarget(tx)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <TransactionModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        accounts={accounts.filter((a) => !a.is_archived)}
        categories={categories}
        editing={editing}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Excluir movimentação"
        description={`Tem certeza que deseja excluir "${deleteTarget?.description ?? ""}"? Essa ação recalculará os saldos imediatamente.`}
        confirmLabel="Excluir"
        loading={busy}
        onConfirm={handleDelete}
      />
    </div>
  );
}
