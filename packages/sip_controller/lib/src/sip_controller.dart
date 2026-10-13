import 'models.dart';

/// UI-facing SIP API. Implementations must not leak native engine types.
abstract interface class SipController {
  Stream<RegistrationState> get registrationStates;

  Stream<CallState> get callStates;

  Future<void> register(SipAccount account);

  Future<void> unregister();

  Future<void> call(String destination);

  Future<void> answer(String callId);

  Future<void> reject(String callId);

  Future<void> hangUp(String callId);

  Future<void> setMuted(String callId, bool muted);

  Future<void> setHeld(String callId, bool held);

  Future<void> sendDtmf(String callId, String digits);

  /// Blind transfer (REFER) when supported by the engine.
  Future<void> blindTransfer(String callId, String destination);

  Future<List<AudioRoute>> listAudioRoutes();

  Future<void> setAudioRoute(String routeId);

  /// Android: keep Linphone core alive (foreground service).
  Future<void> startBackgroundService();

  Future<void> stopBackgroundService();

  Future<void> dispose();
}
