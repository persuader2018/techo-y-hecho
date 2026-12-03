"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import FuentesOficialesBanner from "@/components/FuentesOficialesBanner";
import {
  BellRing,
  Building2,
  CalendarClock,
  ChevronDown,
  CreditCard,
  Crown,
  FileCheck2,
  HelpCircle,
  Mail,
  Search,
  ShieldCheck,
  Sparkles,
  UserMinus,
  Users,
  Wrench,
} from "lucide-react";

interface SeccionAyuda {
  id: string;
  titulo: string;
  resumen: string;
  etiqueta: string;
  icon: React.ComponentType<{ className?: string }>;
  pasos: {
    titulo: string;
    texto: string;
  }[];
  nota?: string;
}

const SECCIONES_AYUDA: SeccionAyuda[] = [
  {
    id: "primeros-pasos",
    titulo: "Primeros pasos: Propietario e Inquilino",
    resumen: "Cómo empezar en menos de dos minutos y vincular vuestra vivienda.",
    etiqueta: "Inicio",
    icon: Building2,
    pasos: [
      {
        titulo: "Si eres propietario",
        texto:
          "Crea tu cuenta eligiendo el perfil Propietario y da de alta tu vivienda desde Expedientes indicando la dirección, la renta mensual, el día de pago y la fecha de inicio del contrato. La app generará un código único de invitación para tu inquilino.",
      },
      {
        titulo: "Si eres inquilino",
        texto:
          "Regístrate como Inquilino e introduce el código que te ha pasado tu casero. En ese momento quedarás vinculado al piso y podrás consultar tus recibos, comunicar averías y recibir los documentos oficiales del contrato.",
      },
      {
        titulo: "Gratis para 1 vivienda",
        texto:
          "Si gestionas una única vivienda como propietario o vives como inquilino, puedes usar las funciones esenciales de Techo y Hecho de forma gratuita para siempre.",
      },
    ],
  },
  {
    id: "compartir-gestion",
    titulo: "Compartir la gestión de un piso",
    resumen:
      "Varios inquilinos en un mismo contrato y varios propietarios o gestores.",
    etiqueta: "Multi-usuario",
    icon: Users,
    pasos: [
      {
        titulo: "Varios inquilinos en el mismo piso",
        texto:
          "Si el piso lo comparten varias personas (parejas o compañeros de piso), todos pueden unirse al mismo contrato usando el código de invitación de la vivienda. Cada uno verá los recibos, incidencias y comunicaciones oficiales.",
      },
      {
        titulo: "Varios propietarios o gestores",
        texto:
          "Desde la ficha de cada vivienda puedes invitar a otros copropietarios o familiares que te ayuden a llevar el piso. Todos los gestores autorizados podrán revisar pagos, incidencias y documentos.",
      },
      {
        titulo: "¿Cuándo hace falta el Plan PRO?",
        texto:
          "Un propietario puede llevar 1 vivienda gratis (sea propia o compartida). Si necesitas gestionar 2 o más viviendas a la vez —ya sean tuyas o compartidas con otro propietario— necesitarás tener activo el Plan PRO.",
      },
    ],
  },
  {
    id: "renta-actualizacion",
    titulo: "Renta mensual, edición manual y actualización anual",
    resumen:
      "Cómo corregir un importe o día de pago y cuándo permite la ley subir la renta.",
    etiqueta: "Renta y LAU",
    icon: CalendarClock,
    pasos: [
      {
        titulo: "Edición manual de renta y día de pago",
        texto:
          "Si al crear el piso te equivocaste al escribir la renta mensual o quieres ajustar el día del mes en que se paga, puedes editarlo en cualquier momento desde el expediente del piso. Verás un aviso recordando que la renta pactada solo puede subirse en las fechas que marca la ley.",
      },
      {
        titulo: "Actualización anual legal (cada 12 meses)",
        texto:
          "Según la Ley de Arrendamientos Urbanos (LAU), la renta únicamente puede actualizarse cuando ha transcurrido al menos un año completo desde el inicio del contrato o desde la última revisión. Por seguridad, el botón de actualización legal permanece bloqueado hasta que se cumple ese plazo.",
      },
      {
        titulo: "Avisos automáticos con antelación",
        texto:
          "Techo y Hecho calcula las fechas clave de tu contrato y te avisa con tiempo (30 días antes del aniversario para actualizar la renta, y con 4 meses o 2 meses de antelación antes del fin de contrato o prórroga) para que nunca se te pase un plazo.",
      },
    ],
    nota: "Antes de aplicar cualquier actualización anual oficial, la app te pedirá confirmación para evitar cambios accidentales.",
  },
  {
    id: "comunicaciones-pdf",
    titulo: "Comunicaciones oficiales, PDFs y avisos por email",
    resumen:
      "Documentos claros listos para firmar y copias enviadas por correo electrónico.",
    etiqueta: "Documentos",
    icon: FileCheck2,
    pasos: [
      {
        titulo: "Documento de fin de contrato y fianza en PDF",
        texto:
          "Al finalizar un alquiler, los usuarios con Plan PRO pueden generar automáticamente un PDF completo de Fin de Contrato, Entrega de Llaves y Liquidación de Fianza con los datos del piso, suministros y espacio de firmas, listo para descargar o enviar por correo.",
      },
      {
        titulo: "Comunicado formal de actualización de renta",
        texto:
          "Cuando toca revisar la renta anual, puedes redactar y emitir el comunicado oficial en PDF con la renta anterior, el porcentaje legal aplicado, la nueva renta y la fecha exacta en que entra en vigor.",
      },
      {
        titulo: "Bandeja en la app y copia por email",
        texto:
          "Cada comunicación oficial queda guardada en la bandeja del inquilino dentro de la app y, si se marca la opción, se envía también por correo electrónico con el PDF adjunto. El inquilino puede activar o desactivar la recepción de copias por email cuando quiera.",
      },
    ],
  },
  {
    id: "pagos-incidencias",
    titulo: "Pagos, recibos e incidencias con IA",
    resumen:
      "Control claro de cada mensualidad y resolución rápida de averías del hogar.",
    etiqueta: "Día a día",
    icon: Wrench,
    pasos: [
      {
        titulo: "Recibos y control de pagos mensuales",
        texto:
          "En la sección Pagos verás el calendario adaptado al día de pago de tu contrato. El inquilino puede avisar de que ya ha hecho la transferencia y el propietario confirmarla para que el recibo quede acreditado.",
      },
      {
        titulo: "Averías e incidencias con orientación legal",
        texto:
          "Si se estropea una caldera, una persiana o un electrodoméstico, el inquilino puede abrir una incidencia con descripción y fotos. Nuestro asistente orienta de forma neutral sobre a quién corresponde la reparación según el artículo 21 de la LAU (desgaste habitual frente a conservación de la vivienda).",
      },
      {
        titulo: "Borrar una vivienda",
        texto:
          "Si ya no gestionas un piso, puedes eliminarlo desde Expedientes siempre que no tenga un contrato activo. Si todavía hay un alquiler en curso, primero deberás finalizar el contrato para conservar la seguridad jurídica de ambas partes.",
      },
    ],
  },
  {
    id: "notificaciones-privacidad",
    titulo: "Notificaciones en el móvil, privacidad y baja",
    resumen:
      "Cómo recibir alertas al instante, cómo cuidamos tus datos y cómo eliminar tu cuenta.",
    etiqueta: "Cuenta y Privacidad",
    icon: ShieldCheck,
    pasos: [
      {
        titulo: "Activar notificaciones en tu móvil",
        texto:
          "Pulsa el icono de la campana en la parte superior derecha de la app y toca «Activar notificaciones en tu móvil». Así recibirás alertas instantáneas cuando haya un nuevo recibo, una incidencia o un comunicado oficial.",
      },
      {
        titulo: "Privacidad y Custodia Cero",
        texto:
          "Cumplimos con el RGPD europeo y la normativa española (LOPDGDD). Tus datos se utilizan únicamente para gestionar tu alquiler y el Pasaporte de Solvencia no guarda copias de tu DNI ni de tus nóminas.",
      },
      {
        titulo: "Cómo darte de baja y eliminar tu cuenta",
        texto:
          "Puedes eliminar tu cuenta en cualquier momento desde los ajustes de tu perfil dentro de la app o consultando los pasos en la página de Eliminación de cuenta. Tus datos personales y suscripciones de avisos se eliminarán de forma segura.",
      },
    ],
  },
];

