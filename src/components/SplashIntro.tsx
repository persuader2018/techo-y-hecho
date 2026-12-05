"use client";

import { useCallback, useEffect, useState } from "react";

const SPLASH_KEY = "tyh_splash_shown_session";

export default function SplashIntro() {
  const [visible, setVisible] = useState(false);
  const [saliendo, setSaliendo] = useState(false);

  const cerrarSplash = useCallback(() => {
    setSaliendo(true);
    window.setTimeout(() => {
      setVisible(false);
    }, 360);
  }, []);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(SPLASH_KEY)) return;
      sessionStorage.setItem(SPLASH_KEY, "1");
    } catch {
      return;
    }

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    setVisible(true);

    const duracionVisible = reducedMotion ? 550 : 1850;
    const exitTimer = window.setTimeout(() => {
      setSaliendo(true);
    }, duracionVisible);

    const unmountTimer = window.setTimeout(() => {
      setVisible(false);
    }, duracionVisible + 380);

    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(unmountTimer);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-label="Bienvenida a Techo y Hecho"
      onClick={cerrarSplash}
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden select-none cursor-pointer ${
        saliendo ? "splash-exit-anim pointer-events-none" : ""
      }`}
      style={{
        background:
          "radial-gradient(circle at 50% 42%, #ffffff 0%, #fbf9f4 52%, #efeae0 100%)",
      }}
    >
      {/* Brillo ambiental suave dorado y esmeralda */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div
          className="absolute left-1/2 top-[42%] -translate-x-1/2 -translate-y-1/2 w-[360px] h-[360px] sm:w-[480px] sm:h-[480px] rounded-full blur-3xl opacity-45"
          style={{
            background:
              "radial-gradient(circle, rgba(63,102,92,0.28) 0%, rgba(201,162,94,0.22) 48%, rgba(251,249,244,0) 74%)",
          }}
        />
      </div>

      {/* Botón discreto para saltar */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          cerrarSplash();
        }}
        className="absolute top-5 right-5 sm:top-7 sm:right-8 z-20 px-3.5 py-1.5 rounded-full text-[11px] font-semibold tracking-wider uppercase text-on-surface-variant bg-surface-container-lowest/85 hover:bg-surface-container-lowest border border-outline-variant/60 shadow-xs backdrop-blur-md transition-colors"
      >
        Saltar
      </button>

      {/* Escena 3D principal */}
      <div className="splash-stage relative flex flex-col items-center justify-center px-6">
        <div className="splash-preserve-3d relative flex items-center justify-center w-36 h-36 sm:w-44 sm:h-44">
          {/* Halo volumétrico dorado-esmeralda en plano trasero */}
          <div
            aria-hidden="true"
            className="splash-halo-anim absolute -inset-7 rounded-full blur-2xl"
            style={{
              background:
                "conic-gradient(from 135deg, rgba(63,102,92,0.38), rgba(201,162,94,0.42), rgba(190,232,220,0.48), rgba(63,102,92,0.38))",
            }}
          />

          {/* Aro orbital arquitectónico en perspectiva */}
          <div
            aria-hidden="true"
            className="splash-ring-anim absolute -inset-5 rounded-full border border-secondary/30"
            style={{
              boxShadow:
                "0 0 28px rgba(63,102,92,0.16), inset 0 0 18px rgba(201,162,94,0.16)",
            }}
          />

          {/* Medallón 3D del logo */}
          <div className="splash-medallion-anim splash-preserve-3d relative w-28 h-28 sm:w-32 sm:h-32">
            {/* Espesor posterior para profundidad 3D real */}
            <div
              aria-hidden="true"
              className="absolute inset-0 rounded-[28px]"
              style={{
                transform: "translateZ(-10px)",
                background:
                  "linear-gradient(145deg, #274e45 0%, #161513 55%, #b88e47 100%)",
                boxShadow:
                  "0 24px 48px -12px rgba(22, 21, 19, 0.32), 0 8px 20px -4px rgba(63, 102, 92, 0.22)",
              }}
            />

            {/* Cara frontal del medallón con borde dorado-esmeralda */}
            <div
              className="relative w-full h-full rounded-[28px] overflow-hidden border border-white/80 bg-[#fbf9f4] p-2.5 flex items-center justify-center"
              style={{
                transform: "translateZ(2px)",
                boxShadow:
                  "inset 0 1px 1px rgba(255,255,255,0.9), 0 14px 34px -8px rgba(22,21,19,0.22)",
              }}
            >
              <img
                src="/images/logo-techoyhecho.jpg"
                alt="Techo y Hecho"
                className="w-full h-full object-contain rounded-[20px]"
              />

              {/* Reflejo especular diagonal */}
              <div
                aria-hidden="true"
                className="splash-sheen-anim pointer-events-none absolute inset-y-0 -left-1/2 w-1/2"
                style={{
                  background:
                    "linear-gradient(105deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.72) 48%, rgba(255,244,214,0.45) 60%, rgba(255,255,255,0) 100%)",
                }}
              />
            </div>
          </div>
        </div>

        {/* Sombra de contacto multicapa */}
        <div
          aria-hidden="true"
          className="splash-shadow-anim mt-3 h-3 w-28 sm:w-32 rounded-full blur-md"
          style={{
            background:
              "radial-gradient(ellipse at center, rgba(22,21,19,0.34) 0%, rgba(63,102,92,0.16) 55%, rgba(22,21,19,0) 80%)",
          }}
        />

        {/* Tipografía editorial */}
        <div className="mt-7 text-center">
          <p className="splash-title-anim font-editorial text-4xl sm:text-5xl text-primary tracking-tight leading-none">
            Techo y Hecho
          </p>
          <div
            aria-hidden="true"
            className="splash-line-anim mx-auto mt-3.5 h-[2px] w-16 rounded-full"
            style={{
              background:
                "linear-gradient(90deg, rgba(63,102,92,0) 0%, #3f665c 35%, #c9a25e 65%, rgba(201,162,94,0) 100%)",
            }}
          />
          <p className="splash-subtitle-anim mt-3 text-[11px] sm:text-xs font-semibold uppercase tracking-[0.22em] text-secondary">
            Alquiler tranquilo y transparente
          </p>
        </div>
      </div>

      {/* Indicación táctil muy discreta en la base */}
      <p className="splash-subtitle-anim absolute bottom-7 text-[11px] text-outline/80">
        Toca en cualquier lugar para entrar
      </p>
    </div>
  );
}
