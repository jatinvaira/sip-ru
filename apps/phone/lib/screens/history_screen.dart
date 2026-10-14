import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../phone_session.dart';
import '../services/calld_client.dart';
import '../services/local_call_history.dart';

class HistoryScreen extends StatefulWidget {
  const HistoryScreen({super.key, required this.session});

  final PhoneSession session;

  @override
  State<HistoryScreen> createState() => _HistoryScreenState();
}

class _HistoryScreenState extends State<HistoryScreen> {
  final _local = LocalCallHistory();
  List<CallHistoryDto> _server = [];
  List<LocalCallEntry> _localEntries = [];
  String? _error;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      _localEntries = await _local.fetch();
      final calld = widget.session.calld;
      if (calld != null && calld.token != null) {
        _server = await calld.fetchHistory();
      } else {
        _server = [];
      }
    } catch (e) {
      _error = e.toString();
    } finally {
      if (mounted) {
        setState(() => _loading = false);
      }
    }
  }

  String _fmtWhen(String raw) {
    final dt = DateTime.tryParse(raw);
    if (dt == null) {
      return raw;
    }
    return DateFormat.yMMMd().add_jm().format(dt.toLocal());
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }

    final hasLocal = _localEntries.isNotEmpty;
    final hasServer = _server.isNotEmpty;

    if (_error != null && !hasLocal && !hasServer) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Text(_error!),
        ),
      );
    }

    if (!hasLocal && !hasServer) {
      return RefreshIndicator(
        onRefresh: _load,
        child: ListView(
          children: const [
            SizedBox(height: 120),
            Center(child: Text('No call history yet')),
            SizedBox(height: 8),
            Center(
              child: Text(
                'Calls on this phone appear here after you hang up.',
                textAlign: TextAlign.center,
              ),
            ),
          ],
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.symmetric(vertical: 8),
        children: [
          if (hasLocal) ...[
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 4),
              child: Text(
                'On this phone',
                style: Theme.of(context).textTheme.titleSmall,
              ),
            ),
            for (final h in _localEntries)
              ListTile(
                leading: const Icon(Icons.phone),
                title: Text(h.number),
                subtitle: Text(
                  '${DateFormat.yMMMd().add_jm().format(h.when)} · ${h.status} · ${h.durationSecs}s',
                ),
                trailing: const Icon(Icons.call),
                onTap: () async {
                  widget.session.lastDialed = h.number;
                  await widget.session.sip.call(h.number);
                },
              ),
          ],
          if (hasServer) ...[
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 4),
              child: Text(
                'Server (calld)',
                style: Theme.of(context).textTheme.titleSmall,
              ),
            ),
            for (final h in _server)
              ListTile(
                leading: const Icon(Icons.cloud),
                title: Text('${h.caller} → ${h.callee}'),
                subtitle: Text(
                  '${_fmtWhen(h.startedAt)} · ${h.disposition}${h.durationSecs != null ? ' · ${h.durationSecs}s' : ''}',
                ),
                trailing: const Icon(Icons.call),
                onTap: () async {
                  final me = widget.session.account?.extensionId;
                  final other = h.caller == me ? h.callee : h.caller;
                  widget.session.lastDialed = other;
                  await widget.session.sip.call(other);
                },
              ),
          ],
        ],
      ),
    );
  }
}
