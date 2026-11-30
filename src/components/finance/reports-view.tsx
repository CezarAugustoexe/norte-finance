"use client";

import * as React from "react";
import { Download, Printer } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { FinancialSnapshot } from "@/lib/data";
import {
  calculateAccountBalance,
  exportTransactionsToCSV,
} from "@/lib/finance-engine";
import { formatDateBR, todayISO } from "@/lib/dates";
import { formatBRL, formatCompactBRL } from "@/lib/money";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ReportsView({ snapshot }: { snapshot: FinancialSnapshot }) {
  const today = todayISO();
  const [y] = today.split("-");
  const [startDate, setStartDate] = React.useState(`${y}-01-01`);
  const [endDate, setEndDate] = React.useState(today);

  const filtered = React.useMemo(
    () =>
      snapshot.transactions.filter(
        (tx) => tx.competence_date >= startDate && tx.competence_date <= endDate
      ),
    [snapshot.transactions, startDate, endDate]
  );

  const summary = React.useMemo(() => {
    let income = 0;
    let expense = 0;
    const byCategory = new Map<string, number>();
    const byAccount = new Map<string, number>();
    const byCard = new Map<string, number>();
    const byMonth = new Map<string, { income: number; expense: number }>();

    for (const tx of filtered) {
      if (tx.type === "transfer" || tx.type === "invoice_payment") continue;
      const monthKey = tx.competence_date.slice(0, 7);
      const bucket = byMonth.get(monthKey) ?? { income: 0, expense: 0 };

      if (tx.type === "income") {
        income += tx.amount_cents;
        bucket.income += tx.amount_cents;
      } else if (tx.type === "expense") {
        expense += tx.amount_cents;
        bucket.expense += tx.amount_cents;
        if (tx.category_id) {
          byCategory.set(
            tx.category_id,
            (byCategory.get(tx.category_id) ?? 0) + tx.amount_cents
          );
        }
        if (tx.card_id) {
          byCard.set(tx.card_id, (byCard.get(tx.card_id) ?? 0) + tx.amount_cents);
        } else if (tx.account_id) {
          byAccount.set(
            tx.account_id,
            (byAccount.get(tx.account_id) ?? 0) + tx.amount_cents
          );
        }
      }
      byMonth.set(monthKey, bucket);
    }

    const catMap = new Map(snapshot.categories.map((c) => [c.id, c]));
    const accMap = new Map(snapshot.accounts.map((a) => [a.id, a]));
    const cardMap = new Map(snapshot.cards.map((c) => [c.id, c]));

    const netWorthCents = snapshot.accounts
      .filter((a) => !a.is_archived)
      .reduce((sum, a) => sum + calculateAccountBalance(a, snapshot.transactions), 0);

    return {
      income,
      expense,
      cashFlow: income - expense,
      netWorthCents,
      categoryRows: Array.from(byCategory.entries())
        .map(([id, amount]) => ({
          id,
          name: catMap.get(id)?.name ?? "Sem categoria",
          color: catMap.get(id)?.color ?? "#64748B",
          amount,
        }))
        .sort((a, b) => b.amount - a.amount),
      accountRows: Array.from(byAccount.entries())
        .map(([id, amount]) => ({
          id,
          name: accMap.get(id)?.name ?? "Conta",
          amount,
        }))
        .sort((a, b) => b.amount - a.amount),
      cardRows: Array.from(byCard.entries())
        .map(([id, amount]) => ({
          id,
          name: cardMap.get(id)?.name ?? "Cartão",
          amount,
        }))
        .sort((a, b) => b.amount - a.amount),
      monthlyRows: Array.from(byMonth.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([month, v]) => ({
          month,
          Receitas: v.income / 100,
          Despesas: v.expense / 100,
          Fluxo: (v.income - v.expense) / 100,
        })),
    };
  }, [filtered, snapshot]);

  function handleExportCSV() {
    const csv = exportTransactionsToCSV(
      filtered,
      snapshot.categories,
      snapshot.accounts,
      snapshot.cards
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `norte-finance-relatorio-${startDate}-a-${endDate}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Relatórios financeiros</h1>
          <p className="text-sm text-muted-foreground">
            Período: {formatDateBR(startDate)} até {formatDateBR(endDate)} ({filtered.length}{" "}
            lançamento(s)).
          </p>
        </div>
        <div className="flex items-center gap-2 no-print">
          <Button variant="outline" size="sm" onClick={handleExportCSV}>
            <Download className="h-4 w-4" />
            Exportar CSV
          </Button>
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Imprimir / PDF
          </Button>
        </div>
      </div>

      {/* Period Filter */}
      <Card className="no-print">
        <CardContent className="p-4 flex flex-wrap items-end gap-4">
          <div className="space-y-1">
            <Label htmlFor="rep-start">Data inicial</Label>
            <Input
              id="rep-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="rep-end">Data final</Label>
            <Input
              id="rep-end"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Receitas no período</CardDescription>
            <CardTitle className="text-xl font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
              {formatBRL(summary.income)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Despesas no período</CardDescription>
            <CardTitle className="text-xl font-mono tabular-nums text-destructive">
              {formatBRL(summary.expense)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Fluxo de caixa</CardDescription>
            <CardTitle className="text-xl font-mono tabular-nums">
              {formatBRL(summary.cashFlow)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Patrimônio líquido atual</CardDescription>
            <CardTitle className="text-xl font-mono tabular-nums text-primary">
              {formatBRL(summary.netWorthCents)}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Evolução mensal (Receitas vs Despesas)</CardTitle>
            <CardDescription>Comparativo mensal no período selecionado</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {summary.monthlyRows.length === 0 ? (
              <p className="flex h-full items-center justify-center text-sm text-muted-foreground">
                Sem dados no período selecionado.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.monthlyRows}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                  <XAxis dataKey="month" fontSize={12} />
                  <YAxis fontSize={12} tickFormatter={(v: number) => formatCompactBRL(v * 100)} />
                  <Tooltip formatter={(v: number) => formatBRL(v * 100)} />
                  <Legend />
                  <Bar dataKey="Receitas" fill="#059669" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Despesas" fill="#EF4444" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Despesas por categoria</CardTitle>
            <CardDescription>Participação de cada categoria</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {summary.categoryRows.length === 0 ? (
              <p className="flex h-full items-center justify-center text-sm text-muted-foreground">
                Sem despesas no período.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={summary.categoryRows}
                    dataKey="amount"
                    nameKey="name"
                    innerRadius={52}
                    outerRadius={88}
                  >
                    {summary.categoryRows.map((row) => (
                      <Cell key={row.id} fill={row.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: number) => formatBRL(v)} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Breakdown tables */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Gastos por conta</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {summary.accountRows.length === 0 ? (
              <p className="text-xs text-muted-foreground">Sem despesas diretas em contas.</p>
            ) : (
              summary.accountRows.map((row) => (
                <div key={row.id} className="flex justify-between text-sm border-b border-border/60 pb-2 last:border-0">
                  <span>{row.name}</span>
                  <span className="font-mono tabular-nums font-medium">{formatBRL(row.amount)}</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Gastos por cartão de crédito</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {summary.cardRows.length === 0 ? (
              <p className="text-xs text-muted-foreground">Sem compras em cartões no período.</p>
            ) : (
              summary.cardRows.map((row) => (
                <div key={row.id} className="flex justify-between text-sm border-b border-border/60 pb-2 last:border-0">
                  <span>{row.name}</span>
                  <span className="font-mono tabular-nums font-medium">{formatBRL(row.amount)}</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
