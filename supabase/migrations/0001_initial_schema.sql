-- =============================================================================
-- Migration 0001: Initial Relational Schema for Norte Finance
-- Precision: All monetary values stored as BIGINT in centavos (BRL * 100)
-- Timezone: America/Sao_Paulo handled at application & date-boundary layer
-- =============================================================================

-- Custom Enums
CREATE TYPE public.user_role AS ENUM ('USER', 'ADMIN');
CREATE TYPE public.account_type AS ENUM ('checking', 'savings', 'cash', 'digital', 'investment');
CREATE TYPE public.category_type AS ENUM ('income', 'expense');
CREATE TYPE public.transaction_type AS ENUM ('income', 'expense', 'transfer', 'invoice_payment');
CREATE TYPE public.transaction_status AS ENUM ('paid', 'received', 'pending');
CREATE TYPE public.invoice_status AS ENUM ('open', 'closed', 'paid', 'overdue');
CREATE TYPE public.recurrence_frequency AS ENUM ('weekly', 'monthly', 'yearly', 'custom');
CREATE TYPE public.goal_status AS ENUM ('active', 'completed', 'paused');
CREATE TYPE public.contribution_type AS ENUM ('deposit', 'withdrawal');
CREATE TYPE public.notification_type AS ENUM ('info', 'warning', 'alert', 'success');

-- -----------------------------------------------------------------------------
-- 1. PROFILES
-- -----------------------------------------------------------------------------
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL,
  avatar_url TEXT,
  role public.user_role NOT NULL DEFAULT 'USER',
  is_active BOOLEAN NOT NULL DEFAULT true,
  week_starts_on SMALLINT NOT NULL DEFAULT 0 CHECK (week_starts_on IN (0, 1)),
  onboarding_completed BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_profiles_role ON public.profiles(role);
CREATE INDEX idx_profiles_is_active ON public.profiles(is_active);
CREATE INDEX idx_profiles_created_at ON public.profiles(created_at DESC);

-- -----------------------------------------------------------------------------
-- 2. ACCOUNTS
-- -----------------------------------------------------------------------------
CREATE TABLE public.accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) > 0 AND char_length(name) <= 100),
  institution TEXT,
  type public.account_type NOT NULL DEFAULT 'checking',
  initial_balance_cents BIGINT NOT NULL DEFAULT 0,
  color TEXT NOT NULL DEFAULT '#059669',
  icon TEXT NOT NULL DEFAULT 'landmark',
  is_archived BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_accounts_user_id ON public.accounts(user_id);
CREATE INDEX idx_accounts_user_active ON public.accounts(user_id, is_archived);

-- -----------------------------------------------------------------------------
-- 3. CATEGORIES (with subcategories via parent_id)
-- -----------------------------------------------------------------------------
CREATE TABLE public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  parent_id UUID REFERENCES public.categories(id) ON DELETE RESTRICT,
  name TEXT NOT NULL CHECK (char_length(trim(name)) > 0 AND char_length(name) <= 80),
  type public.category_type NOT NULL,
  color TEXT NOT NULL DEFAULT '#64748B',
  icon TEXT NOT NULL DEFAULT 'tag',
  is_default BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_categories_user_id ON public.categories(user_id);
CREATE INDEX idx_categories_user_type ON public.categories(user_id, type);
CREATE INDEX idx_categories_parent_id ON public.categories(parent_id) WHERE parent_id IS NOT NULL;

-- -----------------------------------------------------------------------------
-- 4. CREDIT CARDS
-- -----------------------------------------------------------------------------
CREATE TABLE public.credit_cards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) > 0 AND char_length(name) <= 100),
  institution TEXT NOT NULL DEFAULT '',
  credit_limit_cents BIGINT NOT NULL CHECK (credit_limit_cents >= 0),
  closing_day SMALLINT NOT NULL CHECK (closing_day BETWEEN 1 AND 31),
  due_day SMALLINT NOT NULL CHECK (due_day BETWEEN 1 AND 31),
  color TEXT NOT NULL DEFAULT '#1E293B',
  last_four VARCHAR(4),
  is_archived BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_credit_cards_user_id ON public.credit_cards(user_id);

