import {
  PDFDocument,
  PDFFont,
  PDFPage,
  StandardFonts,
  rgb,
} from "pdf-lib";

/**
 * Sanitiza texto para fuentes estándar WinAnsi de pdf-lib:
 * conserva tildes, eñes, €, º, ª, ¿, ¡ y reemplaza caracteres problemáticos.
 */
export function sanitizePdfText(input: string): string {
  return String(input ?? "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/\u00A0/g, " ")
    // Eliminar emojis u otros caracteres fuera de Latin-1 / €
    .replace(/[^\x20-\x7E\xA0-\xFF€\n]/g, "")
    .trim();
}

export function formatEur(value: number): string {
  const num = Number.isFinite(value) ? value : 0;
  return `${num.toFixed(2).replace(".", ",")} €`;
}

export function formatFechaEs(fecha?: string | null): string {
  if (!fecha) {
    return new Date().toLocaleDateString("es-ES", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
  }
  const d = new Date(fecha.length === 10 ? `${fecha}T12:00:00Z` : fecha);
  if (Number.isNaN(d.getTime())) return sanitizePdfText(fecha);
  return d.toLocaleDateString("es-ES", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export interface PdfCanvasContext {
  doc: PDFDocument;
  page: PDFPage;
  fontRegular: PDFFont;
  fontBold: PDFFont;
  width: number;
  height: number;
  marginX: number;
  y: number;
}

const COLOR_DARK = rgb(0.11, 0.14, 0.18);
const COLOR_MUTED = rgb(0.42, 0.45, 0.5);
const COLOR_ACCENT = rgb(0.13, 0.37, 0.29); // Verde editorial Techo y Hecho
const COLOR_BORDER = rgb(0.84, 0.86, 0.88);
const COLOR_BG_SOFT = rgb(0.96, 0.97, 0.96);

export async function createEditorialPdf(tituloDocumento: string, subtitulo: string): Promise<PdfCanvasContext> {
  const doc = await PDFDocument.create();
  doc.setTitle(sanitizePdfText(tituloDocumento));
  doc.setAuthor("Techo y Hecho");
  doc.setCreator("Techo y Hecho — Gestión de Alquileres");

  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const page = doc.addPage([595.28, 841.89]); // A4
  const { width, height } = page.getSize();
  const marginX = 50;

  // Banda superior de marca
  page.drawRectangle({
    x: 0,
    y: height - 10,
    width,
    height: 10,
    color: COLOR_ACCENT,
  });

  // Cabecera
  page.drawText("TECHO Y HECHO", {
    x: marginX,
    y: height - 42,
    size: 11,
    font: fontBold,
    color: COLOR_ACCENT,
  });

  page.drawText("Documento generado conforme a la LAU (España)", {
    x: width - marginX - 215,
    y: height - 42,
    size: 8.5,
    font: fontRegular,
    color: COLOR_MUTED,
  });

  page.drawLine({
    start: { x: marginX, y: height - 52 },
    end: { x: width - marginX, y: height - 52 },
    thickness: 1,
    color: COLOR_BORDER,
  });

  const ctx: PdfCanvasContext = {
    doc,
    page,
    fontRegular,
    fontBold,
    width,
    height,
    marginX,
    y: height - 78,
  };

  drawWrappedText(ctx, tituloDocumento, {
    size: 16,
    bold: true,
    color: COLOR_DARK,
    lineHeight: 21,
  });
  ctx.y -= 4;
  drawWrappedText(ctx, subtitulo, {
    size: 10,
    color: COLOR_MUTED,
    lineHeight: 14,
  });
  ctx.y -= 14;

  return ctx;
}

export function ensureSpace(ctx: PdfCanvasContext, neededHeight: number): void {
  if (ctx.y - neededHeight < 64) {
    drawFooter(ctx);
    const nextPage = ctx.doc.addPage([595.28, 841.89]);
    ctx.page = nextPage;
    ctx.y = ctx.height - 56;
  }
}

export function drawSectionHeading(ctx: PdfCanvasContext, title: string): void {
  ensureSpace(ctx, 32);
  ctx.y -= 6;
  ctx.page.drawText(sanitizePdfText(title.toUpperCase()), {
    x: ctx.marginX,
    y: ctx.y,
    size: 9.5,
    font: ctx.fontBold,
    color: COLOR_ACCENT,
  });
  ctx.y -= 5;
  ctx.page.drawLine({
    start: { x: ctx.marginX, y: ctx.y },
    end: { x: ctx.width - ctx.marginX, y: ctx.y },
    thickness: 0.75,
    color: COLOR_BORDER,
  });
  ctx.y -= 14;
}

export function drawWrappedText(
  ctx: PdfCanvasContext,
  text: string,
  options?: {
    size?: number;
    bold?: boolean;
    color?: ReturnType<typeof rgb>;
    lineHeight?: number;
    indent?: number;
  }
): void {
  const size = options?.size ?? 10;
  const font = options?.bold ? ctx.fontBold : ctx.fontRegular;
  const color = options?.color ?? COLOR_DARK;
  const lineHeight = options?.lineHeight ?? Math.round(size * 1.45);
  const indent = options?.indent ?? 0;
  const maxWidth = ctx.width - ctx.marginX * 2 - indent;

  const paragraphs = sanitizePdfText(text).split("\n");
  for (const para of paragraphs) {
    if (!para.trim()) {
      ctx.y -= Math.round(lineHeight * 0.6);
      continue;
    }
    const words = para.split(/\s+/);
    let currentLine = "";

    for (const word of words) {
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
        currentLine = candidate;
      } else {
        if (currentLine) {
          ensureSpace(ctx, lineHeight);
          ctx.page.drawText(currentLine, {
            x: ctx.marginX + indent,
            y: ctx.y,
            size,
            font,
            color,
          });
          ctx.y -= lineHeight;
        }
        currentLine = word;
      }
    }

    if (currentLine) {
      ensureSpace(ctx, lineHeight);
      ctx.page.drawText(currentLine, {
        x: ctx.marginX + indent,
        y: ctx.y,
        size,
        font,
        color,
      });
      ctx.y -= lineHeight;
    }
  }
}

export function drawKeyValueBox(
  ctx: PdfCanvasContext,
  rows: Array<{ label: string; value: string }>
): void {
  const rowHeight = 18;
  const padding = 12;
  const boxHeight = rows.length * rowHeight + padding * 2;
  ensureSpace(ctx, boxHeight + 10);

  const boxWidth = ctx.width - ctx.marginX * 2;
  const boxBottom = ctx.y - boxHeight + 12;

  ctx.page.drawRectangle({
    x: ctx.marginX,
    y: boxBottom,
    width: boxWidth,
    height: boxHeight,
    color: COLOR_BG_SOFT,
    borderColor: COLOR_BORDER,
    borderWidth: 0.75,
  });

  let rowY = ctx.y - padding + 4;
  for (const row of rows) {
    ctx.page.drawText(sanitizePdfText(`${row.label}:`), {
      x: ctx.marginX + 12,
      y: rowY,
      size: 9.5,
      font: ctx.fontBold,
      color: COLOR_DARK,
    });
    ctx.page.drawText(sanitizePdfText(row.value), {
      x: ctx.marginX + 175,
      y: rowY,
      size: 9.5,
      font: ctx.fontRegular,
      color: COLOR_DARK,
    });
    rowY -= rowHeight;
  }

  ctx.y = boxBottom - 16;
}

export function drawSignatureBlock(
  ctx: PdfCanvasContext,
  propietarioNombre: string,
  inquilinosNombres: string[]
): void {
  ensureSpace(ctx, 110);
  ctx.y -= 10;

  const colWidth = (ctx.width - ctx.marginX * 2 - 30) / 2;
  const leftX = ctx.marginX;
  const rightX = ctx.marginX + colWidth + 30;

  ctx.page.drawText("EL/LA ARRENDADOR/A (PROPIETARIO/A)", {
    x: leftX,
    y: ctx.y,
    size: 8.5,
    font: ctx.fontBold,
    color: COLOR_MUTED,
  });
  ctx.page.drawText("EL/LA ARRENDATARIO/A (INQUILINO/A)", {
    x: rightX,
    y: ctx.y,
    size: 8.5,
    font: ctx.fontBold,
    color: COLOR_MUTED,
  });

  const lineY = ctx.y - 52;
  ctx.page.drawLine({
    start: { x: leftX, y: lineY },
    end: { x: leftX + colWidth, y: lineY },
    thickness: 0.8,
    color: COLOR_DARK,
  });
  ctx.page.drawLine({
    start: { x: rightX, y: lineY },
    end: { x: rightX + colWidth, y: lineY },
    thickness: 0.8,
    color: COLOR_DARK,
  });

  ctx.page.drawText(sanitizePdfText(propietarioNombre || "Propietario/a"), {
    x: leftX,
    y: lineY - 14,
    size: 9.5,
    font: ctx.fontRegular,
    color: COLOR_DARK,
  });

  const inqTexto =
    inquilinosNombres.length > 0
      ? inquilinosNombres.join(", ")
      : "Inquilino/a";
  ctx.page.drawText(sanitizePdfText(inqTexto).slice(0, 44), {
    x: rightX,
    y: lineY - 14,
    size: 9.5,
    font: ctx.fontRegular,
    color: COLOR_DARK,
  });

  ctx.y = lineY - 34;
}

export function drawFooter(ctx: PdfCanvasContext): void {
  const pages = ctx.doc.getPages();
  const pageNum = pages.length;
  ctx.page.drawLine({
    start: { x: ctx.marginX, y: 42 },
    end: { x: ctx.width - ctx.marginX, y: 42 },
    thickness: 0.5,
    color: COLOR_BORDER,
  });
  ctx.page.drawText(
    "Techo y Hecho — Documento informativo y de formalización contractual entre las partes.",
    {
      x: ctx.marginX,
      y: 28,
      size: 7.5,
      font: ctx.fontRegular,
      color: COLOR_MUTED,
    }
  );
  ctx.page.drawText(`Página ${pageNum}`, {
    x: ctx.width - ctx.marginX - 42,
    y: 28,
    size: 7.5,
    font: ctx.fontRegular,
    color: COLOR_MUTED,
  });
}
