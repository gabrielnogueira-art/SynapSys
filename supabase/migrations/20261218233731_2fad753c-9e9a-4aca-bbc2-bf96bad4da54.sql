-- 1) Bloqueio do vínculo encerra o acesso à Secretaria, mesmo com papel hierárquico antigo.
CREATE OR REPLACE FUNCTION platform_private.secretariat_access(_contract_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE c public.platform_contracts%ROWTYPE; pm public.platform_memberships%ROWTYPE; cg text; lv text; allowed jsonb; headquarters_member boolean;
BEGIN
 IF auth.uid() IS NULL THEN RETURN jsonb_build_object('scope','none','canWrite',false); END IF;
 SELECT * INTO c FROM public.platform_contracts WHERE id=_contract_id;
 IF NOT FOUND OR c.data->>'status'='suspenso' OR NOT (c.data->'activeModules' ? 'igreja_secretaria') THEN RETURN jsonb_build_object('scope','none','canWrite',false); END IF;
 IF public.is_master(auth.uid()) THEN RETURN jsonb_build_object('scope','sede','canWrite',true); END IF;
 IF EXISTS (SELECT 1 FROM public.platform_memberships b WHERE b.user_id=auth.uid() AND b.contract_id=_contract_id AND b.status='bloqueado') THEN RETURN jsonb_build_object('scope','none','canWrite',false); END IF;
 SELECT * INTO pm FROM public.platform_memberships WHERE user_id=auth.uid() AND contract_id=_contract_id AND status='ativo' ORDER BY created_at LIMIT 1;
 IF FOUND THEN
  cg := coalesce(nullif(trim(pm.data->>'assignedCongregation'),''),nullif(trim(c.data->'memberCongregationOverrides'->>pm.id::text),''));
  allowed := coalesce(pm.data->'allowedModules', c.data->'memberModuleOverrides'->pm.id::text);
  lv := coalesce(pm.data->'moduleLevels'->>'igreja_secretaria', c.data->'memberModuleLevelOverrides'->pm.id::text->>'igreja_secretaria','admin');
  IF pm.access_level='gestor_contrato' THEN RETURN jsonb_build_object('scope','sede','canWrite',true); END IF;
  IF allowed IS NULL OR allowed='[]'::jsonb OR allowed ? 'igreja_secretaria' THEN
   IF cg IS NOT NULL THEN
    headquarters_member := EXISTS(SELECT 1 FROM public.congregations g JOIN public.headquarters h ON h.id=g.headquarters_id WHERE g.is_headquarters AND h.ministry_id=c.ministry_id AND g.name=cg) OR EXISTS(SELECT 1 FROM public.platform_module_data md CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(md.data)='array' THEN md.data ELSE '[]'::jsonb END) u WHERE md.contract_id=_contract_id AND md.module_key='church_units' AND u->>'name'=cg AND u->>'hierarchy' IN ('SEDE DE CAMPO','Sede','Igreja Sede'));
    IF headquarters_member THEN RETURN jsonb_build_object('scope','sede','canWrite',lv<>'consulta'); END IF;
    RETURN jsonb_build_object('scope','congregacao','congregation',cg,'canWrite',lv<>'consulta');
   END IF;
   RETURN jsonb_build_object('scope','sede','canWrite',lv<>'consulta');
  END IF;
 END IF;
 IF EXISTS (SELECT 1 FROM public.user_roles ur LEFT JOIN public.headquarters h ON h.id=ur.headquarters_id WHERE ur.user_id=auth.uid() AND ((ur.role='igreja_mae' AND ur.ministry_id=c.ministry_id) OR (ur.role='igreja_sede' AND h.ministry_id=c.ministry_id))) THEN RETURN jsonb_build_object('scope','sede','canWrite',true); END IF;
 SELECT g.name INTO cg FROM public.user_roles ur JOIN public.congregations g ON g.id=ur.congregation_id JOIN public.headquarters h ON h.id=g.headquarters_id WHERE ur.user_id=auth.uid() AND ur.role='secretario_ebd' AND h.ministry_id=c.ministry_id ORDER BY ur.created_at LIMIT 1;
 IF cg IS NOT NULL THEN RETURN jsonb_build_object('scope','congregacao','congregation',cg,'canWrite',true); END IF;
 RETURN jsonb_build_object('scope','none','canWrite',false);
END $function$;

-- 2) Checagens de papel só respondem sobre quem está conectado (ou chamadas internas do servidor).
CREATE OR REPLACE FUNCTION public.teacher_has_class(_user_id uuid, _class_id integer)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT (COALESCE(_user_id = auth.uid(), false) OR COALESCE(auth.role() = 'service_role', false))
    AND EXISTS (SELECT 1 FROM public.teacher_classes WHERE user_id = _user_id AND class_id = _class_id)
