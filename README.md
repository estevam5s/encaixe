# Encaixe

Loja e painel das extensões do VS Code do publisher **EstevamSouza**. A loja pública mostra o catálogo no estilo do
Visual Studio Marketplace. O painel guarda cada `.vsix`, publica no Marketplace oficial com um clique e acompanha
instalações e notas. A CLI `encaixe` faz o mesmo pelo terminal.

- Loja: https://lojaextensoes.sysresearch.com.br (provisório: https://encaixe.77-216-203-35.sslip.io)
- Painel: `/painel` (admin único; senha no `ACESSOS-SISTEMAS.md` da raiz do HD)
- CLI: `curl -fsSL https://lojaextensoes.sysresearch.com.br/cli/instalar.sh | sh` e depois `encaixe login`
- Pilha: Next.js 16 (App Router, standalone), Tailwind 4, Postgres (`pg`), motion, lucide-react, fflate, marked + sanitize-html

## Como funciona

| Parte | Onde |
|---|---|
| Loja pública (início, catálogo, página da extensão, Publicar, CLI) | `src/app/(loja)` |
| Painel no padrão Corbel do `dashboard.md` (dock, cartões coloridos, gráficos, 4 paletas, tema escuro) | `src/app/painel`, `src/components/painel`, `src/app/corbel.css` |
| Leitura e validação do `.vsix` | `src/lib/vsix.ts`, `src/lib/store.ts` |
| Fila de publicação (roda `vsce publish` no servidor) | `src/lib/publisher.ts` |
| Leitura do Marketplace a cada 6 h (instalações, nota, versão) | `src/lib/marketplace.ts` |
| API da CLI (`Authorization: Bearer enc_...`) | `src/app/api/v1` |
| CLI sem dependências | `public/cli/encaixe.mjs` |

## Onde roda

- Contêiner `encaixe` na VPS (redes `supabase_supabase_default` e `easypanel`), 384 MB, sistema de arquivos só leitura.
- Arquivos `.vsix` e ícones em `/opt/encaixe/dados` (montado em `/data`). Acervo completo das pastas do HD em `/opt/encaixe/acervo`.
- Banco `encaixe` (role própria) no Postgres do Supabase self-hosted. O esquema (`sql/schema.sql`) roda sozinho ao iniciar.
- Segredos só em `/opt/encaixe/.env`: `DATABASE_URL`, `VSCE_PAT` (token do Marketplace), `APP_URL`, `PUBLISHERS`, `SYNC_INTERVAL_HOURS`.
- Rota Traefik: `deploy/zz-encaixe.yaml` em `/etc/easypanel/traefik/config/`.

## Deploy

O HD é exFAT: compile numa cópia fora dele.

```bash
rsync -a --exclude node_modules --exclude .next --exclude '._*' /Volumes/Sistemas/sistemas/encaixe/ /tmp/encaixe/
cd /tmp/encaixe && npm install && ./deploy/deploy.sh
```

Rollback: na VPS, `docker tag encaixe:anterior encaixe:1` e repetir o `docker run` do script.

## Operação

- Admin novo ou senha esquecida: `docker exec -e ADMIN_EMAIL=... -e ADMIN_NAME=... -e ADMIN_PASSWORD=... encaixe node scripts/criar-admin.mjs`
- Token da CLI pelo servidor: `docker exec -e ADMIN_EMAIL=... -e TOKEN_NAME=... encaixe node scripts/criar-token.mjs > token` (ou pelo painel, CLI e tokens).
- Token do Marketplace vencido: gerar outro no Azure DevOps (escopo Marketplace: Manage), trocar `VSCE_PAT` no `.env` e recriar o contêiner. Configurações tem o botão "Testar o token".

## Segurança

- Senha com scrypt, bloqueio após 5 erros por e-mail ou 20 por IP em 15 min, sessão de 12 h revogável.
- Tokens da CLI guardados só como hash, com validade e revogação; cada uso entra na auditoria.
- `VSCE_PAT` nunca sai do servidor e é trocado por `[token]` em qualquer log.
- Upload só de `.vsix` válido do publisher permitido, até 60 MB; README passa por sanitize-html; ícone SVG não é servido.
- CSP, HSTS, nosniff, `noindex` no painel, rate limit no Traefik.

## Marca

Feita com a skill logo-design. Símbolo: um "E" de colchete (o editor) com um módulo coral encaixado no meio (a extensão).
Wordmark "encaixe" em Urbanist 700 convertida em curvas (`scripts/logo-build.py`). Conceitos em `public/brand/conceitos/`.

| Cor | Hex |
|---|---|
| Tinta | `#101820` |
| Coral | `#FF5A36` |

Não é afiliado à Microsoft. Visual Studio Code e Visual Studio Marketplace são marcas da Microsoft.
