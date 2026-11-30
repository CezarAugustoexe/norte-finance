"use server";

import { revalidatePath } from "next/cache";
import crypto from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { parseBRLToCents, splitInstallments } from "@/lib/money";
import { computeInvoicePeriod, computeNextDueDate, todayISO } from "@/lib/dates";
import {
  accountSchema,
  budgetSchema,
  cardPurchaseSchema,
  categorySchema,
  creditCardSchema,
  goalContributionSchema,
  goalSchema,
  profileSchema,
  recurringSchema,
  transactionSchema,
  transferSchema,
} from "@/lib/validations";

export interface ActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    throw new Error("Sessão expirada. Faça login novamente.");
  }
  return { supabase, user };
}

function revalidateFinance() {
  const paths = [
    "/dashboard",
    "/transacoes",
    "/contas",
    "/cartoes",
    "/categorias",
    "/orcamentos",
    "/recorrencias",
    "/metas",
    "/relatorios",
    "/configuracoes",
  ];
  for (const p of paths) revalidatePath(p);
}

// -----------------------------------------------------------------------------
// ACCOUNTS
// -----------------------------------------------------------------------------
export async function createAccountAction(input: unknown): Promise<ActionResult> {
  try {
    const parsed = accountSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
    }
    const balanceCents = parseBRLToCents(parsed.data.initial_balance);
    if (balanceCents === null) return { ok: false, error: "Saldo inicial inválido." };

    const { supabase, user } = await requireUser();
    const { error } = await supabase.from("accounts").insert({
      user_id: user.id,
      name: parsed.data.name.trim(),
      institution: parsed.data.institution?.trim() || null,
      type: parsed.data.type,
      initial_balance_cents: balanceCents,
      color: parsed.data.color,
      icon: parsed.data.icon,
    });

    if (error) return { ok: false, error: error.message };
    revalidateFinance();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Erro ao criar conta." };
  }
}

export async function updateAccountAction(id: string, input: unknown): Promise<ActionResult> {
  try {
    const parsed = accountSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
    }
    const balanceCents = parseBRLToCents(parsed.data.initial_balance);
    if (balanceCents === null) return { ok: false, error: "Saldo inicial inválido." };

    const { supabase, user } = await requireUser();
    const { error } = await supabase
      .from("accounts")
      .update({
        name: parsed.data.name.trim(),
        institution: parsed.data.institution?.trim() || null,
        type: parsed.data.type,
        initial_balance_cents: balanceCents,
        color: parsed.data.color,
        icon: parsed.data.icon,
      })
      .eq("id", id)
      .eq("user_id", user.id);

    if (error) return { ok: false, error: error.message };
    revalidateFinance();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Erro ao atualizar conta." };
  }
}

export async function toggleArchiveAccountAction(
  id: string,
  isArchived: boolean
): Promise<ActionResult> {
  try {
    const { supabase, user } = await requireUser();
    const { error } = await supabase
      .from("accounts")
      .update({ is_archived: isArchived })
      .eq("id", id)
      .eq("user_id", user.id);
    if (error) return { ok: false, error: error.message };
    revalidateFinance();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Erro ao alterar conta." };
  }
}

export async function deleteAccountAction(id: string): Promise<ActionResult> {
  try {
    const { supabase, user } = await requireUser();
    const { error } = await supabase
      .from("accounts")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);
    if (error) {
      if (error.code === "23503") {
        return {
          ok: false,
          error: "Esta conta possui movimentações vinculadas. Arquive-a em vez de excluir.",
        };
      }
      return { ok: false, error: error.message };
    }
    revalidateFinance();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Erro ao excluir conta." };
  }
}

