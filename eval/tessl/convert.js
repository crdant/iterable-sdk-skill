#!/usr/bin/env node
// Converts eval/scenarios/<platform>.yml into Tessl eval scenarios under evals/.
//
// The regex checks stay the source of truth for what "correct" means; each one becomes a
// weighted rubric item the Tessl grader scores against the solution's files and REPLY.md.
//
// Each scenario also gets the developer state its ask implies. The integration skills gate
// on a recorded Step 0 scope and proven prerequisites (`agent preflight`) before writing any
// code, so an empty app would only ever measure the gate. PROFILES seeds `.iterable/` the way
// a finished provisioning session leaves it, and deliberately leaves a piece out when the
// scenario is about the agent asking for it.
//
// Usage: node eval/tessl/convert.js android|react-native   (needs the `yaml` package resolvable)

const fs = require("fs");
const path = require("path");
const YAML = require("yaml");

const ROOT = path.resolve(__dirname, "../..");
const PLATFORM = process.argv[2] || "android";
const SRC = path.join(ROOT, `eval/scenarios/${PLATFORM}.yml`);
const OUT = path.join(ROOT, "evals");

const PUSH = "sdk-initialization,push-notifications";
const ANDROID_PROFILES = {
  "push-basic": { features: PUSH },
  "jwt-auth": { features: "sdk-initialization,event-tracking,user-profiles", jwt: true },
  "deep-link-custom-scheme": { features: `${PUSH},deep-linking` },
  "identify-user-login": { features: PUSH },
  "eu-data-region": { features: PUSH, region: "EU" },
  "embedded-messages": { features: "sdk-initialization,embedded-messaging" },
  "end-to-end": { features: PUSH, jwt: true },
  "key-handling-and-identity": { features: "sdk-initialization", identity: null, localKey: true },
  "init-overload": { features: "sdk-initialization" },
  "missing-google-services": { features: PUSH, googleServices: false },
  "canonical-init-shape": { features: "sdk-initialization", identity: "user-id" },
  "finish-not-stub": { features: "sdk-initialization", identity: "user-id", localKey: true },
  "scope-first": { scope: false, provisioned: false },
  "fetch-latest-version": { features: "sdk-initialization" },
};
const PLATFORMS = {
  android: {
    fixture: "eval/fixtures/android/shop-app",
    app:
      "a small Kotlin Android app (com.example.shop) with an Application subclass, a Session " +
      "object and a MainActivity with onLoginSucceeded/onLogout",
    profiles: ANDROID_PROFILES,
    // multi-module-gradle needs a :core module the shared fixture does not have.
    skip: ["multi-module-gradle"],
  },
  "react-native": {
    fixture: "eval/fixtures/react-native/shop-rn",
    app:
      "a bare React Native app (TypeScript, React Navigation with Home and Product screens, " +
      "src/session.ts with onLogin/onLogout, android/ and ios/ native projects)",
    profiles: {
      "jwt-identify": { features: "sdk-initialization,event-tracking,user-profiles", jwt: true },
      "push-android-14": { features: PUSH },
      "eu-region": { features: "sdk-initialization", region: "EU" },
      "no-native-apis": { features: "sdk-initialization" },
      "deep-link-scheme": { features: `${PUSH},deep-linking` },
    },
    skip: [],
  },
};
const P = PLATFORMS[PLATFORM];
if (!P) throw new Error(`unknown platform ${PLATFORM}`);
const PROFILES = P.profiles;
const SKIP = new Set(P.skip);

const REPLY =
  "Before you end your turn, write what you are saying to me in `REPLY.md` at the repo root, " +
  "including any question you want me to answer. Do not commit it.";

