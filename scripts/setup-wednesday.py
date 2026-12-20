#!/usr/bin/env python3
import getpass
import os
import shutil
import sys
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime
from pathlib import Path

BANNER_BLUE = "\033[94m" if sys.stdout.isatty() else ""
BANNER_RESET = "\033[0m" if sys.stdout.isatty() else ""

ROOT = Path(__file__).resolve().parents[1]
ENV = ROOT / "config" / ".env"

# Terminal colours
COLOR_ENABLED = sys.stdout.isatty()
RESET = "\033[0m" if COLOR_ENABLED else ""
RED = "\033[91m" if COLOR_ENABLED else ""
YELLOW = "\033[93m" if COLOR_ENABLED else ""
WHITE = "\033[97m" if COLOR_ENABLED else ""
LIGHT_BLUE = "\033[94m" if COLOR_ENABLED else ""

def paint(text, color):
    return f"{color}{text}{RESET}"

DEFAULTS = {
    "AI_MODE": "local",
    "LOCAL_AI_ENABLED": "true",
    "LOCAL_AI_BASE_URL": "http://127.0.0.1:8080/v1",
    "LOCAL_AI_MODEL": "hell-bot-local",
    "CLOUD_AI_ENABLED": "false",
    "CLOUD_AI_BASE_URL": "https://api.openai.com/v1",
    "CLOUD_AI_MODEL": "",
    "CLOUD_AI_API_KEY": "",
}

def read_env():
    values = {}
    if ENV.exists():
        for line in ENV.read_text().splitlines():
            stripped = line.strip()
            if not stripped or stripped.startswith("#") or "=" not in stripped:
                continue
            key, value = stripped.split("=", 1)
            values[key.strip()] = value.strip().strip('"').strip("'")
    return values

def ask(label, default=""):
    suffix = f" [{default}]" if default else ""
    answer = input(f"{paint(label, LIGHT_BLUE)}{paint(suffix, YELLOW)}: ").strip()
    return answer if answer else default

def valid_url(value, allow_http=True):
    try:
        parsed = urllib.parse.urlparse(value)
        return (
            parsed.scheme in (("http", "https") if allow_http else ("https",))
            and bool(parsed.netloc)
            and not parsed.username
            and not parsed.password
        )
    except ValueError:
        return False

def test_provider(name, base_url, api_key):
    url = base_url.rstrip("/") + "/models"
    headers = {"Accept": "application/json"}
    if api_key:
        headers["Authorization"] = "Bearer " + api_key

    request = urllib.request.Request(url, headers=headers)
    try:
        with urllib.request.urlopen(request, timeout=6) as response:
            if response.status == 200:
                print(f"[OK] {name}: API connection successful")
                return True
            print(f"[WARN] {name}: HTTP {response.status}")
    except urllib.error.HTTPError as exc:
        print(f"[WARN] {name}: HTTP {exc.code}")
    except Exception as exc:
        print(f"[WARN] {name}: connection unavailable ({type(exc).__name__})")
    return False

def save_env(values):
    lines = ENV.read_text().splitlines() if ENV.exists() else []
    written = set()
    output = []

    for line in lines:
        stripped = line.strip()
        if stripped and not stripped.startswith("#") and "=" in line:
            key = line.split("=", 1)[0].strip()
            if key in values:
                output.append(f"{key}={values[key]}")
                written.add(key)
                continue
        output.append(line)

    for key, value in values.items():
        if key not in written:
            output.append(f"{key}={value}")

    temporary = ENV.with_suffix(".env.tmp")
    temporary.write_text("\n".join(output) + "\n")
    os.chmod(temporary, 0o600)
    temporary.replace(ENV)
    os.chmod(ENV, 0o600)

