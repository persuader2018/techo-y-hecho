import { NextResponse } from "next/server";
import { getAuthenticatedUser, getSupabaseAdmin } from "@/lib/supabase-admin";
import { sincronizarRentasMensuales } from "@/lib/rentas-sync";

/**
 * Sincroniza los recibos mensuales pendientes (día 1) y los avisos de vencimiento/impago
 * para los contratos activos del usuario autenticado.
 */
export async function POST(request: Request) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json(
        { ok: false, error: "Debes iniciar sesión para sincronizar las mensualidades." },
        { status: 401 }
      );
    }

    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json(
        {
          ok: false,
          configured: false,
          mensaje: "Falta SUPABASE_SERVICE_ROLE_KEY en el servidor para sincronizar rentas.",
        },
        { status: 200 }
      );
    }

    const resultado = await sincronizarRentasMensuales(admin, {
      userId: user.id,
    });

    return NextResponse.json({
      ok: true,
      ...resultado,
    });
  } catch (error) {
    console.error("[API rentas/sync] Error:", error);
    return NextResponse.json(
      { ok: false, error: "No se pudieron sincronizar las mensualidades." },
      { status: 500 }
    );
  }
}
