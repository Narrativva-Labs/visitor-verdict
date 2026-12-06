#!/bin/sh
# Run from any directory. Requires Docker and the existing server/node_modules.
set -eu
server_dir=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
stage_dir=$(mktemp -d "${TMPDIR:-/tmp}/vv-mldsa-node26.XXXXXX")
trap 'rm -rf "$stage_dir"' EXIT HUP INT TERM
# Stage sources and dereference the shared dependency symlink; never run npm ci.
# The container writes build output only into this disposable copy.
tar -C "$server_dir" --exclude='./node_modules' --exclude='./dist' -cf - . > "$stage_dir/source.tar"
mkdir "$stage_dir/server"
tar -C "$stage_dir/server" -xf "$stage_dir/source.tar"
cp -RL "$server_dir/node_modules" "$stage_dir/server/node_modules"
# Some server tests read the browser detector from the repository root src/.
cp -R "$server_dir/../src" "$stage_dir/src"
docker run --rm --network none \
  --mount "type=bind,source=$stage_dir,target=/workspace" \
  --workdir /workspace/server node:26-alpine sh -eu -c '
    node --input-type=module -e '\''
      import { generateKeyPairSync, createPublicKey } from "node:crypto";
      const { publicKey } = generateKeyPairSync("ml-dsa-44");
      createPublicKey({ key: publicKey.export({ format: "jwk" }), format: "jwk" });
    '\''
    npm test
    node --input-type=module -e '\''
      import assert from "node:assert/strict";
      import { supportsMlDsa44 } from "./dist/keys.js";
      assert.equal(supportsMlDsa44, true, "ML-DSA feature probe must succeed on Node 26");
    '\''
    npm run typecheck
    npm run format:check
  '
