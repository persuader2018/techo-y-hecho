import { NextResponse } from "next/server";
import { callGeminiFlash } from "@/lib/gemini";

/**
 * Analizador IA de documentos del alquiler (Función PRO exclusiva para Propietarios):
 * - Contrato de arrendamiento (cláusulas abusivas, cumplimiento RDL 29/2026 y LAU)
 * - Resguardo de depósito de fianza autonómico (Art. 36 LAU)
 * - Certificado de Eficiencia Energética (letra, validez y obligaciones)
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const tipoDocumento = String(body?.tipoDocumento ?? "contrato");
    const nombreArchivo = String(body?.nombreArchivo ?? "documento.pdf");
    const textoExtraido = String(body?.textoExtraido ?? "").trim();

    const prompt = `Eres un auditor inmobiliario experto en normativa española de vivienda (LAU, Ley 12/2023 y Real Decreto-ley 29/2026) que asiste exclusivamente a propietarios en la versión Pro de Techo y Hecho.

Analiza este documento adjuntado por el propietario:
- Tipo de documento: ${tipoDocumento}
- Archivo: ${nombreArchivo}
- Contenido / notas aportadas: ${
      textoExtraido ||
      `Documento oficial subido de tipo ${tipoDocumento} para revisión de cumplimiento normativo en España.`
    }

Responde ÚNICAMENTE en JSON válido en español de España:
{
  "estado_cumplimiento": "Correcto" | "Revisar puntos" | "Atención requerida",
  "resumen": "Resumen claro y directo en 2 frases para el propietario.",
  "puntos_clave": ["Punto 1 verificado o recomendación", "Punto 2", "Punto 3"],
  "aviso_legal": "Análisis orientativo generado por IA (Plan Pro); no sustituye asesoramiento jurídico profesional."
}`;

    const { text, modelUsed } = await callGeminiFlash({
      prompt,
      expectJson: true,
      temperature: 0.2,
    });

    const parsed = JSON.parse(text);
    return NextResponse.json({ ...parsed, modelo: modelUsed });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Error al analizar el documento con IA.",
      },
      { status: 500 }
    );
  }
}
