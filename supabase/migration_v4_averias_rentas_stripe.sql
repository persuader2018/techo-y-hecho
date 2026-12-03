-- ============================================================================
-- Migración v4 — Averías, Emails multi-inquilino, Baja universal y Stripe
-- Script 100 % idempotente y SIN sentencias DROP (seguro para Supabase MCP)
-- ============================================================================

-- 1. Lista de emails de inquilinos directamente en contratos (visible y editable por propietario)
ALTER TABLE public.contratos
  ADD COLUMN IF NOT EXISTS emails_inquilinos TEXT[] NOT NULL DEFAULT '{}';

-- Backfill inicial desde email_inquilino_invitado cuando emails_inquilinos esté vacío
UPDATE public.contratos
SET emails_inquilinos = ARRAY[TRIM(email_inquilino_invitado)]
WHERE email_inquilino_invitado IS NOT NULL
  AND TRIM(email_inquilino_invitado) <> ''
  AND (emails_inquilinos IS NULL OR cardinality(emails_inquilinos) = 0);

-- 2. Columnas en incidencias para contador real de 15 días y "No conforme inquilino"
--    Nota: incidencias.estado mantiene su CHECK ('abierta','en_proceso','resuelta','descartada').
--    Para "Denegada Casero · No conforme inquilino" se usa estado = 'descartada' + no_conforme_inquilino_en IS NOT NULL.
ALTER TABLE public.incidencias
  ADD COLUMN IF NOT EXISTS fecha_tecnico_asignado TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS no_conforme_inquilino_en TIMESTAMPTZ;

-- 3. Asegurar política RLS para que un propietario/titular pueda eliminar su propio perfil
--    y que cualquier miembro pueda desvincularse limpiamente de vivienda_propietarios
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'vivienda_propietarios'
      AND policyname = 'Usuario abandona vivienda compartida'
  ) THEN
    CREATE POLICY "Usuario abandona vivienda compartida"
      ON public.vivienda_propietarios
      FOR DELETE
      USING (usuario_id = auth.uid());
  END IF;
END $$;
