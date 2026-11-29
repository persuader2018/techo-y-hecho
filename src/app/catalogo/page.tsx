"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Award,
  CheckCircle2,
  Crown,
  Lock,
  MapPin,
  Search,
  Send,
  ShieldCheck,
  Users,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import { useApp } from "@/components/AppContext";
import {
  CATALOGO_INQUILINOS_DEMO,
  type CandidatoCatalogo,
} from "@/lib/demo-data";
import { calcularEsfuerzoSeguro } from "@/lib/inquicheck-engine";

export default function CatalogoInquilinosPage() {
  const { usuario, alternarDemoPro, mostrarToast } = useApp();
  const [busqueda, setBusqueda] = useState("");
  const [soloConPagos, setSoloConPagos] = useState(false);
  const [candidatoActivo, setCandidatoActivo] =
    useState<CandidatoCatalogo | null>(null);
  const [rentaSim, setRentaSim] = useState(1100);
  const [mensajePropuesta, setMensajePropuesta] = useState("");

  if (usuario && usuario.rol !== "propietario") {
    return (
      <AppShell>
        <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
          <h1 className="font-editorial text-3xl text-primary">
            Catálogo exclusivo para Propietarios
          </h1>
          <p className="text-sm text-on-surface-variant">
            Como inquilino, gestiona tu perfil y solvencia desde tu Pasaporte.
          </p>
          <Link
            href="/pasaporte"
            className="btn-press inline-flex px-6 py-3 rounded-xl bg-primary text-on-primary text-xs font-semibold"
          >
            Ir a mi Pasaporte
          </Link>
        </div>
      </AppShell>
    );
  }

  const tienePro = Boolean(usuario?.esPro);

  const filtrados = CATALOGO_INQUILINOS_DEMO.filter((c) => {
    const q = busqueda.trim().toLowerCase();
    const coincideTexto =
      !q ||
      c.zonaBusqueda.toLowerCase().includes(q) ||
      c.ocupaciones.join(" ").toLowerCase().includes(q) ||
      c.alias.toLowerCase().includes(q);
    const coincidePagos = !soloConPagos || c.pagosPuntualesPct !== null;
    return coincideTexto && coincidePagos;
  });

  const esfuerzo = candidatoActivo
    ? calcularEsfuerzoSeguro(rentaSim, candidatoActivo.ingresosNetosEur)
    : null;

  return (
    <AppShell>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12 space-y-6 animate-enter">
        {/* Cabecera */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-extrabold uppercase tracking-wider inline-flex items-center gap-1">
                <Crown className="w-3.5 h-3.5" />
                Función Plan Pro
              </span>
              <span className="text-xs text-outline">
                Perfiles anonimizados (Custodia Cero RGPD)
              </span>
            </div>
            <h1 className="font-editorial text-3xl sm:text-4xl text-primary font-normal">
              Catálogo de Inquilinos con Pasaporte
            </h1>
            <p className="text-sm text-on-surface-variant mt-1">
              Encuentra inquilinos con solvencia auditada y, cuando está
              disponible, su historial real de pagos puntuales.
            </p>
          </div>

          {usuario?.esDemo && (
            <button
              type="button"
              onClick={alternarDemoPro}
              className="btn-press px-4 py-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-bold inline-flex items-center gap-1.5 self-start md:self-auto"
            >
              <Crown className="w-4 h-4" />
              {tienePro
                ? "Ver cómo se ve en Plan Gratis"
                : "Previsualizar desbloqueado (Demo Pro)"}
            </button>
          )}
        </div>

        {/* Muro elegante Plan Pro si el propietario es Gratis */}
        {!tienePro ? (
          <div className="space-y-6">
            <div className="bg-primary text-on-primary rounded-2xl p-8 sm:p-10 flex flex-col lg:flex-row items-center justify-between gap-8 shadow-md">
              <div className="space-y-3 max-w-2xl">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/20 text-amber-200 text-xs font-bold uppercase tracking-wider">
                  <Lock className="w-3.5 h-3.5" />
                  Exclusivo Versión Pro para Propietarios
                </span>
                <h2 className="font-editorial text-3xl font-normal">
                  Desbloquea el Catálogo de Inquilinos Verificados
                </h2>
                <p className="text-sm text-primary-fixed-dim leading-relaxed">
                  Accede a perfiles con solvencia auditada (Custodia Cero),
                  historial real de pagos puntuales y contacto directo sin
                  intermediarios. Además, el Plan Pro incluye viviendas
                  ilimitadas y análisis con IA de contratos, fianzas y
                  certificados energéticos.
                </p>
              </div>
              <div className="flex flex-col gap-2.5 shrink-0 w-full lg:w-auto">
                <Link
                  href="/planes"
                  className="btn-press px-6 py-3.5 rounded-xl bg-surface text-primary text-xs font-bold text-center inline-flex items-center justify-center gap-2 hover:bg-surface-container-high"
                >
                  <Crown className="w-4 h-4 text-amber-700" />
                  Ver Plan Pro y activar (Stripe)
                </Link>
                {usuario?.esDemo && (
                  <button
                    type="button"
                    onClick={alternarDemoPro}
                    className="btn-press px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-surface-bright text-xs font-semibold"
                  >
                    Probar vista Pro en modo Demo
                  </button>
                )}
              </div>
            </div>

            {/* Vista previa difuminada */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 opacity-60 pointer-events-none select-none blur-[2px]">
              {CATALOGO_INQUILINOS_DEMO.slice(0, 2).map((c) => (
                <div
                  key={c.id}
                  className="bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/40 space-y-3"
                >
                  <div className="flex justify-between">
                    <span className="font-editorial text-2xl text-primary">
                      {c.alias}
                    </span>
                    <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 text-xs font-bold">
                      {c.solvencyScore}/100
                    </span>
                  </div>
                  <p className="text-xs text-on-surface-variant">
                    {c.zonaBusqueda} · Renta máx. {c.rentaMaxima35Eur} €
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          /* Vista PRO desbloqueada */
          <div className="space-y-6">
            {/* Buscador y filtros */}
            <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/40 flex flex-col sm:flex-row gap-3 items-center">
              <div className="relative flex-1 w-full">
                <Search className="w-4 h-4 text-outline absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="Buscar por zona, municipio o profesión..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-surface-container-low text-sm text-primary"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-primary cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={soloConPagos}
                  onChange={(e) => setSoloConPagos(e.target.checked)}
                />
                Solo con historial de pagos puntuales
              </label>
            </div>

            {/* Grid de tarjetas anonimizadas */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {filtrados.map((c) => (
                <article
                  key={c.id}
                  className="editorial-card bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/40 shadow-xs flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="font-mono text-[11px] text-outline">
                          {c.codigoPasaporte} · {c.numTitulares} titular(es) ·{" "}
                          {c.vinculo}
                        </span>
                        <h2 className="font-editorial text-2xl text-primary">
                          {c.alias}
                        </h2>
                        <p className="text-xs text-on-surface-variant inline-flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3.5 h-3.5 text-secondary" />
                          {c.zonaBusqueda}
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="inline-block px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 text-xs font-bold">
                          Solvencia {c.solvencyScore}/100
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 text-xs">
                      {c.ocupaciones.map((oc, idx) => (
                        <span
                          key={idx}
                          className="px-2.5 py-1 rounded-lg bg-surface-container-low text-primary font-semibold"
                        >
                          {oc}
                        </span>
                      ))}
                      <span className="px-2.5 py-1 rounded-lg bg-secondary-container/50 text-on-secondary-container font-semibold">
                        Renta máx. 35 %: {c.rentaMaxima35Eur} €/mes
                      </span>
                    </div>

                    {/* Mejora solicitada: Pagos puntuales si están disponibles */}
                    {c.pagosPuntualesPct !== null ? (
                      <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between text-xs text-emerald-950">
                        <span className="inline-flex items-center gap-1.5 font-bold">
                          <Award className="w-4 h-4 text-emerald-700" />
                          Pagos puntuales verificados: {c.pagosPuntualesPct} %
                        </span>
                        <span>{c.mesesVerificados} meses</span>
                      </div>
                    ) : (
                      <div className="p-3 rounded-xl bg-surface-container-low text-xs text-outline">
                        Solvencia verificada · Sin historial previo de rentas en
                        la plataforma todavía.
                      </div>
                    )}

                    {/* Referencia SIN teléfono directo */}
                    {c.autorizaContactoAnteriorCasero && (
                      <p className="text-xs text-secondary font-semibold inline-flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        El anterior propietario autorizaría ponerse en contacto
                        como referencia
                      </p>
                    )}

                    <p className="text-xs text-on-surface-variant italic">
                      “{c.presentacion}”
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setCandidatoActivo(c);
                      setRentaSim(Math.min(1200, c.rentaMaxima35Eur));
                    }}
                    className="btn-press w-full py-2.5 rounded-xl bg-primary text-on-primary text-xs font-bold inline-flex items-center justify-center gap-1.5"
                  >
                    <Users className="w-4 h-4" />
                    Simular renta y contactar candidato
                  </button>
                </article>
              ))}
            </div>

            {/* Modal detalle + simulador 35% + contacto */}
            {candidatoActivo && esfuerzo && (
              <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
                <div className="bg-surface-container-lowest rounded-2xl max-w-lg w-full p-6 sm:p-8 space-y-5 shadow-xl animate-enter">
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-[11px] font-bold uppercase text-secondary">
                        Pasaporte {candidatoActivo.codigoPasaporte}
                      </span>
                      <h3 className="font-editorial text-2xl text-primary">
                        {candidatoActivo.alias}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCandidatoActivo(null)}
                      className="text-xs font-semibold text-outline hover:text-primary"
                    >
                      Cerrar
                    </button>
                  </div>

                  <div className="p-4 rounded-xl bg-surface-container-low space-y-2 text-xs">
                    <div className="flex justify-between font-bold text-primary">
                      <span>Simulador de esfuerzo (seguro impago 35 %):</span>
                      <span className="text-secondary">{esfuerzo.etiqueta}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <input
                        type="range"
                        min={500}
                        max={2500}
                        step={25}
                        value={rentaSim}
                        onChange={(e) => setRentaSim(Number(e.target.value))}
                        className="flex-1 accent-secondary"
                      />
                      <span className="font-mono font-bold text-primary w-20 text-right">
                        {rentaSim} €/mes
                      </span>
                    </div>
                    <p className="text-on-surface-variant">{esfuerzo.mensaje}</p>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-primary block">
                      Enviar propuesta anónima al buzón del inquilino
                    </label>
                    <textarea
                      rows={3}
                      value={mensajePropuesta}
                      onChange={(e) => setMensajePropuesta(e.target.value)}
                      placeholder="Indica zona de tu vivienda, renta propuesta y disponibilidad para visita..."
                      className="w-full p-3 rounded-xl bg-surface-container-low text-xs text-primary"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      mostrarToast(
                        `Propuesta enviada al buzón privado de ${candidatoActivo.alias}.`
                      );
                      setMensajePropuesta("");
                      setCandidatoActivo(null);
                    }}
                    className="btn-press w-full py-3 rounded-xl bg-secondary text-on-secondary text-xs font-bold inline-flex items-center justify-center gap-1.5"
                  >
                    <Send className="w-4 h-4" />
                    Enviar propuesta privada (Custodia Cero)
                  </button>
                  <p className="text-[11px] text-outline flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-secondary shrink-0" />
                    El candidato decide si acepta y comparte sus datos de visita.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
