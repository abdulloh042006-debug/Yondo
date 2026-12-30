"""Drive a fresh, isolated x86_64 AVD only. Never log the UI tree or account data."""

import argparse
import os
import re
import secrets
import socket
import sqlite3
import subprocess
import sys
import tempfile
import time
from contextlib import closing
from pathlib import Path
from xml.etree import ElementTree as ET

from android_manifest import require
from android_review import APP, ORIGIN, check_environment, inspect_apk

SERIAL = "emulator-5554"
ROOT = Path(__file__).resolve().parents[3]
PORT = "tcp:8765"


def adb(*args, stdin=None, timeout=30):
    result = subprocess.run(["adb", "-s", SERIAL, *args], check=False, input=stdin, capture_output=True, timeout=timeout)
    require(result.returncode == 0, "ADB command failed: " + args[0])
    return result.stdout.decode(errors="replace").strip()


def shell(*args):
    return adb("shell", *args)


def nodes():
    # No screenshot or shared storage dump. Restrict interactions to the app.
    output = shell("-tt", "uiautomator", "dump", "/dev/tty")
    start, end = output.find("<hierarchy"), output.rfind("</hierarchy>")
    if start < 0 or end < 0:
        return []
    tree = ET.fromstring(output[start:end + len("</hierarchy>")])
    return [n.attrib for n in tree.iter("node") if n.get("package") == APP]


def find(label, attempts=8, *, field=False, button=False):
    for _ in range(attempts):
        for node in nodes():
            if field and node.get("class") != "android.widget.EditText":
                continue
            if button and node.get("class") != "android.widget.Button":
                continue
            if any(re.search(label, node.get(attr, "")) for attr in ("content-desc", "text")):
                return node
        time.sleep(0.4)
    # All labels are static product strings. Never include the XML on failure.
    raise RuntimeError("Expected visible control: " + label)


