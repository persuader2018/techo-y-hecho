"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertTriangle,
  Bell,
  BellOff,
  BellRing,
  Check,
  ChevronRight,
  Crown,
  HelpCircle,
  LogOut,
  Mail,
  Settings,
  Trash2,
  User,
  X,
} from "lucide-react";
import { useApp } from "./AppContext";
import { supabase } from "@/lib/supabase";

interface NotificacionUnificada {
  id: string;
  tipo: string;
  titulo: string;
  mensaje: string;
  enlace: string | null;
  leida: boolean;
  creadoEn: string;
}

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

function esNotificacionVencida(n: NotificacionUnificada): boolean {
  const texto = `${n.tipo} ${n.titulo} ${n.mensaje}`.toLowerCase();
  return (
    texto.includes("vencid") ||
    texto.includes("impago") ||
    texto.includes("retraso") ||
    texto.includes("mora")
  );
}

export default function CuentaNotificacionesMenu({
  ocultarAveriasInquilino = false,
}: {
  ocultarAveriasInquilino?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    usuario,
    notificaciones: notifsContext,
    marcarNotificacionLeida,
    actualizarPreferenciaEmail,
    cerrarSesion,
    eliminarCuenta,
    mostrarToast,
  } = useApp();

  const [mounted, setMounted] = useState(false);
  const [abierto, setAbierto] = useState(false);
  const [notifsDb, setNotifsDb] = useState<NotificacionUnificada[]>([]);
  const [cargandoNotifs, setCargandoNotifs] = useState(false);
  const [cerrandoSesion, setCerrandoSesion] = useState(false);

  // Estado Web Push
  const [pushSoporte, setPushSoporte] = useState(true);
  const [pushActivo, setPushActivo] = useState(false);
  const [pushCargando, setPushCargando] = useState(false);
  const [pushMsg, setPushMsg] = useState<string | null>(null);

  // Confirmación doble de eliminación de cuenta
  const [modalBajaPaso, setModalBajaPaso] = useState<0 | 1 | 2>(0);
  const [confirmTexto, setConfirmTexto] = useState("");
  const [borrandoCuenta, setBorrandoCuenta] = useState(false);
  const [errorBaja, setErrorBaja] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const cargarNotificacionesDb = useCallback(async () => {
    if (!usuario || usuario.esDemo || !supabase || !usuario.id) {
      setNotifsDb([]);
      return;
    }
    setCargandoNotifs(true);
    try {
      const { data, error } = await supabase
        .from("notificaciones")
        .select("id, tipo, titulo, mensaje, enlace, leida, creado_en")
        .eq("usuario_id", usuario.id)
        .order("creado_en", { ascending: false })
        .limit(20);

      if (!error && Array.isArray(data)) {
        setNotifsDb(
          data.map((row) => ({
            id: String(row.id),
            tipo: String(row.tipo || "aviso"),
            titulo: String(row.titulo || "Aviso"),
            mensaje: String(row.mensaje || ""),
            enlace: row.enlace ? String(row.enlace) : null,
            leida: Boolean(row.leida),
            creadoEn: String(row.creado_en || new Date().toISOString()),
          }))
        );
      }
    } catch {
      // Silencioso si no hay red o la tabla aún no existe
    } finally {
      setCargandoNotifs(false);
    }
  }, [usuario]);

  useEffect(() => {
    cargarNotificacionesDb();
  }, [cargarNotificacionesDb, pathname]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const soportado =
      "Notification" in window &&
      "serviceWorker" in navigator &&
      "PushManager" in window;
    setPushSoporte(soportado);
    if (soportado && Notification.permission === "granted") {
      navigator.serviceWorker.ready
        .then((reg) => reg.pushManager.getSubscription())
        .then((sub) => {
          if (sub) setPushActivo(true);
        })
        .catch(() => {});
    }
  }, []);

  // Bloqueo de scroll del fondo y cierre con Escape cuando el drawer o modal está abierto
  useEffect(() => {
    if (!abierto && modalBajaPaso === 0) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (modalBajaPaso > 0 && !borrandoCuenta) {
          setModalBajaPaso(0);
        } else if (modalBajaPaso === 0) {
          setAbierto(false);
        }
      }
    };

    document.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", handleKey);
    };
  }, [abierto, modalBajaPaso, borrandoCuenta]);

  if (!usuario) return null;

  // Fusionar notificaciones de AppContext y Supabase sin duplicados
  const mapaNotifs = new Map<string, NotificacionUnificada>();
  for (const n of notifsDb) {
    mapaNotifs.set(n.id, n);
  }
  for (const n of notifsContext) {
    if (!mapaNotifs.has(n.id)) {
      mapaNotifs.set(n.id, {
        id: n.id,
        tipo: n.tipo,
        titulo: n.titulo,
        mensaje: n.mensaje,
        enlace: n.enlace || null,
        leida: n.leida,
        creadoEn: n.creadoEn,
      });
    }
  }

  const notificaciones = Array.from(mapaNotifs.values())
    .filter((n) => {
      if (ocultarAveriasInquilino) {
        if (n.tipo === "incidencia" || n.enlace === "/averias") return false;
      }
      return true;
    })
    .sort((a, b) => (b.creadoEn || "").localeCompare(a.creadoEn || ""));

  const noLeidas = notificaciones.filter((n) => !n.leida).length;
  const hayVencidaNoLeida = notificaciones.some(
    (n) => !n.leida && esNotificacionVencida(n)
  );

  const handleMarcarLeida = async (notif: NotificacionUnificada) => {
    setNotifsDb((prev) =>
      prev.map((item) => (item.id === notif.id ? { ...item, leida: true } : item))
    );
    await marcarNotificacionLeida(notif.id);
    if (!usuario.esDemo && supabase && usuario.id) {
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
    setAbierto(false);
    if (notif.enlace) {
      router.push(notif.enlace);
    }
  };

  const handleMarcarTodasLeidas = async () => {
    const pendientes = notificaciones.filter((n) => !n.leida);
    setNotifsDb((prev) => prev.map((item) => ({ ...item, leida: true })));
    for (const p of pendientes) {
      await marcarNotificacionLeida(p.id);
    }
    if (!usuario.esDemo && supabase && usuario.id) {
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

  const handleTogglePush = async () => {
    if (!pushSoporte) {
      setPushMsg(
        "Tu navegador no admite notificaciones push. Ábrela desde Chrome o instálala en tu móvil."
      );
      return;
    }

    setPushCargando(true);
    setPushMsg(null);
    try {
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;

      if (pushActivo) {
        const sub = await reg.pushManager.getSubscription();
        if (sub) {
          const endpoint = sub.endpoint;
          await sub.unsubscribe();
          if (supabase && !usuario.esDemo) {
            const { data } = await supabase.auth.getSession();
            if (data.session?.access_token) {
              await fetch("/api/push/subscribe", {
                method: "DELETE",
                headers: {
                  "Content-Type": "application/json",
                  Authorization: `Bearer ${data.session.access_token}`,
                },
                body: JSON.stringify({ endpoint }),
              }).catch(() => {});
            }
          }
        }
        setPushActivo(false);
        mostrarToast("Notificaciones push desactivadas en este dispositivo.");
        return;
      }

      const permiso = await Notification.requestPermission();
      if (permiso !== "granted") {
        setPushMsg(
          "Permiso denegado. Puedes activarlo en los ajustes de tu navegador o móvil."
        );
        return;
      }

      if (usuario.esDemo) {
        setPushActivo(true);
        mostrarToast("Notificaciones activadas en el navegador (modo demo).");
        return;
      }

      let vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "";
      if (!vapidKey) {
        const resKey = await fetch("/api/push/subscribe").catch(() => null);
        if (resKey?.ok) {
          const dataKey = (await resKey.json().catch(() => ({}))) as {
            publicKey?: string;
          };
          if (dataKey.publicKey) vapidKey = String(dataKey.publicKey);
        }
      }

      if (!vapidKey) {
        setPushActivo(true);
        setPushMsg(
          "Permiso concedido. Los avisos push en segundo plano quedarán activos en cuanto se configure la clave VAPID."
        );
        return;
      }

      const appServerKey = urlBase64ToUint8Array(vapidKey);
      let subscription = await reg.pushManager.getSubscription();
      if (!subscription) {
        subscription = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: appServerKey,
        });
      }

      const subJson = subscription.toJSON();
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (supabase) {
        const { data } = await supabase.auth.getSession();
        if (data.session?.access_token) {
          headers.Authorization = `Bearer ${data.session.access_token}`;
        }
      }

      await fetch("/api/push/subscribe", {
        method: "POST",
        headers,
        body: JSON.stringify({
          endpoint: subJson.endpoint,
          keys: {
            p256dh: subJson.keys?.p256dh || "",
            auth: subJson.keys?.auth || "",
          },
        }),
      });

      setPushActivo(true);
      mostrarToast("Notificaciones push activadas en este dispositivo.");
    } catch {
      setPushMsg("No se pudo activar el servicio de avisos push en este momento.");
    } finally {
      setPushCargando(false);
    }
  };

  const handleSalir = async () => {
    if (cerrandoSesion) return;
    setCerrandoSesion(true);
    try {
      await cerrarSesion();
      try {
        window.localStorage.removeItem("tyh_demo_rol");
        window.localStorage.removeItem("tyh_demo_pro");
        window.localStorage.removeItem("tyh_vivienda_activa");
      } catch {
        // noop
      }
    } catch {
      // Aunque falle la llamada remota, forzamos la salida limpia
    } finally {
      setAbierto(false);
      setModalBajaPaso(0);
      setCerrandoSesion(false);
      window.location.assign("/acceso");
    }
  };

  const handleConfirmarBaja = async () => {
    if (borrandoCuenta) return;
    setBorrandoCuenta(true);
    setErrorBaja(null);
    try {
      const res = await eliminarCuenta();
      if (!res.ok) {
        setErrorBaja(
          res.error ||
            "No se pudo completar la baja en este momento. Inténtalo de nuevo o escríbenos a josejavier.fernandezroman@gmail.com."
        );
        setBorrandoCuenta(false);
        return;
      }
      setModalBajaPaso(0);
      setAbierto(false);
      setBorrandoCuenta(false);
      window.location.assign("/acceso");
    } catch {
      setErrorBaja(
        "Error de conexión al eliminar la cuenta. Comprueba tu conexión e inténtalo de nuevo."
      );
      setBorrandoCuenta(false);
    }
  };

  const drawerOverlay =
    mounted && abierto
      ? createPortal(
          <div
            className="fixed inset-0 z-[100] flex justify-end bg-primary/40 backdrop-blur-xs"
            onClick={() => {
              if (modalBajaPaso === 0) setAbierto(false);
            }}
          >
            <aside
              role="dialog"
              aria-modal="true"
              aria-label="Cuenta, ajustes y notificaciones"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md h-[100dvh] bg-surface-container-lowest border-l border-outline-variant/60 shadow-2xl flex flex-col animate-enter"
            >
              {/* Cabecera del panel */}
              <div className="px-5 py-4 border-b border-outline-variant/40 bg-surface-container-low/70 flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
                    <User className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-bold text-primary truncate">
                        {usuario.nombre}
                      </p>
                      {usuario.esPro && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-200 text-amber-950 text-[9px] font-extrabold uppercase tracking-wider shrink-0">
                          PRO
                        </span>
                      )}
                      {usuario.esDemo && (
                        <span className="px-1.5 py-0.5 rounded bg-surface-container text-on-surface-variant text-[9px] font-bold uppercase tracking-wider shrink-0">
                          Demo
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-on-surface-variant truncate">
                      {usuario.rol === "propietario" ? "Propietario" : "Inquilino"}{" "}
                      · {usuario.email}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAbierto(false)}
                  aria-label="Cerrar panel de cuenta"
                  className="p-2 rounded-xl hover:bg-surface-container text-on-surface-variant hover:text-primary transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Contenido desplazable */}
              <div className="flex-1 overflow-y-auto p-5 space-y-6">
                {/* 1. Notificaciones in-app */}
                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Bell className="w-4 h-4 text-secondary" />
                      <h2 className="text-xs font-bold uppercase tracking-wider text-primary">
                        Notificaciones
                      </h2>
                      {noLeidas > 0 && (
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            hayVencidaNoLeida
                              ? "bg-error text-white"
                              : "bg-secondary-container text-on-secondary-container"
                          }`}
                        >
                          {noLeidas} sin leer
                        </span>
                      )}
                    </div>
                    {noLeidas > 0 && (
                      <button
                        type="button"
                        onClick={handleMarcarTodasLeidas}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-secondary hover:text-primary"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Marcar leídas
                      </button>
                    )}
                  </div>

                  <div className="rounded-2xl border border-outline-variant/50 overflow-hidden bg-surface-container-low/40 divide-y divide-outline-variant/30 max-h-60 overflow-y-auto">
                    {cargandoNotifs ? (
                      <p className="px-4 py-6 text-center text-xs text-on-surface-variant">
                        Cargando avisos...
                      </p>
                    ) : notificaciones.length === 0 ? (
                      <p className="px-4 py-6 text-center text-xs text-on-surface-variant">
                        Todo al día. Aquí verás recibos, rentas vencidas y
                        comunicados oficiales.
                      </p>
                    ) : (
                      notificaciones.map((n) => {
                        const esVencida = esNotificacionVencida(n);
                        return (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => handleMarcarLeida(n)}
                            className={`w-full text-left px-4 py-3 hover:bg-surface-container-low transition-colors flex items-start gap-2.5 ${
                              esVencida
                                ? "bg-error-container/45"
                                : !n.leida
                                ? "bg-secondary-container/25"
                                : ""
                            }`}
                          >
                            <span
                              className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                                esVencida
                                  ? "bg-error"
                                  : !n.leida
                                  ? "bg-secondary"
                                  : "bg-outline-variant"
                              }`}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-baseline justify-between gap-2">
                                <p
                                  className={`text-xs font-semibold truncate ${
                                    esVencida
                                      ? "text-on-error-container"
                                      : "text-primary"
                                  }`}
                                >
                                  {n.titulo}
                                </p>
                                <span className="text-[10px] text-outline shrink-0">
                                  {formatearFechaCorta(n.creadoEn)}
                                </span>
                              </div>
                              <p
                                className={`text-[11px] mt-0.5 line-clamp-2 leading-relaxed ${
                                  esVencida
                                    ? "text-on-error-container/90"
                                    : "text-on-surface-variant"
                                }`}
                              >
                                {n.mensaje}
                              </p>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </section>

                {/* 2. Preferencias de avisos (Push + Email) */}
                <section className="space-y-3">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-primary">
                    Preferencias de avisos
                  </h2>
                  <div className="space-y-2.5">
                    <div className="rounded-2xl border border-outline-variant/50 bg-surface-container-low/50 p-3.5 flex items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        {pushActivo ? (
                          <BellRing className="w-4 h-4 text-secondary shrink-0 mt-0.5" />
                        ) : (
                          <BellOff className="w-4 h-4 text-outline shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-primary">
                            Notificaciones en el móvil
                          </p>
                          <p className="text-[11px] text-on-surface-variant leading-snug">
                            Avisos al instante de recibos y comunicados.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={pushCargando}
                        onClick={handleTogglePush}
                        className={`btn-press shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                          pushActivo
                            ? "bg-secondary text-on-secondary"
                            : "bg-surface-container-lowest border border-outline-variant text-primary hover:bg-surface-container"
                        }`}
                      >
                        {pushCargando
                          ? "..."
                          : pushActivo
                          ? "Activas"
                          : "Activar"}
                      </button>
                    </div>

                    {pushMsg && (
                      <p className="text-[11px] text-on-surface-variant bg-surface-container-low px-3 py-2 rounded-xl">
                        {pushMsg}
                      </p>
                    )}

                    <div className="rounded-2xl border border-outline-variant/50 bg-surface-container-low/50 p-3.5 flex items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <Mail className="w-4 h-4 text-secondary shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-primary">
                            Copias por email
                          </p>
                          <p className="text-[11px] text-on-surface-variant leading-snug">
                            Recibir comunicados y PDFs en tu correo.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          actualizarPreferenciaEmail(!usuario.notificacionesEmail)
                        }
                        className={`btn-press shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                          usuario.notificacionesEmail
                            ? "bg-secondary text-on-secondary"
                            : "bg-surface-container-lowest border border-outline-variant text-primary hover:bg-surface-container"
                        }`}
                      >
                        {usuario.notificacionesEmail ? "Activas" : "Inactivas"}
                      </button>
                    </div>
                  </div>
                </section>

                {/* 3. Accesos directos: Ayuda y Planes */}
                <section className="space-y-2">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-primary">
                    Ayuda y Plan
                  </h2>
                  <div className="rounded-2xl border border-outline-variant/50 divide-y divide-outline-variant/30 overflow-hidden bg-surface-container-lowest">
                    <Link
                      href="/ayuda"
                      onClick={() => setAbierto(false)}
                      className="flex items-center justify-between px-4 py-3.5 hover:bg-surface-container-low/70 transition-colors"
                    >
                      <span className="inline-flex items-center gap-2.5 text-xs font-semibold text-primary">
                        <HelpCircle className="w-4 h-4 text-secondary" />
                        Centro de Ayuda y Guías
                      </span>
                      <ChevronRight className="w-4 h-4 text-outline" />
                    </Link>
                    <Link
                      href="/planes"
                      onClick={() => setAbierto(false)}
                      className="flex items-center justify-between px-4 py-3.5 hover:bg-surface-container-low/70 transition-colors"
                    >
                      <span className="inline-flex items-center gap-2.5 text-xs font-semibold text-primary">
                        <Crown className="w-4 h-4 text-amber-700" />
                        Planes Gratis vs. PRO
                      </span>
                      <ChevronRight className="w-4 h-4 text-outline" />
                    </Link>
                  </div>
                </section>

                {/* 4. Sesión y Baja de cuenta */}
                <section className="space-y-2.5 pt-2 pb-4 border-t border-outline-variant/40">
                  <button
                    type="button"
                    disabled={cerrandoSesion}
                    onClick={handleSalir}
                    className="btn-press w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-surface-container-low hover:bg-surface-container text-primary text-xs font-bold border border-outline-variant/50 disabled:opacity-60"
                  >
                    <LogOut className="w-4 h-4" />
                    {cerrandoSesion ? "Cerrando sesión..." : "Cerrar sesión"}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setConfirmTexto("");
                      setErrorBaja(null);
                      setModalBajaPaso(1);
                    }}
                    className="btn-press w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-error-container/40 hover:bg-error-container/70 text-on-error-container text-xs font-semibold"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Darse de baja / Eliminar mi cuenta
                  </button>
                </section>
              </div>
            </aside>
          </div>,
          document.body
        )
      : null;

  const modalBajaOverlay =
    mounted && modalBajaPaso > 0
      ? createPortal(
          <div
            className="fixed inset-0 z-[110] flex items-start sm:items-center justify-center overflow-y-auto bg-primary/55 backdrop-blur-xs p-4"
            onClick={() => {
              if (!borrandoCuenta) setModalBajaPaso(0);
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Confirmación de eliminación de cuenta"
              onClick={(e) => e.stopPropagation()}
              className="my-auto w-full max-w-md rounded-3xl bg-surface-container-lowest border border-outline-variant/60 p-6 shadow-2xl space-y-4 animate-enter"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 text-error">
                  <AlertTriangle className="w-5 h-5 shrink-0" />
                  <h3 className="font-editorial text-xl text-primary">
                    {modalBajaPaso === 1
                      ? "¿Seguro que quieres darte de baja?"
                      : "Confirmación final de baja"}
                  </h3>
                </div>
                <button
                  type="button"
                  disabled={borrandoCuenta}
                  onClick={() => setModalBajaPaso(0)}
                  aria-label="Cerrar confirmación"
                  className="p-1.5 rounded-lg hover:bg-surface-container-low text-outline disabled:opacity-40"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {modalBajaPaso === 1 ? (
                <>
                  <p className="text-xs sm:text-sm text-on-surface-variant leading-relaxed">
                    Al eliminar tu cuenta perderás el acceso a Techo y Hecho y
                    se borrarán tus datos personales y suscripciones de avisos.
                    Si tienes contratos históricos con otra parte, se mantendrán
                    anonimizados para no perjudicar sus justificantes legales.
                  </p>
                  <p className="text-xs text-on-surface-variant">
                    También puedes consultar más detalles en{" "}
                    <Link
                      href="/legal/eliminar-cuenta"
                      onClick={() => {
                        setModalBajaPaso(0);
                        setAbierto(false);
                      }}
                      className="font-semibold text-secondary underline underline-offset-2"
                    >
                      Eliminación de cuenta
                    </Link>
                    .
                  </p>
                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setModalBajaPaso(0)}
                      className="px-4 py-2.5 rounded-xl bg-surface-container-low text-xs font-semibold text-primary"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={() => setModalBajaPaso(2)}
                      className="btn-press px-4 py-2.5 rounded-xl bg-error text-white text-xs font-bold"
                    >
                      Sí, continuar
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-xs sm:text-sm text-on-surface-variant leading-relaxed">
                    Esta acción es irreversible. Escribe{" "}
                    <strong className="text-primary">ELIMINAR</strong> para
                    confirmar la baja definitiva de tu cuenta.
                  </p>
                  <input
                    type="text"
                    value={confirmTexto}
                    onChange={(e) => setConfirmTexto(e.target.value)}
                    placeholder="Escribe ELIMINAR"
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    className="w-full px-3.5 py-3 rounded-xl bg-surface-container-low border border-outline-variant text-base sm:text-sm text-primary focus:outline-none focus:border-error"
                  />
                  {errorBaja && (
                    <p className="text-xs text-error font-semibold bg-error-container/40 px-3 py-2 rounded-xl">
                      {errorBaja}
                    </p>
                  )}
                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setModalBajaPaso(1)}
                      disabled={borrandoCuenta}
                      className="px-4 py-2.5 rounded-xl bg-surface-container-low text-xs font-semibold text-primary disabled:opacity-50"
                    >
                      Volver
                    </button>
                    <button
                      type="button"
                      disabled={
                        borrandoCuenta ||
                        confirmTexto.trim().toUpperCase() !== "ELIMINAR"
                      }
                      onClick={handleConfirmarBaja}
                      className="btn-press px-4 py-2.5 rounded-xl bg-error text-white text-xs font-bold disabled:opacity-50"
                    >
                      {borrandoCuenta
                        ? "Eliminando..."
                        : "Eliminar cuenta definitivamente"}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      {/* Botón superior derecho: Cuenta y Notificaciones */}
      <button
        type="button"
        onClick={() => {
          setAbierto(true);
          cargarNotificacionesDb();
        }}
        aria-label="Abrir cuenta, ajustes y notificaciones"
        aria-expanded={abierto}
        className="btn-press relative inline-flex items-center gap-2 px-3 py-2 rounded-full bg-surface-container-low hover:bg-surface-container border border-outline-variant/60 text-primary transition-colors"
      >
        <span className="relative flex items-center justify-center w-6 h-6 rounded-full bg-secondary-container/80 text-on-secondary-container">
          <Bell className="w-3.5 h-3.5" />
          {noLeidas > 0 && (
            <span
              className={`absolute -top-1.5 -right-1.5 min-w-[17px] h-[17px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center shadow-xs ${
                hayVencidaNoLeida
                  ? "bg-error text-white"
                  : "bg-secondary text-on-secondary"
              }`}
            >
              {noLeidas > 9 ? "9+" : noLeidas}
            </span>
          )}
        </span>
        <span className="hidden sm:inline text-xs font-bold max-w-[120px] truncate">
          {usuario.nombre.split(" ")[0]}
        </span>
        <Settings className="w-3.5 h-3.5 text-on-surface-variant" />
      </button>

      {drawerOverlay}
      {modalBajaOverlay}
    </>
  );
}
