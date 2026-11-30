"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Loader2,
  PiggyBank,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import type { Budget, Category, Transaction } from "@/types/database";
import { calculateBudgetSummaries } from "@/lib/finance-engine";
import { formatMonthYearBR, todayISO } from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import { budgetSchema } from "@/lib/validations";
import {
  copyPreviousMonthBudgetsAction,
  deleteBudgetAction,
  upsertBudgetAction,
} from "@/app/actions/finance";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectNative } from "@/components/ui/select-native";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";

type BudgetFormValues = z.infer<typeof budgetSchema>;

export function BudgetsView({
  budgets,
  categories,
  transactions,
}: {
  budgets: Budget[];
  categories: Category[];
  transactions: Transaction[];
}) {
  const router = useRouter();
  const today = todayISO();
  const [ty, tm] = today.split("-").map(Number);
  const [year, setYear] = React.useState(ty ?? 2026);
  const [month, setMonth] = React.useState(tm ?? 1);
  const [modalOpen, setModalOpen] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);

  const expenseCategories = categories.filter((c) => c.type === "expense");
  const summaries = React.useMemo(
    () => calculateBudgetSummaries(budgets, categories, transactions, year, month),
    [budgets, categories, transactions, year, month]
  );

  const totalPlanned = summaries.reduce((s, b) => s + b.plannedCents, 0);
  const totalSpent = summaries.reduce((s, b) => s + b.spentCents, 0);

  const form = useForm<BudgetFormValues>({
    resolver: zodResolver(budgetSchema),
    defaultValues: {
      category_id: expenseCategories[0]?.id ?? "",
      month,
      year,
      planned_amount: "",
    },
  });

  function shiftMonth(delta: number) {
    const total = year * 12 + (month - 1) + delta;
    setYear(Math.floor(total / 12));
    setMonth((total % 12) + 1);
  }

  async function onSubmit(values: BudgetFormValues) {
    setSubmitting(true);
    try {
      const res = await upsertBudgetAction({ ...values, year, month });
      if (!res.ok) {
        toast.error(res.error ?? "Erro ao salvar orçamento.");
        return;
      }
      toast.success("Orçamento salvo!");
      setModalOpen(false);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCopyPrevious() {
    setSubmitting(true);
    try {
      const res = await copyPreviousMonthBudgetsAction(year, month);
      if (!res.ok) {
        toast.error(res.error ?? "Não foi possível copiar.");
        return;
      }
      toast.success(`${res.data?.copied ?? 0} orçamento(s) copiado(s) do mês anterior!`);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: string) {
    const res = await deleteBudgetAction(id);
    if (!res.ok) {
      toast.error(res.error ?? "Erro ao remover.");
      return;
    }
    toast.success("Orçamento removido.");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Orçamentos mensais</h1>
          <p className="text-sm text-muted-foreground">
            Defina limites por categoria e acompanhe quanto ainda pode gastar no mês.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-border bg-card p-1">
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => shiftMonth(-1)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="px-3 text-xs font-semibold min-w-[130px] text-center">
              {formatMonthYearBR(year, month)}
            </span>
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => shiftMonth(1)}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <Button variant="outline" size="sm" disabled={submitting} onClick={handleCopyPrevious}>
            <Copy className="h-4 w-4" />
            Copiar mês anterior
          </Button>
          <Button
            size="sm"
            onClick={() => {
              form.reset({
                category_id: expenseCategories[0]?.id ?? "",
                month,
                year,
                planned_amount: "",
              });
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Definir limite
          </Button>
        </div>
      </div>

      {/* Totals strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <p className="text-xs text-muted-foreground">Total planejado</p>
            <CardTitle className="text-xl font-mono tabular-nums">
              {formatBRL(totalPlanned)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <p className="text-xs text-muted-foreground">Total realizado</p>
            <CardTitle className="text-xl font-mono tabular-nums">
              {formatBRL(totalSpent)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <p className="text-xs text-muted-foreground">Restante</p>
            <CardTitle
              className={`text-xl font-mono tabular-nums ${
                totalPlanned - totalSpent < 0 ? "text-destructive" : "text-primary"
              }`}
            >
              {formatBRL(totalPlanned - totalSpent)}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {summaries.length === 0 ? (
        <EmptyState
          icon={PiggyBank}
          title="Nenhum orçamento definido para este mês"
          description="Crie limites mensais por categoria ou copie o planejamento do mês anterior."
          action={
            <Button onClick={() => setModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Definir primeiro limite
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {summaries.map((item) => (
            <Card key={item.budget.id}>
              <CardContent className="p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-3 w-3 rounded-full shrink-0"
                      style={{ backgroundColor: item.categoryColor }}
                    />
                    <p className="font-semibold truncate">{item.categoryName}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Badge
                      variant={
                        item.health === "exceeded"
                          ? "destructive"
                          : item.health === "warning"
                          ? "warning"
                          : "success"
                      }
                    >
                      {item.health === "exceeded"
                        ? "Ultrapassado"
                        : item.health === "warning"
                        ? "Próximo do limite"
                        : "Dentro do limite"}
                    </Badge>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-destructive"
                      onClick={() => handleDelete(item.budget.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                <Progress
                  value={item.percentUsed}
                  indicatorClassName={
                    item.health === "exceeded"
                      ? "bg-destructive"
                      : item.health === "warning"
                      ? "bg-amber-500"
                      : "bg-primary"
                  }
                />

                <div className="grid grid-cols-3 gap-2 text-xs pt-1">
                  <div>
                    <p className="text-muted-foreground">Planejado</p>
                    <p className="font-mono tabular-nums font-semibold">
                      {formatBRL(item.plannedCents)}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Gasto</p>
                    <p className="font-mono tabular-nums font-semibold">
                      {formatBRL(item.spentCents)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-muted-foreground">Restante</p>
                    <p
                      className={`font-mono tabular-nums font-semibold ${
                        item.remainingCents < 0 ? "text-destructive" : "text-primary"
                      }`}
                    >
                      {formatBRL(item.remainingCents)}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Definir orçamento — {formatMonthYearBR(year, month)}</DialogTitle>
            <DialogDescription>
              Escolha a categoria e o limite mensal de gastos.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="b-cat">Categoria</Label>
              <SelectNative id="b-cat" {...form.register("category_id")}>
                {expenseCategories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </SelectNative>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="b-val">Limite mensal (R$)</Label>
              <Input id="b-val" placeholder="800,00" inputMode="decimal" {...form.register("planned_amount")} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Salvar orçamento
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
