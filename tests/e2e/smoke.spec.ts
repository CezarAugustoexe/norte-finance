import { expect, test } from "@playwright/test";

test.describe("Norte Finance — Smoke, Proteção de Rotas e Autenticação", () => {
  test("endpoint /api/health responde 200 com metadados BRL e America/Sao_Paulo", async ({
    request,
  }) => {
    const res = await request.get("/api/health");
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("ok");
    expect(body.currency).toBe("BRL");
    expect(body.timezone).toBe("America/Sao_Paulo");
  });

  test("rotas privadas redirecionam usuário não autenticado para /login", async ({
    page,
  }) => {
    for (const protectedRoute of ["/dashboard", "/transacoes", "/contas", "/admin"]) {
      await page.goto(protectedRoute);
      await expect(page).toHaveURL(/\/login/);
    }
  });

  test("páginas de autenticação renderizam sem erros de console e validam campos", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.goto("/login");
    await expect(page.getByRole("heading", { name: /Entrar na sua conta/i })).toBeVisible();

    await page.getByRole("button", { name: /Entrar/i }).click();
    await expect(page.getByText(/Informe um e-mail válido/i)).toBeVisible();

    await page.getByRole("link", { name: /Criar conta gratuita/i }).click();
    await expect(page).toHaveURL(/\/cadastro/);
    await expect(page.getByRole("heading", { name: /Criar conta/i })).toBeVisible();
    // Garante que nunca existe seleção de papel ADMIN no cadastro público
    await expect(page.getByText(/ADMIN/)).toHaveCount(0);

    await page.goto("/recuperar-senha");
    await expect(page.getByRole("heading", { name: /Recuperar senha/i })).toBeVisible();

    expect(consoleErrors).toEqual([]);
  });
});
