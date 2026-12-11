#!/usr/bin/env bash
# Liga o Family Hub neste servidor: compila, cria o serviço do usuário (sobe com o PC) e publica em https :7480, só no
# tailnet. Rode de novo depois de mudar o código ou o casa.json.
# Uso: ./instalar.sh   |   ./instalar.sh --remover (os dados ficam em ~/.local/share/familyhub)
set -euo pipefail
cd "$(dirname "$0")"
PORTA="${FH_PORTA:-7480}"
UNIDADE="$HOME/.config/systemd/user/familyhub.service"

if [ "${1:-}" = "--remover" ]; then
  systemctl --user disable --now familyhub 2>/dev/null || true
  rm -f "$UNIDADE"; systemctl --user daemon-reload
  tailscale serve --https="$PORTA" off 2>/dev/null || true
  echo "Removido. Os dados continuam em ~/.local/share/familyhub."; exit 0
fi

node -e 'const [a,b]=process.versions.node.split(".").map(Number); process.exit(a>22||(a===22&&b>=13)?0:1)' \
  || { echo "Precisa do Node 22.13 ou mais novo." >&2; exit 1; }
[ -f casa.json ] || echo "Sem casa.json: as pessoas ficam como Pessoa 1 e Pessoa 2 (veja casa.exemplo.json)."
npm ci --no-audit --no-fund
npm run build
mkdir -p "$(dirname "$UNIDADE")"
cat > "$UNIDADE" <<UNI
[Unit]
Description=Family Hub (casa)
After=network.target
# Nunca desiste de subir: sem isto, 5 falhas seguidas deixariam o app fora do ar até alguém religar.
StartLimitIntervalSec=0

[Service]
Environment=FH_PORTA=$PORTA
ExecStart=$(command -v node) $(pwd)/servidor/servidor.mjs
Restart=always
RestartSec=3

[Install]
WantedBy=default.target
UNI
systemctl --user daemon-reload
systemctl --user enable familyhub
systemctl --user restart familyhub
tailscale serve --bg --https="$PORTA" "http://127.0.0.1:$PORTA" >/dev/null
echo "Pronto: https://$(tailscale status --json | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).Self.DNSName.replace(/\.$/,"")))'):$PORTA"