def tap(node):
    x, y, right, bottom = map(int, re.findall(r"-?\d+", node["bounds"]))
    require(0 <= x < right <= 720 and 0 <= y < bottom <= 1600, "Control is out of bounds")
    shell("input", "tap", str((x + right) // 2), str((y + bottom) // 2))


def enter(label, value):
    require(re.fullmatch("[a-zA-Z0-9]+", value), "Invalid fixture input")
    tap(find(label, field=True))
    # Keep the random value out of the host command line and logs.
    adb("shell", "-T", stdin=("input text " + value + "\nexit\n").encode())


def fixture():
    # Reuse the browser seed, consent and registration helper on this run's disposable server.
    username = "qa" + secrets.token_hex(6)
    password = "Y9" + secrets.token_hex(12)
    source = """
import { demoNumber } from '../web/e2e/login.mjs';
import { api, codeSession } from './e2e/demo.mjs';
const [username, password] = process.env.REVIEW_LOGIN.split(' ');
const base = process.env.EXPO_PUBLIC_API_URL;
const pair = await codeSession(base, demoNumber('CUSTOMER'));
await api(base, '/auth/registration', { username, password }, pair.access_token);
await api(base, '/auth/profile', { ui_locale: 'en' }, pair.access_token, 'PUT');
const push = await api(base, '/push/config', undefined, null, 'GET');
if (push.android.enabled) throw new Error('Android push must be off');
"""
    result = subprocess.run(["node", "--input-type=module"], check=False, input=source.encode(),
                            env={**os.environ, "REVIEW_LOGIN": username + " " + password},
                            capture_output=True, timeout=45)
    require(result.returncode == 0, "Local DEMO fixture failed")
    return username, password


def launch():
    require("Status: ok" in shell("am", "start", "-W", "-n", APP + "/.MainActivity"), "Launch failed")


def process_state(pid):
    if pid in shell("pidof " + APP + " || true").split():
        focus = next((line for line in shell("dumpsys", "window", "windows").splitlines()
                      if "mCurrentFocus=" in line), "")
        if not focus:
            return "running"
        if APP in focus:
            return "running app-window"
        if "permissioncontroller" in focus:
            return "running permission-dialog"
        return "running other-window"
    # Only this emulator process. No log lines, messages or stack contents leave memory.
    output = adb("logcat", "-d", "-b", "crash", "-b", "main", "--pid=" + pid,
                 "-v", "brief", "AndroidRuntime:E", "ReactNativeJS:E", "ReactNative:E", "*:S")
    signatures = (
        "FATAL EXCEPTION", "JavascriptException", "IllegalStateException", "IllegalArgumentException",
        "SecurityException", "RuntimeException", "NullPointerException", "OutOfMemoryError",
        "ReferenceError", "TypeError", "RangeError", "Invariant Violation", "is not a function",
        "Cannot read property", "doesn't exist", "Firebase", "Notifications", "SecureStore",
        "NativeAnimated", "Reanimated", "ReactNativeJS", "Intl", "Hermes", "URLSearchParams",
        "requestAnimationFrame", "AbortController", "structuredClone", "setNotificationHandler",
        "addPushTokenListener", "getLastNotificationResponse", "clearLastNotificationResponse",
    )
    flags = [name for name in signatures if name.lower() in output.lower()]
    # Restrict release-code locations to numeric Hermes offsets in the embedded JS bundle.
    frames = re.findall(r"index\.android\.bundle:1:(\d{1,7})\b", output)
    locations = ",".join(dict.fromkeys(frames[:8]))
    return "stopped " + ",".join(flags) + (" bundle-offsets=" + locations if locations else "")


def login_state(db, username, password):
    # Match known labels in memory. Never print a text field, ID, DB row or UI tree.
    screen = nodes()
    labels = {
        "login": "Sign in to Yondo", "invalid": "The username or password is incorrect.",
        "setup": "Create a username and password", "dob": "Enter your date of birth",
        "age": "Yondo is for 18+", "consent": "Please accept the documents",
        "offline": "No connection. Check your internet and try again.", "retry": "Try again",
        "loading": "Loading", "favourites": "Favourites", "bookings": "Bookings", "profile": "Profile",
        "uz-dock": "Sevimlilar", "ru-dock": "Избранное", "guest": "Sign in",
    }
    visible = {n.get(k, "") for n in screen if n.get("class") != "android.widget.EditText"
               for k in ("text", "content-desc")}
    flags = [key for key, label in labels.items() if label in visible]
    flags.append("app-visible" if screen else "no-app-controls")
    for node in screen:
        if node.get("class") != "android.widget.EditText":
            continue
        value = node.get("text", "")
        if node.get("password") == "true":
            flags.append("password-filled" if len(value) == len(password) else "password-incomplete")
            if node.get("focused") == "true":
                flags.append("password-focused")
        elif node.get("content-desc", "").startswith("Username or phone number"):
            flags.append("username-match" if value == username else "username-mismatch")
    if "mInputShown=true" in shell("dumpsys", "input_method"):
        flags.append("ime-visible")
    # Aggregate booleans from this run's fresh local database only.
    with closing(sqlite3.connect(db.as_uri() + "?mode=ro", uri=True)) as conn:
        if conn.execute("SELECT 1 FROM auth_sessions WHERE via='password' AND revoked_at IS NULL").fetchone():
            flags.append("password-session")
        if conn.execute("SELECT 1 FROM password_login_guards WHERE failed_attempts > 0").fetchone():
            flags.append("rejected")
    return ",".join(flags)


def smoke(apk, db, submit):
    require(shell("getprop", "ro.kernel.qemu") == "1", "An emulator is required")
    require(shell("getprop", "ro.product.cpu.abi") == "x86_64", "Expected an x86_64 emulator")
    require(not shell("pm", "list", "packages", APP), "Requires a clean emulator")
    require(PORT not in adb("reverse", "--list"), "Reverse port already in use")
    shell("wm", "size", "720x1600")
    shell("wm", "density", "320")
    shell("settings", "put", "secure", "show_ime_with_hard_keyboard", "1")
    shell("settings", "put", "secure", "autofill_service", "null")
    shell("input", "keyevent", "KEYCODE_WAKEUP")
    shell("wm", "dismiss-keyguard")
    require("Success" in adb("install", str(apk), timeout=150), "Review APK installation failed")
    try:
        sign_in(db, submit)
    finally:
        require("Success" in adb("uninstall", APP), "Cannot clean the isolated review install")


def sign_in(db, submit):
    username, password = fixture()
    adb("reverse", PORT, PORT)
    try:
        require(PORT in adb("reverse", "--list"), "Missing loopback tunnel")
        launch()
        find(r"DEMO (Madina|Jasur)", attempts=20)
        print("PASS native anonymous discovery using the disposable API", flush=True)
        tap(find(r"^(Kirish|Kiriş)$"))
        tap(find(r"^EN( — English)?$"))
        pid = shell("pidof", APP)
        require(re.fullmatch(r"[0-9]+", pid), "Expected one running review app")
        enter("^Username or phone number", username)
        enter("^Password$", password)
        if submit == "enter":
            # Keep the original timing between text entry and the physical key event.
            shell("input", "keyevent", "KEYCODE_ENTER")
        else:
            print("Before", submit, login_state(db, username, password), flush=True)
            if "mInputShown=true" in shell("dumpsys", "input_method"):
                shell("input", "keyevent", "KEYCODE_BACK")
            tap(find("^Sign in$", button=True))
        try:
            find("^Favourites")
            find(r"DEMO (Madina|Jasur)")
        finally:
            print("After", submit, login_state(db, username, password), process_state(pid), flush=True)
        tap(find("^Bookings"))
        find("^Details:")
        print("PASS native English password sign-in and seeded booking list", flush=True)
        tap(find("^Profile"))
        tap(find("^Settings$"))
        tap(find(r"^Theme\. Same as the device"))
        tap(find("^Yondo night"))
        find(r"^Theme\. Yondo night")
        shell("am", "force-stop", APP)
        launch()
        tap(find("^Profile", attempts=15))
        tap(find("^Settings$"))
        find(r"^Theme\. Yondo night")
        print("PASS native Profile, Settings and saved session, language and night theme after restart")
        tap(find(r"^Language\. English"))
        tap(find("^Русский$"))
        find("^Избранное")
        tap(find("^Поиск$"))
        find(r"DEMO (Madina|Jasur)")
        find("^Избранное")
        print("PASS native discovery in English and Russian with seeded profiles")
    finally:
        adb("reverse", "--remove", PORT)


def run(apk, submit="enter"):
    check_environment()
    if apk is not None:
        inspect_apk(apk, "x86_64")
    # Keep even an interrupted child confined to the test's private directory.
    with tempfile.TemporaryDirectory(prefix="yondo-review-") as work:
        run_isolated(apk, work, submit)
        require(not any(Path(work).glob("yondo-e2e-*")), "Temporary server data left behind")
    print("PASS isolated API stopped and temporary DEMO database removed")


def run_isolated(apk, work, submit):
    # Abort if something else owns the port. The seed process also has to bind successfully.
    with socket.socket() as probe:
        # Match uvicorn on Linux. Allow a previous test's TIME_WAIT socket,
        # while retaining exclusive access against any listening service.
        probe.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        probe.bind(("127.0.0.1", 8765))
        probe.listen(1)
    env = {**os.environ, "TMPDIR": work, "PYTHONPATH": str(ROOT / "apps/api/src"),
           "YONDO_AUTH_REQUIRE_PASSWORD_SETUP": "true", "YONDO_WEB_DIST": str(ROOT / "apps/web/dist")}
    require((Path(env["YONDO_WEB_DIST"]) / "index.html").is_file(), "Build Web first")
    server = subprocess.Popen([sys.executable, "-u", "e2e/server.py", "8765", "--temporary"],
                              cwd=ROOT / "apps/web", env=env, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    try:
        for line in server.stdout:
            if line.strip() == b"SEED_DONE":
                break
        else:
            raise RuntimeError("Isolated backend seed failed")
        for _ in range(100):
            require(server.poll() is None, "Backend exited")
            with socket.socket() as client:
                if client.connect_ex(("127.0.0.1", 8765)) == 0:
                    break
            time.sleep(0.2)
        else:
            raise RuntimeError("Isolated backend did not start")
        if apk is None:
            fixture()
            print("PASS same-revision disposable API, customer registration, consent, locale and FCM off")
        else:
            print("Isolated backend ready at " + ORIGIN, flush=True)
            db, = Path(work).glob("yondo-e2e-*/demo.db")
            smoke(apk, db, submit)
    finally:
        server.terminate()
        try:
            server.wait(timeout=20)
        except subprocess.TimeoutExpired:
            server.kill()
            server.wait()
            raise


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--fixture-only", action="store_true")
    group.add_argument("--apk", type=Path)
    parser.add_argument("--submit", choices=["enter", "button"], default="enter")
    args = parser.parse_args()
    run(args.apk, args.submit)
