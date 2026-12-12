#!/usr/bin/env bash
# Read only the authorized repository's main ref with the job's short-lived token.
set -euo pipefail
die() { echo "$*" >&2; exit 1; }
sha="${GITHUB_SHA:?}"
[[ "$sha" =~ ^[0-9a-f]{40}$ ]] || die 'A full commit SHA is required.'
[[ "${GITHUB_REPOSITORY:?}" == angry-citizens-brigade/flock_congress ]] || die 'Only the Brigade Flock repository can deploy.'
[[ "${GITHUB_REF:?}" == refs/heads/main ]] || die 'Deploy only from main.'
[[ "${GITHUB_EVENT_NAME:?}" == workflow_dispatch ]] || die 'A deliberate workflow dispatch is required.'
[[ "$(git rev-parse HEAD)" == "$sha" ]] || die 'Checkout is not the requested commit.'
check_current_main() {
  local observed
  : "${FLOCK_GITHUB_TOKEN:?The deploy job requires its read-only GitHub token}"
  observed="$(GH_TOKEN="$FLOCK_GITHUB_TOKEN" GH_DEBUG= gh api --hostname github.com \
    'repos/angry-citizens-brigade/flock_congress/git/ref/heads/main' \
    --jq '.object | select(.type == "commit") | .sha')" \
    || die 'Could not authenticate or verify the current main branch; no deployment.'
  [[ "$observed" =~ ^[0-9a-f]{40}$ ]] || die 'GitHub did not return a full main branch commit; no deployment.'
  [[ "$observed" == "$sha" ]] || die 'main moved; dispatch the current commit instead.'
}
check_current_main
