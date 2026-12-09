# Master access and isolated contracts
- [x] Provision the requested Master account using Supabase Auth and protected role assignment; email confirmation remains required.
- [x] Allow signed-in Master to change their own email and password; two credential tests passed.
- [x] Remove browser-only operational writes; persist all five contracts and connect treasury, secretariat and commerce to contract-scoped Supabase data.
- [ ] Verify authenticated Master login, module save/reload and cross-contract UI: waits on the account's email confirmation; administrative key was rejected by Supabase (401).

# SynapSys identity
- [x] Apply the supplied brand to platform screens and platform login, retaining EBD/client themes.
- [x] Reuse the supplied symbol, update favicon and page metadata, and verify desktop/mobile display; local preview uses the derived favicon as a fallback when CDN delivery is unavailable.

# Security remediation
- [x] Restrict system settings to approved users and Master.
- [x] Remove obsolete public branding storage read policy.
- [x] Replace unavailable email-hook CORS import.
- [ ] Enable leaked-password protection: requires Supabase Pro and a change in the owner's external Supabase dashboard.
- [ ] Remediate completed deep-scan permission-helper warnings separately; existing security findings are outside the contracts implementation.

# Centralized contracts
- [x] Add persisted friendly client links, copy portal/login links, and optional login-first entry; preserve legacy links. Six tests passed; desktop/mobile login-first checked with an isolated directory fixture.
- [x] Persist contracts, module configuration and requests in Supabase; provide explicit import of browser-only records.
- [x] Resolve client links and apply persisted branding, including printed reports.
- [x] Manage real contract accounts with server-side authorization and active membership checks.
- [x] Verify permission rules and signed-out desktop/mobile entry flows; confirm seeded contracts/memberships and error-free builds.
- [ ] Validate authenticated save/reload, new-account creation and cross-contract UI end-to-end: external Supabase has no managed test session.

# Secretaria Eclesiástica (igreja_secretaria)
- [x] Bring the Secretariat core, screens and migration from the synced Drive folder; apply the migration (with table grants) to Supabase.
- [x] Integrate all Secretariat screens in the legacy MDI shell and the modern workspace through a shared registry; dashboard reads the store.
- [x] Store people one row per person with batched writes; Treasury lookups read the same base.
- [x] Confirmation before every delete/cancel/reject in Secretariat screens.
- [ ] Signed-in check of save/reload, RLS as a real contract user and the real AD Campos import: no signed-in test session is available for this backend; needs the owner to run it.


## Secretaria — base AD Campos (2026-12-09)
- [ ] Aplicar situação (ativo/inativo) por pessoa — aguarda o usuário enviar a listagem do Membros Web com a coluna Situação. Referência das fichas das igrejas: 7.025 ativos / 12.237 inativos; 6.754 ativos em igrejas ativas.
- [ ] Importação da "Ficha Cadastral da Igreja" (.xls) direto na tela de Importação (endereços, telefones e contatos das igrejas ainda não foram carregados).
- [ ] Validar com login real: carga das 19.262 pessoas e consulta por matrícula após a correção de leitura.
