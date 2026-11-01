import 'package:family_sip_phone/services/calld_client.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('CalldUserDto parses admin and member roles', () {
    final admin = CalldUserDto.fromJson({
      'id': 'u1',
      'username': 'admin',
      'role': 'admin',
      'extension_id': null,
    });
    expect(admin.isAdmin, isTrue);
    expect(admin.extensionId, isNull);

    final member = CalldUserDto.fromJson({
      'id': 'u2',
      'username': 'alex',
      'role': 'member',
      'extension_id': '1002',
    });
    expect(member.isAdmin, isFalse);
    expect(member.extensionId, '1002');
  });

  test('ExtensionDto and HouseStateDto apply defaults safely', () {
    final ext = ExtensionDto.fromJson({
      'id': '1001',
      'display_name': 'Kitchen',
      'status': 'active',
    });
    expect(ext.householdRole, 'parent');

    final house = HouseStateDto.fromJson({});
    expect(house.mode, 'normal');
    expect(house.awayDestination, isNull);
  });

  test('CallHistoryDto, PresenceDto, and SipCredentialsDto parse fields', () {
    final record = CallHistoryDto.fromJson({
      'caller': '1001',
      'callee': '1002',
      'disposition': 'answered',
      'started_at': '2026-10-30T10:00:00Z',
      'duration_secs': 42,
    });
    expect(record.durationSecs, 42);

    final presence = PresenceDto.fromJson({
      'extension_id': '1002',
      'registered': true,
    });
    expect(presence.registered, isTrue);

    final creds = SipCredentialsDto.fromJson({
      'extension_id': '1001',
      'password': 'secret',
      'domain': '192.168.1.10',
      'port': 5060,
      'transport': 'udp',
    });
    expect(creds.port, 5060);
    expect(creds.transport, 'udp');
  });
}