$function$;

CREATE OR REPLACE FUNCTION public.user_can_delete_congregation(_user_id uuid, _congregation_id uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT (COALESCE(_user_id = auth.uid(), false) OR COALESCE(auth.role() = 'service_role', false)) AND (
    public.is_master(_user_id) OR EXISTS (
      SELECT 1 FROM public.congregations c JOIN public.headquarters h ON h.id = c.headquarters_id
      WHERE c.id = _congregation_id AND (
        EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = _user_id AND ur.role = 'igreja_mae' AND ur.ministry_id = h.ministry_id)
        OR EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = _user_id AND ur.role = 'igreja_sede' AND ur.headquarters_id = h.id)
        OR (c.regional_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = _user_id AND ur.role = 'admin_regional' AND ur.regional_id = c.regional_id))
      )
    )
  )
$function$;

CREATE OR REPLACE FUNCTION public.user_can_manage_headquarters(_user_id uuid, _headquarters_id uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT (COALESCE(_user_id = auth.uid(), false) OR COALESCE(auth.role() = 'service_role', false)) AND (
    public.is_master(_user_id)
    OR EXISTS (SELECT 1 FROM public.headquarters h WHERE h.id = _headquarters_id AND EXISTS (
        SELECT 1 FROM public.user_roles ur WHERE ur.user_id = _user_id AND ur.role = 'igreja_mae' AND ur.ministry_id = h.ministry_id))
    OR EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = _user_id AND ur.role = 'igreja_sede' AND ur.headquarters_id = _headquarters_id)
  )
$function$;

CREATE OR REPLACE FUNCTION public.user_can_manage_regional(_user_id uuid, _regional_id uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT (COALESCE(_user_id = auth.uid(), false) OR COALESCE(auth.role() = 'service_role', false)) AND (
    public.is_master(_user_id) OR EXISTS (
      SELECT 1 FROM public.regionals r JOIN public.headquarters h ON h.id = r.headquarters_id
      WHERE r.id = _regional_id AND (
        EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = _user_id AND ur.role = 'igreja_mae' AND ur.ministry_id = h.ministry_id)
        OR EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = _user_id AND ur.role = 'igreja_sede' AND ur.headquarters_id = h.id)
        OR EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = _user_id AND ur.role = 'admin_regional' AND ur.regional_id = r.id)
      )
    )
  )
$function$;

-- 3) Limite de igrejas contratado: vale também para inclusões diretas e só o Master altera o limite.
CREATE OR REPLACE FUNCTION platform_private.enforce_church_limit()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_ministry uuid; v_limit integer; v_total integer;
BEGIN
  -- Rotinas do servidor já conferem o limite antes de criar a estrutura.
  IF COALESCE(auth.role(),'') NOT IN ('authenticated','anon') THEN RETURN NEW; END IF;
  IF TG_TABLE_NAME = 'headquarters' THEN v_ministry := NEW.ministry_id;
  ELSE SELECT h.ministry_id INTO v_ministry FROM public.headquarters h WHERE h.id = NEW.headquarters_id; END IF;
  IF v_ministry IS NULL THEN RETURN NEW; END IF;
  SELECT m.church_limit INTO v_limit FROM public.ministries m WHERE m.id = v_ministry FOR UPDATE;
  IF v_limit IS NULL THEN RETURN NEW; END IF;
  SELECT (SELECT count(*) FROM public.headquarters h WHERE h.ministry_id = v_ministry)
       + (SELECT count(*) FROM public.congregations g JOIN public.headquarters h ON h.id = g.headquarters_id WHERE h.ministry_id = v_ministry)
  INTO v_total;
  IF v_total >= v_limit THEN
    RAISE EXCEPTION 'Limite de igrejas atingido para este ministério (%/%). Solicite ao administrador a ampliação do pacote contratado.', v_total, v_limit;
  END IF;
  RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION platform_private.protect_church_limit()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.church_limit IS DISTINCT FROM OLD.church_limit
     AND COALESCE(auth.role(),'') IN ('authenticated','anon')
     AND NOT public.is_master(auth.uid()) THEN
    RAISE EXCEPTION 'Apenas o Master pode alterar o limite de igrejas.';
  END IF;
  RETURN NEW;
END $function$;

