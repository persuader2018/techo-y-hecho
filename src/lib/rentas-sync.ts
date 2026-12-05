import * as webpush from "web-push";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  AVISO_IMPAGO_ESTANDAR_LAU,
  calcularCicloPagoMensual,
  calcularProrrateoPrimerMes,
  generarListaMesesDesdeInicio,
  renderizarAvisoImpago,
} from "@/lib/impago-legal";

interface ContratoSyncRow {
  id: string;
  vivienda_id: string;
  propietario_id: string;
  inquilino_id: string | null;
  email_inquilino_invitado: string | null;
  emails_inquilinos?: string[] | null;
  fecha_inicio: string | null;
  renta_mensual_eur: number;
  renta_programada_eur?: number | null;
  mes_efecto_renta?: string | null;
  dia_pago_mes: number | null;
  rango_pago_fin: number | null;
  plantilla_aviso_impago: string | null;
  emails_impago_ia_activos: boolean | null;
  estado: string;
  viviendas?:
    | { alias?: string; direccion?: string }
    | { alias?: string; direccion?: string }[]
    | null;
}

export interface RentasSyncResult {
  mesReferencia: string;
  contratosRevisados: number;
  recibosCreados: number;
  avisosVencidosGenerados: number;
  emailsImpagoEnviados: number;
  vencidosIds: string[];
}

async function enviarPushSiConfigurado(
  admin: SupabaseClient,
  userIds: string[],
  payload: { title: string; body: string; url: string; tipo: string }
): Promise<void> {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey || userIds.length === 0) return;

  const subject =
    process.env.VAPID_SUBJECT || "mailto:josejavier.fernandezroman@gmail.com";

  const { data: subs } = await admin
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .in("usuario_id", userIds);

  if (!subs || subs.length === 0) return;

  webpush.setVapidDetails(subject, publicKey, privateKey);
  const expiredIds: string[] = [];

  await Promise.all(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          JSON.stringify(payload)
        );
      } catch (err: unknown) {
        const statusCode =
          typeof err === "object" && err !== null && "statusCode" in err
            ? Number((err as { statusCode?: number }).statusCode)
            : 0;
        if (statusCode === 404 || statusCode === 410) {
          expiredIds.push(sub.id);
        }
      }
    })
  );

  if (expiredIds.length > 0) {
    await admin.from("push_subscriptions").delete().in("id", expiredIds);
  }
}

async function enviarEmailImpagoResend(params: {
  to: string[];
  subject: string;
  text: string;
}): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || params.to.length === 0) return false;

  const from =
    process.env.EMAIL_FROM || "Techo y Hecho <onboarding@resend.dev>";

  const html = `<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #1f2937; line-height: 1.6;">
    <h2 style="color: #103b31; margin-bottom: 12px;">Techo y Hecho — Recordatorio de renta</h2>
    <p>${params.text.replace(/\n/g, "<br />")}</p>
    <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;" />
    <p style="font-size: 12px; color: #6b7280;">Aviso automático generado desde Techo y Hecho conforme a la configuración del arrendador.</p>
  </div>`;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: params.to,
        reply_to: "josejavier.fernandezroman@gmail.com",
        subject: params.subject,
        text: params.text,
        html,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

function parseFechaInicioUtc(fechaInicio?: string | null): Date | null {
  if (!fechaInicio) return null;
  const limpia = fechaInicio.slice(0, 10);
  const parts = limpia.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;
  return new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
}

/**
 * Sincroniza la mensualidad inicial (mes de firma), la mensualidad del mes actual (día 1)
 * y los avisos de vencimiento/impago (auto-rellenando nombres y emails de todos los inquilinos).
 */
