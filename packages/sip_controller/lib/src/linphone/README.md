# Linphone native integration

Production builds should swap [SipUaController] for platform Linphone SDK wrappers:

- **Android:** foreground service + full-screen incoming activity; SDK via Gradle AAR.
- **Linux / Windows:** desktop `linphone-sdk` via Dart FFI with explicit `dispose` and thread-safe callbacks.

Pin SDK revision, codecs, and GPL attribution before release. The Dart [SipController] interface stays unchanged.
