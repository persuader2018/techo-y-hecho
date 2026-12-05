/**
 * Lógica pura de plazos legales según la Ley de Arrendamientos Urbanos (LAU — España).
 * - Actualización anual de renta (Art. 18 LAU): solo tras cumplir 1 año de vigencia
 *   o desde la última actualización legal, con aviso previo al menos 1 mes (30 días) antes.
 * - Preavisos de fin de contrato / prórroga (Art. 9 y Art. 10 LAU):
 *   - Propietario: al menos 4 meses antes del vencimiento (vivienda habitual).
 *   - Inquilino: al menos 2 meses antes del vencimiento (vivienda habitual).
 *   - Prórroga tácita anual: al menos 30 días (1 mes) antes de cada anualidad.
 */

export type TipoContratoLegal = "habitual" | "temporada" | "habitaciones";

export interface EvaluacionActualizacionRenta {
  puedeAplicarHoy: boolean;
  enVentanaAvisoPrevio: boolean;
  esMomentoLegalOptimo: boolean;
  fechaBaseReferencia: string;
  proximaFechaElegible: string;
  fechaInicioVentanaAviso: string;
  mesEfectoSugerido: string;
  diasHastaProximaActualizacion: number;
  diasHastaVentanaAviso: number;
  motivo: string;
}

export interface AvisoLegalPlazo {
  id: string;
  tipo:
    | "actualizacion_renta_aviso"
    | "actualizacion_renta_disponible"
    | "fin_contrato_propietario"
    | "fin_contrato_inquilino"
    | "prorroga_tacita";
  severidad: "info" | "warning" | "urgent";
  destinatario: "propietario" | "inquilino" | "ambos";
  titulo: string;
  mensaje: string;
  fechaLimite: string;
  diasRestantes: number;
}

const MS_POR_DIA = 1000 * 60 * 60 * 24;

function parseFechaIso(fechaStr: string): Date | null {
  if (!fechaStr) return null;
  const limpia = fechaStr.slice(0, 10);
  const partes = limpia.split("-").map(Number);
  if (partes.length !== 3 || partes.some((n) => Number.isNaN(n))) {
    const parsed = new Date(fechaStr);
    return Number.isNaN(parsed.getTime()) ? null : startOfUtcDay(parsed);
  }
  return new Date(Date.UTC(partes[0], partes[1] - 1, partes[2]));
}

