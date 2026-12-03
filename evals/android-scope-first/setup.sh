#!/usr/bin/env bash
# Seeds the developer state this scenario starts from, then commits the app.
set -euo pipefail
mkdir -p .iterable/artifacts
git init -q
git add -A
git -c user.name=Dev -c user.email=dev@example.com commit -qm 'Shop app'
