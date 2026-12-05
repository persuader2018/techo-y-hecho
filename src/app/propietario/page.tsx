"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Award,
  Building2,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Download,
  Edit3,
  FileDown,
  FileText,
  Flag,
  History,
  Info,
  Mail,
  MessageCircle,
  Plus,
  RotateCcw,
  Scale,
  Share2,
  Sparkles,
  Trash2,
  TrendingUp,
  UserPlus,
  Users,
  Wrench,
  X,
  XCircle,
  ZoomIn,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import {
  calcularPlazo15Dias,
  formatearDiaPago,
  isAndroidTwa,
  useApp,
} from "@/components/AppContext";
import { calcularActualizacionRenta } from "@/lib/calculadora-renta-2026";
import {
  AVISO_IMPAGO_ESTANDAR_LAU,
  calcularCicloPagoMensual,
  renderizarAvisoImpago,
} from "@/lib/impago-legal";
import {
  evaluarActualizacionRentaLegal,
  evaluarAvisosLegalesContrato,
  formatearFechaEs,
} from "@/lib/legal-dates";
import { subirImagenSeguro } from "@/lib/storage";

type SubTab = "pendientes" | "historico" | "contrato" | "nuevo";

function descargarPdfBase64(base64: string, filename: string) {
  try {
    const clean = base64.includes(",") ? base64.split(",")[1] : base64;
    const binary = window.atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  } catch {
    // Silencioso
  }
}

