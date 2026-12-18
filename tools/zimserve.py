#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
zimserve.py — локальный сервер для просмотра блокнота Zim в браузере.

Запуск:
    python zimserve.py /путь/к/блокноту

Затем открыть в браузере:
    http://127.0.0.1:8080/__zim/

Что отдаёт сервер:
    /__zim/...          — сам вьюер (папка viewer/ рядом со скриптом)
    /__zim/index.json   — индекс блокнота, генерируется на лету
    /...                — файлы блокнота: страницы .txt, вложения, картинки

Только стандартная библиотека Python, ничего устанавливать не нужно.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import urllib.parse
import webbrowser
from datetime import datetime
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

VIEWER_URL = "/__zim/"
INDEX_URL = "/__zim/index.json"

# Служебные папки, которые не являются страницами блокнота
SKIP_DIRS = {
    ".git", ".zim", ".hg", ".svn", "__pycache__", "__TRASH__", "node_modules",
    ".obsidian", ".stfolder", ".vscode",
}

DEFAULT_PORT = 8080


# --------------------------------------------------------------- блокнот ---

def read_notebook_config(root: str) -> dict:
    """Читает notebook.zim (INI-подобный файл, секция [Notebook])."""
    cfg: dict = {}
    path = os.path.join(root, "notebook.zim")
    try:
        with open(path, "r", encoding="utf-8-sig", errors="replace") as fh:
            for line in fh:
                line = line.strip()
                if not line or line[0] in "#;[":
                    continue
                if "=" in line:
                    key, value = line.split("=", 1)
                    cfg[key.strip().lower()] = value.strip()
    except OSError:
        pass
    return cfg


def build_index(root: str) -> dict:
    """Обходит блокнот и возвращает список страниц + настройки блокнота."""
    pages = []

    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = sorted(
            d for d in dirnames
            if not d.startswith(".") and d not in SKIP_DIRS
        )
        for filename in sorted(filenames):
            if not filename.lower().endswith(".txt"):
                continue

            full = os.path.join(dirpath, filename)
            try:
                stat = os.stat(full)
            except OSError:
                continue

            rel = os.path.relpath(full, root).replace(os.sep, "/")
            name = rel[:-len(".txt")].replace("/", ":")

            pages.append({
                "name": name,
                "path": rel,
                "size": stat.st_size,
                "mtime": int(stat.st_mtime),
            })

    pages.sort(key=lambda p: p["name"].lower())

    cfg = read_notebook_config(root)
    home = cfg.get("home") or (pages[0]["name"] if pages else "")

    return {
        "app": "zimview",
        "version": 1,
        "base": "../",          # вьюер живёт в /__zim/, блокнот — в /
        "generated": datetime.now().isoformat(timespec="seconds"),
        "notebook": {
            "name": cfg.get("name") or os.path.basename(os.path.abspath(root)),
            "home": home,
            "version": cfg.get("version", ""),
            "shared": cfg.get("shared", ""),
        },
        "pages": pages,
    }


# --------------------------------------------------------------- сервер ---

