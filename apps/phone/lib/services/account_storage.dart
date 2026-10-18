import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:sip_controller/sip_controller.dart';

enum LoginProfile { family, external }

class StoredAccount {
  const StoredAccount({
    required this.sip,
    this.calldBaseUrl,
    this.calldToken,
    this.calldUsername,
    this.calldPassword,
    this.profile = LoginProfile.external,
    this.extensionId,
    this.userRole,
  });

  final SipAccount sip;
  final String? calldBaseUrl;
  final String? calldToken;
  final String? calldUsername;
  final String? calldPassword;
  final LoginProfile profile;
  final String? extensionId;
  final String? userRole;

  StoredAccount copyWith({
    SipAccount? sip,
    String? calldBaseUrl,
    String? calldToken,
    String? calldUsername,
    String? calldPassword,
    LoginProfile? profile,
    String? extensionId,
    String? userRole,
  }) {
    return StoredAccount(
      sip: sip ?? this.sip,
      calldBaseUrl: calldBaseUrl ?? this.calldBaseUrl,
      calldToken: calldToken ?? this.calldToken,
      calldUsername: calldUsername ?? this.calldUsername,
      calldPassword: calldPassword ?? this.calldPassword,
      profile: profile ?? this.profile,
      extensionId: extensionId ?? this.extensionId,
      userRole: userRole ?? this.userRole,
    );
  }
}

class AccountStorage {
  AccountStorage({FlutterSecureStorage? storage})
      : _storage = storage ?? const FlutterSecureStorage();

  final FlutterSecureStorage _storage;
  static const _keyAccount = 'account_json_v2';
  static const _keySecrets = 'account_secrets_v1';
  static const _keyPrefs = 'login_prefs_v1';

  Future<void> save(StoredAccount account) async {
    final map = {
      'profile': account.profile.name,
      'username': account.sip.username,
      'domain': account.sip.domain,
      'port': account.sip.port,
      'transport': account.sip.transport.name,
      'display_name': account.sip.displayName,
      'calld_base_url': account.calldBaseUrl,
      'calld_username': account.calldUsername,
      'extension_id': account.extensionId,
      'user_role': account.userRole,
    };
    final secrets = {
      'sip_password': account.sip.password,
      'calld_token': account.calldToken,
      'calld_password': account.calldPassword,
    };
    await _storage.write(key: _keyAccount, value: jsonEncode(map));
    await _storage.write(key: _keySecrets, value: jsonEncode(secrets));
  }

  Future<void> savePrefs({
    required LoginProfile profile,
    required String calldUrl,
    required String calldUser,
    required String sipServer,
    required String sipPort,
    required SipTransport transport,
  }) async {
    await _storage.write(
      key: _keyPrefs,
      value: jsonEncode({
        'profile': profile.name,
        'calld_url': calldUrl,
        'calld_user': calldUser,
        'sip_server': sipServer,
        'sip_port': sipPort,
        'transport': transport.name,
      }),
    );
  }

  Future<Map<String, String>?> loadPrefs() async {
    final raw = await _storage.read(key: _keyPrefs);
    if (raw == null) {
      return null;
    }
    final map = jsonDecode(raw) as Map<String, dynamic>;
    return map.map((k, v) => MapEntry(k, v?.toString() ?? ''));
  }

  Future<void> clear() async {
    await _storage.delete(key: _keyAccount);
    await _storage.delete(key: _keySecrets);
  }

  Future<StoredAccount?> load() async {
    try {
      return await _load();
    } catch (_) {
      // Corrupt or legacy payload: treat as signed out, don't crash.
      return null;
    }
  }

  Future<StoredAccount?> _load() async {
    final raw = await _storage.read(key: _keyAccount);
    if (raw == null) {
      return null;
    }
    final map = jsonDecode(raw) as Map<String, dynamic>;
    final secretsRaw = await _storage.read(key: _keySecrets);
    final secrets = secretsRaw == null
        ? <String, dynamic>{}
        : jsonDecode(secretsRaw) as Map<String, dynamic>;
    final password = (secrets['sip_password'] ?? map['password']) as String?;
    if (password == null || password.isEmpty) {
      return null;
    }
    final transport = SipTransport.values.firstWhere(
      (t) => t.name == map['transport'],
      orElse: () => SipTransport.udp,
    );
    final profile = LoginProfile.values.firstWhere(
      (p) => p.name == map['profile'],
      orElse: () => LoginProfile.external,
    );
    final sip = SipAccount(
      username: map['username'] as String,
      password: password,
      domain: map['domain'] as String,
      port: (map['port'] as num?)?.toInt() ?? 5060,
      transport: transport,
      displayName: map['display_name'] as String?,
    );
    return StoredAccount(
      sip: sip,
      calldBaseUrl: map['calld_base_url'] as String?,
      calldToken: (secrets['calld_token'] ?? map['calld_token']) as String?,
      calldUsername: map['calld_username'] as String?,
      calldPassword: secrets['calld_password'] as String?,
      profile: profile,
      extensionId: map['extension_id'] as String?,
      userRole: map['user_role'] as String?,
    );
  }

  Future<StoredAccount?> loadDevFixture() async {
    if (!kDebugMode) {
      return null;
    }
    final paths = [
      'config/dev_account.json',
      'apps/phone/config/dev_account.json',
    ];
    for (final path in paths) {
      final file = File(path);
      if (!file.existsSync()) {
        continue;
      }
      final Map<String, dynamic> map;
      try {
        map = jsonDecode(await file.readAsString()) as Map<String, dynamic>;
      } catch (_) {
        continue;
      }
      final transport = SipTransport.values.firstWhere(
        (t) => t.name == map['transport'],
        orElse: () => SipTransport.udp,
      );
      final profileName = map['profile'] as String? ?? 'external';
      final profile = LoginProfile.values.firstWhere(
        (p) => p.name == profileName,
        orElse: () => LoginProfile.external,
      );
      return StoredAccount(
        sip: SipAccount(
          username: map['username'] as String,
          password: map['password'] as String,
          domain: map['domain'] as String,
          port: (map['port'] as num?)?.toInt() ?? 5060,
          transport: transport,
          displayName: map['display_name'] as String?,
        ),
        calldBaseUrl: map['calld_base_url'] as String?,
        profile: profile,
      );
    }
    return null;
  }
}
