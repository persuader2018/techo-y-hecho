"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Calculator,
  Camera,
  CheckCircle2,
  Crown,
  ExternalLink,
  FileText,
  FileUp,
  Leaf,
  Lock,
  MessageSquare,
  Scale,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import { useApp } from "@/components/AppContext";
import FuentesOficialesBanner from "@/components/FuentesOficialesBanner";
import { calcularActualizacionRenta } from "@/lib/calculadora-renta-2026";
import { subirImagenSeguro } from "@/lib/storage";

type SubTab = "asesor" | "fianza" | "subida";

const PREGUNTAS_RAPIDAS = [
  "¿Cuánto me pueden subir el alquiler en 2027 con el nuevo decreto?",
  "¿Es legal que me cobren gastos de comunidad o de inmobiliaria?",
  "¿Cuántos días tiene el casero para devolver la fianza?",
  "¿Qué pasa si me hacen un contrato de temporada pero vivo todo el año?",
];

export default function ContratoPage() {
  const {
    usuario,
    viviendaActiva,
    agregarFotoEstadoInicial,
    validarEstadoInicialInquilino,
    subirDocumentoContrato,
    alternarDemoPro,
  } = useApp();

  const esPropietario = usuario?.rol === "propietario";
  const tienePro = Boolean(usuario?.esPro);

  const [tab, setTab] = useState<SubTab>("asesor");

  // Asesor IA (INTACTO Y 100 % GRATIS PARA EL INQUILINO)
  const [consulta, setConsulta] = useState("");
  const [consultando, setConsultando] = useState(false);
  const [respuestaIa, setRespuestaIa] = useState<{
    resumen_corto: string;
    respuesta: string;
    normativa_citada?: string[];
    aviso_legal?: string;
  } | null>(null);
  const [errorIa, setErrorIa] = useState<string | null>(null);

  // Análisis IA de documentos subidos (SOLO PROPIETARIO PRO)
  const [analizandoDoc, setAnalizandoDoc] = useState<string | null>(null);
  const [resultadoDocIa, setResultadoDocIa] = useState<{
    tipo: string;
    estado_cumplimiento: string;
    resumen: string;
    puntos_clave?: string[];
    aviso_legal?: string;
  } | null>(null);
  const [mostrarAvisoProDoc, setMostrarAvisoProDoc] = useState(false);

  // Fotos estado inicial (solo propietario sube; inquilino solo valida la 1.ª vez)
  const [estancia, setEstancia] = useState("");
  const [notaFoto, setNotaFoto] = useState("");
  const [fotoUrlTemp, setFotoUrlTemp] = useState<string | null>(null);

  // Calculadora RDL 29/2026
  const [rentaCalc, setRentaCalc] = useState(viviendaActiva?.rentaBaseEur ?? 1000);
  const [fechaFirma, setFechaFirma] = useState(
    viviendaActiva?.fechaInicio ?? "2025-01-15"
  );
  const [zonaTensionada, setZonaTensionada] = useState(
    viviendaActiva?.esZonaTensionada ?? false
  );
  const [superaIndice, setSuperaIndice] = useState(false);

  const resultadoCalc = calcularActualizacionRenta({
    rentaActualEur: Number(rentaCalc) || 0,
    fechaFirmaContrato: fechaFirma,
    fechaRevision: "2026-12-01",
    tipoContrato: viviendaActiva?.tipoContrato ?? "habitual",
    esZonaTensionada: zonaTensionada,
    superaIndiceReferenciaTensionada: superaIndice,
    iravVigentePct: 2.57,
    tieneClausulaActualizacion: true,
  });

  const preguntarAbogadoIa = async (texto: string) => {
    if (!texto.trim()) return;
    setConsulta(texto);
    setConsultando(true);
    setErrorIa(null);
    try {
      const res = await fetch("/api/ia/asesor-legal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          consulta: texto,
          rol: usuario?.rol || "inquilino",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error al consultar IA");
      setRespuestaIa(data);
    } catch (err) {
      setErrorIa(err instanceof Error ? err.message : "Error inesperado");
    } finally {
      setConsultando(false);
    }
  };

  const handleSubirDocumento = async (
    tipo: "contrato" | "fianza" | "certificado_energetico",
    file: File | undefined
  ) => {
    if (!file) return;
    const url = await subirImagenSeguro(file, "fianza", Boolean(usuario?.esDemo));
    await subirDocumentoContrato(tipo, url, file.name);
  };

  const analizarDocumentoPro = async (
    tipo: "contrato" | "fianza" | "certificado_energetico",
    nombreArchivo: string
  ) => {
    if (!tienePro) {
      setMostrarAvisoProDoc(true);
      return;
    }
    setMostrarAvisoProDoc(false);
    setAnalizandoDoc(tipo);
    setResultadoDocIa(null);
    try {
      const res = await fetch("/api/ia/analizar-documento", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tipoDocumento: tipo,
          nombreArchivo,
          textoExtraido: `Revisión de ${nombreArchivo} para la vivienda ${
            viviendaActiva?.alias || ""
          } en ${viviendaActiva?.municipio || "España"}.`,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error analizando documento");
      setResultadoDocIa({ tipo, ...data });
    } catch {
      setResultadoDocIa(null);
    } finally {
      setAnalizandoDoc(null);
    }
  };

  const handleArchivoFotoFianza = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = await subirImagenSeguro(file, "fianza", Boolean(usuario?.esDemo));
    setFotoUrlTemp(url);
  };

  const handleGuardarFotoFianza = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!estancia.trim() || !fotoUrlTemp) return;
    await agregarFotoEstadoInicial({
      estancia: estancia.trim(),
      url: fotoUrlTemp,
      nota: notaFoto.trim() || "Estado inicial registrado por el propietario.",
    });
    setEstancia("");
    setNotaFoto("");
    setFotoUrlTemp(null);
  };

  return (
    <AppShell>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12 space-y-6 animate-enter">
        {/* Cabecera + Submenú */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-editorial text-3xl sm:text-4xl text-primary font-normal">
              Asesor Legal, Contrato y Fianza
            </h1>
            <p className="text-sm text-on-surface-variant mt-1">
              {viviendaActiva?.alias || "Asistente normativo"} · Ley 12/2023 y RDL 29/2026
            </p>
          </div>

          <div className="inline-flex flex-wrap bg-surface-container-low p-1 rounded-xl border border-outline-variant/40 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setTab("asesor")}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
                tab === "asesor"
                  ? "bg-primary text-on-primary shadow-xs"
                  : "text-on-surface-variant hover:text-primary"
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Asesor IA
            </button>
            {viviendaActiva && (
              <button
                type="button"
                onClick={() => setTab("fianza")}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
                  tab === "fianza"
                    ? "bg-primary text-on-primary shadow-xs"
                    : "text-on-surface-variant hover:text-primary"
                }`}
              >
                <Camera className="w-3.5 h-3.5" />
                Docs y Fotos ({viviendaActiva.fotosEstadoInicial.length})
              </button>
            )}
            <button
              type="button"
              onClick={() => setTab("subida")}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
                tab === "subida"
                  ? "bg-primary text-on-primary shadow-xs"
                  : "text-on-surface-variant hover:text-primary"
              }`}
            >
              <Calculator className="w-3.5 h-3.5" />
              Subida 2 %
            </button>
          </div>
        </div>

        {/* SUBMENÚ 1: ASESOR LEGAL IA (INTACTO PARA EL INQUILINO) */}
        {tab === "asesor" && (
          <div className="bg-surface-container-lowest rounded-2xl p-6 sm:p-8 border border-outline-variant/40 shadow-xs space-y-6 animate-tab">
            <div className="flex items-center gap-2 text-secondary text-xs font-bold uppercase tracking-wider">
              <Sparkles className="w-4 h-4" />
              Pregunta cualquier duda de la Ley de Vivienda (RDL 29/2026)
            </div>

            <div className="space-y-2">
              <span className="text-xs text-outline font-semibold">
                Preguntas frecuentes (pulsa para consultar al instante):
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {PREGUNTAS_RAPIDAS.map((preg) => (
                  <button
                    key={preg}
                    type="button"
                    onClick={() => preguntarAbogadoIa(preg)}
                    className="btn-press text-left p-3.5 rounded-xl bg-surface-container-low hover:bg-secondary-container/40 text-xs font-medium text-primary border border-outline-variant/40 transition-colors"
                  >
                    {preg}
                  </button>
                ))}
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                preguntarAbogadoIa(consulta);
              }}
              className="flex flex-col sm:flex-row gap-3"
            >
              <input
                type="text"
                value={consulta}
                onChange={(e) => setConsulta(e.target.value)}
                placeholder="Escribe tu duda aquí con tus propias palabras..."
                className="flex-1 px-4 py-3.5 rounded-xl bg-surface-container-low text-sm text-primary border border-outline-variant/40"
              />
              <button
                type="submit"
                disabled={consultando}
                className="btn-press px-6 py-3.5 rounded-xl bg-primary text-on-primary text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <Scale className="w-4 h-4" />
                {consultando ? "Consultando IA..." : "Preguntar"}
              </button>
            </form>

            {errorIa && (
              <p className="text-xs text-on-error-container bg-error-container p-3 rounded-xl">
                {errorIa}
              </p>
            )}

            {respuestaIa && (
              <div className="p-6 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-3 animate-enter">
                <h2 className="font-editorial text-2xl text-emerald-950">
                  {respuestaIa.resumen_corto}
                </h2>
                <p className="text-sm text-emerald-950/90 leading-relaxed">
                  {respuestaIa.respuesta}
                </p>
                {respuestaIa.normativa_citada && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {respuestaIa.normativa_citada.map((n, i) => (
                      <span
                        key={i}
                        className="px-2.5 py-1 rounded-full bg-white text-emerald-900 text-[11px] font-bold border border-emerald-200"
                      >
                        {n}
                      </span>
                    ))}
                  </div>
                )}
                <p className="text-[11px] text-emerald-800/80 pt-1">
                  {respuestaIa.aviso_legal}
                </p>
              </div>
            )}
          </div>
        )}

        {/* SUBMENÚ 2: CONTRATO, FIANZA, CERTIFICADO ENERGÉTICO Y FOTOS DE ESTANCIAS */}
        {tab === "fianza" && viviendaActiva && (
          <div className="space-y-6 animate-tab">
            {/* 3 Documentos Opcionales: Contrato, Depósito de Fianza y Certificado Energético */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                {
                  tipo: "contrato" as const,
                  titulo: "Contrato de Alquiler",
                  adjuntado: Boolean(viviendaActiva.urlContratoPdf),
                  subtitulo: viviendaActiva.urlContratoPdf
                    ? viviendaActiva.nombreContratoPdf || "Contrato adjuntado"
                    : "Opcional · Sin adjuntar aún",
                  url: viviendaActiva.urlContratoPdf,
                  icon: FileText,
                },
                {
                  tipo: "fianza" as const,
                  titulo: "Depósito de Fianza",
                  adjuntado: Boolean(viviendaActiva.urlResguardoFianza),
                  subtitulo: viviendaActiva.urlResguardoFianza
                    ? viviendaActiva.nombreResguardoFianza ||
                      "Resguardo de fianza adjuntado"
                    : `${viviendaActiva.fianzaEur} € · ${viviendaActiva.organismoFianza}`,
                  url: viviendaActiva.urlResguardoFianza,
                  icon: ShieldCheck,
                },
                {
                  tipo: "certificado_energetico" as const,
                  titulo: "Certificado Energético",
                  adjuntado: Boolean(viviendaActiva.urlCertificadoEnergetico),
                  subtitulo: viviendaActiva.urlCertificadoEnergetico
                    ? viviendaActiva.nombreCertificadoEnergetico ||
                      "Certificado energético adjuntado"
                    : "Etiqueta CEE · Opcional",
                  url: viviendaActiva.urlCertificadoEnergetico,
                  icon: Leaf,
                },
              ].map((doc) => {
                const Icon = doc.icon;
                return (
                  <div
                    key={doc.tipo}
                    className={`bg-surface-container-lowest rounded-2xl p-5 border flex flex-col justify-between gap-4 ${
                      doc.adjuntado
                        ? "border-emerald-200"
                        : "border-outline-variant/40"
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="w-10 h-10 rounded-xl bg-surface-container flex items-center justify-center text-secondary">
                          <Icon className="w-5 h-5" />
                        </div>
                        {doc.adjuntado && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 text-[10px] font-bold uppercase">
                            <CheckCircle2 className="w-3 h-3" />
                            {doc.tipo === "contrato"
                              ? "Contrato adjuntado"
                              : "Adjuntado"}
                          </span>
                        )}
                      </div>
                      <h2 className="font-editorial text-xl text-primary">
                        {doc.titulo}
                      </h2>
                      <p className="text-xs text-on-surface-variant break-words">
                        {doc.subtitulo}
                      </p>
                    </div>

                    <div className="space-y-2">
                      {/* Ver/descargar documento si existe */}
                      {doc.url && (
                        <a
                          href={doc.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          download
                          className="btn-press w-full py-2 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-950 border border-emerald-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                        >
                          Ver / descargar documento
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}

                      {/* SOLO el propietario puede adjuntar y analizar con IA (PRO) */}
                      {esPropietario && (
                        <>
                          <label className="btn-press w-full py-2 px-3 rounded-xl bg-surface-container hover:bg-surface-container-high text-primary text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer">
                            <FileUp className="w-3.5 h-3.5 text-secondary" />
                            {doc.url ? "Reemplazar archivo" : "Adjuntar PDF / Foto"}
                            <input
                              type="file"
                              accept="application/pdf,image/*"
                              onChange={(e) =>
                                handleSubirDocumento(doc.tipo, e.target.files?.[0])
                              }
                              className="hidden"
                            />
                          </label>

                          <button
                            type="button"
                            onClick={() =>
                              analizarDocumentoPro(doc.tipo, doc.subtitulo)
                            }
                            disabled={analizandoDoc === doc.tipo}
                            className="btn-press w-full py-2 px-3 rounded-xl bg-primary text-on-primary text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                          >
                            {tienePro ? (
                              <Sparkles className="w-3.5 h-3.5 text-secondary-fixed" />
                            ) : (
                              <Lock className="w-3.5 h-3.5 text-amber-300" />
                            )}
                            {analizandoDoc === doc.tipo
                              ? "Analizando..."
                              : "Analizar con IA (PRO)"}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Aviso Plan Pro si propietario Gratis intenta analizar documento con IA */}
            {mostrarAvisoProDoc && esPropietario && !tienePro && (
              <div className="p-5 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-enter">
                <div className="text-xs text-amber-950 space-y-1">
                  <strong className="inline-flex items-center gap-1.5 text-sm">
                    <Crown className="w-4 h-4 text-amber-700" />
                    Análisis de documentos con IA exclusivo del Plan Pro
                  </strong>
                  <p>
                    Subir y compartir el contrato, fianza y certificado energético
                    con tu inquilino es <strong>gratis</strong>. El análisis
                    automático con IA está incluido en el Plan Pro de propietarios.
                  </p>
                </div>
                <div className="flex gap-2 shrink-0">
                  <Link
                    href="/planes"
                    className="btn-press px-4 py-2.5 rounded-xl bg-primary text-on-primary text-xs font-bold"
                  >
                    Ver Plan Pro
                  </Link>
                  {usuario?.esDemo && (
                    <button
                      type="button"
                      onClick={alternarDemoPro}
                      className="btn-press px-3.5 py-2.5 rounded-xl bg-amber-200 text-amber-950 text-xs font-bold"
                    >
                      Probar Pro (Demo)
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Resultado del análisis IA PRO */}
            {resultadoDocIa && (
              <div className="p-6 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-3 animate-enter text-xs">
                <div className="flex items-center justify-between">
                  <strong className="font-editorial text-xl text-emerald-950">
                    Auditoría IA ({resultadoDocIa.tipo.replace("_", " ")}):{" "}
                    {resultadoDocIa.estado_cumplimiento}
                  </strong>
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold text-[10px]">
                    PLAN PRO
                  </span>
                </div>
                <p className="text-emerald-950">{resultadoDocIa.resumen}</p>
                {resultadoDocIa.puntos_clave && (
                  <ul className="list-disc pl-5 space-y-1 text-emerald-900">
                    {resultadoDocIa.puntos_clave.map((p, i) => (
                      <li key={i}>{p}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {/* Fotos del Estado Inicial de las Estancias */}
            <div className="bg-surface-container-lowest rounded-2xl p-6 sm:p-8 border border-outline-variant/40 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-editorial text-2xl text-primary">
                    Estado Inicial de las Estancias (Fianza)
                  </h2>
                  <p className="text-xs text-on-surface-variant mt-1">
                    {esPropietario
                      ? "Sube las fotos de cada estancia al entregar llaves para que tu inquilino valide el estado inicial."
                      : "Revisa las fotos subidas por el propietario y valida el estado inicial de la vivienda la primera vez que entras."}
                  </p>
                </div>

                {/* Validación única del inquilino (sin poder subir fotos) */}
                {!esPropietario && (
                  <div className="shrink-0">
                    {viviendaActiva.estadoInicialValidadoInquilino ? (
                      <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-100 text-emerald-900 text-xs font-bold">
                        <CheckCircle2 className="w-4 h-4" />
                        Estado validado ({viviendaActiva.estadoInicialValidadoFecha || "OK"})
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={validarEstadoInicialInquilino}
                        className="btn-press px-5 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-2"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Validar estado inicial del piso
                      </button>
                    )}
                  </div>
                )}

                {esPropietario && viviendaActiva.estadoInicialValidadoInquilino && (
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-100 text-emerald-900 text-xs font-bold shrink-0">
                    <CheckCircle2 className="w-4 h-4" />
                    Validado por el inquilino
                    {viviendaActiva.estadoInicialValidadoFecha
                      ? ` (${viviendaActiva.estadoInicialValidadoFecha})`
                      : ""}
                  </span>
                )}
              </div>

              {/* Formulario de subida de fotos: SOLO visible para el PROPIETARIO */}
              {esPropietario && (
                <form
                  onSubmit={handleGuardarFotoFianza}
                  className="p-5 rounded-xl bg-surface-container-low grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
                >
                  <div className="md:col-span-4 space-y-1">
                    <label className="text-xs font-semibold text-primary">
                      Estancia
                    </label>
                    <input
                      type="text"
                      required
                      value={estancia}
                      onChange={(e) => setEstancia(e.target.value)}
                      placeholder="Ej. Cocina y electrodomésticos"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-lowest text-xs text-primary"
                    />
                  </div>
                  <div className="md:col-span-4 space-y-1">
                    <label className="text-xs font-semibold text-primary">
                      Nota de estado
                    </label>
                    <input
                      type="text"
                      value={notaFoto}
                      onChange={(e) => setNotaFoto(e.target.value)}
                      placeholder="Ej. Encimera impecable, horno nuevo"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-lowest text-xs text-primary"
                    />
                  </div>
                  <div className="md:col-span-4 flex gap-2">
                    <label className="flex-1 btn-press px-3 py-2.5 rounded-xl bg-surface-container-lowest border border-outline-variant text-xs font-semibold text-primary inline-flex items-center justify-center gap-1.5 cursor-pointer">
                      <Camera className="w-4 h-4 text-secondary" />
                      {fotoUrlTemp ? "Foto lista" : "Subir foto"}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleArchivoFotoFianza}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="submit"
                      disabled={!fotoUrlTemp}
                      className="btn-press px-4 py-2.5 rounded-xl bg-primary text-on-primary text-xs font-semibold disabled:opacity-50"
                    >
                      Guardar
                    </button>
                  </div>
                </form>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {viviendaActiva.fotosEstadoInicial.length === 0 ? (
                  <p className="text-xs text-outline col-span-full">
                    Todavía no se han subido fotos del estado inicial.
                  </p>
                ) : (
                  viviendaActiva.fotosEstadoInicial.map((f) => (
                    <div
                      key={f.id}
                      className="rounded-xl overflow-hidden border border-outline-variant/40 bg-surface-container-low/50"
                    >
                      <img
                        src={f.url}
                        alt={f.estancia}
                        className="w-full h-40 object-cover"
                      />
                      <div className="p-3.5 space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <strong className="text-primary">{f.estancia}</strong>
                          <span className="text-[11px] text-outline">
                            {f.fecha}
                          </span>
                        </div>
                        <p className="text-xs text-on-surface-variant">
                          {f.nota}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* SUBMENÚ 3: CALCULADORA LEGAL SUBIDA 2 % */}
        {tab === "subida" && (
          <div className="bg-surface-container-lowest rounded-2xl p-6 sm:p-8 border border-outline-variant/40 shadow-xs space-y-5 max-w-2xl animate-tab">
            <h2 className="font-editorial text-2xl text-primary">
              Calculadora de Subida Legal (Tope 2 % RDL 29/2026)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-primary">
                  Renta actual (€/mes)
                </label>
                <input
                  type="number"
                  value={rentaCalc}
                  onChange={(e) => setRentaCalc(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low text-sm text-primary"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-primary">
                  Fecha firma contrato
                </label>
                <input
                  type="date"
                  value={fechaFirma}
                  onChange={(e) => setFechaFirma(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low text-sm text-primary"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-4 text-xs text-on-surface-variant">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={zonaTensionada}
                  onChange={(e) => setZonaTensionada(e.target.checked)}
                />
                Zona tensionada
              </label>
              {zonaTensionada && (
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={superaIndice}
                    onChange={(e) => setSuperaIndice(e.target.checked)}
                  />
                  Supera ya el índice oficial
                </label>
              )}
            </div>

            <div className="p-5 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1.5">
              <div className="flex justify-between items-baseline">
                <span className="text-xs font-bold uppercase text-emerald-800">
                  Máximo legal permitido
                </span>
                <span className="font-editorial text-3xl text-emerald-950">
                  {resultadoCalc.rentaNuevaEur.toFixed(2)} €
                </span>
              </div>
              <p className="text-xs font-bold text-emerald-800">
                +{resultadoCalc.subidaPermitidaPct.toFixed(2)} % (+
                {resultadoCalc.incrementoMensualEur.toFixed(2)} €/mes)
              </p>
              <p className="text-xs text-emerald-900 pt-1">
                {resultadoCalc.explicacion}
              </p>
            </div>
          </div>
        )}

        <FuentesOficialesBanner variant="compact" />
      </div>
    </AppShell>
  );
}