export async function createTransferAction(input: unknown): Promise<ActionResult> {
  try {
    const parsed = transferSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
    }
    const amountCents = parseBRLToCents(parsed.data.amount);
    if (!amountCents || amountCents <= 0) return { ok: false, error: "Valor inválido." };

    const { supabase, user } = await requireUser();
    const { error } = await supabase.from("transactions").insert({
      user_id: user.id,
      type: "transfer",
      description: parsed.data.description.trim(),
      amount_cents: amountCents,
      account_id: parsed.data.account_id,
      destination_account_id: parsed.data.destination_account_id,
      competence_date: parsed.data.competence_date,
      payment_date: parsed.data.competence_date,
      status: "paid",
      notes: parsed.data.notes?.trim() || null,
    });

    if (error) return { ok: false, error: error.message };
    revalidateFinance();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Erro na transferência." };
  }
}

// -----------------------------------------------------------------------------
// CATEGORIES
// -----------------------------------------------------------------------------
export async function createCategoryAction(input: unknown): Promise<ActionResult> {
  try {
    const parsed = categorySchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
    }
    const { supabase, user } = await requireUser();
    const { error } = await supabase.from("categories").insert({
      user_id: user.id,
      name: parsed.data.name.trim(),
      type: parsed.data.type,
      parent_id: parsed.data.parent_id || null,
      color: parsed.data.color,
      icon: parsed.data.icon,
      is_default: false,
    });
    if (error) return { ok: false, error: error.message };
    revalidateFinance();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Erro ao criar categoria." };
  }
}

export async function updateCategoryAction(id: string, input: unknown): Promise<ActionResult> {
  try {
    const parsed = categorySchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
    }
    const { supabase, user } = await requireUser();
    const { error } = await supabase
      .from("categories")
      .update({
        name: parsed.data.name.trim(),
        type: parsed.data.type,
        parent_id: parsed.data.parent_id || null,
        color: parsed.data.color,
        icon: parsed.data.icon,
      })
      .eq("id", id)
      .eq("user_id", user.id);
    if (error) return { ok: false, error: error.message };
    revalidateFinance();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Erro ao editar categoria." };
  }
}

export async function deleteCategoryAction(id: string): Promise<ActionResult> {
  try {
    const { supabase, user } = await requireUser();
    const { error } = await supabase
      .from("categories")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);
    if (error) {
      if (error.code === "23503") {
        return {
          ok: false,
          error: "Não é possível excluir uma categoria vinculada a transações, subcategorias ou recorrências.",
        };
      }
      return { ok: false, error: error.message };
    }
    revalidateFinance();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Erro ao excluir categoria." };
  }
}

// -----------------------------------------------------------------------------
// TRANSACTIONS
// -----------------------------------------------------------------------------
export async function createTransactionAction(input: unknown): Promise<ActionResult> {
  try {
    const parsed = transactionSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
    }
    const amountCents = parseBRLToCents(parsed.data.amount);
    if (!amountCents || amountCents <= 0) return { ok: false, error: "Valor inválido." };

    const tags = (parsed.data.tags ?? "")
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const { supabase, user } = await requireUser();
    const { error } = await supabase.from("transactions").insert({
      user_id: user.id,
      type: parsed.data.type,
      description: parsed.data.description.trim(),
      amount_cents: amountCents,
      category_id: parsed.data.category_id,
      account_id: parsed.data.account_id,
      competence_date: parsed.data.competence_date,
      payment_date:
        parsed.data.status === "pending"
          ? null
          : parsed.data.payment_date || parsed.data.competence_date,
      status: parsed.data.status,
      notes: parsed.data.notes?.trim() || null,
      tags,
    });

    if (error) return { ok: false, error: error.message };
    revalidateFinance();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Erro ao salvar transação." };
  }
}