const PREGUNTAS_FRECUENTES = [
  {
    pregunta: "¿Qué pasa si el propietario intenta actualizar la renta antes de cumplir 1 año?",
    respuesta:
      "La aplicación bloquea automáticamente el botón de actualización anual legal y muestra la fecha exacta a partir de la cual estará disponible. Si solo necesitabas corregir un error al introducir el importe inicial, puedes usar la edición manual de renta.",
  },
  {
    pregunta: "¿Puedo compartir un mismo piso con mi pareja y con otro copropietario?",
    respuesta:
      "Sí. Techo y Hecho permite vincular varios inquilinos al mismo contrato y varios propietarios o gestores a la misma vivienda. Cada persona entra con su propia cuenta y correo.",
  },
  {
    pregunta: "¿Qué ocurre con los contratos si me doy de baja?",
    respuesta:
      "Tu cuenta personal, tus notificaciones y tu acceso se eliminan de inmediato. Para proteger la validez legal del historial de la otra parte, se conserva únicamente el registro anonimizado mínimo exigido si hubo un contrato activo.",
  },
  {
    pregunta: "¿Puedo cancelar el Plan PRO cuando quiera?",
    respuesta:
      "Sí, sin permanencia ni penalizaciones. El Plan PRO incluye el 1er mes gratuito de prueba y cuesta 2,99 €/mes a partir del 3er mes, y puedes darte de baja en cualquier momento.",
  },
];

