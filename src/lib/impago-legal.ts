/**
 * Lógica pura de ciclo de mensualidades y avisos legales por impago conforme a la LAU (España).
 * - Generación mensual: día 1 de cada mes (o día de inicio configurado manualmente por el propietario).
 * - Vencimiento (estado rojo + aviso legal): tras pasar el día 5 si no se modificó manualmente,
 *   o tras pasar el día final de pago (`rango_pago_fin ?? dia_pago_mes`) si se configuró otro día distinto al 1.
 * - Base legal: Art. 17 y Art. 27.2.a de la Ley 29/1994, de Arrendamientos Urbanos (LAU).
 */

export interface CicloPagoMensual {
  mesReferencia: string; // YYYY-MM
  periodoMesLabel: string; // Ej. "Diciembre 2026"
  diaInicioGeneracion: number;
  diaLimitePago: number;
  fechaLimitePago: string; // YYYY-MM-DD
  debeGenerarseHoy: boolean;
  estaVencidoHoy: boolean;
  diasRetraso: number;
}

export interface DatosAvisoImpago {
  inquilinoNombre?: string;
  propietarioNombre?: string;
  viviendaDireccion?: string;
  periodoMes: string;
  importeEur: number;
  fechaLimitePago: string;
}

export const AVISO_IMPAGO_ESTANDAR_LAU = `Estimado/a {{inquilino}},

Le escribimos de forma cordial para recordarle que, a fecha de hoy, consta pendiente de abono la mensualidad correspondiente a {{mes}} de la vivienda sita en {{vivienda}}, por importe de {{importe}}, cuyo plazo ordinario de pago finalizó el {{fechaLimite}}.

Conforme a lo establecido en el contrato de arrendamiento y en el artículo 17 de la Ley de Arrendamientos Urbanos (LAU), le rogamos que regularice el pago a la mayor brevedad posible o que, en caso de haber realizado ya la transferencia, nos confirme el abono a través de Techo y Hecho para actualizar el recibo.

Recordamos asimismo que el impago reiterado de la renta o cantidades asimiladas faculta al arrendador para instar la resolución del contrato según el artículo 27.2.a) de la LAU, situación que deseamos evitar resolviendo cualquier incidencia de forma amistosa.

Quedamos a su disposición para cualquier aclaración.

Un cordial saludo,
{{propietario}}`;

const MESES_ES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function getLastDayOfMonth(year: number, monthIndex0: number): number {
  return new Date(Date.UTC(year, monthIndex0 + 1, 0)).getUTCDate();
}

/**
 * Calcula las fechas de generación y vencimiento de la mensualidad del mes actual.
 */
export function calcularCicloPagoMensual(params?: {
  diaPagoMes?: number | null;
  rangoPagoFin?: number | null;
  fechaReferencia?: Date;
}): CicloPagoMensual {
  const ahora = params?.fechaReferencia ?? new Date();
  const year = ahora.getUTCFullYear();
  const month0 = ahora.getUTCMonth();
  const todayDay = ahora.getUTCDate();
  const lastDay = getLastDayOfMonth(year, month0);

  const diaPago =
    typeof params?.diaPagoMes === "number" &&
    params.diaPagoMes >= 1 &&
    params.diaPagoMes <= 28
      ? params.diaPagoMes
      : 5;

  const rangoFin =
    typeof params?.rangoPagoFin === "number" &&
    params.rangoPagoFin >= diaPago &&
    params.rangoPagoFin <= 28
      ? params.rangoPagoFin
      : null;

  // Regla acordada:
  // - El recibo del mes en curso se genera siempre el día 1 de cada mes (ej. 1/1/2027 -> Enero 2027).
  // - Vence tras pasar el día límite configurado (por defecto día 5).
  const diaInicioGeneracion = 1;

  let diaLimitePago: number;
  if (rangoFin !== null) {
    diaLimitePago = rangoFin;
  } else if (diaPago !== 1) {
    diaLimitePago = diaPago;
  } else {
    diaLimitePago = 5;
  }

  const diaLimiteClamped = Math.min(diaLimitePago, lastDay);
  const mesReferencia = `${year}-${pad2(month0 + 1)}`;
  const periodoMesLabel = `${MESES_ES[month0]} ${year}`;
  const fechaLimitePago = `${mesReferencia}-${pad2(diaLimiteClamped)}`;

  const debeGenerarseHoy = todayDay >= diaInicioGeneracion;
  const estaVencidoHoy = todayDay > diaLimiteClamped;
  const diasRetraso = estaVencidoHoy ? todayDay - diaLimiteClamped : 0;

  return {
    mesReferencia,
    periodoMesLabel,
    diaInicioGeneracion,
    diaLimitePago: diaLimiteClamped,
    fechaLimitePago,
    debeGenerarseHoy,
    estaVencidoHoy,
    diasRetraso,
  };
}

/**
 * Determina si un movimiento de renta está vencido (impagado tras pasar su día límite).
 */
