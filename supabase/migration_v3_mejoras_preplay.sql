-- ============================================================================
-- Migración v3 — Mejoras críticas pre-Play Console (Techo y Hecho)
-- Script 100 % idempotente y SIN sentencias DROP (seguro para Supabase MCP)
-- ============================================================================

-- 1. Opción PRO por vivienda para activar/desactivar expedientes y averías
ALTER TABLE public.viviendas
  ADD COLUMN IF NOT EXISTS averias_habilitadas BOOLEAN NOT NULL DEFAULT TRUE;

-- 2. Columnas en contratos para documento adjunto, estado inicial y avisos de impago IA
ALTER TABLE public.contratos
  ADD COLUMN IF NOT EXISTS url_contrato_pdf TEXT,
  ADD COLUMN IF NOT EXISTS plantilla_aviso_impago TEXT,
  ADD COLUMN IF NOT EXISTS emails_impago_ia_activos BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS estado_inicial_validado_inquilino BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS estado_inicial_validado_en TIMESTAMPTZ;

-- 3. Columnas en movimientos para generación automática día 1 y control de vencimiento/avisos
ALTER TABLE public.movimientos
  ADD COLUMN IF NOT EXISTS mes_referencia TEXT,
  ADD COLUMN IF NOT EXISTS fecha_limite_pago DATE,
  ADD COLUMN IF NOT EXISTS aviso_mensual_enviado_en TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS aviso_vencido_enviado_en TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS idx_movimientos_renta_mes_unico
  ON public.movimientos(contrato_id, mes_referencia)
  WHERE tipo = 'renta' AND mes_referencia IS NOT NULL;

-- 4. Asegurar función auxiliar de inquilino (idempotente, sin DROP)
CREATE OR REPLACE FUNCTION public.es_inquilino_de_contrato(
  p_contrato_id UUID,
  p_user_id UUID DEFAULT auth.uid()
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.contratos c
    WHERE c.id = p_contrato_id AND c.inquilino_id = p_user_id
  )
  OR EXISTS (
    SELECT 1 FROM public.contrato_inquilinos ci
    WHERE ci.contrato_id = p_contrato_id AND ci.usuario_id = p_user_id
  );
$$;

-- 5. Asegurar política RLS UPDATE en contratos para que cualquier inquilino vinculado
--    pueda guardar estado_inicial_validado_inquilino y estado_inicial_validado_en
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'contratos'
      AND policyname = 'Inquilino actualiza estado inicial contrato'
  ) THEN
    CREATE POLICY "Inquilino actualiza estado inicial contrato"
      ON public.contratos
      FOR UPDATE
      USING (public.es_inquilino_de_contrato(id, auth.uid()))
      WITH CHECK (public.es_inquilino_de_contrato(id, auth.uid()));
  END IF;
END $$;
