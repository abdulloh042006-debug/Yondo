"""Prepare only the generated Review project and verify its compiled APK."""

import argparse
import hashlib
import os
import re
import subprocess
from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import ZipFile

from android_manifest import ANDROID, BLOCKED, MAIN, TOOLS, check_prebuild, require

APP = "uz.yondo.app.review"
ORIGIN = "http://127.0.0.1:8765"
NETWORK = MAIN / "res/xml/yondo_review.xml"


def check_environment():
    require(os.getenv("YONDO_ANDROID_REVIEW") == "1" and os.getenv("EXPO_NO_DOTENV") == "1",
            "Use the isolated review build")
    require(os.getenv("EXPO_PUBLIC_API_URL") == os.getenv("EXPO_PUBLIC_WEB_URL") == ORIGIN,
            "Use the same loopback API and Web origin")
    require(not Path("google-services.json").exists() and not os.getenv("GOOGLE_SERVICES_JSON"),
            "Firebase must be absent")
    gradle = Path("android/app/build.gradle").read_text()
    require(f"applicationId '{APP}'" in gradle and f"namespace '{APP}'" in gradle,
            "Refusing to modify the regular Android project")


def prepare():
    check_environment()
    manifest = check_prebuild()
    app = manifest.find("application")
    key = ANDROID + "networkSecurityConfig"
    require(key not in app.attrib and not NETWORK.exists(), "Expected a fresh prebuild")
    NETWORK.parent.mkdir(exist_ok=True)
    NETWORK.write_text("""<network-security-config>
    <base-config cleartextTrafficPermitted="false" />
    <domain-config cleartextTrafficPermitted="true">
        <domain includeSubdomains="false">127.0.0.1</domain>
    </domain-config>
</network-security-config>
""")
    ET.register_namespace("android", ANDROID[1:-1])
    ET.register_namespace("tools", TOOLS[1:-1])
    app.set(key, "@xml/yondo_review")
    manifest.write(MAIN / "AndroidManifest.xml", encoding="utf-8", xml_declaration=True)
    print("PASS separate review package, cleartext only for 127.0.0.1, no Firebase")


def inspect_apk(apk, abi):
    check_environment()
    check_prebuild()
    tools = Path(os.environ["ANDROID_HOME"]) / "build-tools" / "37.0.0"

    def dump(section):
        return subprocess.check_output([tools / "aapt", "dump", section, apk], text=True)

    subprocess.run([tools / "apksigner", "verify", apk], check=True)
    require(f"package: name='{APP}'" in dump("badging"), "Wrong APK package")
    permissions = set(re.findall(r"name='([^']+)'", dump("permissions")))
    require("android.permission.INTERNET" in permissions and not permissions & BLOCKED,
            "Check the merged APK permissions")
    require("string/google_app_id" not in dump("resources"), "Unexpected Firebase configuration")
    with ZipFile(apk) as archive:
        libs = {name for name in archive.namelist() if name.startswith("lib/") and name.endswith(".so")}
        require({name.split("/")[1] for name in libs} == {abi}, "Wrong ABI or missing native code")
        for prefix in ("libreactnative", "libhermes", "libexpo-modules-core", "libappmodules"):
            require(any(name.startswith(f"lib/{abi}/{prefix}") for name in libs), "Missing " + prefix)
        bundle = archive.read("assets/index.android.bundle")
        require(ORIGIN.encode() in bundle and b"yondo-demo.onrender.com" not in bundle,
                "The embedded client must use loopback")
        require("res/xml/yondo_review.xml" in archive.namelist(), "Missing network policy")
    with apk.open("rb") as stream:
        digest = hashlib.file_digest(stream, "sha256").hexdigest()
    print(f"PASS signed review package {APP} ABI={abi} libraries={len(libs)} "
          f"origin={ORIGIN} Firebase=off SHA256={digest}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="action", required=True)
    commands.add_parser("prepare")
    inspect = commands.add_parser("check")
    inspect.add_argument("apk", type=Path)
    inspect.add_argument("abi", choices=["arm64-v8a", "x86_64"])
    args = parser.parse_args()
    if args.action == "prepare":
        prepare()
    else:
        inspect_apk(args.apk, args.abi)