export function estaRentaVencida(params: {
  tipo?: string;
  estado?: string;
  fechaLimitePago?: string | null;
  mesReferencia?: string | null;
  diaPagoMes?: number | null;
  rangoPagoFin?: number | null;
  fechaReferencia?: Date;
}): boolean {
  if (params.tipo && params.tipo !== "renta") return false;
  if (params.estado && params.estado !== "pendiente") return false;

  const ahora = params.fechaReferencia ?? new Date();
  const hoyIso = `${ahora.getUTCFullYear()}-${pad2(ahora.getUTCMonth() + 1)}-${pad2(
    ahora.getUTCDate()
  )}`;

  if (params.fechaLimitePago && /^\d{4}-\d{2}-\d{2}/.test(params.fechaLimitePago)) {
    return hoyIso > params.fechaLimitePago.slice(0, 10);
  }

  if (params.mesReferencia && /^\d{4}-\d{2}$/.test(params.mesReferencia)) {
    const [yStr, mStr] = params.mesReferencia.split("-");
    const cicloMes = calcularCicloPagoMensual({
      diaPagoMes: params.diaPagoMes,
      rangoPagoFin: params.rangoPagoFin,
      fechaReferencia: new Date(Date.UTC(Number(yStr), Number(mStr) - 1, 15)),
    });
    return hoyIso > cicloMes.fechaLimitePago;
  }

  const cicloActual = calcularCicloPagoMensual({
    diaPagoMes: params.diaPagoMes,
    rangoPagoFin: params.rangoPagoFin,
    fechaReferencia: ahora,
  });
  return cicloActual.estaVencidoHoy;
}

/**
 * Rellena la plantilla de aviso de impago (personalizada o estándar LAU) con los datos reales.
 */
export function renderizarAvisoImpago(
  plantilla: string | null | undefined,
  datos: DatosAvisoImpago
): string {
  const base =
    plantilla && plantilla.trim().length > 0
      ? plantilla
      : AVISO_IMPAGO_ESTANDAR_LAU;

  const importeTexto = `${Number(datos.importeEur || 0)
    .toFixed(2)
    .replace(".", ",")} €`;

  return base
    .replace(/\{\{inquilino\}\}/gi, datos.inquilinoNombre || "inquilino/a")
    .replace(/\{\{propietario\}\}/gi, datos.propietarioNombre || "La propiedad")
    .replace(/\{\{vivienda\}\}/gi, datos.viviendaDireccion || "la vivienda arrendada")
    .replace(/\{\{mes\}\}/gi, datos.periodoMes)
    .replace(/\{\{importe\}\}/gi, importeTexto)
    .replace(/\{\{fechaLimite\}\}/gi, datos.fechaLimitePago);
}

export interface ProrrateoPrimerMes {
  importe: number;
  esProrrateado: boolean;
  diasCobrados: number;
  diasDelMes: number;
}

/**
 * Calcula el prorrateo proporcional por días naturales del primer mes de contrato
 * si no empieza el día 1. Ej.: inicio 22/11/2026 con renta 1.050 € -> 9/30 días = 315,00 €.
 */
export function calcularProrrateoPrimerMes(
  fechaInicioIso: string,
  rentaMensualEur: number
): ProrrateoPrimerMes {
  const limpia = (fechaInicioIso || "").slice(0, 10);
  const partes = limpia.split("-").map(Number);
  if (partes.length !== 3 || partes.some((n) => Number.isNaN(n))) {
    return {
      importe: Number(Number(rentaMensualEur || 0).toFixed(2)),
      esProrrateado: false,
      diasCobrados: 30,
      diasDelMes: 30,
    };
  }

  const [year, month1, day] = partes;
  const diasDelMes = getLastDayOfMonth(year, month1 - 1);
  if (day <= 1 || day > diasDelMes) {
    return {
      importe: Number(Number(rentaMensualEur || 0).toFixed(2)),
      esProrrateado: false,
      diasCobrados: diasDelMes,
      diasDelMes,
    };
  }

  const diasCobrados = diasDelMes - day + 1;
  const importe = Math.round(((rentaMensualEur * diasCobrados) / diasDelMes) * 100) / 100;

  return {
    importe,
    esProrrateado: true,
    diasCobrados,
    diasDelMes,
  };
}

export interface MesContratoGenerado {
  mesReferencia: string; // YYYY-MM
  periodoMesLabel: string; // Ej. "Noviembre 2026"
  esMesActual: boolean;
  esPrimerMesContrato: boolean;
  fechaLimitePago: string;
}

/**
 * Genera la lista ordenada de meses desde el inicio del contrato (hasta máx. 24 meses atrás)
 * hasta el mes en curso inclusive.
 */
export function generarListaMesesDesdeInicio(
  fechaInicioIso: string,
  fechaReferencia: Date = new Date(),
  diaPagoMes?: number | null,
  rangoPagoFin?: number | null,
  maxMesesAtras = 24
): MesContratoGenerado[] {
  const limpia = (fechaInicioIso || "").slice(0, 10);
  const partes = limpia.split("-").map(Number);
  if (partes.length !== 3 || partes.some((n) => Number.isNaN(n))) return [];

  const [startYear, startMonth1] = partes;
  const startTotal = startYear * 12 + (startMonth1 - 1);

  const curYear = fechaReferencia.getUTCFullYear();
  const curMonth0 = fechaReferencia.getUTCMonth();
  const curTotal = curYear * 12 + curMonth0;

  if (startTotal > curTotal) return [];

  const fromTotal = Math.max(startTotal, curTotal - maxMesesAtras);
  const resultado: MesContratoGenerado[] = [];

  for (let m = fromTotal; m <= curTotal; m++) {
    const y = Math.floor(m / 12);
    const m0 = m % 12;
    const refDate = new Date(Date.UTC(y, m0, 15));
    const ciclo = calcularCicloPagoMensual({
      diaPagoMes,
      rangoPagoFin,
      fechaReferencia: refDate,
    });
    resultado.push({
      mesReferencia: ciclo.mesReferencia,
      periodoMesLabel: ciclo.periodoMesLabel,
      esMesActual: m === curTotal,
      esPrimerMesContrato: m === startTotal,
      fechaLimitePago: ciclo.fechaLimitePago,
    });
  }

  return resultado;
}
