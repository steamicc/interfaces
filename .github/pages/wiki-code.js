// Dev site only (vittascience.steami.cc), added to the entry points by
// build-pages-site.py; not part of the upstream PR.
//
// Opens the program sent by the STeaMi wiki ("Tester sur Vittascience"):
//   https://vittascience.steami.cc/steami/?mode=code#code=<base64url of the UTF-8 source>
// (/steami/, not the root: CodeManager reads the interface name in the path)
// The fragment is read before the interface rewrites the URL, then removed so a
// reload keeps the user's edits. Once the interface has settled, the program
// replaces the editor content.
(() => {
    const encoded = new URLSearchParams(location.hash.slice(1)).get('code');
    if (encoded === null) return;
    history.replaceState(history.state, '', location.pathname + location.search);

    let code;
    try {
        if (!/^[A-Za-z0-9_-]*$/.test(encoded)) throw new Error('not base64url');
        const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
        const binary = atob(base64 + '='.repeat((4 - base64.length % 4) % 4));
        const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
        code = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch (error) {
        console.warn('[wiki-code] program ignored, invalid #code fragment:', error);
        return;
    }

    // The initialisation goes on after loadInterface: the initial project, then the
    // code generated from its blocks, are written to the editor in later tasks,
    // and the interface may stay in mixed mode despite ?mode=code (the blocks would
    // then regenerate the code). Switch to code mode, wait until the text code has
    // been stable for STABLE_MS, then import the program.
    const STABLE_MS = 600, TIMEOUT_MS = 30000;
    const importWhenStable = () => {
        const start = Date.now();
        let last = null, since = start;
        const check = () => {
            // the button's function: Main.switchCodingMode alone leaves the mixed layout (blocks
            // workspace, read-only editor) on screen
            if (Main.getCodingMode() !== MODE_CODE) switchCodeMode(false);
            const now = Date.now(), current = Main.getTextCode();
            if (current !== last) {
                last = current;
                since = now;
            }
            if (now - since >= STABLE_MS || now - start >= TIMEOUT_MS) Main.importCode(code);
            else setTimeout(check, 100);
        };
        check();
    };

    // Registered before jQuery (this script is first in <head>): when it runs, the
    // page scripts are evaluated but the $(document).ready callback that calls
    // loadInterface has not run yet.
    document.addEventListener('DOMContentLoaded', () => {
        const loadInterface = window.loadInterface;
        if (typeof loadInterface !== 'function') {
            console.warn('[wiki-code] loadInterface not found, program ignored');
            return;
        }
        window.loadInterface = async function (...args) {
            const result = await loadInterface.apply(this, args);
            importWhenStable();
            return result;
        };
    }, { once: true });
})();