export async function updateTransactionAction(id: string, input: unknown): Promise<ActionResult> {
  try {
    const parsed = transactionSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
    }
    const amountCents = parseBRLToCents(parsed.data.amount);
    if (!amountCents || amountCents <= 0) return { ok: false, error: "Valor inválido." };

    const tags = (parsed.data.tags ?? "")
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const { supabase, user } = await requireUser();
    const { error } = await supabase
      .from("transactions")
      .update({
        type: parsed.data.type,
        description: parsed.data.description.trim(),
        amount_cents: amountCents,
        category_id: parsed.data.category_id,
        account_id: parsed.data.account_id,
        competence_date: parsed.data.competence_date,
        payment_date:
          parsed.data.status === "pending"
            ? null
            : parsed.data.payment_date || parsed.data.competence_date,
        status: parsed.data.status,
        notes: parsed.data.notes?.trim() || null,
        tags,
      })
      .eq("id", id)
      .eq("user_id", user.id);

    if (error) return { ok: false, error: error.message };
    revalidateFinance();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Erro ao atualizar transação." };
  }
}

export async function duplicateTransactionAction(id: string): Promise<ActionResult> {
  try {
    const { supabase, user } = await requireUser();
    const { data: original, error: fetchErr } = await supabase
      .from("transactions")
      .select("*")
      .eq("id", id)
      .eq("user_id", user.id)
      .single();

    if (fetchErr || !original) return { ok: false, error: "Transação não encontrada." };

    const today = todayISO();
    const { error } = await supabase.from("transactions").insert({
      user_id: user.id,
      type: original.type,
      description: `${original.description} (cópia)`,
      amount_cents: original.amount_cents,
      category_id: original.category_id,
      account_id: original.account_id,
      destination_account_id: original.destination_account_id,
      competence_date: today,
      payment_date: original.status === "pending" ? null : today,
      status: original.status,
      notes: original.notes,
      tags: original.tags ?? [],
    });

    if (error) return { ok: false, error: error.message };
    revalidateFinance();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Erro ao duplicar." };
  }
}

export async function toggleTransactionStatusAction(
  id: string,
  nextStatus: "paid" | "received" | "pending"
): Promise<ActionResult> {
  try {
    const { supabase, user } = await requireUser();
    const { error } = await supabase
      .from("transactions")
      .update({
        status: nextStatus,
        payment_date: nextStatus === "pending" ? null : todayISO(),
      })
      .eq("id", id)
      .eq("user_id", user.id);
    if (error) return { ok: false, error: error.message };
    revalidateFinance();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Erro ao atualizar status." };
  }
}

export async function deleteTransactionAction(id: string): Promise<ActionResult> {
  try {
    const { supabase, user } = await requireUser();
    const { error } = await supabase
      .from("transactions")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);
    if (error) return { ok: false, error: error.message };
    revalidateFinance();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Erro ao excluir." };
  }
}

// -----------------------------------------------------------------------------
// CREDIT CARDS, INSTALLMENTS & INVOICE PAYMENT
// -----------------------------------------------------------------------------
export async function createCreditCardAction(input: unknown): Promise<ActionResult> {
  try {
    const parsed = creditCardSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
    }
    const limitCents = parseBRLToCents(parsed.data.credit_limit);
    if (limitCents === null || limitCents < 0) return { ok: false, error: "Limite inválido." };

    const { supabase, user } = await requireUser();
    const { error } = await supabase.from("credit_cards").insert({
      user_id: user.id,
      name: parsed.data.name.trim(),
      institution: parsed.data.institution.trim(),
      credit_limit_cents: limitCents,
      closing_day: parsed.data.closing_day,
      due_day: parsed.data.due_day,
      color: parsed.data.color,
      last_four: parsed.data.last_four || null,
    });
    if (error) return { ok: false, error: error.message };
    revalidateFinance();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Erro ao cadastrar cartão." };
  }
}

