-- ============================================================================
-- Migración v2 — Techo y Hecho PRO, Multi-propietario, Multi-inquilino,
-- Comunicaciones legales, Notificaciones, Web Push y Stripe
-- Script 100 % idempotente (seguro para ejecutar varias veces en Supabase SQL Editor)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Tabla perfiles (asegurar existencia + nuevas columnas Stripe / email)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.perfiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nombre_completo TEXT,
  rol TEXT NOT NULL DEFAULT 'inquilino' CHECK (rol IN ('propietario', 'inquilino')),
  es_pro BOOLEAN NOT NULL DEFAULT FALSE,
  codigo_pasaporte TEXT,
  presentacion_inquilino TEXT,
  solvencia_integrada JSONB,
  indice_confianza INTEGER DEFAULT 85,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.perfiles
  ADD COLUMN IF NOT EXISTS stripe_customer_id TEXT,
  ADD COLUMN IF NOT EXISTS stripe_subscription_id TEXT,
  ADD COLUMN IF NOT EXISTS stripe_subscription_status TEXT,
  ADD COLUMN IF NOT EXISTS email TEXT,
  ADD COLUMN IF NOT EXISTS notificaciones_email BOOLEAN NOT NULL DEFAULT TRUE;

CREATE INDEX IF NOT EXISTS idx_perfiles_stripe_customer
  ON public.perfiles(stripe_customer_id)
  WHERE stripe_customer_id IS NOT NULL;

-- Backfill de email en perfiles desde auth.users
UPDATE public.perfiles p
SET email = u.email
FROM auth.users u
WHERE p.id = u.id
  AND (p.email IS NULL OR p.email = '');

-- ----------------------------------------------------------------------------
-- 2. Ampliación de viviendas y contratos
-- ----------------------------------------------------------------------------
ALTER TABLE public.viviendas
  ADD COLUMN IF NOT EXISTS imagen_url TEXT,
  ADD COLUMN IF NOT EXISTS codigo_copropietario TEXT;

-- Generar código de invitación de copropietario para viviendas existentes
UPDATE public.viviendas
SET codigo_copropietario = 'COP-' || UPPER(SUBSTRING(encode(gen_random_bytes(4), 'hex'), 1, 6))
WHERE codigo_copropietario IS NULL OR codigo_copropietario = '';

ALTER TABLE public.viviendas
  ALTER COLUMN codigo_copropietario SET DEFAULT ('COP-' || UPPER(SUBSTRING(encode(gen_random_bytes(4), 'hex'), 1, 6)));

CREATE UNIQUE INDEX IF NOT EXISTS idx_viviendas_codigo_copropietario
  ON public.viviendas(codigo_copropietario)
  WHERE codigo_copropietario IS NOT NULL;

ALTER TABLE public.contratos
  ADD COLUMN IF NOT EXISTS codigo_vinculacion TEXT,
  ADD COLUMN IF NOT EXISTS dia_pago_mes INTEGER NOT NULL DEFAULT 5,
  ADD COLUMN IF NOT EXISTS rango_pago_fin INTEGER,
  ADD COLUMN IF NOT EXISTS fecha_inicio_renta DATE,
  ADD COLUMN IF NOT EXISTS ultima_notificacion_legal TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS ultima_actualizacion_renta DATE;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'contratos_dia_pago_mes_check'
  ) THEN
    ALTER TABLE public.contratos
      ADD CONSTRAINT contratos_dia_pago_mes_check CHECK (dia_pago_mes BETWEEN 1 AND 28);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'contratos_rango_pago_fin_check'
  ) THEN
    ALTER TABLE public.contratos
      ADD CONSTRAINT contratos_rango_pago_fin_check
      CHECK (rango_pago_fin IS NULL OR (rango_pago_fin BETWEEN 1 AND 28 AND rango_pago_fin >= dia_pago_mes));
  END IF;
END $$;

UPDATE public.contratos
SET fecha_inicio_renta = fecha_inicio
WHERE fecha_inicio_renta IS NULL;

-- ----------------------------------------------------------------------------
-- 3. Tablas puente multi-propietario y multi-inquilino
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.vivienda_propietarios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vivienda_id UUID NOT NULL REFERENCES public.viviendas(id) ON DELETE CASCADE,
  usuario_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  rol TEXT NOT NULL DEFAULT 'gestor' CHECK (rol IN ('titular', 'gestor')),
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (vivienda_id, usuario_id)
);

