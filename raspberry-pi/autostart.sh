#!/bin/bash
# ─────────────────────────────────────────────────────────
# FILE: raspberry-pi/autostart.sh
# Run once on the Raspberry Pi to install the service.
# After this, client.py starts automatically on every boot.
#
# Usage:
#   bash autostart.sh
# ─────────────────────────────────────────────────────────

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PY_SCRIPT="$SCRIPT_DIR/client.py"
SERVICE="/etc/systemd/system/eduboard.service"

echo ""
echo "📦  Installing EduBoard autostart service…"

sudo bash -c "cat > $SERVICE" <<EOF
[Unit]
Description=EduBoard Raspberry Pi Client
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=pi
WorkingDirectory=$SCRIPT_DIR
ExecStart=/usr/bin/python3 $PY_SCRIPT
Restart=always
RestartSec=10
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable eduboard.service
sudo systemctl start  eduboard.service

echo ""
echo "✅  Done! Service installed and started."
echo ""
echo "Useful commands:"
echo "  sudo systemctl status  eduboard   → check if running"
echo "  sudo systemctl restart eduboard   → restart"
echo "  sudo journalctl -u eduboard -f    → live logs"
echo ""
