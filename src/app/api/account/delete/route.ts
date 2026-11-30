import { NextResponse } from "next/server";
import { getAuthenticatedUser, getSupabaseAdmin } from "@/lib/supabase-admin";

async function handleDeleteAccount(request: Request) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json(
        { ok: false, error: "Sesión no válida o expirada. Inicia sesión de nuevo para confirmar la baja." },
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

    // 2. Desvincular al usuario como inquilino o copropietario sin destruir contratos históricos de la otra parte
    await admin.from("contrato_inquilinos").delete().eq("usuario_id", userId);
    await admin
      .from("vivienda_propietarios")
      .delete()
      .eq("usuario_id", userId)
      .eq("rol", "gestor");

    await admin
      .from("contratos")
      .update({ inquilino_id: null })
      .eq("inquilino_id", userId);

    // 3. Anonimizar perfil (antes de eliminar el usuario de auth.users)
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

    // 4. Eliminar cuenta en Supabase Auth
    const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
    if (deleteError) {
      console.error("[API account/delete] Error deleteUser:", deleteError);
      return NextResponse.json(
        {
          ok: false,
          error: "No se pudo completar la eliminación de la cuenta en el proveedor de autenticación.",
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      mensaje: "Tu cuenta ha sido eliminada correctamente y tus datos personales han sido desvinculados.",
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
