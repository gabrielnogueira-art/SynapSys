CREATE OR REPLACE FUNCTION platform_private.accessible_module_contracts(_module_key text)
RETURNS text[]
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT coalesce(array_agg(c.id), '{}'::text[])
  FROM public.platform_contracts c
  WHERE platform_private.can_access_module(c.id, _module_key)
$$;

REVOKE ALL ON FUNCTION platform_private.accessible_module_contracts(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION platform_private.accessible_module_contracts(text) TO authenticated, service_role;

DROP POLICY IF EXISTS church_secretariat_members_access ON public.church_secretariat_members;
CREATE POLICY church_secretariat_members_access ON public.church_secretariat_members
  FOR ALL TO authenticated
  USING (contract_id = ANY ((SELECT platform_private.accessible_module_contracts('church_members'))::text[]))
  WITH CHECK (contract_id = ANY ((SELECT platform_private.accessible_module_contracts('church_members'))::text[]));

DO $$
DECLARE p record;
BEGIN
  FOR p IN SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename='church_secretariat_units' LOOP
    EXECUTE format('DROP POLICY %I ON public.church_secretariat_units', p.policyname);
  END LOOP;
END $$;
CREATE POLICY church_secretariat_units_access ON public.church_secretariat_units
  FOR ALL TO authenticated
  USING (contract_id = ANY ((SELECT platform_private.accessible_module_contracts('church_units'))::text[]))
  WITH CHECK (contract_id = ANY ((SELECT platform_private.accessible_module_contracts('church_units'))::text[]));