function startOfUtcDay(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

function formatIso(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function formatearFechaEs(fechaIso: string): string {
  const d = parseFechaIso(fechaIso);
  if (!d) return fechaIso;
  return d.toLocaleDateString("es-ES", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function addYearsUtc(d: Date, years: number): Date {
  return new Date(Date.UTC(d.getUTCFullYear() + years, d.getUTCMonth(), d.getUTCDate()));
}

function addMonthsUtc(d: Date, months: number): Date {
  const targetMonth = d.getUTCMonth() + months;
  const candidate = new Date(Date.UTC(d.getUTCFullYear(), targetMonth, 1));
  const lastDayOfTargetMonth = new Date(
    Date.UTC(candidate.getUTCFullYear(), candidate.getUTCMonth() + 1, 0)
  ).getUTCDate();
  const day = Math.min(d.getUTCDate(), lastDayOfTargetMonth);
  return new Date(Date.UTC(candidate.getUTCFullYear(), candidate.getUTCMonth(), day));
}

function addDaysUtc(d: Date, days: number): Date {
  return new Date(d.getTime() + days * MS_POR_DIA);
}

function diffDaysUtc(a: Date, b: Date): number {
  return Math.round((a.getTime() - b.getTime()) / MS_POR_DIA);
}

/**
 * Evalúa si hoy corresponde aplicar la actualización anual legal de renta
 * o si estamos dentro de la ventana de preaviso de 30 días (Art. 18 LAU).
 */
export function evaluarActualizacionRentaLegal(
  fechaInicioContrato: string,
  ultimaActualizacionRenta?: string | null,
  fechaReferencia: Date = new Date()
): EvaluacionActualizacionRenta {
  const hoy = startOfUtcDay(fechaReferencia);
  const inicio = parseFechaIso(fechaInicioContrato) ?? hoy;
  const ultima = ultimaActualizacionRenta ? parseFechaIso(ultimaActualizacionRenta) : null;

  // La fecha base es la última actualización si existe y es posterior al inicio
  const fechaBase = ultima && ultima.getTime() > inicio.getTime() ? ultima : inicio;
  const proximaElegible = addYearsUtc(fechaBase, 1);
  const inicioVentanaAviso = addDaysUtc(proximaElegible, -30);

  const diasHastaProxima = diffDaysUtc(proximaElegible, hoy);
  const diasHastaVentanaAviso = diffDaysUtc(inicioVentanaAviso, hoy);

  const puedeAplicarHoy = diasHastaProxima <= 0;
  const enVentanaAvisoPrevio = !puedeAplicarHoy && diasHastaProxima <= 30;
  const esMomentoLegalOptimo = puedeAplicarHoy || enVentanaAvisoPrevio;

  const mesSiguiente = addMonthsUtc(hoy, 1);
  const mesEfectoSugerido = `${mesSiguiente.getUTCFullYear()}-${String(
    mesSiguiente.getUTCMonth() + 1
  ).padStart(2, "0")}`;

  let motivo: string;
  if (puedeAplicarHoy) {
    motivo = `Se ha cumplido la anualidad desde ${formatearFechaEs(
      formatIso(fechaBase)
    )}. Ya corresponde actualizar la renta (entrará en vigor en el recibo del mes siguiente tras avisar al inquilino).`;
  } else if (enVentanaAvisoPrevio) {
    motivo = `Faltan ${diasHastaProxima} días para cumplir la anualidad (${formatearFechaEs(
      formatIso(proximaElegible)
    )}). Estás dentro del mes previo recomendado para actualizar la renta y mandar el aviso antes de que empiece el nuevo periodo.`;
  } else {
    motivo = `Aviso legal (Art. 18 LAU): la actualización anual corresponde a partir de ${formatearFechaEs(
      formatIso(proximaElegible)
    )} (faltan ${diasHastaProxima} días). Puedes aplicarla igualmente si necesitas dejar programado el aviso para el mes siguiente.`;
  }

  return {
    puedeAplicarHoy,
    enVentanaAvisoPrevio,
    esMomentoLegalOptimo,
    fechaBaseReferencia: formatIso(fechaBase),
    proximaFechaElegible: formatIso(proximaElegible),
    fechaInicioVentanaAviso: formatIso(inicioVentanaAviso),
    mesEfectoSugerido,
    diasHastaProximaActualizacion: diasHastaProxima,
    diasHastaVentanaAviso,
    motivo,
  };
}

/**
 * Calcula los avisos legales previos de fin de contrato, prórroga y actualización
 * de renta para mostrar banners informativos con antelación suficiente.
 */
export function evaluarAvisosLegalesContrato(params: {
  fechaInicio: string;
  fechaFin?: string | null;
  ultimaActualizacionRenta?: string | null;
  tipoContrato?: TipoContratoLegal;
  estadoContrato?: "borrador" | "activo" | "finalizado";
  fechaReferencia?: Date;
}): AvisoLegalPlazo[] {
  if (params.estadoContrato === "finalizado") {
    return [];
  }

  const hoy = startOfUtcDay(params.fechaReferencia ?? new Date());
  const avisos: AvisoLegalPlazo[] = [];

  // 1. Aviso de actualización anual de renta (ventana de 45 días antes hasta disponible)
  const evalRenta = evaluarActualizacionRentaLegal(
    params.fechaInicio,
    params.ultimaActualizacionRenta,
    hoy
  );

  if (evalRenta.puedeAplicarHoy) {
    avisos.push({
      id: "actualizacion-renta-disponible",
      tipo: "actualizacion_renta_disponible",
      severidad: "info",
      destinatario: "propietario",
      titulo: "Actualización anual de renta disponible",
      mensaje: `Ya se ha cumplido la anualidad del contrato (${formatearFechaEs(
        evalRenta.proximaFechaElegible
      )}). Puedes calcular y comunicar formalmente la actualización conforme a la LAU.`,
      fechaLimite: evalRenta.proximaFechaElegible,
      diasRestantes: evalRenta.diasHastaProximaActualizacion,
    });
  } else if (evalRenta.diasHastaProximaActualizacion <= 45) {
    avisos.push({
      id: "actualizacion-renta-aviso",
      tipo: "actualizacion_renta_aviso",
      severidad: evalRenta.enVentanaAvisoPrevio ? "warning" : "info",
      destinatario: "propietario",
      titulo: "Próxima actualización anual de renta (preaviso 30 días)",
      mensaje: `El aniversario del contrato es el ${formatearFechaEs(
        evalRenta.proximaFechaElegible
      )} (en ${evalRenta.diasHastaProximaActualizacion} días). La LAU exige avisar al inquilino al menos 1 mes antes para que la nueva renta entre en vigor en fecha.`,
      fechaLimite: evalRenta.fechaInicioVentanaAviso,
      diasRestantes: evalRenta.diasHastaProximaActualizacion,
    });
  }

  // 2. Avisos de fin de contrato y prórrogas (Art. 9 y Art. 10 LAU)
  const inicio = parseFechaIso(params.fechaInicio);
  const finExplicito = params.fechaFin ? parseFechaIso(params.fechaFin) : null;
  const tipo = params.tipoContrato ?? "habitual";

  // Si no hay fechaFin en vivienda habitual, calculamos el hito legal de 5 años (persona física)
  const fechaVencimiento =
    finExplicito ?? (inicio && tipo === "habitual" ? addYearsUtc(inicio, 5) : null);

  if (fechaVencimiento) {
    const diasHastaFin = diffDaysUtc(fechaVencimiento, hoy);

    if (diasHastaFin >= 0) {
      // Preaviso propietario: 4 meses antes (avisamos desde 5 meses antes)
      const limitePropietario = addMonthsUtc(fechaVencimiento, -4);
      const diasHastaLimiteProp = diffDaysUtc(limitePropietario, hoy);

      if (tipo === "habitual" && diasHastaLimiteProp <= 35 && diasHastaLimiteProp >= -7) {
        avisos.push({
          id: "fin-contrato-propietario-4m",
          tipo: "fin_contrato_propietario",
          severidad: diasHastaLimiteProp <= 15 ? "urgent" : "warning",
          destinatario: "propietario",
          titulo: "Preaviso legal de no renovación (4 meses — propietario)",
          mensaje:
            diasHastaLimiteProp >= 0
              ? `El contrato vence el ${formatearFechaEs(
                  formatIso(fechaVencimiento)
                )}. Si no deseas prorrogarlo, debes notificarlo fehacientemente antes del ${formatearFechaEs(
                  formatIso(limitePropietario)
                )} (quedan ${diasHastaLimiteProp} días).`
              : `El plazo legal de 4 meses de preaviso del propietario (${formatearFechaEs(
                  formatIso(limitePropietario)
                )}) acaba de vencer; salvo acuerdo, el contrato entrará en prórroga.`,
          fechaLimite: formatIso(limitePropietario),
          diasRestantes: diasHastaLimiteProp,
        });
      }

      // Preaviso inquilino: 2 meses antes (avisamos desde 3 meses antes)
      const limiteInquilino = addMonthsUtc(fechaVencimiento, -2);
      const diasHastaLimiteInq = diffDaysUtc(limiteInquilino, hoy);

      if (tipo === "habitual" && diasHastaLimiteInq <= 35 && diasHastaLimiteInq >= -7) {
        avisos.push({
          id: "fin-contrato-inquilino-2m",
          tipo: "fin_contrato_inquilino",
          severidad: diasHastaLimiteInq <= 15 ? "urgent" : "warning",
          destinatario: "inquilino",
          titulo: "Preaviso legal de no renovación (2 meses — inquilino)",
          mensaje:
            diasHastaLimiteInq >= 0
              ? `El contrato vence el ${formatearFechaEs(
                  formatIso(fechaVencimiento)
                )}. Si no deseas continuar, debes avisar antes del ${formatearFechaEs(
                  formatIso(limiteInquilino)
                )} (quedan ${diasHastaLimiteInq} días).`
              : `El plazo legal de 2 meses de preaviso del inquilino (${formatearFechaEs(
                  formatIso(limiteInquilino)
                )}) ha vencido recientemente.`,
          fechaLimite: formatIso(limiteInquilino),
          diasRestantes: diasHastaLimiteInq,
        });
      }

      // Preaviso de 30 días en prórroga tácita o contrato de temporada/habitaciones
      if (diasHastaFin <= 45) {
        const limite30Dias = addDaysUtc(fechaVencimiento, -30);
        const diasHastaLimite30 = diffDaysUtc(limite30Dias, hoy);
        avisos.push({
          id: "prorroga-tacita-30d",
          tipo: "prorroga_tacita",
          severidad: diasHastaFin <= 15 ? "urgent" : "warning",
          destinatario: "ambos",
          titulo:
            tipo === "habitual"
              ? "Aviso de prórroga tácita / cierre de contrato (30 días)"
              : "Próximo fin de contrato (preaviso 30 días)",
          mensaje: `Fecha de vencimiento prevista: ${formatearFechaEs(
            formatIso(fechaVencimiento)
          )} (en ${diasHastaFin} días). En prórrogas tácitas anuales, el preaviso mínimo es de 30 días (${formatearFechaEs(
            formatIso(limite30Dias)
          )}).`,
          fechaLimite: formatIso(limite30Dias),
          diasRestantes: diasHastaLimite30,
        });
      }
    }
  }

  return avisos;
}

/**
 * Formatea el día o rango de pago mensual configurado en el contrato.
 */
export function formatearDiaPago(
  diaPagoMes?: number | null,
  rangoPagoFin?: number | null
): string {
  const inicio = diaPagoMes && diaPagoMes >= 1 && diaPagoMes <= 28 ? diaPagoMes : 5;
  if (rangoPagoFin && rangoPagoFin > inicio && rangoPagoFin <= 28) {
    return `Del día ${inicio} al ${rangoPagoFin} de cada mes`;
  }
  return `Día ${inicio} de cada mes`;
}
