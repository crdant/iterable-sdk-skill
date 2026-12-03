---
name: review-iterable-ios
description: >-
  Code Review lens for iOS code (Swift, entitlements, Info.plist, Podfile,
  Package.swift, XcodeGen project.yml) that calls or configures Iterable's
  Swift SDK, including the ios/ folder of a React Native app: flags
  iOS-specific integration mistakes that compile and fail silently, such as a
  notification-center delegate assigned late or not at all, delegates
  released because IterableConfig holds them weakly, a SwiftUI app with no
  app-delegate adaptor, a token registered before identity, a missing
  aps-environment entitlement, a custom scheme missing from allowedProtocols.
  Use only as a lens in a code review run, with review-iterable-integration
  for the platform-neutral rules. Not for writing or fixing an integration;
  that is iterable-ios.
---

# Review lens: Iterable on iOS

The iOS rules of an Iterable integration: where the SDK is initialized, who
owns the notification callbacks, how the push token reaches Iterable, and how
links come back into the app. Every one of these compiles. Read each changed
line that touches `IterableSDK` / `IterableAPI` as code that will run
unobserved.

## Scope

Swift sources, `.entitlements`, `Info.plist`, `Podfile`, `Package.swift` and
XcodeGen `project.yml` in an app that uses Iterable's Swift SDK, including the
native `ios/` folder of a React Native app. Platform-neutral rules (identity
model, JWT, data region, keys, faked prerequisites) belong to
`review-iterable-integration`; do not raise them here. Device delivery and
Apple or Iterable dashboard state are the job of `iterable-ios-verify`, not
findings.

Pitfall write-ups with the correct code: `iterable-ios/PITFALLS.md`, referenced
below as I1–I29.

## What to check

**Lifecycle and initialization**
- `IterableAPI.initialize` runs in
  `application(_:didFinishLaunchingWithOptions:)`. A SwiftUI app declares
  `@UIApplicationDelegateAdaptor(AppDelegate.self)` once, in the `App` struct,
  and puts initialization, token forwarding and the notification-center
  delegate there (I19).
- When initialization can be skipped, the app's notification callbacks still
  call Apple's completion handlers directly (I9).
- `urlDelegate`, `customActionDelegate`, `authDelegate` and
  `unknownUserHandler` are weak on `IterableConfig`. A delegate created inline
  (`config.urlDelegate = DeepLinkHandler()`) is released at once; it must be
  held by something that lives as long as the app (I18).
- With a JWT-enabled key, an `IterableAuthDelegate` is strongly held and
  assigned before `initialize` (I17).

**Push**
- `UNUserNotificationCenter.current().delegate` is assigned in
  `didFinishLaunching`, from an object that already exists, and implements both
  `willPresent` and `didReceive`, forwarding to `IterableAppIntegration` (I12).
- When another SDK (Firebase Messaging, another push vendor) owns or swizzles
  the callbacks, the existing delegate forwards to `IterableAppIntegration`
  only when `userInfo["itbl"]` is present, so exactly one path calls the
  completion handler; the change does not assign a second delegate (I23).
- `register(token:)` does nothing until an email or user ID is set. Keep
  `autoPushRegistration` on, or register only after identity is set (I20).
- A change that adds push adds the Push Notifications capability, with
  `CODE_SIGN_ENTITLEMENTS` pointing at an `.entitlements` file that has
  `aps-environment` for every configuration built (I21). XcodeGen projects
  write the capability as a dictionary, not a string (I11).
- Rich push (images, action buttons) needs a Notification Service Extension
  whose class subclasses `ITBNotificationServiceExtension` (I24).
- The app's Bundle ID is the one the Iterable iOS app and its APNs credential
  are configured for; a Debug suffix needs its own setup (I22).

**Links**
- Every non-`https` scheme the app routes is in `config.allowedProtocols`, in
  lowercase, and registered under `CFBundleURLTypes` (I25).
- The URL delegate returns `true` for every URL the app owns, so the SDK does
  not open it back into the app (I27).
- Universal links are handled in the exact `UIApplicationDelegate` /
  scene method signatures Apple calls; a near match is never called (I28).

**Privacy and diagnostics**
- Privacy copy that lists data sent to Iterable includes the identity and the
  SDK-managed device registration and engagement data, not only app-chosen
  fields (I10).
- Push token diagnostics are DEBUG-only and do not use a persistent general
  pasteboard (I5, I6).

## Threshold

Report a rule only when the change introduces the defect or leaves it on a path
it touches, and absence only when the change takes on the feature (no
`aps-environment` matters in a change that adds push). Do not report Swift
style.

## Reporting

Quote the line or name the missing call and the file it belongs in, cite the
pitfall, and say what fails at runtime ("a tap on a push opens the app and is
never tracked or routed"). SDK internals are not in the repository: state the
mechanism from the pitfall as the evidence. Give the fix in Swift. A delegate
that never runs, a token never registered, a missing entitlement or an
unfinished Apple completion handler blocks the change; the rest are findings
to fix before release.
