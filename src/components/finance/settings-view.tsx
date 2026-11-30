"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Save, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import type { Profile } from "@/types/database";
import { profileSchema } from "@/lib/validations";
import { updateProfileAction } from "@/app/actions/finance";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectNative } from "@/components/ui/select-native";
import { Badge } from "@/components/ui/badge";

type ProfileValues = z.infer<typeof profileSchema>;

export function SettingsView({ profile }: { profile: Profile }) {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [submitting, setSubmitting] = React.useState(false);

  const form = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      full_name: profile.full_name,
      week_starts_on: profile.week_starts_on,
    },
  });

  async function onSubmit(values: ProfileValues) {
    setSubmitting(true);
    try {
      const res = await updateProfileAction({
        full_name: values.full_name,
        week_starts_on: Number(values.week_starts_on) as 0 | 1,
      });
      if (!res.ok) {
        toast.error(res.error ?? "Erro ao salvar.");
        return;
      }
      toast.success("Configurações atualizadas!");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Configurações</h1>
        <p className="text-sm text-muted-foreground">
          Gerencie seu perfil, preferências regionais e aparência do aplicativo.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Dados do perfil</CardTitle>
          <CardDescription>
            Papel da conta: <Badge variant="secondary">{profile.role}</Badge>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="set-email">E-mail</Label>
              <Input id="set-email" value={profile.email} disabled />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="set-name">Nome completo</Label>
              <Input id="set-name" {...form.register("full_name")} />
              {form.formState.errors.full_name && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.full_name.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="set-week">Início da semana</Label>
              <SelectNative
                id="set-week"
                value={String(form.watch("week_starts_on"))}
                onChange={(e) =>
                  form.setValue("week_starts_on", Number(e.target.value) as 0 | 1)
                }
              >
                <option value="0">Domingo</option>
                <option value="1">Segunda-feira</option>
              </SelectNative>
            </div>

            <Button type="submit" disabled={submitting}>
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Salvar alterações
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Aparência</CardTitle>
          <CardDescription>Escolha o tema visual de sua preferência.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {(["light", "dark", "system"] as const).map((t) => (
            <Button
              key={t}
              variant={theme === t ? "default" : "outline"}
              size="sm"
              onClick={() => setTheme(t)}
            >
              {t === "light" ? "Claro" : t === "dark" ? "Escuro" : "Sistema"}
            </Button>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-primary" />
            Padrões regionais & privacidade
          </CardTitle>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground space-y-1">
          <p>Idioma: Português do Brasil (pt-BR) · Moeda: Real brasileiro (BRL)</p>
          <p>Fuso horário: America/Sao_Paulo · Formato de data: DD/MM/AAAA</p>
          <p>
            Seus registros financeiros são protegidos por Row Level Security (RLS) no
            PostgreSQL e inacessíveis a outros usuários.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
