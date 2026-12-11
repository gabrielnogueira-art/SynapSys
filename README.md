# SynapSys

Plataforma de gestão para igrejas, construída como produto a partir do sistema
originalmente criado para a EBD (Escola Bíblica Dominical). O SynapSys é a
evolução desse sistema: além da EBD, reúne Secretaria Eclesiástica, Tesouraria
e Comércio em uma única plataforma, com contratos isolados por cliente.

> O sistema original da EBD segue em uso separadamente. Este repositório é o
> SynapSys, o projeto oficial em evolução.

## Módulos

- **EBD** — gestão da Escola Bíblica Dominical: congregações, classes, alunos,
  professores, chamadas e relatórios.
- **Secretaria Eclesiástica** — base de membros (ativos e inativos), igrejas,
  fotos dos membros, busca por matrícula, nome, CPF ou telefone, importações e
  painel de indicadores.
- **Tesouraria** — controle financeiro da igreja integrado à base de membros.
- **Comércio** — módulo comercial da plataforma.
- **Contratos e plataforma** — administração central de contratos, módulos
  habilitados por cliente, identidade visual de cada cliente e links de acesso
  próprios para portal e login.

## Como funciona

- Cada cliente opera em um **contrato isolado**: os dados de um contrato nunca
  se misturam com os de outro.
- O **Supabase** é a fonte oficial dos dados (contratos, membros, módulos e
  solicitações), com regras de acesso (RLS) aplicadas no banco.
- A identidade visual de cada cliente (nome, símbolo e cores) é aplicada no
  portal e na tela de login daquele contrato.

## Tecnologias

- Vite
- TypeScript
- React
- shadcn-ui
- Tailwind CSS
- Supabase
- React Router
- TanStack Query

## Projeto no Lovable

O projeto oficial no Lovable é o
[SynapSys](https://lovable.dev/projects/f4a7ea21-762d-4f06-8b9c-95738e610795),
conectado a este repositório na branch `main`. Alterações feitas no Lovable são
commitadas aqui automaticamente, e commits na `main` são refletidos no Lovable.

## Desenvolvimento local

Requer Node.js e npm instalados.

```sh
# 1. Clone o repositório
git clone https://github.com/gabrielnogueira-art/SynapSys.git

# 2. Entre na pasta do projeto
cd SynapSys

# 3. Instale as dependências
npm i

# 4. Configure as variáveis de ambiente do Supabase em um arquivo .env local
#    (nunca versione segredos)

# 5. Suba o servidor de desenvolvimento
npm run dev
```

## Scripts

- `npm run dev` — servidor de desenvolvimento com recarregamento automático
- `npm run build` — build de produção
- `npm run lint` — verificação de lint
- `npm run preview` — pré-visualização do build
