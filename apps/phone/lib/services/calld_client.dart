import 'dart:convert';
import 'dart:io';

import 'package:http/http.dart' as http;
import 'package:web_socket_channel/io.dart';
import 'package:web_socket_channel/web_socket_channel.dart';

class CalldClient {
  CalldClient({required this.baseUrl, this.token});

  final String baseUrl;
  String? token;
  CalldUserDto? user;

  Uri _uri(String path) {
    final base = baseUrl.endsWith('/') ? baseUrl.substring(0, baseUrl.length - 1) : baseUrl;
    return Uri.parse('$base$path');
  }

  Map<String, String> _headers() => {
        if (token != null) 'Authorization': 'Bearer $token',
        'Content-Type': 'application/json',
      };

  Future<CalldUserDto> login(String username, String password) async {
    final resp = await http
        .post(
          _uri('/api/v1/auth/login'),
          headers: {'Content-Type': 'application/json'},
          body: jsonEncode({'username': username, 'password': password}),
        )
        .timeout(const Duration(seconds: 10));
    if (resp.statusCode != 200) {
      throw CalldException('login failed: ${resp.statusCode}');
    }
    final body = jsonDecode(resp.body) as Map<String, dynamic>;
    token = body['token'] as String;
    user = CalldUserDto.fromJson(body['user'] as Map<String, dynamic>);
    return user!;
  }

  Future<CalldUserDto> fetchMe() async {
    final resp = await http
        .get(_uri('/api/v1/me'), headers: _headers())
        .timeout(const Duration(seconds: 10));
    if (resp.statusCode != 200) {
      throw CalldException('me: ${resp.statusCode}');
    }
    user = CalldUserDto.fromJson(
      jsonDecode(resp.body) as Map<String, dynamic>,
    );
    return user!;
  }

  Future<void> logout() async {
    if (token == null) {
      return;
    }
    await http.post(_uri('/api/v1/auth/logout'), headers: _headers());
    token = null;
    user = null;
  }

  Future<SipCredentialsDto> fetchExtensionCredentials(String extensionId) async {
    final resp = await http.get(
      _uri('/api/v1/extensions/$extensionId/credentials'),
      headers: _headers(),
    );
    if (resp.statusCode != 200) {
      throw CalldException('credentials: ${resp.statusCode}');
    }
    return SipCredentialsDto.fromJson(
      jsonDecode(resp.body) as Map<String, dynamic>,
    );
  }

