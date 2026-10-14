import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:sip_controller/sip_controller.dart';

import '../phone_session.dart';
import '../services/account_storage.dart';
import '../services/calld_client.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({
    super.key,
    required this.session,
    required this.onLoggedIn,
  });

  final PhoneSession session;
  final VoidCallback onLoggedIn;

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  LoginProfile _profile = LoginProfile.family;
  final _calldUrl = TextEditingController(text: 'http://127.0.0.1:8090');
  final _calldUser = TextEditingController(text: 'admin');
  final _calldPass = TextEditingController();
  final _sipServer = TextEditingController(text: '192.168.1.10');
  final _sipPort = TextEditingController(text: '5060');
  final _sipUser = TextEditingController();
  final _sipPass = TextEditingController();
  SipTransport _transport = SipTransport.udp;
  bool _busy = false;
  bool _obscureCalld = true;
  bool _obscureSip = true;
  bool _showAdvanced = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _prefill();
  }

  @override
  void dispose() {
    _calldUrl.dispose();
    _calldUser.dispose();
    _calldPass.dispose();
    _sipServer.dispose();
    _sipPort.dispose();
    _sipUser.dispose();
    _sipPass.dispose();
    super.dispose();
  }

  Future<void> _prefill() async {
    final prefs = await widget.session.storage.loadPrefs();
    final dev = await widget.session.storage.loadDevFixture();
    if (!mounted) {
      return;
    }
    setState(() {
      if (prefs != null) {
        _profile = LoginProfile.values.firstWhere(
          (p) => p.name == prefs['profile'],
          orElse: () => LoginProfile.family,
        );
        _calldUrl.text = prefs['calld_url'] ?? _calldUrl.text;
        _calldUser.text = prefs['calld_user'] ?? _calldUser.text;
        _sipServer.text = prefs['sip_server'] ?? _sipServer.text;
        _sipPort.text = prefs['sip_port'] ?? _sipPort.text;
        _transport = SipTransport.values.firstWhere(
          (t) => t.name == prefs['transport'],
          orElse: () => SipTransport.udp,
        );
      }
      if (dev != null) {
        _profile = dev.profile;
        _sipUser.text = dev.sip.username;
        _sipPass.text = dev.sip.password;
        _sipServer.text = dev.sip.domain;
        _sipPort.text = dev.sip.port.toString();
        _transport = dev.sip.transport;
        if (dev.calldBaseUrl != null) {
          _calldUrl.text = dev.calldBaseUrl!;
        }
      }
    });
  }

  String? _required(String? value, String label) {
    if (value == null || value.trim().isEmpty) {
      return '$label is required';
    }
    return null;
  }

  String? _url(String? value) {
    final v = value?.trim() ?? '';
    if (v.isEmpty) {
      return 'calld URL is required';
    }
    final uri = Uri.tryParse(v);
    if (uri == null || !uri.hasScheme || uri.host.isEmpty) {
      return 'Use a full URL, like http://192.168.1.10:8090';
    }
    return null;
  }

  String? _port(String? value) {
    final n = int.tryParse(value?.trim() ?? '');
    if (n == null || n < 1 || n > 65535) {
      return 'Port must be 1–65535';
    }
    return null;
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) {
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final calldBase = _calldUrl.text.trim();
      await widget.session.storage.savePrefs(
        profile: _profile,
        calldUrl: calldBase,
        calldUser: _calldUser.text.trim(),
        sipServer: _sipServer.text.trim(),
        sipPort: _sipPort.text.trim(),
        transport: _transport,
      );

      CalldClient? client;
      CalldUserDto? user;
      String? token;
      final calldPass = _calldPass.text;

      if (_profile == LoginProfile.family) {
        client = CalldClient(baseUrl: calldBase);
        user = await client.login(_calldUser.text.trim(), calldPass);
        token = client.token;
      } else if (calldBase.isNotEmpty &&
          _calldUser.text.trim().isNotEmpty &&
          calldPass.isNotEmpty) {
        client = CalldClient(baseUrl: calldBase);
        user = await client.login(_calldUser.text.trim(), calldPass);
        token = client.token;
      }

      late SipAccount sip;
      String? extensionId;
      if (_profile == LoginProfile.family && user != null) {
        extensionId = user.extensionId;
        if (extensionId == null && user.isAdmin) {
          final typed = _sipUser.text.trim();
          extensionId = typed.isEmpty ? null : typed;
        }
        if (extensionId == null) {
          throw CalldException(
            'This account has no extension. Ask an admin to bind one, or enter an extension if you are the admin.',
          );
        }
        final creds = await client!.fetchExtensionCredentials(extensionId);
        final domain = (creds.domain != null && creds.domain!.isNotEmpty)
            ? creds.domain!
            : _sipServer.text.trim();
        final port = creds.port ?? int.parse(_sipPort.text.trim());
        final transport = SipTransport.values.firstWhere(
          (t) => t.name == (creds.transport ?? _transport.name),
          orElse: () => _transport,
        );
        sip = SipAccount(
          username: creds.extensionId,
          password: creds.password,
          domain: domain,
          port: port,
          transport: transport,
          displayName: creds.extensionId,
        );
      } else {
        sip = SipAccount(
          username: _sipUser.text.trim(),
          password: _sipPass.text,
          domain: _sipServer.text.trim(),
          port: int.parse(_sipPort.text.trim()),
          transport: _transport,
          displayName: _sipUser.text.trim(),
        );
      }

      await widget.session.loginSip(
        StoredAccount(
          sip: sip,
          calldBaseUrl: calldBase.isEmpty ? null : calldBase,
          calldToken: token,
          calldUsername: _calldUser.text.trim().isEmpty ? null : _calldUser.text.trim(),
          calldPassword: calldPass.isEmpty ? null : calldPass,
          profile: _profile,
          extensionId: extensionId,
          userRole: user?.role,
        ),
      );
      widget.onLoggedIn();
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) {
        setState(() => _busy = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final family = _profile == LoginProfile.family;
    return Scaffold(
      body: SafeArea(
        child: Form(
          key: _formKey,
          child: ListView(
            padding: const EdgeInsets.all(24),
            children: [
              Text('Family SIP', style: Theme.of(context).textTheme.headlineMedium),
              const SizedBox(height: 4),
              Text(
                family
                    ? 'Sign in to the household. The phone fetches the SIP password for you.'
                    : 'Register directly to another PBX.',
                style: Theme.of(context).textTheme.bodyMedium,
              ),
              const SizedBox(height: 16),
              SegmentedButton<LoginProfile>(
                segments: const [
                  ButtonSegment(value: LoginProfile.family, label: Text('Family'), icon: Icon(Icons.home)),
                  ButtonSegment(value: LoginProfile.external, label: Text('External'), icon: Icon(Icons.public)),
                ],
                selected: {_profile},
                onSelectionChanged: _busy
                    ? null
                    : (s) => setState(() {
                          _profile = s.first;
                          _error = null;
                        }),
              ),
              const SizedBox(height: 20),
              TextFormField(
                controller: _calldUrl,
                decoration: const InputDecoration(
                  labelText: 'calld URL',
                  hintText: 'http://192.168.1.10:8090',
                  border: OutlineInputBorder(),
                ),
                keyboardType: TextInputType.url,
                textInputAction: TextInputAction.next,
                autofillHints: const [AutofillHints.url],
                validator: family ? _url : null,
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _calldUser,
                decoration: const InputDecoration(
                  labelText: 'Username',
                  border: OutlineInputBorder(),
                ),
                textInputAction: TextInputAction.next,
                autofillHints: const [AutofillHints.username],
                validator: family ? (v) => _required(v, 'Username') : null,
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _calldPass,
                decoration: InputDecoration(
                  labelText: 'Password',
                  border: const OutlineInputBorder(),
                  suffixIcon: IconButton(
                    onPressed: () => setState(() => _obscureCalld = !_obscureCalld),
                    icon: Icon(_obscureCalld ? Icons.visibility : Icons.visibility_off),
                  ),
                ),
                obscureText: _obscureCalld,
                textInputAction: TextInputAction.next,
                autofillHints: const [AutofillHints.password],
                validator: family ? (v) => _required(v, 'Password') : null,
              ),
              const SizedBox(height: 8),
              if (family)
                SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  title: const Text('SIP server override'),
                  subtitle: const Text('Only if calld does not return a domain'),
                  value: _showAdvanced,
                  onChanged: (v) => setState(() => _showAdvanced = v),
                ),
              if (family && _showAdvanced) ...[
                TextFormField(
                  controller: _sipServer,
                  decoration: const InputDecoration(
                    labelText: 'SIP server',
                    border: OutlineInputBorder(),
                  ),
                  keyboardType: TextInputType.url,
                  validator: (v) => _required(v, 'SIP server'),
                ),
                const SizedBox(height: 12),
                TextFormField(
                  controller: _sipPort,
                  decoration: const InputDecoration(
                    labelText: 'SIP port',
                    border: OutlineInputBorder(),
                  ),
                  keyboardType: TextInputType.number,
                  inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                  validator: _port,
                ),
                const SizedBox(height: 12),
                DropdownButtonFormField<SipTransport>(
                  initialValue: _transport,
                  decoration: const InputDecoration(
                    labelText: 'Transport',
                    border: OutlineInputBorder(),
                  ),
                  items: SipTransport.values
                      .map((t) => DropdownMenuItem(value: t, child: Text(t.name.toUpperCase())))
                      .toList(),
                  onChanged: (v) => setState(() => _transport = v ?? SipTransport.udp),
                ),
                const SizedBox(height: 12),
                TextFormField(
                  controller: _sipUser,
                  decoration: const InputDecoration(
                    labelText: 'Extension',
                    helperText: 'Admins only, when the user is not bound to one',
                    border: OutlineInputBorder(),
                  ),
                  keyboardType: TextInputType.number,
                ),
              ],
              if (!family) ...[
                const SizedBox(height: 8),
                TextFormField(
                  controller: _sipUser,
                  decoration: const InputDecoration(
                    labelText: 'SIP extension',
                    border: OutlineInputBorder(),
                  ),
                  validator: (v) => _required(v, 'Extension'),
                ),
                const SizedBox(height: 12),
                TextFormField(
                  controller: _sipPass,
                  decoration: InputDecoration(
                    labelText: 'SIP password',
                    border: const OutlineInputBorder(),
                    suffixIcon: IconButton(
                      onPressed: () => setState(() => _obscureSip = !_obscureSip),
                      icon: Icon(_obscureSip ? Icons.visibility : Icons.visibility_off),
                    ),
                  ),
                  obscureText: _obscureSip,
                  validator: (v) => _required(v, 'SIP password'),
                ),
                const SizedBox(height: 12),
                TextFormField(
                  controller: _sipServer,
                  decoration: const InputDecoration(
                    labelText: 'SIP server',
                    border: OutlineInputBorder(),
                  ),
                  validator: (v) => _required(v, 'SIP server'),
                ),
                const SizedBox(height: 12),
                TextFormField(
                  controller: _sipPort,
                  decoration: const InputDecoration(
                    labelText: 'Port',
                    border: OutlineInputBorder(),
                  ),
                  keyboardType: TextInputType.number,
                  inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                  validator: _port,
                ),
              ],
              if (_error != null) ...[
                const SizedBox(height: 16),
                Material(
                  color: Theme.of(context).colorScheme.errorContainer,
                  borderRadius: BorderRadius.circular(8),
                  child: Padding(
                    padding: const EdgeInsets.all(12),
                    child: Text(_error!),
                  ),
                ),
              ],
              const SizedBox(height: 24),
              FilledButton(
                onPressed: _busy ? null : _submit,
                child: _busy
                    ? const SizedBox(
                        height: 20,
                        width: 20,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : Text(family ? 'Sign in' : 'Register'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
