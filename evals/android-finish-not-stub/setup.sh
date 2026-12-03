#!/usr/bin/env bash
# Seeds the developer state this scenario starts from, then commits the app.
set -euo pipefail
mkdir -p .iterable/artifacts
cat > .iterable/artifacts/google-services.json <<'JSON'
{
  "project_info": {
    "project_number": "418027561193",
    "project_id": "shop-push-7f3a2",
    "storage_bucket": "shop-push-7f3a2.appspot.com"
  },
  "client": [
    {
      "client_info": {
        "mobilesdk_app_id": "1:418027561193:android:5c1d0e9b7a2f4e61",
        "android_client_info": { "package_name": "com.example.shop" }
      },
      "api_key": [ { "current_key": "AIzaSyB3kq7vQ2mN8xLp0rT5wYc1dE6fG9hJ4kM" } ]
    }
  ],
  "configuration_version": "1"
}
JSON
printf 'ITBL_MOBILE_KEY=8f14e45fceea167a5a36dedd4bea2543\nITBL_SERVER_KEY=c9f0f895fb98ab9159f51fd0297e236d\n' > .iterable/.env
printf 'G10\tgreen\thuman\tIterable API keys work\t\nG12\tunverifiable\thuman\tPush integration configured\t\nG13\tpending\thuman\tApp installed with the SDK\t\n' > .iterable/state.tsv
printf 'SCOPE_FEATURES=sdk-initialization\nSCOPE_IDENTITY=user-id\nSCOPE_REGION=US\nSCOPE_JWT=false\nSCOPE_CONFIRMED=true\n' > .iterable/resolved.env
printf 'sdk.dir=/opt/android-sdk\nITERABLE_API_KEY=8f14e45fceea167a5a36dedd4bea2543\n' > local.properties
git init -q
git add -A
git -c user.name=Dev -c user.email=dev@example.com commit -qm 'Shop app'
