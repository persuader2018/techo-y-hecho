import { NextResponse } from "next/server";
import {
  createEditorialPdf,
  drawFooter,
  drawKeyValueBox,
  drawSectionHeading,
  drawSignatureBlock,
  drawWrappedText,
  formatEur,
  formatFechaEs,
  sanitizePdfText,
} from "@/lib/pdf-helpers";

interface FinContratoPayload {
  viviendaDireccion?: string;
  viviendaMunicipio?: string;
  codigoContrato?: string;
  fechaInicioContrato?: string;
  fechaEntregaLlaves?: string;
  propietarioNombre?: string;
  propietarioDni?: string;
  inquilinos?: Array<{ nombre: string; dni?: string; email?: string }>;
  inquilinoNombre?: string;
  fianzaEur?: number;
  fianzaDevueltaCompleta?: boolean;
  importeRetenidoEur?: number;
  notaCierreFianza?: string;
  estadoSuministros?: string;
  estadoVivienda?: string;
  juegosLlavesEntregados?: number;
  observaciones?: string;
  formato?: "base64" | "binary";
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as FinContratoPayload;

    const direccion = body.viviendaDireccion || "Vivienda arrendada";
    const municipio = body.viviendaMunicipio || "España";
    const fechaEntrega = formatFechaEs(body.fechaEntregaLlaves);
    const fechaInicio = formatFechaEs(body.fechaInicioContrato);
    const propietarioNombre = body.propietarioNombre || "Arrendador/a";

    const listaInquilinos =
      Array.isArray(body.inquilinos) && body.inquilinos.length > 0
        ? body.inquilinos.map((i) => i.nombre).filter(Boolean)
        : [body.inquilinoNombre || "Arrendatario/a"];

    const fianzaTotal = Number(body.fianzaEur ?? 0);
    const devueltaCompleta = body.fianzaDevueltaCompleta !== false;
    const importeRetenido = devueltaCompleta
      ? 0
      : Math.max(0, Number(body.importeRetenidoEur ?? 0));
    const importeADevolver = Math.max(0, fianzaTotal - importeRetenido);

    const ctx = await createEditorialPdf(
      "DOCUMENTO DE FIN DE CONTRATO, ENTREGA DE LLAVES Y LIQUIDACIÓN DE FIANZA",
      `En ${municipio}, a ${fechaEntrega}`
    );

    drawSectionHeading(ctx, "1. Identificación de las partes y de la vivienda");
    drawKeyValueBox(ctx, [
      { label: "Vivienda arrendada", value: `${direccion} (${municipio})` },
      { label: "Referencia de contrato", value: body.codigoContrato || "Contrato de arrendamiento" },
      { label: "Fecha inicio contrato", value: fechaInicio },
      { label: "Fecha fin y entrega", value: fechaEntrega },
      {
        label: "Arrendador/a",
        value: body.propietarioDni
          ? `${propietarioNombre} (DNI/NIE: ${body.propietarioDni})`
          : propietarioNombre,
      },
      { label: "Arrendatario/s", value: listaInquilinos.join(", ") },
    ]);

    drawSectionHeading(ctx, "2. Resolución del contrato y entrega de llaves");
    drawWrappedText(
      ctx,
      `Las partes acuerdan de mutuo acuerdo dar por resuelto y finalizado el contrato de arrendamiento suscrito sobre la vivienda arriba indicada con efectos del día ${fechaEntrega}.`
    );
    ctx.y -= 4;
    const numLlaves = Number(body.juegosLlavesEntregados ?? 1);
    drawWrappedText(
      ctx,
      `En este acto, la parte arrendataria hace entrega de la posesión de la vivienda y de ${numLlaves} juego(s) completo(s) de llaves, recibiéndolas la parte arrendadora a su conformidad.`
    );
    ctx.y -= 8;

    drawSectionHeading(ctx, "3. Estado de la vivienda y suministros");
    drawWrappedText(
      ctx,
      `Estado general de la vivienda: ${
        body.estadoVivienda ||
        "Revisada por ambas partes en el momento de la entrega, en condiciones acordes al uso normal del inmueble."
      }`
    );
    ctx.y -= 4;
    drawWrappedText(
      ctx,
      `Suministros (luz, agua, gas, internet): ${
        body.estadoSuministros ||
        "Al corriente de pago hasta la fecha de entrega. Las partes acuerdan tramitar el cambio de titularidad o liquidar los consumos pendientes según lectura final."
      }`
    );
    ctx.y -= 8;

    drawSectionHeading(ctx, "4. Liquidación de la fianza legal (Art. 36 LAU)");
    drawKeyValueBox(ctx, [
      { label: "Fianza depositada", value: formatEur(fianzaTotal) },
      {
        label: "Estado liquidación",
        value: devueltaCompleta
          ? "Devolución íntegra acordada"
          : "Devolución parcial con retención justificada",
      },
      { label: "Importe retenido", value: formatEur(importeRetenido) },
      { label: "Importe a devolver", value: formatEur(importeADevolver) },
    ]);

    if (body.notaCierreFianza) {
      drawWrappedText(ctx, `Detalle de liquidación de fianza: ${body.notaCierreFianza}`);
      ctx.y -= 6;
    }

    drawWrappedText(
      ctx,
      "Conforme al artículo 36.4 de la Ley de Arrendamientos Urbanos (LAU), el saldo de la fianza en metálico que deba ser restituido al arrendatario al final del arriendo devengará el interés legal transcurrido un mes desde la entrega de las llaves sin haberse hecho efectiva dicha restitución."
    );
    ctx.y -= 6;

    if (body.observaciones) {
      drawSectionHeading(ctx, "5. Observaciones adicionales");
      drawWrappedText(ctx, body.observaciones);
      ctx.y -= 6;
    }

    drawWrappedText(
      ctx,
      "Y en prueba de conformidad con cuanto antecede, ambas partes firman el presente documento por duplicado en el lugar y fecha indicados en el encabezamiento.",
      { bold: true }
    );

    drawSignatureBlock(ctx, propietarioNombre, listaInquilinos);
    drawFooter(ctx);

    const pdfBytes = await ctx.doc.save();
    const filename = `fin-contrato-${sanitizePdfText(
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
    console.error("[PDF fin-contrato] Error:", error);
    return NextResponse.json(
      { ok: false, error: "No se pudo generar el PDF de fin de contrato." },
      { status: 500 }
    );
  }
}
