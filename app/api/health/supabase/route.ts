import { getSupabaseEnv } from "@/app/_lib/supabase/env";
import { createClient } from "@/app/_lib/supabase/server";

export async function GET() {
  try {
    // Comprueba que el cliente de servidor se construye con la configuración.
    await createClient();

    const { url, publishableKey } = getSupabaseEnv();
    const res = await fetch(`${url}/auth/v1/health`, {
      headers: { apikey: publishableKey },
      cache: "no-store",
    });

    if (!res.ok) {
      throw new Error(`Auth health respondió ${res.status}`);
    }

    return Response.json({ status: "ok" });
  } catch (error) {
    // El detalle solo va al log del servidor; la respuesta no lo expone.
    console.error("[health/supabase]", error);
    return Response.json({ status: "error" }, { status: 500 });
  }
}