export async function updateCreditCardAction(id: string, input: unknown): Promise<ActionResult> {
  try {
    const parsed = creditCardSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
    }
    const limitCents = parseBRLToCents(parsed.data.credit_limit);
    if (limitCents === null || limitCents < 0) return { ok: false, error: "Limite inválido." };

    const { supabase, user } = await requireUser();
    const { error } = await supabase
      .from("credit_cards")
      .update({
        name: parsed.data.name.trim(),
        institution: parsed.data.institution.trim(),
        credit_limit_cents: limitCents,
        closing_day: parsed.data.closing_day,
        due_day: parsed.data.due_day,
        color: parsed.data.color,
        last_four: parsed.data.last_four || null,
      })
      .eq("id", id)
      .eq("user_id", user.id);
    if (error) return { ok: false, error: error.message };
    revalidateFinance();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Erro ao atualizar cartão." };
  }
}

export async function createCardPurchaseAction(input: unknown): Promise<ActionResult> {
  try {
    const parsed = cardPurchaseSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
    }
    const totalCents = parseBRLToCents(parsed.data.total_amount);
    if (!totalCents || totalCents <= 0) return { ok: false, error: "Valor inválido." };

    const { supabase, user } = await requireUser();
    const { data: card, error: cardErr } = await supabase
      .from("credit_cards")
      .select("*")
      .eq("id", parsed.data.card_id)
      .eq("user_id", user.id)
      .single();

    if (cardErr || !card) return { ok: false, error: "Cartão não encontrado." };

    const parts = splitInstallments(totalCents, parsed.data.installments);
    const groupId = parsed.data.installments > 1 ? crypto.randomUUID() : null;

    const rowsToInsert = [];

    for (let i = 0; i < parts.length; i++) {
      const partAmount = parts[i]!;
      const invPeriod = computeInvoicePeriod(
        parsed.data.purchase_date,
        card.closing_day,
        card.due_day,
        i
      );

      // Upsert fatura do mês de referência
      const { data: invoice, error: invErr } = await supabase
        .from("card_invoices")
        .upsert(
          {
            user_id: user.id,
            card_id: card.id,
            reference_year: invPeriod.referenceYear,
            reference_month: invPeriod.referenceMonth,
            closing_date: invPeriod.closingDate,
            due_date: invPeriod.dueDate,
          },
          { onConflict: "card_id,reference_year,reference_month" }
        )
        .select("id")
        .single();

      if (invErr || !invoice) {
        return { ok: false, error: invErr?.message ?? "Erro ao localizar fatura." };
      }

      const label =
        parsed.data.installments > 1
          ? `${parsed.data.description.trim()} (${i + 1}/${parsed.data.installments})`
          : parsed.data.description.trim();

      rowsToInsert.push({
        user_id: user.id,
        type: "expense" as const,
        description: label,
        amount_cents: partAmount,
        category_id: parsed.data.category_id,
        card_id: card.id,
        invoice_id: invoice.id,
        installment_group_id: groupId,
        installment_number: parsed.data.installments > 1 ? i + 1 : null,
        installment_total: parsed.data.installments > 1 ? parsed.data.installments : null,
        competence_date: i === 0 ? parsed.data.purchase_date : invPeriod.closingDate,
        payment_date: null,
        status: "pending" as const,
        notes: parsed.data.notes?.trim() || null,
      });
    }

    const { error: insertErr } = await supabase.from("transactions").insert(rowsToInsert);
    if (insertErr) return { ok: false, error: insertErr.message };

    revalidateFinance();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Erro ao registrar compra." };
  }
}

