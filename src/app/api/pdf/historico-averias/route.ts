import { NextResponse } from "next/server";
import {
  createEditorialPdf,
  drawFooter,
  drawKeyValueBox,
  drawSectionHeading,
  drawWrappedText,
  ensureSpace,
  formatEur,
  formatFechaEs,
  sanitizePdfText,
} from "@/lib/pdf-helpers";

interface IncidenciaPdfItem {
  id?: string;
  titulo: string;
  descripcion?: string;
  fechaReporte?: string;
  urgencia?: string;
  estado?: string;
  estadoEtiqueta?: string;
  noConformeInquilinoEn?: string | null;
  fechaTecnicoAsignado?: string | null;
  diasTranscurridos?: number;
  responsableIa?: string;
  articuloLau?: string;
  dictamenIa?: string;
  guiaEmergencia?: string;
  presupuestoInquilinoEur?: number | null;
  notaPresupuestoInquilino?: string | null;
  facturaDescuentoEur?: number | null;
  propuestaPropietario?: string | null;
  respuestaPropietario?: string | null;
  motivoDenegacion?: string | null;
  conformidadInquilinoEn?: string | null;
  fotos?: string[];
}

interface HistoricoAveriasPayload {
  viviendaDireccion?: string;
  viviendaMunicipio?: string;
  codigoContrato?: string;
  fechaInicioContrato?: string;
  propietarioNombre?: string;
  inquilinos?: Array<{ nombre: string; email?: string }>;
  inquilinoNombre?: string;
  incidencias?: IncidenciaPdfItem[];
  formato?: "base64" | "binary";
}

