"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { transactionSchema } from "@/lib/validations";
import { todayISO } from "@/lib/dates";
import {
  createTransactionAction,
  updateTransactionAction,
} from "@/app/actions/finance";
import type { Account, Category, Transaction } from "@/types/database";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectNative } from "@/components/ui/select-native";

type FormValues = z.infer<typeof transactionSchema>;

interface TransactionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accounts: Account[];
  categories: Category[];
  editing?: Transaction | null;
  defaultType?: "income" | "expense";
}

export function TransactionModal({
  open,
  onOpenChange,
  accounts,
  categories,
  editing = null,
  defaultType = "expense",
}: TransactionModalProps) {
  const router = useRouter();
  const [submitting, setSubmitting] = React.useState(false);

  const initialType: "income" | "expense" =
    editing?.type === "income" ? "income" : editing?.type === "expense" ? "expense" : defaultType;

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(transactionSchema),
    defaultValues: {
      type: initialType,
      description: editing?.description ?? "",
      amount: editing ? (editing.amount_cents / 100).toFixed(2).replace(".", ",") : "",
      category_id: editing?.category_id ?? "",
      account_id: editing?.account_id ?? accounts[0]?.id ?? "",
      competence_date: editing?.competence_date ?? todayISO(),
      payment_date: editing?.payment_date ?? todayISO(),
      status: editing?.status ?? (initialType === "income" ? "received" : "paid"),
      notes: editing?.notes ?? "",
      tags: editing?.tags?.join(", ") ?? "",
    },
  });

  const selectedType = watch("type");
  const filteredCategories = React.useMemo(
    () => categories.filter((c) => c.type === selectedType),
    [categories, selectedType]
  );

  React.useEffect(() => {
    if (open) {
      const nextType: "income" | "expense" =
        editing?.type === "income"
          ? "income"
          : editing?.type === "expense"
          ? "expense"
          : defaultType;
      const firstCat = categories.find((c) => c.type === nextType)?.id ?? "";
      reset({
        type: nextType,
        description: editing?.description ?? "",
        amount: editing ? (editing.amount_cents / 100).toFixed(2).replace(".", ",") : "",
        category_id: editing?.category_id ?? firstCat,
        account_id: editing?.account_id ?? accounts[0]?.id ?? "",
        competence_date: editing?.competence_date ?? todayISO(),
        payment_date: editing?.payment_date ?? todayISO(),
        status: editing?.status ?? (nextType === "income" ? "received" : "paid"),
        notes: editing?.notes ?? "",
        tags: editing?.tags?.join(", ") ?? "",
      });
    }
  }, [open, editing, defaultType, accounts, categories, reset]);

  async function onSubmit(values: FormValues) {
    setSubmitting(true);
    try {
      const res = editing
        ? await updateTransactionAction(editing.id, values)
        : await createTransactionAction(values);

      if (!res.ok) {
        toast.error(res.error ?? "Não foi possível salvar.");
        return;
      }

      toast.success(editing ? "Movimentação atualizada!" : "Movimentação registrada!");
      onOpenChange(false);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {editing ? "Editar movimentação" : "Nova movimentação"}
          </DialogTitle>
          <DialogDescription>
            Registre uma receita ou despesa em uma de suas contas financeiras.
          </DialogDescription>
        </DialogHeader>

        {accounts.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
            Cadastre pelo menos uma conta em <strong>Contas</strong> antes de lançar
            movimentações.
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant={selectedType === "expense" ? "destructive" : "outline"}
                onClick={() => {
                  setValue("type", "expense");
                  setValue("status", "paid");
                  const first = categories.find((c) => c.type === "expense")?.id ?? "";
                  setValue("category_id", first);
                }}
              >
                Despesa
              </Button>
              <Button
                type="button"
                variant={selectedType === "income" ? "default" : "outline"}
                onClick={() => {
                  setValue("type", "income");
                  setValue("status", "received");
                  const first = categories.find((c) => c.type === "income")?.id ?? "";
                  setValue("category_id", first);
                }}
              >
                Receita
              </Button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="tx-description">Descrição</Label>
                <Input
                  id="tx-description"
                  placeholder="Ex: Supermercado, Salário mensal..."
                  {...register("description")}
                />
                {errors.description && (
                  <p className="text-xs text-destructive">{errors.description.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="tx-amount">Valor (R$)</Label>
                <Input
                  id="tx-amount"
                  placeholder="0,00"
                  inputMode="decimal"
                  {...register("amount")}
                />
                {errors.amount && (
                  <p className="text-xs text-destructive">{errors.amount.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="tx-status">Status</Label>
                <SelectNative id="tx-status" {...register("status")}>
                  {selectedType === "income" ? (
                    <option value="received">Recebido</option>
                  ) : (
                    <option value="paid">Pago</option>
                  )}
                  <option value="pending">Pendente</option>
                </SelectNative>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="tx-category">Categoria</Label>
                <SelectNative id="tx-category" {...register("category_id")}>
                  <option value="">Selecione...</option>
                  {filteredCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </SelectNative>
                {errors.category_id && (
                  <p className="text-xs text-destructive">{errors.category_id.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="tx-account">Conta</Label>
                <SelectNative id="tx-account" {...register("account_id")}>
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name}
                    </option>
                  ))}
                </SelectNative>
                {errors.account_id && (
                  <p className="text-xs text-destructive">{errors.account_id.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="tx-comp-date">Data de competência</Label>
                <Input id="tx-comp-date" type="date" {...register("competence_date")} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="tx-pay-date">Data de pagamento</Label>
                <Input id="tx-pay-date" type="date" {...register("payment_date")} />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="tx-tags">Tags (opcional, separadas por vírgula)</Label>
                <Input
                  id="tx-tags"
                  placeholder="trabalho, casa, reembolso"
                  {...register("tags")}
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="tx-notes">Observações (opcional)</Label>
                <Input id="tx-notes" placeholder="Detalhes adicionais..." {...register("notes")} />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {editing ? "Salvar alterações" : "Registrar"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
