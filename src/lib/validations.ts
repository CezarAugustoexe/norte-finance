import { z } from "zod";
import { parseBRLToCents } from "./money";

const moneyStringSchema = z
  .string()
  .min(1, "Informe o valor.")
  .refine((val) => {
    const cents = parseBRLToCents(val);
    return cents !== null && cents > 0;
  }, "Informe um valor válido maior que zero.");

const signedMoneyStringSchema = z
  .string()
  .min(1, "Informe o valor.")
  .refine((val) => parseBRLToCents(val) !== null, "Informe um valor monetário válido.");

export const loginSchema = z.object({
  email: z.string().email("Informe um e-mail válido."),
  password: z.string().min(6, "A senha deve ter pelo menos 6 caracteres."),
});

export const registerSchema = z
  .object({
    fullName: z.string().min(2, "Informe seu nome completo.").max(100),
    email: z.string().email("Informe um e-mail válido."),
    password: z
      .string()
      .min(8, "A senha deve ter pelo menos 8 caracteres.")
      .regex(/[A-Z]/, "Inclua ao menos uma letra maiúscula.")
      .regex(/[0-9]/, "Inclua ao menos um número."),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "As senhas não coincidem.",
    path: ["confirmPassword"],
  });

export const forgotPasswordSchema = z.object({
  email: z.string().email("Informe um e-mail válido."),
});

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "A senha deve ter pelo menos 8 caracteres.")
      .regex(/[A-Z]/, "Inclua ao menos uma letra maiúscula.")
      .regex(/[0-9]/, "Inclua ao menos um número."),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "As senhas não coincidem.",
    path: ["confirmPassword"],
  });

export const profileSchema = z.object({
  full_name: z.string().min(2, "Informe seu nome.").max(100),
  week_starts_on: z.union([z.literal(0), z.literal(1)]),
});

export const accountSchema = z.object({
  name: z.string().min(2, "Informe o nome da conta.").max(100),
  institution: z.string().max(100).optional().nullable(),
  type: z.enum(["checking", "savings", "cash", "digital", "investment"]),
  initial_balance: signedMoneyStringSchema,
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Cor inválida."),
  icon: z.string().min(1).max(40),
});

export const transferSchema = z
  .object({
    account_id: z.string().uuid("Selecione a conta de origem."),
    destination_account_id: z.string().uuid("Selecione a conta de destino."),
    amount: moneyStringSchema,
    description: z.string().min(2, "Informe uma descrição.").max(200),
    competence_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida."),
    notes: z.string().max(500).optional().nullable(),
  })
  .refine((d) => d.account_id !== d.destination_account_id, {
    message: "A conta de destino deve ser diferente da conta de origem.",
    path: ["destination_account_id"],
  });

export const categorySchema = z.object({
  name: z.string().min(2, "Informe o nome da categoria.").max(80),
  type: z.enum(["income", "expense"]),
  parent_id: z.string().uuid().optional().nullable(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Cor inválida."),
  icon: z.string().min(1).max(40),
});

export const transactionSchema = z.object({
  type: z.enum(["income", "expense"]),
  description: z.string().min(2, "Informe uma descrição.").max(240),
  amount: moneyStringSchema,
  category_id: z.string().uuid("Selecione uma categoria."),
  account_id: z.string().uuid("Selecione uma conta."),
  competence_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida."),
  payment_date: z.string().optional().nullable(),
  status: z.enum(["paid", "received", "pending"]),
  notes: z.string().max(500).optional().nullable(),
  tags: z.string().max(200).optional(),
});

export const creditCardSchema = z.object({
  name: z.string().min(2, "Informe o nome do cartão.").max(100),
  institution: z.string().min(2, "Informe a instituição.").max(100),
  credit_limit: moneyStringSchema,
  closing_day: z.coerce.number().int().min(1).max(31),
  due_day: z.coerce.number().int().min(1).max(31),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Cor inválida."),
  last_four: z
    .string()
    .regex(/^\d{4}$/, "Informe exatamente 4 dígitos.")
    .optional()
    .or(z.literal("")),
});

export const cardPurchaseSchema = z.object({
  card_id: z.string().uuid("Selecione o cartão."),
  description: z.string().min(2, "Informe a descrição da compra.").max(200),
  total_amount: moneyStringSchema,
  installments: z.coerce.number().int().min(1).max(72),
  category_id: z.string().uuid("Selecione a categoria."),
  purchase_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida."),
  notes: z.string().max(500).optional().nullable(),
});

export const budgetSchema = z.object({
  category_id: z.string().uuid("Selecione uma categoria."),
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2000).max(2100),
  planned_amount: moneyStringSchema,
});

export const recurringSchema = z.object({
  description: z.string().min(2, "Informe a descrição.").max(200),
  amount: moneyStringSchema,
  type: z.enum(["income", "expense"]),
  category_id: z.string().uuid("Selecione uma categoria."),
  account_id: z.string().uuid("Selecione uma conta."),
  frequency: z.enum(["weekly", "monthly", "yearly", "custom"]),
  custom_interval_days: z.coerce.number().int().min(1).max(365).optional().nullable(),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inicial inválida."),
  end_date: z.string().optional().nullable(),
  notes: z.string().max(500).optional().nullable(),
});

export const goalSchema = z.object({
  name: z.string().min(2, "Informe o nome da meta.").max(120),
  target_amount: moneyStringSchema,
  target_date: z.string().optional().nullable(),
  description: z.string().max(500).optional().nullable(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Cor inválida."),
  icon: z.string().min(1).max(40),
});

export const goalContributionSchema = z.object({
  goal_id: z.string().uuid(),
  type: z.enum(["deposit", "withdrawal"]),
  amount: moneyStringSchema,
  contribution_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida."),
  notes: z.string().max(300).optional().nullable(),
});
