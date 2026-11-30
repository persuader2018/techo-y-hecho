import { NextResponse } from "next/server";

interface EmailAttachmentInput {
  filename: string;
  content: string; // base64
}

interface EmailSendPayload {
  to?: string | string[];
  subject?: string;
  html?: string;
  text?: string;
  attachments?: EmailAttachmentInput[];
}

const DEFAULT_REPLY_TO = "josejavier.fernandezroman@gmail.com";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as EmailSendPayload;

    const recipients = Array.isArray(body.to)
      ? body.to.map((e) => String(e).trim()).filter(Boolean)
      : body.to
      ? [String(body.to).trim()].filter(Boolean)
      : [];

    if (recipients.length === 0) {
      return NextResponse.json(
        { ok: false, sent: false, error: "Debes indicar al menos un destinatario (to)." },
        { status: 400 }
      );
    }

    const subject = String(body.subject ?? "").trim();
    if (!subject) {
      return NextResponse.json(
        { ok: false, sent: false, error: "El asunto del correo (subject) es obligatorio." },
        { status: 400 }
      );
    }

    const resendApiKey = process.env.RESEND_API_KEY;
    if (!resendApiKey) {
      return NextResponse.json(
        {
          ok: false,
          sent: false,
          configured: false,
          savedInApp: true,
          mensaje:
            "El comunicado se ha guardado correctamente en la app, pero falta configurar RESEND_API_KEY en las variables de entorno del servidor para enviarlo por correo electrónico.",
        },
        { status: 200 }
      );
    }

    const from =
      process.env.EMAIL_FROM || "Techo y Hecho <onboarding@resend.dev>";

    const html =
      body.html ||
      `<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #1f2937; line-height: 1.6;">
        <h2 style="color: #1f5e4a; margin-bottom: 12px;">Techo y Hecho</h2>
        <p>${String(body.text || "").replace(/\n/g, "<br />")}</p>
        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;" />
        <p style="font-size: 12px; color: #6b7280;">Mensaje enviado desde Techo y Hecho. Si necesitas responder, puedes contestar directamente a este correo.</p>
      </div>`;

    const payload: Record<string, unknown> = {
      from,
      to: recipients,
      reply_to: DEFAULT_REPLY_TO,
      subject,
      html,
      text: body.text || undefined,
    };

    if (Array.isArray(body.attachments) && body.attachments.length > 0) {
      payload.attachments = body.attachments
        .filter((a) => a && a.filename && a.content)
        .map((a) => ({
          filename: String(a.filename),
          content: String(a.content),
        }));
    }

    const resendRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const resendData = await resendRes.json().catch(() => ({}));

    if (!resendRes.ok) {
      return NextResponse.json(
        {
          ok: false,
          sent: false,
          configured: true,
          savedInApp: true,
          error:
            resendData?.message ||
            "No se pudo enviar el correo desde Resend. El comunicado queda guardado en la app.",
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      ok: true,
      sent: true,
      configured: true,
      id: resendData?.id ?? null,
      destinatarios: recipients,
    });
  } catch (error) {
    console.error("[API email/send] Error:", error);
    return NextResponse.json(
      {
        ok: false,
        sent: false,
        error: "Error inesperado al procesar el envío del correo.",
      },
      { status: 500 }
    );
  }
}
