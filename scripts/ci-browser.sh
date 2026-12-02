#!/bin/sh
# Installs one Playwright browser and the system libraries it needs on a CI job (.github/workflows/ci.yml, visual.yml).
#
#   scripts/ci-browser.sh chromium|firefox|webkit
#
# `playwright install --with-deps` spent 1–2.5 min per job in dpkg (WebKit: ~330 packages unpacked and configured one by
# one), on the self-hosted fleet this was written for (one 24-CPU host shared by every job). Here apt only resolves and downloads the packages
# (~10 s), each is unpacked straight into / in parallel, and the few caches their install scripts would have built are
# built once (libraries, fonts, pixbuf loaders, GIO modules, schemas, MIME types). The job container is thrown away, so
# dpkg's database never learns of them. The browser itself downloads from Playwright's CDN meanwhile. If anything in
# that fails, it falls back to the stock `playwright install --with-deps`.
set -u
browser=$1
s=; [ "$(id -u)" = 0 ] || s=sudo
log=$(mktemp)

npx --no-install playwright install "$browser" >"$log" 2>&1 &
pid=$!

fast() {
  # The dry run simulates `apt-get install`, which needs the package lists: a fresh container has none.
  $s apt-get update -qq || return 1
  # "Missing system dependencies (N):" then one package per indented line, or "All system dependencies are installed."
  out=$(npx --no-install playwright install-deps --dry-run "$browser" 2>&1)
  case "$out" in *"All system dependencies are installed."*) return 0 ;; esac
  pkgs=$(echo "$out" | sed -n 's/^  \([a-z0-9][a-z0-9.+:-]*\)$/\1/p')
  [ -n "$pkgs" ] || { echo "$out" >&2; return 1; }
  echo "$(echo "$pkgs" | wc -l) packages for $browser"
  # shellcheck disable=SC2086 # one argument per package
  $s apt-get install -y -qq --no-install-recommends --download-only $pkgs >/dev/null || return 1
  # --keep-directory-symlink: /lib, /bin and /sbin are links into /usr (usrmerge); a package that still ships ./lib/...
  # must go through the link, not replace it with a directory.
  debs=$(find /var/cache/apt/archives -maxdepth 1 -name '*.deb')
  [ -n "$debs" ] || return 0
  # shellcheck disable=SC2016 # $d is the inner shell's
  echo "$debs" | $s xargs -P 8 -n 8 sh -c \
    'for d; do dpkg-deb --fsys-tarfile "$d" | tar -x --keep-directory-symlink --no-same-owner -C / || exit 1; done' _ || return 1
  $s ldconfig || return 1
  ! command -v fc-cache >/dev/null || $s fc-cache -s >/dev/null || return 1
  for q in /usr/lib/*/gdk-pixbuf-2.0/gdk-pixbuf-query-loaders; do [ ! -x "$q" ] || $s "$q" --update-cache || return 1; done
  for q in /usr/lib/*/glib-2.0/gio-querymodules; do [ ! -x "$q" ] || $s "$q" "$(dirname "$(dirname "$q")")/gio/modules" || return 1; done
  [ ! -d /usr/share/glib-2.0/schemas ] || ! command -v glib-compile-schemas >/dev/null || $s glib-compile-schemas /usr/share/glib-2.0/schemas || return 1
  [ ! -d /usr/share/mime/packages ] || ! command -v update-mime-database >/dev/null || $s update-mime-database /usr/share/mime || return 1
  $s apt-get clean
}

# The proof: the browser starts (Playwright lists missing libraries only as a warning until then).
launches() {
  node -e 'require("playwright-core")[process.argv[1]].launch().then((b) => b.close()).catch((e) => { console.error(e.message); process.exit(1); })' "$browser"
}

start=$(date +%s)
if fast; then deps=ok; else deps=failed; fi
wait "$pid"; got=$?
cat "$log"
if [ "$deps" = ok ] && [ "$got" = 0 ] && launches; then
  echo "ci-browser: $browser ready in $(( $(date +%s) - start )) s"
else
  echo "ci-browser: the quick way failed (libraries: $deps, browser: $got); playwright install --with-deps instead" >&2
  npx --no-install playwright install --with-deps "$browser"
fi
