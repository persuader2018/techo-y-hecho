import Link from "next/link";
import AppShell from "@/components/AppShell";

export default function EliminarCuentaPage() {
  return (
    <AppShell>
      <article className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-6">
        <span className="text-[11px] font-semibold uppercase tracking-widest text-secondary">
          Derecho de Supresión · RGPD y Requisitos de Google Play
        </span>
        <h1 className="font-editorial text-4xl text-primary font-normal">
          Eliminar cuenta y datos personales
        </h1>
        <div className="space-y-4 text-sm text-on-surface-variant leading-relaxed">
          <p>
            En <strong className="text-primary">Techo y Hecho</strong> puedes
            darte de baja y eliminar tu cuenta en cualquier momento, de forma
            inmediata y sin trabas, eligiendo cualquiera de estas dos vías:
          </p>

          <h2 className="font-editorial text-xl text-primary pt-2">
            1. Directamente desde la aplicación (inmediato)
          </h2>
          <ol className="list-decimal pl-5 space-y-2">
            <li>
              Inicia sesión en tu cuenta de{" "}
              <strong className="text-primary">Techo y Hecho</strong> (web o app
              móvil).
            </li>
            <li>
              Accede a tu panel principal (
              <Link
                href="/portal"
                className="text-secondary font-medium underline underline-offset-2"
              >
                Mi Piso
              </Link>{" "}
              si eres inquilino o{" "}
              <Link
                href="/propietario"
                className="text-secondary font-medium underline underline-offset-2"
              >
                Panel del Propietario
              </Link>{" "}
              si eres propietario) y baja hasta el apartado{" "}
              <strong className="text-primary">Ajustes de cuenta</strong>.
            </li>
            <li>
              Pulsa en{" "}
              <strong className="text-primary">
                Darse de baja / Eliminar mi cuenta
              </strong>{" "}
              y confirma la operación en el aviso de doble confirmación.
            </li>
          </ol>

          <h2 className="font-editorial text-xl text-primary pt-2">
            2. Mediante solicitud por correo electrónico
          </h2>
          <p>
            Si no puedes acceder a tu cuenta o prefieres que tramitemos la baja
            manualmente, escribe desde el correo electrónico con el que te
            registraste a{" "}
            <a
              href="mailto:josejavier.fernandezroman@gmail.com?subject=Solicitud%20de%20eliminaci%C3%B3n%20de%20cuenta%20-%20Techo%20y%20Hecho"
              className="text-primary font-semibold underline underline-offset-2"
            >
              josejavier.fernandezroman@gmail.com
            </a>{" "}
            indicando en el asunto <em>«Eliminar cuenta Techo y Hecho»</em>.
            Procesaremos tu solicitud en un plazo máximo de 72 horas laborables
            (y siempre dentro del límite legal de 30 días del RGPD).
          </p>

          <h2 className="font-editorial text-xl text-primary pt-2">
            3. Qué datos se eliminan y qué se conserva
          </h2>
          <ul className="list-disc pl-5 space-y-2">
            <li>
              <strong className="text-primary">Se eliminan de forma permanente:</strong>{" "}
              tu acceso de usuario, tu perfil (nombre, correo electrónico,
              presentación, pasaporte de solvencia), tus notificaciones, tus
              suscripciones a avisos push y cualquier vivienda que no tenga
              contratos vinculados con terceros.
            </li>
            <li>
              <strong className="text-primary">
                Suscripciones de pago (Plan PRO):
              </strong>{" "}
              antes de eliminar tu cuenta te recomendamos cancelar tu
              suscripción activa desde la sección{" "}
              <Link
                href="/planes"
                className="text-secondary font-medium underline underline-offset-2"
              >
                Planes
              </Link>{" "}
              para detener futuros cobros.
            </li>
            <li>
              <strong className="text-primary">
                Datos anonimizados por seguridad jurídica:
              </strong>{" "}
              si participabas en un contrato compartido con otra parte
              (propietario o inquilino), tu usuario se desvincula para no
              destruir el historial de recibos o incidencias de la otra parte,
              eliminando tus datos personales identificativos.
            </li>
          </ul>

          <div className="pt-4 border-t border-outline-variant/40 text-xs text-outline">
            Consulta también nuestra{" "}
            <Link
              href="/legal/privacidad"
              className="text-secondary font-medium underline underline-offset-2"
            >
              Política de Privacidad
            </Link>
            .
          </div>
        </div>
      </article>
    </AppShell>
  );
}
