CREATE OR REPLACE FUNCTION platform_private.secretariat_access(_contract_id text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE c public.platform_contracts%ROWTYPE; pm public.platform_memberships%ROWTYPE; cg text; lv text; allowed jsonb; headquarters_member boolean;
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
END $$;
CREATE OR REPLACE FUNCTION platform_private.review_secretariat_proposal(_id uuid,_action text,_feedback text DEFAULT NULL,_member_id text DEFAULT NULL,_data jsonb DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s public.church_secretariat_submissions%ROWTYPE; m public.church_secretariat_members%ROWTYPE; d jsonb; mid text; mat integer; cp text; informed_gender boolean;
BEGIN
 SELECT * INTO s FROM public.church_secretariat_submissions WHERE id=_id FOR UPDATE;
 IF NOT FOUND OR NOT public.secretariat_is_sede(s.contract_id,true) THEN RAISE EXCEPTION 'Somente a Sede pode revisar propostas.'; END IF;
 IF s.status<>'pendente' THEN RAISE EXCEPTION 'Esta proposta já foi revisada. Atualize a lista.'; END IF;
 IF _action NOT IN ('aprovar','correcao','rejeitado') THEN RAISE EXCEPTION 'Decisão inválida.'; END IF;
 IF _action<>'aprovar' AND coalesce(trim(_feedback),'')='' THEN RAISE EXCEPTION 'Informe o motivo da decisão.'; END IF;
 IF _action='aprovar' THEN
  PERFORM pg_advisory_xact_lock(hashtext(s.contract_id));
  d:=coalesce(_data,s.data); d:=d-'id'-'photoUrl'-'photoPath'-'submissionType'-'matricula'-'genderInferred'-'createdAt'-'status';
  IF coalesce(trim(d->>'name'),'')='' THEN RAISE EXCEPTION 'Nome obrigatório.'; END IF;
  informed_gender:=d->>'gender' IN ('M','F');
  cp:=regexp_replace(coalesce(d->>'cpf',''),'\D','','g');
  IF _member_id IS NOT NULL THEN
   SELECT * INTO m FROM public.church_secretariat_members WHERE id=_member_id AND contract_id=s.contract_id FOR UPDATE;
   IF NOT FOUND OR m.congregation<>s.congregation THEN RAISE EXCEPTION 'Vínculo deve pertencer à congregação da proposta.'; END IF;
   mid:=m.id;mat:=m.matricula;
   SELECT coalesce(jsonb_object_agg(key,value),'{}'::jsonb) INTO d FROM jsonb_each(d) WHERE value NOT IN ('""'::jsonb,'null'::jsonb);
   d:=m.payload||d;
  ELSE
   IF s.submission_type='alteracao' THEN RAISE EXCEPTION 'Uma alteração precisa ser vinculada à matrícula existente.'; END IF;
   IF cp<>'' AND EXISTS(SELECT 1 FROM public.church_secretariat_members WHERE contract_id=s.contract_id AND regexp_replace(coalesce(cpf,''),'\D','','g')=cp) THEN RAISE EXCEPTION 'CPF já cadastrado; vincule a pessoa existente.'; END IF;
   SELECT coalesce(max(matricula),0)+1 INTO mat FROM public.church_secretariat_members WHERE contract_id=s.contract_id;
   mid:=gen_random_uuid()::text;
  END IF;
  IF cp<>'' AND EXISTS(SELECT 1 FROM public.church_secretariat_members WHERE contract_id=s.contract_id AND id<>mid AND regexp_replace(coalesce(cpf,''),'\D','','g')=cp) THEN RAISE EXCEPTION 'CPF já vinculado a outra pessoa.'; END IF;
  d:=d||jsonb_build_object('id',mid,'matricula',mat,'congregation',s.congregation,'personCategory','membro','status',coalesce(m.status,'Ativo'),'role',coalesce(nullif(d->>'role',''),'MB'),'genderInferred',CASE WHEN informed_gender THEN false ELSE coalesce((m.payload->>'genderInferred')::boolean,false) END,'createdAt',coalesce(m.payload->>'createdAt',now()::text));
  IF s.photo_path IS NOT NULL THEN d:=d||jsonb_build_object('photoPath',s.photo_path); END IF;
  INSERT INTO public.church_secretariat_members(id,contract_id,matricula,person_category,name,role,congregation,status,gender,birth_date,cpf,phone,email,profession,marital_status,city,state,payload) VALUES(mid,s.contract_id,mat,'membro',d->>'name',d->>'role',s.congregation,d->>'status',nullif(d->>'gender',''),nullif(d->>'birthDate','')::date,nullif(d->>'cpf',''),nullif(d->>'phone',''),nullif(d->>'email',''),nullif(d->>'profession',''),nullif(d->>'maritalStatus',''),nullif(d->>'city',''),nullif(d->>'state',''),d) ON CONFLICT(id) DO UPDATE SET name=excluded.name,role=excluded.role,status=excluded.status,gender=excluded.gender,birth_date=excluded.birth_date,cpf=excluded.cpf,phone=excluded.phone,email=excluded.email,profession=excluded.profession,marital_status=excluded.marital_status,city=excluded.city,state=excluded.state,payload=excluded.payload,updated_at=now();
 END IF;
 UPDATE public.church_secretariat_submissions SET status=CASE WHEN _action='aprovar' THEN 'aprovado' ELSE _action END,feedback=_feedback,linked_member_id=mid,reviewed_by=auth.uid(),updated_at=now(),history=history||jsonb_build_array(jsonb_build_object('action',_action,'by',auth.uid(),'at',now(),'feedback',_feedback,'memberId',mid,'submittedData',s.data,'approvedData',CASE WHEN _action='aprovar' THEN d ELSE NULL END)) WHERE id=_id;
 RETURN jsonb_build_object('memberId',mid,'matricula',mat);
END $$;