REVOKE ALL ON FUNCTION platform_private.enforce_church_limit() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION platform_private.protect_church_limit() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enforce_church_limit ON public.headquarters;
CREATE TRIGGER enforce_church_limit BEFORE INSERT ON public.headquarters FOR EACH ROW EXECUTE FUNCTION platform_private.enforce_church_limit();
DROP TRIGGER IF EXISTS enforce_church_limit ON public.congregations;
CREATE TRIGGER enforce_church_limit BEFORE INSERT ON public.congregations FOR EACH ROW EXECUTE FUNCTION platform_private.enforce_church_limit();
DROP TRIGGER IF EXISTS protect_church_limit ON public.ministries;
CREATE TRIGGER protect_church_limit BEFORE UPDATE ON public.ministries FOR EACH ROW EXECUTE FUNCTION platform_private.protect_church_limit();

-- 4) Ninguém registra o próprio pedido de acesso como já decidido.
DROP POLICY IF EXISTS "pending self insert" ON public.pending_users;
CREATE POLICY "pending self insert" ON public.pending_users FOR INSERT TO authenticated
WITH CHECK (
  public.is_master(auth.uid())
  OR (user_id = auth.uid() AND status = 'pending' AND decided_by IS NULL AND decided_at IS NULL)
);

-- 5) Endereço público do cliente devolve só o que a tela de entrada mostra; o restante exige vínculo.
CREATE OR REPLACE FUNCTION public.resolve_contract_directory(_key text)
 RETURNS TABLE(id text, data jsonb, created_at timestamp with time zone)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT d.id,
    CASE WHEN x.full_access THEN d.data ELSE jsonb_strip_nulls(jsonb_build_object(
      'id', d.id, 'clientName', d.data->>'clientName', 'segment', d.data->>'segment', 'status', d.data->>'status',
      'activeModules', d.data->'activeModules', 'slug', d.data->>'slug',
      'requireLoginOnEntry', d.data->'requireLoginOnEntry', 'entryPath', d.data->>'entryPath',
      'branding', jsonb_strip_nulls(jsonb_build_object('logoUrl', d.data->'branding'->'logoUrl', 'primaryHsl', d.data->'branding'->'primaryHsl'))
    )) END,
    CASE WHEN x.full_access THEN d.created_at END
  FROM public.platform_contract_directory d
  CROSS JOIN LATERAL (SELECT (auth.uid() IS NOT NULL AND (public.is_master(auth.uid()) OR EXISTS (
      SELECT 1 FROM public.platform_memberships m WHERE m.contract_id = d.id AND m.user_id = auth.uid() AND m.status = 'ativo'))) AS full_access) x
  WHERE _key IS NOT NULL AND length(_key) <= 120 AND (d.id = _key OR lower(d.data->>'slug') = lower(_key))
  LIMIT 1
$function$;

-- 6) Caravana: a vaga só é ocupada quando a Secretaria confirma; inscrições pendentes formam fila.
CREATE OR REPLACE FUNCTION public.validate_caravan_registration()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $function$
DECLARE v_data jsonb; v_seats integer; v_taken integer;
BEGIN
  IF NEW.status NOT IN ('pendente','confirmada','recusada','cancelada') THEN RAISE EXCEPTION 'Situação inválida.'; END IF;
  IF trim(NEW.name) = '' OR NEW.matricula <= 0 THEN RAISE EXCEPTION 'Informe matrícula e nome.'; END IF;
  IF TG_OP = 'UPDATE' AND (NEW.contract_id <> OLD.contract_id OR NEW.caravan_id <> OLD.caravan_id OR NEW.matricula <> OLD.matricula) THEN
    RAISE EXCEPTION 'Identidade da inscrição não pode ser alterada.';
  END IF;
  SELECT r.data INTO v_data FROM public.church_sede_records r
  WHERE r.id = NEW.caravan_id AND r.contract_id = NEW.contract_id AND r.area = 'caravanas' AND r.kind = 'caravana'
  FOR UPDATE;
  IF v_data IS NULL THEN RAISE EXCEPTION 'Caravana não encontrada neste contrato.'; END IF;
  IF NEW.status = 'confirmada' AND (TG_OP = 'INSERT' OR OLD.status <> 'confirmada') THEN
    v_seats := CASE WHEN v_data->>'seats' ~ '^[0-9]+$' THEN (v_data->>'seats')::integer ELSE 0 END;
    IF v_seats > 0 THEN
      SELECT count(*) INTO v_taken FROM public.church_caravan_registrations g
      WHERE g.caravan_id = NEW.caravan_id AND g.status = 'confirmada' AND g.id <> NEW.id;
      IF v_taken >= v_seats THEN RAISE EXCEPTION 'Vagas esgotadas para esta caravana.'; END IF;
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $function$;