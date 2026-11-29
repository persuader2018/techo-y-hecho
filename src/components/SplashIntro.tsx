"use client";

import { useEffect, useState } from "react";

const SPLASH_KEY = "tyh_splash_shown_session";

export default function SplashIntro() {
  const [mostrar, setMostrar] = useState(false);

  useEffect(() => {
    try {
      if (!sessionStorage.getItem(SPLASH_KEY)) {
        sessionStorage.setItem(SPLASH_KEY, "1");
        setMostrar(true);
        const timer = setTimeout(() => setMostrar(false), 980);
        return () => clearTimeout(timer);
      }
    } catch {
      // noop
    }
  }, []);

  if (!mostrar) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[100] bg-surface flex flex-col items-center justify-center gap-4 animate-splash pointer-events-none"
    >
      <img
        src="/images/logo-techoyhecho.jpg"
        alt="Techo y Hecho"
        className="w-16 h-16 rounded-2xl object-cover shadow-md border border-outline-variant/50 animate-pulse-soft"
      />
      <div className="text-center">
        <p className="font-editorial text-3xl text-primary tracking-tight">
          Techo y Hecho
        </p>
        <p className="text-xs font-semibold uppercase tracking-widest text-secondary mt-1">
          Alquiler sereno y transparente
        </p>
      </div>
    </div>
  );
}
