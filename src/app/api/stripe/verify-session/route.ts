import { NextRequest, NextResponse } from "next/server";
import { getStripeClient } from "@/lib/stripe";
import { getAuthenticatedUser, getSupabaseAdmin } from "@/lib/supabase-admin";

async function verifyStripeSession(request: Request, sessionIdRaw: string) {
  const stripe = getStripeClient();
  if (!stripe) {
    return NextResponse.json(
      { ok: false, active: false, error: "Stripe no está configurado en el servidor." },
      { status: 503 }
    );
  }

  const sessionId = sessionIdRaw.trim();
  if (!sessionId || !sessionId.startsWith("cs_")) {
    return NextResponse.json(
      { ok: false, active: false, error: "Parámetro session_id inválido." },
      { status: 400 }
    );
  }

  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ["subscription", "customer"],
    });

    const sub =
      session.subscription && typeof session.subscription !== "string"
        ? session.subscription
        : null;
    const customer =
      session.customer &&
      typeof session.customer !== "string" &&
      !("deleted" in session.customer && session.customer.deleted)
        ? session.customer
        : null;

    const subStatus = sub?.status;
    const isPaidOrComplete =
      session.payment_status === "paid" ||
      session.payment_status === "no_payment_required" ||
      session.status === "complete" ||
      subStatus === "active" ||
      subStatus === "trialing";

    const customerId =
      customer?.id ||
      (typeof session.customer === "string" ? session.customer : null);
    const subscriptionId =
      sub?.id ||
      (typeof session.subscription === "string" ? session.subscription : null);
    const email =
      session.customer_details?.email ||
      session.customer_email ||
      customer?.email ||
      session.metadata?.email ||
      null;
    const testMode = !session.livemode;

    if (!isPaidOrComplete) {
      return NextResponse.json({
        ok: true,
        active: false,
        esPro: false,
        status: subStatus || "inactive",
        customerId,
        subscriptionId,
        email,
        testMode,
      });
    }

    const mappedStatus: "active" | "trialing" =
      subStatus === "trialing" ? "trialing" : "active";

    // Sincronizar inmediatamente en perfiles de Supabase (sin depender solo del webhook)
    const admin = getSupabaseAdmin();
    const authUser = await getAuthenticatedUser(request);

    if (admin) {
      let resolvedUserId =
        authUser?.id ||
        session.client_reference_id ||
        session.metadata?.userId ||
        session.metadata?.user_id ||
        sub?.metadata?.userId ||
        sub?.metadata?.user_id ||
        "";

      if (!resolvedUserId && email) {
        const { data: perfilByEmail } = await admin
          .from("perfiles")
          .select("id")
          .ilike("email", email)
          .maybeSingle();
        if (perfilByEmail?.id) {
          resolvedUserId = String(perfilByEmail.id);
        }
      }

      if (resolvedUserId) {
        await admin
          .from("perfiles")
          .update({
            es_pro: true,
            stripe_customer_id: customerId,
            stripe_subscription_id: subscriptionId,
            stripe_subscription_status: mappedStatus,
          })
          .eq("id", resolvedUserId);
      }
    }

    return NextResponse.json({
      ok: true,
      active: true,
      esPro: true,
      tier: "pro",
      status: mappedStatus,
      customerId,
      subscriptionId,
      email,
      testMode,
    });
  } catch (err) {
    const msg =
      err instanceof Error
        ? err.message
        : "No se pudo verificar la sesión de pago en Stripe.";
    return NextResponse.json(
      { ok: false, active: false, error: msg },
      { status: 502 }
    );
  }
}

export async function GET(req: NextRequest) {
  const sessionId = req.nextUrl.searchParams.get("session_id") || "";
  return verifyStripeSession(req, sessionId);
}

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as {
    sessionId?: string;
    session_id?: string;
  };
  const sessionId =
    body.sessionId ||
    body.session_id ||
    req.nextUrl.searchParams.get("session_id") ||
    "";
  return verifyStripeSession(req, sessionId);
}
