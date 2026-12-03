---
name: review-iterable-integration
description: >-
  Code Review lens for changes that integrate or modify the Iterable mobile
  SDK in an Android (Kotlin/Java), iOS (Swift) or React Native / Expo app:
  flags integration mistakes that compile, pass tests and then fail silently
  in production (missing JWT auth handler, identity set in the wrong place,
  push permission never requested, EU data sent to the US endpoint, URL
  schemes not allowed, API keys committed, faked prerequisites). Use only as
  a lens in a code review run. Not for writing, fixing or debugging an
  integration; that is iterable-android, iterable-ios or
  iterable-react-native.
---

# Review lens: Iterable integration

Every defect this lens looks for builds cleanly. The app launches, the SDK logs
nothing alarming, and the failure shows up weeks later as pushes nobody
received, users merged into the wrong profile, or EU data in a US project. Read
each changed line that touches Iterable as code that will run unobserved.

## Scope

App code that calls or configures the Iterable SDK: `IterableApi`,
`IterableConfig`, `IterableAPI` (iOS), `@iterable/react-native-sdk`,
`@iterable/expo-plugin`, their Gradle / CocoaPods / SPM / npm dependencies,
`AndroidManifest.xml`, entitlements, `app.json` / `app.config.*`, and files
holding Iterable keys. Ignore code that never reaches the SDK.

This lens reads the diff, not a device. Whether a push actually arrived, an
APNs key matches, or the Iterable dashboard is configured is the job of the
`iterable-android-verify` and `iterable-ios-verify` skills; do not report those
as findings.

## What to check

Each rule names the pitfall that documents it. The full write-ups, with the
correct code, ship beside this lens in `iterable-android/PITFALLS.md` (A),
`iterable-ios/PITFALLS.md` (I) and `iterable-react-native/PITFALLS.md` (RN).

**Authentication and identity**
- A JWT-enabled key with no auth handler: no `setAuthHandler` (A1), no
  `IterableAuthDelegate` (I17), no `authHandler` (RN1). Every request 401s
  silently. Flag when the change adds JWT, a `/token` endpoint, or mentions a
  JWT key and no handler is set.
- The auth handler captures an email or user id at creation instead of reading
  the current one when called (A3).
- A JWT is signed on the device, or a signing secret ships in the app (A22).
- `setEmail` / `setUserId` called inside the initialization callback instead
  of from the login / session-restore path wrapped in `onSDKInitialized`
  (A2, A13, A18), or before `IterableAPI` is initialized on iOS (I20). The
  callback runs before the SDK's auth manager is ready: with a JWT key the
  token request fails and spends a retry budget that never resets in the
  process, so every later call fails with `AUTH_TOKEN_MISSING` (blocking).
  Without JWT it is still the wrong place (identity is skipped on a restored
  session that initializes before login), so report it as a finding to fix.
- `setEmail` and `setUserId` both used for the same user (A12).
- Logout leaves the SDK identified: no `setEmail(null)` / `setUserId(null)` /
  `logoutUser` on the app's logout path (A11).
- An identifier guessed from something that is not the app's own signed-in
  identity, such as a license or billing email (A17).

**Push**
- Android 13+ target with no runtime `POST_NOTIFICATIONS` request from an
  Activity (A7, RN3); requesting it from `Application.onCreate` does nothing.
  Bare iOS / RN with nothing that asks for notification permission (RN22).
- `registerForPush()` called explicitly while auto push registration is on
  (A6); `Iterable.registerForPush()` in React Native, which does not exist
  (RN21).
- The app's existing `FirebaseMessagingService` or notification delegate
  replaced rather than forwarded to Iterable (A23, RN15, I23).
- iOS: `UNUserNotificationCenter.current().delegate` not assigned in
  `application(_:didFinishLaunchingWithOptions:)` (I12); a delegate created
  inline and held only by `IterableConfig`, which holds it weakly (I18); a
  SwiftUI app with no `@UIApplicationDelegateAdaptor` (I19); push added with
  no `aps-environment` entitlement (I21).

**Configuration**
- An EU project (anything mentioning `app.eu.iterable.com` or EU data
  residency) with no `IterableDataRegion.EU` / `dataRegion` set before
  initialization (A8, RN2).
- A custom URL scheme handled in the app but missing from
  `setAllowedProtocols` / `allowedProtocols` (A5, I25); a link handler the
  config never sets (A20); a link the SDK and the app both claim (A24, I27).
- `Handler.postDelayed`, `Thread.sleep` or timers used to order SDK calls
  (A4).
- `IterableConfig` mutated after initialization (A14).
- The SDK or `google-services` plugin added to a library module instead of the
  application module (A15).
- React Native code calling native Android or iOS SDK methods, or bridge
  methods `@iterable/react-native-sdk` does not export (RN4, RN5).
- Expo: native `ios/` or `android/` edited by hand while `@iterable/expo-plugin`
  owns them (RN8, RN9), or the two `@iterable/*` packages at versions that do
  not move together (RN10).

**Secrets and prerequisites**
- An Iterable key or JWT secret written into a tracked file, including a
  hardcoded fallback for a missing `local.properties` or env value (A16). The
  defect is the key in source control (it leaks with the repository history
  and cannot be rotated without a release), not the key in the compiled app,
  which is normal for a *mobile* key. A server-side key or JWT signing secret
  in any app file blocks the change; a mobile key in a tracked file is a
  finding to fix before release (blocking if the repository is public).
- A missing prerequisite faked to keep the build green: a placeholder
  `google-services.json`, an invented API key, or the `google-services` plugin
  commented out (A19).

## Threshold

Report a rule only when the change itself introduces or leaves the defect on a
path it touches. Absence is a finding only when the change takes on the
feature: no `POST_NOTIFICATIONS` request matters in a change that adds push,
not in a change to in-app messages. Do not report style, naming or Kotlin /
Swift idiom; other lenses cover those.

## Reporting

- Quote the line (or name the missing call and the file it belongs in), give
  the pitfall reference, and say what fails at runtime: "pushes are dropped
  without an error on Android 13+", not "permission missing".
- SDK internals are not in the repository, so a reviewer cannot re-derive
  them from the diff. When the harm depends on SDK behavior, state the
  mechanism from the pitfall write-up (what the SDK does, and when) as the
  evidence, and cite the pitfall, rather than asserting the outcome.
- Give the fix as the SDK's own call, matching the platform and language of
  the change.
- Severity: a silent production failure (missing auth handler, push
  permission, data region, identity left set on logout, server key or JWT
  secret in the app, faked prerequisite) blocks the change. The rest are
  findings to fix before release.
