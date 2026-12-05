"""Build an allowlisted, reproducible extension archive using the standard library."""
import hashlib
import json
from pathlib import Path
import zipfile

ROOT = Path(__file__).resolve().parent.parent
EXTENSION = ROOT / "extension"
RUNTIME_FILES = (
    "manifest.json", "content.js", "content.css", "page-navigation.js",
    "popup.html", "popup.js", "popup.css", "icons/icon16.png", "icons/icon32.png",
    "icons/icon48.png", "icons/icon128.png",
)
DOCUMENTATION_FILES = (
    "LICENSE", "README.md", "PRIVACY.md", "CHANGELOG.md",
    "CONTRIBUTING.md", "SECURITY.md", "docs/ARCHITECTURE.md",
    "docs/RELEASING.md",
    "docs/VALIDATION.md",
    "docs/images/logo.png", "docs/images/popup.png",
)
# The repository separates runtime from tooling. Keep the installable ZIP's
# existing purplify/manifest.json layout so release users need no nested folder.
FILES = {name: EXTENSION / name for name in RUNTIME_FILES}
FILES.update({name: ROOT / name for name in DOCUMENTATION_FILES})


def build():
    version = json.loads((EXTENSION / "manifest.json").read_text(encoding="utf-8"))["version"]
    if not version or any(char not in "0123456789." for char in version):
        raise ValueError("Invalid release version")
    for name, source in FILES.items():
        if not source.is_file():
            raise FileNotFoundError(name)
    output = ROOT / "dist"
    output.mkdir(exist_ok=True)
    archive = output / f"purplify-{version}.zip"
    with zipfile.ZipFile(archive, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as release:
        for name in sorted(FILES):
            data = FILES[name].read_bytes()
            if not name.endswith(".png"):
                data = data.replace(b"\r\n", b"\n")
            # Fixed timestamps and Unix file modes avoid checkout-specific metadata.
            # Compression bytes can still vary between Python/zlib versions.
            entry = zipfile.ZipInfo(f"purplify/{name}", date_time=(2026, 1, 1, 0, 0, 0))
            entry.compress_type = zipfile.ZIP_DEFLATED
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            release.writestr(entry, data, compresslevel=9)
    with zipfile.ZipFile(archive) as release:
        assert release.testzip() is None
        assert set(release.namelist()) == {f"purplify/{name}" for name in FILES}
    digest = hashlib.sha256(archive.read_bytes()).hexdigest()
    checksum = output / f"{archive.name}.sha256"
    checksum.write_text(f"{digest}  {archive.name}\n", encoding="utf-8")
    print(f"Created {archive.name} ({archive.stat().st_size:,} bytes; {len(FILES)} files)")
    print(f"SHA-256: {digest}")


if __name__ == "__main__":
    build()
