-- =============================================================================
-- Migration 0002: Row Level Security (RLS) & Anti-Escalation Protections
-- Every table enforces strict user isolation with SELECT, INSERT, UPDATE, DELETE
-- =============================================================================

-- Enable RLS on all public tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.card_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recurring_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goal_contributions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------
-- PROFILES: users can read and update ONLY their own profile (except role/is_active)
-- -----------------------------------------------------------------------------
CREATE POLICY "profiles_select_own"
  ON public.profiles FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = id);

CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING ((select auth.uid()) = id)
  WITH CHECK ((select auth.uid()) = id);

-- Prevent role or is_active escalation from client/authenticated role
CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF current_setting('request.jwt.claim.role', true) = 'authenticated' THEN
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'Alteração de papel (role) não permitida pelo cliente.';
    END IF;
    IF NEW.is_active IS DISTINCT FROM OLD.is_active THEN
      RAISE EXCEPTION 'Alteração de status de conta não permitida pelo cliente.';
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_prevent_profile_privilege_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_profile_privilege_escalation();

-- -----------------------------------------------------------------------------
-- ACCOUNTS
-- -----------------------------------------------------------------------------
CREATE POLICY "accounts_select_own" ON public.accounts
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "accounts_insert_own" ON public.accounts
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "accounts_update_own" ON public.accounts
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "accounts_delete_own" ON public.accounts
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

-- -----------------------------------------------------------------------------
-- CATEGORIES
-- -----------------------------------------------------------------------------
CREATE POLICY "categories_select_own" ON public.categories
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "categories_insert_own" ON public.categories
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "categories_update_own" ON public.categories
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "categories_delete_own" ON public.categories
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

-- -----------------------------------------------------------------------------
-- CREDIT CARDS
-- -----------------------------------------------------------------------------
CREATE POLICY "credit_cards_select_own" ON public.credit_cards
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "credit_cards_insert_own" ON public.credit_cards
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "credit_cards_update_own" ON public.credit_cards
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "credit_cards_delete_own" ON public.credit_cards
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

-- -----------------------------------------------------------------------------
-- CARD INVOICES
-- -----------------------------------------------------------------------------
CREATE POLICY "card_invoices_select_own" ON public.card_invoices
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "card_invoices_insert_own" ON public.card_invoices
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "card_invoices_update_own" ON public.card_invoices
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "card_invoices_delete_own" ON public.card_invoices
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

-- -----------------------------------------------------------------------------
-- RECURRING TRANSACTIONS
-- -----------------------------------------------------------------------------
CREATE POLICY "recurring_select_own" ON public.recurring_transactions
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "recurring_insert_own" ON public.recurring_transactions
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "recurring_update_own" ON public.recurring_transactions
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "recurring_delete_own" ON public.recurring_transactions
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

-- -----------------------------------------------------------------------------
-- TRANSACTIONS
-- -----------------------------------------------------------------------------
CREATE POLICY "transactions_select_own" ON public.transactions
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "transactions_insert_own" ON public.transactions
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "transactions_update_own" ON public.transactions
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "transactions_delete_own" ON public.transactions
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

-- -----------------------------------------------------------------------------
-- BUDGETS
-- -----------------------------------------------------------------------------
CREATE POLICY "budgets_select_own" ON public.budgets
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "budgets_insert_own" ON public.budgets
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "budgets_update_own" ON public.budgets
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "budgets_delete_own" ON public.budgets
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

-- -----------------------------------------------------------------------------
-- FINANCIAL GOALS
-- -----------------------------------------------------------------------------
CREATE POLICY "goals_select_own" ON public.financial_goals
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "goals_insert_own" ON public.financial_goals
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "goals_update_own" ON public.financial_goals
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "goals_delete_own" ON public.financial_goals
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

-- -----------------------------------------------------------------------------
-- GOAL CONTRIBUTIONS
-- -----------------------------------------------------------------------------
CREATE POLICY "goal_contributions_select_own" ON public.goal_contributions
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "goal_contributions_insert_own" ON public.goal_contributions
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "goal_contributions_update_own" ON public.goal_contributions
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "goal_contributions_delete_own" ON public.goal_contributions
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

-- -----------------------------------------------------------------------------
-- NOTIFICATIONS
-- -----------------------------------------------------------------------------
CREATE POLICY "notifications_select_own" ON public.notifications
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "notifications_insert_own" ON public.notifications
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "notifications_update_own" ON public.notifications
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "notifications_delete_own" ON public.notifications
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

-- -----------------------------------------------------------------------------
-- AUDIT LOGS: No direct client access; managed strictly via server service_role
-- after server-side ADMIN verification.
-- -----------------------------------------------------------------------------
-- Intentionally NO permissive policies for anon/authenticated on audit_logs.
