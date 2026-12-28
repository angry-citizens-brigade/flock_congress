#!/usr/bin/env bash
# Called only by the approved GitHub Actions Pages deployment jobs.
set -euo pipefail
die() { echo "$*" >&2; exit 1; }
target="$1"
sha="${GITHUB_SHA:?}"
[[ "$target" != production || "${FLOCK_ALLOW_PRODUCTION:-}" == true ]] || die 'Production promotion must be explicitly selected.'
[[ "$target" == staging || "$target" == production ]] || die 'Choose staging or production.'
[[ "$sha" =~ ^[0-9a-f]{40}$ ]] || die 'A full commit SHA is required.'
[[ "${GITHUB_REPOSITORY:?}" == angry-citizens-brigade/flock_congress ]] || die 'Only the Brigade Flock repository can deploy.'
[[ "${GITHUB_REF:?}" == refs/heads/main ]] || die 'Deploy only from main.'
[[ "${GITHUB_EVENT_NAME:?}" == workflow_dispatch ]] || die 'A deliberate workflow dispatch is required.'
[[ "$(git rev-parse HEAD)" == "$sha" ]] || die 'Checkout is not the requested commit.'
bash scripts/check_current_main.sh
python3 scripts/release_site.py verify dist "$sha"
: "${CLOUDFLARE_API_TOKEN:?Configure the Cloudflare environment secret}"
: "${CLOUDFLARE_ACCOUNT_ID:?Configure the Cloudflare account ID}"
[[ "$CLOUDFLARE_ACCOUNT_ID" =~ ^[0-9a-fA-F]{32}$ ]] || die 'Cloudflare account ID is invalid.'
project=flock-congress
production_branch="$(
  python3 -c 'import json, os, urllib.request
url = "https://api.cloudflare.com/client/v4/accounts/" + os.environ["CLOUDFLARE_ACCOUNT_ID"] + "/pages/projects/flock-congress"
req = urllib.request.Request(url, headers={"Authorization": "Bearer " + os.environ["CLOUDFLARE_API_TOKEN"]})
with urllib.request.urlopen(req, timeout=15) as response:
    doc = json.load(response)
    row = doc["result"]
    assert doc["success"] and row["name"] == "flock-congress" and row["subdomain"] == "flock-congress.pages.dev"
    print(row["production_branch"])'
)"
[[ "$production_branch" =~ ^[[:alnum:]_][[:alnum:]_./-]*$ && "$production_branch" != staging ]] || die 'Production branch missing, invalid, or also staging.'
if [[ "$target" == staging ]]; then
  branch=staging
  origin=https://staging.flock-congress.pages.dev
else
  python3 scripts/release_site.py verify dist "$sha" --origin https://staging.flock-congress.pages.dev
  branch="$production_branch"
  origin=https://flock-congress.pages.dev
fi
# Pages applies its own Web Analytics snippet during upload. Keep the exact
# canonical dist/manifest for both hosted checks; only derive the upload input.
upload_root="$(mktemp -d)"
trap 'rm -rf -- "$upload_root"' EXIT
python3 scripts/prepare_pages_upload.py dist "$upload_root/site" "$sha"
bash scripts/check_current_main.sh
unset FLOCK_GITHUB_TOKEN GH_TOKEN GITHUB_TOKEN
npx --yes wrangler@4.59.1 pages deploy "$upload_root/site" --project-name "$project" --branch "$branch" --commit-hash "$sha" --commit-dirty=false
python3 scripts/release_site.py verify dist "$sha" --origin "$origin"
