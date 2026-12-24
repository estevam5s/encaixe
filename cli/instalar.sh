#!/bin/sh
# Instala a CLI encaixe em ~/.local/bin (precisa de Node 18 ou mais novo)
set -e
URL="${ENCAIXE_URL:-https://lojaextensoes.sysresearch.com.br}"
DEST="${ENCAIXE_BIN:-$HOME/.local/bin}"
[ -n "$ENCAIXE_TOKEN" ] || { echo "erro: defina ENCAIXE_TOKEN com o token criado no painel, em CLI e tokens"; exit 1; }
command -v node >/dev/null 2>&1 || { echo "erro: instale o Node.js 18+ antes (https://nodejs.org)"; exit 1; }
MAJ=$(node -p 'process.versions.node.split(".")[0]')
[ "$MAJ" -ge 18 ] || { echo "erro: Node $MAJ é antigo; precisa do 18 ou mais novo"; exit 1; }
mkdir -p "$DEST"
curl -fsSL -H "Authorization: Bearer $ENCAIXE_TOKEN" "$URL/cli/encaixe.mjs" -o "$DEST/encaixe.novo"
mv "$DEST/encaixe.novo" "$DEST/encaixe"
chmod +x "$DEST/encaixe"
echo "encaixe instalado em $DEST/encaixe"
case ":$PATH:" in *":$DEST:"*) ;; *) echo "acrescente ao seu shell: export PATH=\"$DEST:\$PATH\"";; esac
"$DEST/encaixe" login --url "$URL"