export async function payCardInvoiceAction(
  invoiceId: string,
  accountId: string
): Promise<ActionResult> {
  try {
    const { supabase, user } = await requireUser();

    const { data: invoice, error: invErr } = await supabase
      .from("card_invoices")
      .select("*, credit_cards(name)")
      .eq("id", invoiceId)
      .eq("user_id", user.id)
      .single();

    if (invErr || !invoice) return { ok: false, error: "Fatura não encontrada." };
    if (invoice.status === "paid") return { ok: false, error: "Esta fatura já foi paga." };

    const { data: items, error: itemsErr } = await supabase
      .from("transactions")
      .select("id, amount_cents")
      .eq("invoice_id", invoiceId)
      .eq("user_id", user.id)
      .eq("type", "expense");

    if (itemsErr) return { ok: false, error: itemsErr.message };
    const totalCents = (items ?? []).reduce((sum, item) => sum + item.amount_cents, 0);
    if (totalCents <= 0) {
      return { ok: false, error: "Não há despesas nesta fatura para pagar." };
    }

    const today = todayISO();
    const cardName =
      (invoice.credit_cards as { name?: string } | null)?.name ?? "Cartão";

    // Registra liquidação como invoice_payment (debita conta sem duplicar despesa!)
    const { error: payErr } = await supabase.from("transactions").insert({
      user_id: user.id,
      type: "invoice_payment",
      description: `Pagamento fatura ${cardName} (${String(invoice.reference_month).padStart(2, "0")}/${invoice.reference_year})`,
      amount_cents: totalCents,
      account_id: accountId,
      card_id: invoice.card_id,
      invoice_id: invoiceId,
      competence_date: today,
      payment_date: today,
      status: "paid",
    });

    if (payErr) return { ok: false, error: payErr.message };

    // Atualiza fatura e marca itens da fatura como liquidados
    await Promise.all([
      supabase
        .from("card_invoices")
        .update({
          status: "paid",
          paid_at: new Date().toISOString(),
          paid_from_account_id: accountId,
        })
        .eq("id", invoiceId)
        .eq("user_id", user.id),
      supabase
        .from("transactions")
        .update({ status: "paid", payment_date: today })
        .eq("invoice_id", invoiceId)
        .eq("user_id", user.id)
        .eq("type", "expense"),
    ]);

    revalidateFinance();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Erro ao pagar fatura." };
  }
}

export async function deleteInstallmentGroupAction(groupId: string): Promise<ActionResult> {
  try {
    const { supabase, user } = await requireUser();
    const { error } = await supabase
      .from("transactions")
      .delete()
      .eq("installment_group_id", groupId)
      .eq("user_id", user.id)
      .eq("status", "pending");

    if (error) return { ok: false, error: error.message };
    revalidateFinance();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Erro ao cancelar parcelas." };
  }
}

// -----------------------------------------------------------------------------
// BUDGETS
// -----------------------------------------------------------------------------
export async function upsertBudgetAction(input: unknown): Promise<ActionResult> {
  try {
    const parsed = budgetSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
    }
    const plannedCents = parseBRLToCents(parsed.data.planned_amount);
    if (!plannedCents || plannedCents <= 0) return { ok: false, error: "Valor inválido." };

    const { supabase, user } = await requireUser();
    const { error } = await supabase.from("budgets").upsert(
      {
        user_id: user.id,
        category_id: parsed.data.category_id,
        month: parsed.data.month,
        year: parsed.data.year,
        planned_cents: plannedCents,
      },
      { onConflict: "user_id,category_id,year,month" }
    );

    if (error) return { ok: false, error: error.message };
    revalidateFinance();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Erro ao salvar orçamento." };
  }
}

export async function deleteBudgetAction(id: string): Promise<ActionResult> {
  try {
    const { supabase, user } = await requireUser();
    const { error } = await supabase
      .from("budgets")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);
    if (error) return { ok: false, error: error.message };
    revalidateFinance();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Erro ao excluir orçamento." };
  }
}

