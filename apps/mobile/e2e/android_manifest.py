"""Read-only checks after Expo Android prebuild. Run from apps/mobile."""

from pathlib import Path
from xml.etree import ElementTree as ET

ANDROID = "{http://schemas.android.com/apk/res/android}"
TOOLS = "{http://schemas.android.com/tools}"
MAIN = Path("android/app/src/main")
BLOCKED = {"android.permission." + name for name in (
    "CAMERA", "RECORD_AUDIO", "READ_EXTERNAL_STORAGE", "WRITE_EXTERNAL_STORAGE",
    "SYSTEM_ALERT_WINDOW", "READ_MEDIA_IMAGES", "READ_MEDIA_VIDEO",
    "FOREGROUND_SERVICE_MEDIA_PLAYBACK", "FOREGROUND_SERVICE_MICROPHONE",
)}


def require(ok, message):
    if not ok:
        raise RuntimeError(message)


def check_prebuild():
    manifest = ET.parse(MAIN / "AndroidManifest.xml")
    app = manifest.find("application")
    require(app is not None, "Application is missing")
    permissions = {
        item.get(ANDROID + "name") for item in manifest.findall("uses-permission")
        if item.get(TOOLS + "node") != "remove"
    }
    require(not permissions & BLOCKED, "Unexpected media, overlay or storage permission")
    require(not any(item.get(ANDROID + "foregroundServiceType") in {"mediaPlayback", "microphone"}
                    for item in app.findall("service")), "Unexpected background audio service")
    require(app.get(ANDROID + "usesCleartextTraffic") != "true", "Global cleartext is forbidden")
    require(app.get(ANDROID + "fullBackupContent") == "@xml/secure_store_backup_rules" and
            app.get(ANDROID + "dataExtractionRules") == "@xml/secure_store_data_extraction_rules",
            "SecureStore backup exclusions missing")
    strings = ET.parse(MAIN / "res/values/strings.xml")
    require(strings.findtext("./string[@name='expo_system_ui_user_interface_style']") == "automatic",
            "The system theme is not available")
    require((MAIN / "res/raw/yondo_notify.mp3").read_bytes() == Path("assets/sounds/yondo_notify.mp3").read_bytes(),
            "Notification sound missing or changed")
    print("PASS prebuild permissions, foreground sound, system theme and backup policy")
    return manifest


if __name__ == "__main__":
    check_prebuild()
