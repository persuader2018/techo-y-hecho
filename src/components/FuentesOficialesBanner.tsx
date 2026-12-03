"use client";

import { ExternalLink, Landmark, ShieldAlert } from "lucide-react";

export const FUENTES_OFICIALES = [
  {
    nombre: "Ley de Arrendamientos Urbanos (LAU, Ley 29/1994 — BOE)",
    corto: "LAU (Ley 29/1994 · BOE)",
    descripcion:
      "Texto consolidado oficial en el Boletín Oficial del Estado sobre contratos de alquiler, actualización de renta, plazos y reparaciones.",
    url: "https://www.boe.es/buscar/act.php?id=BOE-A-1994-26003",
  },
  {
    nombre: "Ley por el derecho a la vivienda (Ley 12/2023 — BOE)",
    corto: "Ley 12/2023 de Vivienda (BOE)",
    descripcion:
      "Normativa estatal oficial sobre zonas tensionadas, límites de actualización y medidas de protección residencial.",
    url: "https://www.boe.es/buscar/act.php?id=BOE-A-2023-12203",
  },
  {
    nombre: "Instituto Nacional de Estadística (INE — IRAV e IPC)",
    corto: "INE (IRAV e IPC)",
    descripcion:
      "Organismo oficial que publica el Índice de Referencia de Arrendamientos de Vivienda (IRAV) y el IPC.",
    url: "https://www.ine.es/",
  },
  {
    nombre: "Ministerio de Vivienda y Agenda Urbana (Gobierno de España)",
    corto: "Ministerio de Vivienda (MIVAU)",
    descripcion:
      "Portal institucional oficial con el Sistema Estatal de Referencia de Precios del Alquiler e información pública sobre vivienda.",
    url: "https://www.mivau.gob.es/",
  },
] as const;

export interface FuentesOficialesBannerProps {
  variant?: "compact" | "full";
}

export default function FuentesOficialesBanner({
  variant = "compact",
}: FuentesOficialesBannerProps) {
  if (variant === "full") {
    return (
      <section
        id="fuentes-oficiales"
        aria-label="Fuentes oficiales y aviso de no afiliación gubernamental"
        className="scroll-mt-24 rounded-3xl bg-surface-container-lowest border border-outline-variant/60 p-6 sm:p-8 shadow-xs space-y-5"
      >
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-secondary-container/70 text-on-secondary-container flex items-center justify-center shrink-0">
            <Landmark className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-secondary">
              Transparencia y fuentes públicas
            </span>
            <h2 className="font-editorial text-2xl text-primary tracking-tight">
              Fuentes oficiales y aviso de no afiliación gubernamental
            </h2>
          </div>
        </div>

        <div className="rounded-2xl bg-amber-50/90 border border-amber-300/70 px-4 py-3.5 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-amber-800 shrink-0 mt-0.5" />
          <p className="text-xs sm:text-sm text-amber-950 leading-relaxed">
            <strong>Aviso de independencia:</strong> Techo y Hecho es una
            plataforma privada e independiente y{" "}
            <strong>
              no representa ni está afiliada a ninguna entidad gubernamental ni
              administración pública
            </strong>
            . La información jurídica y de plazos mostrada en la aplicación es
            meramente orientativa y puede verificarse directamente en las
            fuentes oficiales del Estado español:
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {FUENTES_OFICIALES.map((fuente) => (
            <a
              key={fuente.url}
              href={fuente.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group rounded-2xl bg-surface-container-low/75 hover:bg-secondary-container/35 border border-outline-variant/50 hover:border-secondary/40 p-4 transition-colors flex flex-col justify-between gap-2"
            >
              <div className="space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs sm:text-sm font-bold text-primary group-hover:text-secondary transition-colors">
                    {fuente.nombre}
                  </span>
                  <ExternalLink className="w-4 h-4 text-secondary shrink-0 mt-0.5" />
                </div>
                <p className="text-xs text-on-surface-variant leading-relaxed">
                  {fuente.descripcion}
                </p>
              </div>
              <span className="text-[11px] font-semibold text-secondary underline underline-offset-2 truncate">
                {fuente.url}
              </span>
            </a>
          ))}
        </div>
      </section>
    );
  }

  return (
    <div
      aria-label="Aviso de independencia y fuentes gubernamentales oficiales"
      className="rounded-2xl bg-surface-container-lowest/90 border border-outline-variant/50 p-4 space-y-3"
    >
      <div className="flex items-start gap-2.5">
        <Landmark className="w-4 h-4 text-secondary shrink-0 mt-0.5" />
        <p className="text-[11px] sm:text-xs text-on-surface-variant leading-relaxed">
          <strong className="text-primary">Aviso de independencia:</strong>{" "}
          Techo y Hecho es una plataforma privada e independiente y no
          representa ni está afiliada a ninguna entidad gubernamental ni
          administración pública. Fuentes oficiales consultables:
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {FUENTES_OFICIALES.map((fuente) => (
          <a
            key={fuente.url}
            href={fuente.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-surface-container-low hover:bg-secondary-container/50 border border-outline-variant/50 text-[11px] font-semibold text-primary hover:text-secondary transition-colors"
          >
            <span>{fuente.corto}</span>
            <ExternalLink className="w-3 h-3 text-secondary shrink-0" />
          </a>
        ))}
      </div>
    </div>
  );
}
