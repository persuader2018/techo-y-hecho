import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { sincronizarRentasMensuales } from "@/lib/rentas-sync";

/**
 * Cron diario de Vercel (`0 8 * * *` en vercel.json):
 * Genera los recibos mensuales el día 1 y dispara avisos/emails de impago (PRO) tras el vencimiento.
 * Protegido opcionalmente con `CRON_SECRET` (`Authorization: Bearer <CRON_SECRET>`).
 */
export async function GET(request: Request) {
  try {
    const cronSecret = process.env.CRON_SECRET;
    if (cronSecret) {
      const authHeader =
        request.headers.get("authorization") ||
        request.headers.get("Authorization") ||
        "";
      if (authHeader !== `Bearer ${cronSecret}`) {
        return NextResponse.json({ ok: false, error: "No autorizado." }, { status: 401 });
      }
    }

    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json(
        {
          ok: false,
          error: "Falta SUPABASE_SERVICE_ROLE_KEY en el servidor.",
        },
        { status: 503 }
      );
    }

    const resultado = await sincronizarRentasMensuales(admin);

    return NextResponse.json({
      ok: true,
      ejecutadoEn: new Date().toISOString(),
      ...resultado,
    });
  } catch (error) {
    console.error("[API cron/rentas] Error:", error);
    return NextResponse.json(
      { ok: false, error: "Error en la ejecución del cron de rentas." },
      { status: 500 }
    );
  }
}
