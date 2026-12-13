#!/bin/sh
# Uploads the built site to the OCF group account's public_html.
# Run it through npm, which builds the site first:
#
#   OCF_USER=<group account name> npm run deploy:ocf
#
# Add DRY_RUN=1 to list what would change without uploading anything.
# The OCF asks for your group account's password (or uses your SSH key).
set -eu

if [ -z "${OCF_USER:-}" ]; then
  echo "deploy-ocf: set OCF_USER to the OCF group account name, e.g. OCF_USER=openproject npm run deploy:ocf" >&2
  exit 1
fi

cd "$(dirname "$0")/.."

if [ ! -f build/index.html ] || [ ! -f build/.htaccess ]; then
  echo "deploy-ocf: no complete build/ to upload; run npm run deploy:ocf rather than this script" >&2
  exit 1
fi

# The OCF serves only files everyone can read; .htaccess must be exactly 644.
chmod -R u=rwX,go=rX build

# --delete removes files on the server that are not in this build, so a
# renamed script or image does not linger. Source maps and the GitHub Pages
# domain file are not uploaded.
set -- -rlptvz --delete --exclude '*.map' --exclude CNAME
[ -n "${DRY_RUN:-}" ] && set -- "$@" --dry-run

rsync "$@" build/ "$OCF_USER@ssh.ocf.berkeley.edu:public_html/"
