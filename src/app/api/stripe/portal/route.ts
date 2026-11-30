import { NextResponse } from "next/server";
import { getSiteUrl, getStripeClient, isStripeEnabled } from "@/lib/stripe";
import { getAuthenticatedUser, getSupabaseAdmin } from "@/lib/supabase-admin";

/**
 * Crea una sesión del Stripe Billing Portal para que el usuario PRO
 * pueda consultar facturas, cambiar método de pago o darse de baja en cualquier momento.
 */
export async function POST(request: Request) {
  try {
    if (!isStripeEnabled) {
      return NextResponse.json(
        {
          ok: false,
          error: "La gestión de suscripciones Stripe no está activa en este entorno.",
        },
        { status: 200 }
      );
    }

    const stripe = getStripeClient();
    if (!stripe) {
      return NextResponse.json(
        { ok: false, error: "Configuración de Stripe incompleta." },
        { status: 500 }
      );
    }

    const user = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json(
        { ok: false, error: "Debes iniciar sesión para gestionar tu suscripción." },
        { status: 401 }
      );
    }

    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json(
        { ok: false, error: "Falta SUPABASE_SERVICE_ROLE_KEY en el servidor." },
        { status: 503 }
      );
    }

    const { data: perfil } = await admin
      .from("perfiles")
      .select("stripe_customer_id")
      .eq("id", user.id)
      .maybeSingle();

    if (!perfil?.stripe_customer_id) {
      return NextResponse.json(
        {
          ok: false,
          error: "No encontramos una suscripción activa en Stripe asociada a tu cuenta.",
        },
        { status: 404 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as { returnPath?: string };
    const returnPath =
      body.returnPath && body.returnPath.startsWith("/")
        ? body.returnPath
        : "/planes";
    const siteUrl = getSiteUrl(request);

    const portalSession = await stripe.billingPortal.sessions.create({
      customer: String(perfil.stripe_customer_id),
      return_url: `${siteUrl}${returnPath}`,
    });

    return NextResponse.json({
      ok: true,
      url: portalSession.url,
    });
  } catch (error) {
    console.error("[API stripe/portal] Error:", error);
    return NextResponse.json(
      { ok: false, error: "No se pudo abrir el portal de gestión de suscripción." },
      { status: 500 }
    );
  }
}
