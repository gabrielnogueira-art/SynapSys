-- Estrutura relacional complementar para Tesouraria Eclesiástica de alta escala
-- Compatível com a camada platform_module_data ('church_treasury') usada pelo Lovable Cloud.

CREATE TABLE IF NOT EXISTS public.church_treasury_closings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id text NOT NULL REFERENCES public.platform_contracts(id) ON DELETE CASCADE,
  congregation text NOT NULL DEFAULT 'TODAS',
  closed_until_date date NOT NULL,
  updated_by text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (contract_id, congregation)
);

CREATE TABLE IF NOT EXISTS public.church_treasury_entries (
  id text NOT NULL,
  contract_id text NOT NULL REFERENCES public.platform_contracts(id) ON DELETE CASCADE,
  launch_number integer NOT NULL DEFAULT 0,
  document_number text,
  entry_date date NOT NULL,
  reference_month text,
  entry_type text NOT NULL CHECK (entry_type IN ('entrada', 'saida')),
  congregation text NOT NULL DEFAULT 'Igreja Sede',
  department text,
  bank_account text,
  account_plan_code text,
  category text NOT NULL,
  document_type text,
  payment_method text,
  contributor_member_id text,
  contributor_matricula integer,
  contributor_name text,
  contributor_role text,
  description text NOT NULL DEFAULT '',
  amount numeric(14,2) NOT NULL DEFAULT 0,
  origin text NOT NULL DEFAULT 'manual',
  unified_group_id text,
  batch_id text,
  transfer_pair_id text,
  pix_e2e text,
  attachment_name text,
  attachment_hash text,
  created_by_name text,
  created_by_email text,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (contract_id, id)
);

CREATE INDEX IF NOT EXISTS idx_church_treasury_entries_contract_date
  ON public.church_treasury_entries (contract_id, entry_date DESC);

CREATE INDEX IF NOT EXISTS idx_church_treasury_entries_contract_cong
  ON public.church_treasury_entries (contract_id, congregation, entry_date DESC);

ALTER TABLE public.church_treasury_closings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.church_treasury_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS church_treasury_closings_access ON public.church_treasury_closings;
CREATE POLICY church_treasury_closings_access
  ON public.church_treasury_closings
  FOR ALL
  TO authenticated
  USING (platform_private.can_access_module(contract_id, 'church_treasury'))
  WITH CHECK (platform_private.can_access_module(contract_id, 'church_treasury'));

DROP POLICY IF EXISTS church_treasury_entries_access ON public.church_treasury_entries;
CREATE POLICY church_treasury_entries_access
  ON public.church_treasury_entries
  FOR ALL
  TO authenticated
  USING (platform_private.can_access_module(contract_id, 'church_treasury'))
  WITH CHECK (platform_private.can_access_module(contract_id, 'church_treasury'));
