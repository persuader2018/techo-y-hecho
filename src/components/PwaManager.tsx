"use client";

import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const TWA_SESSION_KEY = "tyh_twa";
const DISMISS_INSTALL_KEY = "tyh_install_banner_dismissed";

export default function PwaManager() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [mostrarBanner, setMostrarBanner] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // 1. Detección de app Android (TWA / Google Play)
    let esTwa = false;
    try {
      const params = new URLSearchParams(window.location.search);
      const fromQuery = params.get("source") === "twa";
      const fromReferrer =
        typeof document !== "undefined" &&
        document.referrer.startsWith("android-app://");

      if (fromQuery || fromReferrer) {
        sessionStorage.setItem(TWA_SESSION_KEY, "1");
      }
      esTwa = sessionStorage.getItem(TWA_SESSION_KEY) === "1";
    } catch {
      // noop
    }

    // 2. Registro del Service Worker (/sw.js)
    if ("serviceWorker" in navigator) {
      const registerSw = () => {
        navigator.serviceWorker
          .register("/sw.js", { scope: "/" })
          .catch(() => {
            // Registro silencioso en entornos sin SW
          });
      };
      if (document.readyState === "complete") {
        registerSw();
      } else {
        window.addEventListener("load", registerSw, { once: true });
      }
    }

    // 3. Banner discreto de instalación solo en navegador web (no instalada ni TWA)
    const yaInstalada =
      esTwa ||
      window.matchMedia?.("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone ===
        true;

    if (yaInstalada) return;

    let descartado = false;
    try {
      descartado = sessionStorage.getItem(DISMISS_INSTALL_KEY) === "1";
    } catch {
      // noop
    }
    if (descartado) return;

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setMostrarBanner(true);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setMostrarBanner(false);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const handleInstalar = async () => {
    if (!deferredPrompt) return;
    try {
      await deferredPrompt.prompt();
      await deferredPrompt.userChoice;
    } catch {
      // noop
    } finally {
      setDeferredPrompt(null);
      setMostrarBanner(false);
    }
  };

  const handleDescartar = () => {
    setMostrarBanner(false);
    try {
      sessionStorage.setItem(DISMISS_INSTALL_KEY, "1");
    } catch {
      // noop
    }
  };

  if (!mostrarBanner || !deferredPrompt) return null;

  return (
    <div
      role="region"
      aria-label="Instalar aplicación Techo y Hecho"
      className="fixed bottom-20 lg:bottom-6 left-4 right-4 sm:left-auto sm:right-6 z-40 sm:max-w-sm bg-surface-container-lowest/95 backdrop-blur-xl border border-outline-variant/70 rounded-2xl shadow-xl p-3.5 flex items-center gap-3 animate-enter no-print"
    >
      <img
        src="/icons/icon-192.png"
        alt="Techo y Hecho"
        className="w-11 h-11 rounded-xl border border-outline-variant/40 shrink-0"
      />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-bold text-primary leading-tight">
          Instalar app en tu móvil
        </p>
        <p className="text-[11px] text-on-surface-variant mt-0.5 leading-snug">
          Accede más rápido a tus recibos, avisos y documentos.
        </p>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={handleInstalar}
          className="btn-press inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-primary text-on-primary hover:bg-primary-container text-xs font-semibold"
        >
          <Download className="w-3.5 h-3.5" />
          Instalar
        </button>
        <button
          type="button"
          onClick={handleDescartar}
          aria-label="Cerrar aviso de instalación"
          className="p-1.5 rounded-lg text-outline hover:text-primary hover:bg-surface-container-low transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
