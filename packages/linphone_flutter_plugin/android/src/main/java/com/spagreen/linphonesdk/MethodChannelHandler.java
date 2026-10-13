package com.spagreen.linphonesdk;

import android.Manifest;
import android.app.Activity;
import android.content.Context;

import androidx.annotation.NonNull;

import org.linphone.core.CallLog;

import java.util.Map;

import io.flutter.embedding.android.FlutterActivity;
import io.flutter.embedding.engine.plugins.activity.ActivityPluginBinding;
import io.flutter.plugin.common.MethodCall;
import io.flutter.plugin.common.MethodChannel;

public class MethodChannelHandler extends FlutterActivity implements MethodChannel.MethodCallHandler {
    private final String TAG = MethodChannelHandler.class.getSimpleName();
    private EventChannelHelper loginEventListener;
    private EventChannelHelper callEventListener;
    private LinPhoneHelper linPhoneHelper;
    private Activity activity;

    public MethodChannelHandler(Activity activity,
                                EventChannelHelper loginEventListener, EventChannelHelper callEventListener) {

        this.loginEventListener = loginEventListener;
        this.callEventListener = callEventListener;
        this.linPhoneHelper = new LinPhoneHelper(activity, loginEventListener, callEventListener);
        this.activity = activity;
    }

    @Override
    public void onMethodCall(@NonNull MethodCall call, @NonNull MethodChannel.Result result) {
        switch (call.method) {

            case "login":
                Map data = (Map) call.arguments;
                String userName = (String) data.get("userName");
                String domain = (String) data.get("domain");
                String password = (String) data.get("password");
                String transport = data.get("transport") != null ? data.get("transport").toString() : "udp";
                int port = 5060;
                if (data.get("port") instanceof Integer) {
                    port = (Integer) data.get("port");
                }
                linPhoneHelper.login(userName, domain, password, transport, port);
                result.success("Success");
                break;
            case "start_background":
                linPhoneHelper.startBackgroundService();
                result.success(true);
                break;
            case "stop_background":
                linPhoneHelper.stopBackgroundService();
                result.success(true);
                break;
            case "set_held":
                Map heldMap = (Map) call.arguments;
                boolean held = Boolean.TRUE.equals(heldMap.get("held"));
                linPhoneHelper.setHeld(held);
                result.success(true);
                break;
            case "send_dtmf":
                Map dtmfMap = (Map) call.arguments;
                String digit = (String) dtmfMap.get("digit");
                linPhoneHelper.sendDtmf(digit);
                result.success(true);
                break;
            case "incoming_notification":
                Map incMap = (Map) call.arguments;
                String caller = (String) incMap.get("caller");
                linPhoneHelper.showIncomingNotification(caller);
                result.success(true);
                break;
            case "remove_listener":
                linPhoneHelper.removeLoginListener();
                result.success(true);
                break;
            case "remove_call_listener":
                linPhoneHelper.removeCallListener();
                result.success(true);
                break;
            case "hangUp":
                linPhoneHelper.hangUp();
                result.success(true);
                break;
            case "mute":
                boolean isMuted = linPhoneHelper.toggleMute();
                result.success(isMuted);
                break;

            case "call":
                Map callData = (Map) call.arguments;
                String number = (String) callData.get("number");
                linPhoneHelper.call(number);
                result.success(true);
                break;
            case "transfer":
                Map destinationMap = (Map) call.arguments;
                String destination = (String) destinationMap.get("destination");
               boolean isTransferred =  linPhoneHelper.callForward(destination);
                result.success(isTransferred);
                break;
            case "toggle_speaker":
                linPhoneHelper.toggleSpeaker();
                result.success(true);
                break;
            case "call_logs":
                String list = linPhoneHelper.callLogs();
                result.success(list);
                break;
            case "request_permissions":
                try {
                    // VoIP needs microphone at runtime. USE_SIP/CAMERA are not required for
                    // Linphone SDK on modern Android and falsely fail when "granted" in settings.
                    String[] permissionArrays = new String[]{
                            Manifest.permission.RECORD_AUDIO,
                    };
                    boolean isSuccess = new Utils().checkPermissions(permissionArrays, activity);
                    if (isSuccess) {
                        result.success(true);
                    } else {
                        // Async permission dialog was shown; do not block login — Dart re-checks mic.
                        result.success(false);
                    }
                } catch (Exception e) {
                    e.printStackTrace();
                    result.error(null, e.toString(), null);
                }
                break;
            case "answerCall":
                linPhoneHelper.answerCall();
                result.success(true);
                break;
            case "rejectCall":
                linPhoneHelper.rejectCall();
                result.success(true);
                break;
            case "set_speaker":
                Map spkMap = (Map) call.arguments;
                linPhoneHelper.setSpeaker(Boolean.TRUE.equals(spkMap.get("speaker")));
                result.success(true);
                break;
            case "audio_routes":
                result.success(linPhoneHelper.audioRoutes());
                break;
            case "logout":
                linPhoneHelper.logout();
                result.success(true);
                break;
            default:
                result.notImplemented();
                break;
        }
    }
}
