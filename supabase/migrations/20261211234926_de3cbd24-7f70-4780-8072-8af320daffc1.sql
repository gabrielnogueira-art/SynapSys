CREATE OR REPLACE FUNCTION public.secretariat_access(_contract_id text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE c public.platform_contracts%ROWTYPE; pm public.platform_memberships%ROWTYPE; cg text; lv text; allowed jsonb;
BEGIN
 IF auth.uid() IS NULL THEN RETURN jsonb_build_object('scope','none','canWrite',false); END IF;
 SELECT * INTO c FROM public.platform_contracts WHERE id=_contract_id;
 IF NOT FOUND OR c.data->>'status'='suspenso' OR NOT (c.data->'activeModules' ? 'igreja_secretaria') THEN RETURN jsonb_build_object('scope','none','canWrite',false); END IF;
 IF public.is_master(auth.uid()) THEN RETURN jsonb_build_object('scope','sede','canWrite',true); END IF;
 SELECT * INTO pm FROM public.platform_memberships WHERE user_id=auth.uid() AND contract_id=_contract_id AND status='ativo' ORDER BY created_at LIMIT 1;
 IF FOUND THEN
  cg := coalesce(nullif(trim(pm.data->>'assignedCongregation'),''),nullif(trim(c.data->'memberCongregationOverrides'->>pm.id::text),''));
  allowed := coalesce(pm.data->'allowedModules', c.data->'memberModuleOverrides'->pm.id::text);
  lv := coalesce(pm.data->'moduleLevels'->>'igreja_secretaria', c.data->'memberModuleLevelOverrides'->pm.id::text->>'igreja_secretaria','admin');
  IF pm.access_level='gestor_contrato' THEN RETURN jsonb_build_object('scope','sede','canWrite',true); END IF;
  IF allowed IS NULL OR allowed='[]'::jsonb OR allowed ? 'igreja_secretaria' THEN
   IF cg IS NOT NULL THEN RETURN jsonb_build_object('scope','congregacao','congregation',cg,'canWrite',lv<>'consulta'); END IF;
   RETURN jsonb_build_object('scope','sede','canWrite',lv<>'consulta');
  END IF;
 END IF;
 IF EXISTS (SELECT 1 FROM public.user_roles ur LEFT JOIN public.headquarters h ON h.id=ur.headquarters_id WHERE ur.user_id=auth.uid() AND ((ur.role='igreja_mae' AND ur.ministry_id=c.ministry_id) OR (ur.role='igreja_sede' AND h.ministry_id=c.ministry_id))) THEN RETURN jsonb_build_object('scope','sede','canWrite',true); END IF;
 SELECT g.name INTO cg FROM public.user_roles ur JOIN public.congregations g ON g.id=ur.congregation_id JOIN public.headquarters h ON h.id=g.headquarters_id WHERE ur.user_id=auth.uid() AND ur.role='secretario_ebd' AND h.ministry_id=c.ministry_id ORDER BY ur.created_at LIMIT 1;
 IF cg IS NOT NULL THEN RETURN jsonb_build_object('scope','congregacao','congregation',cg,'canWrite',true); END IF;
 RETURN jsonb_build_object('scope','none','canWrite',false);
END $$;
REVOKE ALL ON FUNCTION public.secretariat_access(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.secretariat_access(text) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.secretariat_is_sede(_contract_id text, _write boolean DEFAULT false) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT public.secretariat_access(_contract_id)->>'scope'='sede' AND (NOT _write OR (public.secretariat_access(_contract_id)->>'canWrite')::boolean) $$;
REVOKE ALL ON FUNCTION public.secretariat_is_sede(text,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.secretariat_is_sede(text,boolean) TO authenticated,service_role;
CREATE TABLE public.church_secretariat_submissions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), contract_id text NOT NULL REFERENCES public.platform_contracts(id), congregation text NOT NULL,
 submitted_by uuid NOT NULL, submission_type text NOT NULL DEFAULT 'inclusao', data jsonb NOT NULL, photo_path text,
 status text NOT NULL DEFAULT 'pendente', feedback text, linked_member_id text, reviewed_by uuid,
 history jsonb NOT NULL DEFAULT '[]', created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.church_secretariat_submissions TO authenticated;
GRANT ALL ON public.church_secretariat_submissions TO service_role;
ALTER TABLE public.church_secretariat_submissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY submissions_read ON public.church_secretariat_submissions FOR SELECT TO authenticated USING (public.secretariat_is_sede(contract_id) OR (submitted_by=auth.uid() AND public.secretariat_access(contract_id)->>'scope'='congregacao' AND congregation=public.secretariat_access(contract_id)->>'congregation'));
CREATE INDEX submissions_contract_status ON public.church_secretariat_submissions(contract_id,status,created_at);
CREATE TABLE public.church_secretariat_children (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), contract_id text NOT NULL REFERENCES public.platform_contracts(id), name text NOT NULL, birth_date date NOT NULL, congregation text NOT NULL,
 guardian_member_id text NOT NULL, relationship text NOT NULL, guardian_phone text, notes text, created_by uuid NOT NULL DEFAULT auth.uid(), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT,INSERT,UPDATE ON public.church_secretariat_children TO authenticated;
GRANT ALL ON public.church_secretariat_children TO service_role;
ALTER TABLE public.church_secretariat_children ENABLE ROW LEVEL SECURITY;
CREATE POLICY kids_read ON public.church_secretariat_children FOR SELECT TO authenticated USING (public.secretariat_is_sede(contract_id));
CREATE POLICY kids_insert ON public.church_secretariat_children FOR INSERT TO authenticated WITH CHECK (public.secretariat_is_sede(contract_id,true) AND created_by=auth.uid());
CREATE POLICY kids_update ON public.church_secretariat_children FOR UPDATE TO authenticated USING (public.secretariat_is_sede(contract_id,true)) WITH CHECK (public.secretariat_is_sede(contract_id,true));
CREATE INDEX kids_contract ON public.church_secretariat_children(contract_id,name);
CREATE OR REPLACE FUNCTION public.validate_secretariat_child() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF trim(NEW.name)='' OR trim(NEW.congregation)='' OR trim(NEW.relationship)='' THEN RAISE EXCEPTION 'Nome, congregação e parentesco são obrigatórios.'; END IF;
 IF NEW.birth_date > (now() AT TIME ZONE 'America/Sao_Paulo')::date OR NEW.birth_date <= ((now() AT TIME ZONE 'America/Sao_Paulo')::date - interval '18 years')::date THEN RAISE EXCEPTION 'A Área Kids recebe apenas menores de 18 anos.'; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.church_secretariat_members WHERE id=NEW.guardian_member_id AND contract_id=NEW.contract_id) THEN RAISE EXCEPTION 'Responsável deve pertencer ao mesmo contrato.'; END IF;
 IF TG_OP='UPDATE' AND (NEW.contract_id<>OLD.contract_id OR NEW.created_by<>OLD.created_by) THEN RAISE EXCEPTION 'Identidade do cadastro não pode ser alterada.'; END IF;
 NEW.updated_at:=now(); RETURN NEW;
END $$;
CREATE TRIGGER validate_secretariat_child BEFORE INSERT OR UPDATE ON public.church_secretariat_children FOR EACH ROW EXECUTE FUNCTION public.validate_secretariat_child();
CREATE OR REPLACE FUNCTION public.submit_secretariat_proposal(_contract_id text,_data jsonb,_photo_path text DEFAULT NULL,_id uuid DEFAULT NULL) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a jsonb; sid uuid; old public.church_secretariat_submissions%ROWTYPE; cg text;
BEGIN
 a:=public.secretariat_access(_contract_id);
 IF a->>'scope' NOT IN ('congregacao','sede') OR NOT coalesce((a->>'canWrite')::boolean,false) THEN RAISE EXCEPTION 'Sem permissão para enviar proposta.'; END IF;
 cg:=CASE WHEN a->>'scope'='congregacao' THEN a->>'congregation' ELSE trim(_data->>'congregation') END;
 IF coalesce(trim(_data->>'name'),'')='' OR coalesce(cg,'')='' THEN RAISE EXCEPTION 'Nome e congregação são obrigatórios.'; END IF;
 IF _data->>'submissionType'='alteracao' AND coalesce(_data->>'matricula','') !~ '^[1-9][0-9]*$' THEN RAISE EXCEPTION 'Informe a matrícula para alteração.'; END IF;
 IF _photo_path IS NOT NULL AND _photo_path NOT LIKE _contract_id||'/proposals/'||auth.uid()::text||'/%' THEN RAISE EXCEPTION 'Foto fora do escopo do remetente.'; END IF;
 IF _photo_path IS NOT NULL AND NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='church-member-photos' AND name=_photo_path) THEN RAISE EXCEPTION 'Foto não encontrada.'; END IF;
 IF _id IS NULL THEN
  INSERT INTO public.church_secretariat_submissions(contract_id,congregation,submitted_by,submission_type,data,photo_path,history) VALUES(_contract_id,cg,auth.uid(),CASE WHEN _data->>'submissionType'='alteracao' THEN 'alteracao' ELSE 'inclusao' END,_data - 'photoUrl' - 'photoPath',_photo_path,jsonb_build_array(jsonb_build_object('action','enviado','by',auth.uid(),'at',now()))) RETURNING id INTO sid;
 ELSE
  SELECT * INTO old FROM public.church_secretariat_submissions WHERE id=_id AND contract_id=_contract_id FOR UPDATE;
  IF NOT FOUND OR old.submitted_by<>auth.uid() OR old.status<>'correcao' OR old.congregation<>cg THEN RAISE EXCEPTION 'Somente propostas devolvidas podem ser reenviadas pelo remetente.'; END IF;
  UPDATE public.church_secretariat_submissions SET data=_data - 'photoUrl' - 'photoPath',photo_path=coalesce(_photo_path,old.photo_path),status='pendente',updated_at=now(),history=history||jsonb_build_array(jsonb_build_object('action','reenviado','by',auth.uid(),'at',now())) WHERE id=_id RETURNING id INTO sid;
 END IF;
 RETURN sid;
