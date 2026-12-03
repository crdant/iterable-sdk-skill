---
name: review-iterable-android
description: >-
  Code Review lens for Android code (Kotlin, Java, Gradle, AndroidManifest)
  that calls or configures the Iterable Android SDK, including the android/
  folder of a React Native app: flags Android-specific integration mistakes
  that compile and fail silently, such as notification permission never
  requested on Android 13+, identity set inside the init callback, the
  config passed in the callback slot, a duplicate push registration, a
  replaced FirebaseMessagingService, a custom scheme missing from
  setAllowedProtocols. Use only as a lens in a code review run, with
  review-iterable-integration for the platform-neutral rules. Not for writing
  or fixing an integration; that is iterable-android.
---

# Review lens: Iterable on Android

The Android rules of an Iterable integration: where the SDK is initialized and
how, how push reaches the device on each Android version, and how links come
back into the app. Every one of these compiles. Read each changed line that
touches `com.iterable.iterableapi` as code that will run unobserved.

## Scope

Kotlin and Java sources, Gradle build files, version catalogs and
`AndroidManifest.xml` in an app that uses the Iterable Android SDK, including
the native `android/` folder of a React Native app. Platform-neutral rules
(identity model, JWT, data region, keys, faked prerequisites) belong to
`review-iterable-integration`; do not raise them here. Device delivery is the
job of `iterable-android-verify`, not a finding.

Pitfall write-ups with the correct code: `iterable-android/PITFALLS.md`,
referenced below as A1–A25.

## What to check

**Initialization**
- `IterableApi.initializeInBackground` is called once, from the
  `Application.onCreate` of the module that applies `com.android.application`.
- The config goes in the **4-argument** overload with the callback last. The
  3-argument overload's third parameter is the callback, so a config passed
  there is silently ignored (A18).
- The init callback logs and does nothing else. `setEmail` / `setUserId` run
  from the login and session-restore paths inside
  `IterableApi.onSDKInitialized { }` (A2, A13).
- The whole `IterableConfig` is built before initialization; the builder is
  not changed afterwards (A14).
- No `Handler.postDelayed` or `Thread.sleep` to wait for the SDK. Dependent
  calls go in `setEmail(email, onSuccess, onFailure)` (A4).
- The auth handler reads the current email or token from storage inside the
  lambda on every call (A3).

**Push**
- A change that adds push on an app targeting API 33+ requests
  `POST_NOTIFICATIONS` at runtime from an Activity or user-facing screen.
  Requesting it from `Application.onCreate` does nothing, and without the grant
  Android drops every notification without an error (A7).
- No explicit `registerForPush()` while auto push registration is on, which is
  the default (A6).
- An app that already has a `FirebaseMessagingService` forwards to Iterable
  from it; the change does not replace it or add a second service for
  `com.google.firebase.MESSAGING_EVENT` (A23).
- `setPushIntegrationName` matches the dashboard's push integration; an
  `applicationIdSuffix` without a matching integration breaks registration
  (A9).
- The Iterable and Firebase dependencies and the `google-services` plugin are
  in the application module, not a library module or the root (A15).

**Links and actions**
- Every non-`https` scheme the app's `urlHandler` routes is in
  `setAllowedProtocols`, in the exact case (A5).
- `urlHandler` returns `true` for every scheme and host the app owns, so the
  SDK does not fire an `ACTION_VIEW` back into the app (A24).
- A change that handles `action://` or `itbl://` actions sets
  `customActionHandler` as well as `urlHandler` (A20).
- App Links use the SDK's real names: `getAndTrackDeepLink` and
  `isIterableDeeplink` (A25).

**Other SDK surfaces**
- Embedded messaging is enabled with `setEnableEmbeddedMessaging(true)`, and
  placement IDs come from the dashboard, not invented (A10).
- `CommerceItem` categories and optional fields are passed to the constructor,
  not assigned afterwards; assignment compiles and crashes at runtime (A21).

**Keys in Gradle**
- The API key is read from `local.properties` by loading the file explicitly
  with `Properties()`. `local.properties` is not exposed as Gradle project
  properties, so a `findProperty` / `hasProperty` lookup yields nothing, and a
  literal fallback ships the key in the build file (A16).

## Threshold

Report a rule only when the change introduces the defect or leaves it on a path
it touches, and absence only when the change takes on the feature (no
`POST_NOTIFICATIONS` request matters in a change that adds push). Do not report
Kotlin or Java style.

## Reporting

Quote the line or name the missing call and the file it belongs in, cite the
pitfall, and say what fails at runtime ("pushes are dropped without an error on
Android 13+"). SDK internals are not in the repository: state the mechanism
from the pitfall as the evidence. Give the fix as Kotlin unless the file is
Java. A dropped notification, an ignored config, a broken identity or a
replaced messaging service blocks the change; the rest are findings to fix
before release.
