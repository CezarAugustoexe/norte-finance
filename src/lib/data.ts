import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type {
  Account,
  Budget,
  CardInvoice,
  Category,
  CreditCard,
  FinancialGoal,
  GoalContribution,
  NotificationItem,
  Profile,
  RecurringTransaction,
  Transaction,
} from "@/types/database";

export const getAuthenticatedContext = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single<Profile>();

  if (profile && !profile.is_active) {
    await supabase.auth.signOut();
    redirect("/login?error=account-disabled");
  }

  const safeProfile: Profile = profile ?? {
    id: user.id,
    full_name: (user.user_metadata?.full_name as string) || user.email?.split("@")[0] || "Usuário",
    email: user.email || "",
    avatar_url: null,
    role: "USER",
    is_active: true,
    week_starts_on: 0,
    onboarding_completed: false,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  return { supabase, user, profile: safeProfile };
});

export interface FinancialSnapshot {
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  cards: CreditCard[];
  invoices: CardInvoice[];
  budgets: Budget[];
  recurring: RecurringTransaction[];
  goals: FinancialGoal[];
  goalContributions: GoalContribution[];
  notifications: NotificationItem[];
}

export const getFinancialSnapshot = cache(async (): Promise<FinancialSnapshot> => {
  const { supabase, user } = await getAuthenticatedContext();

  const [
    accountsRes,
    categoriesRes,
    transactionsRes,
    cardsRes,
    invoicesRes,
    budgetsRes,
    recurringRes,
    goalsRes,
    contributionsRes,
    notificationsRes,
  ] = await Promise.all([
    supabase
      .from("accounts")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: true }),
    supabase
      .from("categories")
      .select("*")
      .eq("user_id", user.id)
      .order("name", { ascending: true }),
    supabase
      .from("transactions")
      .select("*")
      .eq("user_id", user.id)
      .order("competence_date", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("credit_cards")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: true }),
    supabase
      .from("card_invoices")
      .select("*")
      .eq("user_id", user.id)
      .order("reference_year", { ascending: false })
      .order("reference_month", { ascending: false }),
    supabase
      .from("budgets")
      .select("*")
      .eq("user_id", user.id)
      .order("year", { ascending: false })
      .order("month", { ascending: false }),
    supabase
      .from("recurring_transactions")
      .select("*")
      .eq("user_id", user.id)
      .order("next_due_date", { ascending: true }),
    supabase
      .from("financial_goals")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: true }),
    supabase
      .from("goal_contributions")
      .select("*")
      .eq("user_id", user.id)
      .order("contribution_date", { ascending: false }),
    supabase
      .from("notifications")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  return {
    accounts: (accountsRes.data ?? []) as Account[],
    categories: (categoriesRes.data ?? []) as Category[],
    transactions: (transactionsRes.data ?? []) as Transaction[],
    cards: (cardsRes.data ?? []) as CreditCard[],
    invoices: (invoicesRes.data ?? []) as CardInvoice[],
    budgets: (budgetsRes.data ?? []) as Budget[],
    recurring: (recurringRes.data ?? []) as RecurringTransaction[],
    goals: (goalsRes.data ?? []) as FinancialGoal[],
    goalContributions: (contributionsRes.data ?? []) as GoalContribution[],
    notifications: (notificationsRes.data ?? []) as NotificationItem[],
  };
});
