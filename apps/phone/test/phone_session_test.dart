import 'dart:async';

import 'package:family_sip_phone/phone_session.dart';
import 'package:family_sip_phone/services/account_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sip_controller/sip_controller.dart';

class FakeSip implements SipController {
  final _reg = StreamController<RegistrationState>.broadcast();
  final _calls = StreamController<CallState>.broadcast();
  String? rejected;
  String? hungUp;
  int registerCount = 0;

  @override
  Stream<RegistrationState> get registrationStates => _reg.stream;

  @override
  Stream<CallState> get callStates => _calls.stream;

  void emitCall(CallState s) => _calls.add(s);

  @override
  Future<void> register(SipAccount account) async => registerCount++;

  @override
  Future<void> unregister() async {}

  @override
  Future<void> call(String destination) async {}

  @override
  Future<void> answer(String callId) async {}

  @override
  Future<void> reject(String callId) async => rejected = callId;

  @override
  Future<void> hangUp(String callId) async => hungUp = callId;

  @override
  Future<void> setMuted(String callId, bool muted) async {}

  @override
  Future<void> setHeld(String callId, bool held) async {}

  @override
  Future<void> sendDtmf(String callId, String digits) async {}

  @override
  Future<void> blindTransfer(String callId, String destination) async {}

  @override
  Future<List<AudioRoute>> listAudioRoutes() async => const [];

  @override
  Future<void> setAudioRoute(String routeId) async {}

  @override
  Future<void> startBackgroundService() async {}

  @override
  Future<void> stopBackgroundService() async {}

  @override
  Future<void> dispose() async {}
}

class MemoryStorage extends AccountStorage {
  StoredAccount? saved;

  @override
  Future<void> save(StoredAccount account) async => saved = account;

  @override
  Future<void> clear() async => saved = null;
}

void main() {
  test('second incoming call becomes the waiting call', () async {
    final fake = FakeSip();
    final session = PhoneSession(controller: fake);
    session.bind();

    fake.emitCall(
      const CallState(callId: 'a', kind: CallStateKind.active, remoteIdentity: '1001'),
    );
    await Future<void>.delayed(Duration.zero);
    expect(session.activeCall?.callId, 'a');

    fake.emitCall(
      const CallState(callId: 'b', kind: CallStateKind.incoming, remoteIdentity: '1002'),
    );
    await Future<void>.delayed(Duration.zero);
    expect(session.waitingCall?.callId, 'b');
    expect(session.activeCall?.callId, 'a');

    fake.emitCall(const CallState(callId: 'b', kind: CallStateKind.ended));
    await Future<void>.delayed(Duration.zero);
    expect(session.waitingCall, isNull);
    expect(session.activeCall?.callId, 'a');
  });

  test('bind is idempotent', () async {
    final fake = FakeSip();
    final session = PhoneSession(controller: fake);
    session.bind();
    session.bind();
    var notifications = 0;
    session.addListener(() => notifications++);
    fake.emitCall(
      const CallState(callId: 'a', kind: CallStateKind.outgoing),
    );
    await Future<void>.delayed(Duration.zero);
    expect(notifications, 1);
  });

  test('login only publishes account after register starts', () async {
    final fake = FakeSip();
    final session = PhoneSession(controller: fake, storage: MemoryStorage());
    await session.loginSip(
      const StoredAccount(
        sip: SipAccount(
          username: '1001',
          password: 'secret',
          domain: '127.0.0.1',
        ),
      ),
    );
    expect(fake.registerCount, 1);
    expect(session.account, isNotNull);
  });

  test('logout clears stored credentials and resets session state', () async {
    final fake = FakeSip();
    final storage = MemoryStorage();
    final session = PhoneSession(controller: fake, storage: storage);
    session.bind();
    await session.loginSip(
      const StoredAccount(
        sip: SipAccount(
          username: '1001',
          password: 'secret',
          domain: '127.0.0.1',
        ),
      ),
    );
    session.setHouseMode('dinner');
    expect(storage.saved, isNotNull);

    await session.logout();
    expect(session.account, isNull);
    expect(session.houseMode, 'normal');
    expect(session.regKind, RegistrationStateKind.unregistered);
    expect(storage.saved, isNull);
  });

  test('reregister re-invokes sip.register with stored account', () async {
    final fake = FakeSip();
    final session = PhoneSession(controller: fake, storage: MemoryStorage());
    await session.loginSip(
      const StoredAccount(
        sip: SipAccount(
          username: '1001',
          password: 'secret',
          domain: '127.0.0.1',
        ),
      ),
    );
    await session.reregister();
    expect(fake.registerCount, 2);
    expect(session.regKind, RegistrationStateKind.registering);
  });
}
