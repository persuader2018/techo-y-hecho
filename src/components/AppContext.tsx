"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  VIVIENDAS_DEMO,
  type ComunicacionLegal,
  type FotoEstadoInicial,
  type IncidenciaDemo,
  type MovimientoDemo,
  type NotificacionApp,
  type ParticipanteVivienda,
  type RolUsuario,
  type ViviendaContratoDemo,
} from "@/lib/demo-data";
import type { ResultadoSolvenciaIntegrada } from "@/lib/inquicheck-engine";
import {
  calcularCicloPagoMensual,
  calcularProrrateoPrimerMes,
  generarListaMesesDesdeInicio,
} from "@/lib/impago-legal";
import { supabase } from "@/lib/supabase";

export interface UsuarioSesion {
  id?: string;
  nombre: string;
  email: string;
  rol: RolUsuario;
  esDemo: boolean;
  esPro: boolean;
  registradoDesde: string;
  codigoPasaporte: string;
  presentacionInquilino: string;
  solvenciaIntegrada: ResultadoSolvenciaIntegrada | null;
  notificacionesEmail: boolean;
  stripeSubscriptionStatus?: string | null;
}

export function isAndroidTwa(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get("source") === "twa") {
      window.sessionStorage.setItem("tyh_twa", "1");
      return true;
    }
    if (document.referrer && document.referrer.startsWith("android-app://")) {
      window.sessionStorage.setItem("tyh_twa", "1");
      return true;
    }
    return window.sessionStorage.getItem("tyh_twa") === "1";
  } catch {
    return false;
  }
}

export function formatearDiaPago(diaPagoMes?: number, rangoPagoFin?: number): string {
  const inicio = diaPagoMes && diaPagoMes >= 1 && diaPagoMes <= 28 ? diaPagoMes : 5;
  if (rangoPagoFin && rangoPagoFin > inicio && rangoPagoFin <= 28) {
    return `Del día ${inicio} al ${rangoPagoFin}`;
  }
  return `Día ${inicio}`;
}

export function calcularPlazo15Dias(
  inc: Pick<
    IncidenciaDemo,
    "estado" | "fechaReporteIso" | "fechaTecnicoAsignadoIso" | "diasRestantesPlazo15"
  >
): {
  diasTranscurridos: number;
  diasRestantes: number;
  vencido15Dias: boolean;
  etiquetaContador: string;
} {
  const refIso =
    inc.estado === "aprobada_tecnico" && inc.fechaTecnicoAsignadoIso
      ? inc.fechaTecnicoAsignadoIso
      : inc.fechaReporteIso;

  let diasTranscurridos = 0;
  if (refIso) {
    const tRef = new Date(refIso).getTime();
    if (!Number.isNaN(tRef)) {
      diasTranscurridos = Math.max(
        0,
        Math.floor((Date.now() - tRef) / (1000 * 60 * 60 * 24))
      );
    }
  } else {
    diasTranscurridos = Math.max(0, 15 - (inc.diasRestantesPlazo15 ?? 15));
  }

  const diasRestantes = Math.max(0, 15 - diasTranscurridos);
  const vencido15Dias = diasTranscurridos >= 15;
  const diaActual = Math.min(15, diasTranscurridos + 1);
  const etiquetaContador = vencido15Dias
    ? `Plazo de 15 días vencido (${diasTranscurridos} días)`
    : `Día ${diaActual} de 15 · Faltan ${diasRestantes} días`;

  return {
    diasTranscurridos,
    diasRestantes,
    vencido15Dias,
    etiquetaContador,
  };
}

interface AppContextType {
  usuario: UsuarioSesion | null;
  cargandoDatos: boolean;
  toastMensaje: string | null;
  mostrarToast: (msg: string) => void;
  alternarDemoPro: () => void;
  viviendas: ViviendaContratoDemo[];
  viviendaActiva: ViviendaContratoDemo | null;
  seleccionarVivienda: (id: string) => void;
  notificaciones: NotificacionApp[];
  comunicaciones: ComunicacionLegal[];
  marcarNotificacionLeida: (id: string) => Promise<void>;
  actualizarPreferenciaEmail: (activo: boolean) => Promise<void>;
  entrarDemo: (rol: RolUsuario) => void;
  iniciarSesionSupabase: (
    email: string,
    password: string,
    rol: RolUsuario
  ) => Promise<{ ok: boolean; error?: string }>;
  registrarSupabase: (datos: {
    nombre: string;
    email: string;
    password: string;
    rol: RolUsuario;
    codigoVinculacion?: string;
  }) => Promise<{ ok: boolean; mensaje?: string; error?: string }>;
  cerrarSesion: () => Promise<void>;
  eliminarCuenta: () => Promise<{ ok: boolean; error?: string }>;
  marcarMovimientoPagado: (movId: string) => Promise<void>;
  verificarMovimientoPropietario: (movId: string) => Promise<void>;
  crearMovimiento: (mov: Omit<MovimientoDemo, "id" | "estado">) => Promise<void>;
  crearIncidencia: (
    inc: Omit<
      IncidenciaDemo,
      "id" | "fechaReporte" | "diasRestantesPlazo15" | "estado"
    >
  ) => Promise<void>;
  aprobarPresupuestoInquilino: (incId: string, nota?: string) => Promise<void>;
  aprobarEnviarTecnico: (incId: string, propuesta: string) => Promise<void>;
  denegarIncidenciaPropietario: (incId: string, motivo: string) => Promise<void>;
  darConformidadInquilino: (incId: string) => Promise<void>;
  simularVencimiento15Dias: (incId: string) => void;
  aplicarDescuentoIncidencia: (
    incId: string,
    importeFactura: number
  ) => Promise<void>;
  agregarFotoEstadoInicial: (
    foto: Omit<FotoEstadoInicial, "id" | "fecha">
  ) => Promise<void>;
  validarEstadoInicialInquilino: () => Promise<void>;
  subirDocumentoContrato: (
    tipo: "contrato" | "fianza" | "certificado_energetico",
    url: string,
    nombreArchivo: string
  ) => Promise<void>;
  guardarPresentacionInquilino: (texto: string) => Promise<void>;
  guardarSolvenciaIntegrada: (
    solvencia: ResultadoSolvenciaIntegrada
  ) => Promise<void>;
  actualizarRentaAnual: (datos: {
    nuevaRentaEur: number;
    porcentajeSubida: number;
    normaAplicada: string;
    mesEfecto?: string;
  }) => Promise<void>;
  editarRentaYDiaPago: (
    contratoId: string,
    nuevaRenta: number,
    diaPagoMes: number,
    rangoPagoFin?: number,
    fechaInicio?: string
  ) => Promise<{ ok: boolean; mensaje: string }>;
  borrarVivienda: (
    viviendaContratoId: string
  ) => Promise<{ ok: boolean; mensaje: string }>;
  finalizarArrendamiento: (datos: {
    fianzaDevueltaCompleta: boolean;
    notaCierreFianza: string;
    autorizaCompartirTelefono: boolean;
    generarPdf?: boolean;
    enviarEmailInquilino?: boolean;
    estadoSuministros?: string;
    importeDevolverEur?: number;
  }) => Promise<{ ok: boolean; pdfBase64?: string; mensaje?: string }>;
  enviarComunicacionLegal: (datos: {
    contratoId?: string;
    tipo: "fin_contrato" | "actualizacion_renta" | "aviso_legal";
    asunto: string;
    cuerpo: string;
    enviarEmail?: boolean;
    emailDestino?: string;
    pdfBase64?: string;
    pdfNombre?: string;
    pdfPayload?: Record<string, unknown>;
  }) => Promise<{
    ok: boolean;
    mensaje: string;
    pdfBase64?: string;
    emailEnviado?: boolean;
  }>;
  crearNuevaVivienda: (datos: {
    direccion: string;
    municipio: string;
    rentaBaseEur: number;
    fechaInicio: string;
    imagenUrl?: string;
    emailInquilino?: string;
    esZonaTensionada: boolean;
    diaPagoMes?: number;
    rangoPagoFin?: number;
  }) => Promise<string>;
  vincularPorCodigo: (
    codigo: string
  ) => Promise<{ ok: boolean; mensaje: string }>;
  vincularCopropietarioPorCodigo: (
    codigo: string
  ) => Promise<{ ok: boolean; mensaje: string }>;
  invitarParticipanteEmail: (
    contratoId: string,
    tipo: "inquilino" | "propietario",
    email: string,
    nombre?: string
  ) => Promise<{ ok: boolean; mensaje: string }>;
  toggleAveriasVivienda: (
    viviendaContratoId: string,
    habilitadas: boolean
  ) => Promise<{ ok: boolean; mensaje: string }>;
  guardarConfigAvisoImpago: (
    contratoId: string,
    datos: { emailsImpagoIaActivos: boolean; plantillaAvisoImpago: string }
  ) => Promise<{ ok: boolean; mensaje: string }>;
  recargarPerfil: () => Promise<void>;
  eliminarFotoIncidencia: (incId: string, fotoUrl: string) => Promise<void>;
  marcarNoConformeInquilino: (incId: string) => Promise<void>;
  actualizarEmailsInquilinos: (
    contratoId: string,
    emails: string[]
  ) => Promise<{ ok: boolean; mensaje: string }>;
  editarPagosPuntualesPasaporte: (
    contratoId: string,
    pagosPuntuales: number | null,
    totalPagos: number | null
  ) => Promise<{ ok: boolean; mensaje: string }>;
}

const AppContext = createContext<AppContextType | null>(null);