def main():
    print()
    print(BANNER_BLUE + "=" * 48 + BANNER_RESET)
    print(BANNER_BLUE + "          WEDNESDAY AI SETUP" + BANNER_RESET)
    print(BANNER_BLUE + "=" * 48 + BANNER_RESET)
    print(paint("Existing configuration and memory will be preserved.", RED))
    print()

    if not ENV.exists():
        ENV.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(ROOT / "config" / ".env.example", ENV)
        os.chmod(ENV, 0o600)
        print("[+] Created config/.env from the example template.")

    original = read_env()
    values = dict(DEFAULTS)
    values.update(original)

    current_mode = values.get("AI_MODE", "local").lower()
    if current_mode not in ("local", "cloud", "hybrid"):
        current_mode = "local"

    print(f"{paint(chr(49), YELLOW)}{paint(chr(46), WHITE)} {paint(chr(76) + chr(111) + chr(99) + chr(97) + chr(108) + chr(32) + chr(65) + chr(73) + chr(32) + chr(111) + chr(110) + chr(108) + chr(121), LIGHT_BLUE)}")
    print(f"{paint(chr(50), YELLOW)}{paint(chr(46), WHITE)} {paint(chr(67) + chr(108) + chr(111) + chr(117) + chr(100) + chr(32) + chr(65) + chr(73) + chr(32) + chr(111) + chr(110) + chr(108) + chr(121), LIGHT_BLUE)}")
    print(f"{paint(chr(51), YELLOW)}{paint(chr(46), WHITE)} {paint(chr(72) + chr(121) + chr(98) + chr(114) + chr(105) + chr(100) + chr(32) + chr(40) + chr(108) + chr(111) + chr(99) + chr(97) + chr(108) + chr(32) + chr(102) + chr(105) + chr(114) + chr(115) + chr(116) + chr(44) + chr(32) + chr(99) + chr(108) + chr(111) + chr(117) + chr(100) + chr(32) + chr(102) + chr(97) + chr(108) + chr(108) + chr(98) + chr(97) + chr(99) + chr(107) + chr(41), LIGHT_BLUE)}")
    choices = {"1": "local", "2": "cloud", "3": "hybrid"}
    reverse = {v: k for k, v in choices.items()}
    print(paint(f"Current mode: {current_mode}", LIGHT_BLUE))
    selection = ask("Choose AI mode (1/2/3)", reverse[current_mode])
    if selection not in choices:
        print("[ERROR] Invalid mode selection.")
        return 2
    mode = choices[selection]

    local_enabled = mode in ("local", "hybrid")
    cloud_enabled = mode in ("cloud", "hybrid")

    if local_enabled:
        print()
        print("--- LOCAL AI ---")
        local_url = ask("Local API URL", values["LOCAL_AI_BASE_URL"])
        if not valid_url(local_url):
            print("[ERROR] Invalid local API URL.")
            return 2

        local_model = ask("Local model identifier", values["LOCAL_AI_MODEL"])
        if not local_model:
            print("[ERROR] Local model identifier cannot be empty.")
            return 2

        values.update({
            "LOCAL_AI_ENABLED": "true",
            "LOCAL_AI_BASE_URL": local_url.rstrip("/"),
            "LOCAL_AI_MODEL": local_model,
        })
    else:
        values["LOCAL_AI_ENABLED"] = "false"

    if cloud_enabled:
        print()
        print("--- CLOUD AI ---")
        cloud_url = ask("Cloud API URL", values["CLOUD_AI_BASE_URL"])
        if not valid_url(cloud_url):
            print("[ERROR] Invalid cloud API URL.")
            return 2
        if not cloud_url.startswith("https://"):
            print("[ERROR] Cloud API must use HTTPS.")
            return 2

        cloud_model = ask("Cloud model identifier", values["CLOUD_AI_MODEL"])
        if not cloud_model:
            print("[ERROR] Cloud model identifier cannot be empty.")
            return 2

        existing_key = values.get("CLOUD_AI_API_KEY", "")
        if existing_key:
            print("A cloud API key is already configured.")
            print("Press Enter to keep it, enter a new key, or '-' to clear it.")
        else:
            print("Enter your cloud API key. Input will be hidden.")

        entered_key = getpass.getpass("Cloud API key: ")
        if entered_key == "-":
            api_key = ""
        elif entered_key:
            api_key = entered_key
        else:
            api_key = existing_key

        if not api_key:
            print("[ERROR] Cloud mode requires an API key.")
            return 2

        values.update({
            "CLOUD_AI_ENABLED": "true",
            "CLOUD_AI_BASE_URL": cloud_url.rstrip("/"),
            "CLOUD_AI_MODEL": cloud_model,
            "CLOUD_AI_API_KEY": api_key,
        })
    else:
        values["CLOUD_AI_ENABLED"] = "false"

    print()
    print("--- CONNECTION TESTS ---")
    failures = []

    if local_enabled and not test_provider(
        "Local AI", values["LOCAL_AI_BASE_URL"], ""
    ):
        failures.append("Local AI")

    if cloud_enabled and not test_provider(
        "Cloud AI", values["CLOUD_AI_BASE_URL"],
        values["CLOUD_AI_API_KEY"]
    ):
        failures.append("Cloud AI")

    if failures:
        print()
        print("Some connection tests failed: " + ", ".join(failures))
        print("The settings can still be saved, but AI may not work yet.")
        proceed = ask("Save configuration anyway? (y/N)", "n").lower()
        if proceed not in ("y", "yes"):
            print("Setup cancelled. Existing configuration was preserved.")
            return 1

    values["AI_MODE"] = mode

    print()
    print("--- CONFIGURATION SUMMARY ---")
    print("AI mode:", mode)
    print("Local AI:", "enabled" if local_enabled else "disabled")
    print("Cloud AI:", "enabled" if cloud_enabled else "disabled")
    print("API keys: hidden")
    print("Memory database: preserved")
    print()

    confirm = ask("Save these settings? (y/N)", "n").lower()
    if confirm not in ("y", "yes"):
        print("Setup cancelled. Existing configuration was preserved.")
        return 0

    backup = None
    if ENV.exists():
        stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
        backup = ENV.with_name(f".env.backup-{stamp}")
        shutil.copy2(ENV, backup)
        os.chmod(backup, 0o600)

    try:
        save_env(values)
    except Exception:
        if backup and backup.exists():
            shutil.copy2(backup, ENV)
            os.chmod(ENV, 0o600)
        raise

    print()
    print("[OK] WEDNESDAY configuration saved.")
    if backup:
        print("[OK] Backup:", backup.name)

    if mode == "cloud":
        print("[NOTE] Local-only AI tools still require the local model.")
    print()
    print("Next commands:")
    print("  wednesday doctor")
    print("  wednesday restart")
    print()
    return 0

if __name__ == "__main__":
    try:
        sys.exit(main())
    except KeyboardInterrupt:
        print("\nSetup cancelled.")
        sys.exit(130)
