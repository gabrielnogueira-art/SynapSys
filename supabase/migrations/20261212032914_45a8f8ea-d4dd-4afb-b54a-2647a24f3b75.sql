CREATE POLICY secretaria_members_delete_writer ON public.church_secretariat_members AS RESTRICTIVE FOR DELETE TO authenticated USING(contract_id=ANY((SELECT platform_private.secretariat_contracts(true))::text[]));
CREATE POLICY secretaria_units_delete_writer ON public.church_secretariat_units AS RESTRICTIVE FOR DELETE TO authenticated USING(contract_id=ANY((SELECT platform_private.secretariat_contracts(true))::text[]));
CREATE POLICY secretaria_blob_delete_writer ON public.platform_module_data AS RESTRICTIVE FOR DELETE TO authenticated USING(module_key NOT IN ('church_members','church_units') OR public.secretariat_is_sede(contract_id,true));
CREATE POLICY secretaria_photos_delete_writer ON storage.objects AS RESTRICTIVE FOR DELETE TO authenticated USING(bucket_id<>'church-member-photos' OR public.secretariat_is_sede((storage.foldername(name))[1],true));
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