END $$;
REVOKE ALL ON FUNCTION public.submit_secretariat_proposal(text,jsonb,text,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.submit_secretariat_proposal(text,jsonb,text,uuid) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.review_secretariat_proposal(_id uuid,_action text,_feedback text DEFAULT NULL,_member_id text DEFAULT NULL,_data jsonb DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s public.church_secretariat_submissions%ROWTYPE; m public.church_secretariat_members%ROWTYPE; d jsonb; mid text; mat integer; cp text;
BEGIN
 SELECT * INTO s FROM public.church_secretariat_submissions WHERE id=_id FOR UPDATE;
 IF NOT FOUND OR NOT public.secretariat_is_sede(s.contract_id,true) THEN RAISE EXCEPTION 'Somente a Sede pode revisar propostas.'; END IF;
 IF s.status<>'pendente' THEN RAISE EXCEPTION 'Esta proposta já foi revisada. Atualize a lista.'; END IF;
 IF _action NOT IN ('aprovar','correcao','rejeitado') THEN RAISE EXCEPTION 'Decisão inválida.'; END IF;
 IF _action<>'aprovar' AND coalesce(trim(_feedback),'')='' THEN RAISE EXCEPTION 'Informe o motivo da decisão.'; END IF;
 IF _action='aprovar' THEN
  PERFORM pg_advisory_xact_lock(hashtext(s.contract_id));
  d:=coalesce(_data,s.data); d:=d-'id'-'photoUrl'-'photoPath'-'submissionType'-'matricula';
  IF coalesce(trim(d->>'name'),'')='' THEN RAISE EXCEPTION 'Nome obrigatório.'; END IF;
  cp:=regexp_replace(coalesce(d->>'cpf',''),'\D','','g');
  IF _member_id IS NOT NULL THEN
   SELECT * INTO m FROM public.church_secretariat_members WHERE id=_member_id AND contract_id=s.contract_id FOR UPDATE;
   IF NOT FOUND OR m.congregation<>s.congregation THEN RAISE EXCEPTION 'Vínculo deve pertencer à congregação da proposta.'; END IF;
   mid:=m.id;mat:=m.matricula;d:=m.payload||d;
  ELSE
   IF s.submission_type='alteracao' THEN RAISE EXCEPTION 'Uma alteração precisa ser vinculada à matrícula existente.'; END IF;
   IF cp<>'' AND EXISTS(SELECT 1 FROM public.church_secretariat_members WHERE contract_id=s.contract_id AND regexp_replace(coalesce(cpf,''),'\D','','g')=cp) THEN RAISE EXCEPTION 'CPF já cadastrado; vincule a pessoa existente.'; END IF;
   SELECT coalesce(max(matricula),0)+1 INTO mat FROM public.church_secretariat_members WHERE contract_id=s.contract_id;
   mid:=gen_random_uuid()::text;
  END IF;
  IF cp<>'' AND EXISTS(SELECT 1 FROM public.church_secretariat_members WHERE contract_id=s.contract_id AND id<>mid AND regexp_replace(coalesce(cpf,''),'\D','','g')=cp) THEN RAISE EXCEPTION 'CPF já vinculado a outra pessoa.'; END IF;
  d:=d||jsonb_build_object('id',mid,'matricula',mat,'congregation',s.congregation,'personCategory','membro','status',coalesce(nullif(d->>'status',''),'Ativo'),'role',coalesce(nullif(d->>'role',''),'MB'),'genderInferred',false,'createdAt',coalesce(m.payload->>'createdAt',now()::text));
  IF s.photo_path IS NOT NULL THEN d:=d||jsonb_build_object('photoPath',s.photo_path); END IF;
  INSERT INTO public.church_secretariat_members(id,contract_id,matricula,person_category,name,role,congregation,status,gender,birth_date,cpf,phone,email,profession,marital_status,city,state,payload) VALUES(mid,s.contract_id,mat,'membro',d->>'name',d->>'role',s.congregation,d->>'status',nullif(d->>'gender',''),nullif(d->>'birthDate','')::date,nullif(d->>'cpf',''),nullif(d->>'phone',''),nullif(d->>'email',''),nullif(d->>'profession',''),nullif(d->>'maritalStatus',''),nullif(d->>'city',''),nullif(d->>'state',''),d) ON CONFLICT(id) DO UPDATE SET name=excluded.name,role=excluded.role,status=excluded.status,gender=excluded.gender,birth_date=excluded.birth_date,cpf=excluded.cpf,phone=excluded.phone,email=excluded.email,profession=excluded.profession,marital_status=excluded.marital_status,city=excluded.city,state=excluded.state,payload=excluded.payload,updated_at=now();
 END IF;
 UPDATE public.church_secretariat_submissions SET status=CASE WHEN _action='aprovar' THEN 'aprovado' ELSE _action END,feedback=_feedback,linked_member_id=mid,reviewed_by=auth.uid(),updated_at=now(),history=history||jsonb_build_array(jsonb_build_object('action',_action,'by',auth.uid(),'at',now(),'feedback',_feedback,'memberId',mid)) WHERE id=_id;
 RETURN jsonb_build_object('memberId',mid,'matricula',mat);
END $$;
REVOKE ALL ON FUNCTION public.review_secretariat_proposal(uuid,text,text,text,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.review_secretariat_proposal(uuid,text,text,text,jsonb) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.secretariat_congregation_members(_contract_id text,_query text DEFAULT '') RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE a jsonb;
BEGIN
 a:=public.secretariat_access(_contract_id);
 IF a->>'scope'<>'congregacao' THEN RAISE EXCEPTION 'Acesso exclusivo da congregação.'; END IF;
 RETURN coalesce((SELECT jsonb_agg(t) FROM (SELECT id,matricula,name,role,status,phone FROM public.church_secretariat_members WHERE contract_id=_contract_id AND congregation=a->>'congregation' AND status='Ativo' AND (trim(_query)='' OR name ILIKE '%'||_query||'%' OR matricula::text=regexp_replace(_query,'[^0-9]','','g')) ORDER BY name LIMIT 100) t),'[]'::jsonb);
END $$;
REVOKE ALL ON FUNCTION public.secretariat_congregation_members(text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.secretariat_congregation_members(text,text) TO authenticated,service_role;
CREATE POLICY secretaria_blob_sede_only ON public.platform_module_data AS RESTRICTIVE FOR ALL TO authenticated USING(module_key NOT IN ('church_members','church_units') OR public.secretariat_is_sede(contract_id)) WITH CHECK(module_key NOT IN ('church_members','church_units') OR public.secretariat_is_sede(contract_id,true));
CREATE POLICY secretaria_members_sede_only ON public.church_secretariat_members AS RESTRICTIVE FOR ALL TO authenticated USING(public.secretariat_is_sede(contract_id)) WITH CHECK(public.secretariat_is_sede(contract_id,true));
CREATE POLICY secretaria_units_sede_only ON public.church_secretariat_units AS RESTRICTIVE FOR ALL TO authenticated USING(public.secretariat_is_sede(contract_id)) WITH CHECK(public.secretariat_is_sede(contract_id,true));
CREATE POLICY secretaria_members_sede_access ON public.church_secretariat_members FOR ALL TO authenticated USING(public.secretariat_is_sede(contract_id)) WITH CHECK(public.secretariat_is_sede(contract_id,true));
CREATE POLICY secretaria_units_sede_access ON public.church_secretariat_units FOR ALL TO authenticated USING(public.secretariat_is_sede(contract_id)) WITH CHECK(public.secretariat_is_sede(contract_id,true));
CREATE POLICY secretaria_blob_sede_access ON public.platform_module_data FOR ALL TO authenticated USING(module_key IN ('church_members','church_units') AND public.secretariat_is_sede(contract_id)) WITH CHECK(module_key IN ('church_members','church_units') AND public.secretariat_is_sede(contract_id,true));
CREATE POLICY secretaria_photos_scope ON storage.objects AS RESTRICTIVE FOR ALL TO authenticated USING(bucket_id<>'church-member-photos' OR public.secretariat_is_sede((storage.foldername(name))[1]) OR ((storage.foldername(name))[2]='proposals' AND (storage.foldername(name))[3]=auth.uid()::text AND public.secretariat_access((storage.foldername(name))[1])->>'scope'='congregacao')) WITH CHECK(bucket_id<>'church-member-photos' OR public.secretariat_is_sede((storage.foldername(name))[1],true) OR ((storage.foldername(name))[2]='proposals' AND (storage.foldername(name))[3]=auth.uid()::text AND (public.secretariat_access((storage.foldername(name))[1])->>'canWrite')::boolean));
CREATE POLICY secretaria_proposal_photo_read ON storage.objects FOR SELECT TO authenticated USING(bucket_id='church-member-photos' AND ((storage.foldername(name))[2]='proposals' AND (storage.foldername(name))[3]=auth.uid()::text AND public.secretariat_access((storage.foldername(name))[1])->>'scope'='congregacao' OR public.secretariat_is_sede((storage.foldername(name))[1])));
CREATE POLICY secretaria_proposal_photo_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK(bucket_id='church-member-photos' AND (storage.foldername(name))[2]='proposals' AND (storage.foldername(name))[3]=auth.uid()::text AND public.secretariat_access((storage.foldername(name))[1])->>'scope' IN ('sede','congregacao') AND (public.secretariat_access((storage.foldername(name))[1])->>'canWrite')::boolean);
CREATE POLICY secretaria_photos_immutable ON storage.objects AS RESTRICTIVE FOR UPDATE TO authenticated USING(bucket_id<>'church-member-photos' OR (storage.foldername(name))[2]<>'proposals');
CREATE POLICY secretaria_photos_keep_proposals ON storage.objects AS RESTRICTIVE FOR DELETE TO authenticated USING(bucket_id<>'church-member-photos' OR (storage.foldername(name))[2]<>'proposals');
ALTER PUBLICATION supabase_realtime ADD TABLE public.church_secretariat_submissions;
ALTER PUBLICATION supabase_realtime ADD TABLE public.church_secretariat_children;