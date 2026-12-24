#!/usr/bin/env bash
# Runs ON the .cn ECS (2GB RAM) via SSH from deploy-production.yml.
# Usage: deploy-cn-release.sh <tarball> <sha>
# Layout: $BASE/releases/<sha>/  $BASE/current -> releases/<sha>
# One-time prep (see deploy report): systemd unit WorkingDirectory=$BASE/current,
# EnvironmentFile outside releases, nginx proxies to 127.0.0.1:$PORT.
set -Eeuo pipefail
TARBALL="${1:?tarball path}"; SHA="${2:?release sha}"
BASE="${LINGXI_CN_BASE:-/opt/lingxifield/cn-app}"
SERVICE="${LINGXI_CN_SERVICE:-lingxifield-cn}"
PORT="${LINGXI_CN_PORT:-3000}"
RELEASE="$BASE/releases/$SHA"
mkdir -p "$BASE/releases"
if [ ! -s "$RELEASE/server.js" ]; then
  rm -rf "$RELEASE.tmp"; mkdir -p "$RELEASE.tmp"
  tar -xzf "$TARBALL" -C "$RELEASE.tmp"
  test -s "$RELEASE.tmp/server.js"
  rm -rf "$RELEASE"; mv "$RELEASE.tmp" "$RELEASE"
fi
PREV="$(readlink -f "$BASE/current" 2>/dev/null || true)"
ln -sfn "$RELEASE" "$BASE/current"
rollback() {
  echo "CN_DEPLOY_FAILED_ROLLBACK prev=${PREV:-none}" >&2
  if [ -n "${PREV:-}" ] && [ -d "$PREV" ]; then
    ln -sfn "$PREV" "$BASE/current"
    systemctl restart "$SERVICE" || true
  fi
}
systemctl restart "$SERVICE" || { rollback; exit 1; }
ok=0
for i in $(seq 1 30); do
  code="$(curl -sS --max-time 5 -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PORT/api/health" || true)"
  echo "CN_HEALTH attempt=$i http=$code"
  [ "$code" = 200 ] && { ok=1; break; }
  sleep 2
done
[ "$ok" = 1 ] || { rollback; exit 1; }
# Keep current + previous release only; 2GB box, disk discipline.
cd "$BASE/releases" && ls -1t | tail -n +3 | while read -r old; do
  [ "$BASE/releases/$old" = "$PREV" ] || rm -rf "$BASE/releases/$old"
done
echo "CN_DEPLOY_SUCCESS sha=$SHA prev=${PREV:-none}"
