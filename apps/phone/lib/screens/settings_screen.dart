import 'package:flutter/material.dart';

import '../phone_session.dart';
import '../services/calld_client.dart';

class SettingsScreen extends StatefulWidget {
  const SettingsScreen({super.key, required this.session});

  final PhoneSession session;

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  bool _dnd = false;
  String _forwardMode = 'off';
  String _forwardDest = '';
  RecordingPolicyDto? _recording;
  bool _recordingBusy = false;

  @override
  void initState() {
    super.initState();
    _loadRecording();
    _loadState();
  }

  Future<void> _loadState() async {
    final calld = widget.session.calld;
    if (calld == null) {
      return;
    }
    try {
      final st = await calld.fetchMeState();
      if (mounted) {
        setState(() {
          _dnd = st['dnd'] as bool? ?? false;
          _forwardMode = st['forward_mode'] as String? ?? 'off';
          _forwardDest = st['forward_destination'] as String? ?? '';
        });
      }
    } catch (_) {
      // External profile or no extension bound: leave defaults.
    }
  }

  Future<void> _changePassword() async {
    final current = TextEditingController();
    final next = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Change password'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: current,
              decoration: const InputDecoration(labelText: 'Current password'),
              obscureText: true,
            ),
            TextField(
              controller: next,
              decoration: const InputDecoration(labelText: 'New password (min 8)'),
              obscureText: true,
            ),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Change')),
        ],
      ),
    );
    if (ok != true) {
      return;
    }
    try {
      await widget.session.calld?.changePassword(current.text, next.text);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Password changed. Other devices were signed out.')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('$e')));
      }
    } finally {
      current.dispose();
      next.dispose();
    }
  }

  Future<void> _loadRecording() async {
    final calld = widget.session.calld;
    if (calld == null || widget.session.account?.userRole != 'admin') {
      return;
    }
    try {
      final p = await calld.fetchRecordingPolicy();
      if (mounted) {
        setState(() => _recording = p);
      }
    } catch (_) {}
  }

  Future<void> _setRecording(bool enabled) async {
    setState(() => _recordingBusy = true);
    try {
      await widget.session.calld!.setRecordingPolicy(enabled: enabled);
      await _loadRecording();
    } finally {
      if (mounted) {
        setState(() => _recordingBusy = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final isAdmin = widget.session.account?.userRole == 'admin';

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        SwitchListTile(
          title: const Text('Do not disturb'),
          value: _dnd,
          onChanged: (v) async {
            final messenger = ScaffoldMessenger.of(context);
            setState(() => _dnd = v);
            try {
              await widget.session.calld?.setDnd(v);
            } catch (e) {
              if (mounted) {
                setState(() => _dnd = !v);
                messenger.showSnackBar(SnackBar(content: Text('$e')));
              }
            }
          },
        ),
        ListTile(
          title: const Text('Call forwarding'),
          subtitle: Text(_forwardMode),
        ),
        TextFormField(
          decoration: const InputDecoration(
            labelText: 'Forward to extension',
            border: OutlineInputBorder(),
          ),
          keyboardType: TextInputType.number,
          onChanged: (v) => _forwardDest = v,
        ),
        Row(
          children: [
            TextButton(
              onPressed: () async {
                final messenger = ScaffoldMessenger.of(context);
                try {
                  await widget.session.calld?.setForward('always', _forwardDest);
                  if (mounted) {
                    setState(() => _forwardMode = 'always');
                  }
                } catch (e) {
                  if (mounted) {
                    messenger.showSnackBar(SnackBar(content: Text('$e')));
                  }
                }
              },
              child: const Text('Always'),
            ),
            TextButton(
              onPressed: () async {
                final messenger = ScaffoldMessenger.of(context);
                try {
                  await widget.session.calld?.setForward('off', null);
                  if (mounted) {
                    setState(() => _forwardMode = 'off');
                  }
                } catch (e) {
                  if (mounted) {
                    messenger.showSnackBar(SnackBar(content: Text('$e')));
                  }
                }
              },
              child: const Text('Off'),
            ),
          ],
        ),
        const Divider(),
        ListTile(
          title: const Text('Voicemail'),
          subtitle: const Text('Dial *97'),
          trailing: IconButton(
            icon: const Icon(Icons.voicemail),
            onPressed: () => widget.session.sip.call('*97'),
          ),
        ),
        ListTile(
          title: const Text('Conference room'),
          subtitle: const Text('9000'),
          trailing: IconButton(
            icon: const Icon(Icons.groups),
            onPressed: () => widget.session.sip.call('9000'),
          ),
        ),
        if (isAdmin && _recording != null) ...[
          const Divider(),
          Text('Call recording', style: Theme.of(context).textTheme.titleSmall),
          SwitchListTile(
            title: const Text('Opt-in recording (policy)'),
            subtitle: Text('Retention ${_recording!.retentionDays} days'),
            value: _recording!.enabled,
            onChanged: _recordingBusy ? null : _setRecording,
          ),
        ],
        const Divider(),
        ListTile(
          leading: const Icon(Icons.key),
          title: const Text('Change calld password'),
          onTap: widget.session.calld == null ? null : _changePassword,
        ),
        ListTile(
          leading: const Icon(Icons.refresh),
          title: const Text('Re-register'),
          subtitle: Text('Status: ${widget.session.regKind.name}'),
          onTap: () => widget.session.reregister(),
        ),
        const Divider(),
        FilledButton(
          onPressed: () async {
            await widget.session.logout();
          },
          child: const Text('Logout (clears stored credentials)'),
        ),
      ],
    );
  }
}
