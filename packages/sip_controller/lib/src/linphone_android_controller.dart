import 'dart:async';

import 'package:linphone_flutter_plugin/call_state.dart' as lp;
import 'package:linphone_flutter_plugin/linphoneflutterplugin.dart';
import 'package:linphone_flutter_plugin/login_state.dart' as lp;

import 'android_permissions.dart';
import 'models.dart' as app;
import 'sip_controller.dart';

/// Android UDP/RTP via Linphone (same class of stack as Zoiper).
class LinphoneAndroidController implements SipController {
  LinphoneAndroidController() : _plugin = LinphoneFlutterPlugin();

  static const _callId = 'linphone-active';
  static const _waitingCallId = 'linphone-waiting';

  final LinphoneFlutterPlugin _plugin;
  final _registrationController =
      StreamController<app.RegistrationState>.broadcast();
  final _callController = StreamController<app.CallState>.broadcast();
  StreamSubscription<lp.LoginState>? _loginSub;
  StreamSubscription<dynamic>? _callSub;
  bool _muted = false;
  String? _remoteIdentity;
  app.CallStateKind? _primaryKind;

  @override
  Stream<app.RegistrationState> get registrationStates =>
      _registrationController.stream;

  @override
  Stream<app.CallState> get callStates => _callController.stream;

  @override
  Future<void> register(app.SipAccount account) async {
    await ensureAndroidCallPermissions();
    try {
      await _plugin.requestPermissions();
    } catch (_) {
      // Native plugin may still report pending dialog; mic already verified above.
    }
    _loginSub?.cancel();
    _callSub?.cancel();
    _loginSub = _plugin.addLoginListener().listen(_onLoginState);
    _callSub = _plugin.addCallStateDetailedListener().listen((e) {
      if (e.remote != null && e.remote!.isNotEmpty) {
        _remoteIdentity = e.remote;
      }
      _onCallState(e.state);
    });

    _registrationController.add(
      const app.RegistrationState(kind: app.RegistrationStateKind.registering),
    );

    await _plugin.login(
      userName: account.username,
      domain: account.domain,
      password: account.password,
      transport: account.transport.name,
      port: account.port,
    );
  }

  void _onLoginState(lp.LoginState state) {
    switch (state) {
      case lp.LoginState.ok:
        _registrationController.add(
          const app.RegistrationState(
            kind: app.RegistrationStateKind.registered,
          ),
        );
      case lp.LoginState.failed:
        _registrationController.add(
          const app.RegistrationState(
            kind: app.RegistrationStateKind.registrationFailed,
            message: 'Linphone registration failed',
          ),
        );
      case lp.LoginState.progress:
        _registrationController.add(
          const app.RegistrationState(
            kind: app.RegistrationStateKind.registering,
          ),
        );
      case lp.LoginState.cleared:
      case lp.LoginState.none:
        _registrationController.add(
          const app.RegistrationState(
            kind: app.RegistrationStateKind.unregistered,
          ),
        );
    }
  }

  void _onCallState(lp.CallState state) {
    final kind = switch (state) {
      lp.CallState.IncomingReceived => app.CallStateKind.incoming,
      lp.CallState.outgoingInit ||
      lp.CallState.outgoingProgress ||
      lp.CallState.outgoingRinging =>
        app.CallStateKind.outgoing,
      lp.CallState.connected || lp.CallState.streamsRunning =>
        app.CallStateKind.active,
      lp.CallState.paused || lp.CallState.pausedByRemote =>
        app.CallStateKind.held,
      lp.CallState.released => app.CallStateKind.ended,
      lp.CallState.error => app.CallStateKind.failed,
      _ => app.CallStateKind.connecting,
    };
    final isWaiting = kind == app.CallStateKind.incoming &&
        _primaryKind != null &&
        _primaryKind != app.CallStateKind.ended &&
        _primaryKind != app.CallStateKind.failed &&
        _primaryKind != app.CallStateKind.idle;
    final callId = isWaiting ? _waitingCallId : _callId;
    if (!isWaiting) {
      _primaryKind = kind;
    }
    if (kind == app.CallStateKind.ended || kind == app.CallStateKind.failed) {
      if (!isWaiting) {
        _remoteIdentity = null;
        _primaryKind = null;
      }
    }
    if (kind == app.CallStateKind.incoming && !isWaiting) {
      unawaited(
        _plugin.showIncomingNotification(_remoteIdentity ?? 'Unknown'),
      );
    }
    _callController.add(
      app.CallState(
        callId: callId,
        kind: kind,
        remoteIdentity: _remoteIdentity,
      ),
    );
  }

