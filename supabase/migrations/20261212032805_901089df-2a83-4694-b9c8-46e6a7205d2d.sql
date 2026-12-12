CREATE UNIQUE INDEX church_secretariat_members_contract_matricula_unique ON public.church_secretariat_members(contract_id,matricula) WHERE matricula IS NOT NULL;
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