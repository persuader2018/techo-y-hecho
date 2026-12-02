"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  FileText,
  KeyRound,
  Mail,
  Scale,
  Wrench,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import { formatearDiaPago, useApp } from "@/components/AppContext";
import { evaluarAvisosLegalesContrato } from "@/lib/legal-dates";
import type { ComunicacionLegal } from "@/lib/demo-data";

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
    // Fallback silencioso
  }
}

export default function PortalInquilinoPage() {
  const {
    usuario,
    viviendaActiva,
    comunicaciones,
    vincularPorCodigo,
    actualizarPreferenciaEmail,
  } = useApp();
  const [copiado, setCopiado] = useState(false);
  const [mostrarVincular, setMostrarVincular] = useState(false);
  const [codigoInput, setCodigoInput] = useState("");
  const [msgVinculo, setMsgVinculo] = useState<string | null>(null);

  if (usuario?.rol === "propietario") {
    return (
      <AppShell>
        <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
          <h1 className="font-editorial text-3xl text-primary">
            Sección exclusiva para Inquilinos
          </h1>
          <p className="text-sm text-on-surface-variant">
            Has iniciado sesión como Propietario. Accede a tus expedientes y
            verificación de pagos desde tu panel.
          </p>
          <Link
            href="/propietario"
            className="btn-press inline-flex px-6 py-3 rounded-xl bg-primary text-on-primary text-xs font-semibold"
          >
            Ir a mi Panel de Propietario
          </Link>
        </div>
      </AppShell>
    );
  }

  const handleVincular = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!codigoInput.trim()) return;
    const res = await vincularPorCodigo(codigoInput);
    setMsgVinculo(res.mensaje);
    if (res.ok) setCodigoInput("");
  };

  // Estado vacío elegante para cuentas nuevas sin vivienda vinculada aún
  if (!viviendaActiva) {
    return (
      <AppShell>
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8 animate-enter">
          <div className="bg-surface-container-lowest rounded-2xl overflow-hidden border border-outline-variant/40 shadow-sm grid grid-cols-1 md:grid-cols-12">
            <div className="md:col-span-5 h-56 md:h-auto">
              <img
                src="/images/llaves-contrato.jpg"
                alt="Llaves de tu nueva vivienda"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="md:col-span-7 p-8 space-y-5 flex flex-col justify-center">
              <span className="text-xs font-bold uppercase tracking-widest text-secondary">
                Bienvenido, {(usuario?.nombre || "Inquilino").split(" ")[0]}
              </span>
              <h1 className="font-editorial text-3xl text-primary font-normal">
                Tu cuenta está lista y limpia
              </h1>
              <p className="text-sm text-on-surface-variant leading-relaxed">
                Todavía no tienes ninguna vivienda vinculada. Pide el{" "}
                <strong>código de piso</strong> a tu propietario para conectar
                vuestro contrato, o crea ya tu{" "}
                <strong>Pasaporte de Solvencia</strong> para buscar piso.
              </p>

              <form
                onSubmit={handleVincular}
                className="flex flex-col sm:flex-row gap-2.5"
              >
                <input
                  type="text"
                  value={codigoInput}
                  onChange={(e) => setCodigoInput(e.target.value.toUpperCase())}
                  placeholder="Código del piso (ej. MAD-2026-412)"
                  className="flex-1 px-4 py-3 rounded-xl bg-surface-container-low text-sm font-mono uppercase text-primary border border-outline-variant/50"
                />
                <button
                  type="submit"
                  className="btn-press px-5 py-3 rounded-xl bg-primary text-on-primary text-xs font-bold"
                >
                  Vincular piso
                </button>
              </form>
              {msgVinculo && (
                <p className="text-xs font-semibold text-secondary">
                  {msgVinculo}
                </p>
              )}

              <div className="pt-2 flex flex-wrap gap-3">
                <Link
                  href="/pasaporte"
                  className="btn-press px-4 py-2.5 rounded-xl bg-secondary text-on-secondary text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Award className="w-4 h-4" />
                  Crear mi Pasaporte de Solvencia
                </Link>
                <Link
                  href="/contrato"
                  className="btn-press px-4 py-2.5 rounded-xl bg-surface-container text-primary text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Scale className="w-4 h-4" />
                  Consultar al Asesor Legal IA
                </Link>
              </div>
            </div>
          </div>
        </div>
      </AppShell>
    );
  }

  const rentasPendientes = viviendaActiva.movimientos.filter(
    (m) => m.tipo === "renta" && m.estado === "pendiente"
  );
  const suministrosPendientes = viviendaActiva.movimientos.filter(
    (m) =>
      m.tipo !== "renta" && m.tipo !== "compensacion" && m.estado === "pendiente"
  );
  const averiasActivas = viviendaActiva.incidencias.filter(
    (i) =>
      i.estado !== "resuelta_conforme" &&
      i.estado !== "denegada" &&
      i.estado !== "descuento_aplicado"
  );

  const avisosLegales = evaluarAvisosLegalesContrato({
    fechaInicio: viviendaActiva.fechaInicio,
    fechaFin: viviendaActiva.fechaFin || null,
    ultimaActualizacionRenta: viviendaActiva.ultimaActualizacionRenta || null,
    tipoContrato: viviendaActiva.tipoContrato,
    estadoContrato: viviendaActiva.estadoContrato || "activo",
  }).filter((a) => a.destinatario === "inquilino" || a.destinatario === "ambos");

  const comunicacionesContrato: ComunicacionLegal[] = [
    ...(viviendaActiva.comunicaciones || []),
    ...comunicaciones.filter(
      (c) =>
        c.contratoId === viviendaActiva.id &&
        !(viviendaActiva.comunicaciones || []).some((vc) => vc.id === c.id)
    ),
  ];

  const copiarCodigo = () => {
    navigator.clipboard?.writeText(viviendaActiva.codigoVinculacion);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 1800);
  };

  return (
    <AppShell>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12 space-y-8 animate-enter">
        {/* Avisos legales previos para el inquilino */}
        {avisosLegales.length > 0 && (
          <div className="space-y-2.5">
            {avisosLegales.map((aviso) => (
              <div
                key={aviso.id}
                className={`p-4 rounded-2xl border flex items-start gap-3 text-xs ${
                  aviso.severidad === "urgent"
                    ? "bg-red-50 border-red-200 text-red-950"
                    : "bg-amber-50 border-amber-200 text-amber-950"
                }`}
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <strong className="block">{aviso.titulo}</strong>
                  <p className="mt-0.5 leading-relaxed">{aviso.mensaje}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Cabecera sencilla + Foto vivienda */}
        <section className="bg-surface-container-lowest rounded-2xl overflow-hidden border border-outline-variant/40 shadow-xs grid grid-cols-1 md:grid-cols-12">
          <div className="md:col-span-5 h-48 md:h-auto relative">
            <img
              src={viviendaActiva.imagenUrl}
              alt={viviendaActiva.alias}
              className="w-full h-full object-cover"
            />
            <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-surface/95 text-primary text-xs font-semibold shadow-xs">
              {viviendaActiva.municipio}
            </span>
          </div>

          <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={copiarCodigo}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container-low text-xs font-semibold text-primary hover:bg-surface-container"
                >
                  Código: {viviendaActiva.codigoVinculacion}
                  {copiado ? (
                    <Check className="w-3.5 h-3.5 text-secondary" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-outline" />
                  )}
                </button>
                <span className="px-3 py-1 rounded-full bg-secondary-container/70 text-on-secondary-container text-xs font-semibold">
                  {viviendaActiva.estadoContrato === "finalizado"
                    ? "Contrato finalizado"
                    : `Fianza: ${viviendaActiva.fianzaEur} €`}
                </span>
                {viviendaActiva.estadoInicialValidadoInquilino && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 text-xs font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Estado inicial: Validado
                    {viviendaActiva.estadoInicialValidadoFecha
                      ? ` (${viviendaActiva.estadoInicialValidadoFecha})`
                      : ""}
                  </span>
                )}
              </div>

              <h1 className="font-editorial text-3xl sm:text-4xl text-primary font-normal">
                Hola, {(usuario?.nombre || "Inquilino").split(" ")[0]}
              </h1>
              <p className="text-sm text-on-surface-variant">
                {viviendaActiva.direccion} · Renta oficial:{" "}
                <strong className="text-primary whitespace-nowrap">
                  {viviendaActiva.rentaBaseEur.toFixed(2)} €/mes
                </strong>{" "}
                · Pago:{" "}
                <strong className="text-primary">
                  {formatearDiaPago(
                    viviendaActiva.diaPagoMes,
                    viviendaActiva.rangoPagoFin
                  )}
                </strong>
              </p>
            </div>

            <div>
              <button
                type="button"
                onClick={() => setMostrarVincular((v) => !v)}
                className="btn-press inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-primary"
              >
                <KeyRound className="w-3.5 h-3.5 text-secondary" />
                Vincular otro piso por código
              </button>
            </div>
          </div>
        </section>

        {mostrarVincular && (
          <form
            onSubmit={handleVincular}
            className="bg-surface-container-low rounded-2xl p-5 border border-outline-variant/50 flex flex-col sm:flex-row gap-3 items-center animate-enter"
          >
            <input
              type="text"
              value={codigoInput}
              onChange={(e) => setCodigoInput(e.target.value.toUpperCase())}
              placeholder="Introduce código de tu propietario"
              className="w-full sm:flex-1 px-4 py-2.5 rounded-xl bg-surface-container-lowest text-sm font-mono uppercase text-primary border border-outline-variant/50"
            />
            <button
              type="submit"
              className="btn-press w-full sm:w-auto px-5 py-2.5 rounded-xl bg-primary text-on-primary text-xs font-semibold"
            >
              Vincular piso
            </button>
            {msgVinculo && (
              <span className="text-xs font-semibold text-secondary">
                {msgVinculo}
              </span>
            )}
          </form>
        )}

        {/* Tarjetas de acción directa (oculta Averías si el propietario la desactivó en PRO) */}
        <section
          className={`grid grid-cols-1 gap-5 ${
            viviendaActiva.averiasHabilitadas !== false
              ? "md:grid-cols-3"
              : "md:grid-cols-2"
          }`}
        >
          <Link
            href="/pagos"
            className="editorial-card bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/40 shadow-xs flex flex-col justify-between gap-5"
          >
            <div className="flex items-center justify-between">
              <div className="w-11 h-11 rounded-xl bg-secondary-container/70 text-secondary flex items-center justify-center">
                <CreditCard className="w-5 h-5" />
              </div>
              <span
                className={`px-3 py-1 rounded-full text-xs font-semibold ${
                  rentasPendientes.length + suministrosPendientes.length > 0
                    ? "bg-amber-100 text-amber-900"
                    : "bg-emerald-100 text-emerald-900"
                }`}
              >
                {rentasPendientes.length + suministrosPendientes.length > 0
                  ? `${rentasPendientes.length + suministrosPendientes.length} pendientes`
                  : "Todo pagado"}
              </span>
            </div>
            <div>
              <h2 className="font-editorial text-2xl text-primary">
                Pagos y Facturas
              </h2>
              <p className="text-xs text-on-surface-variant mt-1">
                Renta mensual separada de luz, agua, gas e internet.
              </p>
            </div>
            <span className="text-xs font-semibold text-primary inline-flex items-center gap-1">
              Ver resumen <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>

          {viviendaActiva.averiasHabilitadas !== false && (
            <Link
              href="/averias"
              className="editorial-card bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/40 shadow-xs flex flex-col justify-between gap-5"
            >
              <div className="flex items-center justify-between">
                <div className="w-11 h-11 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
                  <Wrench className="w-5 h-5" />
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-semibold ${
                    averiasActivas.length > 0
                      ? "bg-amber-100 text-amber-900"
                      : "bg-emerald-100 text-emerald-900"
                  }`}
                >
                  {averiasActivas.length} activas
                </span>
              </div>
              <div>
                <h2 className="font-editorial text-2xl text-primary">
                  Averías y Fotos
                </h2>
                <p className="text-xs text-on-surface-variant mt-1">
                  Sube fotos, consulta quién paga y da tu conformidad al arreglar.
                </p>
              </div>
              <span className="text-xs font-semibold text-primary inline-flex items-center gap-1">
                Gestionar averías <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </Link>
          )}

          <Link
            href="/contrato"
            className="editorial-card bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/40 shadow-xs flex flex-col justify-between gap-5"
          >
            <div className="flex items-center justify-between">
              <div className="w-11 h-11 rounded-xl bg-surface-container text-primary flex items-center justify-center">
                <Scale className="w-5 h-5" />
              </div>
              <span className="px-3 py-1 rounded-full bg-secondary-container/70 text-on-secondary-container text-xs font-semibold">
                IA 24/7
              </span>
            </div>
            <div>
              <h2 className="font-editorial text-2xl text-primary">
                Asesor Legal y Fianza
              </h2>
              <p className="text-xs text-on-surface-variant mt-1">
                Pregunta sobre la Ley de Vivienda, tope 2 % y fotos iniciales.
              </p>
            </div>
            <span className="text-xs font-semibold text-primary inline-flex items-center gap-1">
              Preguntar a la IA <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>
        </section>

        {/* Bandeja de Comunicaciones Oficiales */}
        <section className="bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/40 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-secondary inline-flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5" />
                Bandeja de Comunicaciones Oficiales
              </span>
              <h2 className="font-editorial text-2xl text-primary font-normal">
                Notificaciones legales del contrato
              </h2>
            </div>

            {usuario && (
              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-surface-container-low text-xs font-semibold text-primary cursor-pointer self-start sm:self-center">
                <Mail className="w-3.5 h-3.5 text-secondary" />
                <input
                  type="checkbox"
                  checked={usuario.notificacionesEmail}
                  onChange={(e) => actualizarPreferenciaEmail(e.target.checked)}
                />
                Recibir copia en {usuario.email}
              </label>
            )}
          </div>

          {comunicacionesContrato.length === 0 ? (
            <div className="p-6 rounded-xl bg-surface-container-low text-center text-xs text-on-surface-variant">
              Todavía no tienes comunicados oficiales en este contrato. Cuando
              tu propietario emita una actualización anual de renta o un
              documento de fin de contrato en PDF, aparecerá aquí con copia
              descargable.
            </div>
          ) : (
            <div className="space-y-3">
              {comunicacionesContrato.map((com) => (
                <article
                  key={com.id}
                  className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-bold uppercase">
                        {com.tipo === "fin_contrato"
                          ? "Fin de contrato"
                          : com.tipo === "actualizacion_renta"
                          ? "Actualización de renta"
                          : "Aviso legal"}
                      </span>
                      <span className="text-[11px] text-outline">
                        {com.fecha}
                      </span>
                      {com.enviadoEmail && (
                        <span className="text-[11px] text-emerald-800 font-semibold">
                          · Enviado también por email
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-bold text-primary">
                      {com.asunto}
                    </h3>
                    <p className="text-xs text-on-surface-variant whitespace-pre-line leading-relaxed">
                      {com.cuerpo}
                    </p>
                  </div>

                  {com.pdfBase64 && (
                    <button
                      type="button"
                      onClick={() =>
                        descargarPdfBase64(
                          com.pdfBase64!,
                          com.pdfNombre || `Comunicado_${com.tipo}.pdf`
                        )
                      }
                      className="btn-press shrink-0 px-4 py-2.5 rounded-xl bg-primary text-on-primary text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Descargar PDF
                    </button>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Banner Pasaporte integrado */}
        <Link
          href="/pasaporte"
          className="editorial-card bg-primary text-on-primary rounded-2xl p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-center gap-4">
            <img
              src="/images/escudo-confianza.jpg"
              alt="Pasaporte de Buen Inquilino"
              className="w-14 h-14 rounded-xl object-cover shrink-0 border border-white/15"
            />
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-widest text-secondary-fixed">
                Pasaporte de Buen Inquilino y Solvencia
              </span>
              <h3 className="font-editorial text-2xl font-normal">
                Tu historial real + auditoría Custodia Cero en PDF y enlace
              </h3>
            </div>
          </div>
          <span className="px-4 py-2.5 rounded-xl bg-surface text-primary text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0">
            Abrir pasaporte <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </Link>
      </div>
    </AppShell>
  );
}