CREATE INDEX IF NOT EXISTS idx_vivienda_propietarios_usuario
  ON public.vivienda_propietarios(usuario_id);

CREATE INDEX IF NOT EXISTS idx_vivienda_propietarios_vivienda
  ON public.vivienda_propietarios(vivienda_id);

-- Backfill desde viviendas.propietario_id
INSERT INTO public.vivienda_propietarios (vivienda_id, usuario_id, rol)
SELECT id, propietario_id, 'titular'
FROM public.viviendas
WHERE propietario_id IS NOT NULL
ON CONFLICT (vivienda_id, usuario_id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.contrato_inquilinos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contrato_id UUID NOT NULL REFERENCES public.contratos(id) ON DELETE CASCADE,
  usuario_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email_notificaciones TEXT,
  recibir_emails BOOLEAN NOT NULL DEFAULT TRUE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (contrato_id, usuario_id)
);

CREATE INDEX IF NOT EXISTS idx_contrato_inquilinos_usuario
  ON public.contrato_inquilinos(usuario_id);

CREATE INDEX IF NOT EXISTS idx_contrato_inquilinos_contrato
  ON public.contrato_inquilinos(contrato_id);

-- Backfill desde contratos.inquilino_id
INSERT INTO public.contrato_inquilinos (contrato_id, usuario_id, email_notificaciones, recibir_emails)
SELECT
  c.id,
  c.inquilino_id,
  COALESCE(p.email, u.email, c.email_inquilino_invitado),
  COALESCE(p.notificaciones_email, TRUE)
