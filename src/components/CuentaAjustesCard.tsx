"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  Bell,
  BellOff,
  Mail,
  Trash2,
  X,
} from "lucide-react";
import { useApp } from "@/components/AppContext";
import { supabase } from "@/lib/supabase";

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export default function CuentaAjustesCard() {
  const router = useRouter();
  const {
    usuario,
    actualizarPreferenciaEmail,
    eliminarCuenta,
    mostrarToast,
  } = useApp();

  const [pushActivo, setPushActivo] = useState(false);
  const [pushCargando, setPushCargando] = useState(false);
  const [pushSoporte, setPushSoporte] = useState(true);
  const [pushMsg, setPushMsg] = useState<string | null>(null);

  // Confirmación doble de baja
  const [modalBajaPaso, setModalBajaPaso] = useState<0 | 1 | 2>(0);
  const [confirmTexto, setConfirmTexto] = useState("");
  const [borrandoCuenta, setBorrandoCuenta] = useState(false);
  const [errorBaja, setErrorBaja] = useState<string | null>(null);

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

  if (!usuario) return null;

  const togglePush = async () => {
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
          await sub.unsubscribe();
        }
        setPushActivo(false);
        mostrarToast("Notificaciones push desactivadas en este dispositivo.");
        return;
      }

      const permiso = await Notification.requestPermission();
      if (permiso !== "granted") {
        setPushMsg(
          "Permiso denegado en el navegador. Actívalo en los ajustes de tu móvil o navegador."
        );
        return;
      }

      let vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "";
      if (!vapidKey) {
        const resKey = await fetch("/api/push/subscribe").catch(() => null);
        if (resKey?.ok) {
          const dataKey = await resKey.json().catch(() => ({}));
          if (dataKey.publicKey) vapidKey = String(dataKey.publicKey);
        }
      }
      if (!vapidKey) {
        setPushActivo(true);
        setPushMsg(
          "Permiso concedido. Los avisos push en segundo plano quedarán activos en cuanto se configure la clave VAPID del servidor."
        );
        return;
      }

      const appServerKey = urlBase64ToUint8Array(vapidKey);
      const subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: appServerKey.buffer as ArrayBuffer,
      });

      const subJson = subscription.toJSON();
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (supabase && !usuario.esDemo) {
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
      setPushMsg(
        "No se pudo activar el servicio de avisos push en este momento."
      );
    } finally {
      setPushCargando(false);
    }
  };

  const handleConfirmarBaja = async () => {
    setBorrandoCuenta(true);
    setErrorBaja(null);
    const res = await eliminarCuenta();
    setBorrandoCuenta(false);
    if (!res.ok) {
      setErrorBaja(res.error || "No se pudo eliminar la cuenta.");
      return;
    }
    setModalBajaPaso(0);
    mostrarToast("Tu cuenta ha sido eliminada correctamente.");
    router.push("/acceso");
  };

  return (
    <section className="bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/40 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-outline-variant/30 pb-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-secondary">
            Ajustes de cuenta y notificaciones
          </span>
          <h2 className="font-editorial text-2xl text-primary font-normal">
            Preferencias de {usuario.nombre}
          </h2>
          <p className="text-xs text-on-surface-variant">
            {usuario.email} · Plan{" "}
            <strong className="text-primary">
              {usuario.esPro ? "PRO" : "Gratis"}
            </strong>
          </p>
        </div>
        <Link
          href="/legal/eliminar-cuenta"
          className="text-xs text-outline hover:text-primary underline underline-offset-2 self-start sm:self-center"
        >
          Información sobre baja y RGPD
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Interruptor Notificaciones Push */}
        <div className="p-4 rounded-xl bg-surface-container-low flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold text-primary">
              {pushActivo ? (
                <Bell className="w-4 h-4 text-secondary" />
              ) : (
                <BellOff className="w-4 h-4 text-outline" />
              )}
              Notificaciones push en el móvil
            </div>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              Recibe avisos instantáneos cuando haya recibos nuevos, averías o
              comunicados oficiales del contrato.
            </p>
            {pushMsg && (
              <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 mt-1">
                {pushMsg}
              </p>
            )}
          </div>
          <button
            type="button"
            disabled={pushCargando}
            onClick={togglePush}
            className={`btn-press shrink-0 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
              pushActivo
                ? "bg-emerald-700 text-white"
                : "bg-primary text-on-primary"
            }`}
          >
            {pushCargando
              ? "..."
              : pushActivo
              ? "Activadas"
              : "Activar"}
          </button>
        </div>

        {/* Interruptor Copias por Email */}
        <div className="p-4 rounded-xl bg-surface-container-low flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold text-primary">
              <Mail className="w-4 h-4 text-secondary" />
              Copias por correo electrónico
            </div>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              Recibe en <strong>{usuario.email}</strong> una copia en PDF de
              los comunicados legales (actualización de renta o fin de
              contrato).
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              actualizarPreferenciaEmail(!usuario.notificacionesEmail)
            }
            className={`btn-press shrink-0 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
              usuario.notificacionesEmail
                ? "bg-emerald-700 text-white"
                : "bg-surface-container text-primary border border-outline-variant/60"
            }`}
          >
            {usuario.notificacionesEmail ? "Activado" : "Desactivado"}
          </button>
        </div>
      </div>

      {/* Zona de baja de cuenta */}
      <div className="pt-3 border-t border-outline-variant/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="text-xs text-on-surface-variant">
          <strong className="text-primary">¿Quieres dejar de usar Techo y Hecho?</strong>{" "}
          Puedes eliminar tu cuenta y tus datos personales en cualquier momento.
        </div>
        <button
          type="button"
          onClick={() => {
            setModalBajaPaso(1);
            setConfirmTexto("");
            setErrorBaja(null);
          }}
          className="btn-press inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-800 border border-red-200 text-xs font-bold shrink-0"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Darse de baja / Eliminar mi cuenta
        </button>
      </div>

      {/* Modal de doble confirmación */}
      {modalBajaPaso > 0 && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest rounded-2xl max-w-md w-full p-6 border border-outline-variant/50 shadow-xl space-y-4 animate-enter">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 text-red-700">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <h3 className="font-editorial text-2xl text-primary font-normal">
                  {modalBajaPaso === 1
                    ? "¿Seguro que quieres eliminar tu cuenta?"
                    : "Última confirmación"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalBajaPaso(0)}
                className="p-1 rounded-lg hover:bg-surface-container-low text-outline"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {modalBajaPaso === 1 ? (
              <>
                <p className="text-xs text-on-surface-variant leading-relaxed">
                  Esta acción eliminará tu perfil, tu acceso, tus notificaciones
                  y tus preferencias de forma permanente. Si tienes una
                  suscripción <strong>Plan PRO</strong> activa, cancélala antes
                  en la sección{" "}
                  <Link href="/planes" className="text-secondary underline">
                    Planes
                  </Link>
                  .
                </p>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setModalBajaPaso(0)}
                    className="btn-press px-4 py-2.5 rounded-xl bg-surface-container-low text-primary text-xs font-semibold"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => setModalBajaPaso(2)}
                    className="btn-press px-4 py-2.5 rounded-xl bg-red-700 text-white text-xs font-bold"
                  >
                    Continuar con la baja
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="text-xs text-on-surface-variant leading-relaxed">
                  Para confirmar la eliminación definitiva de{" "}
                  <strong className="text-primary">{usuario.email}</strong>,
                  escribe <strong className="font-mono text-red-800">ELIMINAR</strong>{" "}
                  en el recuadro inferior:
                </p>
                <input
                  type="text"
                  value={confirmTexto}
                  onChange={(e) => setConfirmTexto(e.target.value)}
                  placeholder="Escribe ELIMINAR"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low text-xs font-mono uppercase text-primary border border-red-200"
                />
                {errorBaja && (
                  <p className="text-xs text-red-800 bg-red-50 border border-red-200 p-3 rounded-xl">
                    {errorBaja}
                  </p>
                )}
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setModalBajaPaso(0)}
                    className="btn-press px-4 py-2.5 rounded-xl bg-surface-container-low text-primary text-xs font-semibold"
                  >
                    Volver atrás
                  </button>
                  <button
                    type="button"
                    disabled={
                      borrandoCuenta ||
                      confirmTexto.trim().toUpperCase() !== "ELIMINAR"
                    }
                    onClick={handleConfirmarBaja}
                    className="btn-press px-4 py-2.5 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-bold disabled:opacity-45"
                  >
                    {borrandoCuenta
                      ? "Eliminando cuenta..."
                      : "Eliminar definitivamente"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
