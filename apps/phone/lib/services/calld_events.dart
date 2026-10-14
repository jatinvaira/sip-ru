import 'dart:async';
import 'dart:convert';

import 'package:web_socket_channel/web_socket_channel.dart';

import 'calld_client.dart';

typedef AriEventHandler = void Function(Map<String, dynamic> event);

class CalldEventsService {
  CalldEventsService(this._client);

  final CalldClient _client;
  WebSocketChannel? _channel;
  StreamSubscription<dynamic>? _sub;
  final _handlers = <AriEventHandler>[];

  void addListener(AriEventHandler handler) => _handlers.add(handler);

  void removeListener(AriEventHandler handler) => _handlers.remove(handler);

  Future<void> connect() async {
    await disconnect();
    final channel = await _client.connectEvents();
    if (channel == null) {
      return;
    }
    _channel = channel;
    _sub = channel.stream.listen(
      (message) {
        if (message is! String) {
          return;
        }
        try {
          final map = jsonDecode(message) as Map<String, dynamic>;
          for (final h in List<AriEventHandler>.from(_handlers)) {
            h(map);
          }
        } catch (_) {}
      },
      onDone: () => unawaited(_reconnect()),
      onError: (_) => unawaited(_reconnect()),
    );
  }

  bool _reconnecting = false;

  Future<void> _reconnect() async {
    if (_reconnecting) {
      return;
    }
    _reconnecting = true;
    try {
      await Future<void>.delayed(const Duration(seconds: 3));
      await connect();
    } catch (_) {
      // Next manual action or app restart will retry.
    } finally {
      _reconnecting = false;
    }
  }

  Future<void> disconnect() async {
    await _sub?.cancel();
    _sub = null;
    await _channel?.sink.close();
    _channel = null;
  }
}