FROM public.contratos c
LEFT JOIN public.perfiles p ON p.id = c.inquilino_id
LEFT JOIN auth.users u ON u.id = c.inquilino_id
WHERE c.inquilino_id IS NOT NULL
ON CONFLICT (contrato_id, usuario_id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 4. Comunicaciones formales, Notificaciones y Suscripciones Web Push
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.comunicaciones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contrato_id UUID NOT NULL REFERENCES public.contratos(id) ON DELETE CASCADE,
  vivienda_id UUID NOT NULL REFERENCES public.viviendas(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL CHECK (tipo IN ('fin_contrato', 'actualizacion_renta', 'aviso_legal', 'general')),
  titulo TEXT NOT NULL,
  cuerpo TEXT NOT NULL,
  pdf_base64_o_url TEXT,
  enviado_por_email BOOLEAN NOT NULL DEFAULT FALSE,
  email_destino TEXT,
  creado_por UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  leido_en TIMESTAMPTZ,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_comunicaciones_contrato
  ON public.comunicaciones(contrato_id, creado_en DESC);

CREATE TABLE IF NOT EXISTS public.notificaciones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  vivienda_id UUID REFERENCES public.viviendas(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL CHECK (tipo IN ('recibo', 'pago', 'incidencia', 'comunicacion', 'aviso_legal')),
  titulo TEXT NOT NULL,
  mensaje TEXT NOT NULL,
  enlace TEXT,
  leida BOOLEAN NOT NULL DEFAULT FALSE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notificaciones_usuario_fecha
  ON public.notificaciones(usuario_id, leida, creado_en DESC);

CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_usuario
  ON public.push_subscriptions(usuario_id);

-- ----------------------------------------------------------------------------
-- 5. Funciones auxiliares SECURITY DEFINER (evitan recursión en RLS)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.es_propietario_de_vivienda(
  p_vivienda_id UUID,
  p_user_id UUID DEFAULT auth.uid()
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.viviendas v
    WHERE v.id = p_vivienda_id AND v.propietario_id = p_user_id
  )
  OR EXISTS (
    SELECT 1 FROM public.vivienda_propietarios vp
    WHERE vp.vivienda_id = p_vivienda_id AND vp.usuario_id = p_user_id
  );
$$;

CREATE OR REPLACE FUNCTION public.es_propietario_de_contrato(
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
    WHERE c.id = p_contrato_id
      AND (
        c.propietario_id = p_user_id
        OR EXISTS (
          SELECT 1 FROM public.vivienda_propietarios vp
          WHERE vp.vivienda_id = c.vivienda_id AND vp.usuario_id = p_user_id
        )
      )
  );
$$;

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

CREATE OR REPLACE FUNCTION public.es_parte_de_contrato(
  p_contrato_id UUID,
  p_user_id UUID DEFAULT auth.uid()
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.es_propietario_de_contrato(p_contrato_id, p_user_id)
      OR public.es_inquilino_de_contrato(p_contrato_id, p_user_id);
$$;

CREATE OR REPLACE FUNCTION public.contar_viviendas_propietario(p_user_id UUID)
RETURNS INTEGER
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COUNT(DISTINCT vivienda_id)::INTEGER
  FROM (
    SELECT id AS vivienda_id FROM public.viviendas WHERE propietario_id = p_user_id
    UNION
    SELECT vivienda_id FROM public.vivienda_propietarios WHERE usuario_id = p_user_id
  ) t;
$$;

-- ----------------------------------------------------------------------------
-- 6. Triggers de negocio:
--    a) Sincronizar titular en vivienda_propietarios al crear una vivienda
--    b) Impedir que un propietario no-PRO gestione más de 1 vivienda
--    c) Impedir borrar una vivienda si tiene algún contrato activo
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.trg_check_limite_viviendas_pro()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_es_pro BOOLEAN := FALSE;
  v_total_otras INTEGER := 0;
BEGIN
  SELECT COALESCE(es_pro, FALSE)
  INTO v_es_pro
  FROM public.perfiles
  WHERE id = NEW.usuario_id;

  IF v_es_pro THEN
    RETURN NEW;
  END IF;

  SELECT COUNT(DISTINCT vivienda_id)::INTEGER
  INTO v_total_otras
  FROM (
    SELECT id AS vivienda_id FROM public.viviendas
    WHERE propietario_id = NEW.usuario_id AND id <> NEW.vivienda_id
    UNION
    SELECT vivienda_id FROM public.vivienda_propietarios
    WHERE usuario_id = NEW.usuario_id AND vivienda_id <> NEW.vivienda_id
  ) otras;

  IF v_total_otras >= 1 THEN
    RAISE EXCEPTION 'PRO_REQUIRED: El plan gratuito permite gestionar 1 vivienda. Activa Techo y Hecho PRO para gestionar más viviendas (propias o compartidas).'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS check_limite_viviendas_pro ON public.vivienda_propietarios;
CREATE TRIGGER check_limite_viviendas_pro
  BEFORE INSERT ON public.vivienda_propietarios
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_check_limite_viviendas_pro();

CREATE OR REPLACE FUNCTION public.trg_vivienda_insert_titular()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.vivienda_propietarios (vivienda_id, usuario_id, rol)
  VALUES (NEW.id, NEW.propietario_id, 'titular')
  ON CONFLICT (vivienda_id, usuario_id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS vivienda_insert_titular ON public.viviendas;
CREATE TRIGGER vivienda_insert_titular
  AFTER INSERT ON public.viviendas
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_vivienda_insert_titular();

CREATE OR REPLACE FUNCTION public.trg_prevent_delete_vivienda_activa()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.contratos
    WHERE vivienda_id = OLD.id AND estado = 'activo'
  ) THEN
    RAISE EXCEPTION 'CONTRATO_ACTIVO: No puedes eliminar esta vivienda mientras tenga un contrato activo. Finaliza el contrato primero.'
      USING ERRCODE = 'P0001';
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS prevent_delete_vivienda_activa ON public.viviendas;
CREATE TRIGGER prevent_delete_vivienda_activa
  BEFORE DELETE ON public.viviendas
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_prevent_delete_vivienda_activa();

-- ----------------------------------------------------------------------------
-- 7. RPCs Multi-inquilino y Multi-propietario
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.vincular_contrato_por_codigo(p_codigo TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_codigo_limpio TEXT := UPPER(TRIM(COALESCE(p_codigo, '')));
  v_contrato RECORD;
  v_email TEXT;
  v_recibir BOOLEAN := TRUE;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Debes iniciar sesión para vincular un contrato.');
  END IF;

  IF v_codigo_limpio = '' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Introduce un código de vinculación válido.');
  END IF;

  SELECT id, vivienda_id, propietario_id, inquilino_id, estado
  INTO v_contrato
  FROM public.contratos
  WHERE UPPER(COALESCE(codigo_vinculacion, '')) = v_codigo_limpio
     OR UPPER(COALESCE(codigo_invitacion, '')) = v_codigo_limpio
  ORDER BY creado_en DESC
  LIMIT 1;

  IF v_contrato.id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'No encontramos ningún contrato con ese código.');
  END IF;

  IF v_contrato.estado = 'finalizado' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Este contrato ya figura como finalizado.');
  END IF;

  SELECT COALESCE(p.email, u.email), COALESCE(p.notificaciones_email, TRUE)
  INTO v_email, v_recibir
  FROM auth.users u
  LEFT JOIN public.perfiles p ON p.id = u.id
  WHERE u.id = v_user_id;

  -- Insertar en contrato_inquilinos (soporta múltiples inquilinos en el mismo contrato)
  INSERT INTO public.contrato_inquilinos (contrato_id, usuario_id, email_notificaciones, recibir_emails)
  VALUES (v_contrato.id, v_user_id, v_email, v_recibir)
  ON CONFLICT (contrato_id, usuario_id) DO NOTHING;

  -- Mantener compatibilidad con columna legacy contratos.inquilino_id si estaba vacía
  IF v_contrato.inquilino_id IS NULL THEN
    UPDATE public.contratos
    SET inquilino_id = v_user_id
    WHERE id = v_contrato.id;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'contrato_id', v_contrato.id,
    'vivienda_id', v_contrato.vivienda_id
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.vincular_copropietario_por_codigo(p_codigo TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_codigo_limpio TEXT := UPPER(TRIM(COALESCE(p_codigo, '')));
  v_vivienda RECORD;
  v_es_pro BOOLEAN := FALSE;
  v_otras INTEGER := 0;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Debes iniciar sesión para unirte como propietario/gestor.');
  END IF;

  IF v_codigo_limpio = '' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Introduce un código de copropietario válido.');
  END IF;

  SELECT id, alias, propietario_id
  INTO v_vivienda
  FROM public.viviendas
  WHERE UPPER(COALESCE(codigo_copropietario, '')) = v_codigo_limpio
  LIMIT 1;

  IF v_vivienda.id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'No encontramos ninguna vivienda con ese código de copropietario.');
  END IF;

  -- Si ya es propietario/gestor de esta vivienda, devolver ok directamente
  IF public.es_propietario_de_vivienda(v_vivienda.id, v_user_id) THEN
    RETURN jsonb_build_object(
      'ok', true,
      'vivienda_id', v_vivienda.id,
      'alias', v_vivienda.alias,
      'ya_vinculado', true
    );
  END IF;

  -- Comprobar límite PRO (máx. 1 vivienda si no es PRO)
  SELECT COALESCE(es_pro, FALSE)
  INTO v_es_pro
  FROM public.perfiles
  WHERE id = v_user_id;

  v_otras := public.contar_viviendas_propietario(v_user_id);

  IF NOT v_es_pro AND v_otras >= 1 THEN
    RETURN jsonb_build_object(
      'ok', false,
      'requiere_pro', true,
      'error', 'Ya gestionas 1 vivienda con el plan gratuito. Activa Techo y Hecho PRO para gestionar más viviendas.'
    );
  END IF;

  INSERT INTO public.vivienda_propietarios (vivienda_id, usuario_id, rol)
  VALUES (v_vivienda.id, v_user_id, 'gestor')
  ON CONFLICT (vivienda_id, usuario_id) DO NOTHING;

  RETURN jsonb_build_object(
    'ok', true,
    'vivienda_id', v_vivienda.id,
    'alias', v_vivienda.alias
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 8. Row Level Security (RLS) actualizado para multi-propietario y multi-inquilino
-- ----------------------------------------------------------------------------
ALTER TABLE public.perfiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.viviendas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contratos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incidencias ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.movimientos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.actualizaciones_renta ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vivienda_propietarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contrato_inquilinos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comunicaciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notificaciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

-- Perfiles
DROP POLICY IF EXISTS "Usuario gestiona su perfil" ON public.perfiles;
CREATE POLICY "Usuario gestiona su perfil"
  ON public.perfiles FOR ALL
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Viviendas (multi-propietario + lectura para inquilinos del contrato)
DROP POLICY IF EXISTS "Propietario gestiona sus viviendas" ON public.viviendas;
DROP POLICY IF EXISTS "Propietarios ven y editan sus viviendas" ON public.viviendas;
DROP POLICY IF EXISTS "Propietario crea vivienda" ON public.viviendas;
DROP POLICY IF EXISTS "Titular elimina vivienda" ON public.viviendas;
DROP POLICY IF EXISTS "Inquilinos ven su vivienda" ON public.viviendas;

CREATE POLICY "Propietarios ven y editan sus viviendas"
  ON public.viviendas FOR SELECT
  USING (
    public.es_propietario_de_vivienda(id, auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.contratos c
      WHERE c.vivienda_id = id AND public.es_inquilino_de_contrato(c.id, auth.uid())
    )
  );

CREATE POLICY "Propietario crea vivienda"
  ON public.viviendas FOR INSERT
  WITH CHECK (auth.uid() = propietario_id);

CREATE POLICY "Propietarios editan sus viviendas"
  ON public.viviendas FOR UPDATE
  USING (public.es_propietario_de_vivienda(id, auth.uid()))
  WITH CHECK (public.es_propietario_de_vivienda(id, auth.uid()));

CREATE POLICY "Titular elimina vivienda"
  ON public.viviendas FOR DELETE
  USING (auth.uid() = propietario_id);

-- Contratos
DROP POLICY IF EXISTS "Partes ven sus contratos" ON public.contratos;
DROP POLICY IF EXISTS "Propietario crea y edita sus contratos" ON public.contratos;
DROP POLICY IF EXISTS "Propietarios gestionan contratos" ON public.contratos;
DROP POLICY IF EXISTS "Inquilino actualiza estado inicial contrato" ON public.contratos;

CREATE POLICY "Partes ven sus contratos"
  ON public.contratos FOR SELECT
  USING (public.es_parte_de_contrato(id, auth.uid()));

CREATE POLICY "Propietarios gestionan contratos"
  ON public.contratos FOR ALL
  USING (public.es_propietario_de_contrato(id, auth.uid()))
  WITH CHECK (public.es_propietario_de_vivienda(vivienda_id, auth.uid()));

CREATE POLICY "Inquilino actualiza estado inicial contrato"
  ON public.contratos FOR UPDATE
  USING (public.es_inquilino_de_contrato(id, auth.uid()))
  WITH CHECK (public.es_inquilino_de_contrato(id, auth.uid()));

-- Incidencias
DROP POLICY IF EXISTS "Partes ven incidencias de su contrato" ON public.incidencias;
DROP POLICY IF EXISTS "Partes crean incidencias en su contrato" ON public.incidencias;
DROP POLICY IF EXISTS "Partes actualizan incidencias de su contrato" ON public.incidencias;

CREATE POLICY "Partes ven incidencias de su contrato"
  ON public.incidencias FOR SELECT
  USING (public.es_parte_de_contrato(contrato_id, auth.uid()));

CREATE POLICY "Partes crean incidencias en su contrato"
  ON public.incidencias FOR INSERT
  WITH CHECK (public.es_parte_de_contrato(contrato_id, auth.uid()));

CREATE POLICY "Partes actualizan incidencias de su contrato"
  ON public.incidencias FOR UPDATE
  USING (public.es_parte_de_contrato(contrato_id, auth.uid()))
  WITH CHECK (public.es_parte_de_contrato(contrato_id, auth.uid()));

-- Movimientos
DROP POLICY IF EXISTS "Partes ven movimientos de su contrato" ON public.movimientos;
DROP POLICY IF EXISTS "Propietario gestiona movimientos" ON public.movimientos;
DROP POLICY IF EXISTS "Partes actualizan movimientos de su contrato" ON public.movimientos;

CREATE POLICY "Partes ven movimientos de su contrato"
  ON public.movimientos FOR SELECT
  USING (public.es_parte_de_contrato(contrato_id, auth.uid()));

CREATE POLICY "Propietario gestiona movimientos"
  ON public.movimientos FOR ALL
  USING (public.es_propietario_de_contrato(contrato_id, auth.uid()))
  WITH CHECK (public.es_propietario_de_contrato(contrato_id, auth.uid()));

CREATE POLICY "Inquilino marca pago en movimientos"
  ON public.movimientos FOR UPDATE
  USING (public.es_inquilino_de_contrato(contrato_id, auth.uid()))
  WITH CHECK (public.es_inquilino_de_contrato(contrato_id, auth.uid()));

-- Actualizaciones de renta
DROP POLICY IF EXISTS "Partes ven actualizaciones de renta" ON public.actualizaciones_renta;
DROP POLICY IF EXISTS "Propietario registra actualizaciones de renta" ON public.actualizaciones_renta;

CREATE POLICY "Partes ven actualizaciones de renta"
  ON public.actualizaciones_renta FOR SELECT
  USING (public.es_parte_de_contrato(contrato_id, auth.uid()));

CREATE POLICY "Propietario registra actualizaciones de renta"
  ON public.actualizaciones_renta FOR INSERT
  WITH CHECK (public.es_propietario_de_contrato(contrato_id, auth.uid()));

-- vivienda_propietarios
DROP POLICY IF EXISTS "Propietarios ven miembros de su vivienda" ON public.vivienda_propietarios;
DROP POLICY IF EXISTS "Titular gestiona copropietarios" ON public.vivienda_propietarios;

CREATE POLICY "Propietarios ven miembros de su vivienda"
  ON public.vivienda_propietarios FOR SELECT
  USING (public.es_propietario_de_vivienda(vivienda_id, auth.uid()));

CREATE POLICY "Titular gestiona copropietarios"
  ON public.vivienda_propietarios FOR DELETE
  USING (
    usuario_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.viviendas v
      WHERE v.id = vivienda_id AND v.propietario_id = auth.uid()
    )
  );

-- contrato_inquilinos
DROP POLICY IF EXISTS "Partes ven inquilinos del contrato" ON public.contrato_inquilinos;
DROP POLICY IF EXISTS "Inquilino actualiza sus preferencias email" ON public.contrato_inquilinos;
DROP POLICY IF EXISTS "Propietario desvincula inquilino" ON public.contrato_inquilinos;

CREATE POLICY "Partes ven inquilinos del contrato"
  ON public.contrato_inquilinos FOR SELECT
  USING (public.es_parte_de_contrato(contrato_id, auth.uid()));

CREATE POLICY "Inquilino actualiza sus preferencias email"
  ON public.contrato_inquilinos FOR UPDATE
  USING (usuario_id = auth.uid())
  WITH CHECK (usuario_id = auth.uid());

CREATE POLICY "Propietario desvincula inquilino"
  ON public.contrato_inquilinos FOR DELETE
  USING (
    usuario_id = auth.uid()
    OR public.es_propietario_de_contrato(contrato_id, auth.uid())
  );

-- Comunicaciones
DROP POLICY IF EXISTS "Partes ven comunicaciones de su contrato" ON public.comunicaciones;
DROP POLICY IF EXISTS "Propietario crea comunicaciones" ON public.comunicaciones;
DROP POLICY IF EXISTS "Partes marcan lectura de comunicaciones" ON public.comunicaciones;

CREATE POLICY "Partes ven comunicaciones de su contrato"
  ON public.comunicaciones FOR SELECT
  USING (public.es_parte_de_contrato(contrato_id, auth.uid()));

CREATE POLICY "Propietario crea comunicaciones"
  ON public.comunicaciones FOR INSERT
  WITH CHECK (public.es_propietario_de_contrato(contrato_id, auth.uid()));

CREATE POLICY "Partes marcan lectura de comunicaciones"
  ON public.comunicaciones FOR UPDATE
  USING (public.es_parte_de_contrato(contrato_id, auth.uid()))
  WITH CHECK (public.es_parte_de_contrato(contrato_id, auth.uid()));

-- Notificaciones
DROP POLICY IF EXISTS "Usuario ve y gestiona sus notificaciones" ON public.notificaciones;
DROP POLICY IF EXISTS "Partes crean notificaciones" ON public.notificaciones;

CREATE POLICY "Usuario ve y gestiona sus notificaciones"
  ON public.notificaciones FOR SELECT
  USING (auth.uid() = usuario_id);

CREATE POLICY "Usuario actualiza sus notificaciones"
  ON public.notificaciones FOR UPDATE
  USING (auth.uid() = usuario_id)
  WITH CHECK (auth.uid() = usuario_id);

CREATE POLICY "Usuario borra sus notificaciones"
  ON public.notificaciones FOR DELETE
  USING (auth.uid() = usuario_id);

CREATE POLICY "Usuarios autenticados crean notificaciones"
  ON public.notificaciones FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

-- Push subscriptions
DROP POLICY IF EXISTS "Usuario gestiona sus push subscriptions" ON public.push_subscriptions;
CREATE POLICY "Usuario gestiona sus push subscriptions"
  ON public.push_subscriptions FOR ALL
  USING (auth.uid() = usuario_id)
  WITH CHECK (auth.uid() = usuario_id);