class ZimHandler(SimpleHTTPRequestHandler):
    """Отдаёт вьюер из одной папки, файлы блокнота — из другой."""

    server_version = "ZimView/1.0"
    protocol_version = "HTTP/1.1"

    def __init__(self, *args, notebook: str, viewer: str, **kwargs):
        self.notebook_root = os.path.abspath(notebook)
        self.viewer_root = os.path.abspath(viewer)
        super().__init__(*args, directory=self.notebook_root, **kwargs)

    # -- разбор путей ----------------------------------------------------

    @staticmethod
    def _within(root: str, path: str) -> bool:
        try:
            return os.path.commonpath([root, path]) == root
        except ValueError:      # разные диски в Windows
            return False

    def _safe_path(self, root: str, rel: str) -> str:
        rel = urllib.parse.unquote(rel)
        segments = [s for s in rel.split("/") if s not in ("", ".", "..")]
        full = os.path.join(root, *segments) if segments else root
        if not self._within(root, os.path.abspath(full)):
            return os.path.join(root, "\0forbidden")
        return full

    def translate_path(self, path):
        url_path = urllib.parse.urlsplit(path).path

        if url_path.startswith(VIEWER_URL):
            rest = url_path[len(VIEWER_URL) - 1:]          # оставляем ведущий "/"
            full = self._safe_path(self.viewer_root, rest)
        else:
            rest = url_path
            full = self._safe_path(self.notebook_root, rest)

        # index.html и листинги каталогов обрабатывает базовый класс
        return full

    # -- ответы ----------------------------------------------------------

    def end_headers(self):
        # Блокнот меняется через git — кэш только мешает
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_GET(self):
        url_path = urllib.parse.urlsplit(self.path).path

        if url_path == INDEX_URL:
            self._send_index()
            return

        if url_path == "/__zim":
            self.send_response(302)
            self.send_header("Location", VIEWER_URL)
            self.send_header("Content-Length", "0")
            self.end_headers()
            return

        super().do_GET()

    def _send_index(self):
        try:
            payload = json.dumps(
                build_index(self.notebook_root), ensure_ascii=False
            ).encode("utf-8")
        except Exception as exc:                       # noqa: BLE001
            self.send_error(500, "index error", explain=str(exc))
            return

        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def log_message(self, fmt, *args):
        sys.stderr.write("%s  %s\n" % (self.log_date_time_string(), fmt % args))


# ------------------------------------------------------------------ main ---

def default_viewer_dir() -> str:
    here = os.path.dirname(os.path.abspath(__file__))
    return os.path.join(os.path.dirname(here), "viewer")


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(
        description="Локальный сервер для просмотра блокнота Zim в браузере.",
    )
    parser.add_argument(
        "notebook", nargs="?", default=".",
        help="папка блокнота (та, где лежит notebook.zim)",
    )
    parser.add_argument("--port", type=int, default=DEFAULT_PORT, help="порт (по умолчанию 8080)")
    parser.add_argument("--host", default="127.0.0.1",
                        help="адрес (0.0.0.0 — открыть доступ по локальной сети)")
    parser.add_argument("--viewer", default=None, help="папка вьюера (по умолчанию ../viewer)")
    parser.add_argument("--open", action="store_true", help="открыть браузер после запуска")
    args = parser.parse_args(argv)

    notebook = os.path.abspath(args.notebook)
    viewer = os.path.abspath(args.viewer or default_viewer_dir())

    if not os.path.isdir(notebook):
        print("Нет такой папки: %s" % notebook, file=sys.stderr)
        return 2
    if not os.path.isdir(viewer):
        print("Не найдена папка вьюера: %s" % viewer, file=sys.stderr)
        return 2
    if not os.path.exists(os.path.join(notebook, "notebook.zim")):
        print("Внимание: в папке нет notebook.zim — это не похоже на блокнот Zim.",
              file=sys.stderr)

    index = build_index(notebook)
    handler = lambda *a, **kw: ZimHandler(  # noqa: E731
        *a, notebook=notebook, viewer=viewer, **kw
    )

    try:
        server = ThreadingHTTPServer((args.host, args.port), handler)
    except OSError as exc:
        print("Не удалось занять порт %s: %s" % (args.port, exc), file=sys.stderr)
        return 1

    shown_host = "127.0.0.1" if args.host in ("0.0.0.0", "") else args.host
    url = "http://%s:%s%s" % (shown_host, args.port, VIEWER_URL)

    print("")
    print("  Zim Gateway")
    print("  блокнот: %s" % notebook)
    print("  страниц: %d" % len(index["pages"]))
    print("  адрес:   %s" % url)
    if args.host in ("0.0.0.0", ""):
        print("           (доступно и по IP этого компьютера в локальной сети)")
    print("")
    print("  Остановить: Ctrl+C")
    print("")

    if args.open:
        webbrowser.open(url)

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nОстановлено.")
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
