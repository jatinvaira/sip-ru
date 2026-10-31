import 'package:flutter/material.dart';

import '../phone_session.dart';
import '../services/calld_client.dart';

class AdminExtensionsScreen extends StatefulWidget {
  const AdminExtensionsScreen({super.key, required this.session});

  final PhoneSession session;

  @override
  State<AdminExtensionsScreen> createState() => _AdminExtensionsScreenState();
}

class _AdminExtensionsScreenState extends State<AdminExtensionsScreen> {
  List<ExtensionDto> _extensions = [];
  List<CalldUserDto> _users = [];
  bool _loading = true;
  String? _error;
  final _newId = TextEditingController();
  final _newName = TextEditingController();
  final _memberUser = TextEditingController();
  final _memberPass = TextEditingController();
  final _memberExt = TextEditingController();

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
      final calld = widget.session.calld;
      if (calld == null) {
        throw CalldException('calld not configured');
      }
      _extensions = await calld.fetchExtensions();
      try {
        _users = await calld.fetchUsers();
      } catch (_) {
        _users = [];
      }
    } catch (e) {
      _error = e.toString();
    } finally {
      if (mounted) {
        setState(() => _loading = false);
      }
    }
  }

  @override
  void dispose() {
    _newId.dispose();
    _newName.dispose();
    _memberUser.dispose();
    _memberPass.dispose();
    _memberExt.dispose();
    super.dispose();
  }

  Future<void> _create() async {
    if (_newId.text.trim().length != 4 || _newName.text.trim().isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Extension must be 4 digits with a name')),
      );
      return;
    }
    final calld = widget.session.calld!;
    try {
      await calld.createExtension(
        id: _newId.text.trim(),
        displayName: _newName.text.trim(),
      );
      _newId.clear();
      _newName.clear();
      await _load();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('$e')));
      }
    }
  }

  Future<void> _createMember() async {
    final calld = widget.session.calld!;
    try {
      await calld.createMember(
        username: _memberUser.text.trim(),
        password: _memberPass.text,
        extensionId: _memberExt.text.trim().isEmpty ? null : _memberExt.text.trim(),
      );
      _memberUser.clear();
      _memberPass.clear();
      _memberExt.clear();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Member created')),
        );
      }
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
    if (_error != null) {
      return Center(child: Text(_error!));
    }
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text('Extensions', style: Theme.of(context).textTheme.titleLarge),
          for (final e in _extensions)
            ListTile(
              title: Text('${e.id} — ${e.displayName}'),
              subtitle: Text(e.status),
              trailing: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  IconButton(
                    icon: Icon(e.status == 'disabled' ? Icons.play_arrow : Icons.block),
                    tooltip: e.status == 'disabled' ? 'Enable' : 'Disable',
                    onPressed: () async {
                      final messenger = ScaffoldMessenger.of(context);
                      try {
                        if (e.status == 'disabled') {
                          await widget.session.calld!.enableExtension(e.id);
                        } else {
                          await widget.session.calld!.disableExtension(e.id);
                        }
                        await _load();
                      } catch (err) {
                        if (mounted) {
                          messenger.showSnackBar(SnackBar(content: Text('$err')));
                        }
                      }
                    },
                  ),
                  IconButton(
                    icon: const Icon(Icons.delete_outline),
                    tooltip: 'Delete extension',
                    onPressed: () async {
                      final messenger = ScaffoldMessenger.of(context);
                      try {
                        await widget.session.calld!.deleteExtension(e.id);
                        await _load();
                      } catch (err) {
                        if (mounted) {
                          messenger.showSnackBar(SnackBar(content: Text('$err')));
                        }
                      }
                    },
                  ),
                ],
              ),
            ),
          const Divider(),
          Text('Create extension', style: Theme.of(context).textTheme.titleMedium),
          TextField(controller: _newId, decoration: const InputDecoration(labelText: 'ID (4 digits)')),
          TextField(controller: _newName, decoration: const InputDecoration(labelText: 'Display name')),
          FilledButton(onPressed: _create, child: const Text('Create')),
          const Divider(height: 32),
          Text('Create member user', style: Theme.of(context).textTheme.titleMedium),
          TextField(controller: _memberUser, decoration: const InputDecoration(labelText: 'Username')),
          TextField(
            controller: _memberPass,
            decoration: const InputDecoration(labelText: 'Password (min 8)'),
            obscureText: true,
          ),
          TextField(controller: _memberExt, decoration: const InputDecoration(labelText: 'Extension ID')),
          FilledButton(onPressed: _createMember, child: const Text('Create member')),
          const Divider(height: 32),
          Text('Users', style: Theme.of(context).textTheme.titleMedium),
          for (final u in _users)
            ListTile(
              leading: Icon(u.isAdmin ? Icons.admin_panel_settings : Icons.person),
              title: Text(u.username),
              subtitle: Text('${u.role}${u.extensionId != null ? ' · Ext ${u.extensionId}' : ''}'),
              trailing: u.isAdmin
                  ? null
                  : IconButton(
                      icon: const Icon(Icons.delete_outline),
                      tooltip: 'Delete user',
                      onPressed: u.id == null
                          ? null
                          : () async {
                              final messenger = ScaffoldMessenger.of(context);
                              try {
                                await widget.session.calld!.deleteUser(u.id!);
                                await _load();
                              } catch (err) {
                                if (mounted) {
                                  messenger.showSnackBar(
                                    SnackBar(content: Text('$err')),
                                  );
                                }
                              }
                            },
                    ),
            ),
        ],
      ),
    );
  }
}
