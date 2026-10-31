package com.spagreen.linphonesdk;

import android.app.Activity;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.util.Log;

import androidx.core.app.NotificationCompat;

import androidx.annotation.NonNull;

import com.google.gson.Gson;

import org.linphone.core.Account;
import org.linphone.core.AccountListener;
import org.linphone.core.AccountParams;
import org.linphone.core.Address;
import org.linphone.core.AudioDevice;
import org.linphone.core.AuthInfo;
import org.linphone.core.Call;
import org.linphone.core.CallLog;
import org.linphone.core.CallParams;
import org.linphone.core.Core;
import org.linphone.core.CoreListener;
import org.linphone.core.CoreListenerStub;
import org.linphone.core.Factory;
import org.linphone.core.MediaEncryption;
import org.linphone.core.RegistrationState;
import org.linphone.core.TransportType;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import io.flutter.plugin.common.MethodChannel;

public class LinPhoneHelper {
    private final String TAG = "linphonesdk-----------";
    private static Core core = null;
    private Context context;
    private String domain, userName, password;
    private EventChannelHelper loginListener;
    private EventChannelHelper callEventListener;
    private static boolean backgroundServiceStarted = false;


    public LinPhoneHelper(Activity context, EventChannelHelper loginListener, EventChannelHelper callEventListener) {
        this.context = context;
        this.loginListener = loginListener;
        this.callEventListener = callEventListener;
    }

