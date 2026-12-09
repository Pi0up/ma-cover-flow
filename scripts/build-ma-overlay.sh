#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MA_IMAGE_TAG="${MA_IMAGE_TAG:-beta}"
OUT_DIR="${ROOT_DIR}/dist/ma-overlay-context"

SERVER_PLUGIN_DIR="${ROOT_DIR}/upstream/ma-server/music_assistant/providers/cover_flow"
FRONTEND_BUILD_DIR="${ROOT_DIR}/upstream/ma-frontend/music_assistant_frontend"

if [ ! -f "${SERVER_PLUGIN_DIR}/manifest.json" ]; then
  echo "Error: missing server plugin at ${SERVER_PLUGIN_DIR}" >&2
  exit 1
fi

if [ ! -f "${FRONTEND_BUILD_DIR}/index.html" ]; then
  echo "Building upstream/ma-frontend..."
  (cd "${ROOT_DIR}/upstream/ma-frontend" && corepack pnpm build)
fi

rm -rf "${OUT_DIR}"
mkdir -p "${OUT_DIR}"
cp "${ROOT_DIR}/docker/Dockerfile.ma-overlay" "${OUT_DIR}/Dockerfile"
cp -R "${SERVER_PLUGIN_DIR}" "${OUT_DIR}/cover_flow"
cp -R "${FRONTEND_BUILD_DIR}" "${OUT_DIR}/music_assistant_frontend"

echo "Prepared Docker overlay build context at: ${OUT_DIR}"
echo "To build on any Docker host:"
echo "  docker build --build-arg MA_IMAGE_TAG=${MA_IMAGE_TAG} -t ma-server-cover-flow:${MA_IMAGE_TAG} ${OUT_DIR}"
