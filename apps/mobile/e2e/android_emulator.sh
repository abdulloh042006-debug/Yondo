#!/usr/bin/env bash
# Only the disposable Linux x86_64 runner. Never select a connected phone.
set -euo pipefail
umask 077
if [[ "$(uname -sm)" != 'Linux x86_64' || ! -r /dev/kvm || ! -w /dev/kvm ]]; then
  echo 'The Android emulator requires a Linux x86_64 runner with KVM access.' >&2
  exit 1
fi
: "${ANDROID_HOME:?Android SDK is required}" "${RUNNER_TEMP:?Use an isolated runner}"
export PATH="$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
export ANDROID_AVD_HOME
ANDROID_AVD_HOME="$(mktemp -d "$RUNNER_TEMP/yondo-avd.XXXXXXXX")"
serial=emulator-5554
if adb devices | grep -q '^emulator-5554[[:space:]]'; then
  echo 'A clean emulator slot is required.' >&2
  exit 1
fi
image='system-images;android-35;google_apis;x86_64'
sdkmanager "$image" 'emulator' 'platform-tools' > "$ANDROID_AVD_HOME/sdk.log"
emulator -accel-check
printf 'no\n' | avdmanager create avd --name yondo_review --package "$image" --device pixel_5
emulator @yondo_review -port 5554 -accel on -no-window -no-audio -no-boot-anim -no-snapshot \
  -gpu swiftshader_indirect -camera-back none -camera-front none -cores 2 -memory 2048 \
  > "$ANDROID_AVD_HOME/emulator.log" 2>&1 &
pid=$!
cleanup() {
  if kill -0 "$pid" 2>/dev/null; then
    adb -s "$serial" emu kill >/dev/null 2>&1 || kill "$pid" 2>/dev/null || true
  fi
}
trap cleanup EXIT
timeout 180 adb -s "$serial" wait-for-device
for ((i=0; i<120; i++)); do
  kill -0 "$pid"
  if [[ "$(adb -s "$serial" shell getprop sys.boot_completed | tr -d '\r')" == '1' ]]; then
    adb -s "$serial" shell cmd connectivity airplane-mode enable
    echo 'AVD booted, running with loopback only'
    # Fresh review install and temporary API per case. Both must pass.
    result=0
    for submit in enter button; do
      echo "Checking password submission via $submit"
      timeout 480 python e2e/android_smoke.py --apk "$1" --submit "$submit" || result=1
    done
    exit "$result"
  fi
  sleep 2
done
echo 'Emulator boot timed out' >&2
exit 1
