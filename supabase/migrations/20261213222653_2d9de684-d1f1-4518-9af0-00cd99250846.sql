CREATE TABLE public.church_sede_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id text NOT NULL REFERENCES public.platform_contracts(id) ON DELETE CASCADE,
  area text NOT NULL,
  kind text NOT NULL,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX church_sede_records_scope_idx ON public.church_sede_records (contract_id, area, kind);
CREATE UNIQUE INDEX church_sede_records_caravan_token_idx ON public.church_sede_records ((data->>'publicToken')) WHERE area = 'caravanas' AND kind = 'caravana';
GRANT SELECT, INSERT, UPDATE, DELETE ON public.church_sede_records TO authenticated;
GRANT ALL ON public.church_sede_records TO service_role;
ALTER TABLE public.church_sede_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY sede_records_read ON public.church_sede_records FOR SELECT TO authenticated
  USING (contract_id = ANY ((SELECT platform_private.secretariat_contracts(false))::text[]));
CREATE POLICY sede_records_insert ON public.church_sede_records FOR INSERT TO authenticated
  WITH CHECK (contract_id = ANY ((SELECT platform_private.secretariat_contracts(true))::text[]) AND created_by = (SELECT auth.uid()));
CREATE POLICY sede_records_update ON public.church_sede_records FOR UPDATE TO authenticated
  USING (contract_id = ANY ((SELECT platform_private.secretariat_contracts(true))::text[]))
  WITH CHECK (contract_id = ANY ((SELECT platform_private.secretariat_contracts(true))::text[]));
CREATE POLICY sede_records_delete ON public.church_sede_records FOR DELETE TO authenticated
  USING (contract_id = ANY ((SELECT platform_private.secretariat_contracts(true))::text[]));

CREATE OR REPLACE FUNCTION public.validate_sede_record() RETURNS trigger
LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF TG_OP IN ('UPDATE','DELETE') AND OLD.kind = 'ata' AND OLD.data->>'status' = 'lavrada' THEN
    RAISE EXCEPTION 'Ata lavrada não pode ser alterada nem excluída.';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  IF NEW.area NOT IN ('certificados','atas','patrimonio','ibe','jornais','revistas','caravanas','departamentos','estoque') THEN
    RAISE EXCEPTION 'Área inválida.';
  END IF;
  IF NEW.kind !~ '^[a-z_]{2,40}$' OR jsonb_typeof(NEW.data) IS DISTINCT FROM 'object' OR pg_column_size(NEW.data) > 262144 THEN
    RAISE EXCEPTION 'Registro inválido.';
  END IF;
  IF TG_OP = 'UPDATE' AND (NEW.contract_id <> OLD.contract_id OR NEW.area <> OLD.area OR NEW.kind <> OLD.kind OR NEW.created_by <> OLD.created_by) THEN
    RAISE EXCEPTION 'Identidade do registro não pode ser alterada.';
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.kind = 'caravana' AND NEW.data->>'publicToken' IS DISTINCT FROM OLD.data->>'publicToken' THEN
    RAISE EXCEPTION 'O link da caravana não pode ser alterado.';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER validate_sede_record BEFORE INSERT OR UPDATE OR DELETE ON public.church_sede_records
  FOR EACH ROW EXECUTE FUNCTION public.validate_sede_record();

CREATE TABLE public.church_caravan_registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id text NOT NULL REFERENCES public.platform_contracts(id) ON DELETE CASCADE,
  caravan_id uuid NOT NULL REFERENCES public.church_sede_records(id) ON DELETE CASCADE,
  member_id text,
  matricula integer NOT NULL,
  name text NOT NULL,
  congregation text,
  birth_date date,
  phone text,
  is_minor boolean NOT NULL DEFAULT false,
  guardian jsonb NOT NULL DEFAULT '{}'::jsonb,
  receipt_path text,
  status text NOT NULL DEFAULT 'pendente',
  notes text,
  reviewed_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (caravan_id, matricula)
);
CREATE INDEX church_caravan_registrations_contract_idx ON public.church_caravan_registrations (contract_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.church_caravan_registrations TO authenticated;
GRANT ALL ON public.church_caravan_registrations TO service_role;
ALTER TABLE public.church_caravan_registrations ENABLE ROW LEVEL SECURITY;
CREATE POLICY caravan_reg_read ON public.church_caravan_registrations FOR SELECT TO authenticated
  USING (contract_id = ANY ((SELECT platform_private.secretariat_contracts(false))::text[]));
CREATE POLICY caravan_reg_insert ON public.church_caravan_registrations FOR INSERT TO authenticated
  WITH CHECK (contract_id = ANY ((SELECT platform_private.secretariat_contracts(true))::text[]));
CREATE POLICY caravan_reg_update ON public.church_caravan_registrations FOR UPDATE TO authenticated
  USING (contract_id = ANY ((SELECT platform_private.secretariat_contracts(true))::text[]))
  WITH CHECK (contract_id = ANY ((SELECT platform_private.secretariat_contracts(true))::text[]));
CREATE POLICY caravan_reg_delete ON public.church_caravan_registrations FOR DELETE TO authenticated
  USING (contract_id = ANY ((SELECT platform_private.secretariat_contracts(true))::text[]));

CREATE OR REPLACE FUNCTION public.validate_caravan_registration() RETURNS trigger
LANGUAGE plpgsql SET search_path TO 'public' AS $$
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
  IF NEW.status IN ('pendente','confirmada') AND (TG_OP = 'INSERT' OR OLD.status NOT IN ('pendente','confirmada')) THEN
    v_seats := CASE WHEN v_data->>'seats' ~ '^[0-9]+$' THEN (v_data->>'seats')::integer ELSE 0 END;
    IF v_seats > 0 THEN
      SELECT count(*) INTO v_taken FROM public.church_caravan_registrations g
      WHERE g.caravan_id = NEW.caravan_id AND g.status IN ('pendente','confirmada') AND g.id <> NEW.id;
      IF v_taken >= v_seats THEN RAISE EXCEPTION 'Vagas esgotadas para esta caravana.'; END IF;
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER validate_caravan_registration BEFORE INSERT OR UPDATE ON public.church_caravan_registrations
  FOR EACH ROW EXECUTE FUNCTION public.validate_caravan_registration();

ALTER PUBLICATION supabase_realtime ADD TABLE public.church_sede_records;
ALTER PUBLICATION supabase_realtime ADD TABLE public.church_caravan_registrations;

CREATE POLICY "sede files: read" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'church-sede-files' AND (storage.foldername(name))[1] = ANY ((SELECT platform_private.secretariat_contracts(false))::text[]));
CREATE POLICY "sede files: insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'church-sede-files' AND (storage.foldername(name))[1] = ANY ((SELECT platform_private.secretariat_contracts(true))::text[]));
CREATE POLICY "sede files: update" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'church-sede-files' AND (storage.foldername(name))[1] = ANY ((SELECT platform_private.secretariat_contracts(true))::text[]))
  WITH CHECK (bucket_id = 'church-sede-files' AND (storage.foldername(name))[1] = ANY ((SELECT platform_private.secretariat_contracts(true))::text[]));
CREATE POLICY "sede files: delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'church-sede-files' AND (storage.foldername(name))[1] = ANY ((SELECT platform_private.secretariat_contracts(true))::text[]));