#!/usr/bin/env bash
set -euo pipefail
: "${RELEASE_DIR:?set private release directory}"
: "${TARGET:?set environment}"
: "${GITHUB_SHA:?set candidate revision}"
[[ "$IMAGE" =~ @sha256:[a-f0-9]{64}$ ]]
[[ "$TARGET" == staging || "$TARGET" == mission ]]
test -s "$RELEASE_DIR/.env"
export COMPOSE_PROJECT_NAME="nereid-$TARGET"
export EDGE_PORT="${EDGE_PORT:-8080}"
export BASE_URL="http://127.0.0.1:$EDGE_PORT"
launch() {
  export IMAGE="$1"
  docker compose --env-file "$RELEASE_DIR/.env" up -d --no-build --wait --wait-timeout 150 || return 1
  docker compose --env-file "$RELEASE_DIR/.env" exec -T edge nginx -s reload || return 1
  curl -fsS --retry 5 "$BASE_URL/health" | jq -e --arg sha "$2" '.ok and .release==$sha' || return 1
  node --env-file="$RELEASE_DIR/.env" scripts/rehearsal.cjs || return 1
}
docker pull "$IMAGE"
if launch "$IMAGE" "$GITHUB_SHA"; then
  printf '%s %s\n' "$IMAGE" "$GITHUB_SHA" > "$RELEASE_DIR/next"
  mv "$RELEASE_DIR/next" "$RELEASE_DIR/active"
else
  if [[ -s "$RELEASE_DIR/active" ]]; then
    read -r previous revision < "$RELEASE_DIR/active"
    launch "$previous" "$revision"
  fi
  exit 1
fi