  @override
  Future<void> unregister() async {
    _primaryKind = null;
    _remoteIdentity = null;
    _muted = false;
    try {
      await _plugin.logout();
    } catch (_) {
      await _plugin.removeLoginListener();
      await _plugin.removeCallListener();
    }
    _registrationController.add(
      const app.RegistrationState(kind: app.RegistrationStateKind.unregistered),
    );
  }

  @override
  Future<void> call(String destination) async {
    final number = destination.replaceAll(RegExp(r'[^0-9*#+]'), '');
    _remoteIdentity = number;
    await _plugin.call(number: number);
  }

  @override
  Future<void> answer(String callId) async {
    await _plugin.answercall();
  }

  @override
  Future<void> reject(String callId) async {
    await _plugin.rejectCall();
  }

  @override
  Future<void> hangUp(String callId) async {
    await _plugin.hangUp();
  }

  @override
  Future<void> setMuted(String callId, bool muted) async {
    // toggleMute returns the *resulting* state; only toggle on a mismatch
    // and always trust the native return value over our local guess.
    if (_muted != muted) {
      _muted = await _plugin.toggleMute();
    }
  }

  bool get isMuted => _muted;

  @override
  Future<void> setHeld(String callId, bool held) async {
    await _plugin.setHeld(held);
  }

  @override
  Future<void> sendDtmf(String callId, String digits) async {
    for (final ch in digits.split('')) {
      if (ch.isEmpty) {
        continue;
      }
      await _plugin.sendDtmf(ch);
    }
  }

  @override
  Future<void> startBackgroundService() async {
    await _plugin.startBackgroundService();
  }

  @override
  Future<void> stopBackgroundService() async {
    await _plugin.stopBackgroundService();
  }

  @override
  Future<void> blindTransfer(String callId, String destination) async {
    await _plugin.callTransfer(destination: destination);
  }

  @override
  Future<List<app.AudioRoute>> listAudioRoutes() async {
    try {
      final ids = await _plugin.audioRoutes();
      return ids
          .map((id) => app.AudioRoute(id, _routeLabel(id)))
          .toList(growable: false);
    } catch (_) {
      return const [
        app.AudioRoute('earpiece', 'Earpiece'),
        app.AudioRoute('speaker', 'Speaker'),
      ];
    }
  }

  String _routeLabel(String id) {
    return switch (id) {
      'earpiece' => 'Earpiece',
      'speaker' => 'Speaker',
      'bluetooth' => 'Bluetooth',
      'headphones' => 'Headphones',
      'headset' => 'Headset',
      _ => id,
    };
  }

  @override
  Future<void> setAudioRoute(String routeId) async {
    // Linphone dereferences the current call for routing; skip when idle.
    if (_primaryKind == null ||
        _primaryKind == app.CallStateKind.idle ||
        _primaryKind == app.CallStateKind.ended ||
        _primaryKind == app.CallStateKind.failed) {
      return;
    }
    // Idempotent on/off instead of a blind toggle.
    await _plugin.setSpeaker(routeId == 'speaker');
  }

  @override
  Future<void> dispose() async {
    await _loginSub?.cancel();
    await _callSub?.cancel();
    await unregister();
    await _registrationController.close();
    await _callController.close();
  }
}
