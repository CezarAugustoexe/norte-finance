# Norte Finance — Controle Financeiro Pessoal

Aplicação web completa de controle financeiro pessoal construída com **Next.js (App Router)**, **TypeScript (strict)**, **Tailwind CSS**, **shadcn/ui**, **Recharts**, **Zod**, **React Hook Form** e **Supabase (PostgreSQL + Auth + Row Level Security)**.

## Recursos Principais

- **Padrões regionais:** Português do Brasil (`pt-BR`), Real brasileiro (`BRL` / `R$ 1.234,56`), datas `DD/MM/AAAA`, fuso `America/Sao_Paulo` e início de semana configurável.
- **Precisão financeira:** Todos os valores são armazenados como `BIGINT` em **centavos** e manipulados com aritmética inteira — sem erros de ponto flutuante.
- **Autenticação & Papéis (`USER` / `ADMIN`):**
  - Cadastro público cria sempre papel `USER` + categorias padrão brasileiras (11 de despesas e 6 de receitas) via trigger PostgreSQL.
  - Conta `ADMIN` inicial criada apenas via script seguro (`npm run bootstrap:admin`) sem senha fixa no código.
  - Painel `/admin` validado no middleware, no Server Component e nas Server Actions, exibindo apenas metadados de contas e `audit_logs` (sem acesso às transações privadas dos usuários).
- **Dashboard interativo:** Saldo total, valor disponível para gastar, receitas/despesas/resultado do mês com comparativo percentual, próximos vencimentos, faturas, orçamentos próximos do limite e 6 gráficos interativos (Recharts).
- **Módulos completos:** Transações (busca, filtros, ordenação, duplicação, status), Contas + Transferências, Cartões de Crédito + Faturas + Parcelamentos sem duplicação, Categorias + Subcategorias, Orçamentos mensais + cópia do mês anterior, Recorrências sem duplicação, Metas financeiras com aportes/retiradas e Relatórios com exportação **CSV** e **PDF/Impressão**.
- **Tema Claro e Escuro** e layout responsivo (desktop e mobile).

---

## 1. Configuração do Supabase

1. Crie um projeto gratuito em [supabase.com](https://supabase.com) (região recomendada: **South America — São Paulo `sa-east-1`**).
2. Aplique as migrations SQL em ordem no **SQL Editor** do Supabase (ou via Supabase CLI / MCP):
   - `supabase/migrations/0001_initial_schema.sql`
   - `supabase/migrations/0002_rls_and_security.sql`
   - `supabase/migrations/0003_triggers_and_seed_categories.sql`
3. Em **Authentication → URL Configuration**, adicione:
   - Site URL: `http://localhost:3000` (ou sua URL de produção)
   - Redirect URLs: `http://localhost:3000/auth/callback`

---

## 2. Execução Local

```bash
# 1. Instalar dependências
npm install

# 2. Configurar variáveis de ambiente
cp .env.example .env.local
# Preencha NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY e SUPABASE_SERVICE_ROLE_KEY

# 3. Criar a conta ADMIN inicial de forma segura (sem senha fixa no código)
ADMIN_EMAIL="seu-admin@exemplo.com" ADMIN_PASSWORD="SuaSenhaForte!123" ADMIN_NAME="Administrador" npm run bootstrap:admin

# 4. Rodar em desenvolvimento
npm run dev
```

Acesse `http://localhost:3000`.

---

## 3. Testes e Verificação de Qualidade

```bash
# Verificação de tipos TypeScript (modo strict)
npm run typecheck

# Testes unitários das regras financeiras (centavos, parcelamentos, faturas, saldos, CSV)
npm run test:unit

# Build de produção
npm run build

# Testes E2E com Playwright (instale o navegador antes com: npx playwright install chromium)
npm run test:e2e
```

---

## 4. Publicação Gratuita

### Opção 1: Vercel (Recomendada)
1. Suba o repositório para o GitHub.
2. Importe o projeto em [vercel.com/new](https://vercel.com/new).
3. Configure as variáveis de ambiente (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_APP_URL`).
4. Atualize as URLs de redirecionamento no Supabase Auth para `https://seu-dominio.vercel.app/auth/callback`.

### Opção 2: Netlify
O arquivo `netlify.toml` já está configurado com `@netlify/plugin-nextjs`:
1. Conecte o repositório em [app.netlify.com](https://app.netlify.com).
2. Configure as mesmas variáveis de ambiente em **Site configuration → Environment variables**.
3. Publique o site e adicione `https://seu-site.netlify.app/auth/callback` nas Redirect URLs do Supabase Auth.
