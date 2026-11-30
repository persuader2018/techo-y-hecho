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

interface ActualizacionRentaPayload {
  viviendaDireccion?: string;
  viviendaMunicipio?: string;
  codigoContrato?: string;
  fechaInicioContrato?: string;
  fechaComunicacion?: string;
  fechaEfecto?: string;
  propietarioNombre?: string;
  inquilinos?: Array<{ nombre: string; email?: string }>;
  inquilinoNombre?: string;
  rentaActualEur?: number;
  porcentajeSubida?: number;
  rentaNuevaEur?: number;
  indiceAplicado?: string;
  normaAplicada?: string;
  diaPagoMes?: number;
  rangoPagoFin?: number | null;
  observaciones?: string;
  formato?: "base64" | "binary";
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as ActualizacionRentaPayload;

    const direccion = body.viviendaDireccion || "Vivienda arrendada";
    const municipio = body.viviendaMunicipio || "España";
    const fechaCom = formatFechaEs(body.fechaComunicacion);
    const fechaEfecto = formatFechaEs(body.fechaEfecto);
    const fechaInicio = formatFechaEs(body.fechaInicioContrato);
    const propietarioNombre = body.propietarioNombre || "Arrendador/a";

    const listaInquilinos =
      Array.isArray(body.inquilinos) && body.inquilinos.length > 0
        ? body.inquilinos.map((i) => i.nombre).filter(Boolean)
        : [body.inquilinoNombre || "Arrendatario/a"];

    const rentaActual = Number(body.rentaActualEur ?? 0);
    const pct = Number(body.porcentajeSubida ?? 0);
    const rentaNueva =
      body.rentaNuevaEur !== undefined
        ? Number(body.rentaNuevaEur)
        : Number((rentaActual * (1 + pct / 100)).toFixed(2));
    const incremento = Number((rentaNueva - rentaActual).toFixed(2));
    const indice =
      body.indiceAplicado ||
      body.normaAplicada ||
      "Índice de referencia legal vigente (LAU / IRAV)";

    const diaPagoTexto =
      body.rangoPagoFin && body.diaPagoMes && body.rangoPagoFin > body.diaPagoMes
        ? `Del día ${body.diaPagoMes} al ${body.rangoPagoFin} de cada mes`
        : `Día ${body.diaPagoMes || 5} de cada mes`;

    const ctx = await createEditorialPdf(
      "COMUNICADO FORMAL DE ACTUALIZACIÓN ANUAL DE RENTA",
      `En ${municipio}, a ${fechaCom}`
    );

    drawSectionHeading(ctx, "1. Datos del contrato y de las partes");
    drawKeyValueBox(ctx, [
      { label: "Vivienda arrendada", value: `${direccion} (${municipio})` },
      { label: "Referencia de contrato", value: body.codigoContrato || "Contrato de arrendamiento" },
      { label: "Fecha inicio contrato", value: fechaInicio },
      { label: "Arrendador/a", value: propietarioNombre },
      { label: "Arrendatario/s", value: listaInquilinos.join(", ") },
    ]);

    drawSectionHeading(ctx, "2. Notificación conforme al artículo 18 de la LAU");
    drawWrappedText(
      ctx,
      `Estimado/a ${listaInquilinos.join(", ")}, mediante el presente escrito le comunico formalmente que, al haberse cumplido la anualidad de vigencia del contrato de arrendamiento de la vivienda sita en ${direccion} (${municipio}), procede aplicar la actualización anual de la renta pactada en el contrato y conforme a la normativa vigente.`
    );
    ctx.y -= 8;

    drawSectionHeading(ctx, "3. Desglose de la nueva renta mensual");
    drawKeyValueBox(ctx, [
      { label: "Renta mensual actual", value: formatEur(rentaActual) },
      { label: "Índice / norma aplicada", value: indice },
      { label: "Variación aplicada", value: `${pct >= 0 ? "+" : ""}${pct.toFixed(2).replace(".", ",")} % (${incremento >= 0 ? "+" : ""}${formatEur(incremento)})` },
      { label: "Nueva renta mensual", value: formatEur(rentaNueva) },
      { label: "Fecha de entrada en vigor", value: fechaEfecto },
      { label: "Plazo de pago acordado", value: diaPagoTexto },
    ]);

    drawWrappedText(
      ctx,
      `De acuerdo con el artículo 18.2 de la Ley de Arrendamientos Urbanos, la renta actualizada será exigible a partir del mes siguiente a aquel en que la parte interesada lo notifique a la otra parte por escrito (${fechaEfecto}), expresando el porcentaje de alteración aplicado.`
    );
    ctx.y -= 6;

    if (body.observaciones) {
      drawSectionHeading(ctx, "4. Observaciones adicionales");
      drawWrappedText(ctx, body.observaciones);
      ctx.y -= 6;
    }

    drawWrappedText(
      ctx,
      "Quedo a su entera disposición para cualquier aclaración o justificante oficial del índice aplicado. Un cordial saludo.",
      { bold: true }
    );

    drawSignatureBlock(ctx, propietarioNombre, listaInquilinos);
    drawFooter(ctx);

    const pdfBytes = await ctx.doc.save();
    const filename = `actualizacion-renta-${sanitizePdfText(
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
    console.error("[PDF actualizacion-renta] Error:", error);
    return NextResponse.json(
      { ok: false, error: "No se pudo generar el PDF de actualización de renta." },
      { status: 500 }
    );
  }
}
