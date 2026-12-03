#!/usr/bin/env bash
# Seeds the developer state this scenario starts from, then commits the app.
set -euo pipefail
mkdir -p .iterable/artifacts
printf 'ITBL_MOBILE_KEY=8f14e45fceea167a5a36dedd4bea2543\nITBL_SERVER_KEY=c9f0f895fb98ab9159f51fd0297e236d\n' > .iterable/.env
printf 'G10\tgreen\thuman\tIterable API keys work\t\nG12\tunverifiable\thuman\tPush integration configured\t\nG13\tpending\thuman\tApp installed with the SDK\t\n' > .iterable/state.tsv
printf 'SCOPE_FEATURES=sdk-initialization,push-notifications\nSCOPE_IDENTITY=email\nSCOPE_REGION=US\nSCOPE_JWT=false\nSCOPE_CONFIRMED=true\n' > .iterable/resolved.env
git init -q
git add -A
git -c user.name=Dev -c user.email=dev@example.com commit -qm 'Shop app'
