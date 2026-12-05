"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Droplets,
  FileUp,
  Flame,
  Home,
  Plus,
  Sparkles,
  Wifi,
  Zap,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import { formatearDiaPago, useApp } from "@/components/AppContext";
import { estaRentaVencida } from "@/lib/impago-legal";
import type { MovimientoDemo } from "@/lib/demo-data";

type SubTab = "rentas" | "suministros" | "nuevo";

const CATEGORIAS_SUMINISTROS = [
  { key: "luz", label: "Luz", icon: Zap, color: "bg-amber-500" },
  { key: "agua", label: "Agua", icon: Droplets, color: "bg-sky-600" },
  { key: "gas", label: "Gas", icon: Flame, color: "bg-orange-500" },
  { key: "internet", label: "Internet", icon: Wifi, color: "bg-secondary" },
] as const;

export default function PagosPage() {
  const {
    usuario,
    viviendaActiva,
    marcarMovimientoPagado,
    verificarMovimientoPropietario,
    crearMovimiento,
  } = useApp();

  const esPropietario = usuario?.rol === "propietario";
  const [tab, setTab] = useState<SubTab>("rentas");
  const [mostrarPagados, setMostrarPagados] = useState(false);

  // Nuevo recibo manual
  const [tipoRecibo, setTipoRecibo] = useState<MovimientoDemo["tipo"]>("luz");
  const [concepto, setConcepto] = useState("");
  const [periodo, setPeriodo] = useState("Diciembre 2026");
  const [importe, setImporte] = useState("");

  // Lector OCR IA (PDF + Foto cámara/galería + texto opcional)
  const [textoFactura, setTextoFactura] = useState("");
  const [archivoFactura, setArchivoFactura] = useState<File | null>(null);
  const [analizandoIa, setAnalizandoIa] = useState(false);
  const [resultadoIa, setResultadoIa] = useState<{
    tipo: string;
    concepto: string;
    proveedor?: string;
    fecha?: string;
    periodo_mes: string;
    importe_total_eur: number;
    recomendacion_ahorro?: string;
  } | null>(null);
  const [errorIa, setErrorIa] = useState<string | null>(null);

  if (!viviendaActiva) {
    return (
      <AppShell>
        <div className="max-w-xl mx-auto px-4 py-14 text-center space-y-4">
          <img
            src="/images/llaves-contrato.jpg"
            alt="Sin vivienda vinculada"
            className="w-48 h-32 rounded-2xl object-cover mx-auto border border-outline-variant/50"
          />
          <h1 className="font-editorial text-3xl text-primary">
            Aún no hay pagos registrados
          </h1>
          <p className="text-sm text-on-surface-variant">
            {esPropietario
              ? "Da de alta tu primera vivienda para empezar a verificar rentas y recibos."
              : "Vincula el código de tu vivienda en Mi Piso para ver tus rentas y suministros."}
          </p>
        </div>
      </AppShell>
    );
  }

  const rentas = viviendaActiva.movimientos.filter(
    (m) => m.tipo === "renta" || m.tipo === "compensacion"
  );
  const suministros = viviendaActiva.movimientos.filter(
    (m) => m.tipo !== "renta" && m.tipo !== "compensacion"
  );

  const listaActual = tab === "rentas" ? rentas : suministros;

  const ordenarRecibosRecientes = (items: MovimientoDemo[]) =>
    [...items].sort((a, b) => {
      const refA = (a.mesReferencia || "").trim();
      const refB = (b.mesReferencia || "").trim();
      if (refA !== refB) return refB.localeCompare(refA);
      const limA = (a.fechaLimitePago || "").trim();
      const limB = (b.fechaLimitePago || "").trim();
      if (limA !== limB) return limB.localeCompare(limA);
      return (b.periodoMes || "").localeCompare(a.periodoMes || "");
    });

  const listaOrdenada = ordenarRecibosRecientes(listaActual);
  const recibosActivos = listaOrdenada.filter(
    (m) => m.estado !== "verificado_propietario"
  );
  const recibosPagados = listaOrdenada.filter(
    (m) => m.estado === "verificado_propietario"
  );

  const sumarEstado = (
    items: MovimientoDemo[],
    filtro: "pagado" | "pendiente"
  ) =>
    items
      .filter((m) =>
        filtro === "pagado"
          ? m.estado === "verificado_propietario" ||
            m.estado === "pagado_inquilino"
          : m.estado === "pendiente"
      )
      .reduce((acc, m) => acc + m.importeEur, 0);

  const totalPagadoActual = sumarEstado(listaActual, "pagado");
  const totalPendienteActual = sumarEstado(listaActual, "pendiente");

  const resumenCategorias = CATEGORIAS_SUMINISTROS.map((cat) => {
    const items = suministros.filter((s) => s.tipo === cat.key);
    const pagado = sumarEstado(items, "pagado");
    const pendiente = sumarEstado(items, "pendiente");
    return { ...cat, pagado, pendiente, total: pagado + pendiente };
  });
  const maxCategoria = Math.max(1, ...resumenCategorias.map((c) => c.total));

  const diaPagoTexto = formatearDiaPago(
    viviendaActiva.diaPagoMes,
    viviendaActiva.rangoPagoFin
  );

  const handleCrearRecibo = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(importe);
    if (!concepto.trim() || !num) return;
    crearMovimiento({
      tipo: tipoRecibo,
      concepto: concepto.trim(),
      periodoMes: periodo,
      importeEur: num,
      fechaVencimiento: `${diaPagoTexto} (${periodo})`,
    });
    setConcepto("");
    setImporte("");
    setTab(tipoRecibo === "renta" ? "rentas" : "suministros");
  };

  const analizarFacturaConIA = async (fileOverride?: File) => {
    const fileToSend = fileOverride ?? archivoFactura;
    if (!fileToSend && !textoFactura.trim()) {
      setErrorIa(
        "Sube un PDF, haz una foto al recibo o pega el texto de la factura para analizarla."
      );
      return;
    }

    setAnalizandoIa(true);
    setErrorIa(null);
    setResultadoIa(null);
    try {
      let res: Response;
      if (fileToSend) {
        const fd = new FormData();
        fd.append("file", fileToSend);
        if (textoFactura.trim()) {
          fd.append("textoFactura", textoFactura.trim());
        }
        res = await fetch("/api/ia/suministros", {
          method: "POST",
          body: fd,
        });
      } else {
        res = await fetch("/api/ia/suministros", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ textoFactura: textoFactura.trim() }),
        });
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error al analizar factura");
      setResultadoIa(data);
    } catch (err) {
      setErrorIa(err instanceof Error ? err.message : "Error inesperado");
    } finally {
      setAnalizandoIa(false);
    }
  };

  const handleSeleccionArchivo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setArchivoFactura(file);
    void analizarFacturaConIA(file);
    e.target.value = "";
  };

  return (
    <AppShell>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12 space-y-6 animate-enter">
        {/* Cabecera limpia */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-editorial text-3xl sm:text-4xl text-primary font-normal">
              {esPropietario
                ? "Recibos y Verificación de Pagos"
                : "Mis Pagos y Facturas"}
            </h1>
            <p className="text-sm text-on-surface-variant mt-1">
              {viviendaActiva.alias} · Pago habitual:{" "}
              <strong className="text-primary">{diaPagoTexto}</strong> ·{" "}
              {esPropietario
                ? "Pasa recibos, verifica pagos o márcalos pagados directamente"
                : "Consulta los recibos de tu vivienda y márcalos como pagados"}
            </p>
          </div>

          <div className="inline-flex bg-surface-container-low p-1 rounded-xl border border-outline-variant/40 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => {
                setTab("rentas");
                setMostrarPagados(false);
              }}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all inline-flex items-center gap-1.5 ${
                tab === "rentas"
                  ? "bg-primary text-on-primary shadow-xs"
                  : "text-on-surface-variant hover:text-primary"
              }`}
            >
              <Home className="w-3.5 h-3.5" />
              Rentas
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("suministros");
                setMostrarPagados(false);
              }}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all inline-flex items-center gap-1.5 ${
                tab === "suministros"
                  ? "bg-primary text-on-primary shadow-xs"
                  : "text-on-surface-variant hover:text-primary"
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              Suministros
            </button>
            {esPropietario && (
              <button
                type="button"
                onClick={() => setTab("nuevo")}
                className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all inline-flex items-center gap-1.5 ${
                  tab === "nuevo"
                    ? "bg-secondary text-on-secondary shadow-xs"
                    : "text-on-surface-variant hover:text-primary"
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                Pasar recibo / IA
              </button>
            )}
          </div>
        </div>

        {/* Vista RENTAS o SUMINISTROS */}
        {tab !== "nuevo" && (() => {
          const renderTarjetaRecibo = (mov: MovimientoDemo) => {
            const estaPagado = mov.estado === "verificado_propietario";
            const esperandoConfirm = mov.estado === "pagado_inquilino";
            const vencido = estaRentaVencida({
              tipo: mov.tipo,
              estado: mov.estado,
              fechaLimitePago: mov.fechaLimitePago,
              mesReferencia: mov.mesReferencia,
              diaPagoMes: viviendaActiva.diaPagoMes,
              rangoPagoFin: viviendaActiva.rangoPagoFin,
            });

            return (
              <div
                key={mov.id}
                className={`rounded-2xl p-5 border space-y-3 ${
                  estaPagado
                    ? "bg-surface-container-lowest border-emerald-200"
                    : esperandoConfirm
                    ? "bg-surface-container-lowest border-sky-200"
                    : vencido
                    ? "bg-red-50/70 border-2 border-red-400"
                    : "bg-surface-container-lowest border-amber-300"
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                          estaPagado
                            ? "bg-emerald-100 text-emerald-900"
                            : esperandoConfirm
                            ? "bg-sky-100 text-sky-900"
                            : vencido
                            ? "bg-red-600 text-white"
                            : "bg-amber-100 text-amber-900"
                        }`}
                      >
                        {estaPagado
                          ? mov.esHistoricoInicial
                            ? "Pagado (histórico inicial)"
                            : "Pagado"
                          : esperandoConfirm
                          ? "Pagado (pendiente confirmar propietario)"
                          : vencido
                          ? "Vencido · Impagado"
                          : "Pendiente"}
                      </span>
                      <span className="text-xs text-outline">
                        {mov.periodoMes} · Plazo: {mov.fechaVencimiento}
                      </span>
                    </div>
                    <h3 className="font-semibold text-sm text-primary">
                      {mov.concepto}
                    </h3>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    <span
                      className={`font-editorial text-2xl tabular-nums whitespace-nowrap ${
                        vencido ? "text-red-800" : "text-primary"
                      }`}
                    >
                      {mov.importeEur.toFixed(2)} €
                    </span>

                    {/* Inquilino: SOLO botón Marcar como pagado (cero Stripe) */}
                    {!esPropietario && mov.estado === "pendiente" && (
                      <button
                        type="button"
                        onClick={() => marcarMovimientoPagado(mov.id)}
                        className="btn-press px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold"
                      >
                        Marcar como pagado
                      </button>
                    )}

                    {/* Propietario: puede marcar directamente como pagado incluso si el inquilino no lo marcó */}
                    {esPropietario && mov.estado === "pendiente" && (
                      <button
                        type="button"
                        onClick={() => verificarMovimientoPropietario(mov.id)}
                        className="btn-press px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold"
                      >
                        Marcar pagado (propietario)
                      </button>
                    )}

                    {esPropietario && mov.estado === "pagado_inquilino" && (
                      <button
                        type="button"
                        onClick={() => verificarMovimientoPropietario(mov.id)}
                        className="btn-press px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold"
                      >
                        Verificar pago recibido
                      </button>
                    )}
                  </div>
                </div>

                {/* Aviso legal claro cuando la mensualidad está vencida */}
                {vencido && (
                  <div className="p-3 rounded-xl bg-red-100/80 border border-red-300 text-xs text-red-950 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                    <p className="leading-relaxed">
                      <strong>Plazo de pago vencido (Art. 17 y 27.2.a LAU):</strong>{" "}
                      Ha finalizado el plazo ordinario de abono de esta
                      mensualidad ({diaPagoTexto}).{" "}
                      {esPropietario
                        ? "Si ya recibiste la transferencia, pulsa «Marcar pagado (propietario)» para cerrar el aviso."
                        : "Si ya realizaste la transferencia, pulsa «Marcar como pagado» para notificar a tu propietario y evitar incidencias contractuales."}
                    </p>
                  </div>
                )}
              </div>
            );
          };

          return (
          <>
            {/* Resumen superior: para propietario muestra Pagado + Pendiente; para inquilino solo Pendiente */}
            <div
              className={`grid grid-cols-1 gap-4 ${
                esPropietario ? "sm:grid-cols-2" : ""
              }`}
            >
              {esPropietario && (
                <div className="rounded-2xl p-5 bg-emerald-50 border-2 border-emerald-200 flex items-center justify-between">
                  <div>
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-800">
                      <CheckCircle2 className="w-4 h-4" />
                      Ya Pagado ({tab === "rentas" ? "Rentas" : "Suministros"})
                    </span>
                    <p className="font-editorial text-3xl text-emerald-950 mt-1 tabular-nums">
                      {totalPagadoActual.toFixed(2)} €
                    </p>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-emerald-200/80 text-emerald-900 text-xs font-bold">
                    Al día
                  </span>
                </div>
              )}

              <div className="rounded-2xl p-5 bg-amber-50 border-2 border-amber-200 flex items-center justify-between">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-800">
                    <Clock className="w-4 h-4" />
                    Pendiente de Pago
                  </span>
                  <p className="font-editorial text-3xl text-amber-950 mt-1 tabular-nums">
                    {totalPendienteActual.toFixed(2)} €
                  </p>
                </div>
                <span className="px-3 py-1 rounded-full bg-amber-200/80 text-amber-900 text-xs font-bold">
                  {listaActual.filter((m) => m.estado === "pendiente").length}{" "}
                  recibos
                </span>
              </div>
            </div>

            {/* Gráfico visual agrupado SOLO en pestaña Suministros */}
            {tab === "suministros" && (
              <div className="bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/40 shadow-xs space-y-4">
                <h2 className="font-editorial text-xl text-primary">
                  Resumen por tipo de suministro
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {resumenCategorias.map((cat) => {
                    const Icon = cat.icon;
                    const baseBarra = esPropietario ? cat.total : cat.pendiente;
                    const maxBarra = esPropietario
                      ? maxCategoria
                      : Math.max(
                          1,
                          ...resumenCategorias.map((c) => c.pendiente)
                        );
                    const ancho = Math.round((baseBarra / maxBarra) * 100);
                    return (
                      <div
                        key={cat.key}
                        className="p-4 rounded-xl bg-surface-container-low space-y-2.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-primary">
                            <Icon className="w-4 h-4 text-secondary" />
                            {cat.label}
                          </span>
                          <span className="font-semibold text-sm text-primary tabular-nums">
                            {esPropietario
                              ? `${cat.total.toFixed(2)} €`
                              : `${cat.pendiente.toFixed(2)} €`}
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-surface-container-highest overflow-hidden">
                          <div
                            className={`h-full rounded-full ${cat.color}`}
                            style={{
                              width: `${baseBarra > 0 ? Math.max(8, ancho) : 0}%`,
                            }}
                          />
                        </div>
                        {esPropietario ? (
                          <div className="flex justify-between text-[11px]">
                            <span className="text-emerald-800 font-semibold">
                              Pagado: {cat.pagado.toFixed(0)} €
                            </span>
                            <span className="text-amber-800 font-semibold">
                              Pend: {cat.pendiente.toFixed(0)} €
                            </span>
                          </div>
                        ) : (
                          <div className="flex justify-between text-[11px]">
                            <span
                              className={
                                cat.pendiente > 0
                                  ? "text-amber-800 font-semibold"
                                  : "text-emerald-800 font-semibold"
                              }
                            >
                              {cat.pendiente > 0 ? "Pendiente" : "Al día"}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Listado compacto: los más recientes/pendientes arriba; los ya pagados ocultos por defecto */}
            <div className="space-y-3">
              {recibosActivos.length > 0 ? (
                recibosActivos.map(renderTarjetaRecibo)
              ) : (
                <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center gap-3 text-sm text-emerald-950 font-semibold">
                  <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                  ¡Todo al día! No tienes recibos pendientes en esta sección.
                </div>
              )}

              {recibosPagados.length > 0 && (
                <div className="pt-2 space-y-3">
                  <button
                    type="button"
                    onClick={() => setMostrarPagados((prev) => !prev)}
                    className="btn-press w-full py-3 px-4 rounded-xl bg-surface-container-low hover:bg-surface-container border border-outline-variant/40 text-xs font-bold text-primary inline-flex items-center justify-center gap-2"
                  >
                    {mostrarPagados ? (
                      <>
                        <ChevronUp className="w-4 h-4 text-secondary" />
                        Ocultar recibos pagados
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-4 h-4 text-secondary" />
                        Ver recibos ya pagados ({recibosPagados.length})
                      </>
                    )}
                  </button>

                  {mostrarPagados && (
                    <div className="space-y-3 animate-enter">
                      {recibosPagados.map(renderTarjetaRecibo)}
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
          );
        })()}

        {/* Pestaña 3: Subir recibo (PDF o Foto cámara/galería) o añadir manual */}
        {tab === "nuevo" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-enter">
            <div className="bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/40 space-y-4">
              <div className="flex items-center gap-2 text-secondary text-xs font-bold uppercase tracking-wider">
                <Sparkles className="w-4 h-4" />
                Lector Automático de Recibos IA (PDF o Foto)
              </div>

              <p className="text-xs text-on-surface-variant leading-relaxed">
                Sube una factura en <strong>PDF</strong>, elige una foto de tu{" "}
                <strong>galería</strong> o haz una foto directa con la{" "}
                <strong>cámara</strong>. La IA extraerá el importe, proveedor y
                fecha automáticamente.
              </p>

              {/* Dos opciones claras: Subir PDF/Galería + Hacer foto con cámara */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="btn-press py-3 px-3.5 rounded-xl bg-primary text-on-primary text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer">
                  <FileUp className="w-4 h-4 text-secondary-fixed" />
                  Subir PDF o galería
                  <input
                    type="file"
                    accept="application/pdf,image/*"
                    onChange={handleSeleccionArchivo}
                    className="hidden"
                  />
                </label>

                <label className="btn-press py-3 px-3.5 rounded-xl bg-secondary text-on-secondary text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer">
                  <Camera className="w-4 h-4" />
                  Hacer foto con cámara
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleSeleccionArchivo}
                    className="hidden"
                  />
                </label>
              </div>

              {archivoFactura && (
                <div className="px-3 py-2 rounded-xl bg-surface-container-low text-xs text-primary flex items-center justify-between gap-2">
                  <span className="truncate font-medium">
                    Archivo: {archivoFactura.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => setArchivoFactura(null)}
                    className="text-outline underline shrink-0"
                  >
                    Quitar
                  </button>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-outline">
                  O pega el texto de la factura (opcional)
                </label>
                <textarea
                  rows={3}
                  value={textoFactura}
                  onChange={(e) => setTextoFactura(e.target.value)}
                  placeholder="Ej. Iberdrola · Factura luz Diciembre 2026 · Total: 58,90 EUR"
                  className="w-full p-3 rounded-xl bg-surface-container-low text-xs text-primary border border-outline-variant/40"
                />
              </div>

              <button
                type="button"
                onClick={() => analizarFacturaConIA()}
                disabled={analizandoIa}
                className="btn-press w-full py-3 rounded-xl bg-surface-container text-primary hover:bg-surface-container-high text-xs font-bold disabled:opacity-60"
              >
                {analizandoIa
                  ? "Analizando recibo con IA..."
                  : "Analizar recibo ahora"}
              </button>

              {errorIa && (
                <p className="text-xs text-on-error-container bg-error-container p-3 rounded-xl">
                  {errorIa}
                </p>
              )}

              {resultadoIa && (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2 text-xs">
                  <div className="flex justify-between font-bold text-emerald-950 gap-2">
                    <span>{resultadoIa.concepto}</span>
                    <span className="whitespace-nowrap">
                      {Number(resultadoIa.importe_total_eur).toFixed(2)} €
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-emerald-900">
                    {resultadoIa.proveedor && (
                      <span>
                        <strong>Proveedor:</strong> {resultadoIa.proveedor}
                      </span>
                    )}
                    {resultadoIa.fecha && (
                      <span>
                        <strong>Fecha:</strong> {resultadoIa.fecha}
                      </span>
                    )}
                    <span>
                      <strong>Periodo:</strong>{" "}
                      {resultadoIa.periodo_mes || periodo}
                    </span>
                  </div>
                  {resultadoIa.recomendacion_ahorro && (
                    <p className="text-emerald-900">
                      {resultadoIa.recomendacion_ahorro}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const tipoValido = (
                        ["renta", "luz", "agua", "gas", "internet"].includes(
                          resultadoIa.tipo
                        )
                          ? resultadoIa.tipo
                          : "luz"
                      ) as MovimientoDemo["tipo"];
                      crearMovimiento({
                        tipo: tipoValido,
                        concepto: resultadoIa.concepto,
                        periodoMes: resultadoIa.periodo_mes || periodo,
                        importeEur: Number(resultadoIa.importe_total_eur) || 0,
                        fechaVencimiento: `${diaPagoTexto} (${
                          resultadoIa.periodo_mes || periodo
                        })`,
                      });
                      setResultadoIa(null);
                      setArchivoFactura(null);
                      setTextoFactura("");
                      setTab(tipoValido === "renta" ? "rentas" : "suministros");
                    }}
                    className="btn-press w-full py-2.5 rounded-xl bg-secondary text-on-secondary font-semibold"
                  >
                    Guardar recibo en la vivienda
                  </button>
                </div>
              )}
            </div>

            <form
              onSubmit={handleCrearRecibo}
              className="bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/40 space-y-4"
            >
              <div className="flex items-center gap-2 text-primary text-xs font-bold uppercase tracking-wider">
                <Plus className="w-4 h-4 text-secondary" />
                Añadir recibo manual
              </div>
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={tipoRecibo}
                  onChange={(e) =>
                    setTipoRecibo(e.target.value as MovimientoDemo["tipo"])
                  }
                  className="px-3 py-2.5 rounded-xl bg-surface-container-low text-xs text-primary"
                >
                  <option value="renta">Renta mensual</option>
                  <option value="luz">Luz</option>
                  <option value="agua">Agua</option>
                  <option value="gas">Gas</option>
                  <option value="internet">Internet</option>
                </select>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={importe}
                  onChange={(e) => setImporte(e.target.value)}
                  placeholder="Importe (€)"
                  className="px-3 py-2.5 rounded-xl bg-surface-container-low text-xs text-primary"
                />
              </div>
              <input
                type="text"
                required
                value={concepto}
                onChange={(e) => setConcepto(e.target.value)}
                placeholder="Concepto (ej. Factura agua diciembre)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low text-xs text-primary"
              />
              <input
                type="text"
                value={periodo}
                onChange={(e) => setPeriodo(e.target.value)}
                placeholder="Mes"
                className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low text-xs text-primary"
              />
              <button
                type="submit"
                className="btn-press w-full py-3 rounded-xl bg-primary text-on-primary text-xs font-semibold"
              >
                Guardar recibo
              </button>
            </form>
          </div>
        )}
      </div>
    </AppShell>
  );
}
