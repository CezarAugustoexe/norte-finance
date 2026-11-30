# Norte Finance — Instruções Permanentes do Projeto

Este arquivo define os padrões obrigatórios de engenharia, design, segurança e QA para este repositório.

## 1. Design (UI/UX)
- Idioma: `pt-BR`, Moeda: `BRL` (`R$ 1.234,56`), Datas: `DD/MM/AAAA`, Fuso: `America/Sao_Paulo`.
- Usar `lucide-react` para todos os ícones (nunca emojis como ícones de UI).
- Aplicar `font-mono tabular-nums` em todos os valores monetários e datas em tabelas.
- Manter tema claro e escuro consistentes, espaçamento limpo, bordas discretas, estados vazios claros e feedback visual (`sonner` toasts + loading states).

## 2. Frontend
- Next.js App Router, React 19, TypeScript `strict: true`.
- Evitar waterfalls (`Promise.all` em Server Components), preferir Server Components para leitura e Client Components apenas para interatividade.
- Validar todos os formulários com `react-hook-form` + `zod`.

## 3. Backend & Regras Contábeis
- Todos os valores monetários em **centavos inteiros (`BIGINT`)** — nunca aritmética de ponto flutuante em JS para dinheiro.
- Usar `src/lib/money.ts` (`parseBRLToCents`, `formatBRL`, `splitInstallments`) e `src/lib/finance-engine.ts`.
- Transferências nunca contam como receita nem despesa.
- Compras no cartão contam como despesa uma única vez; pagamento de fatura usa `type = 'invoice_payment'` para debitar a conta sem duplicar a despesa.

## 4. Banco de Dados (Supabase PostgreSQL)
- Toda alteração de schema deve gerar migration SQL versionada em `supabase/migrations/`.
- Toda tabela em `public` deve ter `ENABLE ROW LEVEL SECURITY` e políticas explícitas `SELECT`, `INSERT`, `UPDATE` (`USING` + `WITH CHECK`) e `DELETE` usando `TO authenticated` e `(select auth.uid()) = user_id`.
- Indexar chaves estrangeiras e colunas de filtro frequente.

## 5. Segurança
- Validar autenticação (`supabase.auth.getUser()`) e autorização no servidor em toda Server Action e Route Handler.
- Nunca expor `SUPABASE_SERVICE_ROLE_KEY` no navegador ou em variáveis `NEXT_PUBLIC_`.
- Nunca permitir seleção do papel `ADMIN` no cadastro público nem alteração de `role`/`is_active` via cliente.
- Nunca colocar senhas padrão fixas no código.

## 6. QA & Testes
- Rodar `npm run typecheck`, `npm run test:unit` e `npm run build` após alterações estruturais.
- Cobrir novas regras financeiras em `tests/unit/` e fluxos críticos em `tests/e2e/` (Playwright).
