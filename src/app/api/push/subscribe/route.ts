import { NextResponse } from "next/server";
import { getAuthenticatedUser, getSupabaseAdmin } from "@/lib/supabase-admin";

interface PushSubscriptionPayload {
  endpoint?: string;
  keys?: {
    p256dh?: string;
    auth?: string;
  };
  p256dh?: string;
  auth?: string;
}

export async function GET() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || null;
  const configured = Boolean(publicKey && process.env.VAPID_PRIVATE_KEY);
  return NextResponse.json({ configured, publicKey });
}

export async function POST(request: Request) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json(
        { ok: false, error: "Debes iniciar sesión para activar las notificaciones push." },
        { status: 401 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as PushSubscriptionPayload;
    const endpoint = String(body.endpoint || "").trim();
    const p256dh = String(body.keys?.p256dh || body.p256dh || "").trim();
    const auth = String(body.keys?.auth || body.auth || "").trim();

    if (!endpoint || !p256dh || !auth) {
      return NextResponse.json(
        { ok: false, error: "Suscripción push incompleta (faltan endpoint, p256dh o auth)." },
        { status: 400 }
      );
    }

    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json(
        {
          ok: false,
          configured: false,
          error: "Falta configurar SUPABASE_SERVICE_ROLE_KEY en el servidor para guardar suscripciones push.",
        },
        { status: 503 }
      );
    }

    const { error } = await admin.from("push_subscriptions").upsert(
      {
        usuario_id: user.id,
        endpoint,
        p256dh,
        auth,
      },
      { onConflict: "endpoint" }
    );

    if (error) {
      console.error("[API push/subscribe] Error upsert:", error);
      return NextResponse.json(
        { ok: false, error: "No se pudo guardar la suscripción push." },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true, subscribed: true });
  } catch (error) {
    console.error("[API push/subscribe] Error:", error);
    return NextResponse.json(
      { ok: false, error: "Error inesperado al guardar la suscripción push." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json({ ok: false, error: "No autorizado." }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as { endpoint?: string };
    const endpoint = String(body.endpoint || "").trim();

    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json({ ok: false, error: "Servidor no configurado." }, { status: 503 });
    }

    const query = admin.from("push_subscriptions").delete().eq("usuario_id", user.id);
    if (endpoint) {
      await query.eq("endpoint", endpoint);
    } else {
      await query;
    }

    return NextResponse.json({ ok: true, unsubscribed: true });
  } catch (error) {
    console.error("[API push/subscribe DELETE] Error:", error);
    return NextResponse.json(
      { ok: false, error: "Error al cancelar la suscripción push." },
      { status: 500 }
    );
  }
}