    public void login(String userName, String domain, String password, String transport, int port) {
        this.domain = domain;
        this.userName = userName;
        this.password = password;
        Factory factory = Factory.instance();
        boolean isDebug = (context.getApplicationInfo().flags
                & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        factory.setDebugMode(isDebug, "LinPhoneSDK");
        if (core != null) {
            // Re-login: tear the old core down instead of leaking a second
            // registered core that keeps the old extension alive.
            try {
                core.terminateAllCalls();
            } catch (Exception ignored) {}
            try {
                core.removeListener(coreListener);
                core.clearAccounts();
                core.clearAllAuthInfo();
                core.stop();
            } catch (Exception ignored) {}
            core = null;
        }
        core = factory.createCore(null, null, context);

        TransportType transportType = TransportType.Udp;
        if ("tls".equalsIgnoreCase(transport)) {
            transportType = TransportType.Tls;
        } else if ("tcp".equalsIgnoreCase(transport)) {
            transportType = TransportType.Tcp;
        }
        AuthInfo authInfo = Factory.instance().createAuthInfo(userName, null, password, null, null, domain, null);
        AccountParams params = core.createAccountParams();

        String sipAddress = "sip:" + userName + "@" + domain;
        Address identity = Factory.instance().createAddress(sipAddress);
        params.setIdentityAddress(identity);

        Address address = Factory.instance().createAddress("sip:" + domain + ":" + port);
        address.setTransport(transportType);
        params.setServerAddress(address);
        params.setRegisterEnabled(true);

        Account account = core.createAccount(params);
        core.addAuthInfo(authInfo);
        core.addAccount(account);
        core.setDefaultAccount(account);
        core.addListener(coreListener);
        account.addListener(new AccountListener() {
            @Override
            public void onRegistrationStateChanged(@NonNull Account account, RegistrationState registrationState, @NonNull String s) {
                if (registrationState == RegistrationState.Ok) {
                    loginListener.success("Login success (2)");
                } else if (registrationState == RegistrationState.Failed) {
                    loginListener.error("400", "Login failed", "Failed to login");
                }
            }
        });
        core.start();
    }

    public void call(String number) {
        if (core == null) return;
        String formattedNumber = String.format("sip:%s@%s", number, domain);
        Address remoteAddress = Factory.instance().createAddress(formattedNumber);
        if (remoteAddress == null) return;
        CallParams params = core.createCallParams(null);
        if (params == null) return;

        // We can now configure it
        // Here we ask for no encryption but we could ask for ZRTP/SRTP/DTLS
        params.setMediaEncryption(MediaEncryption.None);
        // Finally we start the call
        core.inviteAddressWithParams(remoteAddress, params);
    }

    public boolean callForward(String destination) {
        if (core == null) return false;
        if (core.getCallsNb() == 0) return false;
        Call currentCall = null;
        if (core.getCurrentCall() == null) return false;
        currentCall = core.getCurrentCall();
        Address address = core.interpretUrl(destination);
        if (address == null) return false;
        currentCall.transferTo(address);
        return true;
    }

    public String callLogs() {
        if (core == null) return null;
        CallLog[] logs = core.getCallLogs();
        List<CallHistory> callHistoryList = new ArrayList<>();
        callHistoryList.clear();

        for (CallLog log : logs) {
            CallHistory history = new CallHistory();
            history.setNumber(log.getToAddress().getUsername());
            history.setStatus(log.getStatus().name());
            history.setDate(log.getStartDate());
            history.setDuration(log.getDuration());
            callHistoryList.add(history);
        }
        ListCallHistory list = new ListCallHistory();
        list.setCallHistoryList(callHistoryList);
        return new Gson().toJson(list);
    }


    public void hangUp() {
        if (core == null || core.getCallsNb() == 0) return;
        Call call = null;
        if (core.getCurrentCall() != null) {
            call = core.getCurrentCall();
        } else {
            call = core.getCalls()[0];
        }
        if (call == null) return;
        call.terminate();
        callEventListener.success("Released");
    }

    public boolean toggleMute() {
        if (core == null) return false;
        if (core.getCurrentCall() != null) {
            if (core.getCurrentCall().getMicrophoneMuted()) {
                core.getCurrentCall().setMicrophoneMuted(false);
                return false;
            } else {
                core.getCurrentCall().setMicrophoneMuted(true);
                return true;
            }
        }
        return false;
    }

    public void toggleSpeaker() {
        if (core == null || core.getCurrentCall() == null) return;
        // Get the currently used audio device
        AudioDevice currentAudioDevice = core.getCurrentCall().getOutputAudioDevice();
        if (currentAudioDevice == null) return;
        boolean speakerEnabled = currentAudioDevice.getType() == AudioDevice.Type.Speaker;

        // We can get a list of all available audio devices using
        // Note that on tablets for example, there may be no Earpiece device

        Log.e(TAG, "--------------toggleSpeaker: " + speakerEnabled);
        Log.e(TAG, "--------------toggleSpeaker: " + currentAudioDevice.getType());

        for (int i = 0; i < core.getAudioDevices().length; i++) {
            AudioDevice audioDevice = core.getAudioDevices()[i];
            if (speakerEnabled && audioDevice.getType() == AudioDevice.Type.Earpiece) {
                core.getCurrentCall().setOutputAudioDevice(audioDevice);
                return;
            } else if (!speakerEnabled && audioDevice.getType() == AudioDevice.Type.Speaker) {
                core.getCurrentCall().setOutputAudioDevice(audioDevice);
                return;
            }
        }
    }

    /** Idempotent speaker routing: on=speaker, off=earpiece. */
    public void setSpeaker(boolean speaker) {
        if (core == null || core.getCurrentCall() == null) return;
        AudioDevice.Type want = speaker ? AudioDevice.Type.Speaker : AudioDevice.Type.Earpiece;
        for (AudioDevice d : core.getAudioDevices()) {
            if (d.getType() == want && d.hasCapability(AudioDevice.Capabilities.CapabilityPlay)) {
                core.getCurrentCall().setOutputAudioDevice(d);
                return;
            }
        }
    }

    /** Comma-separated output device types, e.g. "earpiece,speaker,bluetooth". */
    public String audioRoutes() {
        if (core == null) return "earpiece,speaker";
        StringBuilder sb = new StringBuilder();
        for (AudioDevice d : core.getAudioDevices()) {
            if (!d.hasCapability(AudioDevice.Capabilities.CapabilityPlay)) continue;
            String name = d.getType().name().toLowerCase();
            if (sb.indexOf(name) < 0) {
                if (sb.length() > 0) sb.append(',');
                sb.append(name);
            }
        }
        return sb.length() == 0 ? "earpiece,speaker" : sb.toString();
    }

    public void answerCall() {
        if (core.getCallsNb() == 0) return;
        Call call = core.getCurrentCall();
        if (call == null) call = core.getCalls()[0];
        if (call == null) return;
        CallParams params = core.createCallParams(call);
        if (params == null) return;
        call.acceptWithParams(params);
        callEventListener.success("CallAnswered");
    }

    public void rejectCall() {
        if (core == null || core.getCallsNb() == 0) return;
        Call call = core.getCurrentCall();
        if (call == null) call = core.getCalls()[0];
        if (call == null) return;
        // Decline (603) for an incoming call instead of terminate, so the
        // caller hears a proper decline rather than an abrupt drop.
        if (call.getState() == Call.State.IncomingReceived
                || call.getState() == Call.State.IncomingEarlyMedia) {
            call.decline(org.linphone.core.Reason.Declined);
        } else {
            call.terminate();
        }
        callEventListener.success("CallRejected");
    }

    public void setHeld(boolean held) {
        if (core == null || core.getCurrentCall() == null) return;
        Call call = core.getCurrentCall();
        if (held) {
            call.pause();
        } else {
            call.resume();
        }
    }

    public void sendDtmf(String digit) {
        if (core == null || core.getCurrentCall() == null || digit == null || digit.isEmpty()) return;
        core.getCurrentCall().sendDtmf(digit.charAt(0));
    }

    public void startBackgroundService() {
        if (core != null) {
            core.start();
        }
        // CoreService doesn't reliably call startForeground() on re-delivery;
        // starting it more than once per process trips Android's
        // ForegroundServiceDidNotStartInTimeException and kills the app.
        if (backgroundServiceStarted) {
            return;
        }
        backgroundServiceStarted = true;
        try {
            // Not startForegroundService: CoreService never calls
            // startForeground(), so the FGS variant crashes the process
            // with ForegroundServiceDidNotStartInTimeException.
            Intent intent = new Intent(context, org.linphone.core.tools.service.CoreService.class);
            context.startService(intent);
        } catch (Exception e) {
            backgroundServiceStarted = false;
            Log.e(TAG, "startBackgroundService: " + e.getMessage());
        }
    }

    public void stopBackgroundService() {
        backgroundServiceStarted = false;
        try {
            Intent intent = new Intent(context, org.linphone.core.tools.service.CoreService.class);
            context.stopService(intent);
        } catch (Exception e) {
            Log.e(TAG, "stopBackgroundService: " + e.getMessage());
        }
    }

    public void showIncomingNotification(String caller) {
        if (context == null) return;
        String channelId = "family_sip_incoming";
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(channelId, "Incoming calls", NotificationManager.IMPORTANCE_HIGH);
            channel.setDescription("Family SIP incoming calls");
            nm.createNotificationChannel(channel);
        }
        Intent launch = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        PendingIntent pi = PendingIntent.getActivity(context, 0, launch, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, channelId)
                .setSmallIcon(android.R.drawable.sym_call_incoming)
                .setContentTitle("Incoming call")
                .setContentText(caller != null ? caller : "Family SIP")
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(NotificationCompat.CATEGORY_CALL)
                .setFullScreenIntent(pi, true)
                .setAutoCancel(true);
        nm.notify(4242, builder.build());
    }
    public void removeLoginListener() {
        loginListener.handler = null;
    }

