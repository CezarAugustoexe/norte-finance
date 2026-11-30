import type {
  Account,
  Budget,
  CardInvoice,
  Category,
  CreditCard,
  Transaction,
} from "@/types/database";
import { formatDateBR, getLastNMonths, getMonthRange } from "./dates";
import { calculateDeltaPercent, calculatePercentage, formatBRL } from "./money";

/**
 * Calcula o saldo real atual de uma conta a partir do saldo inicial
 * e de todas as movimentações efetivadas (pagas/recebidas).
 *
 * Regras contábeis:
 * - income (received/paid) na conta => +amount_cents
 * - expense (paid) diretamente na conta (sem card_id) => -amount_cents
 * - transfer (paid/received): debita account_id (-), credita destination_account_id (+)
 * - invoice_payment (paid): debita account_id (-) sem duplicar despesa
 */
export function calculateAccountBalance(
  account: Pick<Account, "id" | "initial_balance_cents">,
  transactions: Transaction[]
): number {
  let balance = account.initial_balance_cents;

  for (const tx of transactions) {
    if (tx.status === "pending") continue;

    if (tx.type === "income" && tx.account_id === account.id) {
      balance += tx.amount_cents;
    } else if (tx.type === "expense" && !tx.card_id && tx.account_id === account.id) {
      balance -= tx.amount_cents;
    } else if (tx.type === "invoice_payment" && tx.account_id === account.id) {
      balance -= tx.amount_cents;
    } else if (tx.type === "transfer") {
      if (tx.account_id === account.id) {
        balance -= tx.amount_cents;
      }
      if (tx.destination_account_id === account.id) {
        balance += tx.amount_cents;
      }
    }
  }

  return balance;
}

export interface CardMetrics {
  card: CreditCard;
  usedLimitCents: number;
  availableLimitCents: number;
  utilizationPercent: number;
  currentInvoiceTotalCents: number;
  currentInvoice: CardInvoice | null;
}

/**
 * Calcula limite comprometido (todas as despesas em faturas não pagas),
 * limite disponível e total da fatura atual de um cartão.
 */
export function calculateCardMetrics(
  card: CreditCard,
  invoices: CardInvoice[],
  transactions: Transaction[],
  refYear: number,
  refMonth: number
): CardMetrics {
  const cardInvoices = invoices.filter((inv) => inv.card_id === card.id);
  const unpaidInvoiceIds = new Set(
    cardInvoices.filter((inv) => inv.status !== "paid").map((inv) => inv.id)
  );

  const currentInvoice =
    cardInvoices.find(
      (inv) => inv.reference_year === refYear && inv.reference_month === refMonth
    ) ?? null;

  let usedLimitCents = 0;
  let currentInvoiceTotalCents = 0;

  for (const tx of transactions) {
    if (tx.card_id !== card.id || tx.type !== "expense") continue;
    if (tx.invoice_id && unpaidInvoiceIds.has(tx.invoice_id)) {
      usedLimitCents += tx.amount_cents;
    } else if (!tx.invoice_id && tx.status !== "paid") {
      usedLimitCents += tx.amount_cents;
    }
    if (currentInvoice && tx.invoice_id === currentInvoice.id) {
      currentInvoiceTotalCents += tx.amount_cents;
    }
  }

  const availableLimitCents = Math.max(0, card.credit_limit_cents - usedLimitCents);

  return {
    card,
    usedLimitCents,
    availableLimitCents,
    utilizationPercent: calculatePercentage(usedLimitCents, card.credit_limit_cents),
    currentInvoiceTotalCents,
    currentInvoice,
  };
}

export type BudgetHealth = "ok" | "warning" | "exceeded";

export interface BudgetSummary {
  budget: Budget;
  categoryName: string;
  categoryColor: string;
  plannedCents: number;
  spentCents: number;
  remainingCents: number;
  percentUsed: number;
  health: BudgetHealth;
}

