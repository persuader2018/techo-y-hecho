"use client";

import { useState } from "react";
import { CheckCircle2, CreditCard, Crown, ShieldCheck } from "lucide-react";
import AppShell from "@/components/AppShell";

export default function PlanesPage() {
  const [avisoStripe, setAvisoStripe] = useState<string | null>(null);

  const probarActivacionPro = async () => {
    const res = await fetch("/api/stripe/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        concepto: "Suscripción Mensual Plan Pro Propietario — Techo y Hecho",
        importeEur: 9.9,
      }),
    });
    const data = await res.json();
    setAvisoStripe(
      data.mensaje ||
        "La pasarela de Stripe está preparada y pendiente únicamente de conectar tu cuenta comercial."
    );
  };

  return (
    <AppShell>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-16 space-y-8 animate-enter">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <span className="text-xs font-bold uppercase tracking-widest text-secondary">
            Tarifas transparentes · Sin comisiones sobre tu alquiler
          </span>
          <h1 className="font-editorial text-4xl sm:text-5xl text-primary font-normal">
            Gratis para empezar, Pro cuando creces
          </h1>
          <p className="text-sm text-on-surface-variant">
            Para los <strong>inquilinos</strong> la aplicación y su Asesor Legal
            IA son <strong>100 % gratuitos</strong>. Los propietarios pagan solo
            si necesitan funciones avanzadas.
          </p>
        </div>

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
                    alquiler para propietarios.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-secondary shrink-0 mt-0.5" />
                  <span>
                    Generación y verificación de recibos de renta y suministros.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-secondary shrink-0 mt-0.5" />
                  <span>
                    Gestión de averías, fotos del estado inicial y subida de
                    contrato, fianza y certificado energético.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-secondary shrink-0 mt-0.5" />
                  <span>
                    Para inquilinos: Asesor Legal IA, Pasaporte de Buen Inquilino
                    y Solvencia Custodia Cero <strong>siempre gratis</strong>.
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
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-300/20 text-amber-200 text-xs font-bold uppercase">
                <Crown className="w-3.5 h-3.5" />
                Plan Pro · Propietarios
              </span>
              <div>
                <span className="font-editorial text-4xl">9,90 €</span>
                <span className="text-xs text-primary-fixed-dim"> / mes (+ IVA)</span>
              </div>
              <ul className="space-y-2.5 text-sm text-primary-fixed-dim">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-secondary-fixed shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-white">Viviendas ilimitadas</strong>{" "}
                    (más de 1 piso en alquiler en el mismo panel).
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-secondary-fixed shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-white">
                      Catálogo de Inquilinos Verificados
                    </strong>{" "}
                    con scoring de solvencia y % de pagos puntuales reales.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-secondary-fixed shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-white">
                      Análisis IA de Documentos Subidos:
                    </strong>{" "}
                    auditoría automática de tu contrato, depósito de fianza y
                    certificado energético frente a la LAU y RDL 29/2026.
                  </span>
                </li>
              </ul>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={probarActivacionPro}
                className="btn-press w-full py-3.5 rounded-xl bg-surface text-primary text-xs font-bold inline-flex items-center justify-center gap-2 hover:bg-surface-container-high"
              >
                <CreditCard className="w-4 h-4 text-secondary" />
                Activar Plan Pro (Stripe preparado)
              </button>
              <p className="text-[11px] text-primary-fixed-dim flex items-center justify-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-secondary-fixed" />
                Pasarela Stripe lista para activar al validar tus datos de pago.
              </p>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
