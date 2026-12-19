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


## Secretaria — base AD Campos (2026-12-10)
- [x] Auditar o importador contra o CSV real e impedir colunas ambíguas, matrículas duplicadas, datas inválidas e ativação automática sem situação informada.
- [x] Exibir antes da gravação o destino de cada coluna, a cobertura das métricas e uma amostra dos registros; 32 testes passaram e a tela foi exercitada com dados fictícios.
- [x] Corrigir a recuperação de aspas por linha e os campos deslocados das 34 matrículas afetadas na base; conferência posterior sem endereço em CPF nem data de cadastro ausente nesses registros.
- [ ] Conferir na origem os 13 nascimentos com anos inválidos; o CSV original permanece bloqueado até a correção dessas datas.
- [x] Situação por pessoa aplicada pela lista de ativos (7.025 ativos / 12.237 inativos; 6.754 em igrejas ativas), com profissão, bairro e motivo da situação.
- [x] Fotos dos ativos (6.683) extraídas pela posição no cartão e gravadas em área privada.
- [x] Painel alinhado à Dashboard do Membros Web (membros, igrejas, faixas, cargos, profissões, aniversariantes).
- [x] Busca direta por matrícula/nome/CPF/telefone e ordenação por coluna em Pessoas.
- [ ] Sexo real por pessoa: estimado por cargo e nome (2.521 H / 4.120 M / 113 sem identificação, contra 2.609 / 4.145 da referência) — aguarda exportação do Membros Web com o campo Sexo.
- [ ] Importação da "Ficha Cadastral da Igreja" (.xls) direto na tela de Importação (endereços, telefones e contatos das igrejas ainda não foram carregados).
- [ ] Demais planilhas da pasta (casais, protocolos, endereços) ainda não aproveitadas.
- [ ] Validar com login real: painel, fotos e busca na Secretaria — não há sessão de teste para este backend.

## Secretaria — etapa 1: pré-cadastro e Área Kids
- [x] Pré-cadastro com dados e foto enviado pelas congregações, sem alteração direta da base oficial.
- [x] Triagem da Sede com aprovação/vinculação, rejeição ou solicitação de correção e auditoria.
- [x] Área Kids exclusiva da Sede, vinculada aos responsáveis e separada dos totais de membros.
- [x] Testes transacionais com papel authenticated: envio, isolamento, aprovação única, correção, recusa de Kids à congregação; todos os registros fictícios desfeitos.
- [x] Matrículas únicas por contrato e contas de consulta impedidas de excluir dados oficiais, com testes no banco.
- [x] Formulário e triagem conferidos em computador/celular com dados fictícios; entrada pública sem erros; testes de regras e métricas passaram.
- [ ] Validar envio de foto, homologação e cadastro Kids pela interface com login real: Supabase externo não permite gerar sessão de teste autorizada.

## Secretaria — etapa 2: áreas exclusivas da Sede
- [x] Certificados (modelos com arte, assinatura e texto editáveis; emissão e reimpressão) e atas (modelo, minuta, lavratura travada).
- [x] Departamentos com integrantes, atas e tesouraria; patrimônio; estoque; jornais Betel; revistas da EBD; IBE com certificado do aluno.
- [x] Caravanas com link público, inscrição por matrícula, PIX com QR Code, comprovante e autorização de menores; testado de ponta a ponta com dados fictícios (removidos).
- [x] Proteções testadas no banco: vagas, ata lavrada, acesso negado a quem não é da Sede.
- [ ] Conferir as telas internas (certificados, atas, departamentos, materiais, patrimônio, IBE, caravanas) com login real da Sede: não há sessão de teste para este backend.
- [ ] Remover dois comprovantes de teste (imagens de 1 pixel) da área privada de arquivos: exige a chave administrativa do Supabase, que foi recusada.
- [ ] Integrantes dos departamentos por sexo/faixa etária automáticos: aguarda o campo Sexo real.
