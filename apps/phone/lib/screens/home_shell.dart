import 'package:flutter/material.dart';
import 'package:sip_controller/sip_controller.dart';

import '../phone_session.dart';
import 'admin_extensions_screen.dart';
import 'contacts_screen.dart';
import 'dial_screen.dart';
import 'history_screen.dart';
import 'house_screen.dart';
import 'login_screen.dart';
import 'presence_screen.dart';
import 'settings_screen.dart';

class HomeShell extends StatefulWidget {
  const HomeShell({super.key});

  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  final _session = PhoneSession();
  int _tab = 0;

  @override
  void initState() {
    super.initState();
    _session.bind();
    _session.addListener(_onSession);
    _restore();
  }

  void _onSession() {
    if (mounted) {
      setState(() {});
    }
  }

  Future<void> _restore() async {
    _session.setRestoring(true);
    try {
      final stored = await _session.storage.load() ??
          await _session.storage.loadDevFixture();
      if (stored != null) {
        await _session.loginSip(stored);
      }
    } catch (e) {
      debugPrint('Auto-register skipped: $e');
    } finally {
      _session.setRestoring(false);
    }
  }

  @override
  void dispose() {
    _session.removeListener(_onSession);
    _session.dispose();
    super.dispose();
  }

  bool _isAdmin() => _session.account?.userRole == 'admin';

  @override
  Widget build(BuildContext context) {
    if (_session.restoring && _session.account == null) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }

    if (_session.account == null) {
      return LoginScreen(
        session: _session,
        onLoggedIn: () => setState(() {}),
      );
    }

    final pages = <Widget>[
      DialScreen(session: _session),
      HouseScreen(session: _session),
      ContactsScreen(session: _session),
      HistoryScreen(session: _session),
      PresenceScreen(session: _session),
      if (_isAdmin()) AdminExtensionsScreen(session: _session),
      SettingsScreen(session: _session),
    ];

    final destinations = <NavigationDestination>[
      const NavigationDestination(icon: Icon(Icons.dialpad), label: 'Dial'),
      const NavigationDestination(icon: Icon(Icons.home), label: 'House'),
      const NavigationDestination(icon: Icon(Icons.contacts), label: 'Contacts'),
      const NavigationDestination(icon: Icon(Icons.history), label: 'History'),
      const NavigationDestination(icon: Icon(Icons.circle), label: 'BLF'),
      if (_isAdmin())
        const NavigationDestination(icon: Icon(Icons.admin_panel_settings), label: 'Admin'),
      const NavigationDestination(icon: Icon(Icons.settings), label: 'Settings'),
    ];

    final index = _tab.clamp(0, pages.length - 1);

    return Scaffold(
      appBar: AppBar(
        title: Text('Family SIP · ${_session.houseMode}'),
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 12),
            child: Chip(label: Text(_regLabel(_session.regKind))),
          ),
        ],
      ),
      body: IndexedStack(index: index, children: pages),
      bottomNavigationBar: NavigationBar(
        selectedIndex: index,
        onDestinationSelected: (i) => setState(() => _tab = i),
        destinations: destinations,
      ),
    );
  }

  String _regLabel(RegistrationStateKind k) {
    return switch (k) {
      RegistrationStateKind.registered => 'Registered',
      RegistrationStateKind.registering => 'Registering…',
      RegistrationStateKind.registrationFailed => 'Reg failed',
      RegistrationStateKind.unregistered => 'Offline',
      RegistrationStateKind.idle => 'Idle',
    };
  }
}