export function calculateBudgetSummaries(
  budgets: Budget[],
  categories: Category[],
  transactions: Transaction[],
  year: number,
  month: number
): BudgetSummary[] {
  const { start, end } = getMonthRange(year, month);
  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  const spentByCategory = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.type !== "expense") continue;
    if (tx.competence_date < start || tx.competence_date > end) continue;
    if (!tx.category_id) continue;
    spentByCategory.set(
      tx.category_id,
      (spentByCategory.get(tx.category_id) ?? 0) + tx.amount_cents
    );
  }

  return budgets
    .filter((b) => b.year === year && b.month === month)
    .map((budget) => {
      const cat = categoryMap.get(budget.category_id);
      const spentCents = spentByCategory.get(budget.category_id) ?? 0;
      const remainingCents = budget.planned_cents - spentCents;
      const percentUsed = calculatePercentage(spentCents, budget.planned_cents);
      const health: BudgetHealth =
        percentUsed > 100 ? "exceeded" : percentUsed >= 80 ? "warning" : "ok";

      return {
        budget,
        categoryName: cat?.name ?? "Sem categoria",
        categoryColor: cat?.color ?? "#64748B",
        plannedCents: budget.planned_cents,
        spentCents,
        remainingCents,
        percentUsed,
        health,
      };
    })
    .sort((a, b) => b.percentUsed - a.percentUsed);
}

export interface MonthlySeriesPoint {
  key: string;
  label: string;
  incomeCents: number;
  expenseCents: number;
  resultCents: number;
  cumulativeBalanceCents: number;
  netWorthCents: number;
}

export interface DashboardMetrics {
  totalBalanceCents: number;
  monthIncomeCents: number;
  monthExpenseCents: number;
  monthResultCents: number;
  availableToSpendCents: number;
  pendingExpensesCents: number;
  openInvoicesCents: number;
  incomeDeltaPercent: number | null;
  expenseDeltaPercent: number | null;
  expensesByCategory: Array<{
    categoryId: string;
    name: string;
    color: string;
    amountCents: number;
    percent: number;
  }>;
  monthlySeries: MonthlySeriesPoint[];
  budgetSummaries: BudgetSummary[];
  upcomingBills: Transaction[];
  recentTransactions: Transaction[];
}

export function calculateDashboardMetrics(params: {
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  invoices: CardInvoice[];
  budgets: Budget[];
  year: number;
  month: number;
  today: string;
}): DashboardMetrics {
  const { accounts, categories, transactions, invoices, budgets, year, month, today } =
    params;

  const activeAccounts = accounts.filter((a) => !a.is_archived);
  const totalBalanceCents = activeAccounts.reduce(
    (sum, acc) => sum + calculateAccountBalance(acc, transactions),
    0
  );

  const currentRange = getMonthRange(year, month);
  const prevMonth = month === 1 ? 12 : month - 1;
  const prevYear = month === 1 ? year - 1 : year;
  const prevRange = getMonthRange(prevYear, prevMonth);

  let monthIncomeCents = 0;
  let monthExpenseCents = 0;
  let prevIncomeCents = 0;
  let prevExpenseCents = 0;
  let pendingExpensesCents = 0;

  const categoryTotals = new Map<string, number>();

  for (const tx of transactions) {
    // Transferências e pagamentos de fatura nunca entram como receita ou despesa
    if (tx.type === "transfer" || tx.type === "invoice_payment") continue;

    if (tx.competence_date >= currentRange.start && tx.competence_date <= currentRange.end) {
      if (tx.type === "income") {
        monthIncomeCents += tx.amount_cents;
      } else if (tx.type === "expense") {
        monthExpenseCents += tx.amount_cents;
        const catId = tx.category_id ?? "uncategorized";
        categoryTotals.set(catId, (categoryTotals.get(catId) ?? 0) + tx.amount_cents);
        if (tx.status === "pending" && !tx.card_id) {
          pendingExpensesCents += tx.amount_cents;
        }
      }
    } else if (tx.competence_date >= prevRange.start && tx.competence_date <= prevRange.end) {
      if (tx.type === "income") prevIncomeCents += tx.amount_cents;
      if (tx.type === "expense") prevExpenseCents += tx.amount_cents;
    }
  }

  const unpaidInvoiceIds = new Set(
    invoices
      .filter(
        (inv) =>
          inv.status !== "paid" &&
          inv.reference_year === year &&
          inv.reference_month === month
      )
      .map((inv) => inv.id)
  );

  let openInvoicesCents = 0;
  for (const tx of transactions) {
    if (tx.type === "expense" && tx.invoice_id && unpaidInvoiceIds.has(tx.invoice_id)) {
      openInvoicesCents += tx.amount_cents;
    }
  }

  const availableToSpendCents = totalBalanceCents - pendingExpensesCents - openInvoicesCents;

  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const expensesByCategory = Array.from(categoryTotals.entries())
    .map(([categoryId, amountCents]) => {
      const cat = categoryMap.get(categoryId);
      return {
        categoryId,
        name: cat?.name ?? "Outros",
        color: cat?.color ?? "#64748B",
        amountCents,
        percent: calculatePercentage(amountCents, monthExpenseCents),
      };
    })
    .sort((a, b) => b.amountCents - a.amountCents);

  // Série dos últimos 6 meses
  const months = getLastNMonths(year, month, 6);
  const initialTotal = activeAccounts.reduce((sum, a) => sum + a.initial_balance_cents, 0);
  const monthlySeries: MonthlySeriesPoint[] = months.map((m) => {
    const range = getMonthRange(m.year, m.month);
    let inc = 0;
    let exp = 0;
    let cumulative = initialTotal;

    for (const tx of transactions) {
      if (tx.competence_date >= range.start && tx.competence_date <= range.end) {
        if (tx.type === "income") inc += tx.amount_cents;
        if (tx.type === "expense") exp += tx.amount_cents;
      }
      if (tx.competence_date <= range.end && tx.status !== "pending") {
        if (tx.type === "income") cumulative += tx.amount_cents;
        if (tx.type === "expense" && !tx.card_id) cumulative -= tx.amount_cents;
        if (tx.type === "invoice_payment") cumulative -= tx.amount_cents;
      }
    }

    return {
      key: m.key,
      label: m.label,
      incomeCents: inc,
      expenseCents: exp,
      resultCents: inc - exp,
      cumulativeBalanceCents: cumulative,
      netWorthCents: cumulative,
    };
  });

  const budgetSummaries = calculateBudgetSummaries(
    budgets,
    categories,
    transactions,
    year,
    month
  );

  const upcomingBills = transactions
    .filter(
      (tx) =>
        tx.type === "expense" &&
        tx.status === "pending" &&
        tx.competence_date >= today
    )
    .sort((a, b) => a.competence_date.localeCompare(b.competence_date))
    .slice(0, 6);

  const recentTransactions = [...transactions]
    .sort((a, b) => b.competence_date.localeCompare(a.competence_date))
    .slice(0, 8);

  return {
    totalBalanceCents,
    monthIncomeCents,
    monthExpenseCents,
    monthResultCents: monthIncomeCents - monthExpenseCents,
    availableToSpendCents,
    pendingExpensesCents,
    openInvoicesCents,
    incomeDeltaPercent: calculateDeltaPercent(monthIncomeCents, prevIncomeCents),
    expenseDeltaPercent: calculateDeltaPercent(monthExpenseCents, prevExpenseCents),
    expensesByCategory,
    monthlySeries,
    budgetSummaries,
    upcomingBills,
    recentTransactions,
  };
}

