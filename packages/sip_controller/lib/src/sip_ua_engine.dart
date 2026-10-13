import 'dart:async';

import 'package:sip_ua/sip_ua.dart' as ua;

import 'models.dart' as app;
import 'sip_controller.dart';

/// Cross-platform SIP via sip_ua (TCP/WS + WebRTC). Linphone native replaces this when SDK builds are pinned.
class SipUaController implements SipController {
  SipUaController() : _helper = ua.SIPUAHelper();

  final ua.SIPUAHelper _helper;
  final _registrationController =
      StreamController<app.RegistrationState>.broadcast();
  final _callController = StreamController<app.CallState>.broadcast();
  ua.SipUaHelperListener? _listener;
  app.SipAccount? _account;

  @override
  Stream<app.RegistrationState> get registrationStates =>
      _registrationController.stream;

  @override
  Stream<app.CallState> get callStates => _callController.stream;

  @override
  Future<void> register(app.SipAccount account) async {
    _account = account;
    // Re-registering must not stack listeners (duplicate events).
    if (_listener != null) {
      _helper.removeSipUaHelperListener(_listener!);
    }
    _listener = _Listener(this);
    _helper.addSipUaHelperListener(_listener!);

    final settings = ua.UaSettings();
    settings.uri = account.sipUri;
    settings.authorizationUser = account.username;
    settings.password = account.password;
    settings.displayName = account.displayName ?? account.username;
    settings.userAgent = 'FamilySIP/0.1';
    settings.dtmfMode = ua.DtmfMode.RFC2833;
    settings.register = true;
    settings.host = account.domain;
    settings.port = account.port.toString();
    settings.registrarServer = 'sip:${account.domain}:${account.port}';

    switch (account.transport) {
      case app.SipTransport.udp:
        // sip_ua has no UDP transport; fail loudly instead of silently
        // registering over TCP against a UDP-only PBX.
        throw UnsupportedError(
          'UDP is not supported by the desktop engine; use TCP or TLS, '
          'or the Android app for UDP PBXs.',
        );
      case app.SipTransport.tcp:
        settings.transportType = ua.TransportType.TCP;
      case app.SipTransport.tls:
        settings.transportType = ua.TransportType.WS;
        settings.webSocketUrl = 'wss://${account.domain}:${account.port}/ws';
    }

    _registrationController.add(
      const app.RegistrationState(kind: app.RegistrationStateKind.registering),
    );
    await _helper.start(settings);
  }

  @override
  Future<void> unregister() async {
    _helper.stop();
    _registrationController.add(
      const app.RegistrationState(kind: app.RegistrationStateKind.unregistered),
    );
  }

  @override
  Future<void> call(String destination) async {
    final domain = _account?.domain ?? 'localhost';
    final target = destination.contains('@')
        ? destination
        : 'sip:$destination@$domain';
    await _helper.call(target, voiceOnly: true);
  }

  @override
  Future<void> answer(String callId) async {
    _findCall(callId)?.answer(_helper.buildCallOptions(true));
  }

  @override
  Future<void> reject(String callId) async {
    _findCall(callId)?.hangup();
  }

  @override
  Future<void> hangUp(String callId) async {
    _findCall(callId)?.hangup();
  }

  @override
  Future<void> setMuted(String callId, bool muted) async {
    final call = _findCall(callId);
    if (call == null) {
      return;
    }
    if (muted) {
      call.mute(true, false);
    } else {
      call.unmute(true, false);
    }
  }

  @override
  Future<void> setHeld(String callId, bool held) async {
    final call = _findCall(callId);
    if (call == null) {
      return;
    }
    if (held) {
      call.hold();
    } else {
      call.unhold();
    }
  }

  @override
  Future<void> sendDtmf(String callId, String digits) async {
    final call = _findCall(callId);
    for (final ch in digits.split('')) {
      call?.sendDTMF(ch);
    }
  }

  @override
  Future<void> blindTransfer(String callId, String destination) async {
    final call = _findCall(callId);
    final domain = _account?.domain ?? 'localhost';
    final target = destination.contains('@')
        ? destination
        : 'sip:$destination@$domain';
    call?.refer(target);
  }

  @override
  Future<List<app.AudioRoute>> listAudioRoutes() async {
    return const [
      app.AudioRoute('default', 'Default'),
      app.AudioRoute('speaker', 'Speaker'),
    ];
  }

  @override
  Future<void> setAudioRoute(String routeId) async {}

  @override
  Future<void> startBackgroundService() async {}

  @override
  Future<void> stopBackgroundService() async {}

  @override
  Future<void> dispose() async {
    await unregister();
    if (_listener != null) {
      _helper.removeSipUaHelperListener(_listener!);
    }
    await _registrationController.close();
    await _callController.close();
  }

  ua.Call? _activeCall;

  ua.Call? _findCall(String callId) {
    return _helper.findCall(callId) ?? _activeCall;
  }

  void _onRegistrationStateChanged(ua.RegistrationState state) {
    final s = state.state;
    if (s == null) {
      return;
    }
    switch (s) {
      case ua.RegistrationStateEnum.REGISTERED:
        _registrationController.add(
          const app.RegistrationState(
            kind: app.RegistrationStateKind.registered,
          ),
        );
      case ua.RegistrationStateEnum.REGISTRATION_FAILED:
        _registrationController.add(
          app.RegistrationState(
            kind: app.RegistrationStateKind.registrationFailed,
            message: state.cause?.toString(),
          ),
        );
      case ua.RegistrationStateEnum.UNREGISTERED:
        _registrationController.add(
          const app.RegistrationState(
            kind: app.RegistrationStateKind.unregistered,
          ),
        );
      default:
        _registrationController.add(
          app.RegistrationState(
            kind: app.RegistrationStateKind.registering,
            message: state.cause?.toString(),
          ),
        );
    }
  }

  void _onCallStateChanged(ua.Call call, ua.CallState state) {
    _activeCall = call;
    final remote = call.remote_identity ?? 'unknown';
    final kind = switch (state.state) {
      ua.CallStateEnum.CALL_INITIATION => app.CallStateKind.outgoing,
      ua.CallStateEnum.PROGRESS => app.CallStateKind.connecting,
      ua.CallStateEnum.CONFIRMED => app.CallStateKind.active,
      ua.CallStateEnum.STREAM => app.CallStateKind.active,
      ua.CallStateEnum.HOLD => app.CallStateKind.held,
      ua.CallStateEnum.UNHOLD => app.CallStateKind.active,
      ua.CallStateEnum.ACCEPTED => call.direction == 'incoming'
          ? app.CallStateKind.incoming
          : app.CallStateKind.connecting,
      ua.CallStateEnum.ENDED => app.CallStateKind.ended,
      ua.CallStateEnum.FAILED => app.CallStateKind.failed,
      _ => app.CallStateKind.connecting,
    };
    _callController.add(
      app.CallState(callId: call.id ?? '', kind: kind, remoteIdentity: remote),
    );
  }
}

class _Listener implements ua.SipUaHelperListener {
  _Listener(this._owner);

  final SipUaController _owner;

  @override
  void registrationStateChanged(ua.RegistrationState state) {
    _owner._onRegistrationStateChanged(state);
  }

  @override
  void callStateChanged(ua.Call call, ua.CallState state) {
    _owner._onCallStateChanged(call, state);
  }

  @override
  void transportStateChanged(ua.TransportState state) {}

  @override
  void onNewMessage(ua.SIPMessageRequest msg) {}

  @override
  void onNewNotify(ua.Notify n) {}

  @override
  void onNewReinvite(ua.ReInvite event) {}
}
