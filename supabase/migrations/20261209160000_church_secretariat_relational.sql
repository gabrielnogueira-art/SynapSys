-- Estrutura relacional complementar para Secretaria Eclesiástica de alta escala
-- Compatível com a camada platform_module_data ('church_members' e 'church_units') do Lovable Cloud.

CREATE TABLE IF NOT EXISTS public.church_secretariat_units (
  id text NOT NULL,
  contract_id text NOT NULL REFERENCES public.platform_contracts(id) ON DELETE CASCADE,
  code text NOT NULL DEFAULT '',
  name text NOT NULL,
  hierarchy text NOT NULL DEFAULT 'CONGREGACAO',
  sector_regional text,
  headquarters_name text,
  status text NOT NULL DEFAULT 'Ativa',
  cnpj text,
  foundation_date date,
  city text,
  state text,
  cep text,
  address text,
  phone text,
  email text,
  latitude numeric(10,7),
  longitude numeric(10,7),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (contract_id, id)
);

CREATE TABLE IF NOT EXISTS public.church_secretariat_members (
  id text NOT NULL,
  contract_id text NOT NULL REFERENCES public.platform_contracts(id) ON DELETE CASCADE,
  matricula integer,
  person_category text NOT NULL DEFAULT 'membro' CHECK (person_category IN ('membro', 'outro')),
  name text NOT NULL,
  role text NOT NULL DEFAULT 'MEMBRO',
  congregation text NOT NULL DEFAULT 'IGREJA/SEDE',
  status text NOT NULL DEFAULT 'Ativo',
  gender text,
  birth_date date,
  cpf text,
  phone text,
  email text,
  profession text,
  marital_status text,
  city text,
  state text,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (contract_id, id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.church_secretariat_units TO authenticated;
GRANT ALL ON public.church_secretariat_units TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.church_secretariat_members TO authenticated;
GRANT ALL ON public.church_secretariat_members TO service_role;

CREATE INDEX IF NOT EXISTS idx_church_secretariat_members_contract_mat
  ON public.church_secretariat_members (contract_id, matricula);

CREATE INDEX IF NOT EXISTS idx_church_secretariat_members_contract_cong
  ON public.church_secretariat_members (contract_id, congregation, status);

CREATE INDEX IF NOT EXISTS idx_church_secretariat_members_contract_name
  ON public.church_secretariat_members (contract_id, name);

ALTER TABLE public.church_secretariat_units ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.church_secretariat_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS church_secretariat_units_access ON public.church_secretariat_units;
CREATE POLICY church_secretariat_units_access
  ON public.church_secretariat_units
  FOR ALL
  TO authenticated
  USING (platform_private.can_access_module(contract_id, 'church_units'))
  WITH CHECK (platform_private.can_access_module(contract_id, 'church_units'));

DROP POLICY IF EXISTS church_secretariat_members_access ON public.church_secretariat_members;
CREATE POLICY church_secretariat_members_access
  ON public.church_secretariat_members
  FOR ALL
  TO authenticated
  USING (platform_private.can_access_module(contract_id, 'church_members'))
  WITH CHECK (platform_private.can_access_module(contract_id, 'church_members'));
