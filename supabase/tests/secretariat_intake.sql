-- Permission and workflow integration tests. All fixtures roll back inside the
-- exception block; no Auth accounts, memberships or operational rows remain.
DO $$
DECLARE
  cid text; actor uuid := gen_random_uuid(); reviewer uuid := gen_random_uuid();
  marker text := '__intake_test_' || gen_random_uuid()::text;
  sid uuid; second_sid uuid; result jsonb; mid text; affected integer;
  today date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
  SELECT id INTO cid FROM public.platform_contracts
  WHERE data->>'status'<>'suspenso' AND data->'activeModules' ? 'igreja_secretaria'
  ORDER BY id LIMIT 1;
  IF cid IS NULL THEN RAISE EXCEPTION 'Test requires an enabled Secretariat contract'; END IF;
  BEGIN
    INSERT INTO public.platform_memberships(user_id,contract_id,access_level,status,data)
    VALUES(actor,cid,'operador','ativo',jsonb_build_object('allowedModules',jsonb_build_array('igreja_secretaria'),'assignedCongregation',marker)),
          (reviewer,cid,'gestor_contrato','ativo','{}');
    PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated')::text,true);
    PERFORM set_config('request.jwt.claim.sub',actor::text,true);
    PERFORM set_config('request.jwt.claim.role','authenticated',true);
    SET LOCAL ROLE authenticated;

    -- Rule: congregation submits only for its protected assignment.
    IF public.secretariat_access(cid)->>'scope'<>'congregacao' THEN RAISE EXCEPTION 'Expected congregation access'; END IF;
    sid := public.submit_secretariat_proposal(cid,jsonb_build_object('name',marker,'congregation','OTHER'));
    IF NOT EXISTS(SELECT 1 FROM public.church_secretariat_submissions WHERE id=sid AND congregation=marker AND status='pendente') THEN RAISE EXCEPTION 'Proposal escaped congregation scope'; END IF;
    IF EXISTS(SELECT 1 FROM public.church_secretariat_members WHERE contract_id=cid) THEN RAISE EXCEPTION 'Congregation can read official field-wide members'; END IF;
    IF EXISTS(SELECT 1 FROM public.platform_module_data WHERE contract_id=cid AND module_key='church_members') THEN RAISE EXCEPTION 'Congregation can read official Secretariat blob'; END IF;

    -- Rule: congregation cannot homologate or attach another person's photo.
    BEGIN
      PERFORM public.review_secretariat_proposal(sid,'aprovar');
      RAISE EXCEPTION USING ERRCODE='ZT001',MESSAGE='Congregation approved a proposal';
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
      IF SQLERRM NOT LIKE '%Somente a Sede%' THEN RAISE; END IF;
    END;
    BEGIN
      PERFORM public.submit_secretariat_proposal(cid,jsonb_build_object('name',marker),cid||'/proposals/'||reviewer::text||'/photo.jpg');
      RAISE EXCEPTION USING ERRCODE='ZT001',MESSAGE='Photo escaped owner scope';
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
      IF SQLERRM NOT LIKE '%Foto fora do escopo%' THEN RAISE; END IF;
    END;
    BEGIN
      PERFORM public.submit_secretariat_proposal(cid,jsonb_build_object('name',marker),NULL,sid);
      RAISE EXCEPTION USING ERRCODE='ZT001',MESSAGE='Pending proposal was resubmitted';
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
      IF SQLERRM NOT LIKE '%Somente propostas devolvidas%' THEN RAISE; END IF;
    END;

    -- Rule: only headquarters approval creates an official member, once.
    PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',reviewer,'role','authenticated')::text,true);
    PERFORM set_config('request.jwt.claim.sub',reviewer::text,true);
    IF public.secretariat_access(cid)->>'scope'<>'sede' THEN RAISE EXCEPTION 'Expected headquarters access'; END IF;
    result := public.review_secretariat_proposal(sid,'aprovar'); mid := result->>'memberId';
    IF NOT EXISTS(SELECT 1 FROM public.church_secretariat_members WHERE id=mid AND contract_id=cid AND congregation=marker AND name=marker AND status='Ativo' AND matricula=(result->>'matricula')::integer) THEN RAISE EXCEPTION 'Approval did not create correct member'; END IF;
    IF NOT EXISTS(SELECT 1 FROM public.church_secretariat_submissions WHERE id=sid AND status='aprovado' AND linked_member_id=mid AND jsonb_array_length(history)=2) THEN RAISE EXCEPTION 'Approval is missing its audit record'; END IF;
    BEGIN
      PERFORM public.review_secretariat_proposal(sid,'aprovar');
      RAISE EXCEPTION USING ERRCODE='ZT001',MESSAGE='Proposal was approved twice';
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
      IF SQLERRM NOT LIKE '%já foi revisada%' THEN RAISE; END IF;
    END;

    -- Rule: Kids is separate and requires a guardian from the same contract.
    INSERT INTO public.church_secretariat_children(contract_id,name,birth_date,congregation,guardian_member_id,relationship)
    VALUES(cid,marker,today-interval '6 years',marker,mid,'Pai');
    BEGIN
      INSERT INTO public.church_secretariat_children(contract_id,name,birth_date,congregation,guardian_member_id,relationship)
      VALUES(cid,marker,today-interval '18 years',marker,mid,'Pai');
      RAISE EXCEPTION USING ERRCODE='ZT001',MESSAGE='Adult was accepted in Kids';
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
      IF SQLERRM NOT LIKE '%menores de 18%' THEN RAISE; END IF;
    END;
    BEGIN
      INSERT INTO public.church_secretariat_children(contract_id,name,birth_date,congregation,guardian_member_id,relationship)
      VALUES(cid,marker,today-interval '6 years',marker,'nonexistent-guardian','Pai');
      RAISE EXCEPTION USING ERRCODE='ZT001',MESSAGE='Missing guardian was accepted';
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
      IF SQLERRM NOT LIKE '%mesmo contrato%' THEN RAISE; END IF;
    END;
    PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated')::text,true);
    PERFORM set_config('request.jwt.claim.sub',actor::text,true);
    IF EXISTS(SELECT 1 FROM public.church_secretariat_children WHERE contract_id=cid) THEN RAISE EXCEPTION 'Congregation can read Kids'; END IF;
    UPDATE public.church_secretariat_members SET name='unauthorized' WHERE id=mid;
    GET DIAGNOSTICS affected = ROW_COUNT;
    IF affected<>0 THEN RAISE EXCEPTION 'Congregation changed official member'; END IF;
    BEGIN
      INSERT INTO public.church_secretariat_children(contract_id,name,birth_date,congregation,guardian_member_id,relationship)
      VALUES(cid,marker,today-interval '6 years',marker,mid,'Pai');
      RAISE EXCEPTION USING ERRCODE='ZT001',MESSAGE='Congregation created Kids record';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    WHEN SQLSTATE 'P0001' THEN
      IF SQLERRM NOT LIKE '%mesmo contrato%' THEN RAISE; END IF;
    END;

    -- Rule: only a returned proposal can be corrected by its own sender.
    second_sid := public.submit_secretariat_proposal(cid,jsonb_build_object('name',marker));
    PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',reviewer,'role','authenticated')::text,true);
    PERFORM set_config('request.jwt.claim.sub',reviewer::text,true);
    PERFORM public.review_secretariat_proposal(second_sid,'correcao','Confirmar os dados');
    PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated')::text,true);
    PERFORM set_config('request.jwt.claim.sub',actor::text,true);
    PERFORM public.submit_secretariat_proposal(cid,jsonb_build_object('name',marker||' corrigido'),NULL,second_sid);
    IF NOT EXISTS(SELECT 1 FROM public.church_secretariat_submissions WHERE id=second_sid AND status='pendente' AND jsonb_array_length(history)=3) THEN RAISE EXCEPTION 'Correction failed'; END IF;
    RAISE EXCEPTION USING ERRCODE='ZR001',MESSAGE='Rollback successful test fixtures';
  EXCEPTION WHEN SQLSTATE 'ZR001' THEN NULL;
  END;
  IF EXISTS(SELECT 1 FROM public.platform_memberships WHERE user_id IN (actor,reviewer)) OR EXISTS(SELECT 1 FROM public.church_secretariat_members WHERE name=marker) THEN RAISE EXCEPTION 'Test fixtures were not rolled back'; END IF;
  RAISE NOTICE 'Secretariat integration rules passed; all fixtures rolled back.';
