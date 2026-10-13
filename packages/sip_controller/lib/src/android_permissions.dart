import 'package:permission_handler/permission_handler.dart';

/// Runtime permissions for Android VoIP (independent of Linphone plugin checks).
Future<void> ensureAndroidCallPermissions() async {
  final mic = await Permission.microphone.request();
  if (!mic.isGranted) {
    throw StateError(
      'Microphone permission is required for calls. Enable it in app settings.',
    );
  }
  await Permission.notification.request();
  if (await Permission.bluetoothConnect.isDenied) {
    await Permission.bluetoothConnect.request();
  }
}
