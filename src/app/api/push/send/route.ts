import { NextResponse } from "next/server";
import * as webpush from "web-push";
import { getAuthenticatedUser, getSupabaseAdmin } from "@/lib/supabase-admin";

interface PushSendPayload {
  usuarioId?: string;
  usuarioIds?: string[];
  titulo?: string;
  mensaje?: string;
  enlace?: string;
  tipo?: "recibo" | "pago" | "incidencia" | "comunicacion" | "aviso_legal";
}

export async function POST(request: Request) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json({ ok: false, error: "No autorizado." }, { status: 401 });
    }

    const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    const privateKey = process.env.VAPID_PRIVATE_KEY;
    const subject =
      process.env.VAPID_SUBJECT || "mailto:josejavier.fernandezroman@gmail.com";

    if (!publicKey || !privateKey) {
      return NextResponse.json(
        {
          ok: false,
          configured: false,
          sentCount: 0,
          mensaje:
            "Las notificaciones push no están configuradas todavía (faltan claves VAPID en variables de entorno).",
        },
        { status: 200 }
      );
    }

    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json(
        { ok: false, configured: false, error: "Falta SUPABASE_SERVICE_ROLE_KEY." },
        { status: 503 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as PushSendPayload;
    const targetIds = Array.from(
      new Set(
        [
          ...(Array.isArray(body.usuarioIds) ? body.usuarioIds : []),
          ...(body.usuarioId ? [body.usuarioId] : []),
        ].filter(Boolean)
      )
    );

    if (targetIds.length === 0) {
      return NextResponse.json(
        { ok: false, error: "Debes indicar usuarioId o usuarioIds." },
        { status: 400 }
      );
    }

    const { data: subs, error } = await admin
      .from("push_subscriptions")
      .select("id, endpoint, p256dh, auth")
      .in("usuario_id", targetIds);

    if (error) {
      return NextResponse.json(
        { ok: false, error: "No se pudieron consultar las suscripciones push." },
        { status: 500 }
      );
    }

    if (!subs || subs.length === 0) {
      return NextResponse.json({ ok: true, sentCount: 0, totalSubscriptions: 0 });
    }

    webpush.setVapidDetails(subject, publicKey, privateKey);

    const payload = JSON.stringify({
      title: body.titulo || "Techo y Hecho",
      body: body.mensaje || "Tienes una nueva actualización en tu vivienda.",
      url: body.enlace || "/",
      tipo: body.tipo || "comunicacion",
    });

    let sentCount = 0;
    const expiredIds: string[] = [];

    await Promise.all(
      subs.map(async (sub) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: {
                p256dh: sub.p256dh,
                auth: sub.auth,
              },
            },
            payload
          );
          sentCount += 1;
        } catch (err: unknown) {
          const statusCode =
            typeof err === "object" && err !== null && "statusCode" in err
              ? Number((err as { statusCode?: number }).statusCode)
              : 0;
          if (statusCode === 404 || statusCode === 410) {
            expiredIds.push(sub.id);
          } else {
            console.error("[API push/send] Error enviando notificación:", err);
          }
        }
      })
    );

    if (expiredIds.length > 0) {
      await admin.from("push_subscriptions").delete().in("id", expiredIds);
    }

    return NextResponse.json({
      ok: true,
      sentCount,
      totalSubscriptions: subs.length,
      cleanedExpired: expiredIds.length,
    });
  } catch (error) {
    console.error("[API push/send] Error:", error);
    return NextResponse.json(
      { ok: false, error: "Error inesperado al enviar notificaciones push." },
      { status: 500 }
    );
  }
}