export async function copyPreviousMonthBudgetsAction(
  targetYear: number,
  targetMonth: number
): Promise<ActionResult<{ copied: number }>> {
  try {
    const prevMonth = targetMonth === 1 ? 12 : targetMonth - 1;
    const prevYear = targetMonth === 1 ? targetYear - 1 : targetYear;
    const { supabase, user } = await requireUser();

    const { data: prevBudgets, error } = await supabase
      .from("budgets")
      .select("category_id, planned_cents")
      .eq("user_id", user.id)
      .eq("year", prevYear)
      .eq("month", prevMonth);

    if (error) return { ok: false, error: error.message };
    if (!prevBudgets || prevBudgets.length === 0) {
      return { ok: false, error: "Nenhum orçamento encontrado no mês anterior." };
    }

    const rows = prevBudgets.map((b) => ({
      user_id: user.id,
      category_id: b.category_id,
      year: targetYear,
      month: targetMonth,
      planned_cents: b.planned_cents,
    }));

    const { error: upsertErr } = await supabase
      .from("budgets")
      .upsert(rows, { onConflict: "user_id,category_id,year,month" });

    if (upsertErr) return { ok: false, error: upsertErr.message };
    revalidateFinance();
    return { ok: true, data: { copied: rows.length } };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Erro ao copiar orçamento." };
  }
}

// -----------------------------------------------------------------------------
// RECURRING TRANSACTIONS
// -----------------------------------------------------------------------------
export async function createRecurringAction(input: unknown): Promise<ActionResult> {
  try {
    const parsed = recurringSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
    }
    const amountCents = parseBRLToCents(parsed.data.amount);
    if (!amountCents || amountCents <= 0) return { ok: false, error: "Valor inválido." };

    const { supabase, user } = await requireUser();
    const { error } = await supabase.from("recurring_transactions").insert({
      user_id: user.id,
      description: parsed.data.description.trim(),
      amount_cents: amountCents,
      type: parsed.data.type,
      category_id: parsed.data.category_id,
      account_id: parsed.data.account_id,
      frequency: parsed.data.frequency,
      custom_interval_days:
        parsed.data.frequency === "custom" ? parsed.data.custom_interval_days || 30 : null,
      start_date: parsed.data.start_date,
      end_date: parsed.data.end_date || null,
      next_due_date: parsed.data.start_date,
      notes: parsed.data.notes?.trim() || null,
    });
    if (error) return { ok: false, error: error.message };
    revalidateFinance();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Erro ao criar recorrência." };
  }
}

export async function generateRecurringOccurrenceAction(id: string): Promise<ActionResult> {
  try {
    const { supabase, user } = await requireUser();
    const { data: rec, error: fetchErr } = await supabase
      .from("recurring_transactions")
      .select("*")
      .eq("id", id)
      .eq("user_id", user.id)
      .single();

    if (fetchErr || !rec) return { ok: false, error: "Recorrência não encontrada." };
    if (!rec.is_active) return { ok: false, error: "Esta recorrência está pausada." };

    // Insere ocorrência prevista (índice único evita duplicação na mesma data!)
    const { error: insertErr } = await supabase.from("transactions").insert({
      user_id: user.id,
      type: rec.type,
      description: rec.description,
      amount_cents: rec.amount_cents,
      category_id: rec.category_id,
      account_id: rec.account_id,
      recurring_id: rec.id,
      competence_date: rec.next_due_date,
      payment_date: null,
      status: "pending",
      notes: rec.notes,
    });

    if (insertErr && insertErr.code !== "23505") {
      return { ok: false, error: insertErr.message };
    }

    const nextDue = computeNextDueDate(
      rec.next_due_date,
      rec.frequency,
      rec.custom_interval_days
    );
    const shouldDeactivate = rec.end_date ? nextDue > rec.end_date : false;

    await supabase
      .from("recurring_transactions")
      .update({
        next_due_date: nextDue,
        is_active: !shouldDeactivate,
      })
      .eq("id", rec.id)
      .eq("user_id", user.id);

    revalidateFinance();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Erro ao gerar lançamento." };
  }
}

export async function toggleRecurringActiveAction(
  id: string,
  isActive: boolean
): Promise<ActionResult> {
  try {
    const { supabase, user } = await requireUser();
    const { error } = await supabase
      .from("recurring_transactions")
      .update({ is_active: isActive })
      .eq("id", id)
      .eq("user_id", user.id);
    if (error) return { ok: false, error: error.message };
    revalidateFinance();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Erro ao alterar recorrência." };
  }
}

