/**
 * Utilitários financeiros com precisão absoluta em centavos (inteiros).
 * Evita erros de ponto flutuante do JavaScript (IEEE 754) em todos os cálculos.
 */

const brlFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const brlCompactFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  notation: "compact",
  maximumFractionDigits: 1,
});

/** Formata centavos inteiros para Real brasileiro: 123456 -> "R$ 1.234,56" */
export function formatBRL(cents: number): string {
  const safe = Number.isFinite(cents) ? Math.round(cents) : 0;
  return brlFormatter.format(safe / 100);
}

/** Formata centavos de forma compacta para gráficos: 1250000 -> "R$ 12,5 mil" */
export function formatCompactBRL(cents: number): string {
  const safe = Number.isFinite(cents) ? Math.round(cents) : 0;
  return brlCompactFormatter.format(safe / 100);
}

/**
 * Converte string digitada pelo usuário ("1.234,56", "1234.56", "R$ 50,00", "50")
 * para centavos inteiros (123456). Retorna null se inválido.
 */
export function parseBRLToCents(input: string | number): number | null {
  if (typeof input === "number") {
    if (!Number.isFinite(input)) return null;
    return Math.round(input * 100);
  }
  const cleaned = input
    .trim()
    .replace(/^R\$\s*/i, "")
    .replace(/\s+/g, "");

  if (!cleaned) return null;

  // Detecta formato brasileiro (vírgula decimal) vs formato ponto decimal
  let normalized: string;
  if (cleaned.includes(",")) {
    // Ex: "1.234,56" -> "1234.56"
    normalized = cleaned.replace(/\./g, "").replace(",", ".");
  } else {
    // Ex: "1234.56" ou "1234"
    normalized = cleaned;
  }

  if (!/^-?\d+(\.\d{1,2})?$/.test(normalized)) {
    return null;
  }

  const [wholePart = "0", fracPart = ""] = normalized.split(".");
  const sign = normalized.startsWith("-") ? -1 : 1;
  const absWhole = Math.abs(parseInt(wholePart, 10));
  const paddedFrac = (fracPart + "00").slice(0, 2);
  const cents = absWhole * 100 + parseInt(paddedFrac, 10);
  return sign * cents;
}

/**
 * Divide um valor total em centavos em N parcelas sem perder nem duplicar centavos.
 * O resto da divisão inteira é distribuído nos primeiros centavos (1 centavo por parcela)
 * garantindo que sum(resultado) === totalCents.
 */
export function splitInstallments(totalCents: number, count: number): number[] {
  if (!Number.isInteger(totalCents) || totalCents <= 0) {
    throw new Error("O valor total em centavos deve ser um inteiro positivo.");
  }
  if (!Number.isInteger(count) || count < 1 || count > 72) {
    throw new Error("A quantidade de parcelas deve estar entre 1 e 72.");
  }
  const base = Math.floor(totalCents / count);
  const remainder = totalCents % count;
  return Array.from({ length: count }, (_, idx) => (idx < remainder ? base + 1 : base));
}

/** Calcula percentual seguro (0..Infinity) com 1 casa decimal */
export function calculatePercentage(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 1000) / 10;
}

/** Calcula variação percentual entre período atual e anterior */
export function calculateDeltaPercent(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return Math.round(((current - previous) / Math.abs(previous)) * 1000) / 10;
}