function mapEstadoLegible(inc: IncidenciaPdfItem): string {
  if (inc.estadoEtiqueta) return inc.estadoEtiqueta;
  if (inc.noConformeInquilinoEn || inc.estado === "denegada_no_conforme") {
    return "Denegada Casero · No conforme inquilino";
  }
  switch (inc.estado) {
    case "resuelta_conforme":
    case "resuelta":
      return "Resuelta (conforme)";
    case "descontada_renta":
      return "Reparada y descontada de la renta";
    case "aprobada_tecnico":
    case "en_proceso":
      return "En proceso (técnico asignado por propietario)";
    case "aprobada_presupuesto":
      return "Presupuesto aprobado por propietario";
    case "denegada":
    case "descartada":
      return "Denegada por propietario";
    default:
      return "Pendiente de respuesta del propietario";
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as HistoricoAveriasPayload;

    const direccion = body.viviendaDireccion || "Vivienda arrendada";
    const municipio = body.viviendaMunicipio || "España";
    const propietarioNombre = body.propietarioNombre || "Arrendador/a";
    const listaInquilinos =
      Array.isArray(body.inquilinos) && body.inquilinos.length > 0
        ? body.inquilinos.map((i) => i.nombre).filter(Boolean)
        : [body.inquilinoNombre || "Arrendatario/a"];

    const incidencias = Array.isArray(body.incidencias) ? body.incidencias : [];
    const fechaEmision = formatFechaEs(new Date().toISOString());

    const ctx = await createEditorialPdf(
      "DOSSIER HISTÓRICO DE AVERÍAS E INCIDENCIAS",
      `Registro probatorio completo emitido el ${fechaEmision}`
    );

    drawSectionHeading(ctx, "1. Datos del inmueble y contrato");
    drawKeyValueBox(ctx, [
      { label: "Vivienda", value: `${direccion} (${municipio})` },
      { label: "Referencia contrato", value: body.codigoContrato || "Contrato de arrendamiento" },
      { label: "Fecha inicio contrato", value: formatFechaEs(body.fechaInicioContrato) },
      { label: "Propietario/a", value: propietarioNombre },
      { label: "Inquilino/s", value: listaInquilinos.join(", ") },
      { label: "Total expedientes", value: `${incidencias.length} incidencia(s) registrada(s)` },
    ]);

    drawSectionHeading(ctx, "2. Relación cronológica y detalle probatorio");

    if (incidencias.length === 0) {
      drawWrappedText(
        ctx,
        "No constan incidencias ni averías registradas en el histórico de este contrato hasta la fecha de emisión."
      );
    } else {
      incidencias.forEach((inc, idx) => {
        ensureSpace(ctx, 140);
        drawWrappedText(ctx, `Expediente #${idx + 1}: ${inc.titulo || "Incidencia"}`, {
          size: 11,
          bold: true,
        });
        ctx.y -= 2;

        const rows: Array<{ label: string; value: string }> = [
          { label: "Estado actual", value: mapEstadoLegible(inc) },
          { label: "Fecha de reporte", value: formatFechaEs(inc.fechaReporte) },
          {
            label: "Urgencia / Plazo",
            value: `${(inc.urgencia || "media").toUpperCase()}${
              typeof inc.diasTranscurridos === "number"
                ? ` · ${inc.diasTranscurridos} día(s) transcurrido(s)`
                : ""
            }`,
          },
          {
            label: "Dictamen IA (LAU)",
            value: `${(inc.responsableIa || "revisar").toUpperCase()} (${
              inc.articuloLau || "Art. 21 LAU"
            })`,
          },
        ];

        if (inc.fechaTecnicoAsignado) {
          rows.push({
            label: "Fecha técnico asignado",
            value: formatFechaEs(inc.fechaTecnicoAsignado),
          });
        }
        if (inc.presupuestoInquilinoEur && inc.presupuestoInquilinoEur > 0) {
          rows.push({
            label: "Presupuesto inquilino",
            value: formatEur(inc.presupuestoInquilinoEur),
          });
        }
        if (inc.facturaDescuentoEur && inc.facturaDescuentoEur > 0) {
          rows.push({
            label: "Descuento en renta",
            value: formatEur(inc.facturaDescuentoEur),
          });
        }
        if (inc.conformidadInquilinoEn) {
          rows.push({
            label: "Conformidad inquilino",
            value: formatFechaEs(inc.conformidadInquilinoEn),
          });
        }
        if (inc.noConformeInquilinoEn) {
          rows.push({
            label: "No conformidad inquilino",
            value: formatFechaEs(inc.noConformeInquilinoEn),
          });
        }

        drawKeyValueBox(ctx, rows);

        if (inc.descripcion) {
          drawWrappedText(ctx, `Descripción del reporte: ${inc.descripcion}`, { size: 9.5 });
          ctx.y -= 3;
        }
        if (inc.dictamenIa) {
          drawWrappedText(ctx, `Análisis IA (${inc.articuloLau || "Art. 21 LAU"}): ${inc.dictamenIa}`, {
            size: 9.5,
          });
          ctx.y -= 3;
        }
        if (inc.guiaEmergencia) {
          drawWrappedText(ctx, `Guía de emergencia: ${inc.guiaEmergencia}`, { size: 9 });
          ctx.y -= 3;
        }
        const propuesta = inc.propuestaPropietario || inc.respuestaPropietario;
        if (propuesta) {
          drawWrappedText(ctx, `Respuesta / propuesta propietario: ${propuesta}`, { size: 9.5 });
          ctx.y -= 3;
        }
        if (inc.motivoDenegacion) {
          drawWrappedText(ctx, `Motivo de denegación propietario: ${inc.motivoDenegacion}`, {
            size: 9.5,
            bold: true,
          });
          ctx.y -= 3;
        }
        if (inc.notaPresupuestoInquilino) {
          drawWrappedText(ctx, `Nota presupuesto inquilino: ${inc.notaPresupuestoInquilino}`, {
            size: 9,
          });
          ctx.y -= 3;
        }
        if (Array.isArray(inc.fotos) && inc.fotos.length > 0) {
          drawWrappedText(
            ctx,
            `Evidencias fotográficas adjuntas (${inc.fotos.length}): ${inc.fotos
              .slice(0, 6)
              .join(" | ")}`,
            { size: 8.5 }
          );
          ctx.y -= 3;
        }

        ctx.y -= 10;
      });
    }

    drawWrappedText(
      ctx,
      "Documento exportado desde Techo y Hecho como dossier cronológico de incidencias y comunicaciones entre las partes conforme al artículo 21 de la Ley de Arrendamientos Urbanos (LAU).",
      { size: 8.5 }
    );

    drawFooter(ctx);

    const pdfBytes = await ctx.doc.save();
    const filename = `historico-averias-${sanitizePdfText(
      body.codigoContrato || "techo-y-hecho"
    )
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")}.pdf`;

    if (body.formato === "binary") {
      return new NextResponse(Buffer.from(pdfBytes), {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="${filename}"`,
        },
      });
    }

    return NextResponse.json({
      ok: true,
      filename,
      mimeType: "application/pdf",
      pdfBase64: Buffer.from(pdfBytes).toString("base64"),
    });
  } catch (error) {
    console.error("[PDF historico-averias] Error:", error);
    return NextResponse.json(
      { ok: false, error: "No se pudo generar el PDF del histórico de averías." },
      { status: 500 }
    );
  }
}
