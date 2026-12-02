#!/usr/bin/env bash
# Cross-compile inkback_tablet with the Paper Pure (tatsu) SDK matching OS 3.29.1.0.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
SDK_ROOT="${INKBACK_SDK_ROOT:-/opt/cursor/sdk/tatsu-3.29.1.0}"
ENV_SETUP="${SDK_ROOT}/environment-setup-cortexa55-remarkable-linux"

if [[ ! -f "${ENV_SETUP}" ]]; then
  echo "SDK env setup not found: ${ENV_SETUP}" >&2
  echo "Install the 3.29.1.0 tatsu x86_64 toolchain, or set INKBACK_SDK_ROOT." >&2
  exit 1
fi

# shellcheck disable=SC1090
source "${ENV_SETUP}"

BUILD_DIR="${ROOT}/build"
cmake -S "${ROOT}" -B "${BUILD_DIR}" \
  -DCMAKE_BUILD_TYPE=Release \
  "$@"
cmake --build "${BUILD_DIR}" -j"$(nproc)"

BIN="${BUILD_DIR}/inkback_tablet"
file "${BIN}"
echo "Built: ${BIN}"