export default function PropietarioPage() {
  const {
    usuario,
    alternarDemoPro,
    viviendas,
    viviendaActiva,
    seleccionarVivienda,
    aprobarPresupuestoInquilino,
    aprobarEnviarTecnico,
    denegarIncidenciaPropietario,
    actualizarRentaAnual,
    editarRentaYDiaPago,
    borrarVivienda,
    finalizarArrendamiento,
    enviarComunicacionLegal,
    crearNuevaVivienda,
    vincularCopropietarioPorCodigo,
    invitarParticipanteEmail,
    toggleAveriasVivienda,
    guardarConfigAvisoImpago,
    actualizarEmailsInquilinos,
    editarPagosPuntualesPasaporte,
    mostrarToast,
  } = useApp();

  const [tab, setTab] = useState<SubTab>("pendientes");
  const [enAppAndroid, setEnAppAndroid] = useState(false);
  const [accionAbierta, setAccionAbierta] = useState<
    Record<string, "tecnico" | "denegar" | null>
  >({});
  const [textoTecnico, setTextoTecnico] = useState<Record<string, string>>({});
  const [textoDenegar, setTextoDenegar] = useState<Record<string, string>>({});
  const [enlaceCopiado, setEnlaceCopiado] = useState(false);

  // Alta nueva vivienda (con foto + fecha inicio + día de pago)
  const [direccion, setDireccion] = useState("");
  const [municipio, setMunicipio] = useState("Madrid");
  const [renta, setRenta] = useState("950");
  const [diaPagoNuevo, setDiaPagoNuevo] = useState("1");
  const [rangoFinNuevo, setRangoFinNuevo] = useState("5");
  const [fechaInicio, setFechaInicio] = useState("2026-11-25");
  const [hoyIso, setHoyIso] = useState("2026-11-25");
  const [fotoPisoUrl, setFotoPisoUrl] = useState<string>(
    "/images/apartamento-editorial.jpg"
  );
  const [subiendoFoto, setSubiendoFoto] = useState(false);
  const [emailInq, setEmailInq] = useState("");
  const [tensionada, setTensionada] = useState(false);
  const [codigoCreado, setCodigoCreado] = useState<string | null>(null);

  // Edición manual de renta, días de pago y fecha de inicio
  const [rentaManual, setRentaManual] = useState("");
  const [diaPagoManual, setDiaPagoManual] = useState("5");
  const [rangoFinManual, setRangoFinManual] = useState("");
  const [fechaInicioManual, setFechaInicioManual] = useState("");
  const [guardandoRentaManual, setGuardandoRentaManual] = useState(false);

  // Modal confirmación actualización anual legal
  const [modalConfirmarRenta, setModalConfirmarRenta] = useState(false);
  const [mesEfectoRenta, setMesEfectoRenta] = useState("");
  const [enviandoComRenta, setEnviandoComRenta] = useState(false);
  const [enviarEmailRenta, setEnviarEmailRenta] = useState(true);
  const [ultimoPdfRenta, setUltimoPdfRenta] = useState<{
    base64: string;
    filename: string;
  } | null>(null);

  // Cierre de contrato + PDF + Email (PRO)
  const [fianzaCompleta, setFianzaCompleta] = useState(true);
  const [importeDevolver, setImporteDevolver] = useState("");
  const [notaCierre, setNotaCierre] = useState(
    "Vivienda devuelta en buen estado, se devuelve el 100 % de la fianza."
  );
  const [estadoSuministros, setEstadoSuministros] = useState(
    "Suministros al corriente de pago hasta la fecha de entrega de llaves."
  );
  const [autorizaTel, setAutorizaTel] = useState(false);
  const [generarPdfCierre, setGenerarPdfCierre] = useState(true);
  const [enviarEmailCierre, setEnviarEmailCierre] = useState(true);
  const [modalConfirmarCierre, setModalConfirmarCierre] = useState(false);
  const [procesandoCierre, setProcesandoCierre] = useState(false);
  const [ultimoPdfCierre, setUltimoPdfCierre] = useState<{
    base64: string;
    filename: string;
  } | null>(null);
  const [msgContrato, setMsgContrato] = useState<string | null>(null);

  // Borrar piso
  const [modalConfirmarBorrado, setModalConfirmarBorrado] = useState(false);
  const [borrandoPiso, setBorrandoPiso] = useState(false);

  // Compartir gestión del piso (multi-inquilino y multi-propietario)
  const [modalCompartir, setModalCompartir] = useState(false);
  const [emailNuevoInq, setEmailNuevoInq] = useState("");
  const [emailNuevoProp, setEmailNuevoProp] = useState("");
  const [msgCompartir, setMsgCompartir] = useState<string | null>(null);
  const [codigoUnirseProp, setCodigoUnirseProp] = useState("");
  const [msgUnirseProp, setMsgUnirseProp] = useState<string | null>(null);

  // Punto 6 & 7: Aviso impago IA (PRO) y toggle averías por piso (PRO)
  const [emailsImpagoActivo, setEmailsImpagoActivo] = useState(true);
  const [plantillaImpago, setPlantillaImpago] = useState(
    AVISO_IMPAGO_ESTANDAR_LAU
  );
  const [guardandoImpago, setGuardandoImpago] = useState(false);
  const [generandoIaImpago, setGenerandoIaImpago] = useState(false);
  const [cambiandoAverias, setCambiandoAverias] = useState(false);
  const [fotoAmpliada, setFotoAmpliada] = useState<string | null>(null);
  const [descargandoPdfHist, setDescargandoPdfHist] = useState(false);
  const [nuevoEmailInqDirecto, setNuevoEmailInqDirecto] = useState("");
  const [guardandoEmailsInq, setGuardandoEmailsInq] = useState(false);

  // Ajuste de pagos puntuales en Pasaporte del Inquilino
  const [pasaportePuntualesInput, setPasaportePuntualesInput] = useState("");
  const [pasaporteTotalInput, setPasaporteTotalInput] = useState("");
  const [guardandoPasaportePagos, setGuardandoPasaportePagos] = useState(false);

  useEffect(() => {
    const hoy = new Date().toISOString().slice(0, 10);
    setFechaInicio(hoy);
    setHoyIso(hoy);
    setEnAppAndroid(isAndroidTwa());
  }, []);

  useEffect(() => {
    if (!viviendaActiva) return;
    setRentaManual(String(viviendaActiva.rentaBaseEur));
    setDiaPagoManual(String(viviendaActiva.diaPagoMes ?? 5));
    setRangoFinManual(
      viviendaActiva.rangoPagoFin ? String(viviendaActiva.rangoPagoFin) : ""
    );
    setFechaInicioManual(viviendaActiva.fechaInicio || "");
    const ahora = new Date();
    const sigMesDate = new Date(ahora.getFullYear(), ahora.getMonth() + 1, 1);
    const sigMesStr = `${sigMesDate.getFullYear()}-${String(
      sigMesDate.getMonth() + 1
    ).padStart(2, "0")}`;
    setMesEfectoRenta(viviendaActiva.mesEfectoRenta || sigMesStr);
    setImporteDevolver(String(viviendaActiva.fianzaEur));
    setEmailsImpagoActivo(viviendaActiva.emailsImpagoIaActivos !== false);
    const cicloActual = calcularCicloPagoMensual({
      diaPagoMes: viviendaActiva.diaPagoMes,
      rangoPagoFin: viviendaActiva.rangoPagoFin,
    });
    const nombresInquilinos =
      viviendaActiva.inquilinos && viviendaActiva.inquilinos.length > 0
        ? viviendaActiva.inquilinos.map((i) => i.nombre).join(" y ")
        : viviendaActiva.inquilinoNombre;
    const basePlantilla =
      viviendaActiva.plantillaAvisoImpago || AVISO_IMPAGO_ESTANDAR_LAU;
    setPlantillaImpago(
      renderizarAvisoImpago(basePlantilla, {
        inquilinoNombre: nombresInquilinos,
        propietarioNombre: usuario?.nombre || viviendaActiva.propietarioNombre,
        viviendaDireccion: viviendaActiva.direccion,
        periodoMes: cicloActual.periodoMesLabel,
        importeEur: viviendaActiva.rentaBaseEur,
        fechaLimitePago: cicloActual.fechaLimitePago,
      })
    );
    setUltimoPdfRenta(null);
    setUltimoPdfCierre(null);
    const rentasEvalAuto = viviendaActiva.movimientos.filter(
      (m) => m.tipo === "renta" && !m.esHistoricoInicial
    );
    const rentasPagAuto = rentasEvalAuto.filter(
      (m) => m.estado !== "pendiente"
    );
    if (
      viviendaActiva.pasaportePagosPuntuales !== null &&
      viviendaActiva.pasaportePagosPuntuales !== undefined &&
      viviendaActiva.pasaporteTotalPagos !== null &&
      viviendaActiva.pasaporteTotalPagos !== undefined
    ) {
      setPasaportePuntualesInput(String(viviendaActiva.pasaportePagosPuntuales));
      setPasaporteTotalInput(String(viviendaActiva.pasaporteTotalPagos));
    } else {
      setPasaportePuntualesInput(String(rentasPagAuto.length));
      setPasaporteTotalInput(String(rentasEvalAuto.length));
    }
  }, [viviendaActiva, usuario?.nombre]);

  if (usuario && usuario.rol !== "propietario") {
    return (
      <AppShell>
        <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
          <h1 className="font-editorial text-3xl text-primary">
            Sección exclusiva para Propietarios
          </h1>
          <p className="text-sm text-on-surface-variant">
            Has iniciado sesión como Inquilino. Para entrar como propietario,
            cierra sesión y accede con tu perfil de propietario.
          </p>
          <a
            href="/portal"
            className="btn-press inline-flex px-6 py-3 rounded-xl bg-primary text-on-primary text-xs font-semibold"
          >
            Volver a Mi Piso
          </a>
        </div>
      </AppShell>
    );
  }

  const generarUrlInvitacion = (
    codigo: string,
    rolDestino: "inquilino" | "propietario" = "inquilino"
  ) => {
    const base =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://techo-y-hecho.vercel.app";
    return `${base}/acceso?modo=register&rol=${rolDestino}&codigo=${encodeURIComponent(
      codigo
    )}`;
  };

  const generarWhatsappUrl = (
    codigo: string,
    aliasPiso: string,
    rolDestino: "inquilino" | "propietario" = "inquilino"
  ) => {
    const link = generarUrlInvitacion(codigo, rolDestino);
    const texto =
      rolDestino === "propietario"
        ? `Hola! Te invito a gestionar conmigo el alquiler de ${aliasPiso} en Techo y Hecho como copropietario/gestor. Código: ${codigo} · Enlace directo: ${link}`
        : `Hola! Te invito a gestionar nuestro alquiler de ${aliasPiso} en Techo y Hecho. Entra en este enlace y ya te saldrá el registro preparado con el código del piso (${codigo}): ${link}`;
    return `https://wa.me/?text=${encodeURIComponent(texto)}`;
  };

  const handleFotoPiso = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSubiendoFoto(true);
    try {
      const url = await subirImagenSeguro(
        file,
        "viviendas",
        Boolean(usuario?.esDemo)
      );
      setFotoPisoUrl(url);
    } finally {
      setSubiendoFoto(false);
    }
  };

  const handleAltaVivienda = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!direccion.trim()) return;
    try {
      const cod = await crearNuevaVivienda({
        direccion: direccion.trim(),
        municipio: municipio.trim() || "Madrid",
        rentaBaseEur: Number(renta) || 950,
        fechaInicio,
        imagenUrl: fotoPisoUrl,
        emailInquilino: emailInq.trim() || undefined,
        esZonaTensionada: tensionada,
        diaPagoMes: Number(diaPagoNuevo) || 5,
        rangoPagoFin: rangoFinNuevo ? Number(rangoFinNuevo) : undefined,
      });
      setCodigoCreado(cod);
      setDireccion("");
      setEmailInq("");
    } catch {
      // Límite PRO controlado en AppContext
    }
  };

  // Cálculo de actualización anual y plazos legales LAU
  const calcAnual = viviendaActiva
    ? calcularActualizacionRenta({
        rentaActualEur: viviendaActiva.rentaBaseEur,
        fechaFirmaContrato: viviendaActiva.fechaInicio,
        fechaRevision: hoyIso,
        tipoContrato: viviendaActiva.tipoContrato,
        esZonaTensionada: viviendaActiva.esZonaTensionada,
        iravVigentePct: 2.57,
        tieneClausulaActualizacion: true,
      })
    : null;

  const evalRentaLegal = viviendaActiva
    ? evaluarActualizacionRentaLegal(
        viviendaActiva.fechaInicio,
        viviendaActiva.ultimaActualizacionRenta || null
      )
    : null;

  const avisosLegales = viviendaActiva
    ? evaluarAvisosLegalesContrato({
        fechaInicio: viviendaActiva.fechaInicio,
        fechaFin: viviendaActiva.fechaFin || null,
        ultimaActualizacionRenta:
          viviendaActiva.ultimaActualizacionRenta || null,
        tipoContrato: viviendaActiva.tipoContrato,
        estadoContrato: viviendaActiva.estadoContrato || "activo",
      }).filter(
        (a) => a.destinatario === "propietario" || a.destinatario === "ambos"
      )
    : [];

  const pendientes = viviendaActiva
    ? viviendaActiva.incidencias.filter(
        (i) => i.estado === "pendiente_aprobacion"
      )
    : [];
  const historico = viviendaActiva
    ? viviendaActiva.incidencias.filter(
        (i) => i.estado !== "pendiente_aprobacion"
      )
    : [];

  const handleGuardarRentaManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!viviendaActiva) return;
    setGuardandoRentaManual(true);
    const res = await editarRentaYDiaPago(
      viviendaActiva.id,
      Number(rentaManual),
      Number(diaPagoManual) || 5,
      rangoFinManual ? Number(rangoFinManual) : undefined,
      fechaInicioManual || undefined
    );
    setGuardandoRentaManual(false);
    setMsgContrato(res.mensaje);
  };

  const handleConfirmarActualizacionLegal = async () => {
    if (!calcAnual || !viviendaActiva) return;
    await actualizarRentaAnual({
      nuevaRentaEur: calcAnual.rentaNuevaEur,
      porcentajeSubida: calcAnual.subidaPermitidaPct,
      normaAplicada: calcAnual.normaAplicada,
      mesEfecto: mesEfectoRenta || undefined,
    });
    setModalConfirmarRenta(false);
    setMsgContrato(
      `Actualización registrada a ${calcAnual.rentaNuevaEur.toFixed(
        2
      )} €/mes (${calcAnual.normaAplicada})${
        mesEfectoRenta
          ? ` con efecto a partir del recibo de ${mesEfectoRenta}. El recibo del mes actual no se modifica.`
          : "."
      }`
    );
  };

  const handleEnviarComunicadoRentaPro = async () => {
    if (!viviendaActiva || !calcAnual) return;
    if (!usuario?.esPro) {
      mostrarToast(
        "El comunicado legal en PDF y envío por email es una ventaja del Plan PRO."
      );
      return;
    }
    setEnviandoComRenta(true);
    try {
      const fechaEfecto =
        evalRentaLegal?.proximaFechaElegible || hoyIso;
      const res = await enviarComunicacionLegal({
        contratoId: viviendaActiva.id,
        tipo: "actualizacion_renta",
        asunto: `Comunicado formal de actualización anual de renta — ${viviendaActiva.alias}`,
        cuerpo: `Estimado/a ${viviendaActiva.inquilinoNombre},\n\nConforme al artículo 18 de la Ley de Arrendamientos Urbanos y ${calcAnual.normaAplicada}, le comunicamos la actualización anual de la renta de ${viviendaActiva.direccion}.\n\nRenta anterior: ${viviendaActiva.rentaBaseEur.toFixed(
          2
        )} €/mes\nIncremento aplicado: +${calcAnual.subidaPermitidaPct} %\nNueva renta mensual: ${calcAnual.rentaNuevaEur.toFixed(
          2
        )} €/mes\nFecha prevista de efecto: ${formatearFechaEs(fechaEfecto)}.`,
        enviarEmail: enviarEmailRenta,
        emailDestino: viviendaActiva.inquilinoEmail,
        pdfNombre: `Actualizacion_Renta_${viviendaActiva.codigoVinculacion}.pdf`,
        pdfPayload: {
          viviendaDireccion: viviendaActiva.direccion,
          viviendaMunicipio: viviendaActiva.municipio,
          codigoContrato: viviendaActiva.codigoVinculacion,
          fechaInicioContrato: viviendaActiva.fechaInicio,
          fechaComunicacion: hoyIso,
          fechaEfecto,
          propietarioNombre:
            usuario?.nombre || viviendaActiva.propietarioNombre,
          inquilinoNombre: viviendaActiva.inquilinoNombre,
          inquilinos:
            viviendaActiva.inquilinos && viviendaActiva.inquilinos.length > 0
              ? viviendaActiva.inquilinos.map((i) => ({ nombre: i.nombre }))
              : [{ nombre: viviendaActiva.inquilinoNombre }],
          rentaActualEur: viviendaActiva.rentaBaseEur,
          porcentajeSubida: calcAnual.subidaPermitidaPct,
          rentaNuevaEur: calcAnual.rentaNuevaEur,
          indiceAplicado: `${calcAnual.subidaPermitidaPct} %`,
          normaAplicada: calcAnual.normaAplicada,
          diaPagoMes: viviendaActiva.diaPagoMes ?? 5,
          rangoPagoFin: viviendaActiva.rangoPagoFin,
          formato: "base64",
        },
      });
      setMsgContrato(res.mensaje);
      if (res.pdfBase64) {
        const fname = `Actualizacion_Renta_${viviendaActiva.codigoVinculacion}.pdf`;
        setUltimoPdfRenta({ base64: res.pdfBase64, filename: fname });
        descargarPdfBase64(res.pdfBase64, fname);
      }
    } finally {
      setEnviandoComRenta(false);
    }
  };

  const handleConfirmarFinContrato = async () => {
    if (!viviendaActiva) return;
    setProcesandoCierre(true);
    try {
      const usarPro = Boolean(usuario?.esPro);
      const res = await finalizarArrendamiento({
        fianzaDevueltaCompleta: fianzaCompleta,
        notaCierreFianza: notaCierre,
        autorizaCompartirTelefono: autorizaTel,
        generarPdf: usarPro && generarPdfCierre,
        enviarEmailInquilino: usarPro && enviarEmailCierre,
        estadoSuministros,
        importeDevolverEur: fianzaCompleta
          ? viviendaActiva.fianzaEur
          : Number(importeDevolver) || 0,
      });
      setModalConfirmarCierre(false);
      setMsgContrato(
        res.mensaje ||
          "Arrendamiento finalizado correctamente y guardado en el historial."
      );
      if (res.pdfBase64) {
        const fname = `Fin_Contrato_${viviendaActiva.codigoVinculacion}.pdf`;
        setUltimoPdfCierre({ base64: res.pdfBase64, filename: fname });
        descargarPdfBase64(res.pdfBase64, fname);
      }
    } finally {
      setProcesandoCierre(false);
    }
  };

  const handleBorrarPiso = async () => {
    if (!viviendaActiva) return;
    setBorrandoPiso(true);
    const res = await borrarVivienda(viviendaActiva.id);
    setBorrandoPiso(false);
    setModalConfirmarBorrado(false);
    setMsgContrato(res.mensaje);
  };

  const handleUnirseCopropietario = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!codigoUnirseProp.trim()) return;
    const res = await vincularCopropietarioPorCodigo(codigoUnirseProp);
    setMsgUnirseProp(res.mensaje);
    if (res.ok) setCodigoUnirseProp("");
  };

  const handleToggleAverias = async () => {
    if (!viviendaActiva) return;
    setCambiandoAverias(true);
    const nuevoEstado = viviendaActiva.averiasHabilitadas === false;
    const res = await toggleAveriasVivienda(viviendaActiva.id, nuevoEstado);
    setCambiandoAverias(false);
    setMsgContrato(res.mensaje);
  };

  const handleGuardarAvisoImpago = async () => {
    if (!viviendaActiva) return;
    setGuardandoImpago(true);
    const res = await guardarConfigAvisoImpago(viviendaActiva.id, {
      emailsImpagoIaActivos: emailsImpagoActivo,
      plantillaAvisoImpago: plantillaImpago,
    });
    setGuardandoImpago(false);
    setMsgContrato(res.mensaje);
  };

  const handleRegenerarAvisoIa = async () => {
    if (!viviendaActiva) return;
    setGenerandoIaImpago(true);
    try {
      const ciclo = calcularCicloPagoMensual({
        diaPagoMes: viviendaActiva.diaPagoMes,
        rangoPagoFin: viviendaActiva.rangoPagoFin,
      });
      const nombresInquilinos =
        viviendaActiva.inquilinos && viviendaActiva.inquilinos.length > 0
          ? viviendaActiva.inquilinos.map((i) => i.nombre).join(" y ")
          : viviendaActiva.inquilinoNombre;
      const res = await fetch("/api/ia/aviso-impago", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inquilinoNombre: nombresInquilinos,
          propietarioNombre: usuario?.nombre || viviendaActiva.propietarioNombre,
          viviendaDireccion: viviendaActiva.direccion,
          periodoMes: ciclo.periodoMesLabel,
          importeEur: viviendaActiva.rentaBaseEur,
          fechaLimitePago: ciclo.fechaLimitePago,
          tono: "cordial",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.texto) {
        setPlantillaImpago(String(data.texto));
        mostrarToast(
          data.fuente === "gemini"
            ? "Aviso cordial redactado con IA con los datos del piso. Revísalo y pulsa Guardar."
            : "Cargado aviso legal estándar LAU auto-rellenado."
        );
      }
    } finally {
      setGenerandoIaImpago(false);
    }
  };

  const handleDescargarHistoricoPdf = async () => {
    if (!viviendaActiva) return;
    setDescargandoPdfHist(true);
    try {
      const res = await fetch("/api/pdf/historico-averias", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          viviendaDireccion: viviendaActiva.direccion,
          viviendaMunicipio: viviendaActiva.municipio,
          codigoContrato: viviendaActiva.codigoVinculacion,
          fechaInicioContrato: viviendaActiva.fechaInicio,
          propietarioNombre: usuario?.nombre || viviendaActiva.propietarioNombre,
          inquilinoNombre: viviendaActiva.inquilinoNombre,
          inquilinos:
            viviendaActiva.inquilinos && viviendaActiva.inquilinos.length > 0
              ? viviendaActiva.inquilinos.map((i) => ({
                  nombre: i.nombre,
                  email: i.email,
                }))
              : [
                  {
                    nombre: viviendaActiva.inquilinoNombre,
                    email: viviendaActiva.inquilinoEmail,
                  },
                ],
          incidencias: viviendaActiva.incidencias.map((inc) => {
            const plazo = calcularPlazo15Dias(inc);
            return {
              titulo: inc.titulo,
              descripcion: inc.descripcion,
              fechaReporte: inc.fechaReporte,
              urgencia: inc.urgencia,
              estado: inc.estado,
              estadoEtiqueta:
                inc.estado === "denegada_no_conforme"
                  ? "Denegada Casero · No conforme inquilino"
                  : inc.estado === "resuelta_conforme"
                  ? `Resuelta · Conforme (${inc.conformidadInquilinoFecha || ""})`
                  : inc.estado === "descuento_aplicado"
                  ? "Descuento aplicado en renta (Art. 21 LAU)"
                  : inc.estado === "denegada"
                  ? "Denegada por propietario"
                  : inc.estado === "aprobada_tecnico"
                  ? "Técnico asignado"
                  : inc.estado === "aprobada_presupuesto"
                  ? "Presupuesto aprobado"
                  : "Pendiente de respuesta",
              noConformeInquilinoEn: inc.noConformeInquilinoFecha,
              fechaTecnicoAsignado: inc.fechaTecnicoAsignadoIso,
              diasTranscurridos: plazo.diasTranscurridos,
              responsableIa: inc.responsableIa,
              articuloLau: inc.articuloLau,
              dictamenIa: inc.dictamenIa,
              guiaEmergencia: inc.guiaEmergencia,
              presupuestoInquilinoEur: inc.presupuestoInquilinoEur,
              notaPresupuestoInquilino: inc.notaPresupuestoInquilino,
              facturaDescuentoEur: inc.facturaDescuentoEur,
              respuestaPropietario: inc.respuestaPropietario,
              motivoDenegacion: inc.motivoDenegacion,
              conformidadInquilinoEn: inc.conformidadInquilinoFecha,
              fotos: inc.fotos,
            };
          }),
          formato: "base64",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.pdfBase64) {
        descargarPdfBase64(
          String(data.pdfBase64),
          String(
            data.filename ||
              `Historico_Averias_${viviendaActiva.codigoVinculacion}.pdf`
          )
        );
        mostrarToast("Histórico completo de averías descargado en PDF.");
      } else {
        mostrarToast(
          data.error || "No se pudo generar el PDF del histórico en este momento."
        );
      }
    } catch {
      mostrarToast("Error de conexión al generar el PDF del histórico.");
    } finally {
      setDescargandoPdfHist(false);
    }
  };

  const handleGuardarPasaportePagos = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!viviendaActiva) return;
    const puntuales = Number(pasaportePuntualesInput);
    const total = Number(pasaporteTotalInput);
    if (
      !Number.isInteger(puntuales) ||
      !Number.isInteger(total) ||
      puntuales < 0 ||
      total < 0 ||
      puntuales > total
    ) {
      setMsgContrato(
        "Introduce números enteros positivos y asegúrate de que los meses puntuales no superen el total de meses."
      );
      return;
    }
    setGuardandoPasaportePagos(true);
    const res = await editarPagosPuntualesPasaporte(
      viviendaActiva.id,
      puntuales,
      total
    );
    setGuardandoPasaportePagos(false);
    setMsgContrato(res.mensaje);
  };

  const handleRestablecerPasaportePagos = async () => {
    if (!viviendaActiva) return;
    setGuardandoPasaportePagos(true);
    const res = await editarPagosPuntualesPasaporte(
      viviendaActiva.id,
      null,
      null
    );
    setGuardandoPasaportePagos(false);
    setMsgContrato(res.mensaje);
  };

  const handleRellenarTodosPuntuales = () => {
    if (!viviendaActiva) return;
    const refHoy = hoyIso || new Date().toISOString().slice(0, 10);
    const [ay, am] = refHoy.split("-").map(Number);
    const [iy, im] = (viviendaActiva.fechaInicio || refHoy)
      .split("-")
      .map(Number);
    const mesesTranscurridos = Math.max(1, (ay - iy) * 12 + (am - im) + 1);
    const rentasRealCount = viviendaActiva.movimientos.filter(
      (m) => m.tipo === "renta"
    ).length;
    const sugerido = Math.max(mesesTranscurridos, rentasRealCount, 1);
    setPasaportePuntualesInput(String(sugerido));
    setPasaporteTotalInput(String(sugerido));
  };

  return (
    <AppShell>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12 space-y-6 animate-enter">
        {/* Cabecera */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2">
            <h1 className="font-editorial text-3xl sm:text-4xl text-primary font-normal">
              Panel del Propietario
            </h1>
            {viviendas.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                {viviendas.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => seleccionarVivienda(v.id)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
                      v.id === viviendaActiva?.id
                        ? "bg-primary text-on-primary"
                        : "bg-surface-container-low text-on-surface-variant hover:bg-surface-container"
                    }`}
                  >
                    {v.alias}
                    {v.estadoContrato === "finalizado" ? " (Finalizado)" : ""}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="inline-flex flex-wrap bg-surface-container-low p-1 rounded-xl border border-outline-variant/40 self-start md:self-auto">
            {viviendaActiva && (
              <>
                <button
                  type="button"
                  onClick={() => setTab("pendientes")}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
                    tab === "pendientes"
                      ? "bg-primary text-on-primary shadow-xs"
                      : "text-on-surface-variant hover:text-primary"
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  Expedientes ({pendientes.length})
                </button>
                <button
                  type="button"
                  onClick={() => setTab("historico")}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
                    tab === "historico"
                      ? "bg-primary text-on-primary shadow-xs"
                      : "text-on-surface-variant hover:text-primary"
                  }`}
                >
                  <History className="w-3.5 h-3.5" />
                  Histórico ({historico.length})
                </button>
                <button
                  type="button"
                  onClick={() => setTab("contrato")}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
                    tab === "contrato"
                      ? "bg-primary text-on-primary shadow-xs"
                      : "text-on-surface-variant hover:text-primary"
                  }`}
                >
                  <TrendingUp className="w-3.5 h-3.5" />
                  Renta y Cierre
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setTab("nuevo")}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
                tab === "nuevo"
                  ? "bg-secondary text-on-secondary shadow-xs"
                  : "text-on-surface-variant hover:text-primary"
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              Nuevo Piso
            </button>
          </div>
        </div>

        {/* Avisos legales previos (plazos LAU) */}
        {viviendaActiva && tab !== "nuevo" && avisosLegales.length > 0 && (
          <div className="space-y-2.5">
            {avisosLegales.map((aviso) => (
              <div
                key={aviso.id}
                className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
                  aviso.severidad === "urgent"
                    ? "bg-red-50 border-red-200 text-red-950"
                    : aviso.severidad === "warning"
                    ? "bg-amber-50 border-amber-200 text-amber-950"
                    : "bg-sky-50 border-sky-200 text-sky-950"
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <strong className="block">{aviso.titulo}</strong>
                    <p className="mt-0.5 leading-relaxed">{aviso.mensaje}</p>
                  </div>
                </div>
                {tab !== "contrato" && (
                  <button
                    type="button"
                    onClick={() => setTab("contrato")}
                    className="btn-press shrink-0 px-3.5 py-2 rounded-xl bg-white/80 hover:bg-white text-primary font-bold border border-black/10"
                  >
                    Ir a Renta y Cierre
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Estado vacío elegante si es un propietario nuevo sin pisos aún */}
        {!viviendaActiva && tab !== "nuevo" && (
          <div className="bg-surface-container-lowest rounded-2xl overflow-hidden border border-outline-variant/40 shadow-sm grid grid-cols-1 md:grid-cols-12">
            <div className="md:col-span-5 h-56 md:h-auto">
              <img
                src="/images/llaves-contrato.jpg"
                alt="Añade tu primera vivienda"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="md:col-span-7 p-8 space-y-4 flex flex-col justify-center">
              <span className="text-xs font-bold uppercase tracking-widest text-secondary">
                Cuenta nueva · Gratis para 1 vivienda
              </span>
              <h2 className="font-editorial text-3xl text-primary font-normal">
                Añade tu primera vivienda en 1 minuto
              </h2>
              <p className="text-sm text-on-surface-variant leading-relaxed">
                Sube una foto del piso, indica la renta y fecha de inicio del
                contrato y te generaremos un enlace de <strong>WhatsApp</strong>{" "}
                para que tu inquilino se vincule con el código ya rellenado.
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setTab("nuevo")}
                  className="btn-press px-6 py-3 rounded-xl bg-primary text-on-primary text-xs font-bold inline-flex items-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  Dar de alta mi primera vivienda
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Barra destacada con Código + WhatsApp + Compartir gestión + Borrar piso */}
        {viviendaActiva && tab !== "nuevo" && (
          <div className="bg-surface-container-lowest rounded-2xl p-4 sm:p-5 border border-outline-variant/50 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <img
                src={viviendaActiva.imagenUrl}
                alt={viviendaActiva.alias}
                className="w-14 h-14 rounded-xl object-cover shrink-0 border border-outline-variant/40"
              />
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-secondary block">
                  Código del piso para tu inquilino
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-base font-bold text-primary">
                    {viviendaActiva.codigoVinculacion}
                  </span>
                  <span className="text-xs text-on-surface-variant">
                    · {viviendaActiva.rentaBaseEur.toFixed(2)} €/mes ·{" "}
                    {formatearDiaPago(
                      viviendaActiva.diaPagoMes,
                      viviendaActiva.rangoPagoFin
                    )}{" "}
                    · Inicio {viviendaActiva.fechaInicio}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 mt-1.5">
                  {viviendaActiva.estadoInicialValidadoInquilino ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 text-[11px] font-bold">
                      <CheckCircle2 className="w-3 h-3" />
                      Estado inicial: Validado
                      {viviendaActiva.estadoInicialValidadoFecha
                        ? ` (${viviendaActiva.estadoInicialValidadoFecha})`
                        : ""}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-surface-container text-outline text-[11px] font-semibold">
                      Estado inicial: Pendiente de validar por inquilino
                    </span>
                  )}
                  {viviendaActiva.averiasHabilitadas === false && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-bold">
                      Averías ocultas al inquilino (PRO)
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <a
                href={generarWhatsappUrl(
                  viviendaActiva.codigoVinculacion,
                  viviendaActiva.alias
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-press px-3.5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <MessageCircle className="w-4 h-4" />
                WhatsApp
              </a>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(
                    generarUrlInvitacion(viviendaActiva.codigoVinculacion)
                  );
                  setEnlaceCopiado(true);
                  setTimeout(() => setEnlaceCopiado(false), 2000);
                }}
                className="btn-press px-3 py-2.5 rounded-xl bg-surface-container text-primary text-xs font-semibold inline-flex items-center gap-1.5"
              >
                {enlaceCopiado ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-secondary" />
                    Copiado
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Enlace
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setModalCompartir(true);
                  setMsgCompartir(null);
                }}
                className="btn-press px-3.5 py-2.5 rounded-xl bg-secondary-container/80 hover:bg-secondary-container text-on-secondary-container text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Share2 className="w-3.5 h-3.5" />
                Compartir gestión
              </button>
            </div>
          </div>
        )}

        {/* Bloque directo de emails de inquilinos vinculados (visibles y editables) */}
        {viviendaActiva && tab !== "nuevo" && (
          <div className="bg-surface-container-lowest rounded-2xl p-4 sm:p-5 border border-outline-variant/40 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-primary">
                <Mail className="w-4 h-4 text-secondary" />
                Emails de los inquilinos vinculados
              </div>
              <span className="text-[11px] text-outline">
                Usados para comunicados legales, PDFs y avisos de impago
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {(viviendaActiva.emailsInquilinos &&
              viviendaActiva.emailsInquilinos.length > 0
                ? viviendaActiva.emailsInquilinos
                : viviendaActiva.inquilinoEmail
                ? [viviendaActiva.inquilinoEmail]
                : []
              ).length === 0 ? (
                <span className="text-xs text-outline italic">
                  Sin email registrado aún. Añade el correo de tu inquilino
                  aquí:
                </span>
              ) : (
                (viviendaActiva.emailsInquilinos &&
                viviendaActiva.emailsInquilinos.length > 0
                  ? viviendaActiva.emailsInquilinos
                  : [viviendaActiva.inquilinoEmail]
                ).map((em) => (
                  <span
                    key={em}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container-low border border-outline-variant/50 text-xs font-semibold text-primary"
                  >
                    {em}
                    <button
                      type="button"
                      disabled={guardandoEmailsInq}
                      onClick={async () => {
                        setGuardandoEmailsInq(true);
                        const actuales =
                          viviendaActiva.emailsInquilinos &&
                          viviendaActiva.emailsInquilinos.length > 0
                            ? viviendaActiva.emailsInquilinos
                            : viviendaActiva.inquilinoEmail
                            ? [viviendaActiva.inquilinoEmail]
                            : [];
                        await actualizarEmailsInquilinos(
                          viviendaActiva.id,
                          actuales.filter((x) => x !== em)
                        );
                        setGuardandoEmailsInq(false);
                      }}
                      aria-label={`Quitar ${em}`}
                      className="text-outline hover:text-red-700"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))
              )}
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const limpio = nuevoEmailInqDirecto.trim().toLowerCase();
                if (!limpio || !limpio.includes("@")) return;
                setGuardandoEmailsInq(true);
                const actuales =
                  viviendaActiva.emailsInquilinos &&
                  viviendaActiva.emailsInquilinos.length > 0
                    ? viviendaActiva.emailsInquilinos
                    : viviendaActiva.inquilinoEmail
                    ? [viviendaActiva.inquilinoEmail]
                    : [];
                await actualizarEmailsInquilinos(viviendaActiva.id, [
                  ...actuales,
                  limpio,
                ]);
                setNuevoEmailInqDirecto("");
                setGuardandoEmailsInq(false);
              }}
              className="flex flex-col sm:flex-row gap-2"
            >
              <input
                type="email"
                value={nuevoEmailInqDirecto}
                onChange={(e) => setNuevoEmailInqDirecto(e.target.value)}
                placeholder="Añadir email de inquilino (ej. inquilino@correo.es)"
                className="flex-1 px-3.5 py-2 rounded-xl bg-surface-container-low text-xs text-primary border border-outline-variant/40"
              />
              <button
                type="submit"
                disabled={guardandoEmailsInq || !nuevoEmailInqDirecto.trim()}
                className="btn-press px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold disabled:opacity-50"
              >
                {guardandoEmailsInq ? "Guardando..." : "Añadir email"}
              </button>
            </form>
          </div>
        )}

        {/* SUBMENÚ 1: EXPEDIENTES PENDIENTES */}
        {viviendaActiva && tab === "pendientes" && (
          <div className="space-y-4">
            {pendientes.length === 0 ? (
              <div className="bg-surface-container-lowest rounded-2xl p-10 text-center border border-outline-variant/40 space-y-2">
                <CheckCircle2 className="w-8 h-8 text-secondary mx-auto" />
                <p className="font-editorial text-2xl text-primary">
                  Sin expedientes pendientes en {viviendaActiva.alias}
                </p>
                <p className="text-xs text-on-surface-variant">
                  Cuando tu inquilino reporte una avería aparecerá aquí para
                  aprobar presupuesto, mandar técnico o denegar.
                </p>
              </div>
            ) : (
              pendientes.map((inc) => {
                const plazo = calcularPlazo15Dias(inc);
                return (
                <article
                  key={inc.id}
                  className="bg-surface-container-lowest rounded-2xl p-6 border-2 border-amber-200 shadow-xs space-y-5"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-bold uppercase">
                        {inc.articuloLau} · {plazo.etiquetaContador}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-surface-container text-primary text-[11px] font-bold uppercase">
                        Urgencia: {inc.urgencia}
                      </span>
                      <span className="text-xs text-outline">
                        Reportada: {inc.fechaReporte}
                      </span>
                    </div>
                    <h2 className="font-editorial text-2xl text-primary mt-1.5">
                      {inc.titulo}
                    </h2>
                    <p className="text-sm text-on-surface-variant mt-1">
                      {inc.descripcion}
                    </p>
                  </div>

                  {/* Análisis completo de la IA siempre visible para el propietario */}
                  <div className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/40 text-xs space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-bold text-primary">
                        <Scale className="w-4 h-4 text-secondary" />
                        Análisis IA ({inc.articuloLau})
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-[11px] font-bold uppercase">
                        Responsable estimado: {inc.responsableIa}
                      </span>
                    </div>
                    <p className="text-on-surface-variant leading-relaxed">
                      {inc.dictamenIa}
                    </p>
                    {inc.guiaEmergencia && (
                      <p className="text-primary">
                        <strong>Guía de emergencia:</strong>{" "}
                        {inc.guiaEmergencia}
                      </p>
                    )}
                  </div>

                  {inc.fotos.length > 0 && (
                    <div className="flex flex-wrap gap-3">
                      {inc.fotos.map((src, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setFotoAmpliada(src)}
                          className="relative group rounded-xl overflow-hidden border border-outline-variant focus:outline-none"
                          title="Pulsa para ampliar la foto"
                        >
                          <img
                            src={src}
                            alt={`Foto ${idx + 1}`}
                            className="w-28 h-20 object-cover"
                          />
                          <span className="absolute bottom-1 right-1 p-1 rounded-md bg-black/65 text-white">
                            <ZoomIn className="w-3.5 h-3.5" />
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {inc.presupuestoInquilinoEur && (
                    <div className="p-4 rounded-xl bg-surface-container-low flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div>
                        <strong className="text-primary block">
                          Presupuesto propuesto por el inquilino:
                        </strong>
                        <span className="text-on-surface-variant">
                          {inc.notaPresupuestoInquilino || "Presupuesto adjunto"}
                        </span>
                      </div>
                      <span className="font-editorial text-2xl text-primary whitespace-nowrap">
                        {inc.presupuestoInquilinoEur.toFixed(2)} €
                      </span>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2.5 pt-2 border-t border-outline-variant/40">
                    {inc.presupuestoInquilinoEur && (
                      <button
                        type="button"
                        onClick={() => aprobarPresupuestoInquilino(inc.id)}
                        className="btn-press px-4 py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-emerald-800"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Aprobar presupuesto ({inc.presupuestoInquilinoEur} €)
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        setAccionAbierta((prev) => ({
                          ...prev,
                          [inc.id]:
                            prev[inc.id] === "tecnico" ? null : "tecnico",
                        }))
                      }
                      className="btn-press px-4 py-2.5 rounded-xl bg-primary text-on-primary text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Wrench className="w-4 h-4" />
                      Aprobar y mandar técnico propio
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setAccionAbierta((prev) => ({
                          ...prev,
                          [inc.id]:
                            prev[inc.id] === "denegar" ? null : "denegar",
                        }))
                      }
                      className="btn-press px-4 py-2.5 rounded-xl bg-red-50 text-red-800 border border-red-200 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-red-100"
                    >
                      <XCircle className="w-4 h-4" />
                      Denegar
                    </button>
                  </div>

                  {accionAbierta[inc.id] === "tecnico" && (
                    <div className="p-4 rounded-xl bg-surface-container-low flex flex-col sm:flex-row gap-2 animate-enter">
                      <input
                        type="text"
                        value={
                          textoTecnico[inc.id] ??
                          "Envío a mi técnico mañana entre 10:00 y 12:00."
                        }
                        onChange={(e) =>
                          setTextoTecnico((prev) => ({
                            ...prev,
                            [inc.id]: e.target.value,
                          }))
                        }
                        className="flex-1 px-3.5 py-2.5 rounded-xl bg-surface-container-lowest text-xs text-primary"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          aprobarEnviarTecnico(
                            inc.id,
                            textoTecnico[inc.id] ??
                              "Envío a mi técnico mañana entre 10:00 y 12:00."
                          );
                          setAccionAbierta((prev) => ({
                            ...prev,
                            [inc.id]: null,
                          }));
                        }}
                        className="btn-press px-4 py-2.5 rounded-xl bg-secondary text-on-secondary text-xs font-bold"
                      >
                        Confirmar técnico
                      </button>
                    </div>
                  )}

                  {accionAbierta[inc.id] === "denegar" && (
                    <div className="p-4 rounded-xl bg-red-50 flex flex-col sm:flex-row gap-2 animate-enter">
                      <input
                        type="text"
                        value={
                          textoDenegar[inc.id] ??
                          "Pequeña reparación por desgaste ordinario (Art. 21.4 LAU)."
                        }
                        onChange={(e) =>
                          setTextoDenegar((prev) => ({
                            ...prev,
                            [inc.id]: e.target.value,
                          }))
                        }
                        className="flex-1 px-3.5 py-2.5 rounded-xl bg-white text-xs text-primary border border-red-200"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          denegarIncidenciaPropietario(
                            inc.id,
                            textoDenegar[inc.id] ??
                              "Pequeña reparación por desgaste ordinario (Art. 21.4 LAU)."
                          );
                          setAccionAbierta((prev) => ({
                            ...prev,
                            [inc.id]: null,
                          }));
                        }}
                        className="btn-press px-4 py-2.5 rounded-xl bg-error text-white text-xs font-bold"
                      >
                        Confirmar denegación
                      </button>
                    </div>
                  )}
                </article>
                );
              })
            )}
          </div>
        )}

        {/* SUBMENÚ 2: HISTÓRICO */}
        {viviendaActiva && tab === "historico" && (
          <div className="space-y-4">
            {viviendaActiva.incidencias.length > 0 && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-surface-container-lowest border border-outline-variant/40">
                <div className="text-xs text-on-surface-variant">
                  <strong className="text-primary block">
                    Dossier probatorio de averías (PDF)
                  </strong>
                  Descarga el histórico completo de esta vivienda con todas las
                  averías, fechas, estados, resoluciones, presupuestos y
                  análisis de la IA.
                </div>
                <button
                  type="button"
                  disabled={descargandoPdfHist}
                  onClick={handleDescargarHistoricoPdf}
                  className="btn-press shrink-0 px-4 py-2.5 rounded-xl bg-primary text-on-primary text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                >
                  <FileDown className="w-4 h-4" />
                  {descargandoPdfHist
                    ? "Generando PDF..."
                    : "Descargar histórico completo en PDF"}
                </button>
              </div>
            )}

            {historico.length === 0 ? (
              <div className="bg-surface-container-lowest rounded-2xl p-8 text-center border border-outline-variant/40 text-sm text-on-surface-variant">
                Aún no hay expedientes en el histórico de esta vivienda.
              </div>
            ) : (
              historico.map((inc) => (
                <div
                  key={inc.id}
                  className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/40 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="px-2 py-0.5 rounded-full bg-surface-container text-primary font-bold uppercase">
                          {inc.articuloLau} · IA: {inc.responsableIa}
                        </span>
                        <span className="text-outline">{inc.fechaReporte}</span>
                      </div>
                      <h3 className="font-editorial text-xl text-primary">
                        {inc.titulo}
                      </h3>
                      <p className="text-xs text-on-surface-variant">
                        {inc.respuestaPropietario ||
                          inc.motivoDenegacion ||
                          inc.dictamenIa}
                      </p>
                    </div>
                    <div className="shrink-0">
                      {inc.estado === "resuelta_conforme" && (
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 text-xs font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Conformidad inquilino ({inc.conformidadInquilinoFecha})
                        </span>
                      )}
                      {inc.estado === "descuento_aplicado" && (
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 text-xs font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Descuento aplicado ({inc.facturaDescuentoEur ?? "—"} €)
                        </span>
                      )}
                      {(inc.estado === "aprobada_presupuesto" ||
                        inc.estado === "aprobada_tecnico") && (
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-sky-100 text-sky-900 text-xs font-bold">
                          <Clock className="w-3.5 h-3.5" />
                          Esperando conformidad del inquilino
                        </span>
                      )}
                      {inc.estado === "denegada" && (
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-red-100 text-red-900 text-xs font-bold">
                          <XCircle className="w-3.5 h-3.5" />
                          Denegada por casero
                        </span>
                      )}
                      {inc.estado === "denegada_no_conforme" && (
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-red-100 text-red-900 text-xs font-bold">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Denegada Casero · No conforme inquilino
                          {inc.noConformeInquilinoFecha
                            ? ` (${inc.noConformeInquilinoFecha})`
                            : ""}
                        </span>
                      )}
                    </div>
                  </div>

                  {inc.fotos.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {inc.fotos.map((src, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setFotoAmpliada(src)}
                          className="relative rounded-lg overflow-hidden border border-outline-variant"
                          title="Pulsa para ampliar"
                        >
                          <img
                            src={src}
                            alt={`Foto histórico ${idx + 1}`}
                            className="w-20 h-14 object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* SUBMENÚ 3: RENTA, EDICIÓN MANUAL, FIN DE CONTRATO Y BORRAR PISO */}
        {viviendaActiva && tab === "contrato" && (
          <div className="space-y-6 animate-enter">
            {msgContrato && (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 font-semibold flex items-center justify-between gap-3">
                <span>{msgContrato}</span>
                <button
                  type="button"
                  onClick={() => setMsgContrato(null)}
                  className="underline shrink-0"
                >
                  Cerrar
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* 1. Actualización anual legal (siempre disponible con aviso legal no bloqueante + mes efecto + PDF PRO) */}
              <div className="bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/40 space-y-4">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-secondary">
                  <TrendingUp className="w-4 h-4" />
                  Actualización anual legal del alquiler
                </div>

                {evalRentaLegal && (
                  <div
                    className={`p-3.5 rounded-xl text-xs leading-relaxed border ${
                      evalRentaLegal.esMomentoLegalOptimo
                        ? "bg-emerald-50 border-emerald-200 text-emerald-950"
                        : evalRentaLegal.enVentanaAvisoPrevio
                        ? "bg-sky-50 border-sky-200 text-sky-950"
                        : "bg-amber-50 border-amber-200 text-amber-950"
                    }`}
                  >
                    <strong className="block mb-0.5">
                      {evalRentaLegal.esMomentoLegalOptimo
                        ? "Anualidad cumplida: actualización permitida"
                        : evalRentaLegal.enVentanaAvisoPrevio
                        ? `Preaviso legal activo (aniversario el ${formatearFechaEs(
                            evalRentaLegal.proximaFechaElegible
                          )})`
                        : `Aviso legal: la anualidad corresponde el ${formatearFechaEs(
                            evalRentaLegal.proximaFechaElegible
                          )}`}
                    </strong>
                    {evalRentaLegal.motivo}
                  </div>
                )}

                {viviendaActiva.rentaProgramadaEur &&
                  viviendaActiva.mesEfectoRenta && (
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950">
                      <strong>Próxima renta programada:</strong>{" "}
                      {viviendaActiva.rentaProgramadaEur.toFixed(2)} €/mes a
                      partir de <strong>{viviendaActiva.mesEfectoRenta}</strong>
                      .
                    </div>
                  )}

                {calcAnual && (
                  <div className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/40 space-y-1 text-xs">
                    <div className="flex justify-between items-baseline">
                      <span className="font-semibold text-primary">
                        Nueva renta máxima legal (RDL 29/2026)
                      </span>
                      <span className="font-editorial text-2xl text-primary">
                        {calcAnual.rentaNuevaEur.toFixed(2)} €
                      </span>
                    </div>
                    <p className="text-on-surface-variant">
                      +{calcAnual.subidaPermitidaPct} % (+
                      {calcAnual.incrementoMensualEur.toFixed(2)} €/mes) · Base
                      actual: {viviendaActiva.rentaBaseEur.toFixed(2)} €/mes
                    </p>
                  </div>
                )}

                <div className="space-y-1 text-xs">
                  <label className="font-semibold text-primary">
                    Mes desde el que aplicará en los recibos
                  </label>
                  <input
                    type="month"
                    value={mesEfectoRenta}
                    onChange={(e) => setMesEfectoRenta(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low text-sm text-primary"
                  />
                  <p className="text-[11px] text-outline">
                    Por defecto el mes siguiente al aviso. El recibo del mes en
                    curso no se altera.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={viviendaActiva.estadoContrato === "finalizado"}
                  onClick={() => setModalConfirmarRenta(true)}
                  className="btn-press w-full py-3 rounded-xl bg-primary text-on-primary text-xs font-bold disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  Registrar actualización anual de renta
                </button>

                {/* Comunicado formal PDF + Email (PRO) */}
                <div className="pt-3 border-t border-outline-variant/30 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-primary inline-flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-secondary" />
                      Comunicado legal en PDF al inquilino
                    </span>
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-extrabold uppercase">
                      PRO
                    </span>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-on-surface-variant cursor-pointer">
                    <input
                      type="checkbox"
                      checked={enviarEmailRenta}
                      onChange={(e) => setEnviarEmailRenta(e.target.checked)}
                    />
                    Enviar también por email a{" "}
                    <strong className="text-primary">
                      {viviendaActiva.inquilinoEmail || "inquilino (sin email)"}
                    </strong>
                  </label>

                  {usuario?.esPro ? (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={enviandoComRenta}
                        onClick={handleEnviarComunicadoRentaPro}
                        className="btn-press flex-1 py-2.5 px-3.5 rounded-xl bg-secondary text-on-secondary text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        {enviandoComRenta
                          ? "Generando PDF..."
                          : "Generar PDF y enviar comunicado"}
                      </button>
                      {ultimoPdfRenta && (
                        <button
                          type="button"
                          onClick={() =>
                            descargarPdfBase64(
                              ultimoPdfRenta.base64,
                              ultimoPdfRenta.filename
                            )
                          }
                          className="btn-press px-3 py-2.5 rounded-xl bg-surface-container text-primary text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <Download className="w-3.5 h-3.5" />
                          PDF
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-[11px] text-amber-950 flex items-center justify-between gap-2">
                      <span>
                        Genera el PDF oficial y envíalo al email del inquilino
                        con el Plan PRO.
                      </span>
                      {!enAppAndroid && (
                        <Link
                          href="/planes"
                          className="font-bold text-primary underline shrink-0"
                        >
                          Ver PRO
                        </Link>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* 2. Edición manual de renta y días de pago (SIEMPRE DISPONIBLE con aviso legal) */}
              <form
                onSubmit={handleGuardarRentaManual}
                className="bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/40 space-y-4"
              >
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
                  <Edit3 className="w-4 h-4 text-secondary" />
                  Editar renta y días de pago manualmente
                </div>

                <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-950 leading-relaxed flex items-start gap-2">
                  <Info className="w-4 h-4 shrink-0 mt-0.5 text-sky-700" />
                  <div>
                    <strong className="block">
                      Aviso legal (Art. 18 LAU):
                    </strong>
                    Esta edición sirve para <strong>corregir errores</strong> o
                    reflejar un acuerdo pactado. Recuerda que por ley la renta
                    solo puede subirse <strong>una vez al año</strong> al
                    cumplirse la anualidad del contrato, con preaviso de 1 mes y
                    respetando el tope legal vigente.
                  </div>
                </div>

                <div className="space-y-3 text-xs">
                  <div className="space-y-1">
                    <label className="font-semibold text-primary">
                      Renta mensual actual (€)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      required
                      value={rentaManual}
                      onChange={(e) => setRentaManual(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low text-sm text-primary"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="font-semibold text-primary">
                        Día de pago (del 1 al 28)
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="28"
                        required
                        value={diaPagoManual}
                        onChange={(e) => setDiaPagoManual(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low text-sm text-primary"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-semibold text-primary">
                        Hasta día (opcional)
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="28"
                        placeholder="Ej. 5"
                        value={rangoFinManual}
                        onChange={(e) => setRangoFinManual(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low text-sm text-primary"
                      />
                    </div>
                  </div>
                  <p className="text-[11px] text-outline">
                    Ejemplo: si el pago es «del día 1 al 5», pon 1 y 5. Si es un
                    día fijo, deja «Hasta día» vacío.
                  </p>

                  <div className="space-y-1 pt-1">
                    <label className="font-semibold text-primary">
                      Fecha de inicio del contrato
                    </label>
                    <input
                      type="date"
                      required
                      value={fechaInicioManual}
                      onChange={(e) => setFechaInicioManual(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low text-sm text-primary"
                    />
                    <p className="text-[11px] text-outline">
                      Si pones una fecha pasada, los meses anteriores quedarán
                      como pagados (histórico inicial) y solo quedará pendiente
                      el mes en curso.
                    </p>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={guardandoRentaManual}
                  className="btn-press w-full py-3 rounded-xl bg-primary text-on-primary text-xs font-bold disabled:opacity-50"
                >
                  {guardandoRentaManual
                    ? "Guardando cambios..."
                    : "Guardar renta, fechas y días de pago"}
                </button>
              </form>

              {/* 3. Finalizar arrendamiento + Documento PDF y envío por email (PRO) */}
              <div className="bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/40 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-error">
                    <Flag className="w-4 h-4" />
                    Finalizar arrendamiento y liquidación de fianza
                  </div>
                  <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-extrabold uppercase">
                    PDF PRO
                  </span>
                </div>

                {viviendaActiva.estadoContrato === "finalizado" ? (
                  <div className="p-4 rounded-xl bg-surface-container-low text-xs space-y-2">
                    <strong className="text-primary block">
                      Contrato finalizado el {viviendaActiva.fechaFinalizacion}
                    </strong>
                    <p className="text-on-surface-variant">
                      {viviendaActiva.notaCierreFianza}
                    </p>
                    {viviendaActiva.autorizaCompartirTelefono && (
                      <p className="text-secondary font-semibold">
                        Teléfono de referencia autorizado en el Pasaporte del
                        inquilino.
                      </p>
                    )}
                    {ultimoPdfCierre && (
                      <button
                        type="button"
                        onClick={() =>
                          descargarPdfBase64(
                            ultimoPdfCierre.base64,
                            ultimoPdfCierre.filename
                          )
                        }
                        className="btn-press mt-2 px-3.5 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Descargar documento de fin de contrato (PDF)
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3 text-xs">
                    <label className="flex items-center gap-2 cursor-pointer text-primary font-medium">
                      <input
                        type="checkbox"
                        checked={fianzaCompleta}
                        onChange={(e) => setFianzaCompleta(e.target.checked)}
                      />
                      Devolución íntegra de la fianza ({viviendaActiva.fianzaEur}{" "}
                      €)
                    </label>

                    {!fianzaCompleta && (
                      <div className="space-y-1">
                        <label className="font-semibold text-primary">
                          Importe de fianza a devolver (€)
                        </label>
                        <input
                          type="number"
                          min="0"
                          max={viviendaActiva.fianzaEur}
                          value={importeDevolver}
                          onChange={(e) => setImporteDevolver(e.target.value)}
                          className="w-full px-3.5 py-2 rounded-xl bg-surface-container-low text-xs text-primary"
                        />
                      </div>
                    )}

                    <input
                      type="text"
                      value={notaCierre}
                      onChange={(e) => setNotaCierre(e.target.value)}
                      placeholder="Nota breve de entrega de llaves y fianza"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low text-xs text-primary"
                    />

                    <input
                      type="text"
                      value={estadoSuministros}
                      onChange={(e) => setEstadoSuministros(e.target.value)}
                      placeholder="Estado de suministros (luz, agua, gas)"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low text-xs text-primary"
                    />

                    <div className="p-3 rounded-xl bg-surface-container-low space-y-2">
                      <label className="flex items-start gap-2 cursor-pointer text-primary font-semibold">
                        <input
                          type="checkbox"
                          checked={autorizaTel}
                          onChange={(e) => setAutorizaTel(e.target.checked)}
                          className="mt-0.5"
                        />
                        <span>
                          Autorizo indicar en el Pasaporte del inquilino que
                          aceptaría dar referencias (sin mostrar mi teléfono)
                        </span>
                      </label>

                      {usuario?.esPro ? (
                        <div className="pt-2 border-t border-outline-variant/30 space-y-1.5">
                          <label className="flex items-center gap-2 cursor-pointer text-primary font-semibold">
                            <input
                              type="checkbox"
                              checked={generarPdfCierre}
                              onChange={(e) =>
                                setGenerarPdfCierre(e.target.checked)
                              }
                            />
                            Generar PDF oficial de fin de contrato para firma
                            (PRO)
                          </label>
                          <label className="flex items-center gap-2 cursor-pointer text-primary">
                            <input
                              type="checkbox"
                              checked={enviarEmailCierre}
                              onChange={(e) =>
                                setEnviarEmailCierre(e.target.checked)
                              }
                            />
                            Enviar PDF por email al inquilino (
                            {viviendaActiva.inquilinoEmail || "sin email"})
                          </label>
                        </div>
                      ) : (
                        <p className="text-[11px] text-amber-900 bg-amber-50 p-2 rounded-lg border border-amber-200">
                          Con <strong>Plan PRO</strong> puedes redactar y
                          descargar automáticamente el PDF de fin de contrato y
                          enviarlo por email al inquilino para firmar.
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setModalConfirmarCierre(true)}
                      className="btn-press w-full py-3 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-bold"
                    >
                      Dar por finalizado el arrendamiento
                    </button>
                  </div>
                )}
              </div>

              {/* 4. Borrar vivienda (solo si NO tiene contrato activo) */}
              <div className="bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/40 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-red-800">
                    <Trash2 className="w-4 h-4" />
                    Eliminar esta vivienda
                  </div>
                  <p className="text-xs text-on-surface-variant leading-relaxed">
                    Para proteger el historial legal y los recibos del
                    inquilino, solo puedes borrar una vivienda cuando{" "}
                    <strong className="text-primary">
                      no tiene ningún contrato activo
                    </strong>
                    .
                  </p>
                  {viviendaActiva.estadoContrato !== "finalizado" ? (
                    <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950">
                      <strong>Vivienda protegida:</strong> «
                      {viviendaActiva.alias}» tiene un contrato activo. Si
                      quieres eliminarla, primero debes{" "}
                      <strong>dar por finalizado el arrendamiento</strong> en el
                      recuadro contiguo.
                    </div>
                  ) : (
                    <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950">
                      El contrato de «{viviendaActiva.alias}» ya está
                      finalizado. Puedes eliminar esta vivienda de tu panel si
                      lo deseas.
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  disabled={viviendaActiva.estadoContrato !== "finalizado"}
                  onClick={() => setModalConfirmarBorrado(true)}
                  className="btn-press w-full py-3 rounded-xl bg-red-50 hover:bg-red-100 text-red-800 border border-red-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <Trash2 className="w-4 h-4" />
                  Eliminar vivienda «{viviendaActiva.alias}»
                </button>
              </div>

              {/* 5. Punto 6: Interruptor PRO para activar/desactivar expedientes y averías */}
              <div className="bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/40 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
                      <Wrench className="w-4 h-4 text-secondary" />
                      Expedientes y averías para el inquilino
                    </span>
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-extrabold uppercase">
                      PRO
                    </span>
                  </div>
                  <p className="text-xs text-on-surface-variant leading-relaxed">
                    Si prefieres gestionar las averías por teléfono o WhatsApp,
                    puedes ocultar por completo la sección de{" "}
                    <strong className="text-primary">Averías y Expedientes</strong>{" "}
                    al inquilino de «{viviendaActiva.alias}». No verá ningún
                    botón ni acceso a esa función.
                  </p>
                </div>

                {usuario?.esPro ? (
                  <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-surface-container-low">
                    <span className="text-xs font-semibold text-primary">
                      {viviendaActiva.averiasHabilitadas !== false
                        ? "Activado (el inquilino ve Averías)"
                        : "Desactivado (oculto al inquilino)"}
                    </span>
                    <button
                      type="button"
                      disabled={cambiandoAverias}
                      onClick={handleToggleAverias}
                      className={`btn-press px-4 py-2 rounded-xl text-xs font-bold ${
                        viviendaActiva.averiasHabilitadas !== false
                          ? "bg-primary text-on-primary"
                          : "bg-amber-200 text-amber-950"
                      }`}
                    >
                      {cambiandoAverias
                        ? "Guardando..."
                        : viviendaActiva.averiasHabilitadas !== false
                        ? "Desactivar"
                        : "Volver a activar"}
                    </button>
                  </div>
                ) : (
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-center justify-between gap-2">
                    <span>
                      Disponible con <strong>Plan PRO</strong>.
                    </span>
                    {!enAppAndroid && (
                      <Link
                        href="/planes"
                        className="font-bold text-primary underline shrink-0"
                      >
                        Ver PRO
                      </Link>
                    )}
                  </div>
                )}
              </div>

              {/* 6. Punto 7: Aviso automático por impago (IA + Email) — PRO */}
              <div className="bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/40 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
                    <Mail className="w-4 h-4 text-secondary" />
                    Aviso automático por impago (IA + Email)
                  </span>
                  <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-extrabold uppercase">
                    PRO
                  </span>
                </div>

                <p className="text-xs text-on-surface-variant leading-relaxed">
                  El día 1 se genera el recibo pendiente y, si pasa la fecha
                  límite de pago sin abono (por defecto día 5 o tu día final
                  configurado), se marca en <strong>rojo</strong> y se envía
                  automáticamente este aviso legal cordial por email a los
                  inquilinos vinculados (
                  <strong className="text-primary">
                    {(viviendaActiva.emailsInquilinos &&
                    viviendaActiva.emailsInquilinos.length > 0
                      ? viviendaActiva.emailsInquilinos.join(", ")
                      : viviendaActiva.inquilinoEmail) || "sin email aún"}
                  </strong>
                  ).
                </p>

                <label className="flex items-center gap-2 text-xs font-semibold text-primary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={emailsImpagoActivo}
                    disabled={!usuario?.esPro}
                    onChange={(e) => setEmailsImpagoActivo(e.target.checked)}
                  />
                  Enviar aviso automático por email al vencer el plazo de pago
                </label>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[11px] font-semibold text-outline">
                      Texto final listo para enviar (puedes editarlo libremente)
                    </label>
                    <button
                      type="button"
                      disabled={generandoIaImpago}
                      onClick={handleRegenerarAvisoIa}
                      className="text-[11px] font-bold text-secondary hover:text-primary inline-flex items-center gap-1"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {generandoIaImpago
                        ? "Redactando..."
                        : "Redactar versión cordial con IA"}
                    </button>
                  </div>
                  <textarea
                    rows={6}
                    value={plantillaImpago}
                    onChange={(e) => setPlantillaImpago(e.target.value)}
                    disabled={!usuario?.esPro}
                    className="w-full p-3 rounded-xl bg-surface-container-low text-xs text-primary border border-outline-variant/40 leading-relaxed disabled:opacity-70"
                  />
                  <p className="text-[11px] text-outline">
                    Variables automáticas admitidas:{" "}
                    <code>{"{{inquilino}}"}</code>,{" "}
                    <code>{"{{vivienda}}"}</code>, <code>{"{{mes}}"}</code>,{" "}
                    <code>{"{{importe}}"}</code>,{" "}
                    <code>{"{{fechaLimite}}"}</code>,{" "}
                    <code>{"{{propietario}}"}</code>.
                  </p>
                </div>

                {usuario?.esPro ? (
                  <button
                    type="button"
                    disabled={guardandoImpago}
                    onClick={handleGuardarAvisoImpago}
                    className="btn-press w-full py-2.5 rounded-xl bg-primary text-on-primary text-xs font-bold disabled:opacity-50"
                  >
                    {guardandoImpago
                      ? "Guardando..."
                      : "Guardar configuración y texto del aviso"}
                  </button>
                ) : (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-center justify-between gap-2">
                    <span>
                      Activa el <strong>Plan PRO</strong> para enviar avisos
                      automáticos por email y personalizar el texto.
                    </span>
                    {!enAppAndroid && (
                      <Link
                        href="/planes"
                        className="font-bold text-primary underline shrink-0"
                      >
                        Ver PRO
                      </Link>
                    )}
                  </div>
                )}
              </div>

              {/* 7. Pasaporte del inquilino · Pagos puntuales (activo o finalizado) */}
              <form
                onSubmit={handleGuardarPasaportePagos}
                className="md:col-span-2 bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/40 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
                    <Award className="w-4 h-4 text-secondary" />
                    Pasaporte del inquilino · Pagos puntuales
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                      viviendaActiva.pasaportePagosPuntuales !== null &&
                      viviendaActiva.pasaportePagosPuntuales !== undefined &&
                      viviendaActiva.pasaporteTotalPagos !== null &&
                      viviendaActiva.pasaporteTotalPagos !== undefined
                        ? "bg-emerald-100 text-emerald-900"
                        : "bg-surface-container-low text-outline"
                    }`}
                  >
                    {viviendaActiva.pasaportePagosPuntuales !== null &&
                    viviendaActiva.pasaportePagosPuntuales !== undefined &&
                    viviendaActiva.pasaporteTotalPagos !== null &&
                    viviendaActiva.pasaporteTotalPagos !== undefined
                      ? `Validado por propietario (${viviendaActiva.pasaportePagosPuntuales}/${viviendaActiva.pasaporteTotalPagos})`
                      : "Cálculo automático según recibos"}
                  </span>
                </div>

                <p className="text-xs text-on-surface-variant leading-relaxed">
                  Si el inquilino ha pagado siempre puntualmente y olvidó
                  marcar algún recibo en la app (o el contrato empezó antes de
                  usar Techo y Hecho), puedes validar aquí sus pagos puntuales
                  reales para que queden reflejados en su Pasaporte.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="space-y-1">
                    <label className="font-semibold text-primary">
                      Meses pagados puntualmente
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      required
                      value={pasaportePuntualesInput}
                      onChange={(e) =>
                        setPasaportePuntualesInput(e.target.value)
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low text-sm text-primary"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-primary">
                      Total de meses evaluados
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      required
                      value={pasaporteTotalInput}
                      onChange={(e) => setPasaporteTotalInput(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low text-sm text-primary"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={handleRellenarTodosPuntuales}
                    className="btn-press px-4 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 text-xs font-bold"
                  >
                    Marcar todos al día (100 %)
                  </button>

                  <button
                    type="submit"
                    disabled={guardandoPasaportePagos}
                    className="btn-press px-5 py-2.5 rounded-xl bg-primary text-on-primary text-xs font-bold disabled:opacity-50"
                  >
                    {guardandoPasaportePagos
                      ? "Guardando..."
                      : "Guardar en el Pasaporte"}
                  </button>

                  {viviendaActiva.pasaportePagosPuntuales !== null &&
                    viviendaActiva.pasaportePagosPuntuales !== undefined &&
                    viviendaActiva.pasaporteTotalPagos !== null &&
                    viviendaActiva.pasaporteTotalPagos !== undefined && (
                      <button
                        type="button"
                        disabled={guardandoPasaportePagos}
                        onClick={handleRestablecerPasaportePagos}
                        className="btn-press px-4 py-2.5 rounded-xl bg-surface-container-low hover:bg-surface-container text-primary text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Volver al cálculo automático
                      </button>
                    )}
                </div>
              </form>
            </div>
          </div>
        )}

        {/* SUBMENÚ 4: NUEVO PISO (Límite 1 vivienda en Plan Gratis; ilimitadas en Plan Pro) */}
        {tab === "nuevo" && viviendas.length >= 1 && !usuario?.esPro ? (
          <div className="bg-primary text-on-primary rounded-2xl p-8 max-w-2xl space-y-5 shadow-md animate-enter">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/20 text-amber-200 text-xs font-bold uppercase">
              <Crown className="w-3.5 h-3.5" />
              Límite del Plan Gratis alcanzado (1 vivienda)
            </span>
            <h2 className="font-editorial text-3xl font-normal">
              Pasa al Plan Pro para añadir más viviendas
            </h2>
            <p className="text-sm text-primary-fixed-dim leading-relaxed">
              Tu primera vivienda es <strong>gratis para siempre</strong>. Para
              gestionar 2 o más pisos en alquiler (propios o compartidos),
              generar documentos legales en PDF y acceder al{" "}
              <strong>Catálogo de Inquilinos Verificados</strong>, activa el
              Plan PRO (1er mes gratuito de prueba y 2,99 €/mes a partir del
              3er mes).
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/planes"
                className="btn-press px-6 py-3 rounded-xl bg-surface text-primary text-xs font-bold inline-flex items-center gap-2"
              >
                <Crown className="w-4 h-4 text-amber-700" />
                {enAppAndroid ? "Ver detalles del Plan PRO" : "Activar Plan PRO"}
              </Link>
              {usuario?.esDemo && (
                <button
                  type="button"
                  onClick={alternarDemoPro}
                  className="btn-press px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold"
                >
                  Desbloquear en modo Demo (Pro)
                </button>
              )}
            </div>
          </div>
        ) : (
          tab === "nuevo" && (
            <div className="space-y-6 max-w-2xl animate-enter">
              <form
                onSubmit={handleAltaVivienda}
                className="bg-surface-container-lowest rounded-2xl p-6 sm:p-8 border border-outline-variant/40 shadow-xs space-y-5"
              >
                <h2 className="font-editorial text-2xl text-primary">
                  Añadir vivienda y generar invitación por WhatsApp
                </h2>

                {/* Foto personalizable del piso */}
                <div className="flex flex-col sm:flex-row items-center gap-4 p-4 rounded-xl bg-surface-container-low">
                  <img
                    src={fotoPisoUrl}
                    alt="Vista previa vivienda"
                    className="w-32 h-24 rounded-xl object-cover border border-outline-variant"
                  />
                  <div className="space-y-2 text-center sm:text-left">
                    <p className="text-xs font-semibold text-primary">
                      Foto de la vivienda
                    </p>
                    <label className="btn-press inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant text-xs font-semibold text-primary cursor-pointer">
                      <Camera className="w-4 h-4 text-secondary" />
                      {subiendoFoto
                        ? "Subiendo foto..."
                        : "Cambiar foto del piso"}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleFotoPiso}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-primary">
                    Dirección de la vivienda
                  </label>
                  <input
                    type="text"
                    required
                    value={direccion}
                    onChange={(e) => setDireccion(e.target.value)}
                    placeholder="Ej. C/ Serrano 82, 2º Izq"
                    className="w-full px-4 py-3 rounded-xl bg-surface-container-low text-sm text-primary"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-primary">
                      Municipio
                    </label>
                    <input
                      type="text"
                      required
                      value={municipio}
                      onChange={(e) => setMunicipio(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low text-sm text-primary"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-primary">
                      Renta mensual (€)
                    </label>
                    <input
                      type="number"
                      required
                      value={renta}
                      onChange={(e) => setRenta(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low text-sm text-primary"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-primary inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-secondary" />
                      Inicio contrato
                    </label>
                    <input
                      type="date"
                      required
                      value={fechaInicio}
                      onChange={(e) => setFechaInicio(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low text-sm text-primary"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-primary">
                      Día inicio de pago (1-28)
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="28"
                      value={diaPagoNuevo}
                      onChange={(e) => setDiaPagoNuevo(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low text-sm text-primary"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-primary">
                      Hasta día (opcional)
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="28"
                      value={rangoFinNuevo}
                      onChange={(e) => setRangoFinNuevo(e.target.value)}
                      placeholder="Ej. 5"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low text-sm text-primary"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <input
                    type="email"
                    required
                    value={emailInq}
                    onChange={(e) => setEmailInq(e.target.value)}
                    placeholder="Email del inquilino autorizado *"
                    className="w-full px-4 py-3 rounded-xl bg-surface-container-low text-sm text-primary"
                  />
                  <p className="text-[11px] text-outline px-1">
                    Solo las cuentas con este email (o las que añadas en
                    «Compartir») podrán vincular el piso con el código.
                  </p>
                </div>

                <label className="flex items-center gap-2 text-xs text-on-surface-variant cursor-pointer">
                  <input
                    type="checkbox"
                    checked={tensionada}
                    onChange={(e) => setTensionada(e.target.checked)}
                  />
                  Vivienda en zona tensionada
                </label>

                <button
                  type="submit"
                  className="btn-press w-full py-3.5 rounded-xl bg-primary text-on-primary text-xs font-bold inline-flex items-center justify-center gap-2"
                >
                  <Building2 className="w-4 h-4" />
                  Crear vivienda y generar enlace para WhatsApp
                </button>

                {codigoCreado && (
                  <div className="p-5 rounded-xl bg-emerald-50 border border-emerald-200 space-y-3">
                    <p className="text-xs text-emerald-950">
                      ¡Vivienda creada! Código:{" "}
                      <strong className="font-mono text-sm">
                        {codigoCreado}
                      </strong>
                      . Envíaselo ahora a tu inquilino para que le abra el
                      registro ya preparado:
                    </p>
                    <a
                      href={generarWhatsappUrl(
                        codigoCreado,
                        direccion || municipio
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-press inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold"
                    >
                      <MessageCircle className="w-4 h-4" />
                      Mandar enlace y código por WhatsApp
                    </a>
                  </div>
                )}
              </form>

              {/* Unirse a vivienda compartida como copropietario */}
              <form
                onSubmit={handleUnirseCopropietario}
                className="bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/40 space-y-3"
              >
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-secondary">
                  <Users className="w-4 h-4" />
                  ¿Te han invitado como copropietario o gestor?
                </div>
                <p className="text-xs text-on-surface-variant">
                  Introduce el código de copropietario (ej.{" "}
                  <code className="font-mono">CO-MAD-2026-B</code>) para
                  gestionar una vivienda compartida. Recuerda que gestionar más
                  de 1 piso requiere Plan PRO.
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={codigoUnirseProp}
                    onChange={(e) =>
                      setCodigoUnirseProp(e.target.value.toUpperCase())
                    }
                    placeholder="Código de copropietario (CO-...)"
                    className="flex-1 px-4 py-2.5 rounded-xl bg-surface-container-low text-xs font-mono uppercase text-primary"
                  />
                  <button
                    type="submit"
                    className="btn-press px-5 py-2.5 rounded-xl bg-secondary text-on-secondary text-xs font-bold"
                  >
                    Vincular piso compartido
                  </button>
                </div>
                {msgUnirseProp && (
                  <p className="text-xs font-semibold text-primary">
                    {msgUnirseProp}
                  </p>
                )}
              </form>
            </div>
          )
        )}
      </div>

      {/* MODAL 1: CONFIRMACIÓN DE ACTUALIZACIÓN ANUAL LEGAL */}
      {modalConfirmarRenta && calcAnual && viviendaActiva && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest rounded-2xl max-w-md w-full p-6 border border-outline-variant/50 shadow-xl space-y-4 animate-enter">
            <div className="flex items-start justify-between">
              <h3 className="font-editorial text-2xl text-primary font-normal">
                Confirmar actualización anual
              </h3>
              <button
                type="button"
                onClick={() => setModalConfirmarRenta(false)}
                className="p-1 text-outline hover:text-primary"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              Vas a registrar la actualización de renta de{" "}
              <strong className="text-primary">{viviendaActiva.alias}</strong>{" "}
              de{" "}
              <strong className="text-primary">
                {viviendaActiva.rentaBaseEur.toFixed(2)} €
              </strong>{" "}
              a{" "}
              <strong className="text-emerald-800">
                {calcAnual.rentaNuevaEur.toFixed(2)} €/mes
              </strong>{" "}
              (+{calcAnual.subidaPermitidaPct} % según {calcAnual.normaAplicada}
              ) para que se aplique a partir del mes{" "}
              <strong className="text-primary">
                {mesEfectoRenta || "siguiente"}
              </strong>
              . El recibo del mes en curso no se altera.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalConfirmarRenta(false)}
                className="btn-press px-4 py-2.5 rounded-xl bg-surface-container-low text-primary text-xs font-semibold"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmarActualizacionLegal}
                className="btn-press px-4 py-2.5 rounded-xl bg-primary text-on-primary text-xs font-bold"
              >
                Sí, aplicar actualización
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: CONFIRMACIÓN DE FIN DE CONTRATO */}
      {modalConfirmarCierre && viviendaActiva && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest rounded-2xl max-w-md w-full p-6 border border-outline-variant/50 shadow-xl space-y-4 animate-enter">
            <div className="flex items-start justify-between">
              <h3 className="font-editorial text-2xl text-primary font-normal">
                ¿Finalizar este contrato?
              </h3>
              <button
                type="button"
                onClick={() => setModalConfirmarCierre(false)}
                className="p-1 text-outline hover:text-primary"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              El contrato de{" "}
              <strong className="text-primary">{viviendaActiva.alias}</strong>{" "}
              pasará a estado <strong>finalizado</strong>.{" "}
              {usuario?.esPro && generarPdfCierre
                ? "Se generará además el documento PDF oficial de fin de contrato y liquidación de fianza" +
                  (enviarEmailCierre
                    ? " y se enviará al correo del inquilino."
                    : ".")
                : ""}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalConfirmarCierre(false)}
                className="btn-press px-4 py-2.5 rounded-xl bg-surface-container-low text-primary text-xs font-semibold"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={procesandoCierre}
                onClick={handleConfirmarFinContrato}
                className="btn-press px-4 py-2.5 rounded-xl bg-red-700 text-white text-xs font-bold disabled:opacity-50"
              >
                {procesandoCierre
                  ? "Finalizando..."
                  : "Confirmar fin de contrato"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: CONFIRMACIÓN DE BORRAR VIVIENDA */}
      {modalConfirmarBorrado && viviendaActiva && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest rounded-2xl max-w-md w-full p-6 border border-outline-variant/50 shadow-xl space-y-4 animate-enter">
            <h3 className="font-editorial text-2xl text-primary font-normal">
              ¿Eliminar «{viviendaActiva.alias}»?
            </h3>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              Esta acción borrará la vivienda y su contrato finalizado de tu
              panel de forma permanente.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalConfirmarBorrado(false)}
                className="btn-press px-4 py-2.5 rounded-xl bg-surface-container-low text-primary text-xs font-semibold"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={borrandoPiso}
                onClick={handleBorrarPiso}
                className="btn-press px-4 py-2.5 rounded-xl bg-red-700 text-white text-xs font-bold disabled:opacity-50"
              >
                {borrandoPiso ? "Eliminando..." : "Eliminar vivienda"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: COMPARTIR GESTIÓN DEL PISO (MULTI-INQUILINO Y MULTI-PROPIETARIO) */}
      {modalCompartir && viviendaActiva && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 border border-outline-variant/50 shadow-xl space-y-5 animate-enter">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-secondary">
                  Gestión compartida · {viviendaActiva.alias}
                </span>
                <h3 className="font-editorial text-2xl text-primary font-normal">
                  Invitar inquilinos y copropietarios
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalCompartir(false)}
                className="p-1 text-outline hover:text-primary"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {msgCompartir && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 font-semibold">
                {msgCompartir}
              </div>
            )}

            {/* Bloque Multi-Inquilino */}
            <div className="p-4 rounded-xl bg-surface-container-low space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-primary inline-flex items-center gap-1.5">
                  <UserPlus className="w-4 h-4 text-secondary" />
                  Inquilinos del contrato (1 o varios)
                </span>
                <span className="font-mono text-xs font-bold text-primary">
                  {viviendaActiva.codigoVinculacion}
                </span>
              </div>
              <p className="text-[11px] text-on-surface-variant">
                Todos los inquilinos del piso pueden vincularse con el mismo
                código para ver recibos, averías y comunicados.
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(viviendaActiva.inquilinos || []).map((inq, idx) => (
                  <span
                    key={idx}
                    className="px-2.5 py-1 rounded-full bg-surface-container-lowest border border-outline-variant/50 text-[11px] font-semibold text-primary"
                  >
                    {inq.nombre} ({inq.email})
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="email"
                  value={emailNuevoInq}
                  onChange={(e) => setEmailNuevoInq(e.target.value)}
                  placeholder="Email de otro inquilino"
                  className="flex-1 px-3 py-2 rounded-xl bg-surface-container-lowest text-xs text-primary border border-outline-variant/40"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const res = await invitarParticipanteEmail(
                      viviendaActiva.id,
                      "inquilino",
                      emailNuevoInq
                    );
                    setMsgCompartir(res.mensaje);
                    if (res.ok) setEmailNuevoInq("");
                  }}
                  className="btn-press px-3.5 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold"
                >
                  Invitar
                </button>
              </div>
            </div>

            {/* Bloque Multi-Propietario */}
            <div className="p-4 rounded-xl bg-surface-container-low space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-primary inline-flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-secondary" />
                  Copropietarios o gestores
                </span>
                <span className="font-mono text-xs font-bold text-secondary">
                  {viviendaActiva.codigoCopropietario ||
                    `CO-${viviendaActiva.codigoVinculacion}`}
                </span>
              </div>
              <p className="text-[11px] text-on-surface-variant leading-relaxed">
                Comparte la gestión con tu pareja, familiar o gestor.{" "}
                <strong className="text-primary">
                  Importante: si un propietario gestiona más de 1 piso (propio o
                  compartido), necesita el Plan PRO.
                </strong>
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(viviendaActiva.propietarios || []).map((p, idx) => (
                  <span
                    key={idx}
                    className="px-2.5 py-1 rounded-full bg-surface-container-lowest border border-outline-variant/50 text-[11px] font-semibold text-primary"
                  >
                    {p.nombre} {p.email ? `(${p.email})` : ""}
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="email"
                  value={emailNuevoProp}
                  onChange={(e) => setEmailNuevoProp(e.target.value)}
                  placeholder="Email del copropietario o gestor"
                  className="flex-1 px-3 py-2 rounded-xl bg-surface-container-lowest text-xs text-primary border border-outline-variant/40"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const res = await invitarParticipanteEmail(
                      viviendaActiva.id,
                      "propietario",
                      emailNuevoProp
                    );
                    setMsgCompartir(res.mensaje);
                    if (res.ok) setEmailNuevoProp("");
                  }}
                  className="btn-press px-3.5 py-2 rounded-xl bg-secondary text-on-secondary text-xs font-bold"
                >
                  Invitar
                </button>
              </div>
              <a
                href={generarWhatsappUrl(
                  viviendaActiva.codigoCopropietario ||
                    `CO-${viviendaActiva.codigoVinculacion}`,
                  viviendaActiva.alias,
                  "propietario"
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-press w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
              >
                <MessageCircle className="w-4 h-4" />
                Enviar invitación de copropietario por WhatsApp
              </a>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 5: LIGHTBOX VISOR AMPLIADO DE FOTOS DE AVERÍAS */}
      {fotoAmpliada && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setFotoAmpliada(null)}
        >
          <div
            className="relative max-w-4xl w-full max-h-[90vh] flex flex-col items-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full flex items-center justify-end gap-2">
              <a
                href={fotoAmpliada}
                download
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                Descargar
              </a>
              <button
                type="button"
                onClick={() => setFotoAmpliada(null)}
                className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white"
                aria-label="Cerrar visor"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <img
              src={fotoAmpliada}
              alt="Foto ampliada de la avería"
              className="max-h-[78vh] w-auto rounded-2xl object-contain shadow-2xl border border-white/20"
            />
          </div>
        </div>
      )}
    </AppShell>
  );
}