-- -----------------------------------------------------------------------------
-- 5. CARD INVOICES
-- -----------------------------------------------------------------------------
CREATE TABLE public.card_invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  card_id UUID NOT NULL REFERENCES public.credit_cards(id) ON DELETE CASCADE,
  reference_month SMALLINT NOT NULL CHECK (reference_month BETWEEN 1 AND 12),
  reference_year SMALLINT NOT NULL CHECK (reference_year BETWEEN 2000 AND 2100),
  closing_date DATE NOT NULL,
  due_date DATE NOT NULL,
  status public.invoice_status NOT NULL DEFAULT 'open',
  paid_at TIMESTAMPTZ,
  paid_from_account_id UUID REFERENCES public.accounts(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (card_id, reference_year, reference_month)
);

CREATE INDEX idx_card_invoices_user_card ON public.card_invoices(user_id, card_id);
CREATE INDEX idx_card_invoices_due_date ON public.card_invoices(user_id, due_date);

-- -----------------------------------------------------------------------------
-- 6. RECURRING TRANSACTIONS
-- -----------------------------------------------------------------------------
CREATE TABLE public.recurring_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  description TEXT NOT NULL CHECK (char_length(trim(description)) > 0 AND char_length(description) <= 200),
  amount_cents BIGINT NOT NULL CHECK (amount_cents > 0),
  type public.category_type NOT NULL,
  category_id UUID REFERENCES public.categories(id) ON DELETE RESTRICT,
  account_id UUID REFERENCES public.accounts(id) ON DELETE RESTRICT,
  card_id UUID REFERENCES public.credit_cards(id) ON DELETE RESTRICT,
  frequency public.recurrence_frequency NOT NULL DEFAULT 'monthly',
  custom_interval_days INT CHECK (custom_interval_days IS NULL OR custom_interval_days > 0),
  start_date DATE NOT NULL,
  end_date DATE,
  next_due_date DATE NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_recurring_user_active ON public.recurring_transactions(user_id, is_active, next_due_date);

-- -----------------------------------------------------------------------------
-- 7. TRANSACTIONS (Unified Ledger: income, expense, transfer, invoice_payment)
-- -----------------------------------------------------------------------------
CREATE TABLE public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type public.transaction_type NOT NULL,
  description TEXT NOT NULL CHECK (char_length(trim(description)) > 0 AND char_length(description) <= 240),
  amount_cents BIGINT NOT NULL CHECK (amount_cents > 0),
  category_id UUID REFERENCES public.categories(id) ON DELETE RESTRICT,
  account_id UUID REFERENCES public.accounts(id) ON DELETE RESTRICT,
  destination_account_id UUID REFERENCES public.accounts(id) ON DELETE RESTRICT,
  card_id UUID REFERENCES public.credit_cards(id) ON DELETE RESTRICT,
  invoice_id UUID REFERENCES public.card_invoices(id) ON DELETE RESTRICT,
  recurring_id UUID REFERENCES public.recurring_transactions(id) ON DELETE SET NULL,
  installment_group_id UUID,
  installment_number SMALLINT CHECK (installment_number IS NULL OR installment_number > 0),
  installment_total SMALLINT CHECK (installment_total IS NULL OR installment_total > 0),
  competence_date DATE NOT NULL,
  payment_date DATE,
  status public.transaction_status NOT NULL DEFAULT 'paid',
  notes TEXT,
  tags TEXT[] NOT NULL DEFAULT '{}',
  receipt_path TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_transfer_accounts CHECK (
    type <> 'transfer' OR (
      account_id IS NOT NULL
      AND destination_account_id IS NOT NULL
      AND account_id <> destination_account_id
    )
  ),
  CONSTRAINT chk_installment_bounds CHECK (
    installment_number IS NULL
    OR (installment_total IS NOT NULL AND installment_number <= installment_total)
  )
);

