"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import type { Category } from "@/types/database";
import { categorySchema } from "@/lib/validations";
import { COLOR_SWATCHES, getLucideIcon, ICON_OPTIONS } from "@/lib/icons";
import {
  createCategoryAction,
  deleteCategoryAction,
  updateCategoryAction,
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
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

type FormValues = z.infer<typeof categorySchema>;

export function CategoriesView({ categories }: { categories: Category[] }) {
  const router = useRouter();
  const [tab, setTab] = React.useState<"expense" | "income">("expense");
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Category | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<Category | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const visible = categories.filter((c) => c.type === tab);
  const parents = visible.filter((c) => !c.parent_id);

  const form = useForm<FormValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: {
      name: "",
      type: "expense",
      parent_id: null,
      color: "#059669",
      icon: "tag",
    },
  });

  function openCreate() {
    setEditing(null);
    form.reset({
      name: "",
      type: tab,
      parent_id: null,
      color: "#059669",
      icon: "tag",
    });
    setModalOpen(true);
  }

  function openEdit(cat: Category) {
    setEditing(cat);
    form.reset({
      name: cat.name,
      type: cat.type,
      parent_id: cat.parent_id,
      color: cat.color,
      icon: cat.icon,
    });
    setModalOpen(true);
  }

  async function onSubmit(values: FormValues) {
    setSubmitting(true);
    try {
      const payload = { ...values, parent_id: values.parent_id || null };
      const res = editing
        ? await updateCategoryAction(editing.id, payload)
        : await createCategoryAction(payload);
      if (!res.ok) {
        toast.error(res.error ?? "Erro ao salvar categoria.");
        return;
      }
      toast.success(editing ? "Categoria atualizada!" : "Categoria criada!");
      setModalOpen(false);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      const res = await deleteCategoryAction(deleteTarget.id);
      if (!res.ok) {
        toast.error(res.error ?? "Não foi possível excluir.");
        return;
      }
      toast.success("Categoria excluída.");
      setDeleteTarget(null);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Categorias</h1>
          <p className="text-sm text-muted-foreground">
            Personalize categorias e subcategorias de receitas e despesas.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Nova categoria
        </Button>
      </div>

      <div className="inline-flex rounded-lg border border-border bg-card p-1 gap-1">
        <Button
          size="sm"
          variant={tab === "expense" ? "default" : "ghost"}
          onClick={() => setTab("expense")}
        >
          Despesas ({categories.filter((c) => c.type === "expense").length})
        </Button>
        <Button
          size="sm"
          variant={tab === "income" ? "default" : "ghost"}
          onClick={() => setTab("income")}
        >
          Receitas ({categories.filter((c) => c.type === "income").length})
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {parents.map((cat) => {
          const Icon = getLucideIcon(cat.icon);
          const children = visible.filter((c) => c.parent_id === cat.id);
          return (
            <Card key={cat.id}>
              <CardContent className="p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white"
                      style={{ backgroundColor: cat.color }}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium truncate">{cat.name}</p>
                      {cat.is_default && (
                        <Badge variant="secondary" className="text-[10px]">
                          Padrão
                        </Badge>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      aria-label="Editar categoria"
                      onClick={() => openEdit(cat)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      aria-label="Excluir categoria"
                      onClick={() => setDeleteTarget(cat)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                {children.length > 0 && (
                  <div className="border-t border-border pt-2 space-y-1.5">
                    {children.map((sub) => (
                      <div
                        key={sub.id}
                        className="flex items-center justify-between text-xs pl-2"
                      >
                        <span className="text-muted-foreground">↳ {sub.name}</span>
                        <div className="flex gap-1">
                          <button
                            type="button"
                            className="text-muted-foreground hover:text-foreground cursor-pointer"
                            onClick={() => openEdit(sub)}
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            className="text-muted-foreground hover:text-destructive cursor-pointer ml-2"
                            onClick={() => setDeleteTarget(sub)}
                          >
                            Excluir
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Editar categoria" : "Nova categoria"}</DialogTitle>
            <DialogDescription>
              Escolha nome, cor, ícone e opcionalmente uma categoria pai.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="cat-name">Nome</Label>
              <Input id="cat-name" placeholder="Ex: Restaurantes" {...form.register("name")} />
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="cat-type">Tipo</Label>
                <SelectNative id="cat-type" {...form.register("type")}>
                  <option value="expense">Despesa</option>
                  <option value="income">Receita</option>
                </SelectNative>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cat-parent">Subcategoria de (opcional)</Label>
                <SelectNative id="cat-parent" {...form.register("parent_id")}>
                  <option value="">Categoria principal</option>
                  {categories
                    .filter((c) => c.type === form.watch("type") && !c.parent_id && c.id !== editing?.id)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </SelectNative>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Cor</Label>
              <div className="flex flex-wrap gap-1.5">
                {COLOR_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => form.setValue("color", hex)}
                    className={`h-6 w-6 rounded-full cursor-pointer ${
                      form.watch("color") === hex ? "ring-2 ring-offset-2 ring-foreground" : ""
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cat-icon">Ícone</Label>
              <SelectNative id="cat-icon" {...form.register("icon")}>
                {ICON_OPTIONS.map((ic) => (
                  <option key={ic} value={ic}>
                    {ic}
                  </option>
                ))}
              </SelectNative>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Salvar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Excluir categoria"
        description={`Deseja excluir a categoria "${deleteTarget?.name ?? ""}"? Categorias vinculadas a transações não podem ser removidas.`}
        confirmLabel="Excluir"
        loading={submitting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
