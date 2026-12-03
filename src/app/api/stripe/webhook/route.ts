import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { getStripeClient } from "@/lib/stripe";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export async function POST(request: Request) {
  const stripe = getStripeClient();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();

  if (!stripe || !webhookSecret) {
    return NextResponse.json(
      { error: "Stripe webhook no configurado en el servidor." },
      { status: 503 }
    );
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json(
      { error: "Falta cabecera stripe-signature." },
      { status: 400 }
    );
  }

  const rawBody = await request.text();
  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (err) {
    console.error("[Stripe Webhook] Firma inválida:", err);
    return NextResponse.json({ error: "Firma de webhook no válida." }, { status: 400 });
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    console.error("[Stripe Webhook] Falta SUPABASE_SERVICE_ROLE_KEY");
    return NextResponse.json(
      { error: "Falta SUPABASE_SERVICE_ROLE_KEY para actualizar perfiles." },
      { status: 500 }
    );
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const userId =
          session.client_reference_id ||
          session.metadata?.userId ||
          session.metadata?.user_id ||
          null;
        const customerId =
          typeof session.customer === "string"
            ? session.customer
            : session.customer?.id ?? null;
        const subscriptionId =
          typeof session.subscription === "string"
            ? session.subscription
            : session.subscription?.id ?? null;

        const updatePayload = {
          es_pro: true,
          stripe_customer_id: customerId,
          stripe_subscription_id: subscriptionId,
          stripe_subscription_status: "active",
        };

        if (userId) {
          await admin.from("perfiles").update(updatePayload).eq("id", userId);
        } else if (customerId) {
          await admin
            .from("perfiles")
            .update(updatePayload)
            .eq("stripe_customer_id", customerId);
        }
        break;
      }

      case "customer.subscription.created":
      case "customer.subscription.updated": {
        const sub = event.data.object as Stripe.Subscription;
        const customerId =
          typeof sub.customer === "string" ? sub.customer : sub.customer?.id ?? null;
        const userId = sub.metadata?.userId || sub.metadata?.user_id || null;
        const esPro = sub.status === "active" || sub.status === "trialing";

        const updatePayload = {
          es_pro: esPro,
          stripe_customer_id: customerId,
          stripe_subscription_id: sub.id,
          stripe_subscription_status: sub.status,
        };

        if (userId) {
          await admin.from("perfiles").update(updatePayload).eq("id", userId);
        } else if (customerId) {
          await admin
            .from("perfiles")
            .update(updatePayload)
            .eq("stripe_customer_id", customerId);
        } else {
          await admin
            .from("perfiles")
            .update(updatePayload)
            .eq("stripe_subscription_id", sub.id);
        }
        break;
      }

      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        const customerId =
          typeof sub.customer === "string" ? sub.customer : sub.customer?.id ?? null;
        const userId = sub.metadata?.userId || sub.metadata?.user_id || null;

        const updatePayload = {
          es_pro: false,
          stripe_subscription_status: "canceled",
        };

        if (userId) {
          await admin.from("perfiles").update(updatePayload).eq("id", userId);
        } else if (customerId) {
          await admin
            .from("perfiles")
            .update(updatePayload)
            .eq("stripe_customer_id", customerId);
        } else {
          await admin
            .from("perfiles")
            .update(updatePayload)
            .eq("stripe_subscription_id", sub.id);
        }
        break;
      }

      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        const subRef = invoice.parent?.subscription_details?.subscription;
        const subscriptionId = typeof subRef === "string" ? subRef : subRef?.id;
        if (subscriptionId) {
          await admin
            .from("perfiles")
            .update({ stripe_subscription_status: "past_due" })
            .eq("stripe_subscription_id", subscriptionId);
        }
        break;
      }

      default:
        break;
    }

    return NextResponse.json({ received: true, synced: true });
  } catch (error) {
    console.error("[Stripe Webhook] Error procesando evento:", error);
    return NextResponse.json(
      { error: "Error interno procesando el evento de Stripe." },
      { status: 500 }
    );
  }
}