  Future<List<ExtensionDto>> fetchExtensions() async {
    final resp = await http.get(_uri('/api/v1/extensions'), headers: _headers());
    if (resp.statusCode != 200) {
      throw CalldException('extensions: ${resp.statusCode}');
    }
    final list = jsonDecode(resp.body) as List<dynamic>;
    return list
        .map((e) => ExtensionDto.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<String> createExtension({
    required String id,
    required String displayName,
    String? ownerUsername,
  }) async {
    final resp = await http.post(
      _uri('/api/v1/extensions'),
      headers: _headers(),
      body: jsonEncode({
        'id': id,
        'display_name': displayName,
        if (ownerUsername != null) 'owner_username': ownerUsername,
      }),
    );
    if (resp.statusCode != 200) {
      throw CalldException('create extension: ${resp.statusCode} ${resp.body}');
    }
    final body = jsonDecode(resp.body) as Map<String, dynamic>;
    return body['sip_secret'] as String? ?? '';
  }

  Future<void> disableExtension(String id) async {
    final resp = await http.post(
      _uri('/api/v1/extensions/$id/disable'),
      headers: _headers(),
    );
    if (resp.statusCode != 204) {
      throw CalldException('disable: ${resp.statusCode}');
    }
  }

  Future<void> enableExtension(String id) async {
    final resp = await http.post(
      _uri('/api/v1/extensions/$id/enable'),
      headers: _headers(),
    );
    if (resp.statusCode != 204) {
      throw CalldException('enable: ${resp.statusCode}');
    }
  }

  Future<void> createMember({
    required String username,
    required String password,
    String? extensionId,
  }) async {
    final resp = await http.post(
      _uri('/api/v1/users'),
      headers: _headers(),
      body: jsonEncode({
        'username': username,
        'password': password,
        if (extensionId != null) 'extension_id': extensionId,
      }),
    );
    if (resp.statusCode != 200) {
      throw CalldException('create member: ${resp.statusCode}');
    }
  }

  Future<RecordingPolicyDto> fetchRecordingPolicy() async {
    final resp = await http.get(
      _uri('/api/v1/recording/policy'),
      headers: _headers(),
    );
    if (resp.statusCode != 200) {
      throw CalldException('recording policy: ${resp.statusCode}');
    }
    return RecordingPolicyDto.fromJson(
      jsonDecode(resp.body) as Map<String, dynamic>,
    );
  }

  Future<void> setRecordingPolicy({required bool enabled, int? retentionDays}) async {
    final resp = await http.post(
      _uri('/api/v1/recording/policy'),
      headers: _headers(),
      body: jsonEncode({
        'enabled': enabled,
        if (retentionDays != null) 'retention_days': retentionDays,
      }),
    );
    if (resp.statusCode != 204) {
      throw CalldException('set recording: ${resp.statusCode}');
    }
  }

  Future<List<ContactDto>> fetchContacts() async {
    final resp = await http.get(_uri('/api/v1/contacts'), headers: _headers());
    if (resp.statusCode != 200) {
      throw CalldException('contacts: ${resp.statusCode}');
    }
    final list = jsonDecode(resp.body) as List<dynamic>;
    return list
        .map((e) => ContactDto.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<List<CallHistoryDto>> fetchHistory() async {
    final resp = await http.get(
      _uri('/api/v1/calls/history?limit=50'),
      headers: _headers(),
    );
    if (resp.statusCode != 200) {
      throw CalldException('history: ${resp.statusCode}');
    }
    final list = jsonDecode(resp.body) as List<dynamic>;
    return list
        .map((e) => CallHistoryDto.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<List<PresenceDto>> fetchPresence() async {
    final resp = await http.get(_uri('/api/v1/presence'), headers: _headers());
    if (resp.statusCode != 200) {
      throw CalldException('presence: ${resp.statusCode}');
    }
    final list = jsonDecode(resp.body) as List<dynamic>;
    return list
        .map((e) => PresenceDto.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  void _expect204(http.Response resp, String what) {
    if (resp.statusCode != 204) {
      throw CalldException('$what failed: ${resp.statusCode} ${resp.body}');
    }
  }

  Future<void> setDnd(bool enabled) async {
    final resp = await http.post(
      _uri('/api/v1/me/dnd'),
      headers: _headers(),
      body: jsonEncode({'enabled': enabled}),
    );
    _expect204(resp, 'Do not disturb');
  }

  Future<void> setForward(String mode, String? destination) async {
    final resp = await http.post(
      _uri('/api/v1/me/forward'),
      headers: _headers(),
      body: jsonEncode({'mode': mode, 'destination': destination}),
    );
    _expect204(resp, 'Forwarding');
  }

  Future<Map<String, dynamic>> fetchMeState() async {
    final resp = await http.get(_uri('/api/v1/me/state'), headers: _headers());
    if (resp.statusCode != 200) {
      throw CalldException('my state: ${resp.statusCode}');
    }
    return jsonDecode(resp.body) as Map<String, dynamic>;
  }

  Future<void> createContact(String name, String extensionId) async {
    final resp = await http.post(
      _uri('/api/v1/contacts'),
      headers: _headers(),
      body: jsonEncode({'name': name, 'extension_id': extensionId}),
    );
    if (resp.statusCode != 201 && resp.statusCode != 200) {
      throw CalldException('create contact: ${resp.statusCode} ${resp.body}');
    }
  }

  Future<void> deleteContact(String id) async {
    final resp = await http.delete(_uri('/api/v1/contacts/$id'), headers: _headers());
    _expect204(resp, 'Delete contact');
  }

  Future<List<CalldUserDto>> fetchUsers() async {
    final resp = await http.get(_uri('/api/v1/users'), headers: _headers());
    if (resp.statusCode != 200) {
      throw CalldException('users: ${resp.statusCode}');
    }
    final list = jsonDecode(resp.body) as List<dynamic>;
    return list
        .map((e) => CalldUserDto.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<void> deleteUser(String id) async {
    final resp = await http.delete(_uri('/api/v1/users/$id'), headers: _headers());
    _expect204(resp, 'Delete user');
  }

  Future<void> deleteExtension(String id) async {
    final resp = await http.delete(_uri('/api/v1/extensions/$id'), headers: _headers());
    _expect204(resp, 'Delete extension');
  }

  Future<void> changePassword(String current, String next) async {
    final resp = await http.post(
      _uri('/api/v1/me/password'),
      headers: _headers(),
      body: jsonEncode({'current_password': current, 'new_password': next}),
    );
    _expect204(resp, 'Change password');
  }

  Future<HouseStateDto> fetchHouse() async {
    final resp = await http.get(_uri('/api/v1/house'), headers: _headers());
    if (resp.statusCode != 200) {
      throw CalldException('house: ${resp.statusCode}');
    }
    return HouseStateDto.fromJson(jsonDecode(resp.body) as Map<String, dynamic>);
  }

  Future<void> setHouseMode(String mode, {String? awayDestination}) async {
    final resp = await http.post(
      _uri('/api/v1/house'),
      headers: _headers(),
      body: jsonEncode({
        'mode': mode,
        if (awayDestination != null) 'away_destination': awayDestination,
      }),
    );
    if (resp.statusCode != 204) {
      throw CalldException('house mode: ${resp.statusCode} ${resp.body}');
    }
  }

  Future<void> setHouseholdRole(String extensionId, String role) async {
    final resp = await http.post(
      _uri('/api/v1/extensions/$extensionId/role'),
      headers: _headers(),
      body: jsonEncode({'household_role': role}),
    );
    if (resp.statusCode != 204) {
      throw CalldException('role: ${resp.statusCode}');
    }
  }

  Future<void> requestTransfer(String destination) async {
    final resp = await http.post(
      _uri('/api/v1/calls/transfer'),
      headers: _headers(),
      body: jsonEncode({'destination': destination}),
    );
    if (resp.statusCode != 200) {
      throw CalldException('transfer rejected: ${resp.statusCode} ${resp.body}');
    }
  }

  Future<WebSocketChannel?> connectEvents() async {
    if (token == null) {
      return null;
    }
    final wsUrl = baseUrl
        .replaceFirst('https://', 'wss://')
        .replaceFirst('http://', 'ws://');
    final socket = await WebSocket.connect(
      '$wsUrl/api/v1/ws',
      headers: {'Authorization': 'Bearer $token'},
    );
    return IOWebSocketChannel(socket);
  }
}

class CalldException implements Exception {
  CalldException(this.message);
  final String message;
  @override
  String toString() => message;
}

class CalldUserDto {
  CalldUserDto({
    required this.username,
    required this.role,
    this.extensionId,
    this.id,
  });

  final String username;
  final String role;
  final String? extensionId;
  final String? id;

  bool get isAdmin => role == 'admin';

  factory CalldUserDto.fromJson(Map<String, dynamic> json) => CalldUserDto(
        username: json['username'] as String,
        role: json['role'] as String,
        extensionId: json['extension_id'] as String?,
        id: json['id'] as String?,
      );
}

class SipCredentialsDto {
  SipCredentialsDto({
    required this.extensionId,
    required this.password,
    this.domain,
    this.port,
    this.transport,
  });

  final String extensionId;
  final String password;
  final String? domain;
  final int? port;
  final String? transport;

  factory SipCredentialsDto.fromJson(Map<String, dynamic> json) =>
      SipCredentialsDto(
        extensionId: json['extension_id'] as String,
        password: json['password'] as String,
        domain: json['domain'] as String?,
        port: (json['port'] as num?)?.toInt(),
        transport: json['transport'] as String?,
      );
}

class ExtensionDto {
  ExtensionDto({
    required this.id,
    required this.displayName,
    required this.status,
    this.householdRole = 'parent',
  });

  final String id;
  final String displayName;
  final String status;
  final String householdRole;

  factory ExtensionDto.fromJson(Map<String, dynamic> json) => ExtensionDto(
        id: json['id'] as String,
        displayName: json['display_name'] as String,
        status: json['status'] as String,
        householdRole: json['household_role'] as String? ?? 'parent',
      );
}

class HouseStateDto {
  HouseStateDto({required this.mode, this.awayDestination});

  final String mode;
  final String? awayDestination;

  factory HouseStateDto.fromJson(Map<String, dynamic> json) => HouseStateDto(
        mode: json['mode'] as String? ?? 'normal',
        awayDestination: json['away_destination'] as String?,
      );
}

class RecordingPolicyDto {
  RecordingPolicyDto({
    required this.enabled,
    required this.retentionDays,
    required this.storagePath,
  });

  final bool enabled;
  final int retentionDays;
  final String storagePath;

  factory RecordingPolicyDto.fromJson(Map<String, dynamic> json) =>
      RecordingPolicyDto(
        enabled: json['enabled'] as bool? ?? false,
        retentionDays: (json['retention_days'] as num?)?.toInt() ?? 30,
        storagePath: json['storage_path'] as String? ?? '',
      );
}

class ContactDto {
  ContactDto({required this.name, required this.extensionId, this.id});

  final String name;
  final String extensionId;
  final String? id;

  factory ContactDto.fromJson(Map<String, dynamic> json) => ContactDto(
        name: json['name'] as String,
        extensionId: json['extension_id'] as String,
        id: json['id'] as String?,
      );
}

class CallHistoryDto {
  CallHistoryDto({
    required this.caller,
    required this.callee,
    required this.disposition,
    required this.startedAt,
    this.durationSecs,
  });

  final String caller;
  final String callee;
  final String disposition;
  final String startedAt;
  final int? durationSecs;

  factory CallHistoryDto.fromJson(Map<String, dynamic> json) => CallHistoryDto(
        caller: json['caller'] as String,
        callee: json['callee'] as String,
        disposition: json['disposition'] as String,
        startedAt: json['started_at'] as String,
        durationSecs: (json['duration_secs'] as num?)?.toInt(),
      );
}

class PresenceDto {
  PresenceDto({required this.extensionId, required this.registered});

  final String extensionId;
  final bool registered;

  factory PresenceDto.fromJson(Map<String, dynamic> json) => PresenceDto(
        extensionId: json['extension_id'] as String,
        registered: json['registered'] as bool? ?? false,
      );
}
