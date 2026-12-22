#!/usr/bin/env python3
"""Build the pruned STeaMi dev site published on GitHub Pages.

The site is served at the root of a custom domain (vittascience.steami.cc), so
the absolute /openInterface/... and /public/... paths work unchanged. The
interface lives at /steami/; the root only redirects there. /multi/ shows two
STeaMi editors side by side. Only
the files the STeaMi entry points need are kept; the rest of the repository
(other interfaces, website content) is left out to stay well under the 1 GB
Pages limit. Every local asset referenced by the entry points is verified to
exist in the output before the site is considered buildable.

The shared loader and the entry points also request private production-only
scripts (VittaStorage, ProjectManager, loadingPrivate, ...) under
${CDN_PATH}/interfaces/assets/.... The public repository has them under
interfaces/, but they need the servers of Vittascience (accounts, online
projects). They are stubbed below so the open interface runs standalone.
project-file.js opens the project files of the computer without them.
"""

import argparse
import shutil
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[2]

# Directories kept whole: the STeaMi interface, the shared code it loads, and
# the website assets referenced by the entry points (styles, scripts, UI
# translations, images, fonts, tooltip product photos).
KEEP_DIRS = (
    "steami",
    "openInterface/steami",
    "openInterface/interfaces",
    "openInterface/wb55",
    "public/css",
    "public/js",
    "public/content/lang",
    "public/content/img",
    "public/content/fonts",
    "public/content/products",
)

# Fragments of other interfaces referenced by the STeaMi entry points or the
# shared simulator: DAP.js (microbit), the robot base class and its media
# (l476), the experience background texture (esp32), environment config.
KEEP_FRAGMENTS = (
    "openInterface/env.js",
    "openInterface/microbit/assets/js/daplink",
    "openInterface/l476/assets/js/simulator/robot",
    "openInterface/l476/assets/js/simulator/experience/models",
    "openInterface/l476/assets/media/simulator/robot",
    "openInterface/esp32/assets/js/simulator/experience/textures",
)

# The multi-editor page (two STeaMi editors side by side, talking by Radio) is
# closed source on vittascience.com: the dev site has its own, which only loads
# open files (jQuery, url.js for $_GET, multi.js and multi.css). See the file.
MULTI_SOURCE = ".github/pages/multi.html"
MULTI_PATH = "multi/index.html"

ENTRY_POINTS = ("steami/index.html", "openInterface/steami/prodBody.html", MULTI_PATH)

# The entry points and the shared loader also request the files of the accounts
# and of the online projects, which need the servers of Vittascience. Without them the page logs
# 404s, `loadingPrivate` stays undefined (which aborts the end of loadInterface)
# and `backModals` stays undefined (so pseudoModal is never created and modal-
# dependent blocks fail to index). Publish the open tree under the production
# /interfaces/ alias, then stub these files with minimal no-ops
# so the open interface runs standalone. A real file always wins over a stub.
INTERFACES_ALIAS = "interfaces"
# In production loadingPrivate creates `projectManager`. Code.renderContent (the
# Blockly change listener of Main.js) waits for it and retries every 50 ms while it
# is null: with an empty stub, moving, snapping or editing a block never updated
# the Python editor nor disabled the floating blocks (steamicc/interfaces#90). The
# stub creates a project manager without projects: the methods the open interface
# calls once one exists do nothing, and the page loads as with a fresh visitor.
LOADING_PRIVATE_STUB = """\
async function loadingPrivate() {
    projectManager = {
        _isInitializing: false,
        _refreshProjectStatus() {},
        multiSwitchBlockMode() {},
        multiSwitchMixedMode() {},
        multiSwitchCodeMode() {},
        multiToggleSimulator() {},
        multiUpdateWebsiteAccessibility() {},
        setBlocklyTheme() {},
    };
}
"""
SERVER_FEATURE_STUBS = {
    "interfaces/assets/js/main/ExerciseStatement.js": "",
    "interfaces/assets/js/main/ProjectManager.js": "",
    "interfaces/assets/js/main/ProjectManagerVisitor.js": "",
    "interfaces/assets/js/main/ProjectManagerUser.js": "",
    "interfaces/assets/js/main/User.js": "",
    "interfaces/assets/js/constants/buttons/buttons.js": "",
    "interfaces/assets/js/events/project_panel.js": "",
    "interfaces/assets/js/utils/VittaStorage.js": "",
    "interfaces/assets/js/constants/modals/privateModals.js": "var backModals = {};\n",
    "interfaces/assets/js/events/loadingPrivate.js": LOADING_PRIVATE_STUB,
}
STUB_HEADER = "// Development stub: this file needs the servers of Vittascience.\n"

# Dev-site helper: opens the program sent by the STeaMi wiki in #code=... (see
# the file). Loaded first in <head>, before the interface rewrites the URL.
WIKI_CODE_SOURCE = ".github/pages/wiki-code.js"
WIKI_CODE_PATH = "/openInterface/steami/assets/js/pages-dev/wiki-code.js"
WIKI_CODE_ENTRY_POINTS = ("steami/index.html",)

# Dev-site notice: a pseudo-modal, on the first visit only, saying that this is
# the experimental development version of the editor (see the file). Loaded at
# the end of <body>; it waits for the modal API and the end of the loading.
DEV_NOTICE_SOURCE = ".github/pages/dev-notice.js"
DEV_NOTICE_PATH = "/openInterface/steami/assets/js/pages-dev/dev-notice.js"
BODY_SCRIPT_ENTRY_POINTS = ("steami/index.html",)

