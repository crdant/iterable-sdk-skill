---
name: review-iterable-react-native
description: >-
  Code Review lens for React Native and Expo JavaScript or TypeScript,
  package.json and app.json / app.config that use @iterable/react-native-sdk
  or @iterable/expo-plugin: flags React Native mistakes that compile and fail
  silently, such as native Android or iOS SDK calls written in JavaScript,
  Iterable.registerForPush (which does not exist), no Android 13+
  notification permission request, a custom scheme missing from
  allowedProtocols, a urlHandler that bounces links, Expo native folders
  edited by hand. Use only as a lens in a code review run, with
  review-iterable-integration, and with review-iterable-android or
  review-iterable-ios for the native folders. Not for writing or fixing an
  integration; that is iterable-react-native.
---

# Review lens: Iterable on React Native and Expo

The React Native rules of an Iterable integration. The JavaScript SDK is a
narrower surface than the native SDKs under it, and Expo owns the native
folders through a config plugin. Every one of these mistakes builds. Read each
changed line that touches `@iterable/*` as code that will run unobserved.

## Scope

JavaScript and TypeScript sources, `package.json`, and Expo `app.json` /
`app.config.*` in an app that uses `@iterable/react-native-sdk` or
`@iterable/expo-plugin`. Native code under `android/` and `ios/` belongs to
`review-iterable-android` and `review-iterable-ios`; platform-neutral rules
(identity model, JWT, data region, keys) to `review-iterable-integration`. Do
not raise those here.

Pitfall write-ups with the correct code: `iterable-react-native/PITFALLS.md`,
referenced below as RN1–RN23.

## What to check

**The JavaScript surface**
- Only APIs exported by `@iterable/react-native-sdk` are called from
  JavaScript. Native Android or iOS SDK calls (`IterableApi.getInstance()`,
  `getInAppManager()`, `IterableAPI`) and invented bridge methods are not
  reachable from JS (RN4).
- No native API taken from a newer native SDK than the one this RN package
  version ships (RN5).
- `Iterable.registerForPush()` does not exist; push registration follows
  identity automatically (RN21).
- In-app display is controlled through `config.inAppHandler` (returning
  `IterableInAppShowResponse.show` or `.skip`) and `Iterable.inAppManager`,
  not by native code.
- Identity is set after `await Iterable.initialize(...)` resolves, not inside
  a guessed timeout. On RN SDK versions before 3.1.0 the iOS promise resolves
  only when the first in-app fetch settles, so a slow resolve is not an init
  failure (RN6).
- `config.authHandler` is set for a JWT-enabled key and fetches the token from
  the app's backend (RN1).
- EU projects set `config.dataRegion = IterableDataRegion.EU` before
  `initialize` (RN2).

**Push**
- A change that adds push requests `POST_NOTIFICATIONS` on Android 13+
  (`PermissionsAndroid.request`), or Android drops every notification (RN3).
- A bare iOS app asks for notification permission somewhere; nothing does by
  default (RN22). In Expo, `requestPermissionsForPushNotifications` defaults to
  `false` in the plugin and must be set to `true` when push is in scope (RN14).
- An app that already had push forwards to Iterable rather than replacing the
  existing handler (RN15).

**Links**
- Every non-`https` scheme the app routes is in `config.allowedProtocols`; the
  native SDKs drop other schemes before `urlHandler` runs (RN23).
- `config.urlHandler` returns `true` for every URL the app owns, and only
  Iterable tracking links (`https`, the tracking domain, an `/a/` path) go to
  `Iterable.handleAppLink`; a falsy return makes the SDK call
  `Linking.openURL` back into the app (RN16).
- `Linking` listeners are wired after `await Iterable.initialize(...)`.
- In Expo, deep links are configured by the app (intent filters, associated
  domains); the Iterable plugin does not add them (RN17).

**Expo**
- Expo apps install both `@iterable/expo-plugin` and
  `@iterable/react-native-sdk`, at versions that move together (RN10).
- The change does not hand-edit `ios/` or `android/` in a managed Expo app:
  `expo prebuild --clean` wipes them (RN8). Native changes go through a config
  plugin, and the Iterable plugin is not combined with native setup done by
  hand (RN9, RN11).
- The integration is not tested in Expo Go, where the SDK cannot run (RN7).

## Threshold

Report a rule only when the change introduces the defect or leaves it on a path
it touches, and absence only when the change takes on the feature. Do not
report JavaScript or TypeScript style.

## Reporting

Quote the line or name the missing call and the file it belongs in, cite the
pitfall, and say what fails at runtime ("the shoprn:// push opens the app on
Home and never reaches urlHandler"). SDK internals are not in the repository:
state the mechanism from the pitfall as the evidence. Give the fix in the
file's language (TypeScript or JavaScript). A call that does not exist, a
dropped notification or link, or wiped native changes blocks the change; the
rest are findings to fix before release.
