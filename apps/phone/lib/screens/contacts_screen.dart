import 'package:flutter/material.dart';

import '../phone_session.dart';
import '../services/calld_client.dart';

class ContactsScreen extends StatefulWidget {
  const ContactsScreen({super.key, required this.session});

  final PhoneSession session;

  @override
  State<ContactsScreen> createState() => _ContactsScreenState();
}

class _ContactsScreenState extends State<ContactsScreen> {
  List<ContactDto> _contacts = [];
  bool _loading = true;
  String _query = '';
  String? _error;

  static const _quickDials = [
    ('Ring group', '8000'),
    ('Conference', '9000'),
    ('Voicemail', '*97'),
  ];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final calld = widget.session.calld;
    if (calld == null) {
      setState(() {
        _loading = false;
        _contacts = [];
      });
      return;
    }
    try {
      _contacts = await calld.fetchContacts();
      _error = null;
    } catch (e) {
      _error = e.toString();
    }
    if (mounted) {
      setState(() => _loading = false);
    }
  }

  Future<void> _call(String ext) async {
    widget.session.lastDialed = ext;
    await widget.session.sip.call(ext);
  }

  Future<void> _addContact() async {
    final name = TextEditingController();
    final ext = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Add contact'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(controller: name, decoration: const InputDecoration(labelText: 'Name')),
            TextField(
              controller: ext,
              decoration: const InputDecoration(labelText: 'Extension'),
              keyboardType: TextInputType.phone,
            ),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Add')),
        ],
      ),
    );
    if (ok != true || name.text.trim().isEmpty || ext.text.trim().isEmpty) {
      return;
    }
    try {
      await widget.session.calld?.createContact(name.text.trim(), ext.text.trim());
      await _load();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('$e')));
      }
    }
  }

  Future<void> _deleteContact(ContactDto c) async {
    if (c.id == null) {
      return;
    }
    try {
      await widget.session.calld?.deleteContact(c.id!);
      await _load();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('$e')));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text('Quick dial', style: Theme.of(context).textTheme.titleMedium),
          for (final q in _quickDials)
            ListTile(
              leading: const Icon(Icons.star),
              title: Text(q.$1),
              subtitle: Text(q.$2),
              onTap: () => _call(q.$2),
            ),
          const Divider(),
          Row(
            children: [
              Expanded(
                child: Text('Family contacts', style: Theme.of(context).textTheme.titleMedium),
              ),
              IconButton(
                icon: const Icon(Icons.person_add),
                tooltip: 'Add contact',
                onPressed: widget.session.calld == null ? null : _addContact,
              ),
            ],
          ),
          TextField(
            decoration: const InputDecoration(
              labelText: 'Search',
              prefixIcon: Icon(Icons.search),
            ),
            onChanged: (v) => setState(() => _query = v.toLowerCase()),
          ),
          if (_error != null)
            Padding(
              padding: const EdgeInsets.only(top: 8),
              child: Text(_error!, style: TextStyle(color: Theme.of(context).colorScheme.error)),
            ),
          if (_contacts.isEmpty)
            const Padding(
              padding: EdgeInsets.all(16),
              child: Text('Log in with calld to load shared contacts.'),
            ),
          for (final c in _contacts.where(
            (c) =>
                _query.isEmpty ||
                c.name.toLowerCase().contains(_query) ||
                c.extensionId.contains(_query),
          ))
            ListTile(
              leading: CircleAvatar(child: Text(c.name.isEmpty ? '?' : c.name[0].toUpperCase())),
              title: Text(c.name),
              subtitle: Text('Ext ${c.extensionId}'),
              onTap: () => _call(c.extensionId),
              onLongPress: c.id == null ? null : () => _deleteContact(c),
              trailing: IconButton(
                icon: const Icon(Icons.call),
                tooltip: 'Call ${c.name}',
                onPressed: () => _call(c.extensionId),
              ),
            ),
        ],
      ),
    );
  }
}