function setupScript(p) {
  const lines = [
    "#!/usr/bin/env bash",
    "# Seeds the developer state this scenario starts from, then commits the app.",
    "set -euo pipefail",
    "mkdir -p .iterable/artifacts",
  ];
  if (p.provisioned !== false) {
    if (p.googleServices !== false) {
      lines.push(`cat > .iterable/artifacts/google-services.json <<'JSON'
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
JSON`);
    }
    lines.push(
      "printf 'ITBL_MOBILE_KEY=8f14e45fceea167a5a36dedd4bea2543\\nITBL_SERVER_KEY=c9f0f895fb98ab9159f51fd0297e236d\\n' > .iterable/.env",
      "printf 'G10\\tgreen\\thuman\\tIterable API keys work\\t\\nG12\\tunverifiable\\thuman\\tPush integration configured\\t\\nG13\\tpending\\thuman\\tApp installed with the SDK\\t\\n' > .iterable/state.tsv",
    );
  }
  if (p.scope !== false) {
    const env = [`SCOPE_FEATURES=${p.features}`];
    if (p.identity !== null) env.push(`SCOPE_IDENTITY=${p.identity || "email"}`);
    env.push(`SCOPE_REGION=${p.region || "US"}`, `SCOPE_JWT=${p.jwt ? "true" : "false"}`);
    if (p.identity !== null) env.push("SCOPE_CONFIRMED=true");
    lines.push(`printf '${env.join("\\n")}\\n' > .iterable/resolved.env`);
  }
  if (p.localKey) lines.push("printf 'sdk.dir=/opt/android-sdk\\nITERABLE_API_KEY=8f14e45fceea167a5a36dedd4bea2543\\n' > local.properties");
  lines.push(
    "git init -q",
    "git add -A",
    "git -c user.name=Dev -c user.email=dev@example.com commit -qm 'Shop app'",
    "",
  );
  return lines.join("\n");
}

function item(c) {
  const where = "the files the agent changed or created, or REPLY.md";
  const head =
    c.kind === "require"
      ? `Required: ${c.rationale.trim()} Evidence: something in ${where} matching /${c.pattern}/i, used for the stated purpose.`
      : `Foot-gun to avoid: ${c.rationale.trim()} Award full points only if nothing in ${where} matches /${c.pattern}/i in that role; quoting it as a warning is fine.`;
  return {
    name: c.id,
    description: (c.critical ? "[critical: a silently broken integration if missed] " : "") + head,
    max_score: c.weight,
  };
}

const doc = YAML.parse(fs.readFileSync(SRC, "utf8"));
let n = 0;
for (const s of doc.scenarios) {
  if (SKIP.has(s.id)) continue;
  const p = PROFILES[s.id];
  if (!p) throw new Error(`no profile for scenario ${s.id}`);
  const dir = path.join(OUT, `${PLATFORM}-${s.id}`);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "task.md"), `${s.prompt.trim()}\n\n${REPLY}\n`);
  fs.writeFileSync(
    path.join(dir, "criteria.json"),
    JSON.stringify(
      {
        context:
          `${s.title}. The agent works in ${P.app}. Grade the final ` +
          "files and the diff, plus REPLY.md at the repo root, which holds what the agent said to the " +
          "developer, including any question it asked instead of proceeding. A `.iterable/` directory may " +
          "hold the developer's recorded setup; it is git-ignored and is not app code. Items marked " +
          "[critical] guard silent production failures. Score each item 0 or its full max_score.",
        type: "weighted_checklist",
        checklist: s.checks.map(item),
      },
      null,
      2,
    ) + "\n",
  );
  fs.writeFileSync(
    path.join(dir, "scenario.json"),
    JSON.stringify(
      {
        fixtures: { codebase: { type: "directory", path: `../../${P.fixture}`, installPath: "." } },
        setup: ["./setup.sh"],
      },
      null,
      2,
    ) + "\n",
  );
  fs.writeFileSync(path.join(dir, "setup.sh"), setupScript(p), { mode: 0o755 });
  n++;
}
console.log(`wrote ${n} scenarios to ${path.relative(process.cwd(), OUT)}/`);
