import { describe, expect, it } from "vitest";
import {
  calculateDeltaPercent,
  calculatePercentage,
  formatBRL,
  parseBRLToCents,
  splitInstallments,
} from "@/lib/money";
import {
  computeInvoicePeriod,
  computeNextDueDate,
  formatDateBR,
} from "@/lib/dates";
import {
  calculateAccountBalance,
  calculateBudgetSummaries,
  calculateCardMetrics,
  calculateDashboardMetrics,
  exportTransactionsToCSV,
} from "@/lib/finance-engine";
import type {
  Account,
  Budget,
  CardInvoice,
  Category,
  CreditCard,
  Transaction,
} from "@/types/database";

const BASE_TS = "2026-01-01T00:00:00Z";

function makeTx(overrides: Partial<Transaction>): Transaction {
  return {
    id: "tx-1",
    user_id: "u-1",
    type: "expense",
    description: "Teste",
    amount_cents: 1000,
    category_id: null,
    account_id: null,
    destination_account_id: null,
    card_id: null,
    invoice_id: null,
    recurring_id: null,
    installment_group_id: null,
    installment_number: null,
    installment_total: null,
    competence_date: "2026-05-10",
    payment_date: "2026-05-10",
    status: "paid",
    notes: null,
    tags: [],
    receipt_path: null,
    created_at: BASE_TS,
    updated_at: BASE_TS,
    ...overrides,
  };
}

describe("Precisão monetária em centavos (BRL)", () => {
  it("converte formatos brasileiros e internacionais sem erro de ponto flutuante", () => {
    expect(parseBRLToCents("1.234,56")).toBe(123456);
    expect(parseBRLToCents("R$ 50,00")).toBe(5000);
    expect(parseBRLToCents("0,10")).toBe(10);
    expect(parseBRLToCents("0,20")).toBe(20);
    expect((parseBRLToCents("0,10") ?? 0) + (parseBRLToCents("0,20") ?? 0)).toBe(30);
    expect(parseBRLToCents("-250,75")).toBe(-25075);
    expect(parseBRLToCents("abc")).toBeNull();
  });

  it("formata valores em Real brasileiro corretamente", () => {
    expect(formatBRL(123456).replace(/\u00a0/g, " ")).toBe("R$ 1.234,56");
    expect(formatBRL(0).replace(/\u00a0/g, " ")).toBe("R$ 0,00");
  });

  it("divide parcelamentos sem perder nem duplicar centavos", () => {
    const p3 = splitInstallments(10000, 3);
    expect(p3).toEqual([3334, 3333, 3333]);
    expect(p3.reduce((a, b) => a + b, 0)).toBe(10000);

    const p7 = splitInstallments(100000, 7);
    expect(p7.length).toBe(7);
    expect(p7.reduce((a, b) => a + b, 0)).toBe(100000);
  });

  it("calcula percentuais e variações com segurança", () => {
    expect(calculatePercentage(250, 1000)).toBe(25);
    expect(calculatePercentage(100, 0)).toBe(0);
    expect(calculateDeltaPercent(1200, 1000)).toBe(20);
    expect(calculateDeltaPercent(500, 0)).toBeNull();
  });
});

describe("Datas, faturas e recorrências (pt-BR)", () => {
  it("formata datas para DD/MM/AAAA", () => {
    expect(formatDateBR("2026-11-30")).toBe("30/11/2026");
    expect(formatDateBR(null)).toBe("—");
  });

  it("aloca compras antes e depois do fechamento na fatura correta", () => {
    // Cartão fecha dia 25 e vence dia 5 do mês seguinte
    const before = computeInvoicePeriod("2026-05-20", 25, 5, 0);
    expect(before.referenceYear).toBe(2026);
    expect(before.referenceMonth).toBe(5);
    expect(before.dueDate).toBe("2026-06-05");

    const after = computeInvoicePeriod("2026-05-25", 25, 5, 0);
    expect(after.referenceYear).toBe(2026);
    expect(after.referenceMonth).toBe(6);
    expect(after.dueDate).toBe("2026-07-05");

    // Parcela 2 de compra em dezembro vira ano corretamente
    const nextYear = computeInvoicePeriod("2026-12-26", 25, 5, 1);
    expect(nextYear.referenceYear).toBe(2027);
    expect(nextYear.referenceMonth).toBe(2);
  });

  it("calcula próxima data recorrente respeitando fim de mês", () => {
    expect(computeNextDueDate("2026-01-31", "monthly")).toBe("2026-02-28");
    expect(computeNextDueDate("2026-05-01", "weekly")).toBe("2026-05-08");
    expect(computeNextDueDate("2026-05-01", "yearly")).toBe("2027-05-01");
    expect(computeNextDueDate("2026-05-01", "custom", 15)).toBe("2026-05-16");
  });
});

