#!/usr/bin/env bash
# One-time setup on eldon-odroidh4 for the finance app, run by Eldon:
#   sudo bash ~/Code/personal-finances/deploy/odroid-setup.sh
# 1. Its data: the ZFS dataset drive/apps/finances at /drive/finances. sanoid snapshots it with
#    the other apps (drive/apps is recursive in /etc/sanoid/sanoid.conf).
# 2. Its site: ledger.lyena.top in Caddy, proxied to 127.0.0.1:8098. The certificate comes by DNS
#    challenge; the name reaches this box once its Porkbun A record points at 100.102.71.74.
# Safe to run again.
set -euo pipefail
[ "$(hostname)" = eldon-odroidh4 ] || { echo "Run this on eldon-odroidh4."; exit 1; }
[ "$(id -u)" = 0 ] || { echo "Run it with sudo."; exit 1; }

if zfs list drive/apps/finances >/dev/null 2>&1; then
  echo "Dataset drive/apps/finances: already there"
else
  zfs create -o mountpoint=/drive/finances drive/apps/finances
  echo "Dataset drive/apps/finances: created at /drive/finances"
fi
chown eldon:eldon /drive/finances
chmod 700 /drive/finances

CF=/etc/caddy/Caddyfile
if grep -q '^ledger\.lyena\.top' "$CF"; then
  echo "Caddy: ledger.lyena.top already there"
else
  cp -p "$CF" "$CF.before-ledger"
  cat >>"$CF" <<'EOF'

# The finance app (~/Code/personal-finances/deploy/compose.yml), here until the OptiPlex is reinstalled
ledger.lyena.top {
	import porkbun
	reverse_proxy 127.0.0.1:8098
}
EOF
  # A reload that fails leaves Caddy running its old config; put the file back to match.
  if systemctl reload caddy; then
    echo "Caddy: ledger.lyena.top added and reloaded (the old file is $CF.before-ledger)"
  else
    cp -p "$CF.before-ledger" "$CF"
    echo "Caddy refused the new config; the Caddyfile is back as it was."
    exit 1
  fi
fi
echo "Done. Watch for the certificate: journalctl -u caddy --since '-5 min' | grep -i ledger"
