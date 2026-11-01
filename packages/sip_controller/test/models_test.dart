import 'package:flutter_test/flutter_test.dart';
import 'package:sip_controller/sip_controller.dart';

void main() {
  test('SipAccount builds URI and defaults to UDP 5060', () {
    const account = SipAccount(
      username: '1001',
      password: 'secret',
      domain: '192.168.1.10',
    );
    expect(account.sipUri, 'sip:1001@192.168.1.10');
    expect(account.transport, SipTransport.udp);
    expect(account.port, 5060);
  });

  test('CallState and RegistrationState store state values', () {
    const reg = RegistrationState(
      kind: RegistrationStateKind.registered,
      message: 'ok',
    );
    expect(reg.kind, RegistrationStateKind.registered);
    expect(reg.message, 'ok');

    const call = CallState(
      callId: 'c1',
      kind: CallStateKind.active,
      remoteIdentity: '1002',
    );
    expect(call.callId, 'c1');
    expect(call.remoteIdentity, '1002');
  });
}
