import { createClient } from "@supabase/supabase-js";

/**
 * Cliente privilegiado (service_role) EXCLUSIVO para uso no servidor.
 * NUNCA importar este arquivo em Client Components.
 */
export function createAdminClient() {
  if (typeof window !== "undefined") {
    throw new Error("createAdminClient não pode ser executado no navegador.");
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error(
      "Chave administrativa do Supabase ausente. Configure SUPABASE_SERVICE_ROLE_KEY em .env.local."
    );
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
