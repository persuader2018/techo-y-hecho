import { NextResponse } from "next/server";
import type Stripe from "stripe";
import {
  getSiteUrl,
  getStripeClient,
  isStripeEnabled,
  STRIPE_PRO_CONFIG,
} from "@/lib/stripe";
import { getAuthenticatedUser, getSupabaseAdmin } from "@/lib/supabase-admin";

interface CheckoutBody {
  userId?: string;
  email?: string;
  returnPath?: string;
}

/**
 * Crea una Stripe Checkout Session en modo suscripción para Techo y Hecho PRO:
 * Oferta lanzamiento: 0,99 €/mes durante los 3 primeros meses y después 2,99 €/mes.
 * Baja en cualquier momento desde el portal de facturación.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as CheckoutBody;

    if (!isStripeEnabled) {
      return NextResponse.json(
        {
          ok: false,
          activo: false,
          mensaje:
            "La pasarela de pagos Stripe está preparada en el servidor pero desactivada temporalmente (NEXT_PUBLIC_STRIPE_ENABLED != true o falta STRIPE_SECRET_KEY).",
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

    // Preferimos el usuario autenticado por token Bearer si existe
    const authUser = await getAuthenticatedUser(request);
    const userId = authUser?.id || String(body.userId || "").trim();
    const userEmail = authUser?.email || String(body.email || "").trim() || undefined;

    if (!userId) {
      return NextResponse.json(
        { ok: false, error: "Debes iniciar sesión para activar Techo y Hecho PRO." },
        { status: 401 }
      );
    }

    // Buscar si el usuario ya tiene stripe_customer_id guardado en perfiles
    let existingCustomerId: string | undefined;
    const admin = getSupabaseAdmin();
    if (admin) {
      const { data: perfil } = await admin
        .from("perfiles")
        .select("stripe_customer_id")
        .eq("id", userId)
        .maybeSingle();
      if (perfil?.stripe_customer_id) {
        existingCustomerId = String(perfil.stripe_customer_id);
      }
    }

    const siteUrl = getSiteUrl(request);
    const returnPath =
      body.returnPath && body.returnPath.startsWith("/")
        ? body.returnPath
        : "/planes";

    const lineItem: Stripe.Checkout.SessionCreateParams.LineItem =
      STRIPE_PRO_CONFIG.priceId
        ? {
            price: STRIPE_PRO_CONFIG.priceId,
            quantity: 1,
          }
        : {
            price_data: {
              currency: "eur",
              unit_amount: Math.round(STRIPE_PRO_CONFIG.regularPriceEur * 100),
              recurring: { interval: "month" },
              product_data: {
                name: STRIPE_PRO_CONFIG.productName,
                description:
                  "3 primeros meses a 0,99 €/mes y después 2,99 €/mes. Baja en cualquier momento.",
              },
            },
            quantity: 1,
          };

    const params: Stripe.Checkout.SessionCreateParams = {
      mode: "subscription",
      line_items: [lineItem],
      client_reference_id: userId,
      metadata: {
        userId,
        plan: "pro_mensual",
      },
      subscription_data: {
        metadata: {
          userId,
          plan: "pro_mensual",
        },
      },
      success_url: `${siteUrl}${returnPath}?stripe=ok&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${siteUrl}${returnPath}?stripe=cancelado`,
      allow_promotion_codes: STRIPE_PRO_CONFIG.couponIntroId ? undefined : true,
    };

    if (STRIPE_PRO_CONFIG.couponIntroId) {
      params.discounts = [{ coupon: STRIPE_PRO_CONFIG.couponIntroId }];
    }

    if (existingCustomerId) {
      params.customer = existingCustomerId;
    } else if (userEmail) {
      params.customer_email = userEmail;
    }

    const session = await stripe.checkout.sessions.create(params);

    return NextResponse.json({
      ok: true,
      activo: true,
      sessionId: session.id,
      url: session.url,
    });
  } catch (error) {
    console.error("[API stripe/checkout] Error:", error);
    return NextResponse.json(
      { ok: false, error: "No se pudo iniciar la sesión de pago con Stripe." },
      { status: 500 }
    );
  }
}
