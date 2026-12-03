import { NextResponse } from "next/server";
import { getAuthenticatedUser, getSupabaseAdmin } from "@/lib/supabase-admin";

async function handleDeleteAccount(request: Request) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Sesión no válida o expirada. Inicia sesión de nuevo para confirmar la baja.",
        },
        { status: 401 }
      );
    }

    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "El servidor no tiene configurada la variable SUPABASE_SERVICE_ROLE_KEY para completar la baja automática. Escribe a josejavier.fernandezroman@gmail.com para tramitarla.",
        },
        { status: 503 }
      );
    }

    const userId = user.id;

    // 1. Limpiar suscripciones push y notificaciones personales
    await admin.from("push_subscriptions").delete().eq("usuario_id", userId);
    await admin.from("notificaciones").delete().eq("usuario_id", userId);

    // 2. Desvincular al usuario como inquilino (mantiene contratos históricos del propietario intactos)
    await admin.from("contrato_inquilinos").delete().eq("usuario_id", userId);
    await admin
      .from("contratos")
      .update({ inquilino_id: null })
      .eq("inquilino_id", userId);

    // 3. Limpiar incidencias o comunicaciones reportadas por este usuario si bloquearan FK
    await admin
      .from("comunicaciones")
      .update({ creado_por: null })
      .eq("creado_por", userId);

    // 4. Gestionar viviendas donde el usuario figura como propietario_id titular
    const { data: viviendasPropias } = await admin
      .from("viviendas")
      .select("id")
      .eq("propietario_id", userId);

    for (const viv of viviendasPropias || []) {
      const viviendaId = String(viv.id);

      // Comprobar si existe otro copropietario en vivienda_propietarios
      const { data: otrosCoprop } = await admin
        .from("vivienda_propietarios")
        .select("usuario_id")
        .eq("vivienda_id", viviendaId)
        .neq("usuario_id", userId)
        .limit(1);

      const nuevoTitularId = otrosCoprop?.[0]?.usuario_id
        ? String(otrosCoprop[0].usuario_id)
        : null;

      if (nuevoTitularId) {
        // Transferir titularidad de la vivienda y contratos al otro copropietario
        await admin
          .from("viviendas")
          .update({ propietario_id: nuevoTitularId })
          .eq("id", viviendaId);
        await admin
          .from("contratos")
          .update({ propietario_id: nuevoTitularId })
          .eq("vivienda_id", viviendaId)
          .eq("propietario_id", userId);
        await admin
          .from("vivienda_propietarios")
          .update({ rol: "titular" })
          .eq("vivienda_id", viviendaId)
          .eq("usuario_id", nuevoTitularId);
        await admin
          .from("vivienda_propietarios")
          .delete()
          .eq("vivienda_id", viviendaId)
          .eq("usuario_id", userId);
      } else {
        // Sin otros copropietarios: finalizar contratos activos (para pasar el trigger prevent_delete_vivienda_activa)
        // y eliminar registros dependientes antes de borrar la vivienda
        const { data: contratosViv } = await admin
          .from("contratos")
          .select("id")
          .eq("vivienda_id", viviendaId);

        const contratoIds = (contratosViv || []).map((c) => String(c.id));
        if (contratoIds.length > 0) {
          await admin
            .from("contratos")
            .update({
              estado: "finalizado",
              fecha_finalizacion: new Date().toISOString().slice(0, 10),
            })
            .in("id", contratoIds);

          await admin.from("comunicaciones").delete().in("contrato_id", contratoIds);
          await admin.from("actualizaciones_renta").delete().in("contrato_id", contratoIds);
          await admin.from("movimientos").delete().in("contrato_id", contratoIds);
          await admin.from("incidencias").delete().in("contrato_id", contratoIds);
          await admin.from("contrato_inquilinos").delete().in("contrato_id", contratoIds);
          await admin.from("contratos").delete().in("id", contratoIds);
        }

        await admin.from("notificaciones").delete().eq("vivienda_id", viviendaId);
        await admin.from("vivienda_propietarios").delete().eq("vivienda_id", viviendaId);
        await admin.from("viviendas").delete().eq("id", viviendaId);
      }
    }

    // 5. Eliminar cualquier participación restante en vivienda_propietarios y contratos huérfanos del usuario
    await admin.from("vivienda_propietarios").delete().eq("usuario_id", userId);
    await admin.from("contratos").delete().eq("propietario_id", userId);
    await admin.from("incidencias").delete().eq("reportado_por", userId);

    // 6. Anonimizar y borrar fila de perfiles antes de eliminar en Supabase Auth
    await admin
      .from("perfiles")
      .update({
        nombre_completo: "Usuario dado de baja",
        email: null,
        presentacion_inquilino: null,
        solvencia_integrada: null,
        notificaciones_email: false,
      })
      .eq("id", userId);

    await admin.from("perfiles").delete().eq("id", userId);

    // 7. Eliminar cuenta en Supabase Auth
    const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
    if (deleteError) {
      console.error("[API account/delete] Error deleteUser:", deleteError);
      return NextResponse.json(
        {
          ok: false,
          error: `No se pudo completar la eliminación de la cuenta en autenticación: ${deleteError.message}`,
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      mensaje:
        "Tu cuenta ha sido eliminada correctamente y tus datos personales han sido borrados.",
    });
  } catch (error) {
    console.error("[API account/delete] Error:", error);
    return NextResponse.json(
      { ok: false, error: "Error interno al tramitar la baja de usuario." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  return handleDeleteAccount(request);
}

export async function DELETE(request: Request) {
  return handleDeleteAccount(request);
}
