"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  CreditCard,
  Crown,
  ExternalLink,
  Globe,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import { isAndroidTwa, useApp } from "@/components/AppContext";
import { supabase } from "@/lib/supabase";

export default function PlanesPage() {
  const { usuario, recargarPerfil, mostrarToast } = useApp();
  const [enAppAndroid, setEnAppAndroid] = useState(false);
  const [cargandoCheckout, setCargandoCheckout] = useState(false);
  const [cargandoPortal, setCargandoPortal] = useState(false);
  const [verificandoPago, setVerificandoPago] = useState(false);
  const [avisoStripe, setAvisoStripe] = useState<string | null>(null);
  const [pagoConfirmadoMsg, setPagoConfirmadoMsg] = useState<string | null>(
    null
  );

  useEffect(() => {
    setEnAppAndroid(isAndroidTwa());
  }, []);

  // Verificar retorno de Stripe (?session_id=... o ?pago=ok&session_id=...)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get("session_id");
    if (!sessionId) return;

    let cancelado = false;
    const verificar = async () => {
      setVerificandoPago(true);
      try {
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        };
        if (supabase) {
          const { data } = await supabase.auth.getSession();
          if (data.session?.access_token) {
            headers.Authorization = `Bearer ${data.session.access_token}`;
          }
        }
        const res = await fetch("/api/stripe/verify-session", {
          method: "POST",
          headers,
          body: JSON.stringify({ sessionId }),
        });
        const data = await res.json().catch(() => ({}));
        if (cancelado) return;
        if (res.ok && (data.ok || data.esPro || data.es_pro)) {
          await recargarPerfil();
          setPagoConfirmadoMsg(
            "¡Plan PRO activado correctamente! Ya tienes acceso a todas las ventajas PRO."
          );
          mostrarToast("¡Bienvenido al Plan PRO de Techo y Hecho!");
          window.history.replaceState({}, "", "/planes");
        } else {
          setAvisoStripe(
            data.error ||
              data.mensaje ||
              "Estamos confirmando tu suscripción con Stripe. Recarga en unos segundos si aún no ves el Plan PRO activo."
          );
        }
      } catch {
        if (!cancelado) {
          setAvisoStripe(
            "No pudimos verificar automáticamente el pago. Si el cobro se completó, tu Plan PRO se activará en breve."
          );
        }
      } finally {
        if (!cancelado) setVerificandoPago(false);
      }
    };

    void verificar();
    return () => {
      cancelado = true;
    };
  }, [recargarPerfil, mostrarToast]);

  const obtenerAuthHeaders = async (): Promise<Record<string, string>> => {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (supabase && usuario && !usuario.esDemo) {
      const { data } = await supabase.auth.getSession();
      if (data.session?.access_token) {
        headers.Authorization = `Bearer ${data.session.access_token}`;
      }
    }
    return headers;
  };

  const activarPlanPro = async () => {
    if (!usuario) {
      setAvisoStripe(
        "Inicia sesión primero con tu cuenta de propietario para activar el Plan PRO."
      );
      return;
    }
    if (usuario.esDemo) {
      setAvisoStripe(
        "Estás en modo Demo. Crea tu cuenta gratuita para activar el Plan PRO con tu 1er mes gratuito de prueba."
      );
      return;
    }

    setCargandoCheckout(true);
    setAvisoStripe(null);
    try {
      const headers = await obtenerAuthHeaders();
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers,
        body: JSON.stringify({
          userId: usuario.id,
          email: usuario.email,
          plan: "pro_mensual",
          returnPath: "/planes",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.url) {
        window.location.href = data.url;
        return;
      }
      setAvisoStripe(
        data.mensaje ||
          data.error ||
          "No se pudo abrir la pasarela de pago en este momento. Inténtalo de nuevo en unos segundos."
      );
    } catch {
      setAvisoStripe(
        "Error de conexión al iniciar la suscripción. Revisa tu conexión e inténtalo de nuevo."
      );
    } finally {
      setCargandoCheckout(false);
    }
  };

  const abrirPortalSuscripcion = async () => {
    if (!usuario || usuario.esDemo) {
      mostrarToast("Disponible para cuentas reales con suscripción activa.");
      return;
    }
    setCargandoPortal(true);
    setAvisoStripe(null);
    try {
      const headers = await obtenerAuthHeaders();
      const res = await fetch("/api/stripe/portal", {
        method: "POST",
        headers,
        body: JSON.stringify({
          userId: usuario.id,
          email: usuario.email,
          returnPath: "/planes",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.url) {
        window.location.href = data.url;
        return;
      }
      setAvisoStripe(
        data.mensaje ||
          data.error ||
          "No se pudo abrir el portal de gestión de suscripción. Si necesitas ayuda, escribe a josejavier.fernandezroman@gmail.com."
      );
    } catch {
      setAvisoStripe("Error de conexión al abrir el portal de suscripción.");
    } finally {
      setCargandoPortal(false);
    }
  };

  return (
    <AppShell>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-16 space-y-8 animate-enter">
        <div className="text-center max-w-2xl mx-auto space-y-2.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-secondary">
            <Sparkles className="w-3.5 h-3.5" />
            Sin comisiones sobre tu alquiler · Baja en cualquier momento
          </span>
          <h1 className="font-editorial text-4xl sm:text-5xl text-primary font-normal">
            Gratis para empezar, Pro cuando creces
          </h1>
          <p className="text-sm text-on-surface-variant">
            Para los <strong>inquilinos</strong> la aplicación y su Asesor Legal
            IA son <strong>100 % gratuitos</strong>. Los propietarios tienen su
            primera vivienda gratis para siempre.
          </p>
        </div>

        {verificandoPago && (
          <div className="p-4 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-950 text-center font-semibold">
            Verificando tu suscripción con Stripe y activando el Plan PRO...
          </div>
        )}

        {pagoConfirmadoMsg && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 text-center font-semibold">
            {pagoConfirmadoMsg}
          </div>
        )}

        {avisoStripe && (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 text-center">
            {avisoStripe}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
          {/* Plan Gratis */}
          <div className="bg-surface-container-lowest rounded-2xl p-8 border border-outline-variant/50 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <span className="px-3 py-1 rounded-full bg-surface-container text-primary text-xs font-bold uppercase">
                Plan Gratis
              </span>
              <div>
                <span className="font-editorial text-4xl text-primary">0 €</span>
                <span className="text-xs text-outline"> / para siempre</span>
              </div>
              <ul className="space-y-2.5 text-sm text-on-surface-variant">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-secondary shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-primary">1 vivienda</strong> en
                    alquiler para propietarios (propia o compartida).
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-secondary shrink-0 mt-0.5" />
                  <span>
                    Generación y verificación de recibos de renta y suministros
                    con día de pago personalizable.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-secondary shrink-0 mt-0.5" />
                  <span>
                    Gestión de averías, fotos del estado inicial, avisos de
                    fechas legales y subida de contrato, fianza y CEE.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-secondary shrink-0 mt-0.5" />
                  <span>
                    Para inquilinos: Asesor Legal IA, bandeja de comunicados,
                    Pasaporte de Buen Inquilino y Solvencia Custodia Cero{" "}
                    <strong>siempre gratis</strong>.
                  </span>
                </li>
              </ul>
            </div>
            <p className="text-xs text-outline">
              Incluido automáticamente al crear tu cuenta.
            </p>
          </div>

          {/* Plan Pro Propietario */}
          <div className="bg-primary text-on-primary rounded-2xl p-8 border-2 border-amber-300/60 shadow-lg flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-300/20 text-amber-200 text-xs font-bold uppercase">
                  <Crown className="w-3.5 h-3.5" />
                  Plan Pro · Propietarios
                </span>
                <span className="px-2.5 py-1 rounded-full bg-emerald-400/20 text-emerald-200 text-[11px] font-bold">
                  1er mes gratis
                </span>
              </div>

              <div className="space-y-1">
                <div>
                  <span className="font-editorial text-4xl">0 €</span>
                  <span className="text-xs text-primary-fixed-dim">
                    {" "}
                    el 1er mes gratuito de prueba
                  </span>
                </div>
                <p className="text-xs text-amber-200 font-semibold">
                  2,99 €/mes a partir del 3er mes · Date de baja en cualquier
                  momento.
                </p>
              </div>

              <ul className="space-y-2.5 text-sm text-primary-fixed-dim">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-secondary-fixed shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-white">Viviendas ilimitadas</strong>{" "}
                    (más de 1 piso propio o compartido con otros gestores).
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-secondary-fixed shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-white">
                      Documentos legales en PDF y envío por email:
                    </strong>{" "}
                    comunicado de actualización de renta, fin de contrato y
                    avisos automáticos por impago con IA.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-secondary-fixed shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-white">
                      Control total por piso y Catálogo Verificado:
                    </strong>{" "}
                    activa o desactiva averías por vivienda y consulta el
                    catálogo de inquilinos con solvencia verificada.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-secondary-fixed shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-white">
                      Análisis IA de Documentos Subidos:
                    </strong>{" "}
                    revisión automática de contrato, depósito de fianza y
                    certificado energético frente a la LAU.
                  </span>
                </li>
              </ul>
            </div>

            {/* Cumplimiento Google Play: dentro de TWA Android NO mostramos botones de compra externa */}
            {enAppAndroid ? (
              <div className="p-4 rounded-xl bg-white/10 border border-white/20 space-y-2 text-xs">
                <div className="flex items-center gap-2 font-bold text-white">
                  <Globe className="w-4 h-4 text-secondary-fixed shrink-0" />
                  Gestión del Plan PRO desde la web
                </div>
                <p className="text-primary-fixed-dim leading-relaxed">
                  {usuario?.esPro
                    ? "Tu cuenta ya tiene el Plan PRO activo. Puedes consultar o gestionar tu plan desde tu navegador web en techo-y-hecho.vercel.app."
                    : "La gestión y activación del Plan PRO se realiza directamente desde nuestra web oficial en techo-y-hecho.vercel.app."}
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {usuario?.esPro && !usuario.esDemo ? (
                  <>
                    <div className="px-3.5 py-2 rounded-xl bg-emerald-400/20 text-emerald-100 text-xs font-bold text-center">
                      Tienes el Plan PRO activo en tu cuenta
                    </div>
                    <button
                      type="button"
                      disabled={cargandoPortal}
                      onClick={abrirPortalSuscripcion}
                      className="btn-press w-full py-3.5 rounded-xl bg-surface text-primary text-xs font-bold inline-flex items-center justify-center gap-2 hover:bg-surface-container-high disabled:opacity-60"
                    >
                      <ExternalLink className="w-4 h-4 text-secondary" />
                      {cargandoPortal
                        ? "Abriendo portal..."
                        : "Gestionar o cancelar suscripción"}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={cargandoCheckout}
                    onClick={activarPlanPro}
                    className="btn-press w-full py-3.5 rounded-xl bg-surface text-primary text-xs font-bold inline-flex items-center justify-center gap-2 hover:bg-surface-container-high disabled:opacity-60"
                  >
                    <CreditCard className="w-4 h-4 text-secondary" />
                    {cargandoCheckout
                      ? "Conectando con Stripe..."
                      : "Empezar 1er mes gratis (después 2,99 €/mes desde el 3er mes)"}
                  </button>
                )}

                {!usuario && (
                  <p className="text-[11px] text-center text-primary-fixed-dim">
                    ¿Aún no tienes cuenta?{" "}
                    <Link
                      href="/acceso?modo=register&rol=propietario"
                      className="underline font-semibold text-white"
                    >
                      Créala gratis en 1 minuto
                    </Link>
                  </p>
                )}

                <p className="text-[11px] text-primary-fixed-dim flex items-center justify-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-secondary-fixed" />
                  Pago seguro con Stripe · Sin permanencia, cancela cuando quieras.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