export async function deleteRecurringAction(id: string): Promise<ActionResult> {
  try {
    const { supabase, user } = await requireUser();
    const { error } = await supabase
      .from("recurring_transactions")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);
    if (error) return { ok: false, error: error.message };
    revalidateFinance();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Erro ao excluir recorrência." };
  }
}

// -----------------------------------------------------------------------------
// FINANCIAL GOALS
// -----------------------------------------------------------------------------
export async function createGoalAction(input: unknown): Promise<ActionResult> {
  try {
    const parsed = goalSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
    }
    const targetCents = parseBRLToCents(parsed.data.target_amount);
    if (!targetCents || targetCents <= 0) return { ok: false, error: "Valor desejado inválido." };

    const { supabase, user } = await requireUser();
    const { error } = await supabase.from("financial_goals").insert({
      user_id: user.id,
      name: parsed.data.name.trim(),
      target_cents: targetCents,
      current_cents: 0,
      target_date: parsed.data.target_date || null,
      description: parsed.data.description?.trim() || null,
      color: parsed.data.color,
      icon: parsed.data.icon,
    });
    if (error) return { ok: false, error: error.message };
    revalidateFinance();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Erro ao criar meta." };
  }
}

export async function addGoalContributionAction(input: unknown): Promise<ActionResult> {
  try {
    const parsed = goalContributionSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
    }
    const amountCents = parseBRLToCents(parsed.data.amount);
    if (!amountCents || amountCents <= 0) return { ok: false, error: "Valor inválido." };

    const { supabase, user } = await requireUser();
    const { data: goal, error: goalErr } = await supabase
      .from("financial_goals")
      .select("id, current_cents, target_cents")
      .eq("id", parsed.data.goal_id)
      .eq("user_id", user.id)
      .single();

    if (goalErr || !goal) return { ok: false, error: "Meta não encontrada." };

    const delta = parsed.data.type === "deposit" ? amountCents : -amountCents;
    const nextCurrent = Math.max(0, goal.current_cents + delta);

    const { error: insertErr } = await supabase.from("goal_contributions").insert({
      user_id: user.id,
      goal_id: goal.id,
      type: parsed.data.type,
      amount_cents: amountCents,
      contribution_date: parsed.data.contribution_date,
      notes: parsed.data.notes?.trim() || null,
    });
    if (insertErr) return { ok: false, error: insertErr.message };

    await supabase
      .from("financial_goals")
      .update({
        current_cents: nextCurrent,
        status: nextCurrent >= goal.target_cents ? "completed" : "active",
      })
      .eq("id", goal.id)
      .eq("user_id", user.id);

    revalidateFinance();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Erro ao registrar aporte." };
  }
}

export async function deleteGoalAction(id: string): Promise<ActionResult> {
  try {
    const { supabase, user } = await requireUser();
    const { error } = await supabase
      .from("financial_goals")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);
    if (error) return { ok: false, error: error.message };
    revalidateFinance();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Erro ao excluir meta." };
  }
}

// -----------------------------------------------------------------------------
// PROFILE & ONBOARDING
// -----------------------------------------------------------------------------
export async function updateProfileAction(input: unknown): Promise<ActionResult> {
  try {
    const parsed = profileSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
    }
    const { supabase, user } = await requireUser();
    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: parsed.data.full_name.trim(),
        week_starts_on: parsed.data.week_starts_on,
      })
      .eq("id", user.id);
    if (error) return { ok: false, error: error.message };
    revalidateFinance();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Erro ao atualizar perfil." };
  }
}

export async function completeOnboardingAction(): Promise<ActionResult> {
  try {
    const { supabase, user } = await requireUser();
    const { error } = await supabase
      .from("profiles")
      .update({ onboarding_completed: true })
      .eq("id", user.id);
    if (error) return { ok: false, error: error.message };
    revalidateFinance();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Erro no onboarding." };
  }
}
