---
name: review-iterable-integration
description: >-
  Code Review lens for any change that touches the Iterable mobile SDK, on any
  platform: checks it against how Iterable works (who the user is, how
  requests authenticate, which data center they go to, which keys belong where,
  how links and messages reach the app) and flags mistakes that compile and
  then fail silently in production. Pair it with review-iterable-android,
  review-iterable-ios or review-iterable-react-native for platform rules. Use
  only as a lens in a code review run. Not for writing, fixing or debugging an
  integration; that is iterable-android, iterable-ios or iterable-react-native.
---

# Review lens: Iterable integration

Iterable turns what a user does in the app into messages: the SDK attaches
events and profile updates to one identified user, in one project, in one data
center, and delivers push, in-app and embedded messages back to that user. A
mistake in any of those links does not fail a build. It shows up later as
pushes nobody received, events on the wrong profile, or EU data in a US
project. Read each changed line that touches Iterable as code that will run
unobserved.

## Scope

App code, build files and configuration that call or configure the Iterable
SDK on Android, iOS or React Native / Expo. This lens holds the rules that are
the same on every platform. The platform lenses hold the platform rules:
`review-iterable-android`, `review-iterable-ios`, `review-iterable-react-native`.
Do not raise a platform rule here.

This lens reads the diff, not a device. Whether a push actually arrived, an
APNs key matches, or the Iterable dashboard is configured is the job of the
`iterable-android-verify` and `iterable-ios-verify` skills; do not report those
as findings.

## How Iterable works, and what to check

The full write-ups, with correct code per platform, ship beside this lens:
`iterable-android/PITFALLS.md` (A), `iterable-ios/PITFALLS.md` (I) and
`iterable-react-native/PITFALLS.md` (RN).

**One identified user.** Everything the SDK sends is attached to the current
email or user ID.
- The identity comes from the app's own signed-in account. Flag an identifier
  taken from something else, such as a license, billing or support email (A17).
- One identifier type per user: `setEmail` and `setUserId` are not both used
  for the same person (A12).
- Logout clears the SDK identity (`setEmail(null)` / `setUserId(null)` /
  `logout`). Without it, pushes and events keep going to the previous user
  (A11).
- Identity is set after the SDK is ready, from the login and session-restore
  paths, not from inside the initialization callback (A2, I20). With a
  JWT-enabled key the early call breaks every later request with
  `AUTH_TOKEN_MISSING`.

**Authenticated requests.** A JWT-enabled API key rejects every request
without a token.
- A change that uses a JWT-enabled key, a `/token` endpoint or a JWT secret
  sets an auth handler (A1, I17, RN1), and the handler reads the current user
  when called rather than capturing one at creation (A3).
- The JWT is fetched from the app's backend. It is never signed on the device,
  and the signing secret never ships in the app (A22).

**One project, one data center.** EU projects (`app.eu.iterable.com`, EU data
residency) must set the EU data region on the config before initialization;
otherwise the SDK sends EU users' data to the US endpoint (A8, RN2).

**Keys in the right place.**
- Only the *mobile* API key belongs in the app. A server-side key or JWT
  signing secret in any app file blocks the change.
- Keys stay out of source control: no key literal in a tracked file and no
  hardcoded fallback for a missing env or properties value (A16). A mobile key
  in the compiled app is normal; in the repository it leaks with the history
  and cannot be rotated without a release.

**Messages and links back into the app.**
- Any link scheme other than `https` (the app's own `myapp://`, `http`) is
  listed in the config's allowed protocols, or the SDK drops the link before the
  app's URL handler runs (A5, I25, RN23).
- The app's URL handler answers "handled" for every URL the app owns, and only
  Iterable tracking links go back to the SDK; otherwise a link bounces between
  the SDK and the app (A24, I27, RN16).

**Prerequisites are real.** A missing `google-services.json`, API key, APNs key
or push integration is never faked to keep a build green: no placeholder file,
no invented key, no build plugin commented out (A19).

## Threshold

Report a rule only when the change itself introduces or leaves the defect on a
path it touches. Absence is a finding only when the change takes on the
feature: no allowed protocol matters in a change that adds custom-scheme links,
not in a change to event tracking. Do not report style or naming.

## Reporting

- Quote the line (or name the missing call and the file it belongs in), give
  the pitfall reference, and say what fails at runtime: "events from the next
  user land on the previous user's profile", not "logout incomplete".
- SDK internals are not in the repository, so a reviewer cannot re-derive
  them from the diff. When the harm depends on SDK behavior, state the
  mechanism from the pitfall write-up as the evidence and cite the pitfall.
- Give the fix as the SDK's own call, in the platform and language of the
  change.
- Severity: a silent production failure (missing auth handler, wrong data
  region, identity left set on logout, server key or JWT secret in the app,
  faked prerequisite) blocks the change. The rest are findings to fix before
  release.
