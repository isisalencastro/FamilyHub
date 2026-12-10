#!/usr/bin/env bash
# Backup diário no Google Drive: as cópias do banco (90 dias) e os documentos. Só acrescenta: um PC novo e vazio nunca apaga
# o backup, e um documento excluído no app continua no Drive.
# Uso: servidor/drive.sh --ligar REMOTO:pasta (uma vez)  |  servidor/drive.sh REMOTO:pasta (copia agora)  |  --desligar
set -euo pipefail
UNIDADES="$HOME/.config/systemd/user"
DADOS="${FH_DADOS:-$HOME/.local/share/familyhub}"

case "${1:-}" in
  --ligar)
    DESTINO="${2:?diga o destino, por exemplo gdrive:FamilyHub-backup}"
    mkdir -p "$UNIDADES"
    cat > "$UNIDADES/familyhub-drive.service" <<UNI
[Unit]
Description=Family Hub: backup no Google Drive
After=network-online.target

[Service]
Type=oneshot
Environment=PATH=$HOME/.local/bin:/usr/local/bin:/usr/bin
ExecStart=$(realpath "$0") $DESTINO
UNI
    cat > "$UNIDADES/familyhub-drive.timer" <<UNI
[Unit]
Description=Family Hub: backup no Google Drive todo dia

[Timer]
OnCalendar=*-*-* 03:30
Persistent=true

[Install]
WantedBy=timers.target
UNI
    systemctl --user daemon-reload
    systemctl --user enable --now familyhub-drive.timer
    exit ;;
  --desligar)
    systemctl --user disable --now familyhub-drive.timer
    rm -f "$UNIDADES"/familyhub-drive.{service,timer}; systemctl --user daemon-reload
    exit ;;
  "") sed -n '2,4p' "$0"; exit 1 ;;
esac

# Backup que falha calado não serve: avisa na tela do PC.
trap 'notify-send -u critical "Family Hub" "O backup no Google Drive falhou. Veja: journalctl --user -u familyhub-drive" 2>/dev/null || true' ERR
rclone copy "$DADOS/copias" "$1/copias" --include 'casa-*.db'
if [ -d "$DADOS/arquivos" ]; then rclone copy "$DADOS/arquivos" "$1/arquivos"; fi
rclone delete "$1/copias" --include 'casa-*.db' --min-age 90d
