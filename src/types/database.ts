export type UserRole = "USER" | "ADMIN";
export type AccountType = "checking" | "savings" | "cash" | "digital" | "investment";
export type CategoryType = "income" | "expense";
export type TransactionType = "income" | "expense" | "transfer" | "invoice_payment";
export type TransactionStatus = "paid" | "received" | "pending";
export type InvoiceStatus = "open" | "closed" | "paid" | "overdue";
export type RecurrenceFrequency = "weekly" | "monthly" | "yearly" | "custom";
export type GoalStatus = "active" | "completed" | "paused";
export type ContributionType = "deposit" | "withdrawal";
export type NotificationType = "info" | "warning" | "alert" | "success";

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  avatar_url: string | null;
  role: UserRole;
  is_active: boolean;
  week_starts_on: 0 | 1;
  onboarding_completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface Account {
  id: string;
  user_id: string;
  name: string;
  institution: string | null;
  type: AccountType;
  initial_balance_cents: number;
  color: string;
  icon: string;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  user_id: string;
  parent_id: string | null;
  name: string;
  type: CategoryType;
  color: string;
  icon: string;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreditCard {
  id: string;
  user_id: string;
  name: string;
  institution: string;
  credit_limit_cents: number;
  closing_day: number;
  due_day: number;
  color: string;
  last_four: string | null;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface CardInvoice {
  id: string;
  user_id: string;
  card_id: string;
  reference_month: number;
  reference_year: number;
  closing_date: string;
  due_date: string;
  status: InvoiceStatus;
  paid_at: string | null;
  paid_from_account_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface Transaction {
  id: string;
  user_id: string;
  type: TransactionType;
  description: string;
  amount_cents: number;
  category_id: string | null;
  account_id: string | null;
  destination_account_id: string | null;
  card_id: string | null;
  invoice_id: string | null;
  recurring_id: string | null;
  installment_group_id: string | null;
  installment_number: number | null;
  installment_total: number | null;
  competence_date: string;
  payment_date: string | null;
  status: TransactionStatus;
  notes: string | null;
  tags: string[];
  receipt_path: string | null;
  created_at: string;
  updated_at: string;
}

export interface Budget {
  id: string;
  user_id: string;
  category_id: string;
  month: number;
  year: number;
  planned_cents: number;
  created_at: string;
  updated_at: string;
}

export interface RecurringTransaction {
  id: string;
  user_id: string;
  description: string;
  amount_cents: number;
  type: CategoryType;
  category_id: string | null;
  account_id: string | null;
  card_id: string | null;
  frequency: RecurrenceFrequency;
  custom_interval_days: number | null;
  start_date: string;
  end_date: string | null;
  next_due_date: string;
  is_active: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface FinancialGoal {
  id: string;
  user_id: string;
  name: string;
  target_cents: number;
  current_cents: number;
  target_date: string | null;
  description: string | null;
  color: string;
  icon: string;
  status: GoalStatus;
  created_at: string;
  updated_at: string;
}

export interface GoalContribution {
  id: string;
  user_id: string;
  goal_id: string;
  account_id: string | null;
  type: ContributionType;
  amount_cents: number;
  contribution_date: string;
  notes: string | null;
  created_at: string;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: NotificationType;
  is_read: boolean;
  link: string | null;
  created_at: string;
}

export interface AuditLog {
  id: string;
  actor_id: string | null;
  action: string;
  target_user_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}
