<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="public/brand/encaixe-logo-escuro.svg" />
  <img src="public/brand/encaixe-logo.svg" alt="Encaixe" height="72" />
</picture>

# Encaixe

**Todas as extensões do VS Code num lugar só: loja pública, painel, linha de comando e publicação no Marketplace.**

A loja mostra o catálogo do publisher **EstevamSouza**. O painel guarda cada `.vsix` com o código-fonte, publica no Visual Studio Marketplace e acompanha instalações, notas e qualidade. Quem prefere o terminal usa a CLI `encaixe`; quem prefere o GitHub cria uma tag.

[Abrir](https://lojaextensoes.sysresearch.com.br) · [Painel](https://lojaextensoes.sysresearch.com.br/painel) · [Segurança](#segurança) · [Publicar](#publicar)

![Next.js 16](https://img.shields.io/badge/Next.js_16-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![React 19](https://img.shields.io/badge/React_19-20232A?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind 4](https://img.shields.io/badge/Tailwind_4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white)
![YubiKey](https://img.shields.io/badge/YubiKey-84BD00?style=flat-square&logo=yubico&logoColor=white)
![Traefik](https://img.shields.io/badge/Traefik-24A1C1?style=flat-square&logo=traefikproxy&logoColor=white)

</div>

## Sumário

- [Em números](#em-números)
- [Como funciona em 30 segundos](#como-funciona-em-30-segundos)
- [Funcionalidades](#funcionalidades)
- [Telas e rotas](#telas-e-rotas)
- [Linha de comando](#linha-de-comando)
- [Publicar pelo GitHub](#publicar-pelo-github)
- [Stack](#stack)
- [Estrutura do repositório](#estrutura-do-repositório)
- [Banco de dados](#banco-de-dados)
- [Segurança](#segurança)
- [Configuração e segredos](#configuração-e-segredos)
- [Rodar localmente](#rodar-localmente)
- [Publicar](#publicar)
- [Operação](#operação)
- [Problemas comuns](#problemas-comuns)
- [Perguntas frequentes](#perguntas-frequentes)
- [Backup](#backup)
- [Marca](#marca)
- [Licença](#licença)

## Em números

| O quê | Quanto |
|---|---|
| Versão | 2.0.0 |
| Páginas | 19 |
| Rotas de API e arquivos | 21 |
| Tabelas no banco | 17 |
| Linhas de código | cerca de 6,800 |
| Memória do contêiner | limite de 384 MB |

## Como funciona em 30 segundos

1. Uma extensão chega por envio no painel, pela CLI ou por uma tag no GitHub.
2. O Encaixe abre o `.vsix`, confere publisher, versão, ícone e README e guarda tudo.
3. Ao publicar, um trabalho entra na fila e o servidor roda o `vsce`; o log aparece ao vivo.
4. A cada 6 horas as instalações, notas e versões voltam do Marketplace.

```mermaid
flowchart LR
  G[GitHub Actions<br/>tag vX.Y.Z] -- OIDC --> A[API /api/v1]
  C[CLI encaixe] -- token --> A
  N[Painel] --> F
  A --> F[Fila de publicação]
  F -- vsce publish --> M[Visual Studio Marketplace]
  M -- a cada 6 h --> E[Instalações, notas e versão]
  E --> B[(Postgres)]
  F --> B
  B --> L[Loja pública]
```

## Funcionalidades

### Loja pública

- Início, busca e página de cada extensão, com README, versões e download do `.vsix`
- Medidas e organização próximas às do Visual Studio Marketplace
- Publicar e CLI só aparecem para quem entrou

### Painel

- Visão geral com um ano de instalações, downloads, remoções e visitas por dia
- Extensões, com ações em lote e página própria de cada uma
- Código-fonte: árvore, busca, comparação de versões e edição que gera versão nova
- Publicações, com fila, agendamento, cancelamento e log ao vivo
- Qualidade: o que falta em cada extensão antes de publicar
- Avaliações, estatísticas, repositórios do GitHub e tokens da CLI
- Exportação em CSV e JSON e cópia de todos os `.vsix`

### CLI 2.0

- `login`, `diagnostico`, `conferir`, `versao`, `enviar`, `publicar`, `deploy`, `trabalhos` e `cancelar`
- Publicação agendada com `--em` e conferência sem enviar com `--testar`
- Sem dependências: um arquivo em Node.js

## Telas e rotas

| Rota | O que tem |
|---|---|
| `/`, `/busca`, `/itens/<id>` | loja |
| `/publicar`, `/cli` | envio e instalação da CLI, para quem entrou |
| `/painel` | visão geral |
| `/painel/extensoes` | catálogo, detalhe e código |
| `/painel/publicacoes` | fila e histórico |
| `/painel/qualidade`, `/painel/avaliacoes`, `/painel/estatisticas` | acompanhamento |
| `/painel/github`, `/painel/tokens` | CI e tokens |
| `/painel/seguranca`, `/painel/configuracoes` | camadas e ajustes |
| `/api/v1` | API da CLI e do CI |

## Linha de comando

```bash
curl -fsSL https://lojaextensoes.sysresearch.com.br/cli/instalar.sh | sh
encaixe login          # o token sai do painel, em CLI e tokens
encaixe diagnostico    # confere Node, token, permissões e acesso à loja
encaixe versao patch && encaixe deploy
```

`encaixe --help` lista todos os comandos. Em servidores e no CI, use `ENCAIXE_TOKEN` e `ENCAIXE_URL`.

## Publicar pelo GitHub

1. Todo push confere e empacota a extensão no GitHub Actions.
2. Uma tag `vX.Y.Z` igual à versão do `package.json` publica.
3. O Actions prova quem é pelo OIDC em `POST /api/v1/ci/entrar` e recebe um token de 30 minutos. Nenhum segredo fica no repositório.
4. O Encaixe guarda o `.vsix` e o código e publica no Marketplace.

A tela `/painel/github` mostra os repositórios ligados. Código em `src/lib/github.ts` e `src/app/api/v1/ci/`.

## Stack

| Camada | Tecnologia |
|---|---|
| Aplicação | Next.js 16 (App Router, saída standalone), React 19, TypeScript |
| Estilo | Tailwind CSS 4, lucide-react |
| Banco | PostgreSQL, com `pg` e SQL escrito à mão |
| Entrada | sessão própria, scrypt, WebAuthn (`@simplewebauthn`) e TOTP |
| Hospedagem | contêiner Docker numa VPS, com Traefik e certificado Let's Encrypt |

## Estrutura do repositório

```text
encaixe/
├── src/app/            páginas, rotas e ações do servidor
├── src/components/     peças do site e do painel
├── src/lib/            banco, cifra, leitura e regras
├── src/lib/seguranca/  camadas de entrada (YubiKey, biometria, autenticador)
├── sql/schema.sql      esquema, aplicado sozinho ao iniciar
├── scripts/            administração e importação
├── deploy/             publicação e rota do Traefik
└── public/brand/       logo e variações
```

## Banco de dados

Banco `encaixe` no Postgres do Supabase da VPS, com 17 tabelas. O `sql/schema.sql` pode rodar de novo sem estragar nada.

<details>
<summary>Ver todas as tabelas</summary>

| Tabela | O que guarda |
|---|---|
| `admins` | conta do administrador e hash da senha |
| `sessions` | sessões abertas, com aparelho e validade |
| `login_attempts` | tentativas de entrada, base do bloqueio |
| `audit_log` | quem fez o quê e quando |
| `api_tokens` | tokens da CLI, só o hash |
| `extensions` | extensões do catálogo |
| `versions` | versões guardadas de cada extensão |
| `publish_jobs` | fila de publicação e o log de cada envio |
| `stats_daily` | instalações e nota por dia |
| `sync_runs` | cada leitura, o que veio e o erro, se houve |
| `daily_events` | instalações, downloads, remoções e visitas por dia |
| `ci_runs` | execuções do GitHub Actions |
| `admin_security` | quais camadas estão ligadas |
| `webauthn_keys` | YubiKeys e aparelhos cadastrados |
| `webauthn_challenges` | desafios de uso único |
| `recovery_codes` | códigos de recuperação, só o hash |
| `login_steps` | entrada parada na segunda etapa |

</details>

## Segurança

- Tokens da CLI guardados só como hash, com permissões, validade e revogação
- `VSCE_PAT` nunca sai do servidor e vira `[token]` em qualquer log
- Envio só de `.vsix` válido do publisher permitido, até 60 MB
- README tratado com `sanitize-html`; ícone em SVG não é servido
- Senha com scrypt; 5 erros por e-mail ou 20 por IP em 15 minutos travam a entrada
- Sessão de 12 horas, revogável; revelar, copiar ou exportar fica na auditoria
- CSP, HSTS e `noindex` no painel. Não existe cadastro público
- Contêiner com sistema de arquivos só leitura e memória limitada

### Camadas de entrada

Em `/painel/seguranca`. Com uma delas ligada, a senha sozinha não abre o painel.

| Camada | Como funciona |
|---|---|
| YubiKey | só chave original da Yubico, sempre com PIN; também entra sem senha |
| Biometria | Touch ID, Face ID ou Windows Hello; também entra sem senha |
| Google Authenticator | código de 6 números que muda a cada 30 segundos |
| Códigos de recuperação | 8 códigos de uso único |

- O código é igual em Trilho, Nimbo, Ápice e Encaixe; só mudam `config.ts` e `tema.ts`. Corrigiu em um, copie para os outros.
- As chaves valem para o endereço de `APP_URL`. Em outro endereço, use o autenticador ou um código.
- Ação sensível pede uma confirmação feita há menos de 10 minutos.

## Configuração e segredos

Ficam só em `/opt/encaixe/.env`, na VPS. Nunca no Git.

| Variável | Para que serve |
|---|---|
| `DATABASE_URL` | conexão com o Postgres |
| `CRED_KEY` | chave de 32 bytes da cifra AES-256-GCM |
| `APP_URL` | endereço oficial; a YubiKey e a biometria valem só para ele |
| `SYNC_INTERVAL_HOURS` | intervalo da leitura automática (padrão 6) |
| `VSCE_PAT` | token de publicação do Marketplace |
| `PUBLISHERS` | publishers aceitos |
| `DATA_DIR` | pasta dos arquivos (padrão `/data`) |
| `VSCE_BIN` | caminho do `vsce` |

## Rodar localmente

Precisa de Node.js 22 e de um Postgres.

```bash
npm install
export DATABASE_URL=postgres://usuario:senha@localhost:5432/encaixe
export CRED_KEY=$(openssl rand -hex 32)
export APP_URL=http://localhost:3020
npm run dev
npm run typecheck      # antes de publicar
```

Depois crie o administrador com `scripts/criar-admin.mjs` (ver [Operação](#operação)).

## Publicar

O disco do projeto é exFAT: compile numa cópia fora dele.

```bash
rsync -a --exclude node_modules --exclude .next --exclude '._*' ./ /tmp/encaixe/
cd /tmp/encaixe && npm install && ./deploy/deploy.sh
```

O script monta a imagem `linux/amd64`, envia, guarda a anterior como `encaixe:anterior` e recria o contêiner. Com internet lenta, `deploy/deploy-leve.sh` envia só o que mudou. A rota HTTPS está em `deploy/zz-encaixe.yaml`.

Para voltar: `docker tag encaixe:anterior encaixe:1` e repetir o `docker run` do script. Publique um painel por vez.

## Operação

- **Administrador novo ou senha esquecida**: `docker exec -e ADMIN_EMAIL=... -e ADMIN_NAME=... -e ADMIN_PASSWORD=... encaixe node scripts/criar-admin.mjs`.
- **Perdeu todas as camadas**: `docker exec -e ADMIN_EMAIL=... encaixe node scripts/tirar-camadas.mjs`.
- **Saúde**: `https://lojaextensoes.sysresearch.com.br/healthz`.
- **Token da CLI pelo servidor**: `docker exec -e ADMIN_EMAIL=... -e TOKEN_NAME=... encaixe node scripts/criar-token.mjs > token`.
- **Token do Marketplace vencido**: gere outro no Azure DevOps (escopo Marketplace: Manage), troque `VSCE_PAT` no `.env` e recrie o contêiner. Configurações tem o botão "Testar o token".

## Problemas comuns

| Sintoma | O que fazer |
|---|---|
| A publicação falha com erro de autorização | O token do Marketplace venceu. Teste em Configurações e troque `VSCE_PAT`. |
| A tag não publicou | A tag precisa ser igual à versão do `package.json` e o `CHANGELOG.md` precisa citar essa versão. Veja a execução em `/painel/github`. |
| A CLI responde que não tem permissão | O token foi revogado, venceu ou não tem essa permissão. Rode `encaixe diagnostico`. |
| A YubiKey não é aceita | Só chaves originais da Yubico, no endereço de `APP_URL`, com PIN definido. |
| O autenticador parou de valer | A `CRED_KEY` mudou. Tire as camadas pelo script e cadastre de novo. |

## Perguntas frequentes

**Dá para criar mais contas?** Só pelo script, na VPS. Não há tela de cadastro.

**O painel muda alguma coisa lá fora?** Sim, só quando você publica uma extensão.

**Posso trocar a `CRED_KEY`?** Trocar invalida o autenticador, os códigos de recuperação.

## Backup

Guarde o banco `encaixe` (`pg_dump`), a pasta `/opt/encaixe/dados` e o `/opt/encaixe/.env`. Sem a `CRED_KEY`, o que está cifrado não abre.

## Marca

Um "E" em forma de colchete, o editor, com um módulo coral encaixado no meio, a extensão. Nome em Urbanist 700. Arquivos em `public/brand/`, gerados por `scripts/logo-build.py`.

| Cor | Hex |
|---|---|
| Tinta | `#101820` |
| Coral | `#FF5A36` |

Não é afiliado à Microsoft. Visual Studio Code e Visual Studio Marketplace são marcas da Microsoft.

## Documentos legais, SEO e audiência

- Nove documentos em `/legal` (termos, privacidade, cookies, LGPD, licença, tratamento de dados, retenção, SLA e segurança da informação). Os textos ficam em `src/lib/legal.ts`, e os nomes do rodapé em `src/lib/legal-links.ts`. Descrevem só o que o sistema faz: mudou o sistema, mude o texto. Não passaram por advogado.
- Página 404 completa, `/sitemap.xml`, `/robots.txt`, endereço canônico, cartão de compartilhamento e ficha para buscadores. A loja aparece nos buscadores; painel e login não.
- Audiência pelo medidor do portal (`https://sistemas.estevamsouza.com.br/m.js`), sem cookie e só nas páginas públicas.

## Licença

Projeto privado de Estevam Souza. Todos os direitos reservados.
