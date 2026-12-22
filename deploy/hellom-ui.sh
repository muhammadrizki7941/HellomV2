#!/usr/bin/env bash
# Hellom Space, Ubuntu 22.04+. Only switch the built SPA, never the checkout or Laravel.
set -Eeuo pipefail
umask 077
fail() { echo "BATAL: $*" >&2; exit 1; }

domain=hellomspace.com
conf=/www/server/panel/vhost/nginx/$domain.conf
directive() { awk -v key="$1" '$1==key {sub(/;$/, "", $2); print $2; exit}' "$conf"; }
live=$(directive root)
[[ "$live" =~ ^/www/releases/hellomspace-[a-zA-Z0-9._-]+/backend/public/hellom$ ]] ||
  fail "Root utama Nginx tidak dikenali: $live"
release=$(dirname "$(dirname "$(dirname "$live")")")
[[ "$(realpath "$live")" == "$live" && -s "$live/index.html" ]] || fail "Root tidak valid atau berupa symlink"
[[ "$(git -C "$release" rev-parse --show-toplevel)" == "$release" ]] || fail "Folder bukan root rilis Git"
awk -v expected="$release/backend/public/index.php;" '
  $1=="fastcgi_param" && $2=="SCRIPT_FILENAME" { found=1; if ($3!=expected) bad=1 }
  END { exit (!found || bad) }' "$conf" || fail "Nginx dan PHP mengarah ke rilis berbeda"
