import 'dart:io';

import 'linphone_android_controller.dart';
import 'sip_controller.dart';
import 'sip_ua_engine.dart';

SipController createSipController() {
  if (Platform.isAndroid) {
    return LinphoneAndroidController();
  }
  return SipUaController();
}
