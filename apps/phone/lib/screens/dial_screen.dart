import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:sip_controller/sip_controller.dart';

import '../phone_session.dart';
import 'in_call_screen.dart';

class DialScreen extends StatefulWidget {
  const DialScreen({super.key, required this.session});

  final PhoneSession session;

  @override
  State<DialScreen> createState() => _DialScreenState();
}

class _DialScreenState extends State<DialScreen> {
  String _digits = '';
  StreamSubscription<CallState>? _callSub;
  bool _inCallRouteOpen = false;

  @override
  void initState() {
    super.initState();
    _callSub = widget.session.sip.callStates.listen(_onCallState);
  }

  void _onCallState(CallState state) {
    if (!mounted) {
      return;
    }
    switch (state.kind) {
      case CallStateKind.incoming:
      case CallStateKind.outgoing:
      case CallStateKind.connecting:
      case CallStateKind.active:
      case CallStateKind.held:
        _openInCall();
      case CallStateKind.ended:
      case CallStateKind.failed:
        _inCallRouteOpen = false;
      case CallStateKind.idle:
        break;
    }
  }

  void _openInCall() {
    if (_inCallRouteOpen) {
      return;
    }
    _inCallRouteOpen = true;
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => InCallScreen(session: widget.session),
      ),
    ).then((_) {
      _inCallRouteOpen = false;
    });
  }

  @override
  void dispose() {
    _callSub?.cancel();
    super.dispose();
  }

  void _tap(String d) {
    HapticFeedback.selectionClick();
    setState(() => _digits += d);
  }

  Future<void> _paste() async {
    final data = await Clipboard.getData('text/plain');
    final text = data?.text?.replaceAll(RegExp(r'[^0-9*#+]'), '') ?? '';
    if (text.isNotEmpty) {
      setState(() => _digits += text);
    }
  }

  void _backspace() {
    if (_digits.isEmpty) {
      return;
    }
    HapticFeedback.selectionClick();
    setState(() => _digits = _digits.substring(0, _digits.length - 1));
  }

  Future<void> _call() async {
    if (_digits.isEmpty) {
      return;
    }
    HapticFeedback.mediumImpact();
    widget.session.lastDialed = _digits;
    await widget.session.sip.call(_digits);
    _openInCall();
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      child: Column(
        children: [
          SizedBox(
            height: 56,
            child: Center(
              child: Text(
                _digits.isEmpty ? 'Enter number' : _digits,
                style: Theme.of(context).textTheme.headlineMedium?.copyWith(
                      color: _digits.isEmpty
                          ? Theme.of(context).colorScheme.onSurfaceVariant
                          : null,
                      letterSpacing: 1.2,
                    ),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
            ),
          ),
          Row(
            mainAxisAlignment: MainAxisAlignment.end,
            children: [
              TextButton.icon(
                onPressed: _paste,
                icon: const Icon(Icons.content_paste, size: 18),
                label: const Text('Paste'),
              ),
            ],
          ),
          Expanded(child: _pad()),
        ],
      ),
    );
  }

  static const _sub = <String, String>{
    '2': 'ABC',
    '3': 'DEF',
    '4': 'GHI',
    '5': 'JKL',
    '6': 'MNO',
    '7': 'PQRS',
    '8': 'TUV',
    '9': 'WXYZ',
    '0': '+',
  };

  Widget _pad() {
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];
    return GridView.count(
      crossAxisCount: 3,
      mainAxisSpacing: 6,
      crossAxisSpacing: 6,
      childAspectRatio: 1.25,
      children: [
        for (final k in keys)
          _keyButton(
            label: k,
            onPressed: () => _tap(k),
            onLongPress: k == '0' ? () => _tap('+') : null,
          ),
        _keyButton(
          label: '',
          icon: Icons.backspace_outlined,
          onPressed: _digits.isEmpty ? null : _backspace,
        ),
        Material(
          color: Colors.green.shade600,
          shape: const CircleBorder(),
          child: InkWell(
            customBorder: const CircleBorder(),
            onTap: _digits.isEmpty ? null : _call,
            child: const SizedBox(
              height: 64,
              child: Icon(Icons.call, color: Colors.white, size: 28),
            ),
          ),
        ),
        const SizedBox.shrink(),
      ],
    );
  }

  Widget _keyButton({
    required String label,
    required VoidCallback? onPressed,
    VoidCallback? onLongPress,
    IconData? icon,
  }) {
    final scheme = Theme.of(context).colorScheme;
    return InkWell(
      customBorder: const CircleBorder(),
      onTap: onPressed,
      onLongPress: onLongPress,
      child: Center(
        child: icon != null
            ? Icon(icon, color: scheme.onSurfaceVariant)
            : Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    label,
                    style: TextStyle(
                      fontSize: 28,
                      fontWeight: FontWeight.w500,
                      color: scheme.onSurface,
                    ),
                  ),
                  SizedBox(
                    height: 14,
                    child: Text(
                      _sub[label] ?? '',
                      style: TextStyle(
                        fontSize: 10,
                        letterSpacing: 2,
                        color: scheme.onSurfaceVariant,
                      ),
                    ),
                  ),
                ],
              ),
      ),
    );
  }
}
