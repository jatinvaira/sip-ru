import 'dart:io';

import 'package:linphone_flutter_plugin/linphoneflutterplugin.dart';

class LocalCallEntry {
  LocalCallEntry({
    required this.number,
    required this.status,
    required this.durationSecs,
    required this.epochSecs,
  });

  final String number;
  final String status;
  final int durationSecs;
  final int epochSecs;

  DateTime get when =>
      DateTime.fromMillisecondsSinceEpoch(epochSecs * 1000, isUtc: true).toLocal();
}

class LocalCallHistory {
  LocalCallHistory({LinphoneFlutterPlugin? plugin})
      : _plugin = plugin ?? LinphoneFlutterPlugin();

  final LinphoneFlutterPlugin _plugin;

  Future<List<LocalCallEntry>> fetch() async {
    if (!Platform.isAndroid) {
      return [];
    }
    try {
      final logs = await _plugin.callLogs();
      return logs.callHistory
          .map(
            (h) => LocalCallEntry(
              number: h.number,
              status: h.status,
              durationSecs: h.duration,
              epochSecs: h.date,
            ),
          )
          .toList()
        ..sort((a, b) => b.epochSecs.compareTo(a.epochSecs));
    } catch (_) {
      return [];
    }
  }
}
