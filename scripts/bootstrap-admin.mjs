/**
 * Script seguro de configuração da conta ADMIN inicial do Norte Finance.
 * Nenhuma senha padrão fixa é armazenada no código.
 *
 * Uso:
 *   ADMIN_EMAIL="admin@exemplo.com" ADMIN_PASSWORD="SuaSenhaForte!123" ADMIN_NAME="Administrador" npm run bootstrap:admin
 *
 * Requer NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no ambiente (ou .env.local).
 */

import { createClient } from "@supabase/supabase-js";
import fs from "node:fs";
import path from "node:path";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const value = trimmed.slice(eqIndex + 1).trim().replace(/^['"]|['"]$/g, "");
    if (!process.env[key]) process.env[key] = value;
  }
}

loadEnvLocal();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const adminEmail = process.env.ADMIN_EMAIL;
const adminPassword = process.env.ADMIN_PASSWORD;
const adminName = process.env.ADMIN_NAME || "Administrador";

if (!url || !serviceKey) {
  console.error("Erro: defina NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY.");
  process.exit(1);
}

if (!adminEmail || !adminPassword || adminPassword.length < 10) {
  console.error("Erro: informe ADMIN_EMAIL e ADMIN_PASSWORD (mínimo 10 caracteres).");
  process.exit(1);
}

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function main() {
  const { data: existingAdmins, error: checkError } = await supabase
    .from("profiles")
    .select("id, email")
    .eq("role", "ADMIN");

  if (checkError) {
    console.error("Erro ao consultar perfis:", checkError.message);
    process.exit(1);
  }

  if (existingAdmins && existingAdmins.length > 0) {
    console.log("Já existe uma conta ADMIN configurada:", existingAdmins[0].email);
    console.log("Por segurança, apenas 1 conta ADMIN é criada por padrão.");
    process.exit(0);
  }

  const { data: userList } = await supabase.auth.admin.listUsers();
  let userId = userList?.users?.find((u) => u.email?.toLowerCase() === adminEmail.toLowerCase())?.id;

  if (!userId) {
    const { data: created, error: createErr } = await supabase.auth.admin.createUser({
      email: adminEmail,
      password: adminPassword,
      email_confirm: true,
      user_metadata: { full_name: adminName },
    });
    if (createErr || !created.user) {
      console.error("Erro ao criar usuário ADMIN:", createErr?.message);
      process.exit(1);
    }
    userId = created.user.id;
  }

  const { error: updateErr } = await supabase
    .from("profiles")
    .update({ role: "ADMIN", full_name: adminName, is_active: true })
    .eq("id", userId);

  if (updateErr) {
    console.error("Erro ao promover perfil para ADMIN:", updateErr.message);
    process.exit(1);
  }

  await supabase.from("audit_logs").insert({
    actor_id: userId,
    action: "ADMIN_BOOTSTRAP",
    target_user_id: userId,
    metadata: { email: adminEmail },
  });

  console.log(`Conta ADMIN configurada com sucesso para ${adminEmail}.`);
}

main();
