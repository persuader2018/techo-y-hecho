import { NextResponse } from "next/server";
import { callGeminiFlash, type GeminiInlineAttachment } from "@/lib/gemini";

const SUPPORTED_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

function normalizeMimeType(mime?: string | null, fileName?: string | null): string {
  const raw = String(mime || "").toLowerCase().trim();
  if (raw === "image/jpg") return "image/jpeg";
  if (SUPPORTED_MIME_TYPES.has(raw)) return raw;

  const lowerName = String(fileName || "").toLowerCase();
  if (lowerName.endsWith(".pdf")) return "application/pdf";
  if (lowerName.endsWith(".jpg") || lowerName.endsWith(".jpeg")) return "image/jpeg";
  if (lowerName.endsWith(".png")) return "image/png";
  if (lowerName.endsWith(".webp")) return "image/webp";
  if (lowerName.endsWith(".heic")) return "image/heic";
  if (lowerName.endsWith(".heif")) return "image/heif";
  return raw;
}

function stripDataUrlPrefix(base64Input: string): {
  base64: string;
  detectedMime?: string;
} {
  const trimmed = base64Input.trim();
  const match = trimmed.match(/^data:([^;]+);base64,([\s\S]+)$/);
  if (match) {
    return {
      detectedMime: match[1].toLowerCase().trim(),
      base64: match[2].replace(/\s+/g, ""),
    };
  }
  return { base64: trimmed.replace(/\s+/g, "") };
}

/**
 * Analizador multimodal de recibos y facturas (PDF + foto de cámara o galería + texto).
 * Acepta tanto `multipart/form-data` (campo `file` o `archivo`) como `application/json`
 * (`textoFactura`, `archivoBase64`, `mimeType`, `nombreArchivo`).
 */
export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") || "";
    let textoFactura = "";
    let nombreArchivo = "";
    const attachments: GeminiInlineAttachment[] = [];

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      textoFactura = String(formData.get("textoFactura") ?? "").trim();
      const fileEntry = formData.get("file") ?? formData.get("archivo");

      if (fileEntry && typeof fileEntry !== "string") {
        const file = fileEntry as File;
        nombreArchivo = file.name || "recibo";
        if (file.size > MAX_FILE_BYTES) {
          return NextResponse.json(
            { error: "El archivo supera el límite máximo de 10 MB." },
            { status: 400 }
          );
        }

        const mimeType = normalizeMimeType(file.type, file.name);
        if (!SUPPORTED_MIME_TYPES.has(mimeType)) {
          return NextResponse.json(
            {
              error:
                "Formato no compatible. Sube un PDF o una foto (JPG, PNG, WEBP o HEIC).",
            },
            { status: 400 }
          );
        }

        const arrayBuffer = await file.arrayBuffer();
        const base64 = Buffer.from(arrayBuffer).toString("base64");
        attachments.push({ mimeType, data: base64 });
      }
    } else {
      const body = await request.json().catch(() => ({}));
      textoFactura = String(body?.textoFactura ?? "").trim();
      nombreArchivo = String(body?.nombreArchivo ?? "").trim();

      const rawBase64 = String(
        body?.archivoBase64 ?? body?.fileBase64 ?? body?.imagenBase64 ?? ""
      ).trim();

      if (rawBase64) {
        const { base64, detectedMime } = stripDataUrlPrefix(rawBase64);
        const estimatedBytes = Math.floor((base64.length * 3) / 4);
        if (estimatedBytes > MAX_FILE_BYTES) {
          return NextResponse.json(
            { error: "El archivo supera el límite máximo de 10 MB." },
            { status: 400 }
          );
        }

        const mimeType = normalizeMimeType(
          body?.mimeType || detectedMime,
          nombreArchivo
        );
        if (!SUPPORTED_MIME_TYPES.has(mimeType)) {
          return NextResponse.json(
            {
              error:
                "Formato no compatible. Envía un PDF o una foto (JPG, PNG, WEBP o HEIC).",
            },
            { status: 400 }
          );
        }

        attachments.push({ mimeType, data: base64 });
      }
    }

    if (!textoFactura && attachments.length === 0) {
      return NextResponse.json(
        {
          error:
            "Sube un PDF, haz una foto del recibo o pega el texto de la factura para extraer los datos.",
        },
        { status: 400 }
      );
    }

    const prompt = `Eres un asistente experto en lectura OCR de recibos y facturas domésticas en España (luz, agua, gas, internet, comunidad, IBI o alquiler).
Analiza el documento adjunto (PDF o fotografía) y/o el texto aportado y extrae los datos estructurados con máxima precisión.
${nombreArchivo ? `Nombre del archivo: ${nombreArchivo}` : ""}
${textoFactura ? `Texto adicional aportado: "${textoFactura}"` : ""}

Responde ÚNICAMENTE en JSON válido (sin markdown ni texto fuera del JSON):
{
  "tipo": "luz" | "agua" | "gas" | "internet" | "comunidad" | "ibi" | "renta" | "otro",
  "concepto": "Descripción corta y clara del recibo (ej. Factura de luz Iberdrola)",
  "proveedor": "Nombre de la comercializadora, banco o emisor si aparece, o 'No identificado'",
  "fecha": "YYYY-MM-DD (fecha de emisión o vencimiento si aparece, si no la fecha actual aproximada)",
  "periodo_mes": "Ej. Diciembre 2026",
  "importe_total_eur": 0.00,
  "recomendacion_ahorro": "Consejo breve en 1 frase si procede sobre la tarifa, consumo o comprobación."
}`;

    const { text, modelUsed } = await callGeminiFlash({
      prompt,
      expectJson: true,
      temperature: 0.1,
      attachments,
    });

    const parsed = JSON.parse(text);
    const importeNum = Number(parsed?.importe_total_eur ?? 0);

    return NextResponse.json({
      tipo: parsed?.tipo || "otro",
      concepto: String(parsed?.concepto || "Recibo analizado"),
      proveedor: String(parsed?.proveedor || "No identificado"),
      fecha: String(parsed?.fecha || new Date().toISOString().slice(0, 10)),
      periodo_mes: String(parsed?.periodo_mes || ""),
      importe_total_eur: Number.isFinite(importeNum) ? Number(importeNum.toFixed(2)) : 0,
      recomendacion_ahorro: String(parsed?.recomendacion_ahorro || ""),
      modelo: modelUsed,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "No se pudo analizar la factura o recibo con IA.",
      },
      { status: 500 }
    );
  }
}
