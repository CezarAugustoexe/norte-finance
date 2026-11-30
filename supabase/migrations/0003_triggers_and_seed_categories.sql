-- =============================================================================
-- Migration 0003: Automatic Profile Creation, Default Categories & Timestamps
-- =============================================================================

-- Updated_at helper
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_accounts_updated_at BEFORE UPDATE ON public.accounts FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_categories_updated_at BEFORE UPDATE ON public.categories FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_credit_cards_updated_at BEFORE UPDATE ON public.credit_cards FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_card_invoices_updated_at BEFORE UPDATE ON public.card_invoices FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_recurring_updated_at BEFORE UPDATE ON public.recurring_transactions FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_transactions_updated_at BEFORE UPDATE ON public.transactions FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_budgets_updated_at BEFORE UPDATE ON public.budgets FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_goals_updated_at BEFORE UPDATE ON public.financial_goals FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Auto-create profile + default Brazilian categories on new auth.users signup
-- Note: role is ALWAYS 'USER' on public signup.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, role, is_active)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    NEW.email,
    'USER',
    true
  )
  ON CONFLICT (id) DO NOTHING;

  -- Default Expense Categories (11)
  INSERT INTO public.categories (user_id, name, type, color, icon, is_default) VALUES
    (NEW.id, 'Alimentação', 'expense', '#EF4444', 'utensils', true),
    (NEW.id, 'Moradia', 'expense', '#F97316', 'home', true),
    (NEW.id, 'Transporte', 'expense', '#3B82F6', 'car', true),
    (NEW.id, 'Saúde', 'expense', '#10B981', 'heart-pulse', true),
    (NEW.id, 'Educação', 'expense', '#8B5CF6', 'graduation-cap', true),
    (NEW.id, 'Lazer', 'expense', '#EC4899', 'gamepad-2', true),
    (NEW.id, 'Compras', 'expense', '#F59E0B', 'shopping-bag', true),
    (NEW.id, 'Assinaturas', 'expense', '#6366F1', 'repeat', true),
    (NEW.id, 'Contas e serviços', 'expense', '#0EA5E9', 'receipt', true),
    (NEW.id, 'Viagens', 'expense', '#14B8A6', 'plane', true),
    (NEW.id, 'Outros', 'expense', '#64748B', 'circle-ellipsis', true);

  -- Default Income Categories (6)
  INSERT INTO public.categories (user_id, name, type, color, icon, is_default) VALUES
    (NEW.id, 'Salário', 'income', '#059669', 'briefcase', true),
    (NEW.id, 'Freelance', 'income', '#0D9488', 'laptop', true),
    (NEW.id, 'Investimentos', 'income', '#2563EB', 'trending-up', true),
    (NEW.id, 'Vendas', 'income', '#7C3AED', 'store', true),
    (NEW.id, 'Presentes', 'income', '#DB2777', 'gift', true),
    (NEW.id, 'Outros', 'income', '#64748B', 'plus-circle', true);

  RETURN NEW;
END;
$$;

-- Revoke direct RPC execution from public/anon/authenticated
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();