describe("Motor contábil: saldos, transferências, cartões e orçamentos", () => {
  const accA: Account = {
    id: "acc-a",
    user_id: "u-1",
    name: "Conta Corrente",
    institution: "Banco X",
    type: "checking",
    initial_balance_cents: 100000, // R$ 1.000,00
    color: "#059669",
    icon: "landmark",
    is_archived: false,
    created_at: BASE_TS,
    updated_at: BASE_TS,
  };
  const accB: Account = {
    ...accA,
    id: "acc-b",
    name: "Poupança",
    type: "savings",
    initial_balance_cents: 50000, // R$ 500,00
  };
  const card: CreditCard = {
    id: "cc-1",
    user_id: "u-1",
    name: "Cartão Principal",
    institution: "Banco X",
    credit_limit_cents: 300000,
    closing_day: 25,
    due_day: 5,
    color: "#1E293B",
    last_four: "4321",
    is_archived: false,
    created_at: BASE_TS,
    updated_at: BASE_TS,
  };
  const invoice: CardInvoice = {
    id: "inv-1",
    user_id: "u-1",
    card_id: "cc-1",
    reference_month: 5,
    reference_year: 2026,
    closing_date: "2026-05-25",
    due_date: "2026-06-05",
    status: "open",
    paid_at: null,
    paid_from_account_id: null,
    created_at: BASE_TS,
    updated_at: BASE_TS,
  };
  const catFood: Category = {
    id: "cat-food",
    user_id: "u-1",
    parent_id: null,
    name: "Alimentação",
    type: "expense",
    color: "#EF4444",
    icon: "utensils",
    is_default: true,
    created_at: BASE_TS,
    updated_at: BASE_TS,
  };

  it("calcula saldos corretamente sem duplicar despesa de cartão nem contar transferência como receita/despesa", () => {
    const txs: Transaction[] = [
      makeTx({ id: "1", type: "income", amount_cents: 500000, account_id: "acc-a", status: "received" }),
      makeTx({ id: "2", type: "expense", amount_cents: 80000, account_id: "acc-a", category_id: "cat-food", status: "paid" }),
      makeTx({ id: "3", type: "transfer", amount_cents: 100000, account_id: "acc-a", destination_account_id: "acc-b", status: "paid" }),
      // Compra no cartão (não debita conta diretamente!)
      makeTx({ id: "4", type: "expense", amount_cents: 45000, card_id: "cc-1", invoice_id: "inv-1", category_id: "cat-food", status: "pending" }),
      // Pagamento de fatura (debita conta sem somar como nova despesa!)
      makeTx({ id: "5", type: "invoice_payment", amount_cents: 45000, account_id: "acc-a", card_id: "cc-1", invoice_id: "inv-1", status: "paid" }),
    ];

    // accA = 1000 + 5000 - 800 - 1000 - 450 = R$ 3.750,00 (375000)
    expect(calculateAccountBalance(accA, txs)).toBe(375000);
    // accB = 500 + 1000 = R$ 1.500,00 (150000)
    expect(calculateAccountBalance(accB, txs)).toBe(150000);

    // Dashboard: receitas = 5000, despesas = 800 + 450 = 1250 (transferência e invoice_payment excluídos!)
    const dash = calculateDashboardMetrics({
      accounts: [accA, accB],
      categories: [catFood],
      transactions: txs,
      invoices: [invoice],
      budgets: [],
      year: 2026,
      month: 5,
      today: "2026-05-15",
    });

    expect(dash.monthIncomeCents).toBe(500000);
    expect(dash.monthExpenseCents).toBe(125000);
    expect(dash.monthResultCents).toBe(375000);
    expect(dash.totalBalanceCents).toBe(525000);
  });

  it("calcula limite disponível do cartão e alerta de orçamento", () => {
    const txs = [
      makeTx({ id: "4", type: "expense", amount_cents: 90000, card_id: "cc-1", invoice_id: "inv-1", category_id: "cat-food", status: "pending" }),
    ];
    const cardMetrics = calculateCardMetrics(card, [invoice], txs, 2026, 5);
    expect(cardMetrics.usedLimitCents).toBe(90000);
    expect(cardMetrics.availableLimitCents).toBe(210000);
    expect(cardMetrics.utilizationPercent).toBe(30);

    const budget: Budget = {
      id: "b-1",
      user_id: "u-1",
      category_id: "cat-food",
      month: 5,
      year: 2026,
      planned_cents: 100000,
      created_at: BASE_TS,
      updated_at: BASE_TS,
    };
    const summaries = calculateBudgetSummaries([budget], [catFood], txs, 2026, 5);
    expect(summaries[0]?.percentUsed).toBe(90);
    expect(summaries[0]?.health).toBe("warning");
  });

  it("exporta CSV com BOM UTF-8 e formatação BRL", () => {
    const csv = exportTransactionsToCSV(
      [makeTx({ description: "Supermercado Central", amount_cents: 25490, account_id: "acc-a", category_id: "cat-food" })],
      [catFood],
      [accA],
      [card]
    );
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("Supermercado Central");
    expect(csv).toContain("Alimentação");
    expect(csv).toContain("10/05/2026");
  });
});