# Dev-site helper: a button that opens a project file of the computer (see the
# file). Loaded at the end of <body>; it waits for the end of the loading.
PROJECT_FILE_SOURCE = ".github/pages/project-file.js"
PROJECT_FILE_PATH = "/openInterface/steami/assets/js/pages-dev/project-file.js"

# The page carries an empty Content-Security-Policy meta tag. It enforces
# nothing, but Chrome's preload scanner stops fetching ahead once it meets a
# CSP meta tag: the ~200 classic scripts are then downloaded one after the
# other (load time = requests x latency, ~30 s on a cold CDN) instead of in
# parallel. Dropping the empty tag restores the parallel downloads.
EMPTY_CSP_META = '<meta http-equiv="Content-Security-Policy" content="">'
EMPTY_CSP_ENTRY_POINTS = ("steami/index.html",)


# The interface reads its name in the URL path (CodeManager): at the root it gets
# "/" and breaks (no simulator button...). The root sends to /steami/ and keeps
# the query and the fragment (?mode=code#code=... of the STeaMi wiki).
ROOT_REDIRECT = """<!doctype html>
<html lang="fr">
<head>
    <meta charset="utf-8">
    <title>Interface STeaMi de Vittascience</title>
    <script>location.replace('/steami/' + location.search + location.hash);</script>
    <meta http-equiv="refresh" content="0; url=/steami/">
    <link rel="canonical" href="/steami/">
</head>
<body>
    <p><a href="/steami/">Interface STeaMi de Vittascience</a></p>
</body>
</html>
"""


class EntryPoint(HTMLParser):
    def __init__(self):
        super().__init__()
        self.assets = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        url = attrs.get("src") if tag == "script" else attrs.get("href")
        if url:
            self.assets.append(url)


def copy_fragment(rel, output):
    src = ROOT / rel
    dst = output / rel
    if not src.exists():
        raise SystemExit(f"Missing source fragment: {rel}")
    if src.is_dir():
        shutil.copytree(src, dst, dirs_exist_ok=True)
    else:
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dst)


def add_wiki_code(output):
    target = output / WIKI_CODE_PATH.lstrip("/")
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(ROOT / WIKI_CODE_SOURCE, target)
    tag = f'<head>\n    <script src="{WIKI_CODE_PATH}"></script>'
    for rel in WIKI_CODE_ENTRY_POINTS:
        page = output / rel
        html = page.read_text(encoding="utf-8")
        if html.count("<head>") != 1:
            raise SystemExit(f"{rel}: expected exactly one <head> for the wiki-code script")
        page.write_text(html.replace("<head>", tag), encoding="utf-8")


def add_body_script(output, source, path):
    target = output / path.lstrip("/")
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(ROOT / source, target)
    tag = f'<script src="{path}"></script>\n</body>'
    for rel in BODY_SCRIPT_ENTRY_POINTS:
        page = output / rel
        html = page.read_text(encoding="utf-8")
        if html.count("</body>") != 1:
            raise SystemExit(f"{rel}: expected exactly one </body> for {source}")
        page.write_text(html.replace("</body>", tag), encoding="utf-8")


def drop_empty_csp(output):
    for rel in EMPTY_CSP_ENTRY_POINTS:
        page = output / rel
        html = page.read_text(encoding="utf-8")
        if html.count(EMPTY_CSP_META) != 1:
            raise SystemExit(f"{rel}: expected exactly one empty Content-Security-Policy meta tag")
        page.write_text(html.replace(EMPTY_CSP_META, ""), encoding="utf-8")


def verify_entry_points(output):
    missing = []
    for rel in ENTRY_POINTS:
        entry = EntryPoint()
        entry.feed((output / rel).read_text(encoding="utf-8"))
        for url in entry.assets:
            asset = urlsplit(url)
            if asset.netloc or not asset.path.startswith(("/openInterface/", "/public/")):
                continue
            if not (output / asset.path.lstrip("/")).is_file():
                missing.append(f"{rel}: {asset.path}")
    if missing:
        raise SystemExit("Missing assets in the pruned site:\n  " + "\n  ".join(missing))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "_site")
    parser.add_argument("--cname", default="vittascience.steami.cc")
    args = parser.parse_args()
    output = args.output.resolve()
    if output.exists():
        raise SystemExit(f"Output already exists: {output}")

    for rel in KEEP_DIRS + KEEP_FRAGMENTS:
        copy_fragment(rel, output)
    shutil.copy2(ROOT / "LICENSE", output / "LICENSE")
    (output / "index.html").write_text(ROOT_REDIRECT, encoding="utf-8")
    (output / MULTI_PATH).parent.mkdir()
    shutil.copy2(ROOT / MULTI_SOURCE, output / MULTI_PATH)
    # Production CDN layout: the shared tree is also served under /interfaces/.
    shutil.copytree(output / "openInterface" / "interfaces", output / INTERFACES_ALIAS)
    for rel, body in SERVER_FEATURE_STUBS.items():
        stub = output / rel
        if not stub.exists():
            stub.parent.mkdir(parents=True, exist_ok=True)
            stub.write_text(STUB_HEADER + body, encoding="utf-8")
    (output / "CNAME").write_text(args.cname + "\n", encoding="utf-8")
    add_wiki_code(output)
    add_body_script(output, DEV_NOTICE_SOURCE, DEV_NOTICE_PATH)
    add_body_script(output, PROJECT_FILE_SOURCE, PROJECT_FILE_PATH)
    drop_empty_csp(output)

    verify_entry_points(output)
    size = sum(p.stat().st_size for p in output.rglob("*") if p.is_file())
    files = sum(1 for p in output.rglob("*") if p.is_file())
    print(f"Built {output}: {files} files, {size / 1e6:.0f} MB, CNAME {args.cname}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
