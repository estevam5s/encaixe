#!/bin/sh
# Instala a CLI encaixe em ~/.local/bin (precisa de Node 18 ou mais novo)
set -e
URL="${ENCAIXE_URL:-https://lojaextensoes.sysresearch.com.br}"
DEST="${ENCAIXE_BIN:-$HOME/.local/bin}"
command -v node >/dev/null 2>&1 || { echo "erro: instale o Node.js 18+ antes (https://nodejs.org)"; exit 1; }
MAJ=$(node -p 'process.versions.node.split(".")[0]')
[ "$MAJ" -ge 18 ] || { echo "erro: Node $MAJ é antigo; precisa do 18 ou mais novo"; exit 1; }
mkdir -p "$DEST"
curl -fsSL "$URL/cli/encaixe.mjs" -o "$DEST/encaixe"
chmod +x "$DEST/encaixe"
echo "encaixe instalado em $DEST/encaixe"
case ":$PATH:" in *":$DEST:"*) ;; *) echo "acrescente ao seu shell: export PATH=\"$DEST:\$PATH\"";; esac
echo "próximo passo: encaixe login"
