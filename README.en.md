# Zim Gateway

[Русский](README.md) · **English**

Access your [Zim Wiki](https://zim-wiki.org/) notebooks from your phone: **Zim Gateway** is a gateway
between the notebook folder that a browser cannot reach and your browser. The browser does the viewing;
the app only provides access: it starts a local HTTP server on `127.0.0.1` and serves the page index,
the notebook files and the web viewer. Read-only.

Unlike [Markor](https://f-droid.org/packages/net.gsantner.markor/), which treats Zim pages as plain text,
here the markup is parsed by Zim's own rules (`zim/formats/wiki.py`): headings, lists and checkboxes,
tables with alignment, syntax-highlighted code blocks, images and attachments, links between pages.

Zim Gateway has two parts:

* the **web viewer** `viewer/` — HTML + JavaScript, runs in any modern browser (Chrome, Safari, Firefox)
  both on a computer and inside the APK (packaged in its `assets`);
* the **APK** `org.zimview.app` — a remote control for Android: a local server on `127.0.0.1`, a shortcut
  to the system browser, notebook folder selection, language switch. The APK has no viewing UI of its own —
  it opens the notebook in the browser.

## Interface language

* **APK:** Settings → “Interface language” → **Русский** / **English**. The language applies immediately to
  both the app and the web page (the viewer URL gets `?lang=ru|en`). If nothing is selected, the system
  language is used: English for an `en` system, Russian otherwise.
* **Web viewer in a browser:** ⋮ → “Язык / Language”. By default it follows the browser language
  (Russian for `ru`, English otherwise). You can also set it explicitly:
  `http://127.0.0.1:8080/__zim/?lang=en`.

## Running on a phone (Termux)

Without `git`: download `zim-gateway-web-<version>.zip` from the GitHub **Releases** page and unpack it
into `~/zim-gateway` — it already contains `viewer/`, `tools/zimserve.py`, the demo notebook, the READMEs
and the license.

```bash
pkg install python
termux-setup-storage          # once: access to the phone storage

cd ~/zim-gateway
python tools/zimserve.py ~/storage/shared/Notes
```

The script prints the address — open it in Chrome (or any browser):
```
http://127.0.0.1:8080/__zim/
```
Then: Chrome menu → **Add to Home screen**. The shortcut opens without an address bar, like a regular app.

To avoid typing the command every time, add to `~/.bashrc`:
```bash
alias zimgateway='python ~/zim-gateway/tools/zimserve.py ~/storage/shared/Notes'
```
For one-tap launching, [Termux:Widget](https://f-droid.org/packages/com.termux.widget/) is handy:
create `~/.shortcuts/zimgateway` with the two lines above — the shortcut appears on the home screen.

## Running on a computer

```powershell
python tools\zimserve.py "%userprofile%\Documents\Notes"
```
Then open <http://127.0.0.1:8080/__zim/>. Useful options:
| Option | What it does |
|:--|:--|
| `--port 9000` | another port |
| `--host 0.0.0.0` | share over the local network (view from a phone without Termux) |
| `--open` | open the browser immediately |
| `--viewer PATH` | use another viewer folder |

## Controls

* **☰** — notebook contents: search by page names, recent, favorites, page tree with counters.
* **⛭ (list)** — table of contents of the current page, if it has more than one heading.
* **⋮** — theme (auto/light/dark), text size, language, favorites, “Refresh notebook” after `git pull`, “About”.
* Links between pages work; external links open in a new tab; images open full-screen.
* In search: Enter runs a full-text search across all pages.
* Copy button: on a code block — in the top-right corner; on a line that is entirely `**bold**`
  or `__marked__` (e.g. `**__command__**`) — right after that line, even in the middle of a paragraph
  or when several such lines go in a row. It copies clean text to the clipboard, without markup.
* The system “Back” button closes a panel or returns to the previous page.

## Supported Zim markup

| Markup | Result |
|:--|:--|
| `====== H1 ======` … `== H5 ==` | headings, table of contents |
| `**bold**`, `//italic//`, `__marked__`, `~~strikethrough~~` | text styling; `__` is a yellow highlight, like `[Tag mark]` in Zim |
| `''monospace''` | inline code |
| `_{sub}`, `^{sup}`, `@tag` | subscript, superscript, tags |
| `* item`, `1. item`, `a. item`, nesting with tabs | lists |
| `[ ]`, `[x]`, `[*]`, `[>]`, `[<]` | checkboxes (view only) |
| `'''` … `'''` | verbatim block |
| `{{{code: lang=... }}` … `}}}` | syntax-highlighted code block (bash, python, js, json, ini, sql, java, kotlin, c/cpp, html, css, yaml, go, rust, ruby, php, lua) |
| `\|cell\|cell\|` + a `\|:--\|--:\|` row | table with alignment, `\|` inside a cell, line-break marker `<` |
| `----` | horizontal rule |
| `{{./image.png}}`, `?width=`, `?height=`, `{{file.pdf}}` | images and attachments; paths are relative to the page folder (`./` — next to the `.txt`, `../` — one level up); both `/` and `\` work |
| `[[Page]]`, `[[Page\|label]]`, `[[]]` variants `+`, `:`, `..`, external URLs | links; broken ones are dashed; spaces and `_` in names are interchangeable |
| `[[../file.pdf\|label]]`, `[[..\file.zip]]` | notebook attachment — opened as a file |
| `[[/etc/file]]`, `[[~/file]]`, `[[C:\file]]` | a path on the computer — shown as a reference, not a link (like `is_path_re` in Zim) |
| `{{id: name}}` | anchor |

## What is not supported

* Editing, creating pages, syncing — intentionally.
* Rendering formulas, ditaa/mermaid diagrams and other Zim objects: their content is shown as text.
* Markdown (`.md`) pages — only `.txt` files in native Zim format are indexed.
* Interwiki links (`[[wp?…]]`) — shown as text.
* Opening files outside the notebook (`[[/etc/…]]`, `[[C:\…]]`): they do not exist on the phone — the path is shown as a reference.

## Layout
```
viewer/              the viewer: index.html, zimview.js, zimview.css, icons, manifest, service worker
android/             the APK: local notebook server + shortcut to the system browser (see below)
tools/zimserve.py    server for the PWA: notebook files + index.json
tools/make_web_zip.py  builds the web version archive (viewer + zimserve.py + README + LICENSE) for releases
sample-notebook/     demo notebook (opens right after start)
tests/               markup parser tests (node)
graphic/new_icon.png source app icon (android/make_icons.py generates all sizes from it)
LICENSE              GNU GPL v2 text
README.md / README.en.md  Russian and English documentation
.github/workflows/   release.yml — tests, build and release publishing on a v* tag
```
## APK

Instead of Termux: the app starts the same kind of local server on `127.0.0.1` as `tools/zimserve.py`
and opens the notebook in the **system browser** (Chrome). There is no viewing UI of its own — the viewer
is the same `viewer/`, and the browser handles links, table of contents and search. The app screen is
a remote control: start/stop the server, open the notebook, set the path, choose the language and
configure file access.

Installation:

1. Copy `zim-gateway-1.4.apk` to the phone and open it (allow installing from this source).
   Notebook settings are stored in the phone storage and survive app removal.
2. On first launch, grant file access: **Settings → All files** (Android 11+) or the storage read
   permission (Android 10 and older). Without it the notebook is not visible.
3. The app searches for `notebook.zim` in the phone storage; if it does not find one, enter the path
   manually (the default is `/storage/emulated/0/backups/Notes`).
4. The **“Open notebook in browser”** button starts the server and opens the notebook in the browser;
   you can return to it from this screen, from the notification (“Open” when the tab is closed) or from
   the Chrome shortcut. The server runs in the background until stopped with “Stop server” on the screen
   or in the notification. Android 13+ asks for notification permission on the first launch.
5. The interface language is switched in **Settings** (“Русский” / “English” buttons); the chosen
   language is passed to the web page as well.

Good to know:

* The `INTERNET` permission is required: without it Android does not even allow opening a socket on
  `127.0.0.1`. The server listens on `127.0.0.1` only — it is unreachable from outside the phone, and
  the app sends nothing out.
* The port is assigned by the system anew on every server start. A Chrome home-screen shortcut created
  for one run becomes stale after the server restarts — open the notebook with the button in the app or
  from the notification.
* Attachments from the notebook (`.pdf`, `.zip`, images via links) are downloaded by the browser in the
  usual way.
* If the app crashes, the next launch shows a card with the error text and a “Copy” button — you can send
  it for analysis.
* The APK is signed with the release key (RSA 4096). Certificate SHA-256 fingerprint:
  `2B:BA:B1:79:E8:D1:6C:30:2B:8A:D2:A9:BD:36:EB:88:06:8A:AA:D7:43:A2:42:70:E0:D4:5D:CD:F5:F8:75:19`.
  All releases since 1.3 are signed with this key and install as updates over each other. Verify an APK:
  `apksigner verify --print-certs zim-gateway-1.4.apk`.

## iPhone and other platforms

The web viewer `viewer/` is plain HTML + JavaScript with no Android dependencies. If the server is
running on a computer (or somewhere on the network) with `--host 0.0.0.0`, you can open it in Safari on
an iPhone and add it to the Home Screen — a PWA, just like in Chrome on Android.

## License

This project is distributed under the **GNU General Public License v2.0 or later**
(`SPDX-License-Identifier: GPL-2.0-or-later`); the full text is in the [LICENSE](LICENSE) file.

Rationale:

* Zim Wiki itself is distributed under GPL v2+ (© Jaap Karssenberg and contributors,
  <https://zim-wiki.org/>). Zim Gateway is an independent project, not affiliated with the Zim authors,
  but choosing a compatible license is both right in the spirit of free software and safe in case
  someone wants to combine the work;
* the markup in `viewer/zimview.js` is implemented after Zim's official parser (`zim/formats/wiki.py`);
  no Zim source code was copied into this project;
* the GPL grants users the right to study, modify and redistribute the program while keeping the same
  rights for others.

References to the Zim project and its names belong to their authors; “Zim Gateway” is not an official
Zim Wiki product.
