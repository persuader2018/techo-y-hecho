"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Award,
  Building2,
  CheckCircle2,
  CreditCard,
  Crown,
  FileText,
  HelpCircle,
  Home,
  LogIn,
  ShieldCheck,
  Users,
  Wrench,
} from "lucide-react";
import { useApp } from "./AppContext";
import CuentaNotificacionesMenu from "./CuentaNotificacionesMenu";
import FuentesOficialesBanner from "./FuentesOficialesBanner";

const NAV_INQUILINO = [
  { href: "/portal", label: "Mi Piso", mobileLabel: "Piso", icon: Home, pro: false },
  { href: "/pagos", label: "Pagos", mobileLabel: "Pagos", icon: CreditCard, pro: false },
  { href: "/averias", label: "Averías", mobileLabel: "Averías", icon: Wrench, pro: false },
  { href: "/contrato", label: "Legal y Fianza", mobileLabel: "Legal", icon: FileText, pro: false },
  { href: "/pasaporte", label: "Pasaporte", mobileLabel: "Pasaporte", icon: Award, pro: false },
  { href: "/ayuda", label: "Ayuda", mobileLabel: "Ayuda", icon: HelpCircle, pro: false },
];

const NAV_PROPIETARIO = [
  { href: "/propietario", label: "Expedientes", mobileLabel: "Pisos", icon: Building2, pro: false },
  { href: "/pagos", label: "Recibos y Pagos", mobileLabel: "Pagos", icon: CreditCard, pro: false },
  { href: "/contrato", label: "Legal y Fianza", mobileLabel: "Legal", icon: FileText, pro: false },
  { href: "/catalogo", label: "Catálogo", mobileLabel: "Catálogo", icon: Users, pro: true },
  { href: "/ayuda", label: "Ayuda", mobileLabel: "Ayuda", icon: HelpCircle, pro: false },
];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    usuario,
    viviendas,
    viviendaActiva,
    seleccionarVivienda,
    toastMensaje,
    alternarDemoPro,
  } = useApp();

  const esPublica =
    pathname === "/" || pathname === "/acceso" || pathname.startsWith("/legal");

  // Punto 6: si el usuario es inquilino y el propietario desactivó averías en su piso,
  // no mostramos ningún rastro de la pestaña de Averías/Incidencias.
  const averiasHabilitadas =
    (
      viviendaActiva as
        | (typeof viviendaActiva & { averiasHabilitadas?: boolean })
        | null
    )?.averiasHabilitadas !== false;
  const ocultarAveriasInquilino =
    usuario?.rol === "inquilino" && !averiasHabilitadas;

  const baseNavItems =
    usuario?.rol === "propietario" ? NAV_PROPIETARIO : NAV_INQUILINO;

  const desktopNavItems = baseNavItems.filter((item) => {
    if (
      ocultarAveriasInquilino &&
      (item.href === "/averias" || item.href === "/incidencias")
    ) {
      return false;
    }
    return true;
  });

  // Punto 2: quitar «Ayuda» del menú inferior móvil para que el resto de botones
  // sean más grandes, legibles y cómodos al tacto (Ayuda sigue en el menú superior derecho y footer).
  const mobileNavItems = desktopNavItems.filter((item) => item.href !== "/ayuda");

  const mobileGridClass =
    mobileNavItems.length <= 3
      ? "grid-cols-3"
      : mobileNavItems.length === 4
      ? "grid-cols-4"
      : "grid-cols-5";

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      {/* Cabecera editorial fija */}
      <header className="sticky top-0 z-40 bg-surface/92 backdrop-blur-xl border-b border-outline-variant/40">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10 h-20 flex items-center justify-between gap-3">
          <div className="flex items-center gap-5 min-w-0">
            <Link
              href={
                !usuario
                  ? "/"
                  : usuario.rol === "propietario"
                  ? "/propietario"
                  : "/portal"
              }
              className="flex items-center gap-2.5 group shrink-0 whitespace-nowrap"
            >
              <img
                src="/images/logo-techoyhecho.jpg"
                alt="Logo Techo y Hecho"
                className="w-9 h-9 rounded-lg object-cover border border-outline-variant/50 shadow-xs"
              />
              <div className="flex items-baseline gap-0.5">
                <span className="font-editorial text-xl sm:text-2xl tracking-tight text-primary font-medium">
                  Techo y Hecho
                </span>
                <span className="text-[11px] font-semibold uppercase tracking-widest text-secondary">
                  .es
                </span>
              </div>
            </Link>

            {/* Selector de vivienda solo si es propietario con varios pisos */}
            {usuario?.rol === "propietario" && !esPublica && viviendas.length > 1 && (
              <div className="hidden xl:flex items-center gap-2 bg-surface-container-low px-3 py-1.5 rounded-full border border-outline-variant/40">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
                  Vivienda:
                </span>
                <select
                  aria-label="Seleccionar vivienda activa"
                  value={viviendaActiva?.id || ""}
                  onChange={(e) => seleccionarVivienda(e.target.value)}
                  className="bg-transparent text-xs font-medium text-primary focus:outline-none cursor-pointer pr-1"
                >
                  {viviendas.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.alias} ({v.municipio})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Navegación Desktop estricta según rol y configuración del piso */}
          {usuario && !esPublica && (
            <nav className="hidden lg:flex items-center gap-5 whitespace-nowrap">
              {desktopNavItems.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`text-[13px] font-semibold tracking-wide transition-colors pb-1 whitespace-nowrap inline-flex items-center gap-1.5 ${
                      active
                        ? "text-primary border-b-2 border-primary"
                        : "text-on-surface-variant hover:text-primary"
                    }`}
                  >
                    {item.label}
                    {item.pro && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[9px] font-extrabold uppercase tracking-wider">
                        PRO
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          )}

          {/* Esquina superior derecha: Botón unificado de Cuenta y Notificaciones (siempre accesible si hay sesión) */}
          <div className="flex items-center gap-2">
            {usuario ? (
              <>
                {usuario.rol === "propietario" && usuario.esDemo && !esPublica && (
                  <button
                    type="button"
                    onClick={alternarDemoPro}
                    className={`hidden md:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-bold transition-all ${
                      usuario.esPro
                        ? "bg-amber-200 text-amber-950"
                        : "bg-surface-container-low text-on-surface-variant hover:bg-amber-100"
                    }`}
                    title="Alternar vista Gratis / Pro en modo Demo"
                  >
                    <Crown className="w-3.5 h-3.5" />
                    {usuario.esPro ? "Pro (Demo)" : "Probar Pro"}
                  </button>
                )}

                <CuentaNotificacionesMenu
                  ocultarAveriasInquilino={ocultarAveriasInquilino}
                />
              </>
            ) : (
              <>
                <Link
                  href="/ayuda"
                  className="btn-press inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-surface-container-low hover:bg-surface-container text-on-surface-variant hover:text-primary text-xs font-semibold"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>Ayuda</span>
                </Link>
                <Link
                  href="/acceso"
                  className="btn-press inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-on-primary hover:bg-primary-container text-xs font-semibold"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Iniciar sesión
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Contenido principal con transición suave al cambiar de pestaña */}
      <main key={pathname} className="flex-1 w-full pb-28 lg:pb-12 animate-tab">
        {children}
      </main>

      {/* Toast animado de confirmación */}
      {toastMensaje && (
        <div
          role="status"
          className="fixed bottom-24 lg:bottom-8 right-4 z-50 max-w-sm bg-primary text-on-primary px-4 py-3 rounded-xl shadow-lg flex items-center gap-2.5 text-xs font-semibold animate-enter"
        >
          <CheckCircle2 className="w-4 h-4 text-secondary-fixed shrink-0" />
          <span>{toastMensaje}</span>
        </div>
      )}

      {/* Footer editorial */}
      <footer className="border-t border-outline-variant/50 bg-surface-container-low/70 pb-28 lg:pb-10">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10 py-10 grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-5 space-y-3">
            <div className="flex items-center gap-2.5">
              <img
                src="/images/logo-techoyhecho.jpg"
                alt="Techo y Hecho"
                className="w-7 h-7 rounded-md object-cover"
              />
              <span className="font-editorial text-lg text-primary font-medium">
                Techo y Hecho
              </span>
            </div>
            <p className="text-xs text-on-surface-variant leading-relaxed max-w-md">
              Gestión transparente del alquiler residencial en España. Ley
              12/2023, LAU y RDL 29/2026.{" "}
              <strong>Gratis para siempre para 1 vivienda.</strong>
            </p>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-secondary">
              <ShieldCheck className="w-4 h-4" />
              Privacidad por contrato · RGPD UE 2016/679 y LOPDGDD 3/2018
            </div>
          </div>

          <div className="md:col-span-4 space-y-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-outline">
              Pasaporte de Solvencia Integrado (Custodia Cero)
            </p>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              Audita tu solvencia laboral y tu historial de pagos dentro de
              Techo y Hecho sin guardar DNI ni nóminas.
            </p>
            <Link
              href="/pasaporte"
              className="btn-press inline-flex items-center gap-1.5 text-xs font-semibold text-secondary hover:text-primary underline underline-offset-4"
            >
              Crear o consultar mi Pasaporte
            </Link>
          </div>

          <div className="md:col-span-3 space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-outline">
              Ayuda y Marco Legal (España)
            </p>
            <ul className="space-y-1.5 text-xs text-on-surface-variant">
              <li>
                <Link href="/ayuda" className="hover:text-primary font-semibold text-primary">
                  Centro de Ayuda y Guías
                </Link>
              </li>
              <li>
                <Link href="/planes" className="hover:text-primary font-semibold text-secondary">
                  Planes Gratis vs. Pro
                </Link>
              </li>
              <li>
                <Link href="/legal/aviso-legal" className="hover:text-primary">
                  Aviso Legal (LSSI-CE)
                </Link>
              </li>
              <li>
                <Link href="/legal/privacidad" className="hover:text-primary">
                  Política de Privacidad (RGPD)
                </Link>
              </li>
              <li>
                <Link href="/legal/cookies" className="hover:text-primary">
                  Política de Cookies
                </Link>
              </li>
              <li>
                <Link href="/legal/terminos" className="hover:text-primary">
                  Términos de Uso y Aviso IA
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-12 pt-4 border-t border-outline-variant/40">
            <FuentesOficialesBanner variant="compact" />
          </div>
        </div>
      </footer>

      {/* Barra inferior móvil (sin Ayuda, botones más amplios y cómodos al tacto) */}
      {usuario && !esPublica && (
        <nav
          aria-label="Navegación móvil"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-surface-container-lowest/95 backdrop-blur-xl border-t border-outline-variant/50 px-2.5 py-2 shadow-[0_-4px_20px_rgba(22,21,19,0.06)]"
        >
          <div className={`grid gap-1.5 ${mobileGridClass}`}>
            {mobileNavItems.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex flex-col items-center justify-center py-2 px-1 rounded-xl text-[11px] font-semibold transition-colors ${
                    active
                      ? "text-primary bg-secondary-container/45"
                      : "text-on-surface-variant hover:text-primary"
                  }`}
                >
                  <Icon
                    className={`w-5 h-5 mb-1 ${active ? "text-secondary" : ""}`}
                  />
                  <span className="truncate max-w-full leading-none">
                    {item.mobileLabel}
                  </span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