/** Gera CSV UTF-8 com BOM para Excel/Google Sheets */
export function exportTransactionsToCSV(
  transactions: Transaction[],
  categories: Category[],
  accounts: Account[],
  cards: CreditCard[]
): string {
  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const accMap = new Map(accounts.map((a) => [a.id, a.name]));
  const cardMap = new Map(cards.map((c) => [c.id, c.name]));

  const typeLabels: Record<string, string> = {
    income: "Receita",
    expense: "Despesa",
    transfer: "Transferência",
    invoice_payment: "Pagamento de fatura",
  };
  const statusLabels: Record<string, string> = {
    paid: "Pago",
    received: "Recebido",
    pending: "Pendente",
  };

  const escapeCSV = (val: string) => {
    const str = String(val ?? "");
    if (/[",\n\r;]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const header = [
    "Data Competência",
    "Data Pagamento",
    "Tipo",
    "Descrição",
    "Categoria",
    "Conta / Cartão",
    "Valor (BRL)",
    "Status",
    "Parcela",
    "Observações",
  ].join(";");

  const rows = transactions.map((tx) => {
    const source = tx.card_id
      ? `Cartão: ${cardMap.get(tx.card_id) ?? "—"}`
      : accMap.get(tx.account_id ?? "") ?? "—";
    const installment =
      tx.installment_number && tx.installment_total
        ? `${tx.installment_number}/${tx.installment_total}`
        : "";
    return [
      formatDateBR(tx.competence_date),
      formatDateBR(tx.payment_date),
      typeLabels[tx.type] ?? tx.type,
      tx.description,
      catMap.get(tx.category_id ?? "") ?? "—",
      source,
      formatBRL(tx.amount_cents),
      statusLabels[tx.status] ?? tx.status,
      installment,
      tx.notes ?? "",
    ]
      .map(escapeCSV)
      .join(";");
  });

  return "\uFEFF" + [header, ...rows].join("\r\n");
}
