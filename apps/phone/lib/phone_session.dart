import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:sip_controller/sip_controller.dart';

import 'services/account_storage.dart';
import 'services/calld_client.dart';
import 'services/calld_events.dart';

class PhoneSession extends ChangeNotifier {
  PhoneSession({
    SipController? controller,
    AccountStorage? storage,
  })  : sip = controller ?? createSipController(),
        storage = storage ?? AccountStorage();

  final SipController sip;
  final AccountStorage storage;

  RegistrationStateKind regKind = RegistrationStateKind.idle;
  bool restoring = false;
  String? statusMessage;
  String houseMode = 'normal';
  CallState? activeCall;
  CallState? waitingCall;
  String? lastDialed;
  StoredAccount? account;
  CalldClient? calld;
  CalldEventsService? calldEvents;

  StreamSubscription<RegistrationState>? _regSub;
  StreamSubscription<CallState>? _callSub;
  bool _bound = false;
  bool _loggingIn = false;

  void bind() {
    if (_bound) {
      return;
    }
    _bound = true;
    _regSub = sip.registrationStates.listen((s) {
      regKind = s.kind;
      if (s.kind == RegistrationStateKind.registered) {
        // Keep-alive service disabled: Linphone's CoreService doesn't
        // call startForeground(), so starting it crashes on Android 14.
        // _startBackground();
      }
      // Don't stop the foreground service on registration flaps: a
      // stop/start cycle can trip Android's foreground-service timeout
      // and kill the process. It's stopped on logout/dispose instead.
      notifyListeners();
    });
    _callSub = sip.callStates.listen((s) {
      if (s.kind == CallStateKind.incoming &&
          activeCall != null &&
          activeCall!.kind != CallStateKind.ended &&
          activeCall!.kind != CallStateKind.failed) {
        waitingCall = s;
        return;
      }
      if (s.kind == CallStateKind.ended || s.kind == CallStateKind.failed) {
        if (waitingCall?.callId == s.callId) {
          waitingCall = null;
        } else {
          activeCall = null;
          waitingCall = null;
        }
      } else {
        if (waitingCall?.callId == s.callId) {
          waitingCall = s;
        } else {
          activeCall = s;
        }
      }
      notifyListeners();
    });
  }

  void setRestoring(bool value) {
    restoring = value;
    notifyListeners();
  }

  void setHouseMode(String mode) {
    houseMode = mode;
    notifyListeners();
  }

  @override
  Future<void> dispose() async {
    // Cancel subscriptions and tear down engines *before* disposing the
    // notifier, and never notify afterwards.
    await calldEvents?.disconnect();
    await _regSub?.cancel();
    await _callSub?.cancel();
    try {
      await sip.stopBackgroundService();
    } catch (_) {}
    try {
      await sip.dispose();
    } catch (_) {}
    try {
      await calld?.logout();
    } catch (_) {}
    super.dispose();
  }

  Future<void> loginSip(StoredAccount stored) async {
    if (_loggingIn) {
      return;
    }
    _loggingIn = true;
    try {
      await _loginSip(stored);
    } finally {
      _loggingIn = false;
    }
  }

  Future<void> _loginSip(StoredAccount stored) async {
    // Only publish the account after SIP registration has been started;
    // a failure here throws to the caller instead of faking a login.
    await sip.register(stored.sip);
    account = stored;
    await storage.save(stored);
    if (stored.calldBaseUrl != null && stored.calldBaseUrl!.isNotEmpty) {
      calld = CalldClient(
        baseUrl: stored.calldBaseUrl!,
        token: stored.calldToken,
      );
      if (stored.calldToken != null) {
        try {
          await calld!.fetchMe();
          account = stored.copyWith(userRole: calld!.user?.role);
          await storage.save(account!);
        } catch (_) {
          final refreshed = await _refreshCalld(stored);
          if (!refreshed) {
            calld = null;
          }
        }
      }
      if (calld != null) {
        calldEvents = CalldEventsService(calld!);
        calldEvents!.addListener(_onCalldEvent);
        await calldEvents!.connect();
      }
    }
    unawaited(_loadHouse());
    notifyListeners();
  }

  void _onCalldEvent(Map<String, dynamic> event) {
    if (event['type'] == 'house_mode') {
      final mode = event['mode'] as String?;
      if (mode != null && mode != houseMode) {
        houseMode = mode;
        notifyListeners();
      }
    }
  }

  Future<void> _loadHouse() async {
    final client = calld;
    if (client == null) {
      return;
    }
    try {
      final house = await client.fetchHouse();
      houseMode = house.mode;
      notifyListeners();
    } catch (_) {}
  }

  /// Re-register with the stored SIP credentials (e.g. after a network
  /// change or a registration failure). Safe to call repeatedly.
  Future<void> reregister() async {
    final acc = account;
    if (acc == null) {
      return;
    }
    regKind = RegistrationStateKind.registering;
    notifyListeners();
    await sip.register(acc.sip);
  }

  Future<bool> _refreshCalld(StoredAccount stored) async {
    final user = stored.calldUsername;
    final pass = stored.calldPassword;
    final base = stored.calldBaseUrl;
    if (user == null || pass == null || base == null || pass.isEmpty) {
      return false;
    }
    try {
      final client = CalldClient(baseUrl: base);
      final me = await client.login(user, pass);
      account = stored.copyWith(
        calldToken: client.token,
        userRole: me.role,
        extensionId: me.extensionId ?? stored.extensionId,
      );
      calld = client;
      await storage.save(account!);
      return true;
    } catch (_) {
      return false;
    }
  }

  Future<void> logout() async {
    // Every cleanup step runs even if an earlier one fails.
    try {
      await calldEvents?.disconnect();
    } catch (_) {}
    calldEvents = null;
    try {
      await sip.unregister();
    } catch (_) {}
    try {
      await sip.stopBackgroundService();
    } catch (_) {}
    try {
      await storage.clear();
    } catch (_) {}
    try {
      await calld?.logout();
    } catch (_) {}
    account = null;
    calld = null;
    regKind = RegistrationStateKind.unregistered;
    activeCall = null;
    waitingCall = null;
    houseMode = 'normal';
    notifyListeners();
  }
}
