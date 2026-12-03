import { NextResponse } from "next/server";
import type Stripe from "stripe";
import {
  getSiteUrl,
  getStripeClient,
  getTrialPeriodDays,
  isStripeEnabled,
  isStripeTestMode,
  resolveStripeProPriceId,
} from "@/lib/stripe";
import { getAuthenticatedUser, getSupabaseAdmin } from "@/lib/supabase-admin";

interface CheckoutBody {
  userId?: string;
  email?: string;
  customerEmail?: string;
  returnPath?: string;
}

/**
 * Crea una Stripe Checkout Session en modo suscripción para Techo y Hecho PRO:
 * - Auto-resuelve producto y precio (2,99 €/mes EUR) en modo Test o Live sin error de modo cruzado.
 * - Aplica periodo de prueba configurable (STRIPE_TRIAL_DAYS, por defecto 60 días:
 *   1er mes gratuito de prueba y 2,99 €/mes a partir del 3er mes).
 * - Compatible con tarjeta de pruebas 4242424242424242 cuando STRIPE_SECRET_KEY es sk_test_...
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as CheckoutBody;

    if (!isStripeEnabled) {
      return NextResponse.json(
        {
          ok: false,
          activo: false,
          configured: false,
          mensaje:
            "La pasarela de pagos Stripe está preparada en el servidor pero desactivada temporalmente (falta STRIPE_SECRET_KEY o NEXT_PUBLIC_STRIPE_ENABLED=false).",
        },
        { status: 200 }
      );
    }

    const stripe = getStripeClient();
    if (!stripe) {
      return NextResponse.json(
        { ok: false, error: "Configuración de Stripe incompleta en el servidor." },
        { status: 500 }
      );
    }

    const authUser = await getAuthenticatedUser(request);
    const userId = authUser?.id || String(body.userId || "").trim();
    const userEmail = (
      authUser?.email ||
      body.customerEmail ||
      body.email ||
      ""
    )
      .trim()
      .toLowerCase();

    if (!userId && !userEmail) {
      return NextResponse.json(
        { ok: false, error: "Debes iniciar sesión para activar Techo y Hecho PRO." },
        { status: 401 }
      );
    }

    const priceId = await resolveStripeProPriceId(stripe);

    // Reutilizar cliente existente en Stripe en el modo actual (evita duplicados y errores test/live)
    let existingCustomerId: string | undefined;
    const admin = getSupabaseAdmin();
    if (admin && userId) {
      const { data: perfil } = await admin
        .from("perfiles")
        .select("stripe_customer_id")
        .eq("id", userId)
        .maybeSingle();

      if (perfil?.stripe_customer_id) {
        try {
          const retrieved = await stripe.customers.retrieve(
            String(perfil.stripe_customer_id)
          );
          if (retrieved && !("deleted" in retrieved && retrieved.deleted)) {
            existingCustomerId = retrieved.id;
          }
        } catch {
          // El customer_id era de otro modo (Test vs Live) -> buscar por email en este modo
        }
      }
    }

    if (!existingCustomerId && userEmail) {
      const byEmail = await stripe.customers.list({
        email: userEmail,
        limit: 1,
      });
      if (byEmail.data[0]?.id) {
        existingCustomerId = byEmail.data[0].id;
      }
    }

    const siteUrl = getSiteUrl(request);
    const returnPath =
      body.returnPath && body.returnPath.startsWith("/")
        ? body.returnPath
        : "/planes";

    const trialDays = getTrialPeriodDays();
    const sharedMetadata: Record<string, string> = {
      app: "techoyhecho",
      userId,
      user_id: userId,
      email: userEmail,
      plan: "pro_mensual",
    };

    const params: Stripe.Checkout.SessionCreateParams = {
      mode: "subscription",
      line_items: [{ price: priceId, quantity: 1 }],
      metadata: sharedMetadata,
      subscription_data: {
        ...(trialDays > 0 ? { trial_period_days: trialDays } : {}),
        metadata: sharedMetadata,
      },
      allow_promotion_codes: true,
      ...(userId ? { client_reference_id: userId } : {}),
      ...(existingCustomerId
        ? { customer: existingCustomerId }
        : userEmail
        ? { customer_email: userEmail }
        : {}),
      success_url: `${siteUrl}${returnPath}?stripe=ok&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${siteUrl}${returnPath}?stripe=cancelado`,
    };

    const session = await stripe.checkout.sessions.create(params);

    return NextResponse.json({
      ok: true,
      activo: true,
      sessionId: session.id,
      url: session.url,
      trialDays,
      testMode: isStripeTestMode(),
    });
  } catch (error) {
    console.error("[API stripe/checkout] Error:", error);
    const msg =
      error instanceof Error
        ? error.message
        : "No se pudo iniciar la sesión de pago con Stripe.";
    return NextResponse.json({ ok: false, error: msg }, { status: 502 });
  }
}
