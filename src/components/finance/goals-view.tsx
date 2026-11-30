"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Loader2,
  Plus,
  Target,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import type { FinancialGoal, GoalContribution } from "@/types/database";
import { calculatePercentage, formatBRL } from "@/lib/money";
import { formatDateBR, todayISO } from "@/lib/dates";
import { goalContributionSchema, goalSchema } from "@/lib/validations";
import { COLOR_SWATCHES } from "@/lib/icons";
import {
  addGoalContributionAction,
  createGoalAction,
  deleteGoalAction,
} from "@/app/actions/finance";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";

type GoalValues = z.infer<typeof goalSchema>;
type ContribValues = z.infer<typeof goalContributionSchema>;

export function GoalsView({
  goals,
  contributions,
}: {
  goals: FinancialGoal[];
  contributions: GoalContribution[];
}) {
  const router = useRouter();
  const [goalModalOpen, setGoalModalOpen] = React.useState(false);
  const [contribGoal, setContribGoal] = React.useState<FinancialGoal | null>(null);
  const [contribType, setContribType] = React.useState<"deposit" | "withdrawal">("deposit");
  const [submitting, setSubmitting] = React.useState(false);

  const goalForm = useForm<GoalValues>({
    resolver: zodResolver(goalSchema),
    defaultValues: {
      name: "",
      target_amount: "",
      target_date: "",
      description: "",
      color: "#059669",
      icon: "target",
    },
  });

  const contribForm = useForm<ContribValues>({
    resolver: zodResolver(goalContributionSchema),
    defaultValues: {
      goal_id: "",
      type: "deposit",
      amount: "",
      contribution_date: todayISO(),
      notes: "",
    },
  });

  async function onCreateGoal(values: GoalValues) {
    setSubmitting(true);
    try {
      const res = await createGoalAction(values);
      if (!res.ok) {
        toast.error(res.error ?? "Erro ao criar meta.");
        return;
      }
      toast.success("Meta financeira criada!");
      setGoalModalOpen(false);
      goalForm.reset();
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function onAddContribution(values: ContribValues) {
    setSubmitting(true);
    try {
      const res = await addGoalContributionAction(values);
      if (!res.ok) {
        toast.error(res.error ?? "Erro ao registrar movimentação.");
        return;
      }
      toast.success(
        values.type === "deposit" ? "Aporte registrado!" : "Retirada registrada!"
      );
      setContribGoal(null);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: string) {
    const res = await deleteGoalAction(id);
    if (!res.ok) {
      toast.error(res.error ?? "Erro ao excluir.");
      return;
    }
    toast.success("Meta excluída.");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Metas financeiras</h1>
          <p className="text-sm text-muted-foreground">
            Acompanhe reserva de emergência, viagens, compras planejadas e aportes.
          </p>
        </div>
        <Button onClick={() => setGoalModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Nova meta
        </Button>
      </div>

      {goals.length === 0 ? (
        <EmptyState
          icon={Target}
          title="Nenhuma meta financeira criada"
          description="Defina objetivos como reserva de emergência ou viagem e registre seus aportes ao longo do tempo."
          action={
            <Button onClick={() => setGoalModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Criar primeira meta
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {goals.map((goal) => {
            const pct = calculatePercentage(goal.current_cents, goal.target_cents);
            const remaining = Math.max(0, goal.target_cents - goal.current_cents);
            const history = contributions.filter((c) => c.goal_id === goal.id).slice(0, 4);

            return (
              <Card key={goal.id}>
                <CardHeader className="flex flex-row items-start justify-between space-y-0">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: goal.color }}
                      />
                      <CardTitle>{goal.name}</CardTitle>
                    </div>
                    <CardDescription className="mt-1">
                      {goal.description ||
                        (goal.target_date
                          ? `Meta para ${formatDateBR(goal.target_date)}`
                          : "Sem data limite")}
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-1">
                    <Badge variant={goal.status === "completed" ? "success" : "secondary"}>
                      {pct}%
                    </Badge>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-destructive"
                      onClick={() => handleDelete(goal.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  <div className="space-y-1.5">
                    <Progress value={pct} />
                    <div className="flex justify-between text-xs font-mono tabular-nums">
                      <span>Acumulado: {formatBRL(goal.current_cents)}</span>
                      <span className="text-muted-foreground">
                        Objetivo: {formatBRL(goal.target_cents)}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Faltam <strong className="font-mono">{formatBRL(remaining)}</strong>
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      onClick={() => {
                        setContribGoal(goal);
                        setContribType("deposit");
                        contribForm.reset({
                          goal_id: goal.id,
                          type: "deposit",
                          amount: "",
                          contribution_date: todayISO(),
                          notes: "",
                        });
                      }}
                    >
                      <ArrowUpCircle className="h-3.5 w-3.5" />
                      Registrar aporte
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={goal.current_cents <= 0}
                      onClick={() => {
                        setContribGoal(goal);
                        setContribType("withdrawal");
                        contribForm.reset({
                          goal_id: goal.id,
                          type: "withdrawal",
                          amount: "",
                          contribution_date: todayISO(),
                          notes: "",
                        });
                      }}
                    >
                      <ArrowDownCircle className="h-3.5 w-3.5" />
                      Retirada
                    </Button>
                  </div>

                  {history.length > 0 && (
                    <div className="border-t border-border pt-3 space-y-1.5">
                      <p className="text-[11px] font-medium text-muted-foreground">
                        Últimas movimentações
                      </p>
                      {history.map((c) => (
                        <div key={c.id} className="flex justify-between text-xs">
                          <span className="text-muted-foreground">
                            {formatDateBR(c.contribution_date)}
                            {c.notes ? ` · ${c.notes}` : ""}
                          </span>
                          <span
                            className={`font-mono tabular-nums font-medium ${
                              c.type === "deposit" ? "text-emerald-600" : "text-destructive"
                            }`}
                          >
                            {c.type === "deposit" ? "+" : "-"}
                            {formatBRL(c.amount_cents)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create Goal Dialog */}
      <Dialog open={goalModalOpen} onOpenChange={setGoalModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Nova meta financeira</DialogTitle>
            <DialogDescription>Defina o objetivo e o valor desejado.</DialogDescription>
          </DialogHeader>
          <form onSubmit={goalForm.handleSubmit(onCreateGoal)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="g-name">Nome da meta</Label>
              <Input id="g-name" placeholder="Ex: Reserva de emergência" {...goalForm.register("name")} />
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="g-target">Valor desejado (R$)</Label>
                <Input id="g-target" placeholder="20.000,00" inputMode="decimal" {...goalForm.register("target_amount")} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="g-date">Data prevista (opcional)</Label>
                <Input id="g-date" type="date" {...goalForm.register("target_date")} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="g-desc">Descrição (opcional)</Label>
              <Input id="g-desc" placeholder="6 meses de despesas fixas..." {...goalForm.register("description")} />
            </div>
            <div className="space-y-1.5">
              <Label>Cor</Label>
              <div className="flex flex-wrap gap-1.5">
                {COLOR_SWATCHES.slice(0, 8).map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => goalForm.setValue("color", hex)}
                    className={`h-6 w-6 rounded-full cursor-pointer ${
                      goalForm.watch("color") === hex ? "ring-2 ring-offset-2 ring-foreground" : ""
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setGoalModalOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Criar meta
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Contribution Dialog */}
      <Dialog open={Boolean(contribGoal)} onOpenChange={(o) => !o && setContribGoal(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {contribType === "deposit" ? "Registrar aporte" : "Registrar retirada"} —{" "}
              {contribGoal?.name}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={contribForm.handleSubmit(onAddContribution)} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="c-amt">Valor (R$)</Label>
                <Input id="c-amt" placeholder="500,00" inputMode="decimal" {...contribForm.register("amount")} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="c-date">Data</Label>
                <Input id="c-date" type="date" {...contribForm.register("contribution_date")} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="c-notes">Observação (opcional)</Label>
              <Input id="c-notes" placeholder="Aporte mensal..." {...contribForm.register("notes")} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setContribGoal(null)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Confirmar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