function generarCodigoPasaporte(seed?: string) {
  const sufijo = (seed || Math.random().toString(36).slice(2, 6))
    .replace(/[^a-zA-Z0-9]/g, "")
    .slice(0, 4)
    .toUpperCase();
  return `TYH-INQ-${sufijo || "2026"}`;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [usuario, setUsuario] = useState<UsuarioSesion | null>(null);
  const [cargandoDatos, setCargandoDatos] = useState(false);
  const [toastMensaje, setToastMensaje] = useState<string | null>(null);
  const [viviendas, setViviendas] = useState<ViviendaContratoDemo[]>([]);
  const [viviendaActivaId, setViviendaActivaId] = useState<string>("");
  const [notificaciones, setNotificaciones] = useState<NotificacionApp[]>([]);
  const [comunicaciones, setComunicaciones] = useState<ComunicacionLegal[]>([]);

  // Detectar ?source=twa o android-app:// al montar
  useEffect(() => {
    isAndroidTwa();
  }, []);

  const mostrarToast = useCallback((msg: string) => {
    setToastMensaje(msg);
    setTimeout(() => {
      setToastMensaje((curr) => (curr === msg ? null : curr));
    }, 3600);
  }, []);

  const alternarDemoPro = () => {
    setUsuario((prev) => {
      if (!prev || !prev.esDemo) return prev;
      const nuevoPro = !prev.esPro;
      mostrarToast(
        nuevoPro
          ? "Previsualización Plan Pro activada (Demo)"
          : "Previsualización Plan Gratis activada (Demo)"
      );
      return { ...prev, esPro: nuevoPro };
    });
  };

  const cargarDatosRealesSupabase = useCallback(
    async (userId: string, email: string, meta: Record<string, unknown>) => {
      if (!supabase) return;
      setCargandoDatos(true);
      try {
        // 1. Perfil real
        const { data: perfil } = await supabase
          .from("perfiles")
          .select("*")
          .eq("id", userId)
          .maybeSingle();

        const codigoPas =
          perfil?.codigo_pasaporte || generarCodigoPasaporte(userId);
        if (perfil && !perfil.codigo_pasaporte) {
          await supabase
            .from("perfiles")
            .update({ codigo_pasaporte: codigoPas })
            .eq("id", userId);
        }

        const rolReal: RolUsuario =
          perfil?.rol === "propietario" || meta?.rol === "propietario"
            ? "propietario"
            : "inquilino";

        setUsuario({
          id: userId,
          nombre:
            perfil?.nombre_completo ||
            String(meta?.nombre_completo || email.split("@")[0]),
          email: perfil?.email || email,
          rol: rolReal,
          esDemo: false,
          esPro: Boolean(perfil?.es_pro),
          registradoDesde: perfil?.creado_en
            ? new Date(perfil.creado_en).toLocaleDateString("es-ES", {
                month: "short",
                year: "numeric",
              })
            : "Nov 2026",
          codigoPasaporte: codigoPas,
          presentacionInquilino: perfil?.presentacion_inquilino || "",
          solvenciaIntegrada:
            (perfil?.solvencia_integrada as ResultadoSolvenciaIntegrada) || null,
          notificacionesEmail:
            perfil?.notificaciones_email !== undefined
              ? Boolean(perfil.notificaciones_email)
              : true,
          stripeSubscriptionStatus: perfil?.stripe_subscription_status || null,
        });

        // 1b. Sincronizar recibo mensual del día 1 y avisos de vencimiento en backend
        try {
          const { data: sess } = await supabase.auth.getSession();
          const token = sess.session?.access_token;
          if (token) {
            await fetch("/api/rentas/sync", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
              },
            });
          }
        } catch {
          // Sincronización no bloqueante si el endpoint aún no responde
        }

        // 2. Contratos directos + multi-propietario + multi-inquilino (con fallback si aún no existen las tablas)
        const { data: contratosDirectos } = await supabase
          .from("contratos")
          .select("*, viviendas(*), incidencias(*), movimientos(*)")
          .or(`propietario_id.eq.${userId},inquilino_id.eq.${userId}`)
          .order("creado_en", { ascending: false });

        const contratosMap = new Map<string, Record<string, unknown>>();
        for (const c of contratosDirectos || []) {
          contratosMap.set(String(c.id), c as Record<string, unknown>);
        }

        // Fallback seguro para vivienda_propietarios
        try {
          const { data: vpRows } = await supabase
            .from("vivienda_propietarios")
            .select("vivienda_id")
            .eq("usuario_id", userId);
          const vivIds = (vpRows || [])
            .map((r: { vivienda_id?: string }) => r.vivienda_id)
            .filter(Boolean) as string[];
          if (vivIds.length > 0) {
            const { data: contratosComp } = await supabase
              .from("contratos")
              .select("*, viviendas(*), incidencias(*), movimientos(*)")
              .in("vivienda_id", vivIds);
            for (const c of contratosComp || []) {
              contratosMap.set(String(c.id), c as Record<string, unknown>);
            }
          }
        } catch {
          // Tabla opcional si migración aún no se aplicó
        }

        // Fallback seguro para contrato_inquilinos
        try {
          const { data: ciRows } = await supabase
            .from("contrato_inquilinos")
            .select("contrato_id")
            .eq("usuario_id", userId);
          const contIds = (ciRows || [])
            .map((r: { contrato_id?: string }) => r.contrato_id)
            .filter(Boolean) as string[];
          if (contIds.length > 0) {
            const { data: contratosInq } = await supabase
              .from("contratos")
              .select("*, viviendas(*), incidencias(*), movimientos(*)")
              .in("id", contIds);
            for (const c of contratosInq || []) {
              contratosMap.set(String(c.id), c as Record<string, unknown>);
            }
          }
        } catch {
          // Tabla opcional si migración aún no se aplicó
        }

        const contratos = Array.from(contratosMap.values());

        // 3. Notificaciones del usuario (fallback silencioso)
        try {
          const { data: notifs } = await supabase
            .from("notificaciones")
            .select("*")
            .eq("usuario_id", userId)
            .order("creado_en", { ascending: false })
            .limit(30);
          if (Array.isArray(notifs)) {
            setNotificaciones(
              notifs.map((n: Record<string, unknown>) => ({
                id: String(n.id),
                tipo:
                  (n.tipo as NotificacionApp["tipo"]) || "comunicacion",
                titulo: String(n.titulo || "Aviso"),
                mensaje: String(n.mensaje || ""),
                enlace: n.enlace ? String(n.enlace) : undefined,
                leida: Boolean(n.leida),
                creadoEn: n.creado_en
                  ? new Date(String(n.creado_en)).toLocaleDateString("es-ES", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })
                  : "Hoy",
              }))
            );
          }
        } catch {
          setNotificaciones([]);
        }

        if (contratos.length === 0) {
          setViviendas([]);
          setViviendaActivaId("");
          setComunicaciones([]);
          return;
        }

        // 4. Comunicaciones legales de los contratos (fallback silencioso)
        const contratoIds = contratos.map((c) => String(c.id));
        const comunicacionesPorContrato = new Map<string, ComunicacionLegal[]>();
        const todasComs: ComunicacionLegal[] = [];
        try {
          const { data: coms } = await supabase
            .from("comunicaciones")
            .select("*")
            .in("contrato_id", contratoIds)
            .order("creado_en", { ascending: false });
          for (const cm of coms || []) {
            const item: ComunicacionLegal = {
              id: String(cm.id),
              contratoId: String(cm.contrato_id),
              tipo:
                (cm.tipo as ComunicacionLegal["tipo"]) || "general",
              asunto: String(cm.titulo || cm.asunto || "Comunicación oficial"),
              cuerpo: String(cm.cuerpo || ""),
              pdfBase64: cm.pdf_base64_o_url
                ? String(cm.pdf_base64_o_url)
                : undefined,
              pdfNombre:
                cm.tipo === "fin_contrato"
                  ? "Fin_Contrato.pdf"
                  : cm.tipo === "actualizacion_renta"
                  ? "Actualizacion_Renta.pdf"
                  : undefined,
              enviadoEmail: Boolean(cm.enviado_por_email ?? cm.enviado_email),
              fecha: cm.creado_en
                ? new Date(String(cm.creado_en)).toLocaleDateString("es-ES", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })
                : "Hoy",
              leida: Boolean(cm.leido_en ?? cm.leida),
            };
            todasComs.push(item);
            const arr = comunicacionesPorContrato.get(item.contratoId) || [];
            arr.push(item);
            comunicacionesPorContrato.set(item.contratoId, arr);
          }
        } catch {
          // Tabla opcional
        }
        setComunicaciones(todasComs);

        const mapeadas: ViviendaContratoDemo[] = contratos.map((c) => {
          const v = (c.viviendas || {}) as Record<string, unknown>;
          const diaPago = Number(c.dia_pago_mes || 5);
          const rangoFin = c.rango_pago_fin ? Number(c.rango_pago_fin) : undefined;
          const etiquetaVencimiento = formatearDiaPago(diaPago, rangoFin);

          const movs: MovimientoDemo[] = (
            (c.movimientos as Record<string, unknown>[]) || []
          ).map((m) => ({
            id: String(m.id),
            tipo: (m.tipo as MovimientoDemo["tipo"]) || "renta",
            concepto: String(m.concepto || ""),
            periodoMes: String(m.periodo_mes || ""),
            importeEur: Number(m.importe_total_eur || 0),
            estado: (m.estado_pago as MovimientoDemo["estado"]) || "pendiente",
            fechaVencimiento: m.fecha_vencimiento
              ? String(m.fecha_vencimiento)
              : m.fecha_limite_pago
              ? String(m.fecha_limite_pago)
              : etiquetaVencimiento,
            fechaPago: m.fecha_pago ? String(m.fecha_pago) : undefined,
            mesReferencia: m.mes_referencia
              ? String(m.mes_referencia)
              : undefined,
            fechaLimitePago: m.fecha_limite_pago
              ? String(m.fecha_limite_pago)
              : undefined,
            avisoVencidoEnviadoEn: m.aviso_vencido_enviado_en
              ? String(m.aviso_vencido_enviado_en)
              : undefined,
            esHistoricoInicial: Boolean(m.es_historico_inicial),
          }));

          const incs: IncidenciaDemo[] = (
            (c.incidencias as Record<string, unknown>[]) || []
          ).map((i) => {
            const fechaReporteIso = i.creado_en
              ? String(i.creado_en)
              : undefined;
            const fechaTecnicoAsignadoIso = i.fecha_tecnico_asignado
              ? String(i.fecha_tecnico_asignado)
              : undefined;
            const noConformeFecha = i.no_conforme_inquilino_en
              ? new Date(String(i.no_conforme_inquilino_en)).toLocaleDateString(
                  "es-ES",
                  { day: "2-digit", month: "short", year: "numeric" }
                )
              : undefined;
            const estadoMapeado: IncidenciaDemo["estado"] =
              i.estado === "resuelta"
                ? "resuelta_conforme"
                : i.estado === "descuento_aplicado"
                ? "descuento_aplicado"
                : i.estado === "en_proceso"
                ? "aprobada_tecnico"
                : i.estado === "descartada"
                ? noConformeFecha
                  ? "denegada_no_conforme"
                  : "denegada"
                : "pendiente_aprobacion";

            const plazoReal = calcularPlazo15Dias({
              estado: estadoMapeado,
              fechaReporteIso,
              fechaTecnicoAsignadoIso,
              diasRestantesPlazo15: 15,
            });

            return {
              id: String(i.id),
              titulo: String(i.titulo || ""),
              descripcion: String(i.descripcion || ""),
              urgencia: (i.urgencia as IncidenciaDemo["urgencia"]) || "media",
              responsableIa:
                (i.dictamen_ia_responsable as IncidenciaDemo["responsableIa"]) ||
                "revisar",
              articuloLau: String(i.dictamen_ia_articulo || "Art. 21 LAU"),
              dictamenIa: String(i.dictamen_ia_explicacion || ""),
              guiaEmergencia: String(i.guia_emergencia || ""),
              busquedaBricolaje: i.busqueda_bricolaje
                ? String(i.busqueda_bricolaje)
                : undefined,
              fotos: Array.isArray(i.fotos) ? (i.fotos as string[]) : [],
              presupuestoInquilinoEur: i.presupuesto_inquilino_eur
                ? Number(i.presupuesto_inquilino_eur)
                : undefined,
              notaPresupuestoInquilino: i.nota_presupuesto_inquilino
                ? String(i.nota_presupuesto_inquilino)
                : undefined,
              diasRestantesPlazo15: plazoReal.diasRestantes,
              estado: estadoMapeado,
              respuestaPropietario: i.propuesta_propietario
                ? String(i.propuesta_propietario)
                : undefined,
              motivoDenegacion: i.motivo_denegacion
                ? String(i.motivo_denegacion)
                : undefined,
              facturaDescuentoEur: i.factura_descuento_eur
                ? Number(i.factura_descuento_eur)
                : undefined,
              fechaReporte: i.creado_en
                ? new Date(String(i.creado_en)).toLocaleDateString("es-ES", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })
                : "Hoy",
              fechaReporteIso,
              fechaTecnicoAsignadoIso,
              conformidadInquilinoFecha: i.conformidad_inquilino_en
                ? new Date(String(i.conformidad_inquilino_en)).toLocaleDateString(
                    "es-ES",
                    { day: "2-digit", month: "short", year: "numeric" }
                  )
                : undefined,
              noConformeInquilinoFecha: noConformeFecha,
            };
          });

          const rentasTot = movs.filter(
            (m) => m.tipo === "renta" && !m.esHistoricoInicial
          );
          const rentasPag = rentasTot.filter((m) => m.estado !== "pendiente");
          const pasaportePuntuales =
            c.pasaporte_pagos_puntuales !== null &&
            c.pasaporte_pagos_puntuales !== undefined
              ? Number(c.pasaporte_pagos_puntuales)
              : null;
          const pasaporteTotal =
            c.pasaporte_total_pagos !== null &&
            c.pasaporte_total_pagos !== undefined
              ? Number(c.pasaporte_total_pagos)
              : null;
          const totalParaCert =
            pasaportePuntuales !== null && pasaporteTotal !== null
              ? pasaporteTotal
              : rentasTot.length;
          const pagParaCert =
            pasaportePuntuales !== null && pasaporteTotal !== null
              ? pasaportePuntuales
              : rentasPag.length;
          const pct =
            totalParaCert > 0
              ? Math.round((pagParaCert / totalParaCert) * 100)
              : 100;

          const emailsArrayRaw = Array.isArray(c.emails_inquilinos)
            ? (c.emails_inquilinos as unknown[])
                .map((e) => String(e || "").trim().toLowerCase())
                .filter((e) => e.includes("@"))
            : [];
          const emailInvitado = String(c.email_inquilino_invitado || "")
            .trim()
            .toLowerCase();
          const emailsInquilinos = Array.from(
            new Set([
              ...emailsArrayRaw,
              ...(emailInvitado && emailInvitado.includes("@")
                ? [emailInvitado]
                : []),
            ])
          );
          const inquilinoEmail = emailsInquilinos[0] || "";
          const inquilinoNombre =
            rolReal === "inquilino"
              ? perfil?.nombre_completo || "Inquilino"
              : inquilinoEmail || "Pendiente de vincular";

          return {
            id: String(c.id),
            viviendaId: String(c.vivienda_id || v.id || c.id),
            codigoVinculacion: String(c.codigo_vinculacion),
            codigoCopropietario: v.codigo_copropietario
              ? String(v.codigo_copropietario)
              : `CO-${String(c.codigo_vinculacion)}`,
            alias: String(v.alias || v.direccion || "Mi vivienda"),
            direccion: String(v.direccion || ""),
            municipio: String(v.municipio || "España"),
            codigoPostal: String(v.codigo_postal || ""),
            superficieM2: Number(v.superficie_m2 || 80),
            exterior: true,
            imagenUrl: String(
              v.imagen_url || "/images/apartamento-editorial.jpg"
            ),
            esZonaTensionada: Boolean(v.es_zona_tensionada),
            tipoContrato: (c.tipo_contrato || "habitual") as "habitual",
            fechaInicio: String(c.fecha_inicio),
            fechaFin: String(c.fecha_fin || ""),
            mesActualContrato: 1,
            mesesTotalesContrato: 60,
            rentaBaseEur: Number(c.renta_mensual_eur || 0),
            diaPagoMes: diaPago,
            rangoPagoFin: rangoFin,
            averiasHabilitadas: v.averias_habilitadas !== false,
            emailsImpagoIaActivos: c.emails_impago_ia_activos !== false,
            plantillaAvisoImpago: c.plantilla_aviso_impago
              ? String(c.plantilla_aviso_impago)
              : undefined,
            fianzaEur: Number(c.fianza_eur || 0),
            organismoFianza: String(
              c.organismo_fianza || "Organismo Autonómico de Fianzas"
            ),
            numeroDepositoFianza: "Pendiente de adjuntar",
            resguardoFianzaVerificado: Boolean(c.resguardo_fianza_verificado),
            propietarioId: c.propietario_id ? String(c.propietario_id) : undefined,
            propietarioNombre:
              rolReal === "propietario"
                ? perfil?.nombre_completo || "Propietario"
                : "Propietario",
            propietarioEmail: rolReal === "propietario" ? email : "",
            autorizaCompartirTelefono: Boolean(c.autoriza_compartir_telefono),
            estadoContrato: c.estado === "finalizado" ? "finalizado" : "activo",
            fechaFinalizacion: c.fecha_finalizacion
              ? String(c.fecha_finalizacion)
              : undefined,
            fianzaDevueltaCompleta:
              c.fianza_devuelta_completa !== null &&
              c.fianza_devuelta_completa !== undefined
                ? Boolean(c.fianza_devuelta_completa)
                : undefined,
            notaCierreFianza: c.nota_cierre_fianza
              ? String(c.nota_cierre_fianza)
              : undefined,
            ultimaActualizacionRenta: c.ultima_actualizacion_renta
              ? String(c.ultima_actualizacion_renta)
              : undefined,
            rentaProgramadaEur: c.renta_programada_eur
              ? Number(c.renta_programada_eur)
              : undefined,
            mesEfectoRenta: c.mes_efecto_renta
              ? String(c.mes_efecto_renta)
              : undefined,
            pasaportePagosPuntuales: pasaportePuntuales,
            pasaporteTotalPagos: pasaporteTotal,
            estadoInicialValidadoInquilino: Boolean(
              c.estado_inicial_validado_inquilino
            ),
            estadoInicialValidadoFecha: c.estado_inicial_validado_en
              ? new Date(
                  String(c.estado_inicial_validado_en)
                ).toLocaleDateString("es-ES")
              : undefined,
            urlContratoPdf: c.url_contrato_pdf
              ? String(c.url_contrato_pdf)
              : undefined,
            urlResguardoFianza: c.url_resguardo_fianza
              ? String(c.url_resguardo_fianza)
              : undefined,
            urlCertificadoEnergetico: c.url_certificado_energetico
              ? String(c.url_certificado_energetico)
              : undefined,
            inquilinoNombre,
            inquilinoEmail,
            emailsInquilinos,
            inquilinos: emailsInquilinos.map((em, idx) => ({
              nombre:
                idx === 0 && rolReal === "inquilino"
                  ? perfil?.nombre_completo || em.split("@")[0]
                  : em.split("@")[0],
              email: em,
              rol: idx === 0 ? "titular" : "cotitular",
            })),
            propietarios: [
              {
                nombre:
                  rolReal === "propietario"
                    ? perfil?.nombre_completo || "Propietario titular"
                    : "Propietario titular",
                email: rolReal === "propietario" ? email : "",
                rol: "titular",
              },
            ],
            idPasaporteInquicheck: codigoPas,
            solvenciaInquicheckAdjunta: Boolean(perfil?.solvencia_integrada),
            fotosEstadoInicial: Array.isArray(c.fotos_estado_inicial)
              ? (c.fotos_estado_inicial as FotoEstadoInicial[])
              : [],
            movimientos: movs,
            incidencias: incs,
            comunicaciones: comunicacionesPorContrato.get(String(c.id)) || [],
            certificadoInquilino: {
              codigo: codigoPas,
              titular: perfil?.nombre_completo || email.split("@")[0],
              rol: "Buen Inquilino",
              puntuacion: perfil?.indice_confianza || 100,
              pagosPuntualesPct: pct,
              horasRespuestaMedia: 12,
              mesesVerificados: pagParaCert,
              enlaceInquicheck: "",
              selloVerificacion:
                pagParaCert > 0 || totalParaCert > 0
                  ? `${pagParaCert} de ${totalParaCert} mensualidades verificadas`
                  : "Cuenta nueva verificada · Historial en construcción",
            },
            certificadoCasero: {
              codigo: `TYH-PRO-${String(c.codigo_vinculacion).slice(0, 6)}`,
              titular: "Propietario",
              rol: "Buen Casero",
              puntuacion: 100,
              pagosPuntualesPct: 100,
              horasRespuestaMedia: 24,
              mesesVerificados: rentasPag.length,
              enlaceInquicheck: "",
              selloVerificacion: "Contrato gestionado en Techo y Hecho",
            },
          };
        });

        setViviendas(mapeadas);
        setViviendaActivaId(mapeadas[0]?.id || "");
      } finally {
        setCargandoDatos(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) {
        cargarDatosRealesSupabase(
          data.session.user.id,
          data.session.user.email || "",
          data.session.user.user_metadata || {}
        );
      }
    });
  }, [cargarDatosRealesSupabase]);

  const viviendaActiva =
    viviendas.find((v) => v.id === viviendaActivaId) ?? viviendas[0] ?? null;

  const seleccionarVivienda = (id: string) => setViviendaActivaId(id);

  const entrarDemo = (rol: RolUsuario) => {
    setUsuario({
      nombre: rol === "propietario" ? "Javier Mendoza" : "Elena Soler",
      email:
        rol === "propietario"
          ? "javier.mendoza@ejemplo.es"
          : "elena.soler@ejemplo.es",
      rol,
      esDemo: true,
      esPro: false,
      registradoDesde: "Ene 2024",
      codigoPasaporte: "TYH-REP-INQ-942B",
      presentacionInquilino:
        "Arquitecta con contrato indefinido, no fumadora y sin mascotas. Busco vivienda tranquila de larga estancia.",
      notificacionesEmail: true,
      solvenciaIntegrada: {
        alias_display: "Elena S.",
        verification_passed: true,
        document_discrepancy_detected: false,
        fraud_risk_level: "LOW",
        csv_detected: true,
        employment_category: "Contrato Indefinido",
        members_breakdown: [
          "Titular 1 (Elena S.): Contrato Indefinido - Arquitecta (4 años antigüedad)",
        ],
        contract_code_tgss: "100",
        seniority_years: 4,
        verified_net_income: 3400,
        net_income_bracket_display: "3.300 € - 3.500 €/mes",
        has_wage_garnishment: false,
        max_safe_rent_35pct: 1190,
        solvency_score: 94,
        auditor_notes:
          "Perfil financiero sólido con contrato indefinido y coherencia total entre Vida Laboral TGSS y nómina.",
        fecha_auditoria: "15 Nov 2026",
        num_titulares: 1,
        vinculo: "Individual",
        zona_busqueda: "Madrid Centro",
      },
    });
    const demoEnriquecidas: ViviendaContratoDemo[] = VIVIENDAS_DEMO.map((v) => ({
      ...v,
      viviendaId: v.id,
      diaPagoMes: v.diaPagoMes ?? 1,
      rangoPagoFin: v.rangoPagoFin ?? 5,
      codigoCopropietario: `CO-${v.codigoVinculacion}`,
      inquilinos: [
        {
          nombre: v.inquilinoNombre,
          email: v.inquilinoEmail,
          rol: "titular",
        },
      ],
      propietarios: [
        {
          nombre: v.propietarioNombre,
          email: v.propietarioEmail,
          rol: "titular",
        },
      ],
      comunicaciones: v.comunicaciones || [],
    }));
    setViviendas(demoEnriquecidas);
    setViviendaActivaId(demoEnriquecidas[0].id);
    setComunicaciones([
      {
        id: "com-demo-1",
        contratoId: demoEnriquecidas[0].id,
        tipo: "aviso_legal",
        asunto: "Bienvenida al cuaderno digital del alquiler",
        cuerpo:
          "Aquí recibirás todos los comunicados formales de tu propietario (actualizaciones anuales de renta conforme a la LAU o documentos de fin de contrato en PDF).",
        enviadoEmail: true,
        fecha: "15 Ene 2024",
        leida: false,
      },
    ]);
    setNotificaciones([
      {
        id: "notif-demo-1",
        tipo: "aviso_legal",
        titulo: "Recordatorio de revisión anual",
        mensaje:
          "Se acerca el aniversario de tu contrato. Revisa las fechas legales en el panel.",
        enlace: rol === "propietario" ? "/propietario" : "/portal",
        leida: false,
        creadoEn: "Hoy",
      },
    ]);
  };

  const iniciarSesionSupabase = async (
    email: string,
    password: string,
    rol: RolUsuario
  ) => {
    if (!supabase) {
      return { ok: false, error: "Supabase no está configurado." };
    }
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) return { ok: false, error: error.message };
    if (data.user) {
      await cargarDatosRealesSupabase(data.user.id, email, {
        ...data.user.user_metadata,
        rol: data.user.user_metadata?.rol || rol,
      });
    }
    return { ok: true };
  };

  const registrarSupabase = async ({
    nombre,
    email,
    password,
    rol,
    codigoVinculacion,
  }: {
    nombre: string;
    email: string;
    password: string;
    rol: RolUsuario;
    codigoVinculacion?: string;
  }) => {
    if (!supabase) {
      return { ok: false, error: "Supabase no está configurado." };
    }
    const redirectUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}/auth/callback`
        : "https://techo-y-hecho.vercel.app/auth/callback";

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: redirectUrl,
        data: { nombre_completo: nombre, rol },
      },
    });
    if (error) return { ok: false, error: error.message };

    if (data.session && data.user) {
      if (codigoVinculacion?.trim()) {
        const codLimpio = codigoVinculacion.trim().toUpperCase();
        if (codLimpio.startsWith("CO-") && rol === "propietario") {
          await supabase.rpc("vincular_copropietario_por_codigo", {
            p_codigo: codLimpio,
          });
        } else {
          await supabase.rpc("vincular_contrato_por_codigo", {
            p_codigo: codLimpio,
          });
        }
      }
      await cargarDatosRealesSupabase(data.user.id, email, {
        nombre_completo: nombre,
        rol,
      });
      return { ok: true, mensaje: "Cuenta creada y lista para usar." };
    }

    return {
      ok: true,
      mensaje:
        "Cuenta creada en Supabase. Revisa tu correo y pulsa el enlace de confirmación para entrar (tu cuenta empezará totalmente limpia).",
    };
  };

  const cerrarSesion = useCallback(async () => {
    try {
      if (supabase) {
        await Promise.race([
          supabase.auth.signOut({ scope: "local" }),
          new Promise((resolve) => setTimeout(resolve, 2500)),
        ]);
      }
    } catch {
      // No bloquear nunca el cierre de sesión local
    }
    try {
      if (typeof window !== "undefined") {
        // Limpiar claves de sesión propias manteniendo tyh_twa si está en Android TWA
        const esTwa = window.sessionStorage.getItem("tyh_twa");
        window.sessionStorage.clear();
        if (esTwa === "1") {
          window.sessionStorage.setItem("tyh_twa", "1");
        }
        Object.keys(window.localStorage).forEach((k) => {
          if (k.startsWith("sb-") || k.startsWith("tyh_")) {
            window.localStorage.removeItem(k);
          }
        });
      }
    } catch {
      // Ignorar errores de almacenamiento privado
    }
    setUsuario(null);
    setViviendas([]);
    setViviendaActivaId("");
    setNotificaciones([]);
    setComunicaciones([]);
  }, []);

  const recargarPerfil = useCallback(async () => {
    if (!supabase) return;
    try {
      const { data } = await supabase.auth.getSession();
      if (data.session?.user) {
        await cargarDatosRealesSupabase(
          data.session.user.id,
          data.session.user.email || "",
          data.session.user.user_metadata || {}
        );
      }
    } catch {
      // Silencioso
    }
  }, [cargarDatosRealesSupabase]);

  const eliminarCuenta = async (): Promise<{ ok: boolean; error?: string }> => {
    if (!usuario) return { ok: false, error: "No hay sesión activa." };
    if (usuario.esDemo) {
      await cerrarSesion();
      return { ok: true };
    }
    if (!supabase) {
      return { ok: false, error: "Supabase no está configurado." };
    }
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      if (!accessToken) {
        return { ok: false, error: "Tu sesión ha caducado. Vuelve a iniciar sesión." };
      }
      const res = await fetch("/api/account/delete", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          ok: false,
          error:
            json.error ||
            "No se pudo completar la baja automática. Escribe a josejavier.fernandezroman@gmail.com.",
        };
      }
      await cerrarSesion();
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: "Error de conexión al tramitar la baja de la cuenta.",
      };
    }
  };

  // Cierre automático de sesión tras 10 minutos de inactividad (seguridad RGPD)
  useEffect(() => {
    if (!usuario) return;
    const INACTIVIDAD_MS = 10 * 60 * 1000;
    let timerId: ReturnType<typeof setTimeout>;

    const reiniciarTemporizador = () => {
      clearTimeout(timerId);
      timerId = setTimeout(async () => {
        await cerrarSesion();
        if (typeof window !== "undefined") {
          window.location.href = "/acceso?inactividad=1";
        }
      }, INACTIVIDAD_MS);
    };

    const eventos = ["mousemove", "keydown", "click", "scroll", "touchstart"];
    eventos.forEach((ev) =>
      window.addEventListener(ev, reiniciarTemporizador, { passive: true })
    );
    reiniciarTemporizador();

    return () => {
      clearTimeout(timerId);
      eventos.forEach((ev) =>
        window.removeEventListener(ev, reiniciarTemporizador)
      );
    };
  }, [usuario, cerrarSesion]);

  const actualizarVivienda = (
    updater: (v: ViviendaContratoDemo) => ViviendaContratoDemo
  ) => {
    if (!viviendaActiva) return;
    setViviendas((prev) =>
      prev.map((v) => (v.id === viviendaActiva.id ? updater(v) : v))
    );
  };

  const marcarNotificacionLeida = async (id: string) => {
    if (usuario && !usuario.esDemo && supabase) {
      try {
        await supabase
          .from("notificaciones")
          .update({ leida: true })
          .eq("id", id);
      } catch {
        // Ignorar si no existe
      }
    }
    setNotificaciones((prev) =>
      prev.map((n) => (n.id === id ? { ...n, leida: true } : n))
    );
  };

  const actualizarPreferenciaEmail = async (activo: boolean) => {
    if (usuario && !usuario.esDemo && supabase && usuario.id) {
      try {
        await supabase
          .from("perfiles")
          .update({ notificaciones_email: activo })
          .eq("id", usuario.id);
      } catch {
        // Columna opcional
      }
    }
    setUsuario((prev) =>
      prev ? { ...prev, notificacionesEmail: activo } : prev
    );
    mostrarToast(
      activo
        ? "Copias por correo electrónico activadas."
        : "Has desactivado las copias por correo electrónico."
    );
  };

  const marcarMovimientoPagado = async (movId: string) => {
    const fechaIso = new Date().toISOString().slice(0, 10);
    if (usuario && !usuario.esDemo && supabase) {
      await supabase
        .from("movimientos")
        .update({ estado_pago: "pagado_inquilino", fecha_pago: fechaIso })
        .eq("id", movId);
    }
    actualizarVivienda((v) => ({
      ...v,
      movimientos: v.movimientos.map((m) =>
        m.id === movId
          ? { ...m, estado: "pagado_inquilino", fechaPago: fechaIso }
          : m
      ),
    }));
  };

  const verificarMovimientoPropietario = async (movId: string) => {
    const fechaIso = new Date().toISOString().slice(0, 10);
    const actual = viviendaActiva?.movimientos.find((m) => m.id === movId);
    const fechaFinal = actual?.fechaPago || fechaIso;
    if (usuario && !usuario.esDemo && supabase) {
      await supabase
        .from("movimientos")
        .update({
          estado_pago: "verificado_propietario",
          fecha_pago: fechaFinal,
        })
        .eq("id", movId);
    }
    actualizarVivienda((v) => ({
      ...v,
      movimientos: v.movimientos.map((m) =>
        m.id === movId
          ? {
              ...m,
              estado: "verificado_propietario",
              fechaPago: m.fechaPago || fechaIso,
            }
          : m
      ),
    }));
    mostrarToast("Pago confirmado y marcado como pagado.");
  };

  const crearMovimiento = async (mov: Omit<MovimientoDemo, "id" | "estado">) => {
    if (!viviendaActiva) return;
    let id = `mov-${Date.now()}`;
    if (usuario && !usuario.esDemo && supabase) {
      const { data } = await supabase
        .from("movimientos")
        .insert({
          contrato_id: viviendaActiva.id,
          tipo: mov.tipo,
          concepto: mov.concepto,
          periodo_mes: mov.periodoMes,
          importe_total_eur: mov.importeEur,
          estado_pago: "pendiente",
        })
        .select("id")
        .single();
      if (data?.id) id = data.id;
    }
    actualizarVivienda((v) => ({
      ...v,
      movimientos: [{ ...mov, id, estado: "pendiente" }, ...v.movimientos],
    }));
  };

  const crearIncidencia = async (
    inc: Omit<
      IncidenciaDemo,
      "id" | "fechaReporte" | "diasRestantesPlazo15" | "estado"
    >
  ) => {
    if (!viviendaActiva) return;
    let id = `inc-${Date.now()}`;
    const ahoraIso = new Date().toISOString();

    if (usuario && !usuario.esDemo && supabase && usuario.id) {
      const { data } = await supabase
        .from("incidencias")
        .insert({
          contrato_id: viviendaActiva.id,
          reportado_por: usuario.id,
          titulo: inc.titulo,
          descripcion: inc.descripcion,
          urgencia: inc.urgencia,
          dictamen_ia_responsable: inc.responsableIa,
          dictamen_ia_articulo: inc.articuloLau,
          dictamen_ia_explicacion: inc.dictamenIa,
          guia_emergencia: inc.guiaEmergencia,
          busqueda_bricolaje: inc.busquedaBricolaje || null,
          fotos: inc.fotos,
          presupuesto_inquilino_eur: inc.presupuestoInquilinoEur ?? null,
          nota_presupuesto_inquilino: inc.notaPresupuestoInquilino ?? null,
          estado: "abierta",
        })
        .select("id")
        .single();
      if (data?.id) id = data.id;

      // Notificación in-app + email formal a los propietarios de la vivienda
      try {
        const propietarioIds = new Set<string>();
        if (viviendaActiva.propietarioId) {
          propietarioIds.add(viviendaActiva.propietarioId);
        }
        if (viviendaActiva.viviendaId) {
          const { data: coprops } = await supabase
            .from("vivienda_propietarios")
            .select("usuario_id")
            .eq("vivienda_id", viviendaActiva.viviendaId);
          for (const cp of coprops || []) {
            if (cp.usuario_id) propietarioIds.add(String(cp.usuario_id));
          }
        }
        const idsArray = Array.from(propietarioIds).filter(
          (pid) => pid !== usuario.id
        );
        if (idsArray.length > 0) {
          await supabase.from("notificaciones").insert(
            idsArray.map((pid) => ({
              usuario_id: pid,
              vivienda_id: viviendaActiva.viviendaId || null,
              tipo: "incidencia",
              titulo: `Nueva avería en ${viviendaActiva.alias}: ${inc.titulo}`,
              mensaje: `Dictamen IA (${inc.articuloLau}, responsable: ${inc.responsableIa}): ${inc.dictamenIa}`,
              enlace: "/propietario",
            }))
          );

          // Buscar emails de propietarios para avisar por correo
          const { data: perfProps } = await supabase
            .from("perfiles")
            .select("email")
            .in("id", idsArray);
          const emailsProp = (perfProps || [])
            .map((p: { email?: string | null }) => String(p.email || "").trim())
            .filter((em: string) => em.includes("@"));
          if (
            emailsProp.length === 0 &&
            viviendaActiva.propietarioEmail &&
            viviendaActiva.propietarioEmail.includes("@")
          ) {
            emailsProp.push(viviendaActiva.propietarioEmail);
          }

          if (emailsProp.length > 0) {
            await fetch("/api/email/send", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                to: emailsProp,
                subject: `Nueva avería reportada en ${viviendaActiva.alias}: ${inc.titulo}`,
                text: `Hola,\n\nTu inquilino (${usuario.nombre}) ha reportado una nueva avería en ${viviendaActiva.direccion}.\n\n- Incidencia: ${inc.titulo}\n- Descripción: ${inc.descripcion}\n- Urgencia: ${inc.urgencia}\n- Análisis IA (${inc.articuloLau}): Responsable estimado: ${inc.responsableIa}\n- Dictamen IA: ${inc.dictamenIa}\n- Guía de emergencia: ${inc.guiaEmergencia}\n\nAccede a tu Panel de Propietario en Techo y Hecho para aprobar presupuesto, enviar técnico o responder dentro del plazo de 15 días.`,
              }),
            });
          }
        }
      } catch {
        // Notificación/email no bloqueantes
      }
    }

    const nueva: IncidenciaDemo = {
      ...inc,
      id,
      fechaReporte: new Date().toLocaleDateString("es-ES", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
      fechaReporteIso: ahoraIso,
      diasRestantesPlazo15: 15,
      estado: "pendiente_aprobacion",
    };
    actualizarVivienda((v) => ({
      ...v,
      incidencias: [nueva, ...v.incidencias],
    }));
    mostrarToast("Avería registrada y notificada al propietario.");
  };

  const aprobarPresupuestoInquilino = async (incId: string, nota?: string) => {
    const inc = viviendaActiva?.incidencias.find((i) => i.id === incId);
    const msg =
      nota ||
      `Presupuesto de ${inc?.presupuestoInquilinoEur ?? "—"} € aprobado por el propietario.`;
    if (usuario && !usuario.esDemo && supabase) {
      await supabase
        .from("incidencias")
        .update({ estado: "en_proceso", propuesta_propietario: msg })
        .eq("id", incId);
    }
    actualizarVivienda((v) => ({
      ...v,
      incidencias: v.incidencias.map((i) =>
        i.id === incId
          ? { ...i, estado: "aprobada_presupuesto", respuestaPropietario: msg }
          : i
      ),
    }));
  };

  const aprobarEnviarTecnico = async (incId: string, propuesta: string) => {
    const ahoraIso = new Date().toISOString();
    if (usuario && !usuario.esDemo && supabase) {
      const { error } = await supabase
        .from("incidencias")
        .update({
          estado: "en_proceso",
          propuesta_propietario: propuesta,
          fecha_tecnico_asignado: ahoraIso,
        })
        .eq("id", incId);
      if (error) {
        await supabase
          .from("incidencias")
          .update({ estado: "en_proceso", propuesta_propietario: propuesta })
          .eq("id", incId);
      }
    }
    actualizarVivienda((v) => ({
      ...v,
      incidencias: v.incidencias.map((i) =>
        i.id === incId
          ? {
              ...i,
              estado: "aprobada_tecnico",
              respuestaPropietario: propuesta,
              fechaTecnicoAsignadoIso: ahoraIso,
            }
          : i
      ),
    }));
  };

  const eliminarFotoIncidencia = async (incId: string, fotoUrl: string) => {
    const actual = viviendaActiva?.incidencias.find((i) => i.id === incId);
    if (!actual) return;
    const nuevasFotos = actual.fotos.filter((u) => u !== fotoUrl);
    if (usuario && !usuario.esDemo && supabase) {
      await supabase
        .from("incidencias")
        .update({ fotos: nuevasFotos })
        .eq("id", incId);
    }
    actualizarVivienda((v) => ({
      ...v,
      incidencias: v.incidencias.map((i) =>
        i.id === incId ? { ...i, fotos: nuevasFotos } : i
      ),
    }));
    mostrarToast("Foto eliminada de la avería.");
  };

  const marcarNoConformeInquilino = async (incId: string) => {
    const ahoraIso = new Date().toISOString();
    const hoy = new Date().toLocaleDateString("es-ES", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
    if (usuario && !usuario.esDemo && supabase) {
      await supabase
        .from("incidencias")
        .update({
          estado: "descartada",
          no_conforme_inquilino_en: ahoraIso,
        })
        .eq("id", incId);
    }
    actualizarVivienda((v) => ({
      ...v,
      incidencias: v.incidencias.map((i) =>
        i.id === incId
          ? {
              ...i,
              estado: "denegada_no_conforme",
              noConformeInquilinoFecha: hoy,
            }
          : i
      ),
    }));
    mostrarToast("Archivada en histórico como «Denegada Casero · No conforme inquilino».");
  };

  const denegarIncidenciaPropietario = async (incId: string, motivo: string) => {
    if (usuario && !usuario.esDemo && supabase) {
      await supabase
        .from("incidencias")
        .update({ estado: "descartada", motivo_denegacion: motivo })
        .eq("id", incId);
    }
    actualizarVivienda((v) => ({
      ...v,
      incidencias: v.incidencias.map((i) =>
        i.id === incId
          ? { ...i, estado: "denegada", motivoDenegacion: motivo }
          : i
      ),
    }));
  };

  const darConformidadInquilino = async (incId: string) => {
    const hoy = new Date().toLocaleDateString("es-ES", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
    if (usuario && !usuario.esDemo && supabase) {
      await supabase
        .from("incidencias")
        .update({
          estado: "resuelta",
          conformidad_inquilino_en: new Date().toISOString(),
        })
        .eq("id", incId);
    }
    actualizarVivienda((v) => ({
      ...v,
      incidencias: v.incidencias.map((i) =>
        i.id === incId
          ? {
              ...i,
              estado: "resuelta_conforme",
              conformidadInquilinoFecha: hoy,
            }
          : i
      ),
    }));
  };

  const simularVencimiento15Dias = (incId: string) => {
    actualizarVivienda((v) => ({
      ...v,
      incidencias: v.incidencias.map((i) =>
        i.id === incId ? { ...i, diasRestantesPlazo15: 0 } : i
      ),
    }));
  };

  const aplicarDescuentoIncidencia = async (
    incId: string,
    importeFactura: number
  ) => {
    if (usuario && !usuario.esDemo && supabase) {
      await supabase
        .from("incidencias")
        .update({
          estado: "descuento_aplicado",
          factura_descuento_eur: importeFactura,
        })
        .eq("id", incId);
    }
    actualizarVivienda((v) => ({
      ...v,
      incidencias: v.incidencias.map((i) =>
        i.id === incId
          ? {
              ...i,
              facturaDescuentoEur: importeFactura,
              estado: "descuento_aplicado",
            }
          : i
      ),
      movimientos: [
        {
          id: `comp-${Date.now()}`,
          tipo: "compensacion",
          concepto: "Compensación Art. 21.1 LAU (reparación urgente)",
          periodoMes: "Mes actual",
          importeEur: -Math.abs(importeFactura),
          estado: "verificado_propietario",
          fechaVencimiento: "Descontado en próxima renta",
        },
        ...v.movimientos,
      ],
    }));
  };

  const agregarFotoEstadoInicial = async (
    foto: Omit<FotoEstadoInicial, "id" | "fecha">
  ) => {
    if (!viviendaActiva) return;
    const nueva: FotoEstadoInicial = {
      ...foto,
      id: `foto-${Date.now()}`,
      fecha: new Date().toLocaleDateString("es-ES", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
    };
    const lista = [nueva, ...viviendaActiva.fotosEstadoInicial];
    if (usuario && !usuario.esDemo && supabase) {
      await supabase
        .from("contratos")
        .update({ fotos_estado_inicial: lista })
        .eq("id", viviendaActiva.id);
    }
    actualizarVivienda((v) => ({ ...v, fotosEstadoInicial: lista }));
  };

  const guardarPresentacionInquilino = async (texto: string) => {
    if (usuario && !usuario.esDemo && supabase && usuario.id) {
      await supabase
        .from("perfiles")
        .update({ presentacion_inquilino: texto })
        .eq("id", usuario.id);
    }
    setUsuario((prev) =>
      prev ? { ...prev, presentacionInquilino: texto } : prev
    );
  };

  const guardarSolvenciaIntegrada = async (
    solvencia: ResultadoSolvenciaIntegrada
  ) => {
    if (usuario && !usuario.esDemo && supabase && usuario.id) {
      await supabase
        .from("perfiles")
        .update({ solvencia_integrada: solvencia })
        .eq("id", usuario.id);
    }
    setUsuario((prev) =>
      prev ? { ...prev, solvenciaIntegrada: solvencia } : prev
    );
  };

  const actualizarRentaAnual = async ({
    nuevaRentaEur,
    porcentajeSubida,
    normaAplicada,
    mesEfecto,
  }: {
    nuevaRentaEur: number;
    porcentajeSubida: number;
    normaAplicada: string;
    mesEfecto?: string;
  }) => {
    if (!viviendaActiva) return;
    const ahora = new Date();
    const hoyIso = ahora.toISOString().slice(0, 10);
    const mesActual = `${ahora.getUTCFullYear()}-${String(
      ahora.getUTCMonth() + 1
    ).padStart(2, "0")}`;
    const mesSigDate = new Date(
      Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth() + 1, 1)
    );
    const mesSiguienteStr = `${mesSigDate.getUTCFullYear()}-${String(
      mesSigDate.getUTCMonth() + 1
    ).padStart(2, "0")}`;

    const mesAplicacion = mesEfecto || mesSiguienteStr;
    const aplicarInmediato = mesAplicacion <= mesActual;

    if (usuario && !usuario.esDemo && supabase) {
      await supabase.from("actualizaciones_renta").insert({
        contrato_id: viviendaActiva.id,
        fecha_aplicacion: `${mesAplicacion}-01`,
        renta_anterior_eur: viviendaActiva.rentaBaseEur,
        indice_aplicado: normaAplicada,
        porcentaje_subida: porcentajeSubida,
        renta_nueva_eur: nuevaRentaEur,
      });

      if (aplicarInmediato) {
        await supabase
          .from("contratos")
          .update({
            renta_mensual_eur: nuevaRentaEur,
            renta_programada_eur: null,
            mes_efecto_renta: null,
            ultima_actualizacion_renta: hoyIso,
          })
          .eq("id", viviendaActiva.id);

        // Si el recibo del mes actual está pendiente y no es primer mes prorrateado, actualizar su importe
        const movPendienteMes = viviendaActiva.movimientos.find(
          (m) =>
            m.tipo === "renta" &&
            m.mesReferencia === mesActual &&
            m.estado === "pendiente" &&
            !m.concepto.toLowerCase().includes("prorrateo")
        );
        if (movPendienteMes) {
          await supabase
            .from("movimientos")
            .update({ importe_total_eur: nuevaRentaEur })
            .eq("id", movPendienteMes.id);
        }
      } else {
        await supabase
          .from("contratos")
          .update({
            renta_programada_eur: nuevaRentaEur,
            mes_efecto_renta: mesAplicacion,
            ultima_actualizacion_renta: hoyIso,
          })
          .eq("id", viviendaActiva.id);
      }
    }

    actualizarVivienda((v) => ({
      ...v,
      ...(aplicarInmediato
        ? {
            rentaBaseEur: nuevaRentaEur,
            rentaProgramadaEur: undefined,
            mesEfectoRenta: undefined,
            movimientos: v.movimientos.map((m) =>
              m.tipo === "renta" &&
              m.mesReferencia === mesActual &&
              m.estado === "pendiente" &&
              !m.concepto.toLowerCase().includes("prorrateo")
                ? { ...m, importeEur: nuevaRentaEur }
                : m
            ),
          }
        : {
            rentaProgramadaEur: nuevaRentaEur,
            mesEfectoRenta: mesAplicacion,
          }),
      ultimaActualizacionRenta: hoyIso,
    }));
  };

  const editarRentaYDiaPago = async (
    contratoId: string,
    nuevaRenta: number,
    diaPagoMes: number,
    rangoPagoFin?: number,
    fechaInicio?: string
  ): Promise<{ ok: boolean; mensaje: string }> => {
    const rentaValida = Number(nuevaRenta);
    const diaValido = Math.min(28, Math.max(1, Math.round(Number(diaPagoMes) || 5)));
    const finValido =
      rangoPagoFin && rangoPagoFin > diaValido
        ? Math.min(28, Math.round(Number(rangoPagoFin)))
        : undefined;
    const fechaInicioValida =
      fechaInicio && /^\d{4}-\d{2}-\d{2}$/.test(fechaInicio.slice(0, 10))
        ? fechaInicio.slice(0, 10)
        : undefined;

    if (!Number.isFinite(rentaValida) || rentaValida <= 0) {
      return { ok: false, mensaje: "Introduce una renta mensual válida mayor que 0 €." };
    }

    if (usuario && !usuario.esDemo && supabase) {
      const payloadUpdate: Record<string, unknown> = {
        renta_mensual_eur: rentaValida,
        dia_pago_mes: diaValido,
        rango_pago_fin: finValido ?? null,
      };
      if (fechaInicioValida) {
        payloadUpdate.fecha_inicio = fechaInicioValida;
      }

      const { error } = await supabase
        .from("contratos")
        .update(payloadUpdate)
        .eq("id", contratoId);

      if (error) {
        const { error: errFallback } = await supabase
          .from("contratos")
          .update({
            renta_mensual_eur: rentaValida,
            ...(fechaInicioValida ? { fecha_inicio: fechaInicioValida } : {}),
          })
          .eq("id", contratoId);
        if (errFallback) {
          return { ok: false, mensaje: "No se pudo guardar el cambio en la base de datos." };
        }
      }

      // Si cambió la fecha de inicio, sincronizar recibos históricos pendientes en servidor y recargar
      if (fechaInicioValida) {
        try {
          const { data: sess } = await supabase.auth.getSession();
          const token = sess.session?.access_token;
          if (token) {
            await fetch("/api/rentas/sync", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
              },
            });
            await cargarDatosRealesSupabase(
              usuario.id || "",
              usuario.email,
              { nombre_completo: usuario.nombre, rol: usuario.rol }
            );
          }
        } catch {
          // No bloqueante
        }
      }
    }

    setViviendas((prev) =>
      prev.map((v) =>
        v.id === contratoId
          ? {
              ...v,
              rentaBaseEur: rentaValida,
              diaPagoMes: diaValido,
              rangoPagoFin: finValido,
              ...(fechaInicioValida ? { fechaInicio: fechaInicioValida } : {}),
            }
          : v
      )
    );
    mostrarToast(
      `Contrato actualizado: ${rentaValida.toFixed(2)} €/mes (${formatearDiaPago(
        diaValido,
        finValido
      )}).`
    );
    return {
      ok: true,
      mensaje: `Guardado: ${rentaValida.toFixed(2)} €/mes · Pago ${formatearDiaPago(
        diaValido,
        finValido
      )}${fechaInicioValida ? ` · Inicio ${fechaInicioValida}` : ""}.`,
    };
  };

  const borrarVivienda = async (
    viviendaContratoId: string
  ): Promise<{ ok: boolean; mensaje: string }> => {
    const objetivo = viviendas.find((v) => v.id === viviendaContratoId);
    if (!objetivo) {
      return { ok: false, mensaje: "No se ha encontrado la vivienda seleccionada." };
    }
    if (objetivo.estadoContrato !== "finalizado") {
      return {
        ok: false,
        mensaje:
          "No puedes borrar esta vivienda porque tiene un contrato activo. Finaliza primero el contrato en la pestaña «Renta y Cierre».",
      };
    }

    if (usuario && !usuario.esDemo && supabase) {
      await supabase.from("contratos").delete().eq("id", objetivo.id);
      if (objetivo.viviendaId) {
        await supabase.from("viviendas").delete().eq("id", objetivo.viviendaId);
      }
    }

    setViviendas((prev) => {
      const restantes = prev.filter((v) => v.id !== objetivo.id);
      if (viviendaActivaId === objetivo.id) {
        setViviendaActivaId(restantes[0]?.id || "");
      }
      return restantes;
    });
    mostrarToast(`Vivienda "${objetivo.alias}" eliminada correctamente.`);
    return { ok: true, mensaje: "Vivienda eliminada." };
  };

  const enviarComunicacionLegal = async ({
    contratoId,
    tipo,
    asunto,
    cuerpo,
    enviarEmail = false,
    emailDestino,
    pdfBase64,
    pdfNombre,
    pdfPayload,
  }: {
    contratoId?: string;
    tipo: "fin_contrato" | "actualizacion_renta" | "aviso_legal";
    asunto: string;
    cuerpo: string;
    enviarEmail?: boolean;
    emailDestino?: string;
    pdfBase64?: string;
    pdfNombre?: string;
    pdfPayload?: Record<string, unknown>;
  }) => {
    const viv =
      viviendas.find((v) => v.id === contratoId) || viviendaActiva;
    if (!viv) {
      return { ok: false, mensaje: "No hay una vivienda activa seleccionada." };
    }

    let finalPdfBase64 = pdfBase64;
    let finalPdfNombre =
      pdfNombre ||
      (tipo === "fin_contrato"
        ? `Fin_Contrato_${viv.codigoVinculacion}.pdf`
        : tipo === "actualizacion_renta"
        ? `Actualizacion_Renta_${viv.codigoVinculacion}.pdf`
        : undefined);

    // Si no nos pasan el PDF ya generado pero hay payload, intentar generarlo vía API
    if (
      !finalPdfBase64 &&
      pdfPayload &&
      (tipo === "fin_contrato" || tipo === "actualizacion_renta")
    ) {
      try {
        const endpoint =
          tipo === "fin_contrato"
            ? "/api/pdf/fin-contrato"
            : "/api/pdf/actualizacion-renta";
        const resPdf = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...pdfPayload, formato: "base64" }),
        });
        if (resPdf.ok) {
          const ct = resPdf.headers.get("content-type") || "";
          if (ct.includes("application/json")) {
            const dataPdf = await resPdf.json().catch(() => ({}));
            if (dataPdf.pdfBase64) finalPdfBase64 = String(dataPdf.pdfBase64);
            if (dataPdf.filename) finalPdfNombre = String(dataPdf.filename);
          } else {
            const buf = await resPdf.arrayBuffer();
            finalPdfBase64 = arrayBufferToBase64(buf);
          }
        }
      } catch {
        // Continuar sin bloquear si la ruta PDF falla
      }
    }

    let emailEnviado = false;
    let avisoEmail = "";
    const destino = emailDestino || viv.inquilinoEmail;

    if (enviarEmail && destino) {
      try {
        const attachments =
          finalPdfBase64 && finalPdfNombre
            ? [{ filename: finalPdfNombre, content: finalPdfBase64 }]
            : undefined;
        const resMail = await fetch("/api/email/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            to: destino,
            subject: asunto,
            text: cuerpo,
            attachments,
          }),
        });
        const dataMail = await resMail.json().catch(() => ({}));
        if (resMail.ok && dataMail.sent) {
          emailEnviado = true;
        } else {
          avisoEmail =
            dataMail.mensaje ||
            "El comunicado se ha guardado en la app, pero el envío por correo requiere configurar RESEND_API_KEY.";
        }
      } catch {
        avisoEmail =
          "El comunicado se ha guardado en la app, pero no se pudo enviar el correo.";
      }
    }

    let comId = `com-${Date.now()}`;
    if (usuario && !usuario.esDemo && supabase && usuario.id) {
      try {
        const { data } = await supabase
          .from("comunicaciones")
          .insert({
            contrato_id: viv.id,
            vivienda_id: viv.viviendaId || null,
            creado_por: usuario.id,
            tipo,
            titulo: asunto,
            cuerpo,
            pdf_base64_o_url: finalPdfBase64 || null,
            enviado_por_email: emailEnviado,
            email_destino: destino || null,
          })
          .select("id")
          .single();
        if (data?.id) comId = String(data.id);
      } catch {
        // Fallback si tabla aún no existe
      }
    }

    const nuevaCom: ComunicacionLegal = {
      id: comId,
      contratoId: viv.id,
      tipo,
      asunto,
      cuerpo,
      pdfNombre: finalPdfNombre,
      pdfBase64: finalPdfBase64,
      pdfPayload,
      enviadoEmail: emailEnviado,
      fecha: new Date().toLocaleDateString("es-ES", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
      leida: false,
    };

    setComunicaciones((prev) => [nuevaCom, ...prev]);
    setViviendas((prev) =>
      prev.map((v) =>
        v.id === viv.id
          ? { ...v, comunicaciones: [nuevaCom, ...(v.comunicaciones || [])] }
          : v
      )
    );

    const mensajeFinal = emailEnviado
      ? `Comunicado guardado en la app y enviado por email a ${destino}.`
      : avisoEmail || "Comunicado guardado y visible en la bandeja del inquilino.";
    mostrarToast(mensajeFinal);
    return {
      ok: true,
      mensaje: mensajeFinal,
      pdfBase64: finalPdfBase64,
      emailEnviado,
    };
  };

  const validarEstadoInicialInquilino = async () => {
    if (!viviendaActiva) return;
    const fechaIso = new Date().toISOString();
    const fechaCorta = new Date().toLocaleDateString("es-ES", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
    if (usuario && !usuario.esDemo && supabase) {
      const { error } = await supabase
        .from("contratos")
        .update({
          estado_inicial_validado_inquilino: true,
          estado_inicial_validado_en: fechaIso,
        })
        .eq("id", viviendaActiva.id);
      if (error) {
        mostrarToast(
          "No se pudo guardar la validación en la base de datos. Inténtalo de nuevo en unos segundos."
        );
        return;
      }
    }
    actualizarVivienda((v) => ({
      ...v,
      estadoInicialValidadoInquilino: true,
      estadoInicialValidadoFecha: fechaCorta,
    }));
    mostrarToast("Estado inicial validado y guardado con fecha de hoy.");
  };

  const subirDocumentoContrato = async (
    tipo: "contrato" | "fianza" | "certificado_energetico",
    url: string,
    nombreArchivo: string
  ) => {
    if (!viviendaActiva) return;
    if (usuario && !usuario.esDemo && supabase) {
      const col =
        tipo === "contrato"
          ? { url_contrato_pdf: url }
          : tipo === "fianza"
          ? { url_resguardo_fianza: url, resguardo_fianza_verificado: true }
          : { url_certificado_energetico: url };
      await supabase.from("contratos").update(col).eq("id", viviendaActiva.id);
    }
    actualizarVivienda((v) => ({
      ...v,
      ...(tipo === "contrato"
        ? { urlContratoPdf: url, nombreContratoPdf: nombreArchivo }
        : tipo === "fianza"
        ? {
            urlResguardoFianza: url,
            nombreResguardoFianza: nombreArchivo,
            resguardoFianzaVerificado: true,
          }
        : {
            urlCertificadoEnergetico: url,
            nombreCertificadoEnergetico: nombreArchivo,
          }),
    }));
    mostrarToast(
      `Documento "${nombreArchivo}" guardado y visible para tu inquilino.`
    );
  };

  const finalizarArrendamiento = async ({
    fianzaDevueltaCompleta,
    notaCierreFianza,
    autorizaCompartirTelefono,
    generarPdf = false,
    enviarEmailInquilino = false,
    estadoSuministros = "Al corriente de pago hasta la fecha de entrega de llaves.",
    importeDevolverEur,
  }: {
    fianzaDevueltaCompleta: boolean;
    notaCierreFianza: string;
    autorizaCompartirTelefono: boolean;
    generarPdf?: boolean;
    enviarEmailInquilino?: boolean;
    estadoSuministros?: string;
    importeDevolverEur?: number;
  }) => {
    if (!viviendaActiva) return { ok: false, mensaje: "Sin vivienda activa." };
    const hoyIso = new Date().toISOString().slice(0, 10);
    if (usuario && !usuario.esDemo && supabase) {
      await supabase
        .from("contratos")
        .update({
          estado: "finalizado",
          fecha_finalizacion: hoyIso,
          fianza_devuelta_completa: fianzaDevueltaCompleta,
          nota_cierre_fianza: notaCierreFianza,
          autoriza_compartir_telefono: autorizaCompartirTelefono,
        })
        .eq("id", viviendaActiva.id);
    }
    actualizarVivienda((v) => ({
      ...v,
      estadoContrato: "finalizado",
      fechaFinalizacion: hoyIso,
      fianzaDevueltaCompleta,
      notaCierreFianza,
      autorizaCompartirTelefono,
    }));

    let pdfBase64: string | undefined;
    let mensajeFinal = "Arrendamiento finalizado y guardado en el historial.";

    if (generarPdf || enviarEmailInquilino) {
      const importeRetenido = fianzaDevueltaCompleta
        ? 0
        : Math.max(
            0,
            viviendaActiva.fianzaEur - (importeDevolverEur ?? 0)
          );
      const payload = {
        viviendaDireccion: viviendaActiva.direccion,
        viviendaMunicipio: viviendaActiva.municipio,
        codigoContrato: viviendaActiva.codigoVinculacion,
        fechaInicioContrato: viviendaActiva.fechaInicio,
        fechaEntregaLlaves: hoyIso,
        propietarioNombre: usuario?.nombre || viviendaActiva.propietarioNombre,
        inquilinoNombre: viviendaActiva.inquilinoNombre,
        inquilinos:
          viviendaActiva.inquilinos && viviendaActiva.inquilinos.length > 0
            ? viviendaActiva.inquilinos.map((i) => ({ nombre: i.nombre }))
            : [{ nombre: viviendaActiva.inquilinoNombre }],
        fianzaEur: viviendaActiva.fianzaEur,
        fianzaDevueltaCompleta,
        importeRetenidoEur: importeRetenido,
        notaCierreFianza,
        estadoSuministros,
        formato: "base64",
      };
      const resCom = await enviarComunicacionLegal({
        contratoId: viviendaActiva.id,
        tipo: "fin_contrato",
        asunto: `Documento de fin de contrato y entrega de llaves — ${viviendaActiva.alias}`,
        cuerpo: `Adjuntamos el documento de finalización del contrato de arrendamiento de ${viviendaActiva.direccion} con fecha ${hoyIso}.\n\nLiquidación de fianza: ${notaCierreFianza}\nEstado de suministros: ${estadoSuministros}`,
        enviarEmail: enviarEmailInquilino,
        emailDestino: viviendaActiva.inquilinoEmail,
        pdfNombre: `Fin_Contrato_${viviendaActiva.codigoVinculacion}.pdf`,
        pdfPayload: payload,
      });
      pdfBase64 = resCom.pdfBase64;
      mensajeFinal = resCom.mensaje;
    } else {
      mostrarToast(mensajeFinal);
    }

    return { ok: true, pdfBase64, mensaje: mensajeFinal };
  };

  const crearNuevaVivienda = async ({
    direccion,
    municipio,
    rentaBaseEur,
    fechaInicio,
    imagenUrl,
    emailInquilino,
    esZonaTensionada,
    diaPagoMes = 5,
    rangoPagoFin,
  }: {
    direccion: string;
    municipio: string;
    rentaBaseEur: number;
    fechaInicio: string;
    imagenUrl?: string;
    emailInquilino?: string;
    esZonaTensionada: boolean;
    diaPagoMes?: number;
    rangoPagoFin?: number;
  }) => {
    if (usuario && !usuario.esPro && viviendas.length >= 1) {
      mostrarToast(
        "El Plan Gratis incluye 1 vivienda. Pasa a Plan PRO para gestionar más pisos."
      );
      throw new Error("PRO_REQUIRED");
    }

    const prefijo = municipio.slice(0, 3).toUpperCase() || "ESP";
    const codigo = `${prefijo}-${new Date().getFullYear()}-${Math.floor(
      100 + Math.random() * 899
    )}`;
    const codigoCoprop = `CO-${codigo}`;
    const fotoFinal = imagenUrl || "/images/apartamento-editorial.jpg";
    let contratoId = `viv-${Date.now()}`;
    let viviendaId = contratoId;

    const ahora = new Date();
    const listaMeses = generarListaMesesDesdeInicio(
      fechaInicio,
      ahora,
      diaPagoMes,
      rangoPagoFin,
      24
    );

    const recibosIniciales: MovimientoDemo[] = listaMeses.map((itemMes) => {
      const prorrateo = itemMes.esPrimerMesContrato
        ? calcularProrrateoPrimerMes(fechaInicio, rentaBaseEur)
        : {
            importe: rentaBaseEur,
            esProrrateado: false,
            diasCobrados: 30,
            diasDelMes: 30,
          };

      const concepto = prorrateo.esProrrateado
        ? `Mensualidad ${itemMes.periodoMesLabel} (prorrateo ${prorrateo.diasCobrados}/${prorrateo.diasDelMes} días)`
        : `Mensualidad ${itemMes.periodoMesLabel}`;

      const esPasado = !itemMes.esMesActual;
      return {
        id: `mov-init-${itemMes.mesReferencia}-${Date.now()}`,
        tipo: "renta",
        concepto,
        periodoMes: itemMes.periodoMesLabel,
        importeEur: prorrateo.importe,
        estado: esPasado ? "verificado_propietario" : "pendiente",
        fechaVencimiento: formatearDiaPago(diaPagoMes, rangoPagoFin),
        fechaPago: esPasado
          ? itemMes.esPrimerMesContrato
            ? fechaInicio.slice(0, 10)
            : `${itemMes.mesReferencia}-01`
          : undefined,
        mesReferencia: itemMes.mesReferencia,
        fechaLimitePago: itemMes.fechaLimitePago,
        esHistoricoInicial: esPasado,
      };
    });

    // Si la fecha de inicio es futura, dejar al menos la previsión del primer mes
    if (recibosIniciales.length === 0) {
      const fechaRefInicio = fechaInicio
        ? new Date(`${fechaInicio.slice(0, 10)}T12:00:00Z`)
        : ahora;
      const cicloInicio = calcularCicloPagoMensual({
        diaPagoMes,
        rangoPagoFin,
        fechaReferencia: Number.isNaN(fechaRefInicio.getTime())
          ? ahora
          : fechaRefInicio,
      });
      const prorrateoFuturo = calcularProrrateoPrimerMes(fechaInicio, rentaBaseEur);
      recibosIniciales.push({
        id: `mov-init-${Date.now()}`,
        tipo: "renta",
        concepto: prorrateoFuturo.esProrrateado
          ? `Mensualidad ${cicloInicio.periodoMesLabel} (prorrateo ${prorrateoFuturo.diasCobrados}/${prorrateoFuturo.diasDelMes} días)`
          : `Mensualidad ${cicloInicio.periodoMesLabel}`,
        periodoMes: cicloInicio.periodoMesLabel,
        importeEur: prorrateoFuturo.importe,
        estado: "pendiente",
        fechaVencimiento: formatearDiaPago(diaPagoMes, rangoPagoFin),
        mesReferencia: cicloInicio.mesReferencia,
        fechaLimitePago: cicloInicio.fechaLimitePago,
        esHistoricoInicial: false,
      });
    }

    const emailsIniciales = emailInquilino?.trim()
      ? [emailInquilino.trim().toLowerCase()]
      : [];

    if (usuario && !usuario.esDemo && supabase && usuario.id) {
      const { data: viv } = await supabase
        .from("viviendas")
        .insert({
          propietario_id: usuario.id,
          alias: direccion,
          direccion,
          municipio,
          es_zona_tensionada: esZonaTensionada,
          imagen_url: fotoFinal,
        })
        .select("id")
        .single();

      if (viv?.id) {
        viviendaId = viv.id;
        const { data: cont } = await supabase
          .from("contratos")
          .insert({
            vivienda_id: viv.id,
            propietario_id: usuario.id,
            email_inquilino_invitado: emailsIniciales[0] || null,
            codigo_vinculacion: codigo,
            tipo_contrato: "habitual",
            fecha_inicio: fechaInicio,
            renta_mensual_eur: rentaBaseEur,
            fianza_eur: rentaBaseEur,
            estado: "activo",
          })
          .select("id")
          .single();
        if (cont?.id) {
          contratoId = cont.id;
          try {
            await supabase
              .from("contratos")
              .update({
                dia_pago_mes: diaPagoMes,
                rango_pago_fin: rangoPagoFin ?? null,
                emails_inquilinos: emailsIniciales,
              })
              .eq("id", cont.id);
          } catch {
            // Columnas opcionales
          }

          // Insertar todos los recibos generados (históricos pagados + mes en curso pendiente)
          try {
            const filasInsert = recibosIniciales.map((r) => ({
              contrato_id: cont.id,
              tipo: "renta",
              concepto: r.concepto,
              periodo_mes: r.periodoMes,
              importe_total_eur: r.importeEur,
              estado_pago: r.estado,
              fecha_pago: r.fechaPago || null,
              mes_referencia: r.mesReferencia || null,
              fecha_limite_pago: r.fechaLimitePago || null,
              es_historico_inicial: Boolean(r.esHistoricoInicial),
            }));
            const { data: movsInsertados } = await supabase
              .from("movimientos")
              .insert(filasInsert)
              .select("id, mes_referencia");
            if (Array.isArray(movsInsertados)) {
              for (const ins of movsInsertados) {
                const target = recibosIniciales.find(
                  (r) => r.mesReferencia === ins.mes_referencia
                );
                if (target) target.id = String(ins.id);
              }
            }
          } catch {
            // Fallback sin columnas opcionales
          }
        }
      }
    }

    const nueva: ViviendaContratoDemo = {
      ...VIVIENDAS_DEMO[0],
      id: contratoId,
      viviendaId,
      propietarioId: usuario?.id,
      codigoVinculacion: codigo,
      codigoCopropietario: codigoCoprop,
      alias: direccion,
      direccion,
      municipio,
      imagenUrl: fotoFinal,
      esZonaTensionada,
      fechaInicio,
      fechaFin: "",
      estadoContrato: "activo",
      rentaBaseEur,
      diaPagoMes,
      rangoPagoFin,
      averiasHabilitadas: true,
      emailsImpagoIaActivos: true,
      fianzaEur: rentaBaseEur,
      propietarioNombre: usuario?.nombre || "Propietario",
      propietarioEmail: usuario?.email || "",
      inquilinoNombre: emailsIniciales[0]
        ? emailsIniciales[0].split("@")[0]
        : "Pendiente de vincular",
      inquilinoEmail: emailsIniciales[0] || "",
      emailsInquilinos: emailsIniciales,
      inquilinos: emailsIniciales.map((em) => ({
        nombre: em.split("@")[0],
        email: em,
        rol: "titular",
      })),
      propietarios: [
        {
          nombre: usuario?.nombre || "Propietario",
          email: usuario?.email || "",
          rol: "titular",
        },
      ],
      fotosEstadoInicial: [],
      comunicaciones: [],
      movimientos: recibosIniciales.slice().reverse(),
      incidencias: [],
    };
    setViviendas((prev) => [nueva, ...prev]);
    setViviendaActivaId(nueva.id);
    return codigo;
  };

  const vincularPorCodigo = async (codigo: string) => {
    const limpio = codigo.trim().toUpperCase();
    if (usuario && !usuario.esDemo && supabase && usuario.id) {
      const { data, error } = await supabase.rpc("vincular_contrato_por_codigo", {
        p_codigo: limpio,
      });
      if (!error && data?.ok) {
        await cargarDatosRealesSupabase(usuario.id, usuario.email, {
          nombre_completo: usuario.nombre,
          rol: usuario.rol,
        });
        return {
          ok: true,
          mensaje: `Vivienda ${limpio} vinculada correctamente.`,
        };
      }
      return {
        ok: false,
        mensaje:
          data?.error ||
          error?.message ||
          `No encontramos ningún contrato autorizado con el código "${limpio}".`,
      };
    }

    const existente = viviendas.find(
      (v) => v.codigoVinculacion.toUpperCase() === limpio
    );
    if (existente) {
      setViviendaActivaId(existente.id);
      return {
        ok: true,
        mensaje: `Contrato ${existente.codigoVinculacion} (${existente.alias}) vinculado.`,
      };
    }
    return {
      ok: false,
      mensaje: `Código "${limpio}" no encontrado.`,
    };
  };

  const vincularCopropietarioPorCodigo = async (codigo: string) => {
    const limpio = codigo.trim().toUpperCase();
    if (usuario && !usuario.esPro && viviendas.length >= 1) {
      return {
        ok: false,
        mensaje:
          "Ya gestionas 1 vivienda con el Plan Gratis. Para gestionar más de 1 piso (propio o compartido) necesitas el Plan PRO.",
      };
    }
    if (usuario && !usuario.esDemo && supabase && usuario.id) {
      const { data, error } = await supabase.rpc(
        "vincular_copropietario_por_codigo",
        { p_codigo: limpio }
      );
      if (!error && data?.ok) {
        await cargarDatosRealesSupabase(usuario.id, usuario.email, {
          nombre_completo: usuario.nombre,
          rol: usuario.rol,
        });
        return {
          ok: true,
          mensaje: `Vivienda compartida (${limpio}) vinculada a tu panel.`,
        };
      }
      return {
        ok: false,
        mensaje:
          data?.error ||
          error?.message ||
          `No se pudo vincular el código de copropietario "${limpio}".`,
      };
    }
    return {
      ok: true,
      mensaje: `Modo demo: vivienda compartida ${limpio} lista para gestionar.`,
    };
  };

  const invitarParticipanteEmail = async (
    contratoId: string,
    tipo: "inquilino" | "propietario",
    email: string,
    nombre?: string
  ): Promise<{ ok: boolean; mensaje: string }> => {
    const emailLimpio = email.trim().toLowerCase();
    if (!emailLimpio || !emailLimpio.includes("@")) {
      return { ok: false, mensaje: "Introduce un correo electrónico válido." };
    }
    const viv = viviendas.find((v) => v.id === contratoId);
    if (!viv) return { ok: false, mensaje: "Vivienda no encontrada." };

    const nuevoParticipante: ParticipanteVivienda = {
      nombre: nombre?.trim() || emailLimpio.split("@")[0],
      email: emailLimpio,
      rol: tipo === "propietario" ? "gestor" : "cotitular",
    };

    setViviendas((prev) =>
      prev.map((v) => {
        if (v.id !== contratoId) return v;
        if (tipo === "inquilino") {
          const lista = v.inquilinos || [];
          if (lista.some((p) => p.email.toLowerCase() === emailLimpio)) {
            return v;
          }
          return {
            ...v,
            inquilinoEmail: v.inquilinoEmail || emailLimpio,
            inquilinos: [...lista, nuevoParticipante],
          };
        }
        const lista = v.propietarios || [];
        if (lista.some((p) => p.email.toLowerCase() === emailLimpio)) {
          return v;
        }
        return { ...v, propietarios: [...lista, nuevoParticipante] };
      })
    );

    const codigo =
      tipo === "propietario"
        ? viv.codigoCopropietario || `CO-${viv.codigoVinculacion}`
        : viv.codigoVinculacion;
    const base =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://techo-y-hecho.vercel.app";
    const enlace = `${base}/acceso?modo=register&rol=${tipo}&codigo=${encodeURIComponent(
      codigo
    )}`;

    // Intentar enviar invitación por email si Resend está activo (sin bloquear si no)
    try {
      await fetch("/api/email/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: emailLimpio,
          subject: `Invitación a gestionar ${viv.alias} en Techo y Hecho`,
          text: `Hola,\n\nTe han invitado como ${
            tipo === "propietario" ? "copropietario/gestor" : "inquilino"
          } de la vivienda ${viv.direccion} en Techo y Hecho.\n\nCódigo de acceso: ${codigo}\nEnlace directo: ${enlace}\n\n(Recuerda: si gestionas más de 1 piso como propietario necesitarás el Plan PRO).`,
        }),
      });
    } catch {
      // Silencioso
    }

    mostrarToast(
      `${
        tipo === "propietario" ? "Copropietario" : "Inquilino"
      } añadido. Comparte el código ${codigo} o el enlace de WhatsApp.`
    );
    return {
      ok: true,
      mensaje: `Añadido ${emailLimpio}. Código para vincularse: ${codigo}.`,
    };
  };

  const toggleAveriasVivienda = async (
    viviendaContratoId: string,
    habilitadas: boolean
  ): Promise<{ ok: boolean; mensaje: string }> => {
    if (usuario && !usuario.esPro) {
      const msg =
        "Desactivar la sección de averías y expedientes para el inquilino es una ventaja del Plan PRO.";
      mostrarToast(msg);
      return { ok: false, mensaje: msg };
    }
    const viv = viviendas.find((v) => v.id === viviendaContratoId);
    if (!viv) {
      return { ok: false, mensaje: "Vivienda no encontrada." };
    }

    if (usuario && !usuario.esDemo && supabase && viv.viviendaId) {
      const { error } = await supabase
        .from("viviendas")
        .update({ averias_habilitadas: habilitadas })
        .eq("id", viv.viviendaId);
      if (error) {
        return {
          ok: false,
          mensaje: "No se pudo actualizar esta opción en la base de datos.",
        };
      }
    }

    setViviendas((prev) =>
      prev.map((v) =>
        v.id === viviendaContratoId
          ? { ...v, averiasHabilitadas: habilitadas }
          : v
      )
    );
    const msg = habilitadas
      ? "Expedientes y averías activados para esta vivienda."
      : "Expedientes y averías ocultados para el inquilino en esta vivienda.";
    mostrarToast(msg);
    return { ok: true, mensaje: msg };
  };

  const guardarConfigAvisoImpago = async (
    contratoId: string,
    datos: { emailsImpagoIaActivos: boolean; plantillaAvisoImpago: string }
  ): Promise<{ ok: boolean; mensaje: string }> => {
    if (usuario && !usuario.esPro) {
      const msg =
        "Los avisos automáticos por impago con IA y email son exclusivos del Plan PRO.";
      mostrarToast(msg);
      return { ok: false, mensaje: msg };
    }
    if (usuario && !usuario.esDemo && supabase) {
      const { error } = await supabase
        .from("contratos")
        .update({
          emails_impago_ia_activos: datos.emailsImpagoIaActivos,
          plantilla_aviso_impago: datos.plantillaAvisoImpago.trim() || null,
        })
        .eq("id", contratoId);
      if (error) {
        return {
          ok: false,
          mensaje: "No se pudo guardar la configuración de aviso por impago.",
        };
      }
    }
    setViviendas((prev) =>
      prev.map((v) =>
        v.id === contratoId
          ? {
              ...v,
              emailsImpagoIaActivos: datos.emailsImpagoIaActivos,
              plantillaAvisoImpago: datos.plantillaAvisoImpago.trim(),
            }
          : v
      )
    );
    const msg = "Configuración y texto del aviso por impago guardados.";
    mostrarToast(msg);
    return { ok: true, mensaje: msg };
  };

  const actualizarEmailsInquilinos = async (
    contratoId: string,
    emails: string[]
  ): Promise<{ ok: boolean; mensaje: string }> => {
    const limpios = Array.from(
      new Set(
        emails
          .map((e) => e.trim().toLowerCase())
          .filter((e) => e.includes("@") && e.includes("."))
      )
    );

    if (usuario && !usuario.esDemo && supabase) {
      const { error } = await supabase
        .from("contratos")
        .update({
          emails_inquilinos: limpios,
          email_inquilino_invitado: limpios[0] || null,
        })
        .eq("id", contratoId);
      if (error) {
        await supabase
          .from("contratos")
          .update({ email_inquilino_invitado: limpios[0] || null })
          .eq("id", contratoId);
      }
    }

    setViviendas((prev) =>
      prev.map((v) =>
        v.id === contratoId
          ? {
              ...v,
              inquilinoEmail: limpios[0] || "",
              emailsInquilinos: limpios,
              inquilinos: limpios.map((em, idx) => ({
                nombre:
                  v.inquilinos?.find((i) => i.email.toLowerCase() === em)
                    ?.nombre || em.split("@")[0],
                email: em,
                rol: idx === 0 ? "titular" : "cotitular",
              })),
            }
          : v
      )
    );

    const msg =
      limpios.length > 0
        ? `Emails de inquilinos actualizados (${limpios.length}).`
        : "Lista de emails de inquilinos vaciada.";
    mostrarToast(msg);
    return { ok: true, mensaje: msg };
  };

  const editarPagosPuntualesPasaporte = async (
    contratoId: string,
    pagosPuntuales: number | null,
    totalPagos: number | null
  ): Promise<{ ok: boolean; mensaje: string }> => {
    const esRestablecer = pagosPuntuales === null || totalPagos === null;
    if (!esRestablecer) {
      if (
        !Number.isInteger(pagosPuntuales) ||
        !Number.isInteger(totalPagos) ||
        pagosPuntuales < 0 ||
        totalPagos < 0 ||
        pagosPuntuales > totalPagos
      ) {
        return {
          ok: false,
          mensaje:
            "Los pagos puntuales deben ser un número entero entre 0 y el total de meses.",
        };
      }
    }

    const puntualesDb = esRestablecer ? null : pagosPuntuales;
    const totalDb = esRestablecer ? null : totalPagos;

    if (supabase && usuario && !usuario.esDemo) {
      const { error } = await supabase
        .from("contratos")
        .update({
          pasaporte_pagos_puntuales: puntualesDb,
          pasaporte_total_pagos: totalDb,
        })
        .eq("id", contratoId);

      if (error) {
        return {
          ok: false,
          mensaje:
            error.message ||
            "No se pudieron guardar los pagos puntuales en el Pasaporte.",
        };
      }
    }

    setViviendas((prev) =>
      prev.map((v) => {
        if (v.id !== contratoId) return v;
        const rentasTotLocal = v.movimientos.filter(
          (m) => m.tipo === "renta" && !m.esHistoricoInicial
        );
        const rentasPagLocal = rentasTotLocal.filter(
          (m) => m.estado !== "pendiente"
        );
        const totalCert = esRestablecer ? rentasTotLocal.length : totalPagos;
        const pagCert = esRestablecer ? rentasPagLocal.length : pagosPuntuales;
        const pctCert =
          totalCert > 0 ? Math.round((pagCert / totalCert) * 100) : 100;

        return {
          ...v,
          pasaportePagosPuntuales: puntualesDb,
          pasaporteTotalPagos: totalDb,
          certificadoInquilino: {
            ...v.certificadoInquilino,
            pagosPuntualesPct: pctCert,
            mesesVerificados: pagCert,
            selloVerificacion:
              pagCert > 0 || totalCert > 0
                ? `${pagCert} de ${totalCert} mensualidades verificadas`
                : "Cuenta nueva verificada · Historial en construcción",
          },
        };
      })
    );

    const msg = esRestablecer
      ? "Pasaporte restablecido al cálculo automático según los recibos de la app."
      : `Pasaporte actualizado: ${pagosPuntuales} de ${totalPagos} pagos puntuales validados.`;
    mostrarToast(msg);
    return { ok: true, mensaje: msg };
  };

  return (
    <AppContext.Provider
      value={{
        usuario,
        cargandoDatos,
        toastMensaje,
        mostrarToast,
        alternarDemoPro,
        viviendas,
        viviendaActiva,
        seleccionarVivienda,
        notificaciones,
        comunicaciones,
        marcarNotificacionLeida,
        actualizarPreferenciaEmail,
        entrarDemo,
        iniciarSesionSupabase,
        registrarSupabase,
        cerrarSesion,
        recargarPerfil,
        eliminarCuenta,
        marcarMovimientoPagado,
        verificarMovimientoPropietario,
        crearMovimiento,
        crearIncidencia,
        aprobarPresupuestoInquilino,
        aprobarEnviarTecnico,
        denegarIncidenciaPropietario,
        darConformidadInquilino,
        simularVencimiento15Dias,
        aplicarDescuentoIncidencia,
        eliminarFotoIncidencia,
        marcarNoConformeInquilino,
        agregarFotoEstadoInicial,
        validarEstadoInicialInquilino,
        subirDocumentoContrato,
        guardarPresentacionInquilino,
        guardarSolvenciaIntegrada,
        actualizarRentaAnual,
        editarRentaYDiaPago,
        borrarVivienda,
        finalizarArrendamiento,
        enviarComunicacionLegal,
        crearNuevaVivienda,
        vincularPorCodigo,
        vincularCopropietarioPorCodigo,
        invitarParticipanteEmail,
        toggleAveriasVivienda,
        guardarConfigAvisoImpago,
        actualizarEmailsInquilinos,
        editarPagosPuntualesPasaporte,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp debe utilizarse dentro de AppProvider");
  return ctx;
}