echo "Rilis aktif: $release"
exec 9>/www/backup/hellom-ui.lock
flock -n 9 || fail "Pembaruan lain masih berjalan"
work=$(mktemp -d "$release/.hellom-build-XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT

# The origin uses a private CA. Pin the local Nginx public key for loopback only.
openssl x509 -in "$(directive ssl_certificate)" -pubkey -noout > "$work/key.pem"
origin() {
  curl --noproxy '*' -k --pinnedpubkey "$work/key.pem" --resolve "$domain:443:127.0.0.1" \
    -fsS --max-time 20 "https://$domain$1" -o "$2"
}
entry() {
  grep -oE 'src="/assets/[A-Za-z0-9_.-]+\.js"' "$1/index.html" | cut -d'"' -f2
}
check_origin() {
  local js
  js=$(entry "$live") && [[ -s "$live$js" ]] &&
    origin / "$work/home" && grep -Fq "$js" "$work/home" &&
    origin "$js" "$work/main" && cmp -s "$work/main" "$live$js"
}
# Both directories must live on the same filesystem. Linux exchanges them in one operation.
swap() {
  python3 - "$live" "$snapshot/hellom" <<'PY'
import ctypes, os, sys
libc = ctypes.CDLL(None, use_errno=True)
if libc.renameat2(-100, os.fsencode(sys.argv[1]), -100, os.fsencode(sys.argv[2]), 2):
    code = ctypes.get_errno()
    raise OSError(code, os.strerror(code))
PY
}
if [[ "$1" == rollback ]]; then
  snapshot=$(dirname "$(realpath "$0")")
  [[ "$(cat "$snapshot/root")" == "$live" ]] || fail "Rilis aktif sudah berubah"
  [[ "$(sha256sum "$live/index.html" | cut -d' ' -f1)" == "$(cat "$snapshot/deployed.sha256")" ]] ||
    fail "Versi aktif sudah berubah"
  [[ -s "$snapshot/hellom/index.html" && ! -L "$snapshot/hellom" ]] || fail "Cadangan tidak ditemukan"
  swap
  if ! check_origin; then swap; fail "Cadangan gagal diperiksa. Versi semula dikembalikan."; fi
  echo "Pemulihan UI berhasil"
  exit 0
fi

rev=$1
check_origin || fail "Beranda atau JavaScript origin tidak cocok dengan folder rilis. Tidak ada yang diganti."
[[ "$rev" =~ ^[0-9a-f]{40}$ ]] && [[ "$(git -C "$release" rev-parse FETCH_HEAD)" == "$rev" ]] ||
  fail "Commit berbeda dari hasil fetch"
git -C "$release" merge-base --is-ancestor 2758fbfa413ec5342ef95170caf390d3cea09483 HEAD ||
  fail "Rilis belum memiliki backend Hellom Space"
git -C "$release" archive "$rev" frontend | tar -xf - -C "$work"
for name in .env .env.local .env.production .env.production.local; do
  if [[ -f "$release/frontend/$name" ]]; then cp "$release/frontend/$name" "$work/frontend/$name"; fi
done
(
  cd "$work/frontend"
  umask 022
  if [[ -x "$release/frontend/node_modules/.bin/vite" ]] &&
      cmp -s package-lock.json "$release/frontend/package-lock.json"; then
    ln -s "$release/frontend/node_modules" node_modules
  else
    npm ci --include=dev --no-audit --no-fund
  fi
  export VITE_HELLOM_API_BASE="https://$domain/api/v1/hellom"
  export VITE_REALTIME_PUBLIC_URL="https://$domain"
  npm run build -- --outDir "$work/dist"
)
js=$(entry "$work/dist")
[[ -s "$work/dist$js" && -s "$work/dist/sw.js" ]] || fail "Build tidak lengkap"
compgen -G "$work/dist/assets/lightbulb-*.webp" >/dev/null || fail "Logo baru tidak ditemukan"
compgen -G "$work/dist/assets/service-objects-*.svg" >/dev/null || fail "Aset layanan tidak ditemukan"
[[ -z "$(find "$live" "$work/dist" -type l -print -quit)" ]] || fail "Symlink dalam folder aset. Periksa dulu."
chmod -R u+rwX,go+rX "$work/dist"

# Prepare beside the live tree if /www/backup is on a different mount.
store=/www/backup
if [[ "$(stat -c %d "$store")" != "$(stat -c %d "$live")" ]]; then store=$release; fi
snapshot=$(mktemp -d "$store/hellom-ui-XXXXXXXX")
echo "$live" > "$snapshot/root"
echo "$rev" > "$snapshot/commit"
git -C "$release" show "$rev:deploy/hellom-ui.sh" > "$snapshot/rollback.sh"
cp -a --reflink=auto "$live" "$snapshot/hellom"
diff -qr "$live" "$snapshot/hellom" || fail "Salinan UI tidak cocok"
# Overlay the new build on a copy so old tabs still resolve their hashed chunks.
cp -a "$work/dist/." "$snapshot/hellom/"
chown --reference="$live" "$snapshot/hellom"
chmod --reference="$live" "$snapshot/hellom"
cmp "$work/dist$js" "$snapshot/hellom$js"
cmp "$work/dist/index.html" "$snapshot/hellom/index.html"
sha256sum "$snapshot/hellom/index.html" | cut -d' ' -f1 > "$snapshot/deployed.sha256"
[[ "$(directive root)" == "$live" ]] && check_origin || fail "Root aktif berubah saat build"
echo "Cadangan setelah pertukaran: $snapshot/hellom"
echo "Perintah pemulihan: bash $snapshot/rollback.sh rollback"
swap
if ! check_origin; then
  swap
  check_origin || fail "Folder asli telah dikembalikan, tetapi origin belum merespons dengan benar"
  fail "Verifikasi UI gagal. Folder lama sudah dipulihkan."
fi
echo "UI ORIGIN BERHASIL: $rev ($js)"
if curl -fsS --max-time 20 "https://$domain/" -o "$work/public" &&
   grep -Fq "$js" "$work/public" &&
   curl -fsS --max-time 20 "https://$domain$js" -o "$work/public.js" &&
   cmp -s "$work/public.js" "$live$js"; then
  echo "UI PUBLIK TERVERIFIKASI"
else
  echo "UI PUBLIK BELUM TERVERIFIKASI. Periksa cache Cloudflare dan akses HTTPS publik."
fi