export default function AyudaPage() {
  const [busqueda, setBusqueda] = useState("");
  const [faqAbierta, setFaqAbierta] = useState<number | null>(0);
  const [esAppAndroid, setEsAppAndroid] = useState(false);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const isTwa =
        params.get("source") === "twa" ||
        sessionStorage.getItem("tyh_twa") === "1" ||
        document.referrer.startsWith("android-app://");
      setEsAppAndroid(isTwa);
    } catch {
      setEsAppAndroid(false);
    }
  }, []);

  const termino = busqueda.trim().toLowerCase();

  const seccionesFiltradas = SECCIONES_AYUDA.filter((sec) => {
    if (!termino) return true;
    const enTitulo = sec.titulo.toLowerCase().includes(termino);
    const enResumen = sec.resumen.toLowerCase().includes(termino);
    const enPasos = sec.pasos.some(
      (p) =>
        p.titulo.toLowerCase().includes(termino) ||
        p.texto.toLowerCase().includes(termino)
    );
    return enTitulo || enResumen || enPasos;
  });

  const faqsFiltradas = PREGUNTAS_FRECUENTES.filter((f) => {
    if (!termino) return true;
    return (
      f.pregunta.toLowerCase().includes(termino) ||
      f.respuesta.toLowerCase().includes(termino)
    );
  });

  return (
    <AppShell>
      <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-10 py-8 sm:py-12 space-y-10">
        {/* Cabecera editorial */}
        <section className="rounded-3xl bg-surface-container-lowest border border-outline-variant/50 p-6 sm:p-10 shadow-xs">
          <div className="max-w-2xl space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-secondary-container/70 text-on-secondary-container text-[11px] font-bold uppercase tracking-wider">
              <HelpCircle className="w-3.5 h-3.5" />
              Centro de Ayuda
            </div>
            <h1 className="font-editorial text-3xl sm:text-4xl lg:text-5xl text-primary tracking-tight leading-tight">
              Todo lo que necesitas saber sobre Techo y Hecho
            </h1>
            <p className="text-sm sm:text-base text-on-surface-variant leading-relaxed">
              Guía clara, sin letra pequeña ni tecnicismos, para gestionar tu
              alquiler con tranquilidad tanto si eres propietario como
              inquilino.
            </p>

            {/* Buscador rápido */}
            <div className="relative pt-2 max-w-lg">
              <Search className="w-4 h-4 text-outline absolute left-4 top-[calc(50%+4px)] -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar: renta, PDF, inquilinos, notificaciones, baja..."
                aria-label="Buscar en la ayuda"
                className="w-full pl-11 pr-4 py-3 rounded-2xl bg-surface-container-low border border-outline-variant/60 text-sm text-primary placeholder:text-outline focus:outline-none focus:border-secondary focus:bg-surface-container-lowest transition-colors"
              />
            </div>
          </div>

          {/* Accesos rápidos */}
          <div className="mt-6 flex flex-wrap gap-2">
            {SECCIONES_AYUDA.map((sec) => (
              <a
                key={sec.id}
                href={`#${sec.id}`}
                className="px-3 py-1.5 rounded-full bg-surface-container-low hover:bg-secondary-container/60 text-xs font-semibold text-on-surface-variant hover:text-primary border border-outline-variant/40 transition-colors"
              >
                {sec.etiqueta}
              </a>
            ))}
            <a
              href="#plan-pro"
              className="px-3 py-1.5 rounded-full bg-amber-100/80 hover:bg-amber-200/80 text-xs font-semibold text-amber-950 border border-amber-300/60 transition-colors"
            >
              Plan PRO
            </a>
            <a
              href="#fuentes-oficiales"
              className="px-3 py-1.5 rounded-full bg-secondary-container/60 hover:bg-secondary-container text-xs font-semibold text-on-secondary-container border border-secondary/30 transition-colors"
            >
              Fuentes oficiales
            </a>
            <a
              href="#soporte"
              className="px-3 py-1.5 rounded-full bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-primary border border-outline-variant/50 transition-colors"
            >
              Soporte
            </a>
          </div>
        </section>

        {/* Guías paso a paso */}
        <section className="space-y-6">
          {seccionesFiltradas.length === 0 ? (
            <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/50 p-8 text-center space-y-2">
              <p className="text-sm font-semibold text-primary">
                No hemos encontrado resultados para «{busqueda}».
              </p>
              <p className="text-xs text-on-surface-variant">
                Prueba con otra palabra o escríbenos directamente al correo de
                soporte al final de esta página.
              </p>
            </div>
          ) : (
            seccionesFiltradas.map((sec) => {
              const Icon = sec.icon;
              return (
                <article
                  key={sec.id}
                  id={sec.id}
                  className="scroll-mt-24 rounded-3xl bg-surface-container-lowest border border-outline-variant/50 p-6 sm:p-8 shadow-xs space-y-6"
                >
                  <div className="flex items-start gap-4">
                    <div className="w-11 h-11 rounded-2xl bg-secondary-container/70 text-on-secondary-container flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-secondary">
                        {sec.etiqueta}
                      </span>
                      <h2 className="font-editorial text-2xl text-primary tracking-tight mt-0.5">
                        {sec.titulo}
                      </h2>
                      <p className="text-sm text-on-surface-variant mt-1">
                        {sec.resumen}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {sec.pasos.map((paso) => (
                      <div
                        key={paso.titulo}
                        className="rounded-2xl bg-surface-container-low/70 border border-outline-variant/40 p-5 space-y-2"
                      >
                        <h3 className="text-sm font-bold text-primary">
                          {paso.titulo}
                        </h3>
                        <p className="text-xs sm:text-[13px] text-on-surface-variant leading-relaxed">
                          {paso.texto}
                        </p>
                      </div>
                    ))}
                  </div>

                  {sec.nota && (
                    <div className="rounded-2xl bg-secondary-container/35 border border-secondary/20 px-4 py-3 flex items-start gap-2.5 text-xs text-on-secondary-container">
                      <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-secondary" />
                      <span>{sec.nota}</span>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </section>

        {/* Bloque dedicado al Plan PRO (cumpliendo política Google Play en TWA) */}
        <section
          id="plan-pro"
          className="scroll-mt-24 rounded-3xl bg-primary text-on-primary p-6 sm:p-9 shadow-md overflow-hidden relative"
        >
          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8 space-y-3">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-200/20 text-amber-200 text-[11px] font-bold uppercase tracking-wider">
                <Crown className="w-3.5 h-3.5" />
                Plan PRO · Oferta de lanzamiento
              </div>
              <h2 className="font-editorial text-2xl sm:text-3xl tracking-tight">
                1er mes gratuito de prueba y 2,99 €/mes a partir del 3er mes
              </h2>
              <p className="text-sm text-primary-fixed leading-relaxed max-w-2xl">
                Pensado para propietarios que gestionan 2 o más viviendas (propias
                o compartidas) o desean emitir comunicados legales y documentos
                de fin de contrato en PDF con envío directo por email. Sin
                permanencia: puedes darte de baja en cualquier momento.
              </p>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 text-xs text-primary-fixed">
                <li className="flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-secondary-fixed shrink-0" />
                  Gestión ilimitada de pisos y copropietarios
                </li>
                <li className="flex items-center gap-2">
                  <FileCheck2 className="w-4 h-4 text-secondary-fixed shrink-0" />
                  PDFs de fin de contrato y actualización de renta
                </li>
                <li className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-secondary-fixed shrink-0" />
                  Envío por email al inquilino con documento adjunto
                </li>
                <li className="flex items-center gap-2">
                  <BellRing className="w-4 h-4 text-secondary-fixed shrink-0" />
                  Cancelación libre en cualquier momento
                </li>
              </ul>
            </div>

            <div className="lg:col-span-4 flex flex-col items-start lg:items-end justify-center gap-3">
              {esAppAndroid ? (
                <div className="rounded-2xl bg-white/10 border border-white/15 p-4 text-xs text-primary-fixed leading-relaxed">
                  La información y gestión del Plan PRO se realiza desde la
                  versión web oficial de Techo y Hecho.
                </div>
              ) : (
                <Link
                  href="/planes"
                  className="btn-press inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-secondary-fixed text-on-secondary-container font-bold text-sm hover:opacity-95"
                >
                  <Crown className="w-4 h-4" />
                  Ver detalles del Plan PRO
                </Link>
              )}
            </div>
          </div>
        </section>

        {/* Preguntas frecuentes */}
        {faqsFiltradas.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-editorial text-2xl sm:text-3xl text-primary tracking-tight">
              Preguntas frecuentes
            </h2>
            <div className="space-y-3">
              {faqsFiltradas.map((faq, idx) => {
                const abierta = faqAbierta === idx;
                return (
                  <div
                    key={faq.pregunta}
                    className="rounded-2xl bg-surface-container-lowest border border-outline-variant/50 overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setFaqAbierta(abierta ? null : idx)}
                      aria-expanded={abierta}
                      className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 hover:bg-surface-container-low/50 transition-colors"
                    >
                      <span className="text-sm font-semibold text-primary">
                        {faq.pregunta}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-outline shrink-0 transition-transform duration-200 ${
                          abierta ? "rotate-180 text-secondary" : ""
                        }`}
                      />
                    </button>
                    {abierta && (
                      <div className="px-5 pb-4 text-xs sm:text-sm text-on-surface-variant leading-relaxed border-t border-outline-variant/30 pt-3">
                        {faq.respuesta}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Fuentes oficiales y aviso de no afiliación gubernamental (Google Play) */}
        <FuentesOficialesBanner variant="full" />

        {/* Enlaces de privacidad, baja y contacto de soporte */}
        <section
          id="soporte"
          className="scroll-mt-24 grid grid-cols-1 md:grid-cols-12 gap-5"
        >
          <div className="md:col-span-7 rounded-3xl bg-surface-container-lowest border border-outline-variant/50 p-6 sm:p-8 flex flex-col justify-between gap-5">
            <div className="space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-secondary">
                Soporte directo
              </span>
              <h2 className="font-editorial text-2xl text-primary">
                ¿Te queda alguna duda o necesitas ayuda con tu alquiler?
              </h2>
              <p className="text-sm text-on-surface-variant leading-relaxed">
                Escríbenos directamente y te responderemos personalmente lo antes
                posible.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <a
                href="mailto:josejavier.fernandezroman@gmail.com?subject=Consulta%20Techo%20y%20Hecho"
                className="btn-press inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-primary text-on-primary hover:bg-primary-container text-xs sm:text-sm font-semibold"
              >
                <Mail className="w-4 h-4" />
                josejavier.fernandezroman@gmail.com
              </a>
            </div>
          </div>

          <div className="md:col-span-5 rounded-3xl bg-surface-container-low/80 border border-outline-variant/50 p-6 sm:p-8 space-y-4">
            <div className="flex items-center gap-2 text-primary font-bold text-sm">
              <UserMinus className="w-4 h-4 text-secondary" />
              Privacidad y eliminación de cuenta
            </div>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              Tienes control total sobre tus datos personales. Puedes consultar
              nuestra política de privacidad o solicitar la baja definitiva de
              tu cuenta cuando lo desees.
            </p>
            <div className="flex flex-col gap-2 pt-1">
              <Link
                href="/legal/privacidad"
                className="text-xs font-semibold text-secondary hover:text-primary underline underline-offset-4"
              >
                Leer Política de Privacidad (RGPD)
              </Link>
              <Link
                href="/legal/eliminar-cuenta"
                className="text-xs font-semibold text-secondary hover:text-primary underline underline-offset-4"
              >
                Cómo darme de baja y eliminar mi cuenta
              </Link>
            </div>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
