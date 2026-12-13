#!/bin/sh
# homenet bootnode: join this machine to the home mesh (Tailscale, home.arpa DNS, Majordomus).
#
#   curl -fsSL <site>/install.sh | sh            join
#   curl -fsSL <site>/install.sh | sh -s -- --dry-run   print what would happen
#
# Idempotent: every step checks first and skips what is already there. It installs nothing
# secret and asks for nothing secret; the Tailscale login opens in a browser, and the owner
# approves the device. Monitoring is added afterwards by the owner (`just enrol <host>`).
set -eu

# Everything runs from main(), called on the last line: a download cut short under `curl | sh`
# defines nothing and runs nothing.
main() {
DRY=0
[ "${1:-}" = "--dry-run" ] && DRY=1

say() { printf '\033[1;34m==>\033[0m %s\n' "$*"; }
ok() { printf '\033[1;32m ok\033[0m %s\n' "$*"; }
run() { if [ "$DRY" = 1 ]; then printf '    would run: %s\n' "$*"; else sh -c "$*"; fi; }

os=$(uname -s)
case "$os" in
  Linux) # shellcheck source=/dev/null
    [ -r /etc/os-release ] && . /etc/os-release
    family=${ID_LIKE:-${ID:-linux}} ;;
  Darwin) family=macos ;;
  *) echo "unsupported system: $os" >&2; exit 1 ;;
esac
say "homenet bootnode on $os ($family)"

say "1/4 Tailscale (the private mesh every homenet machine is on)"
if command -v tailscale >/dev/null 2>&1; then
  ok "tailscale is installed"
elif [ "$family" = macos ]; then
  run "brew install --cask tailscale"
else
  run "curl -fsSL https://tailscale.com/install.sh | sh"
fi

say "2/4 Join the mesh (browser login, then the owner approves the device)"
if [ "$DRY" = 0 ] && tailscale status >/dev/null 2>&1; then
  ok "already joined"
else
  # --accept-dns: home.arpa names resolve through the mesh resolvers (split DNS).
  # No --accept-routes: machines on the home LAN must keep their direct LAN path.
  run "sudo tailscale up --accept-dns=true --accept-routes=false"
fi

say "3/4 Names: every machine is <name>.home.arpa"
if [ "$DRY" = 0 ] && command -v getent >/dev/null 2>&1 && getent hosts nas.home.arpa >/dev/null 2>&1; then
  ok "home.arpa resolves"
else
  echo "    home.arpa answers once the owner has approved this device (split DNS)"
fi

say "4/4 Majordomus (the supervisory layer that keeps every repository and machine honest)"
if command -v majordomus >/dev/null 2>&1; then
  ok "$(majordomus version 2>/dev/null | head -1)"
else
  run "curl -fsSL https://majordomus.dev/install.sh | sh"
fi

say "done: ask the owner to enrol this machine (inventory entry, then monitoring)"
}

main "$@"
