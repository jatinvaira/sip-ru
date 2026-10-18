import 'package:flutter/material.dart';

import '../phone_session.dart';
import '../services/calld_client.dart';

class HouseScreen extends StatefulWidget {
  const HouseScreen({super.key, required this.session});

  final PhoneSession session;

  @override
  State<HouseScreen> createState() => _HouseScreenState();
}

class _HouseScreenState extends State<HouseScreen> {
  static const _modes = <(String, String, String)>[
    ('normal', 'Normal', 'Ring the person you dialed'),
    ('dinner', 'Dinner', 'Quiet the house'),
    ('school', 'School', 'Quiet kids’ lines'),
    ('bedtime', 'Bedtime', 'Only parents ring'),
    ('away', 'Away', 'Forward every line'),
    ('emergency', 'Emergency', 'Clear quiet and forward'),
  ];

  String _mode = 'normal';
  final _away = TextEditingController();
  List<ExtensionDto> _extensions = [];
  bool _busy = false;
  String? _error;

  bool get _admin => widget.session.account?.userRole == 'admin';

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _away.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    final calld = widget.session.calld;
    if (calld == null) {
      return;
    }
    try {
      final house = await calld.fetchHouse();
      final exts = await calld.fetchExtensions();
      if (!mounted) {
        return;
      }
      setState(() {
        _mode = house.mode;
        _away.text = house.awayDestination ?? '';
        _extensions = exts;
        _error = null;
      });
      widget.session.setHouseMode(house.mode);
    } catch (e) {
      if (mounted) {
        setState(() => _error = e.toString());
      }
    }
  }

  Future<void> _apply(String mode) async {
    if (mode == 'away' && _away.text.trim().isEmpty) {
      setState(() => _error = 'Enter the extension that should ring while you are away.');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await widget.session.calld!.setHouseMode(
        mode,
        awayDestination: mode == 'away' ? _away.text.trim() : null,
      );
      await _load();
    } catch (e) {
      if (mounted) {
        setState(() => _error = e.toString());
      }
    } finally {
      if (mounted) {
        setState(() => _busy = false);
      }
    }
  }

  Future<void> _setRole(ExtensionDto ext, String role) async {
    try {
      await widget.session.calld!.setHouseholdRole(ext.id, role);
      await _load();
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
          Text('House', style: Theme.of(context).textTheme.titleMedium),
          const SizedBox(height: 4),
          Text(
            'One switch for the household. Parents can change it.',
            style: Theme.of(context).textTheme.bodyMedium,
          ),
          const SizedBox(height: 12),
          ..._modes.map((m) {
            final selected = _mode == m.$1;
            return Card(
              color: selected ? Theme.of(context).colorScheme.primaryContainer : null,
              child: ListTile(
                title: Text(m.$2),
                subtitle: Text(m.$3),
                trailing: selected ? const Icon(Icons.check) : null,
                onTap: !_admin || _busy ? null : () => _apply(m.$1),
              ),
            );
          }),
          if (_mode == 'away' || _admin) ...[
            const SizedBox(height: 8),
            TextFormField(
              controller: _away,
              enabled: _admin,
              decoration: const InputDecoration(
                labelText: 'Away extension',
                border: OutlineInputBorder(),
                helperText: 'Used when the house is Away',
              ),
              keyboardType: TextInputType.number,
            ),
          ],
          const SizedBox(height: 16),
          FilledButton.tonal(
            onPressed: () async {
              widget.session.lastDialed = '8001';
              await widget.session.sip.call('8001');
            },
            child: const Text('Page the house (intercom)'),
          ),
          const SizedBox(height: 8),
          OutlinedButton(
            onPressed: () async {
              widget.session.lastDialed = '8000';
              await widget.session.sip.call('8000');
            },
            child: const Text('Ring the house (8000)'),
          ),
          if (!_admin)
            const Padding(
              padding: EdgeInsets.only(top: 12),
              child: Text('Only a parent (admin) account can change the house mode.'),
            ),
          const SizedBox(height: 16),
          Text('People', style: Theme.of(context).textTheme.titleMedium),
          if (_extensions.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 12),
              child: Text('No extensions yet.'),
            ),
          ..._extensions.map((e) {
            return ListTile(
              title: Text('${e.displayName} · ${e.id}'),
              subtitle: Text(e.householdRole),
              trailing: _admin
                  ? DropdownButton<String>(
                      value: e.householdRole,
                      items: const [
                        DropdownMenuItem(value: 'parent', child: Text('Parent')),
                        DropdownMenuItem(value: 'child', child: Text('Child')),
                        DropdownMenuItem(value: 'guest', child: Text('Guest')),
                      ],
                      onChanged: (v) {
                        if (v != null) {
                          _setRole(e, v);
                        }
                      },
                    )
                  : null,
            );
          }),
          if (_error != null)
            Padding(
              padding: const EdgeInsets.only(top: 12),
              child: Text(_error!, style: TextStyle(color: Theme.of(context).colorScheme.error)),
            ),
        ],
      ),
    );
  }
}
