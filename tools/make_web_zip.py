"""Собирает архив простой (веб) версии Zim Gateway — для Termux и компьютера.

Внутри архива: viewer/, tools/zimserve.py, sample-notebook/, README.md, README.en.md, LICENSE.
Распаковать и запустить:  python tools/zimserve.py <папка блокнота>

Запуск:  python tools/make_web_zip.py [путь к zip]
По умолчанию: dist/zim-gateway-web-<версия из android/app/build.gradle.kts>.zip
"""
import os
import re
import sys
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INCLUDE_DIRS = ("viewer", "sample-notebook")
INCLUDE_FILES = ("tools/zimserve.py", "README.md", "README.en.md", "LICENSE")
SKIP_NAMES = {".DS_Store", "Thumbs.db"}


def app_version():
    path = os.path.join(ROOT, "android", "app", "build.gradle.kts")
    with open(path, encoding="utf-8") as fh:
        text = fh.read()
    match = re.search(r'versionName\s*=\s*"([^"]+)"', text)
    return match.group(1) if match else "dev"


def collect():
    items = []
    for folder in INCLUDE_DIRS:
        base = os.path.join(ROOT, folder)
        for current, dirs, files in os.walk(base):
            dirs[:] = sorted(d for d in dirs if d not in {"__pycache__", ".git"})
            for name in sorted(files):
                if name in SKIP_NAMES:
                    continue
                full = os.path.join(current, name)
                items.append((full, os.path.relpath(full, ROOT).replace(os.sep, "/")))
    for rel in INCLUDE_FILES:
        full = os.path.join(ROOT, rel)
        if not os.path.isfile(full):
            raise SystemExit("Нет файла: " + full)
        items.append((full, rel))
    return items


def main(argv=None):
    args = sys.argv[1:] if argv is None else argv
    version = app_version()
    out = args[0] if args else os.path.join(ROOT, "dist", "zim-gateway-web-%s.zip" % version)
    out = os.path.abspath(out)
    os.makedirs(os.path.dirname(out), exist_ok=True)

    items = collect()
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as zf:
        for full, arc in items:
            zf.write(full, arc)
    print("%s: %d файлов, %d байт" % (out, len(items), os.path.getsize(out)))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
