# Family SIP phone

Flutter softphone for the family PBX. See [docs/DUAL_PROFILE.md](../../docs/DUAL_PROFILE.md) for Family vs External login.

```bash
# Device with adb reverse for calld on laptop
adb reverse tcp:8090 tcp:8090
cd apps/phone && flutter run
```

Admin users get an **Admin** tab for extensions and member accounts.
