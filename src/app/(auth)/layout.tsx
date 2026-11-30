import { Compass, ShieldCheck, TrendingUp, Wallet } from "lucide-react";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-background">
      {/* Left branding panel */}
      <div className="hidden lg:flex flex-col justify-between bg-slate-950 text-slate-50 p-12 border-r border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500 text-slate-950">
            <Compass className="h-5 w-5" />
          </div>
          <span className="text-lg font-semibold tracking-tight">Norte Finance</span>
        </div>

        <div className="space-y-8 max-w-md">
          <div className="space-y-3">
            <h1 className="text-3xl font-semibold tracking-tight leading-tight">
              Clareza absoluta sobre cada real da sua vida financeira.
            </h1>
            <p className="text-slate-400 text-sm leading-relaxed">
              Contas bancárias, cartões de crédito com parcelamentos precisos,
              orçamentos mensais, metas e patrimônio consolidado em um só lugar.
            </p>
          </div>

          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
                <Wallet className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-medium">Dinheiro livre para gastar</p>
                <p className="text-xs text-slate-400">
                  Visualize saldo real descontando compromissos pendentes e faturas abertas.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
                <TrendingUp className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-medium">Cálculos em centavos exatos</p>
                <p className="text-xs text-slate-400">
                  Sem erros de arredondamento em parcelas, faturas e transferências.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-medium">Isolamento total por usuário (RLS)</p>
                <p className="text-xs text-slate-400">
                  Seus dados financeiros protegidos no PostgreSQL com Row Level Security.
                </p>
              </div>
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-500">
          Norte Finance · BRL (pt-BR) · America/Sao_Paulo
        </p>
      </div>

      {/* Right form panel */}
      <div className="flex flex-col items-center justify-center p-6 sm:p-10">
        <div className="mb-8 flex items-center gap-2 lg:hidden">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Compass className="h-4 w-4" />
          </div>
          <span className="text-base font-semibold">Norte Finance</span>
        </div>
        <div className="w-full max-w-md">{children}</div>
      </div>
    </div>
  );
}