END $$;

-- Rule: no two people can have the same matrícula inside one contract.
DO $$
BEGIN
  BEGIN
    INSERT INTO public.church_secretariat_members(contract_id,id,matricula,person_category,name,role,congregation,status,payload)
    SELECT contract_id,gen_random_uuid()::text,matricula,person_category,name,role,congregation,status,payload
    FROM public.church_secretariat_members WHERE matricula IS NOT NULL ORDER BY contract_id,matricula LIMIT 1;
    RAISE EXCEPTION 'Duplicate matrícula was accepted';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
END $$;

-- Rule: a headquarters consultation account cannot delete official data.
DO $$
DECLARE cid text; viewer uuid:=gen_random_uuid(); mid text:=gen_random_uuid()::text; affected integer;
BEGIN
 SELECT contract_id INTO cid FROM public.church_secretariat_members ORDER BY contract_id LIMIT 1;
 IF cid IS NULL THEN RAISE EXCEPTION 'Read-only test requires a member fixture source'; END IF;
 BEGIN
  INSERT INTO public.platform_memberships(user_id,contract_id,access_level,status,data)
  VALUES(viewer,cid,'operador','ativo',jsonb_build_object('allowedModules',jsonb_build_array('igreja_secretaria'),'moduleLevels',jsonb_build_object('igreja_secretaria','consulta')));
  INSERT INTO public.church_secretariat_members(contract_id,id,person_category,name,role,congregation,status,payload)
  VALUES(cid,mid,'membro','__readonly_test','MB','__readonly_test','Ativo','{}');
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',viewer,'role','authenticated')::text,true);
  PERFORM set_config('request.jwt.claim.sub',viewer::text,true);
  PERFORM set_config('request.jwt.claim.role','authenticated',true);
  SET LOCAL ROLE authenticated;
  IF public.secretariat_access(cid)->>'scope'<>'sede' OR (public.secretariat_access(cid)->>'canWrite')::boolean THEN RAISE EXCEPTION 'Incorrect read-only scope'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.church_secretariat_members WHERE id=mid AND contract_id=cid) THEN RAISE EXCEPTION 'Viewer cannot read official data'; END IF;
  DELETE FROM public.church_secretariat_members WHERE contract_id=cid AND id=mid;
  GET DIAGNOSTICS affected=ROW_COUNT;
  IF affected<>0 THEN RAISE EXCEPTION 'Read-only user deleted a member'; END IF;
  DELETE FROM public.platform_module_data WHERE contract_id=cid AND module_key='church_members';
  GET DIAGNOSTICS affected=ROW_COUNT;
  IF affected<>0 THEN RAISE EXCEPTION 'Read-only user deleted Secretariat workflow data'; END IF;
  RAISE EXCEPTION USING ERRCODE='ZR001',MESSAGE='Rollback read-only test';
 EXCEPTION WHEN SQLSTATE 'ZR001' THEN NULL;
 END;
 IF EXISTS(SELECT 1 FROM public.platform_memberships WHERE user_id=viewer) OR EXISTS(SELECT 1 FROM public.church_secretariat_members WHERE id=mid AND contract_id=cid) THEN RAISE EXCEPTION 'Read-only fixtures remain'; END IF;
END $$;