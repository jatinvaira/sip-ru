import 'dart:async';

import 'package:flutter/material.dart';

import '../phone_session.dart';
import '../services/calld_client.dart';

class PresenceScreen extends StatefulWidget {
  const PresenceScreen({super.key, required this.session});

  final PhoneSession session;

  @override
  State<PresenceScreen> createState() => _PresenceScreenState();
}

class _PresenceScreenState extends State<PresenceScreen> {
  List<PresenceDto> _presence = [];
  Map<String, String> _names = {};
  Timer? _poll;
  String? _error;
  DateTime? _updatedAt;

  @override
  void initState() {
    super.initState();
    _load();
    widget.session.calldEvents?.addListener(_onAriEvent);
    _poll = Timer.periodic(const Duration(seconds: 30), (_) => _load());
  }

  @override
  void dispose() {
    _poll?.cancel();
    widget.session.calldEvents?.removeListener(_onAriEvent);
    super.dispose();
  }

  void _onAriEvent(Map<String, dynamic> event) {
    final kind = event['type'] as String?;
    if (kind == null) {
      return;
    }
    if (kind.contains('Channel') || kind.contains('Contact')) {
      _load();
    }
  }

  Future<void> _load() async {
    final calld = widget.session.calld;
    if (calld == null) {
      return;
    }
    try {
      final p = await calld.fetchPresence();
      var names = _names;
      try {
        final exts = await calld.fetchExtensions();
        names = {for (final e in exts) e.id: e.displayName};
      } catch (_) {}
      if (mounted) {
        setState(() {
          _presence = p;
          _names = names;
          _error = null;
          _updatedAt = DateTime.now();
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() => _error = e.toString());
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text('Who is home', style: Theme.of(context).textTheme.titleMedium),
          if (_updatedAt != null)
            Text(
              'Updated ${_updatedAt!.hour.toString().padLeft(2, '0')}:${_updatedAt!.minute.toString().padLeft(2, '0')}:${_updatedAt!.second.toString().padLeft(2, '0')}',
              style: Theme.of(context).textTheme.bodySmall,
            ),
          if (_error != null)
            Padding(
              padding: const EdgeInsets.only(top: 8),
              child: Text(_error!, style: TextStyle(color: Theme.of(context).colorScheme.error)),
            ),
          const SizedBox(height: 8),
          ..._presence.map(
            (e) => ListTile(
              leading: Icon(
                Icons.circle,
                color: e.registered ? Colors.green : Colors.grey,
                size: 14,
              ),
              title: Text(_names[e.extensionId] ?? e.extensionId),
              subtitle: Text(
                '${e.registered ? 'Home' : 'Away'} · Ext ${e.extensionId}',
              ),
              trailing: IconButton(
                icon: const Icon(Icons.call),
                tooltip: 'Call',
                onPressed: () async {
                  widget.session.lastDialed = e.extensionId;
                  await widget.session.sip.call(e.extensionId);
                },
              ),
            ),
          ),
          if (_presence.isEmpty)
            const Padding(
              padding: EdgeInsets.all(24),
              child: Text('Provision extensions via calld to see family BLF.'),
            ),
        ],
      ),
    );
  }
}
