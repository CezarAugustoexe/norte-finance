"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard as CreditCardIcon,
  Loader2,
  Plus,
  ShoppingCart,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import type {
  Account,
  CardInvoice,
  Category,
  CreditCard,
  Transaction,
} from "@/types/database";
import { calculateCardMetrics } from "@/lib/finance-engine";
import { formatDateBR, formatMonthYearBR, todayISO } from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import { cardPurchaseSchema, creditCardSchema } from "@/lib/validations";
import { COLOR_SWATCHES } from "@/lib/icons";
import {
  createCardPurchaseAction,
  createCreditCardAction,
  deleteInstallmentGroupAction,
  payCardInvoiceAction,
} from "@/app/actions/finance";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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

type CardValues = z.infer<typeof creditCardSchema>;
type PurchaseValues = z.infer<typeof cardPurchaseSchema>;

export function CardsView({
  cards,
  invoices,
  transactions,
  accounts,
  categories,
}: {
  cards: CreditCard[];
  invoices: CardInvoice[];
  transactions: Transaction[];
  accounts: Account[];
  categories: Category[];
}) {
  const router = useRouter();
  const today = todayISO();
  const [ty, tm] = today.split("-").map(Number);
  const [year, setYear] = React.useState(ty ?? 2026);
  const [month, setMonth] = React.useState(tm ?? 1);
  const [selectedCardId, setSelectedCardId] = React.useState<string>(cards[0]?.id ?? "");

  const [cardModalOpen, setCardModalOpen] = React.useState(false);
  const [purchaseModalOpen, setPurchaseModalOpen] = React.useState(false);
  const [payModalInvoice, setPayModalInvoice] = React.useState<CardInvoice | null>(null);
  const [payAccountId, setPayAccountId] = React.useState(
    accounts.find((a) => !a.is_archived)?.id ?? ""
  );
  const [submitting, setSubmitting] = React.useState(false);

  const expenseCategories = categories.filter((c) => c.type === "expense");
  const activeAccounts = accounts.filter((a) => !a.is_archived);
  const catMap = React.useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const cardForm = useForm<CardValues>({
    resolver: zodResolver(creditCardSchema),
    defaultValues: {
      name: "",
      institution: "",
      credit_limit: "",
      closing_day: 25,
      due_day: 5,
      color: "#1E293B",
      last_four: "",
    },
  });

  const purchaseForm = useForm<PurchaseValues>({
    resolver: zodResolver(cardPurchaseSchema),
    defaultValues: {
      card_id: selectedCardId || cards[0]?.id || "",
      description: "",
      total_amount: "",
      installments: 1,
      category_id: expenseCategories[0]?.id ?? "",
      purchase_date: today,
      notes: "",
    },
  });

  function shiftMonth(delta: number) {
    const total = year * 12 + (month - 1) + delta;
    setYear(Math.floor(total / 12));
    setMonth((total % 12) + 1);
  }

  async function onCreateCard(values: CardValues) {
    setSubmitting(true);
    try {
      const res = await createCreditCardAction(values);
      if (!res.ok) {
        toast.error(res.error ?? "Erro ao cadastrar cartão.");
        return;
      }
      toast.success("Cartão cadastrado!");
      setCardModalOpen(false);
      cardForm.reset();
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function onCreatePurchase(values: PurchaseValues) {
    setSubmitting(true);
    try {
      const res = await createCardPurchaseAction(values);
      if (!res.ok) {
        toast.error(res.error ?? "Erro ao registrar compra.");
        return;
      }
      toast.success(
        values.installments > 1
          ? `Compra parcelada em ${values.installments}x distribuída nas faturas!`
          : "Compra registrada na fatura!"
      );
      setPurchaseModalOpen(false);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePayInvoice() {
    if (!payModalInvoice || !payAccountId) return;
    setSubmitting(true);
    try {
      const res = await payCardInvoiceAction(payModalInvoice.id, payAccountId);
      if (!res.ok) {
        toast.error(res.error ?? "Erro ao pagar fatura.");
        return;
      }
      toast.success("Fatura paga e liquidada sem duplicar despesas!");
      setPayModalInvoice(null);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancelInstallments(groupId: string) {
    const res = await deleteInstallmentGroupAction(groupId);
    if (!res.ok) {
      toast.error(res.error ?? "Erro ao cancelar parcelas.");
      return;
    }
    toast.success("Parcelas pendentes canceladas.");
    router.refresh();
  }

  const activeCard = cards.find((c) => c.id === selectedCardId) ?? cards[0] ?? null;
  const activeMetrics = activeCard
    ? calculateCardMetrics(activeCard, invoices, transactions, year, month)
    : null;

  const invoiceTransactions = activeMetrics?.currentInvoice
    ? transactions.filter(
        (tx) =>
          tx.invoice_id === activeMetrics.currentInvoice?.id &&
          tx.type === "expense"
      )
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Cartões de crédito</h1>
          <p className="text-sm text-muted-foreground">
            Controle limites, compras à vista ou parceladas e pagamento de faturas sem duplicação.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {cards.length > 0 && (
            <Button
              variant="outline"
              onClick={() => {
                purchaseForm.reset({
                  card_id: activeCard?.id ?? cards[0]?.id ?? "",
                  description: "",
                  total_amount: "",
                  installments: 1,
                  category_id: expenseCategories[0]?.id ?? "",
                  purchase_date: today,
                  notes: "",
                });
                setPurchaseModalOpen(true);
              }}
            >
              <ShoppingCart className="h-4 w-4" />
              Registrar compra
            </Button>
          )}
          <Button onClick={() => setCardModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Novo cartão
          </Button>
        </div>
      </div>

      {cards.length === 0 ? (
        <EmptyState
          icon={CreditCardIcon}
          title="Nenhum cartão cadastrado"
          description="Cadastre seus cartões de crédito com dia de fechamento e vencimento para controlar faturas e parcelas automaticamente."
          action={
            <Button onClick={() => setCardModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Cadastrar primeiro cartão
            </Button>
          }
        />
      ) : (
        <>
          {/* Cards selector grid */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {cards.map((card) => {
              const m = calculateCardMetrics(card, invoices, transactions, year, month);
              const selected = activeCard?.id === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => setSelectedCardId(card.id)}
                  className={`text-left rounded-xl p-5 text-white transition-all cursor-pointer ${
                    selected ? "ring-2 ring-primary ring-offset-2 ring-offset-background" : "opacity-90 hover:opacity-100"
                  }`}
                  style={{ backgroundColor: card.color }}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs uppercase tracking-wider opacity-80">
                      {card.institution}
                    </span>
                    <span className="font-mono text-xs opacity-80">
                      {card.last_four ? `•••• ${card.last_four}` : "Crédito"}
                    </span>
                  </div>
                  <p className="mt-2 text-lg font-semibold">{card.name}</p>
                  <div className="mt-4 space-y-1.5">
                    <div className="flex justify-between text-xs opacity-90">
                      <span>Disponível</span>
                      <span className="font-mono tabular-nums font-semibold">
                        {formatBRL(m.availableLimitCents)}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-white/20 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-white"
                        style={{ width: `${Math.min(100, m.utilizationPercent)}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[11px] opacity-75">
                      <span>Fecha dia {card.closing_day} · Vence dia {card.due_day}</span>
                      <span>Limite {formatBRL(card.credit_limit_cents)}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Card Invoice Details */}
          {activeCard && activeMetrics && (
            <Card>
              <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <CardTitle>
                    Fatura — {activeCard.name} ({formatMonthYearBR(year, month)})
                  </CardTitle>
                  <CardDescription>
                    {activeMetrics.currentInvoice
                      ? `Fechamento ${formatDateBR(activeMetrics.currentInvoice.closing_date)} · Vencimento ${formatDateBR(activeMetrics.currentInvoice.due_date)}`
                      : "Sem lançamentos nesta fatura."}
                  </CardDescription>
                </div>

                <div className="flex items-center gap-2">
                  <div className="inline-flex items-center rounded-lg border border-border bg-background p-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => shiftMonth(-1)}
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <span className="px-2.5 text-xs font-semibold">
                      {formatMonthYearBR(year, month, true)}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => shiftMonth(1)}
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>

                  {activeMetrics.currentInvoice &&
                    activeMetrics.currentInvoice.status !== "paid" &&
                    activeMetrics.currentInvoiceTotalCents > 0 && (
                      <Button
                        size="sm"
                        onClick={() => setPayModalInvoice(activeMetrics.currentInvoice)}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Pagar fatura
                      </Button>
                    )}
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg bg-secondary/50 p-4">
                  <div>
                    <p className="text-xs text-muted-foreground">Total da fatura</p>
                    <p className="text-2xl font-mono tabular-nums font-semibold">
                      {formatBRL(activeMetrics.currentInvoiceTotalCents)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-40 space-y-1">
                      <p className="text-[11px] text-muted-foreground">
                        Uso do limite ({activeMetrics.utilizationPercent}%)
                      </p>
                      <Progress value={activeMetrics.utilizationPercent} />
                    </div>
                    <Badge
                      variant={
                        activeMetrics.currentInvoice?.status === "paid"
                          ? "success"
                          : "warning"
                      }
                    >
                      {activeMetrics.currentInvoice?.status === "paid"
                        ? "Paga"
                        : "Aberta"}
                    </Badge>
                  </div>
                </div>

                {invoiceTransactions.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-6">
                    Nenhuma compra lançada para esta fatura.
                  </p>
                ) : (
                  <div className="divide-y divide-border">
                    {invoiceTransactions.map((tx) => (
                      <div
                        key={tx.id}
                        className="flex items-center justify-between gap-3 py-3 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="font-medium truncate">{tx.description}</p>
                          <p className="text-xs text-muted-foreground">
                            {formatDateBR(tx.competence_date)} ·{" "}
                            {catMap.get(tx.category_id ?? "")?.name ?? "Sem categoria"}
                            {tx.installment_number && tx.installment_total
                              ? ` · Parcela ${tx.installment_number}/${tx.installment_total}`
                              : ""}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono tabular-nums font-semibold">
                            {formatBRL(tx.amount_cents)}
                          </span>
                          {tx.installment_group_id && tx.status === "pending" && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-muted-foreground hover:text-destructive"
                              title="Cancelar parcelas pendentes deste parcelamento"
                              onClick={() =>
                                handleCancelInstallments(tx.installment_group_id!)
                              }
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </>
      )}

      {/* New Card Dialog */}
      <Dialog open={cardModalOpen} onOpenChange={setCardModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Novo cartão de crédito</DialogTitle>
            <DialogDescription>
              Configure limite, fechamento e vencimento da fatura.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={cardForm.handleSubmit(onCreateCard)} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="cc-name">Nome do cartão</Label>
                <Input id="cc-name" placeholder="Ex: Nubank Ultravioleta" {...cardForm.register("name")} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cc-inst">Instituição</Label>
                <Input id="cc-inst" placeholder="Ex: Nubank, Itaú..." {...cardForm.register("institution")} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cc-limit">Limite total (R$)</Label>
                <Input id="cc-limit" placeholder="5.000,00" inputMode="decimal" {...cardForm.register("credit_limit")} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cc-last4">Últimos 4 dígitos (opcional)</Label>
                <Input id="cc-last4" maxLength={4} placeholder="1234" {...cardForm.register("last_four")} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cc-close">Dia de fechamento</Label>
                <Input id="cc-close" type="number" min={1} max={31} {...cardForm.register("closing_day")} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cc-due">Dia de vencimento</Label>
                <Input id="cc-due" type="number" min={1} max={31} {...cardForm.register("due_day")} />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Cor do cartão</Label>
                <div className="flex flex-wrap gap-1.5">
                  {COLOR_SWATCHES.slice(0, 10).map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => cardForm.setValue("color", hex)}
                      className={`h-6 w-6 rounded-full cursor-pointer ${
                        cardForm.watch("color") === hex ? "ring-2 ring-offset-2 ring-foreground" : ""
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCardModalOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Salvar cartão
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Register Card Purchase Dialog */}
      <Dialog open={purchaseModalOpen} onOpenChange={setPurchaseModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Registrar compra no cartão</DialogTitle>
            <DialogDescription>
              Compras parceladas são divididas em centavos exatos e alocadas automaticamente nas faturas futuras.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={purchaseForm.handleSubmit(onCreatePurchase)} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="cp-card">Cartão</Label>
                <SelectNative id="cp-card" {...purchaseForm.register("card_id")}>
                  {cards.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </SelectNative>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="cp-desc">Descrição da compra</Label>
                <Input id="cp-desc" placeholder="Ex: Notebook, Supermercado..." {...purchaseForm.register("description")} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cp-total">Valor total (R$)</Label>
                <Input id="cp-total" placeholder="0,00" inputMode="decimal" {...purchaseForm.register("total_amount")} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cp-inst">Parcelas</Label>
                <Input id="cp-inst" type="number" min={1} max={72} {...purchaseForm.register("installments")} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cp-cat">Categoria</Label>
                <SelectNative id="cp-cat" {...purchaseForm.register("category_id")}>
                  {expenseCategories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </SelectNative>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cp-date">Data da compra</Label>
                <Input id="cp-date" type="date" {...purchaseForm.register("purchase_date")} />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPurchaseModalOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Registrar compra
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Pay Invoice Dialog */}
      <Dialog open={Boolean(payModalInvoice)} onOpenChange={(o) => !o && setPayModalInvoice(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Pagar fatura</DialogTitle>
            <DialogDescription>
              Selecione a conta que será debitada. O pagamento liquida a fatura sem duplicar as despesas nos relatórios.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Label htmlFor="pay-account">Conta de pagamento</Label>
            <SelectNative
              id="pay-account"
              value={payAccountId}
              onChange={(e) => setPayAccountId(e.target.value)}
            >
              {activeAccounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </SelectNative>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPayModalInvoice(null)}>
              Cancelar
            </Button>
            <Button disabled={submitting || !payAccountId} onClick={handlePayInvoice}>
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Confirmar pagamento
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
