import type { RecurrenceFrequency } from "@/types/database";

export const TIMEZONE_BR = "America/Sao_Paulo";

/** Retorna data atual no fuso America/Sao_Paulo no formato ISO YYYY-MM-DD */
export function todayISO(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE_BR,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

/** Formata YYYY-MM-DD para DD/MM/AAAA */
export function formatDateBR(isoDate: string | null | undefined): string {
  if (!isoDate) return "—";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!match) return isoDate;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

const MONTHS_PT = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

const MONTHS_SHORT_PT = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
];

export function formatMonthYearBR(year: number, month: number, short = false): string {
  const list = short ? MONTHS_SHORT_PT : MONTHS_PT;
  const label = list[(month - 1 + 12) % 12] ?? "";
  return short ? `${label}/${String(year).slice(-2)}` : `${label} de ${year}`;
}

export function getMonthRange(year: number, month: number): { start: string; end: string } {
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const mm = String(month).padStart(2, "0");
  const dd = String(lastDay).padStart(2, "0");
  return {
    start: `${year}-${mm}-01`,
    end: `${year}-${mm}-${dd}`,
  };
}

export function clampDayOfMonth(year: number, month: number, day: number): string {
  const maxDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const safeDay = Math.min(Math.max(1, day), maxDay);
  return `${year}-${String(month).padStart(2, "0")}-${String(safeDay).padStart(2, "0")}`;
}

export function addMonthsToYearMonth(
  year: number,
  month: number,
  offset: number
): { year: number; month: number } {
  const total = year * 12 + (month - 1) + offset;
  return {
    year: Math.floor(total / 12),
    month: (total % 12) + 1,
  };
}

/**
 * Determina o mês/ano da fatura de cartão de crédito para uma data de compra,
 * considerando o dia de fechamento do cartão.
 * Compras feitas NO dia de fechamento ou depois entram na fatura do mês seguinte.
 */
export function computeInvoicePeriod(
  purchaseISO: string,
  closingDay: number,
  dueDay: number,
  installmentOffset = 0
): {
  referenceYear: number;
  referenceMonth: number;
  closingDate: string;
  dueDate: string;
} {
  const parts = purchaseISO.split("-").map(Number);
  const y = parts[0] ?? 2026;
  const m = parts[1] ?? 1;
  const d = parts[2] ?? 1;

  const baseOffset = d >= closingDay ? 1 : 0;
  const target = addMonthsToYearMonth(y, m, baseOffset + installmentOffset);
  const closingDate = clampDayOfMonth(target.year, target.month, closingDay);

  // Se o dia de vencimento é menor que o de fechamento, vence no mês seguinte ao fechamento
  const duePeriod =
    dueDay < closingDay
      ? addMonthsToYearMonth(target.year, target.month, 1)
      : target;
  const dueDate = clampDayOfMonth(duePeriod.year, duePeriod.month, dueDay);

  return {
    referenceYear: target.year,
    referenceMonth: target.month,
    closingDate,
    dueDate,
  };
}

/** Calcula a próxima data de vencimento de uma transação recorrente */
export function computeNextDueDate(
  currentISO: string,
  frequency: RecurrenceFrequency,
  customIntervalDays?: number | null
): string {
  const parts = currentISO.split("-").map(Number);
  const y = parts[0] ?? 2026;
  const m = parts[1] ?? 1;
  const d = parts[2] ?? 1;

  if (frequency === "monthly") {
    const next = addMonthsToYearMonth(y, m, 1);
    return clampDayOfMonth(next.year, next.month, d);
  }
  if (frequency === "yearly") {
    return clampDayOfMonth(y + 1, m, d);
  }
  const days = frequency === "weekly" ? 7 : Math.max(1, customIntervalDays ?? 30);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const ny = dt.getUTCFullYear();
  const nm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const nd = String(dt.getUTCDate()).padStart(2, "0");
  return `${ny}-${nm}-${nd}`;
}

export function getLastNMonths(
  year: number,
  month: number,
  count: number
): Array<{ year: number; month: number; label: string; key: string }> {
  return Array.from({ length: count }, (_, idx) => {
    const offset = -(count - 1 - idx);
    const period = addMonthsToYearMonth(year, month, offset);
    return {
      ...period,
      label: formatMonthYearBR(period.year, period.month, true),
      key: `${period.year}-${String(period.month).padStart(2, "0")}`,
    };
  });
}
