"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  CreditCard as CreditCardIcon,
  Landmark,
  Plus,
  Sparkles,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { FinancialSnapshot } from "@/lib/data";
import { calculateCardMetrics, calculateDashboardMetrics } from "@/lib/finance-engine";
import { formatDateBR, formatMonthYearBR, todayISO } from "@/lib/dates";
import { formatBRL, formatCompactBRL } from "@/lib/money";
import type { Profile } from "@/types/database";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/ui/empty-state";
import { TransactionModal } from "./transaction-modal";

interface DashboardViewProps {
  profile: Profile;
  snapshot: FinancialSnapshot;
}

export function DashboardView({ profile, snapshot }: DashboardViewProps) {
  const today = todayISO();
  const [todayY, todayM] = today.split("-").map(Number);
  const [year, setYear] = React.useState(todayY ?? 2026);
  const [month, setMonth] = React.useState(todayM ?? 1);
  const [txModalOpen, setTxModalOpen] = React.useState(false);

  const metrics = React.useMemo(
    () =>
      calculateDashboardMetrics({
        accounts: snapshot.accounts,
        categories: snapshot.categories,
        transactions: snapshot.transactions,
        invoices: snapshot.invoices,
        budgets: snapshot.budgets,
        year,
        month,
        today,
      }),
    [snapshot, year, month, today]
  );

  const cardSummaries = React.useMemo(
    () =>
      snapshot.cards
        .filter((c) => !c.is_archived)
        .map((card) =>
          calculateCardMetrics(card, snapshot.invoices, snapshot.transactions, year, month)
        ),
    [snapshot.cards, snapshot.invoices, snapshot.transactions, year, month]
  );

  const categoryMap = React.useMemo(
    () => new Map(snapshot.categories.map((c) => [c.id, c])),
    [snapshot.categories]
  );

  function shiftMonth(delta: number) {
    const total = year * 12 + (month - 1) + delta;
    setYear(Math.floor(total / 12));
    setMonth((total % 12) + 1);
  }

  const hasAnyTransactions = snapshot.transactions.length > 0;
  const budgetChartData = metrics.budgetSummaries.map((b) => ({
    name: b.categoryName,
    Planejado: b.plannedCents / 100,
    Realizado: b.spentCents / 100,
  }));

  const monthlyChartData = metrics.monthlySeries.map((pt) => ({
    label: pt.label,
    Receitas: pt.incomeCents / 100,
    Despesas: pt.expenseCents / 100,
    Resultado: pt.resultCents / 100,
    Saldo: pt.cumulativeBalanceCents / 100,
    Patrimônio: pt.netWorthCents / 100,
  }));

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Olá, {profile.full_name.split(" ")[0] || "bem-vindo"}
          </h1>
          <p className="text-sm text-muted-foreground">
            Visão consolidada das suas finanças em {formatMonthYearBR(year, month)}.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-border bg-card p-1">
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              aria-label="Mês anterior"
              onClick={() => shiftMonth(-1)}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="px-3 text-xs font-semibold min-w-[130px] text-center">
              {formatMonthYearBR(year, month)}
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              aria-label="Próximo mês"
              onClick={() => shiftMonth(1)}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <Button size="sm" onClick={() => setTxModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Lançar
          </Button>
        </div>
      </div>

      {/* Onboarding Prompt if user has no accounts yet */}
      {snapshot.accounts.length === 0 && (
        <Card className="border-primary/30 bg-accent/40">
          <CardContent className="p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-semibold">
                  Configure seu primeiro passo no Norte Finance
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Suas categorias padrão já foram criadas. Cadastre sua primeira conta bancária
                  com o saldo inicial e, se desejar, seus cartões de crédito.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button asChild size="sm">
                <Link href="/contas">Cadastrar conta</Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link href="/cartoes">Adicionar cartão</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Bento Hero + KPI Row */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Hero Card: Livre para gastar */}
        <div className="lg:col-span-5 skin-hero p-6 text-white flex flex-col justify-between min-h-[190px]">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-white/90">
              <Wallet className="h-4 w-4" />
              Disponível para gastar
            </span>
            <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-medium backdrop-blur-xs">
              {snapshot.accounts.filter((a) => !a.is_archived).length} conta(s) ativa(s)
            </span>
          </div>

          <div className="my-3">
            <p className="text-3xl sm:text-4xl font-bold font-mono tabular-nums tracking-tight">
              {formatBRL(metrics.availableToSpendCents)}
            </p>
            <p className="mt-1 text-xs text-white/85 font-mono tabular-nums">
              Saldo total {formatBRL(metrics.totalBalanceCents)} · Previstos{" "}
              {formatBRL(metrics.pendingExpensesCents + metrics.openInvoicesCents)}
            </p>
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-full bg-white/15 px-3 py-1 font-mono tabular-nums">
              Receitas {formatBRL(metrics.monthIncomeCents)}
            </span>
            <span className="rounded-full bg-white/15 px-3 py-1 font-mono tabular-nums">
              Despesas {formatBRL(metrics.monthExpenseCents)}
            </span>
          </div>
        </div>

        {/* 4 Compact Bento Metric Cards */}
        <div className="lg:col-span-7 grid gap-4 sm:grid-cols-2">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center justify-between">
                <span>Saldo total das contas</span>
                <Landmark className="h-4 w-4 text-primary" />
              </CardDescription>
              <CardTitle className="text-2xl font-mono tabular-nums">
                {formatBRL(metrics.totalBalanceCents)}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">
                Consolidado de todas as contas ativas
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center justify-between">
                <span>Resultado do mês</span>
                <TrendingUp className="h-4 w-4 text-primary" />
              </CardDescription>
              <CardTitle
                className={`text-2xl font-mono tabular-nums ${
                  metrics.monthResultCents >= 0
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-destructive"
                }`}
              >
                {formatBRL(metrics.monthResultCents)}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">
                {metrics.monthResultCents >= 0 ? "Superávit no período" : "Déficit no período"}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center justify-between">
                <span>Receitas do mês</span>
                <ArrowUpRight className="h-4 w-4 text-emerald-600" />
              </CardDescription>
              <CardTitle className="text-2xl font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                {formatBRL(metrics.monthIncomeCents)}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">
                {metrics.incomeDeltaPercent === null
                  ? "Sem base no mês anterior"
                  : `${metrics.incomeDeltaPercent >= 0 ? "+" : ""}${metrics.incomeDeltaPercent}% vs mês anterior`}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center justify-between">
                <span>Despesas do mês</span>
                <ArrowDownRight className="h-4 w-4 text-destructive" />
              </CardDescription>
              <CardTitle className="text-2xl font-mono tabular-nums text-destructive">
                {formatBRL(metrics.monthExpenseCents)}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">
                {metrics.expenseDeltaPercent === null
                  ? "Sem base no mês anterior"
                  : `${metrics.expenseDeltaPercent >= 0 ? "+" : ""}${metrics.expenseDeltaPercent}% vs mês anterior`}
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Charts Grid */}
      {!hasAnyTransactions ? (
        <EmptyState
          icon={TrendingUp}
          title="Nenhuma movimentação registrada ainda"
          description="Assim que você adicionar suas primeiras receitas, despesas ou compras no cartão, os 6 gráficos interativos do dashboard serão preenchidos com seus dados reais."
          action={
            <Button onClick={() => setTxModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Adicionar primeira movimentação
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {/* 1. Receitas vs Despesas */}
          <Card>
            <CardHeader>
              <CardTitle>Receitas vs Despesas</CardTitle>
              <CardDescription>Fluxo dos últimos 6 meses</CardDescription>
            </CardHeader>
            <CardContent className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyChartData}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                  <XAxis dataKey="label" fontSize={12} />
                  <YAxis fontSize={12} tickFormatter={(v: number) => formatCompactBRL(v * 100)} />
                  <Tooltip formatter={(v: number) => formatBRL(v * 100)} />
                  <Legend />
                  <Bar dataKey="Receitas" fill="#00B884" radius={[8, 8, 0, 0]} />
                  <Bar dataKey="Despesas" fill="#FB7185" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* 2. Despesas por Categoria */}
          <Card>
            <CardHeader>
              <CardTitle>Despesas por categoria</CardTitle>
              <CardDescription>Distribuição em {formatMonthYearBR(year, month)}</CardDescription>
            </CardHeader>
            <CardContent className="h-72">
              {metrics.expensesByCategory.length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                  Nenhuma despesa registrada neste mês.
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 h-full items-center gap-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={metrics.expensesByCategory}
                        dataKey="amountCents"
                        nameKey="name"
                        innerRadius={52}
                        outerRadius={82}
                        paddingAngle={2}
                      >
                        {metrics.expensesByCategory.map((entry) => (
                          <Cell key={entry.categoryId} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v: number) => formatBRL(v)} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="space-y-2 overflow-y-auto max-h-56 pr-1">
                    {metrics.expensesByCategory.slice(0, 6).map((c) => (
                      <div key={c.categoryId} className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: c.color }}
                          />
                          <span className="truncate">{c.name}</span>
                        </div>
                        <span className="font-mono tabular-nums font-medium ml-2">
                          {formatBRL(c.amountCents)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* 3. Evolução do Saldo */}
          <Card>
            <CardHeader>
              <CardTitle>Evolução do saldo</CardTitle>
              <CardDescription>Saldo acumulado nas contas nos últimos 6 meses</CardDescription>
            </CardHeader>
            <CardContent className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyChartData}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                  <XAxis dataKey="label" fontSize={12} />
                  <YAxis fontSize={12} tickFormatter={(v: number) => formatCompactBRL(v * 100)} />
                  <Tooltip formatter={(v: number) => formatBRL(v * 100)} />
                  <Area
                    type="monotone"
                    dataKey="Saldo"
                    stroke="#00B884"
                    fill="#00B884"
                    fillOpacity={0.18}
                    strokeWidth={2.5}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* 4. Evolução Patrimonial & Comparativo */}
          <Card>
            <CardHeader>
              <CardTitle>Resultado mensal & patrimônio</CardTitle>
              <CardDescription>Comparativo entre meses e tendência patrimonial</CardDescription>
            </CardHeader>
            <CardContent className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={monthlyChartData}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                  <XAxis dataKey="label" fontSize={12} />
                  <YAxis fontSize={12} tickFormatter={(v: number) => formatCompactBRL(v * 100)} />
                  <Tooltip formatter={(v: number) => formatBRL(v * 100)} />
                  <Legend />
                  <Line type="monotone" dataKey="Patrimônio" stroke="#2563EB" strokeWidth={2} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="Resultado" stroke="#10B981" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* 5. Orçamento Planejado vs Realizado */}
          {budgetChartData.length > 0 && (
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Orçamento planejado vs realizado</CardTitle>
                <CardDescription>
                  Acompanhamento das metas de gasto por categoria em {formatMonthYearBR(year, month)}
                </CardDescription>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={budgetChartData}>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                    <XAxis dataKey="name" fontSize={12} />
                    <YAxis fontSize={12} tickFormatter={(v: number) => formatCompactBRL(v * 100)} />
                    <Tooltip formatter={(v: number) => formatBRL(v * 100)} />
                    <Legend />
                    <Bar dataKey="Planejado" fill="#94A3B8" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Realizado" fill="#059669" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Operational Widgets Row */}
      <div className="grid gap-4 lg:grid-cols-3" id="pendencias">
        {/* Upcoming Bills */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Próximos vencimentos</CardTitle>
              <CardDescription>Despesas pendentes</CardDescription>
            </div>
            <CalendarClock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="space-y-3">
            {metrics.upcomingBills.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 text-center">
                Nenhuma conta pendente próxima do vencimento.
              </p>
            ) : (
              metrics.upcomingBills.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-2 text-sm border-b border-border/60 pb-2 last:border-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium">{tx.description}</p>
                    <p className="text-xs text-muted-foreground">
                      Vence em {formatDateBR(tx.competence_date)}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-xs font-semibold text-destructive shrink-0">
                    {formatBRL(tx.amount_cents)}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Credit Card Invoices */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Faturas de cartões</CardTitle>
              <CardDescription>Mês selecionado</CardDescription>
            </div>
            <CreditCardIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="space-y-3">
            {cardSummaries.length === 0 ? (
              <div className="text-center py-4 space-y-2">
                <p className="text-xs text-muted-foreground">Nenhum cartão cadastrado.</p>
                <Button asChild size="sm" variant="outline">
                  <Link href="/cartoes">Adicionar cartão</Link>
                </Button>
              </div>
            ) : (
              cardSummaries.map((item) => (
                <div key={item.card.id} className="space-y-1.5 border-b border-border/60 pb-2.5 last:border-0 last:pb-0">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium truncate">{item.card.name}</span>
                    <span className="font-mono tabular-nums font-semibold">
                      {formatBRL(item.currentInvoiceTotalCents)}
                    </span>
                  </div>
                  <Progress value={item.utilizationPercent} />
                  <div className="flex justify-between text-[11px] text-muted-foreground">
                    <span>Limite disp.: {formatBRL(item.availableLimitCents)}</span>
                    <span>{item.utilizationPercent}% usado</span>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Budgets Near Limit */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Orçamentos</CardTitle>
              <CardDescription>Alertas de limite</CardDescription>
            </div>
            <Link href="/orcamentos" className="text-xs font-medium text-primary hover:underline">
              Ver todos
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {metrics.budgetSummaries.length === 0 ? (
              <div className="text-center py-4 space-y-2">
                <p className="text-xs text-muted-foreground">
                  Nenhum orçamento definido para este mês.
                </p>
                <Button asChild size="sm" variant="outline">
                  <Link href="/orcamentos">Criar orçamento</Link>
                </Button>
              </div>
            ) : (
              metrics.budgetSummaries.slice(0, 4).map((b) => (
                <div key={b.budget.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium truncate">{b.categoryName}</span>
                    <Badge
                      variant={
                        b.health === "exceeded"
                          ? "destructive"
                          : b.health === "warning"
                          ? "warning"
                          : "success"
                      }
                    >
                      {b.percentUsed}%
                    </Badge>
                  </div>
                  <Progress
                    value={b.percentUsed}
                    indicatorClassName={
                      b.health === "exceeded"
                        ? "bg-destructive"
                        : b.health === "warning"
                        ? "bg-amber-500"
                        : "bg-primary"
                    }
                  />
                  <p className="text-[11px] text-muted-foreground font-mono tabular-nums">
                    {formatBRL(b.spentCents)} de {formatBRL(b.plannedCents)}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Transactions */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>Últimas movimentações</CardTitle>
            <CardDescription>Lançamentos mais recentes</CardDescription>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/transacoes">Ver todas</Link>
          </Button>
        </CardHeader>
        <CardContent>
          {metrics.recentTransactions.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">
              Ainda não há movimentações registradas.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {metrics.recentTransactions.map((tx) => {
                const cat = tx.category_id ? categoryMap.get(tx.category_id) : null;
                return (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-3 py-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium">{tx.description}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDateBR(tx.competence_date)} · {cat?.name ?? (tx.type === "transfer" ? "Transferência" : tx.type === "invoice_payment" ? "Pagamento de fatura" : "Sem categoria")}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p
                        className={`font-mono tabular-nums font-semibold ${
                          tx.type === "income"
                            ? "text-emerald-600 dark:text-emerald-400"
                            : tx.type === "transfer"
                            ? "text-blue-600 dark:text-blue-400"
                            : "text-foreground"
                        }`}
                      >
                        {tx.type === "income" ? "+" : tx.type === "expense" ? "-" : ""}
                        {formatBRL(tx.amount_cents)}
                      </p>
                      <Badge
                        variant={tx.status === "pending" ? "warning" : "secondary"}
                        className="mt-0.5 text-[10px]"
                      >
                        {tx.status === "paid"
                          ? "Pago"
                          : tx.status === "received"
                          ? "Recebido"
                          : "Pendente"}
                      </Badge>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <TransactionModal
        open={txModalOpen}
        onOpenChange={setTxModalOpen}
        accounts={snapshot.accounts.filter((a) => !a.is_archived)}
        categories={snapshot.categories}
      />
    </div>
  );
}
