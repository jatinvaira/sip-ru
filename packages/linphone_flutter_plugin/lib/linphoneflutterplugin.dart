import 'dart:async';
import 'dart:convert';
import 'package:flutter/services.dart';
import 'package:linphone_flutter_plugin/CallLog.dart';
import 'package:linphone_flutter_plugin/call_state.dart';
import 'package:linphone_flutter_plugin/login_state.dart';

class LinphoneFlutterPlugin {
  static const MethodChannel _channel = MethodChannel("linphonesdk");
  static const EventChannel _loginEventListener =
      EventChannel("linphonesdk/login_listener");
  static const EventChannel _callEventListener =
      EventChannel("linphonesdk/call_event_listener");

  /// Returns true when microphone is already granted; false if a system dialog was shown.
  Future<bool> requestPermissions() async {
    final result = await _channel.invokeMethod('request_permissions');
    if (result is bool) {
      return result;
    }
    return result == true;
  }

  Future<void> login({
    required String userName,
    required String domain,
    required String password,
    String transport = 'udp',
    int port = 5060,
  }) async {
    var data = {
      "userName": userName,
      "domain": domain,
      "password": password,
      "transport": transport,
      "port": port,
    };
    return await _channel.invokeMethod("login", data);
  }

  Future<void> startBackgroundService() async {
    await _channel.invokeMethod('start_background');
  }

  Future<void> stopBackgroundService() async {
    await _channel.invokeMethod('stop_background');
  }

  Future<void> setHeld(bool held) async {
    await _channel.invokeMethod('set_held', {'held': held});
  }

  Future<void> sendDtmf(String digit) async {
    await _channel.invokeMethod('send_dtmf', {'digit': digit});
  }

  Future<void> showIncomingNotification(String caller) async {
    await _channel.invokeMethod('incoming_notification', {'caller': caller});
  }

  Future<void> toggleSpeaker() async {
    return await _channel.invokeMethod("toggle_speaker");
  }

  Future<bool> toggleMute() async {
    return await _channel.invokeMethod("mute");
  }

  Future<void> call({required String number}) async {
    var data = {"number": number};
    return await _channel.invokeMethod("call", data);
  }

  Future<void> hangUp() async {
    return await _channel.invokeMethod("hangUp");
  }

  Future<void> removeLoginListener() async {
    return _channel.invokeMethod("remove_listener");
  }

  Future<void> removeCallListener() async {
    return _channel.invokeMethod("remove_call_listener");
  }

  Future<bool> callTransfer({required String destination})async{
    var data = {"destination": destination};
    return await _channel.invokeMethod("transfer", data);
  }

  Future<CallLogs> callLogs()async{
   var list =  await _channel.invokeMethod("call_logs");
    return  CallLogs.fromJson(jsonDecode(list));
  }

  Future<void> answercall()async{
    return await _channel.invokeMethod("answerCall");
  }

  Future<void> rejectCall()async{
    return await _channel.invokeMethod("rejectCall");
  }

  Future<void> setSpeaker(bool speaker) async {
    return await _channel.invokeMethod("set_speaker", {"speaker": speaker});
  }

  Future<List<String>> audioRoutes() async {
    final result = await _channel.invokeMethod("audio_routes");
    if (result is String && result.isNotEmpty) {
      return result.split(',');
    }
    return const ['earpiece', 'speaker'];
  }

  Future<void> logout() async {
    return await _channel.invokeMethod("logout");
  }

  Stream<LoginState> addLoginListener() {
    return _loginEventListener.receiveBroadcastStream().map((event) {
      LoginState loginState = LoginState.none;
      if (event == "Ok") {
        loginState = LoginState.ok;
      } else if (event == "Progress") {
        loginState = LoginState.progress;
      } else if (event == "None") {
        loginState = LoginState.none;
      } else if (event == "Cleared") {
        loginState = LoginState.cleared;
      } else if (event == "Failed") {
        loginState = LoginState.failed;
      }
      return loginState;
    });
  }


  /// Detailed call events including the remote party, when the native
  /// side sends "<State>|<remote>".
  Stream<({CallState state, String? remote})> addCallStateDetailedListener() {
    return _callEventListener.receiveBroadcastStream().map((event) {
      final raw = event.toString();
      final parts = raw.split('|');
      final state = _parseCallState(parts.first);
      return (
        state: state,
        remote: parts.length > 1 && parts[1].isNotEmpty ? parts[1] : null,
      );
    });
  }

  static CallState _parseCallState(String name) {
    return switch (name) {
      'IncomingReceived' => CallState.IncomingReceived,
      'OutgoingInit' => CallState.outgoingInit,
      'OutgoingProgress' => CallState.outgoingProgress,
      'OutgoingRinging' => CallState.outgoingRinging,
      'Connected' => CallState.connected,
      'StreamsRunning' => CallState.streamsRunning,
      'Paused' => CallState.paused,
      'PausedByRemote' => CallState.pausedByRemote,
      'Updating' => CallState.updating,
      'UpdatedByRemote' => CallState.updatedByRemote,
      'Released' => CallState.released,
      'EarlyUpdatedByRemote' => CallState.earlyUpdatedByRemote,
      'Error' => CallState.error,
      _ => CallState.idle,
    };
  }

  Stream<CallState> addCallStateListener() {
    return _callEventListener.receiveBroadcastStream().map((event) {
      print("Event: $event");
      CallState callState = CallState.idle;
      if (event == "IncomingReceived") {
        callState = CallState.IncomingReceived;
      } else if (event == "OutgoingInit") {
        callState = CallState.outgoingInit;
      } else if (event == "OutgoingProgress") {
        callState = CallState.outgoingProgress;
      } else if (event == "OutgoingRinging") {
        callState = CallState.outgoingRinging;
      } else if (event == "Connected") {
        callState = CallState.connected;
      } else if (event == "StreamsRunning") {
        callState = CallState.streamsRunning;
      } else if (event == "Paused") {
        callState = CallState.paused;
      } else if (event == "PausedByRemote") {
        callState = CallState.pausedByRemote;
      } else if (event == "Updating") {
        callState = CallState.updating;
      } else if (event == "UpdatedByRemote") {
        callState = CallState.updatedByRemote;
      } else if (event == "Released") {
        callState = CallState.released;
      } else if (event == "EarlyUpdatedByRemote") {
        callState = CallState.earlyUpdatedByRemote;
      } else if (event == "Error") {
        callState = CallState.error;
      }
      return callState;
    });
  }
}
