import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:sip_controller/sip_controller.dart';

import '../phone_session.dart';

class InCallScreen extends StatefulWidget {
  const InCallScreen({super.key, required this.session});

  final PhoneSession session;

  @override
  State<InCallScreen> createState() => _InCallScreenState();
}

class _InCallScreenState extends State<InCallScreen>
    with SingleTickerProviderStateMixin {
  CallState? _call;
  StreamSubscription<CallState>? _sub;
  Timer? _timer;
  bool _muted = false;
  bool _held = false;
  bool _speaker = false;
  bool _showDtmf = false;
  String _remote = '';
  bool _popping = false;
  String? _timedCallId;
  DateTime? _connectedAt;
  Duration _elapsed = Duration.zero;
  late final AnimationController _pulse;

  static const _hangupId = 'linphone-active';
  static const _waitingId = 'linphone-waiting';

  @override
  void initState() {
    super.initState();
    _pulse = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1400),
    )..repeat(reverse: true);
    _call = widget.session.activeCall ?? widget.session.waitingCall;
    _remote = _call?.remoteIdentity ?? widget.session.lastDialed ?? '';
    if (_call?.kind == CallStateKind.active) {
      _startTimer();
    }
    _sub = widget.session.sip.callStates.listen((state) {
      if (!mounted) {
        return;
      }
      setState(() {
        _call = state;
        if (state.remoteIdentity != null && state.remoteIdentity!.isNotEmpty) {
          _remote = state.remoteIdentity!;
        }
        if (state.kind == CallStateKind.held) {
          _held = true;
        } else if (state.kind == CallStateKind.active) {
          _held = false;
          _startTimer();
        }
      });
      if (state.kind == CallStateKind.ended ||
          state.kind == CallStateKind.failed) {
        if (widget.session.waitingCall != null && state.callId != _waitingId) {
          return;
        }
        _popSoon();
      }
    });
  }

  void _startTimer() {
    // A new call (different id) restarts the clock; hold/resume doesn't.
    final id = _call?.callId;
    if (id != _timedCallId) {
      _timedCallId = id;
      _connectedAt = DateTime.now();
      _elapsed = Duration.zero;
    }
    _connectedAt ??= DateTime.now();
    _timer ??= Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted && _connectedAt != null) {
        setState(() => _elapsed = DateTime.now().difference(_connectedAt!));
      }
    });
  }

  Future<void> _popSoon() async {
    if (_popping) {
      return;
    }
    _popping = true;
    await Future<void>.delayed(const Duration(milliseconds: 400));
    if (mounted) {
      Navigator.of(context).pop();
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    _pulse.dispose();
    _sub?.cancel();
    super.dispose();
  }

  String get _activeId => _call?.callId ?? _hangupId;

  bool get _incoming =>
      _call?.kind == CallStateKind.incoming && _call?.callId != _waitingId;

  bool get _connected =>
      _call?.kind == CallStateKind.active || _call?.kind == CallStateKind.held;

  Future<void> _hangUp() async {
    HapticFeedback.mediumImpact();
    if (_incoming) {
      // Decline is a reject (603), not a hangup of the primary call.
      await widget.session.sip.reject(_activeId);
    } else {
      await widget.session.sip.hangUp(_activeId);
    }
    // Don't pop here: the ended/failed event pops once via _popSoon,
    // otherwise a double-pop ejects the route underneath.
    unawaited(_popSoon());
  }

  String _statusLabel() {
    return switch (_call?.kind) {
      CallStateKind.incoming =>
        _call?.callId == _waitingId ? 'Call waiting' : 'Incoming call',
      CallStateKind.outgoing => 'Calling…',
      CallStateKind.connecting => 'Connecting…',
      CallStateKind.active => _fmt(_elapsed),
      CallStateKind.held => 'On hold',
      CallStateKind.ended => 'Call ended',
      CallStateKind.failed => 'Call failed',
      _ => 'Call',
    };
  }

  String _fmt(Duration d) {
    final m = d.inMinutes.toString().padLeft(2, '0');
    final s = (d.inSeconds % 60).toString().padLeft(2, '0');
    final h = d.inHours;
    return h > 0 ? '$h:$m:$s' : '$m:$s';
  }

  String get _name {
    var r = _remote.trim();
    if (r.isEmpty) {
      return 'Unknown';
    }
    r = r.replaceAll(RegExp(r'^sip:'), '').split('@').first;
    return r.isEmpty ? 'Unknown' : r;
  }

  String get _initials {
    final parts = _name
        .replaceAll(RegExp(r'[^A-Za-z0-9 ]'), ' ')
        .trim()
        .split(RegExp(r'\s+'))
        .where((p) => p.isNotEmpty)
        .toList();
    if (parts.isEmpty) {
      return '?';
    }
    if (parts.length == 1) {
      final p = parts.first;
      return p.length > 2 ? p.substring(0, 2).toUpperCase() : p.toUpperCase();
    }
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final waiting = widget.session.waitingCall;

    return Scaffold(
      body: DecoratedBox(
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [
              scheme.primaryContainer.withValues(alpha: 0.55),
              scheme.surface,
              scheme.surface,
            ],
            stops: const [0, 0.55, 1],
          ),
        ),
        child: SafeArea(
          child: Column(
            children: [
              _topBar(context),
              const SizedBox(height: 12),
              _avatar(),
              const SizedBox(height: 20),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 32),
                child: Text(
                  _name,
                  textAlign: TextAlign.center,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: Theme.of(context).textTheme.headlineMedium?.copyWith(
                        fontWeight: FontWeight.w600,
                      ),
                ),
              ),
              const SizedBox(height: 8),
              _statusPill(context),
              if (waiting != null) ...[
                const SizedBox(height: 16),
                _waitingBanner(context),
              ],
              const Spacer(),
              if (_showDtmf) _dtmfPad(context),
              if (_incoming)
                _incomingActions(context)
              else
                _inCallActions(context),
              const SizedBox(height: 28),
            ],
          ),
        ),
      ),
    );
  }

  Widget _topBar(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(8, 4, 8, 0),
      child: Row(
        children: [
          IconButton(
            tooltip: 'Minimise',
            onPressed: () => Navigator.of(context).pop(),
            icon: const Icon(Icons.keyboard_arrow_down, size: 28),
          ),
          const Spacer(),
          IconButton(
            tooltip: 'Keypad',
            onPressed: () => setState(() => _showDtmf = !_showDtmf),
            icon: Icon(_showDtmf ? Icons.dialpad : Icons.dialpad_outlined),
          ),
          IconButton(
            tooltip: 'Transfer',
            onPressed: _connected ? () => _showTransfer(context) : null,
            icon: const Icon(Icons.phone_forwarded_outlined),
          ),
        ],
      ),
    );
  }

  Widget _avatar() {
    final scheme = Theme.of(context).colorScheme;
    return AnimatedBuilder(
      animation: _pulse,
      builder: (context, child) {
        final scale = _incoming ? 1 + (_pulse.value * 0.06) : 1.0;
        final ring = _incoming ? (_pulse.value * 0.35 + 0.1) : 0.0;
        return Stack(
          alignment: Alignment.center,
          children: [
            if (_incoming)
              Container(
                width: 148,
                height: 148,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  border: Border.all(
                    color: scheme.primary.withValues(alpha: ring),
                    width: 2,
                  ),
                ),
              ),
            Transform.scale(scale: scale, child: child),
          ],
        );
      },
      child: CircleAvatar(
        radius: 56,
        backgroundColor: scheme.primary,
        foregroundColor: scheme.onPrimary,
        child: Text(
          _initials,
          style: const TextStyle(fontSize: 36, fontWeight: FontWeight.w600),
        ),
      ),
    );
  }

  Widget _statusPill(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
      decoration: BoxDecoration(
        color: scheme.surfaceContainerHighest.withValues(alpha: 0.7),
        borderRadius: BorderRadius.circular(999),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (_incoming || _call?.kind == CallStateKind.outgoing)
            SizedBox(
              width: 8,
              height: 8,
              child: DecoratedBox(
                decoration: BoxDecoration(
                  color: scheme.primary,
                  shape: BoxShape.circle,
                ),
              ),
            ),
          if (_incoming || _call?.kind == CallStateKind.outgoing)
            const SizedBox(width: 8),
          Text(_statusLabel(), style: Theme.of(context).textTheme.labelLarge),
        ],
      ),
    );
  }

  Widget _waitingBanner(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 24),
      child: Material(
        color: Theme.of(context).colorScheme.secondaryContainer,
        borderRadius: BorderRadius.circular(14),
        child: ListTile(
          leading: const Icon(Icons.call),
          title: const Text('Another call is waiting'),
          trailing: FilledButton.tonal(
            onPressed: () => widget.session.sip.answer(_waitingId),
            child: const Text('Answer'),
          ),
        ),
      ),
    );
  }

  Widget _incomingActions(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 40),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          _bigCallButton(
            icon: Icons.call_end,
            label: 'Decline',
            color: Colors.red.shade600,
            onPressed: _hangUp,
          ),
          _bigCallButton(
            icon: Icons.call,
            label: 'Answer',
            color: Colors.green.shade600,
            onPressed: () {
              HapticFeedback.mediumImpact();
              widget.session.sip.answer(_activeId);
            },
          ),
        ],
      ),
    );
  }

  Widget _bigCallButton({
    required IconData icon,
    required String label,
    required Color color,
    required VoidCallback onPressed,
  }) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Material(
          color: color,
          shape: const CircleBorder(),
          elevation: 4,
          child: InkWell(
            customBorder: const CircleBorder(),
            onTap: onPressed,
            child: SizedBox(
              width: 72,
              height: 72,
              child: Icon(icon, color: Colors.white, size: 30),
            ),
          ),
        ),
        const SizedBox(height: 8),
        Text(label, style: Theme.of(context).textTheme.labelLarge),
      ],
    );
  }

  Widget _inCallActions(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 24),
      child: Column(
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceEvenly,
            children: [
              _control(
                icon: _muted ? Icons.mic_off : Icons.mic,
                label: _muted ? 'Unmute' : 'Mute',
                active: _muted,
                onPressed: () async {
                  setState(() => _muted = !_muted);
                  await widget.session.sip.setMuted(_activeId, _muted);
                },
              ),
              _control(
                icon: _speaker ? Icons.volume_up : Icons.volume_up_outlined,
                label: 'Speaker',
                active: _speaker,
                onPressed: () async {
                  setState(() => _speaker = !_speaker);
                  try {
                    await widget.session.sip
                        .setAudioRoute(_speaker ? 'speaker' : 'earpiece');
                  } catch (_) {
                    if (mounted) {
                      setState(() => _speaker = false);
                    }
                  }
                },
              ),
              _control(
                icon: _held ? Icons.play_arrow : Icons.pause,
                label: _held ? 'Resume' : 'Hold',
                active: _held,
                onPressed: () async {
                  setState(() => _held = !_held);
                  await widget.session.sip.setHeld(_activeId, _held);
                },
              ),
            ],
          ),
          const SizedBox(height: 28),
          _bigCallButton(
            icon: Icons.call_end,
            label: 'End call',
            color: Colors.red.shade600,
            onPressed: _hangUp,
          ),
        ],
      ),
    );
  }

  Widget _control({
    required IconData icon,
    required String label,
    required bool active,
    required VoidCallback onPressed,
  }) {
    final scheme = Theme.of(context).colorScheme;
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Material(
          color: active ? scheme.primary : scheme.surfaceContainerHighest,
          shape: const CircleBorder(),
          child: InkWell(
            customBorder: const CircleBorder(),
            onTap: () {
              HapticFeedback.selectionClick();
              onPressed();
            },
            child: SizedBox(
              width: 60,
              height: 60,
              child: Icon(
                icon,
                color: active ? scheme.onPrimary : scheme.onSurfaceVariant,
              ),
            ),
          ),
        ),
        const SizedBox(height: 6),
        Text(label, style: Theme.of(context).textTheme.labelMedium),
      ],
    );
  }

  Widget _dtmfPad(BuildContext context) {
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];
    return Padding(
      padding: const EdgeInsets.fromLTRB(32, 0, 32, 20),
      child: GridView.count(
        shrinkWrap: true,
        physics: const NeverScrollableScrollPhysics(),
        crossAxisCount: 3,
        mainAxisSpacing: 8,
        crossAxisSpacing: 8,
        childAspectRatio: 1.6,
        children: keys
            .map(
              (k) => Material(
                color: Theme.of(context)
                    .colorScheme
                    .surfaceContainerHighest
                    .withValues(alpha: 0.7),
                borderRadius: BorderRadius.circular(999),
                child: InkWell(
                  borderRadius: BorderRadius.circular(999),
                  onTap: () {
                    HapticFeedback.selectionClick();
                    widget.session.sip.sendDtmf(_activeId, k);
                  },
                  child: Center(
                    child: Text(k, style: const TextStyle(fontSize: 20)),
                  ),
                ),
              ),
            )
            .toList(),
      ),
    );
  }

  Future<void> _showTransfer(BuildContext context) async {
    final controller = TextEditingController();
    final dest = await showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      builder: (ctx) {
        return Padding(
          padding: EdgeInsets.fromLTRB(
            20,
            20,
            20,
            MediaQuery.viewInsetsOf(ctx).bottom + 20,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text('Transfer call',
                  style: Theme.of(ctx).textTheme.titleMedium),
              const SizedBox(height: 12),
              TextField(
                controller: controller,
                autofocus: true,
                keyboardType: TextInputType.phone,
                decoration: const InputDecoration(
                  labelText: 'Extension',
                  border: OutlineInputBorder(),
                ),
                onSubmitted: (v) => Navigator.of(ctx).pop(v.trim()),
              ),
              const SizedBox(height: 16),
              FilledButton(
                onPressed: () => Navigator.of(ctx).pop(controller.text.trim()),
                child: const Text('Transfer'),
              ),
            ],
          ),
        );
      },
    );
    controller.dispose();
    if (dest == null || dest.isEmpty || !mounted) {
      return;
    }
    await widget.session.calld?.requestTransfer(dest);
    await widget.session.sip.blindTransfer(_activeId, dest);
  }
}