    public void removeCallListener() {
        callEventListener.handler = null;
    }

    /** Real logout: unregister the account and stop the core. */
    public void logout() {
        if (core == null) return;
        try {
            core.terminateAllCalls();
        } catch (Exception ignored) {}
        try {
            if (core.getDefaultAccount() != null) {
                AccountParams params = core.getDefaultAccount().getParams().clone();
                params.setRegisterEnabled(false);
                core.getDefaultAccount().setParams(params);
            }
            core.removeListener(coreListener);
            core.clearAccounts();
            core.clearAllAuthInfo();
            core.stop();
        } catch (Exception ignored) {}
        core = null;
    }

    CoreListener coreListener = new CoreListenerStub() {
        @Override
        public void onAccountRegistrationStateChanged(@NonNull Core core, @NonNull Account account, RegistrationState state, @NonNull String message) {
            loginListener.success(state.name());
        }

        @Override
        public void onCallStateChanged(@NonNull Core core, @NonNull Call call, Call.State state, @NonNull String message) {
            //super.onCallStateChanged(core, call, state, message);

            switch (state) {
                case IncomingReceived:
                    Log.e(TAG, "onCallStateChanged: Incoming Received");
                    String remote = call.getRemoteAddress() != null ? call.getRemoteAddress().getUsername() : "unknown";
                    showIncomingNotification(remote);
                    // Protocol: "<State>|<remoteUsername>" so Dart knows the caller.
                    callEventListener.success(state.name() + "|" + remote);
                    break;
                case OutgoingInit:
                    Log.e(TAG, "onCallStateChanged: Outgoing init");
                    callEventListener.success(state.name());
                    break;
                case OutgoingProgress:
                    Log.e(TAG, "onCallStateChanged: Outgoing Progress");
                    callEventListener.success(state.name());
                    break;
                case OutgoingRinging:
                    Log.e(TAG, "onCallStateChanged: Ringing");
                    callEventListener.success(state.name());
                    break;
                case Connected:
                    Log.e(TAG, "onCallStateChanged: Connected");
                    callEventListener.success(state.name());
                    break;
                case StreamsRunning:
                    Log.e(TAG, "onCallStateChanged: StreamsRunning");
                    callEventListener.success(state.name());
                    break;
                case Paused:
                    Log.e(TAG, "onCallStateChanged: Paused");
                    callEventListener.success(state.name());
                    break;
                case PausedByRemote:
                    Log.e(TAG, "onCallStateChanged: PausedByRemote");
                    callEventListener.success(state.name());
                    break;
                case Updating:
                    Log.e(TAG, "onCallStateChanged: Updating");
                    callEventListener.success(state.name());
                    break;
                case UpdatedByRemote:
                    Log.e(TAG, "onCallStateChanged: UpdatedByRemote");
                    callEventListener.success(state.name());
                    break;
                case Released:
                    Log.e(TAG, "onCallStateChanged: Released");
                    callEventListener.success(state.name());
                    break;
                case EarlyUpdatedByRemote:
                    Log.e(TAG, "onCallStateChanged: EarlyUpdatedByRemote");
                    callEventListener.success(state.name());
                case Error:
                    Log.e(TAG, "onCallStateChanged: Error");
                    callEventListener.success(state.name());
                    break;
            }
        }
    };
}
