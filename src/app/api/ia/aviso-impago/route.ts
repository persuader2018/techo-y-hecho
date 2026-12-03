import { NextResponse } from "next/server";
import { callGeminiFlash } from "@/lib/gemini";
import {
  AVISO_IMPAGO_ESTANDAR_LAU,
  calcularCicloPagoMensual,
  renderizarAvisoImpago,
} from "@/lib/impago-legal";

interface AvisoImpagoPayload {
  inquilinoNombre?: string;
  propietarioNombre?: string;
  viviendaDireccion?: string;
  periodoMes?: string;
  importeEur?: number;
  fechaLimitePago?: string;
  tono?: "cordial" | "formal";
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as AvisoImpagoPayload;
    const ciclo = calcularCicloPagoMensual();

    const datos = {
      inquilinoNombre: body.inquilinoNombre?.trim() || "{{inquilino}}",
      propietarioNombre: body.propietarioNombre?.trim() || "{{propietario}}",
      viviendaDireccion: body.viviendaDireccion?.trim() || "{{vivienda}}",
      periodoMes: body.periodoMes?.trim() || ciclo.periodoMesLabel,
      importeEur: Number(body.importeEur ?? 0),
      fechaLimitePago: body.fechaLimitePago?.trim() || ciclo.fechaLimitePago,
    };

    const asuntoDefault = `Recordatorio de pago de alquiler — ${datos.periodoMes}`;
    const fallbackTexto = renderizarAvisoImpago(AVISO_IMPAGO_ESTANDAR_LAU, datos);

    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json({
        ok: true,
        asunto: asuntoDefault,
        texto: fallbackTexto,
        fuente: "estandar",
      });
    }

    const tono =
      body.tono === "formal"
        ? "formal y firme pero respetuoso"
        : "cordial, respetuoso y conciliador";
    const importeLabel =
      datos.importeEur > 0
        ? `${datos.importeEur.toFixed(2).replace(".", ",")} €`
        : "{{importe}}";

    const prompt = `Redacta un correo electrónico en español de España para recordar de forma cordial y respetuosa a un inquilino el pago vencido de la mensualidad de alquiler.
Requisitos obligatorios:
- Tono: ${tono}.
- Rigor legal: menciona brevemente el Art. 17 y el Art. 27.2.a) de la Ley de Arrendamientos Urbanos (LAU) vigente en España, sin resultar amenazante.
- Datos a incluir:
  - Inquilino: ${datos.inquilinoNombre}
  - Vivienda: ${datos.viviendaDireccion}
  - Mes / periodo: ${datos.periodoMes}
  - Importe: ${importeLabel}
  - Fecha límite vencida: ${datos.fechaLimitePago}
  - Propietario: ${datos.propietarioNombre}
- Invita a confirmar el pago en la app Techo y Hecho si ya se realizó la transferencia.

Responde ÚNICAMENTE en JSON válido:
{
  "asunto": "Asunto breve y cordial del correo",
  "texto": "Cuerpo completo del correo en texto plano con saltos de línea (\\n)"
}`;

    try {
      const { text, modelUsed } = await callGeminiFlash({
        prompt,
        expectJson: true,
        temperature: 0.3,
      });

      const parsed = JSON.parse(text);
      if (parsed?.texto && typeof parsed.texto === "string") {
        return NextResponse.json({
          ok: true,
          asunto: String(parsed.asunto || asuntoDefault),
          texto: parsed.texto.trim(),
          fuente: "gemini",
          modelo: modelUsed,
        });
      }
    } catch (err) {
      console.warn("[API ia/aviso-impago] Fallback a aviso estándar:", err);
    }

    return NextResponse.json({
      ok: true,
      asunto: asuntoDefault,
      texto: fallbackTexto,
      fuente: "estandar",
    });
  } catch (error) {
    console.error("[API ia/aviso-impago] Error:", error);
    return NextResponse.json(
      { ok: false, error: "No se pudo generar el aviso de impago." },
      { status: 500 }
    );
  }
}