export async function sincronizarRentasMensuales(
  admin: SupabaseClient,
  options?: { userId?: string; fechaReferencia?: Date }
): Promise<RentasSyncResult> {
  const ahora = options?.fechaReferencia ?? new Date();
  const ahoraIso = ahora.toISOString();
  const cicloBase = calcularCicloPagoMensual({ fechaReferencia: ahora });

  const selectColumns =
    "id, vivienda_id, propietario_id, inquilino_id, email_inquilino_invitado, emails_inquilinos, fecha_inicio, renta_mensual_eur, renta_programada_eur, mes_efecto_renta, dia_pago_mes, rango_pago_fin, plantilla_aviso_impago, emails_impago_ia_activos, estado, viviendas(alias, direccion)";

  let contratos: ContratoSyncRow[] = [];

  if (options?.userId) {
    const userId = options.userId;
    const [{ data: propViviendas }, { data: inqContratos }] = await Promise.all([
      admin
        .from("vivienda_propietarios")
        .select("vivienda_id")
        .eq("usuario_id", userId),
      admin
        .from("contrato_inquilinos")
        .select("contrato_id")
        .eq("usuario_id", userId),
    ]);

    const viviendaIds = (propViviendas || []).map((r) => String(r.vivienda_id));
    const contratoIds = (inqContratos || []).map((r) => String(r.contrato_id));

    const filtros: string[] = [
      `propietario_id.eq.${userId}`,
      `inquilino_id.eq.${userId}`,
    ];
    if (viviendaIds.length > 0) {
      filtros.push(`vivienda_id.in.(${viviendaIds.join(",")})`);
    }
    if (contratoIds.length > 0) {
      filtros.push(`id.in.(${contratoIds.join(",")})`);
    }

    const { data } = await admin
      .from("contratos")
      .select(selectColumns)
      .eq("estado", "activo")
      .or(filtros.join(","));

    contratos = (data || []) as ContratoSyncRow[];
  } else {
    const { data } = await admin
      .from("contratos")
      .select(selectColumns)
      .eq("estado", "activo");

    contratos = (data || []) as ContratoSyncRow[];
  }

  let recibosCreados = 0;
  let avisosVencidosGenerados = 0;
  let emailsImpagoEnviados = 0;
  const vencidosIds: string[] = [];

  for (const contrato of contratos) {
    const ciclo = calcularCicloPagoMensual({
      diaPagoMes: contrato.dia_pago_mes,
      rangoPagoFin: contrato.rango_pago_fin,
      fechaReferencia: ahora,
    });

    const vivObj = Array.isArray(contrato.viviendas)
      ? contrato.viviendas[0]
      : contrato.viviendas;
    const direccionVivienda = vivObj?.direccion || vivObj?.alias || "tu vivienda";

    // Obtener inquilinos vinculados (IDs, nombres y emails)
    const { data: inqRows } = await admin
      .from("contrato_inquilinos")
      .select("usuario_id, email_notificaciones, recibir_emails")
      .eq("contrato_id", contrato.id);

    const inquilinoIds = Array.from(
      new Set(
        [
          ...(inqRows || []).map((r) => String(r.usuario_id)),
          ...(contrato.inquilino_id ? [String(contrato.inquilino_id)] : []),
        ].filter(Boolean)
      )
    );

    let nombresInquilinos: string[] = [];
    if (inquilinoIds.length > 0) {
      const { data: perfilesInq } = await admin
        .from("perfiles")
        .select("nombre_completo, email")
        .in("id", inquilinoIds);
      nombresInquilinos = (perfilesInq || [])
        .map((p) => String(p.nombre_completo || "").trim())
        .filter(Boolean);
    }

    // 0. Promover renta programada si ya llegó su mes de efecto (ej. aviso en Nov -> efecto 1 Dic)
    let rentaVigente = Number(contrato.renta_mensual_eur || 0);
    let rentaPromovidaAhora = false;
    if (
      contrato.renta_programada_eur &&
      contrato.mes_efecto_renta &&
      ciclo.mesReferencia >= contrato.mes_efecto_renta
    ) {
      rentaVigente = Number(contrato.renta_programada_eur);
      rentaPromovidaAhora = true;
      await admin
        .from("contratos")
        .update({
          renta_mensual_eur: rentaVigente,
          renta_programada_eur: null,
          mes_efecto_renta: null,
        })
        .eq("id", contrato.id);
    }

    // Obtener los recibos de renta ya existentes para este contrato
    const { data: movimientosRentaExistentes } = await admin
      .from("movimientos")
      .select(
        "id, mes_referencia, estado_pago, fecha_limite_pago, aviso_mensual_enviado_en, aviso_vencido_enviado_en, importe_total_eur"
      )
      .eq("contrato_id", contrato.id)
      .eq("tipo", "renta");

    const mapaPorMes = new Map<
      string,
      {
        id: string;
        mes_referencia: string | null;
        estado_pago: string;
        fecha_limite_pago: string | null;
        aviso_mensual_enviado_en: string | null;
        aviso_vencido_enviado_en: string | null;
        importe_total_eur: number;
      }
    >();
    for (const mov of movimientosRentaExistentes || []) {
      if (mov.mes_referencia) {
        mapaPorMes.set(String(mov.mes_referencia), mov);
      }
    }

    // 1. Generar meses anteriores como pagados (histórico inicial con prorrateo si aplica) y mes actual como pendiente
    let movActual = mapaPorMes.get(ciclo.mesReferencia) ?? null;

    if (contrato.fecha_inicio) {
      const listaMeses = generarListaMesesDesdeInicio(
        contrato.fecha_inicio,
        ahora,
        contrato.dia_pago_mes,
        contrato.rango_pago_fin,
        24
      );

      for (const itemMes of listaMeses) {
        const yaExiste = mapaPorMes.get(itemMes.mesReferencia);

        if (!itemMes.esMesActual) {
          if (!yaExiste) {
            const prorrateo = itemMes.esPrimerMesContrato
              ? calcularProrrateoPrimerMes(contrato.fecha_inicio, rentaVigente)
              : { importe: rentaVigente, esProrrateado: false, diasCobrados: 30, diasDelMes: 30 };

            const conceptoHist = prorrateo.esProrrateado
              ? `Mensualidad de renta — ${itemMes.periodoMesLabel} (prorrateo ${prorrateo.diasCobrados}/${prorrateo.diasDelMes} días)`
              : `Mensualidad de renta — ${itemMes.periodoMesLabel}`;

            const { error: errHist } = await admin.from("movimientos").insert({
              contrato_id: contrato.id,
              tipo: "renta",
              concepto: conceptoHist,
              periodo_mes: itemMes.periodoMesLabel,
              mes_referencia: itemMes.mesReferencia,
              fecha_limite_pago: itemMes.fechaLimitePago,
              fecha_pago: itemMes.esPrimerMesContrato
                ? contrato.fecha_inicio.slice(0, 10)
                : `${itemMes.mesReferencia}-01`,
              importe_total_eur: prorrateo.importe,
              porcentaje_inquilino: 100,
              estado_pago: "verificado_propietario",
              es_historico_inicial: true,
            });

            if (!errHist) {
              recibosCreados += 1;
            }
          }
          continue;
        }

        // Mes en curso
        if (yaExiste) {
          movActual = yaExiste;
          if (
            rentaPromovidaAhora &&
            yaExiste.estado_pago === "pendiente" &&
            !itemMes.esPrimerMesContrato
          ) {
            await admin
              .from("movimientos")
              .update({ importe_total_eur: rentaVigente })
              .eq("id", yaExiste.id);
            movActual.importe_total_eur = rentaVigente;
          }
        } else if (ciclo.debeGenerarseHoy) {
          const prorrateoActual = itemMes.esPrimerMesContrato
            ? calcularProrrateoPrimerMes(contrato.fecha_inicio, rentaVigente)
            : { importe: rentaVigente, esProrrateado: false, diasCobrados: 30, diasDelMes: 30 };

          const conceptoActual = prorrateoActual.esProrrateado
            ? `Mensualidad de renta — ${itemMes.periodoMesLabel} (prorrateo ${prorrateoActual.diasCobrados}/${prorrateoActual.diasDelMes} días)`
            : `Mensualidad de renta — ${itemMes.periodoMesLabel}`;

          const { data: insertado, error: insertError } = await admin
            .from("movimientos")
            .insert({
              contrato_id: contrato.id,
              tipo: "renta",
              concepto: conceptoActual,
              periodo_mes: itemMes.periodoMesLabel,
              mes_referencia: itemMes.mesReferencia,
              fecha_limite_pago: itemMes.fechaLimitePago,
              importe_total_eur: prorrateoActual.importe,
              porcentaje_inquilino: 100,
              estado_pago: "pendiente",
              es_historico_inicial: false,
              aviso_mensual_enviado_en: ahoraIso,
            })
            .select(
              "id, mes_referencia, estado_pago, fecha_limite_pago, aviso_mensual_enviado_en, aviso_vencido_enviado_en, importe_total_eur"
            )
            .maybeSingle();

          if (!insertError && insertado) {
            movActual = insertado;
            recibosCreados += 1;

            if (inquilinoIds.length > 0) {
              const notifRows = inquilinoIds.map((uid) => ({
                usuario_id: uid,
                vivienda_id: contrato.vivienda_id,
                tipo: "recibo",
                titulo: `Nueva mensualidad disponible (${itemMes.periodoMesLabel})`,
                mensaje: `Ya tienes disponible el recibo de ${prorrateoActual.importe.toFixed(
                  2
                )} € de ${direccionVivienda}. Plazo de pago hasta el día ${
                  ciclo.diaLimitePago
                }.`,
                enlace: "/pagos",
              }));

              await admin.from("notificaciones").insert(notifRows);
              await enviarPushSiConfigurado(admin, inquilinoIds, {
                title: `Mensualidad ${itemMes.periodoMesLabel}`,
                body: `Recibo pendiente (${prorrateoActual.importe.toFixed(
                  2
                )} €). Plazo hasta el día ${ciclo.diaLimitePago}.`,
                url: "/pagos",
                tipo: "recibo",
              });
            }
          }
        }
      }
    } else if (!movActual && ciclo.debeGenerarseHoy) {
      const { data: insertado, error: insertError } = await admin
        .from("movimientos")
        .insert({
          contrato_id: contrato.id,
          tipo: "renta",
          concepto: `Mensualidad de renta — ${ciclo.periodoMesLabel}`,
          periodo_mes: ciclo.periodoMesLabel,
          mes_referencia: ciclo.mesReferencia,
          fecha_limite_pago: ciclo.fechaLimitePago,
          importe_total_eur: rentaVigente,
          porcentaje_inquilino: 100,
          estado_pago: "pendiente",
          es_historico_inicial: false,
          aviso_mensual_enviado_en: ahoraIso,
        })
        .select(
          "id, mes_referencia, estado_pago, fecha_limite_pago, aviso_mensual_enviado_en, aviso_vencido_enviado_en, importe_total_eur"
        )
        .maybeSingle();

      if (!insertError && insertado) {
        movActual = insertado;
        recibosCreados += 1;
      }
    }

    // 2. Comprobar vencimiento (estado rojo + aviso legal + email PRO auto-rellenado)
    if (movActual && movActual.estado_pago === "pendiente" && ciclo.estaVencidoHoy) {
      vencidosIds.push(String(movActual.id));

      if (!movActual.aviso_vencido_enviado_en) {
        avisosVencidosGenerados += 1;

        const notifVencidoRows = [
          ...inquilinoIds.map((uid) => ({
            usuario_id: uid,
            vivienda_id: contrato.vivienda_id,
            tipo: "aviso_legal",
            titulo: `Renta vencida — ${ciclo.periodoMesLabel}`,
            mensaje: `El plazo de pago de ${direccionVivienda} finalizó el ${ciclo.fechaLimitePago}. Por favor, regulariza el abono o márcalo como pagado en Mis Pagos.`,
            enlace: "/pagos",
          })),
          {
            usuario_id: contrato.propietario_id,
            vivienda_id: contrato.vivienda_id,
            tipo: "aviso_legal",
            titulo: `Mensualidad vencida en ${direccionVivienda}`,
            mensaje: `La renta de ${ciclo.periodoMesLabel} sigue pendiente tras el ${ciclo.fechaLimitePago}.`,
            enlace: "/pagos",
          },
        ];

        await admin.from("notificaciones").insert(notifVencidoRows);
        await enviarPushSiConfigurado(admin, inquilinoIds, {
          title: `Aviso de renta vencida (${ciclo.periodoMesLabel})`,
          body: `Plazo finalizado el ${ciclo.fechaLimitePago}. Accede a Mis Pagos para confirmarlo.`,
          url: "/pagos",
          tipo: "aviso_legal",
        });

        const { data: propPerfil } = await admin
          .from("perfiles")
          .select("es_pro, nombre_completo")
          .eq("id", contrato.propietario_id)
          .maybeSingle();

        const esPro = Boolean(propPerfil?.es_pro);
        const emailsActivos = contrato.emails_impago_ia_activos !== false;

        if (esPro && emailsActivos) {
          const emailsDestino = Array.from(
            new Set(
              [
                ...(inqRows || [])
                  .filter((r) => r.recibir_emails !== false && r.email_notificaciones)
                  .map((r) => String(r.email_notificaciones).trim()),
                ...(Array.isArray(contrato.emails_inquilinos)
                  ? contrato.emails_inquilinos.map((e) => String(e).trim())
                  : []),
                ...(contrato.email_inquilino_invitado
                  ? [String(contrato.email_inquilino_invitado).trim()]
                  : []),
              ].filter(Boolean)
            )
          );

          if (emailsDestino.length > 0) {
            const nombreDestinatario =
              nombresInquilinos.length > 0
                ? nombresInquilinos.join(", ")
                : emailsDestino.map((e) => e.split("@")[0]).join(", ");

            const cuerpoAviso = renderizarAvisoImpago(
              contrato.plantilla_aviso_impago || AVISO_IMPAGO_ESTANDAR_LAU,
              {
                inquilinoNombre: nombreDestinatario,
                propietarioNombre: propPerfil?.nombre_completo || "La propiedad",
                viviendaDireccion: direccionVivienda,
                periodoMes: ciclo.periodoMesLabel,
                importeEur: Number(
                  movActual.importe_total_eur ?? contrato.renta_mensual_eur ?? 0
                ),
                fechaLimitePago: ciclo.fechaLimitePago,
              }
            );

            const asunto = `Recordatorio de pago de alquiler — ${ciclo.periodoMesLabel}`;
            const enviado = await enviarEmailImpagoResend({
              to: emailsDestino,
              subject: asunto,
              text: cuerpoAviso,
            });

            if (enviado) {
              emailsImpagoEnviados += 1;
            }

            await admin.from("comunicaciones").insert({
              contrato_id: contrato.id,
              vivienda_id: contrato.vivienda_id,
              tipo: "aviso_legal",
              titulo: asunto,
              cuerpo: cuerpoAviso,
              enviado_por_email: enviado,
              email_destino: emailsDestino.join(", "),
              creado_por: contrato.propietario_id,
            });
          }
        }

        await admin
          .from("movimientos")
          .update({ aviso_vencido_enviado_en: ahoraIso })
          .eq("id", movActual.id);
      }
    }
  }

  return {
    mesReferencia: cicloBase.mesReferencia,
    contratosRevisados: contratos.length,
    recibosCreados,
    avisosVencidosGenerados,
    emailsImpagoEnviados,
    vencidosIds,
  };
}
