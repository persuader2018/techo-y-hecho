"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Award,
  Bell,
  BellRing,
  Building2,
  Check,
  CheckCircle2,
  CreditCard,
  Crown,
  FileText,
  HelpCircle,
  Home,
  LogIn,
  LogOut,
  ShieldCheck,
  Users,
  Wrench,
} from "lucide-react";
import { useApp } from "./AppContext";
import { supabase } from "@/lib/supabase";

interface NotificacionItem {
  id: string;
  tipo: string;
  titulo: string;
  mensaje: string;
  enlace: string | null;
  leida: boolean;
  creado_en: string;
}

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

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function formatearFechaCorta(iso: string): string {
  try {
    const fecha = new Date(iso);
    if (Number.isNaN(fecha.getTime())) return "";
    return fecha.toLocaleDateString("es-ES", {
      day: "numeric",
      month: "short",
    });
  } catch {
    return "";
  }
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    usuario,
    viviendas,
    viviendaActiva,
    seleccionarVivienda,
    cerrarSesion,
    toastMensaje,
    mostrarToast,
    alternarDemoPro,
  } = useApp();

  const [panelAbierto, setPanelAbierto] = useState(false);
  const [notificaciones, setNotificaciones] = useState<NotificacionItem[]>([]);
  const [cargandoNotifs, setCargandoNotifs] = useState(false);
  const [permisoPush, setPermisoPush] = useState<NotificationPermission | "unsupported">("default");
  const [activandoPush, setActivandoPush] = useState(false);
  const campanaRef = useRef<HTMLDivElement>(null);

  const esPublica = pathname === "/" || pathname === "/acceso" || pathname.startsWith("/legal");
  const navItems =
    usuario?.rol === "propietario" ? NAV_PROPIETARIO : NAV_INQUILINO;

  // En la barra inferior móvil mostramos hasta 5 accesos cómodos; Ayuda también está en la cabecera móvil
  const mobileNavItems =
    navItems.length > 5 ? navItems.slice(0, 5) : navItems;

  const cargarNotificaciones = useCallback(async () => {
    if (!usuario) {
      setNotificaciones([]);
      return;
    }

    if (usuario.esDemo) {
      setNotificaciones([
        {
          id: "demo-n1",
          tipo: "recibo",
          titulo: "Recibo mensual disponible",
          mensaje: "El recibo del mes actual está listo para consultar en Pagos.",
          enlace: "/pagos",
          leida: false,
          creado_en: new Date().toISOString(),
        },
        {
          id: "demo-n2",
          tipo: "aviso_legal",
          titulo: "Recordatorio de gestión",
          mensaje:
            "Puedes consultar la guía completa sobre rentas, PDFs y avisos en Ayuda.",
          enlace: "/ayuda",
          leida: true,
          creado_en: new Date(Date.now() - 86400000 * 2).toISOString(),
        },
      ]);
      return;
    }

    if (!supabase || !usuario.id) return;
    setCargandoNotifs(true);
    try {
      const { data, error } = await supabase
        .from("notificaciones")
        .select("id, tipo, titulo, mensaje, enlace, leida, creado_en")
        .eq("usuario_id", usuario.id)
        .order("creado_en", { ascending: false })
        .limit(15);

      if (!error && Array.isArray(data)) {
        setNotificaciones(data as NotificacionItem[]);
      }
    } catch {
      // Silencioso si la tabla aún no está creada
    } finally {
      setCargandoNotifs(false);
    }
  }, [usuario]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      if (!("Notification" in window)) {
        setPermisoPush("unsupported");
      } else {
        setPermisoPush(Notification.permission);
      }
    }
  }, []);

  useEffect(() => {
    cargarNotificaciones();
  }, [cargarNotificaciones, pathname]);

  useEffect(() => {
    if (!panelAbierto) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (campanaRef.current && !campanaRef.current.contains(e.target as Node)) {
        setPanelAbierto(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPanelAbierto(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [panelAbierto]);

  const noLeidas = notificaciones.filter((n) => !n.leida).length;

  const marcarLeida = async (notif: NotificacionItem) => {
    setNotificaciones((prev) =>
      prev.map((item) => (item.id === notif.id ? { ...item, leida: true } : item))
    );
    if (!usuario?.esDemo && supabase && usuario?.id) {
      try {
        await supabase
          .from("notificaciones")
          .update({ leida: true })
          .eq("id", notif.id)
          .eq("usuario_id", usuario.id);
      } catch {
        // noop
      }
    }
    setPanelAbierto(false);
    if (notif.enlace) {
      router.push(notif.enlace);
    }
  };

  const marcarTodasLeidas = async () => {
    setNotificaciones((prev) => prev.map((item) => ({ ...item, leida: true })));
    if (!usuario?.esDemo && supabase && usuario?.id) {
      try {
        await supabase
          .from("notificaciones")
          .update({ leida: true })
          .eq("usuario_id", usuario.id)
          .eq("leida", false);
      } catch {
        // noop
      }
    }
  };

  const activarNotificacionesPush = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      mostrarToast("Este navegador no permite notificaciones push.");
      return;
    }

    setActivandoPush(true);
    try {
      const permiso = await Notification.requestPermission();
      setPermisoPush(permiso);

      if (permiso !== "granted") {
        mostrarToast(
          "No se han activado los avisos. Puedes permitirlos en los ajustes del navegador."
        );
        return;
      }

      if (usuario?.esDemo) {
        mostrarToast("Notificaciones activadas en el navegador (modo demo).");
        return;
      }

      let vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "";
      if (!vapidPublicKey) {
        try {
          const cfgRes = await fetch("/api/push/subscribe");
          if (cfgRes.ok) {
            const cfg = (await cfgRes.json()) as {
              configured?: boolean;
              publicKey?: string;
            };
            if (cfg.configured && cfg.publicKey) {
              vapidPublicKey = cfg.publicKey;
            }
          }
        } catch {
          // noop
        }
      }

      if (!("serviceWorker" in navigator) || !vapidPublicKey) {
        mostrarToast("Permiso de notificaciones activado en este dispositivo.");
        return;
      }

      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
        });
      }

      let accessToken: string | undefined;
      if (supabase) {
        const { data } = await supabase.auth.getSession();
        accessToken = data.session?.access_token;
      }

      const subJson = subscription.toJSON();
      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify({
          endpoint: subJson.endpoint,
          keys: subJson.keys,
        }),
      });

      if (res.ok) {
        mostrarToast("Notificaciones push activadas en tu dispositivo.");
      } else {
        mostrarToast("Permiso concedido. Los avisos se sincronizarán en breve.");
      }
    } catch {
      mostrarToast("No se pudo completar la suscripción push en este momento.");
    } finally {
      setActivandoPush(false);
    }
  };

  const handleSalir = async () => {
    await cerrarSesion();
    router.push("/acceso");
  };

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

          {/* Navegación Desktop estricta según el rol con el que entraste */}
          {usuario && !esPublica && (
            <nav className="hidden lg:flex items-center gap-5 whitespace-nowrap">
              {navItems.map((item) => {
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

          {/* Campana de notificaciones, ayuda móvil, rol y Salir/Acceder */}
          <div className="flex items-center gap-2">
            {usuario && !esPublica ? (
              <>
                {usuario.rol === "propietario" && usuario.esDemo && (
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

                {/* Acceso rápido a Ayuda en móvil */}
                <Link
                  href="/ayuda"
                  aria-label="Centro de ayuda"
                  title="Ayuda y guías"
                  className={`lg:hidden p-2 rounded-lg transition-colors ${
                    pathname === "/ayuda"
                      ? "bg-secondary-container text-on-secondary-container"
                      : "bg-surface-container-low text-on-surface-variant hover:text-primary"
                  }`}
                >
                  <HelpCircle className="w-4 h-4" />
                </Link>

                {/* Campana de notificaciones con panel desplegable */}
                <div ref={campanaRef} className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setPanelAbierto((v) => !v);
                      if (!panelAbierto) cargarNotificaciones();
                    }}
                    aria-label="Abrir notificaciones"
                    aria-expanded={panelAbierto}
                    className="btn-press relative p-2 rounded-lg bg-surface-container-low hover:bg-surface-container text-on-surface-variant hover:text-primary transition-colors"
                  >
                    <Bell className="w-4 h-4" />
                    {noLeidas > 0 && (
                      <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-secondary text-on-secondary text-[10px] font-bold flex items-center justify-center shadow-xs">
                        {noLeidas > 9 ? "9+" : noLeidas}
                      </span>
                    )}
                  </button>

                  {panelAbierto && (
                    <div className="absolute right-0 mt-2 w-[310px] sm:w-[350px] rounded-2xl bg-surface-container-lowest border border-outline-variant/60 shadow-2xl overflow-hidden z-50 animate-enter">
                      <div className="px-4 py-3 border-b border-outline-variant/40 flex items-center justify-between bg-surface-container-low/60">
                        <div>
                          <p className="text-xs font-bold text-primary">
                            Notificaciones
                          </p>
                          <p className="text-[11px] text-on-surface-variant">
                            {noLeidas > 0
                              ? `${noLeidas} sin leer`
                              : "Todo al día"}
                          </p>
                        </div>
                        {noLeidas > 0 && (
                          <button
                            type="button"
                            onClick={marcarTodasLeidas}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-secondary hover:text-primary"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Marcar leídas
                          </button>
                        )}
                      </div>

                      <div className="max-h-72 overflow-y-auto divide-y divide-outline-variant/30">
                        {cargandoNotifs ? (
                          <p className="px-4 py-6 text-center text-xs text-on-surface-variant">
                            Cargando avisos...
                          </p>
                        ) : notificaciones.length === 0 ? (
                          <p className="px-4 py-6 text-center text-xs text-on-surface-variant">
                            Aún no tienes avisos nuevos. Aquí verás recibos,
                            incidencias y comunicados oficiales.
                          </p>
                        ) : (
                          notificaciones.map((n) => (
                            <button
                              key={n.id}
                              type="button"
                              onClick={() => marcarLeida(n)}
                              className={`w-full text-left px-4 py-3 hover:bg-surface-container-low/70 transition-colors flex items-start gap-2.5 ${
                                !n.leida ? "bg-secondary-container/20" : ""
                              }`}
                            >
                              <span
                                className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                                  !n.leida ? "bg-secondary" : "bg-outline-variant"
                                }`}
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-baseline justify-between gap-2">
                                  <p className="text-xs font-semibold text-primary truncate">
                                    {n.titulo}
                                  </p>
                                  <span className="text-[10px] text-outline shrink-0">
                                    {formatearFechaCorta(n.creado_en)}
                                  </span>
                                </div>
                                <p className="text-[11px] text-on-surface-variant mt-0.5 line-clamp-2 leading-relaxed">
                                  {n.mensaje}
                                </p>
                              </div>
                            </button>
                          ))
                        )}
                      </div>

                      {/* Activación de notificaciones push en el móvil / navegador */}
                      <div className="p-3 border-t border-outline-variant/40 bg-surface-container-low/40">
                        {permisoPush === "granted" ? (
                          <div className="flex items-center justify-between gap-2 text-[11px] text-secondary font-semibold px-1">
                            <span className="inline-flex items-center gap-1.5">
                              <BellRing className="w-3.5 h-3.5" />
                              Avisos en el dispositivo activos
                            </span>
                            <button
                              type="button"
                              onClick={activarNotificacionesPush}
                              disabled={activandoPush}
                              className="underline underline-offset-2 text-on-surface-variant hover:text-primary"
                            >
                              Sincronizar
                            </button>
                          </div>
                        ) : permisoPush === "unsupported" ? (
                          <p className="text-[11px] text-on-surface-variant px-1">
                            Tu navegador no admite notificaciones push.
                          </p>
                        ) : (
                          <button
                            type="button"
                            onClick={activarNotificacionesPush}
                            disabled={activandoPush}
                            className="btn-press w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-secondary text-on-secondary hover:opacity-95 text-xs font-semibold disabled:opacity-60"
                          >
                            <BellRing className="w-3.5 h-3.5" />
                            {activandoPush
                              ? "Activando avisos..."
                              : "Activar notificaciones en tu móvil"}
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <span
                  className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold ${
                    usuario.rol === "propietario"
                      ? "bg-secondary-container/70 text-on-secondary-container"
                      : "bg-surface-container text-primary"
                  }`}
                >
                  {usuario.rol === "propietario" ? "Propietario" : "Inquilino"} ·{" "}
                  {usuario.nombre.split(" ")[0]}
                </span>
                <button
                  type="button"
                  onClick={handleSalir}
                  className="btn-press inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-surface-container-low hover:bg-surface-container text-on-surface-variant hover:text-primary text-xs font-semibold"
                  title="Cerrar sesión o entrar con otro perfil"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Salir</span>
                </button>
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
      <main key={pathname} className="flex-1 w-full pb-24 lg:pb-12 animate-tab">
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
      <footer className="border-t border-outline-variant/50 bg-surface-container-low/70 pb-24 lg:pb-10">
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
        </div>
      </footer>

      {/* Barra inferior móvil adaptada al rol exacto */}
      {usuario && !esPublica && (
        <nav
          aria-label="Navegación móvil"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-surface-container-lowest/95 backdrop-blur-xl border-t border-outline-variant/50 px-2 py-2"
        >
          <div
            className={`grid gap-1 ${
              mobileNavItems.length === 4 ? "grid-cols-4" : "grid-cols-5"
            }`}
          >
            {mobileNavItems.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex flex-col items-center justify-center py-1 rounded-lg text-[10px] font-semibold transition-colors ${
                    active ? "text-primary bg-surface-container-low" : "text-outline"
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 mb-0.5 ${active ? "text-secondary" : ""}`}
                  />
                  <span className="truncate max-w-full px-0.5">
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
