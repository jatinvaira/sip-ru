enum RegistrationStateKind {
  idle,
  registering,
  registered,
  registrationFailed,
  unregistered,
}

class RegistrationState {
  const RegistrationState({
    required this.kind,
    this.message,
  });

  final RegistrationStateKind kind;
  final String? message;
}

enum CallStateKind {
  idle,
  incoming,
  outgoing,
  connecting,
  active,
  held,
  ended,
  failed,
}

class CallState {
  const CallState({
    required this.callId,
    required this.kind,
    this.remoteIdentity,
    this.message,
  });

  final String callId;
  final CallStateKind kind;
  final String? remoteIdentity;
  final String? message;
}

class SipAccount {
  const SipAccount({
    required this.username,
    required this.password,
    required this.domain,
    this.displayName,
    this.transport = SipTransport.udp,
    this.port = 5060,
  });

  final String username;
  final String password;
  final String domain;
  final String? displayName;
  final SipTransport transport;
  final int port;

  String get sipUri => 'sip:$username@$domain';
}

enum SipTransport { udp, tcp, tls }

class AudioRoute {
  const AudioRoute(this.id, this.label);

  final String id;
  final String label;
}
