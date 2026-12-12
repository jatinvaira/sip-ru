import os
import platform
import stat
import subprocess
import sys
import urllib.request
from pathlib import Path

from family_sip_cli import __version__

REPO = "jatinvaira/sip-ru"


def _asset_for_platform():
    system = platform.system().lower()
    machine = platform.machine().lower()
    is_x64 = machine in ("x86_64", "amd64")
    if system == "windows" and is_x64:
        return "calld-x86_64-pc-windows-msvc.exe", "calld.exe"
    if system == "linux" and is_x64:
        return "calld-x86_64-unknown-linux-gnu", "calld"
    return None, None


def _ensure_binary() -> Path:
    asset, dest_name = _asset_for_platform()
    if not asset or not dest_name:
        sys.stderr.write(
            f"[family-sip] Unsupported platform {platform.system()}/{platform.machine()}. "
            f"Build from source: https://github.com/{REPO}\n"
        )
        sys.exit(1)

    bin_dir = Path.home() / ".family-sip" / "bin" / f"v{__version__}"
    bin_path = bin_dir / dest_name
    if bin_path.exists():
        return bin_path

    bin_dir.mkdir(parents=True, exist_ok=True)
    url = f"https://github.com/{REPO}/releases/download/v{__version__}/{asset}"
    tmp_path = bin_path.with_suffix(bin_path.suffix + ".tmp")
    sys.stderr.write(f"[family-sip] Downloading {asset} (v{__version__})...\n")
    try:
        req = urllib.request.Request(
            url, headers={"User-Agent": "family-sip-pypi-cli"}
        )
        with urllib.request.urlopen(req, timeout=60) as resp, open(tmp_path, "wb") as f:
            while True:
                chunk = resp.read(65536)
                if not chunk:
                    break
                f.write(chunk)
        os.replace(tmp_path, bin_path)
        if platform.system().lower() != "windows":
            bin_path.chmod(bin_path.stat().st_mode | stat.S_IXUSR | stat.S_IXGRP | stat.S_IXOTH)
    except Exception as exc:
        if tmp_path.exists():
            tmp_path.unlink(missing_ok=True)
        sys.stderr.write(
            f"[family-sip] Failed to download {url}: {exc}\n"
            f"Download manually from https://github.com/{REPO}/releases\n"
        )
        sys.exit(1)
    return bin_path


def main():
    bin_path = _ensure_binary()
    proc = subprocess.run([str(bin_path), *sys.argv[1:]])
    sys.exit(proc.returncode)


if __name__ == "__main__":
    main()
