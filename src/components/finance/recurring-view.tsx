"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  CalendarPlus,
  Loader2,
  Pause,
  Play,
  Plus,
  Repeat,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import type { Account, Category, RecurringTransaction } from "@/types/database";
import { formatDateBR, todayISO } from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import { recurringSchema } from "@/lib/validations";
import {
  createRecurringAction,
  deleteRecurringAction,
  generateRecurringOccurrenceAction,
  toggleRecurringActiveAction,
} from "@/app/actions/finance";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectNative } from "@/components/ui/select-native";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";

type RecurringValues = z.infer<typeof recurringSchema>;

const FREQ_LABELS: Record<RecurringTransaction["frequency"], string> = {
  weekly: "Semanal",
  monthly: "Mensal",
  yearly: "Anual",
  custom: "Personalizada",
};

export function RecurringView({
  recurring,
  accounts,
  categories,
}: {
  recurring: RecurringTransaction[];
  accounts: Account[];
  categories: Category[];
}) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);

  const activeAccounts = accounts.filter((a) => !a.is_archived);
  const catMap = React.useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const accMap = React.useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);

  const form = useForm<RecurringValues>({
    resolver: zodResolver(recurringSchema),
    defaultValues: {
      description: "",
      amount: "",
      type: "expense",
      category_id: categories.find((c) => c.type === "expense")?.id ?? "",
      account_id: activeAccounts[0]?.id ?? "",
      frequency: "monthly",
      custom_interval_days: 30,
      start_date: todayISO(),
      end_date: "",
      notes: "",
    },
  });

  const freq = form.watch("frequency");
  const selectedType = form.watch("type");

  async function onSubmit(values: RecurringValues) {
    setSubmitting(true);
    try {
      const res = await createRecurringAction(values);
      if (!res.ok) {
        toast.error(res.error ?? "Erro ao criar recorrência.");
        return;
      }
      toast.success("Recorrência cadastrada!");
      setModalOpen(false);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGenerate(id: string) {
    const res = await generateRecurringOccurrenceAction(id);
    if (!res.ok) {
      toast.error(res.error ?? "Erro ao lançar ocorrência.");
      return;
    }
    toast.success("Ocorrência prevista gerada sem duplicação!");
    router.refresh();
  }

  async function handleToggle(item: RecurringTransaction) {
    const res = await toggleRecurringActiveAction(item.id, !item.is_active);
    if (!res.ok) {
      toast.error(res.error ?? "Erro ao atualizar.");
      return;
    }
    toast.success(item.is_active ? "Recorrência pausada." : "Recorrência reativada.");
    router.refresh();
  }

  async function handleDelete(id: string) {
    const res = await deleteRecurringAction(id);
    if (!res.ok) {
      toast.error(res.error ?? "Erro ao excluir.");
      return;
    }
    toast.success("Recorrência excluída.");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Contas recorrentes & despesas fixas
          </h1>
          <p className="text-sm text-muted-foreground">
            Aluguel, internet, streaming, academia e receitas fixas com geração sem duplicação.
          </p>
        </div>
        <Button onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Nova recorrência
        </Button>
      </div>

      {recurring.length === 0 ? (
        <EmptyState
          icon={Repeat}
          title="Nenhuma conta recorrente cadastrada"
          description="Cadastre despesas fixas e assinaturas para prever seus compromissos mensais."
          action={
            <Button onClick={() => setModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Cadastrar primeira recorrência
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {recurring.map((item) => (
            <Card key={item.id} className={!item.is_active ? "opacity-65" : ""}>
              <CardContent className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{item.description}</p>
                    <p className="text-xs text-muted-foreground">
                      {catMap.get(item.category_id ?? "")?.name ?? "—"} ·{" "}
                      {accMap.get(item.account_id ?? "")?.name ?? "—"}
                    </p>
                  </div>
                  <Badge variant={item.is_active ? "success" : "secondary"}>
                    {item.is_active ? FREQ_LABELS[item.frequency] : "Pausada"}
                  </Badge>
                </div>

                <div className="flex items-baseline justify-between">
                  <p className="text-xl font-mono tabular-nums font-semibold">
                    {formatBRL(item.amount_cents)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Próx.: {formatDateBR(item.next_due_date)}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-border gap-1">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!item.is_active}
                    onClick={() => handleGenerate(item.id)}
                  >
                    <CalendarPlus className="h-3.5 w-3.5" />
                    Lançar previsto
                  </Button>
                  <div className="flex items-center gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      aria-label={item.is_active ? "Pausar" : "Reativar"}
                      onClick={() => handleToggle(item)}
                    >
                      {item.is_active ? (
                        <Pause className="h-3.5 w-3.5" />
                      ) : (
                        <Play className="h-3.5 w-3.5" />
                      )}
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      aria-label="Excluir"
                      onClick={() => handleDelete(item.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nova conta recorrente</DialogTitle>
            <DialogDescription>
              Configure a frequência e a conta de pagamento da despesa ou receita fixa.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="rec-desc">Descrição</Label>
                <Input id="rec-desc" placeholder="Ex: Aluguel, Internet Fibra..." {...form.register("description")} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rec-type">Tipo</Label>
                <SelectNative id="rec-type" {...form.register("type")}>
                  <option value="expense">Despesa</option>
                  <option value="income">Receita</option>
                </SelectNative>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rec-amount">Valor (R$)</Label>
                <Input id="rec-amount" placeholder="0,00" inputMode="decimal" {...form.register("amount")} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rec-cat">Categoria</Label>
                <SelectNative id="rec-cat" {...form.register("category_id")}>
                  {categories
                    .filter((c) => c.type === selectedType)
                    .map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                </SelectNative>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rec-acc">Conta</Label>
                <SelectNative id="rec-acc" {...form.register("account_id")}>
                  {activeAccounts.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </SelectNative>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rec-freq">Frequência</Label>
                <SelectNative id="rec-freq" {...form.register("frequency")}>
                  <option value="weekly">Semanal</option>
                  <option value="monthly">Mensal</option>
                  <option value="yearly">Anual</option>
                  <option value="custom">Personalizada (dias)</option>
                </SelectNative>
              </div>
              {freq === "custom" && (
                <div className="space-y-1.5">
                  <Label htmlFor="rec-days">Intervalo em dias</Label>
                  <Input id="rec-days" type="number" min={1} max={365} {...form.register("custom_interval_days")} />
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="rec-start">Data inicial</Label>
                <Input id="rec-start" type="date" {...form.register("start_date")} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rec-end">Data final (opcional)</Label>
                <Input id="rec-end" type="date" {...form.register("end_date")} />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Salvar recorrência
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