CREATE INDEX idx_transactions_user_date ON public.transactions(user_id, competence_date DESC);
CREATE INDEX idx_transactions_user_account ON public.transactions(user_id, account_id) WHERE account_id IS NOT NULL;
CREATE INDEX idx_transactions_user_dest_account ON public.transactions(user_id, destination_account_id) WHERE destination_account_id IS NOT NULL;
CREATE INDEX idx_transactions_user_category ON public.transactions(user_id, category_id) WHERE category_id IS NOT NULL;
CREATE INDEX idx_transactions_user_invoice ON public.transactions(user_id, invoice_id) WHERE invoice_id IS NOT NULL;
CREATE INDEX idx_transactions_user_card ON public.transactions(user_id, card_id) WHERE card_id IS NOT NULL;
CREATE INDEX idx_transactions_installment_group ON public.transactions(user_id, installment_group_id) WHERE installment_group_id IS NOT NULL;
CREATE INDEX idx_transactions_user_status ON public.transactions(user_id, status, competence_date);
CREATE UNIQUE INDEX idx_transactions_recurring_dedup
  ON public.transactions(user_id, recurring_id, competence_date)
  WHERE recurring_id IS NOT NULL;

-- -----------------------------------------------------------------------------
-- 8. BUDGETS
-- -----------------------------------------------------------------------------
CREATE TABLE public.budgets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  month SMALLINT NOT NULL CHECK (month BETWEEN 1 AND 12),
  year SMALLINT NOT NULL CHECK (year BETWEEN 2000 AND 2100),
  planned_cents BIGINT NOT NULL CHECK (planned_cents > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, category_id, year, month)
);

CREATE INDEX idx_budgets_user_period ON public.budgets(user_id, year, month);

-- -----------------------------------------------------------------------------
-- 9. FINANCIAL GOALS & CONTRIBUTIONS
-- -----------------------------------------------------------------------------
CREATE TABLE public.financial_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) > 0 AND char_length(name) <= 120),
  target_cents BIGINT NOT NULL CHECK (target_cents > 0),
  current_cents BIGINT NOT NULL DEFAULT 0 CHECK (current_cents >= 0),
  target_date DATE,
  description TEXT,
  color TEXT NOT NULL DEFAULT '#059669',
  icon TEXT NOT NULL DEFAULT 'target',
  status public.goal_status NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_financial_goals_user_id ON public.financial_goals(user_id);

CREATE TABLE public.goal_contributions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  goal_id UUID NOT NULL REFERENCES public.financial_goals(id) ON DELETE CASCADE,
  account_id UUID REFERENCES public.accounts(id) ON DELETE SET NULL,
  type public.contribution_type NOT NULL DEFAULT 'deposit',
  amount_cents BIGINT NOT NULL CHECK (amount_cents > 0),
  contribution_date DATE NOT NULL DEFAULT CURRENT_DATE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_goal_contributions_user_goal ON public.goal_contributions(user_id, goal_id, contribution_date DESC);

-- -----------------------------------------------------------------------------
-- 10. NOTIFICATIONS
-- -----------------------------------------------------------------------------
CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type public.notification_type NOT NULL DEFAULT 'info',
  is_read BOOLEAN NOT NULL DEFAULT false,
  link TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_notifications_user_unread ON public.notifications(user_id, is_read, created_at DESC);

-- -----------------------------------------------------------------------------
-- 11. AUDIT LOGS (Administrative Actions Only)
-- -----------------------------------------------------------------------------
CREATE TABLE public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target_user_id UUID,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_logs_created_at ON public.audit_logs(created_at DESC);
CREATE INDEX idx_audit_logs_actor ON public.audit_logs(actor_id);
