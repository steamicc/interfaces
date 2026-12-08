// Dev site only (vittascience.steami.cc), added to the entry points by
// build-pages-site.py; not part of the upstream PR.
//
// Opens the program sent by the STeaMi wiki ("Tester sur Vittascience"):
//   https://vittascience.steami.cc/steami/?mode=code#code=<base64url of the UTF-8 source>
// (/steami/, not the root: CodeManager reads the interface name in the path)
// and its annex modules, if any:
//   ...&files=<base64url of the UTF-8 JSON {"show_lines.py": "<source>", ...}>
// The fragment is read before the interface rewrites the URL, then removed so a
// reload keeps the user's edits. Once the interface has settled, the program
// replaces the editor content, then is translated into blocks (mixed mode), and
// shown in block mode when the address has ?mode=blocks.
(() => {
    const params = new URLSearchParams(location.hash.slice(1));
    const encoded = params.get('code');
    if (encoded === null) return;
    // read now: the interface rewrites ?mode= each time it switches mode
    const openInBlocks = new URLSearchParams(location.search).get('mode') === 'blocks';
    history.replaceState(history.state, '', location.pathname + location.search);

    const decode = (value) => {
        if (!/^[A-Za-z0-9_-]*$/.test(value)) throw new Error('not base64url');
        const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
        const binary = atob(base64 + '='.repeat((4 - base64.length % 4) % 4));
        const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
        return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    };
    let code;
    try {
        code = decode(encoded);
    } catch (error) {
        console.warn('[wiki-code] program ignored, invalid #code fragment:', error);
        return;
    }

    // Annex modules: flat Python modules only (the annex files of the wiki examples)
    let files = {};
    const encodedFiles = params.get('files');
    if (encodedFiles !== null) {
        try {
            const parsed = JSON.parse(decode(encodedFiles));
            if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('not an object');
            for (const [name, source] of Object.entries(parsed)) {
                if (!/^[A-Za-z_][A-Za-z0-9_]*\.py$/.test(name) || typeof source !== 'string' ||
                    ['boot.py', 'main.py', 'variables_getter.py'].includes(name)) {
                    throw new Error('invalid annex file ' + JSON.stringify(name));
                }
            }
            files = parsed;
        } catch (error) {
            console.warn('[wiki-code] annex files ignored, invalid #files fragment:', error);
        }
    }

    // Each module becomes a library of the interface (VittaInterface.externalLibraries,
    // the "libraries" of MicropythonRepl): an upload sends the modules imported by the
    // program (and by these modules) to the board before main.py, as for the libraries
    // of the interface. Its own libraries are only loaded at the first upload and would
    // replace a module of the same name: register the modules again after each load.
    // The simulator (Skulpt) imports them from blob URLs.
    const registerFiles = () => {
        const names = Object.keys(files);
        VittaInterface.wikiAnnexFiles = names;
        if (names.length === 0) return;
        const modules = Object.fromEntries(names.map((name) => [name.slice(0, -3), files[name]]));
        Object.assign(VittaInterface.externalLibraries, modules);
        const loadExternalLibraries = VittaInterface.loadExternalLibraries.bind(VittaInterface);
        VittaInterface.loadExternalLibraries = () =>
            loadExternalLibraries().finally(() => Object.assign(VittaInterface.externalLibraries, modules));
        const simulated = typeof Simulator !== 'undefined' && Simulator.Mosaic?.externalLibraries;
        if (simulated) {
            for (const name of names) {
                simulated['src/lib/' + name] = URL.createObjectURL(new Blob([files[name]], { type: 'text/x-python' }));
            }
        }
        console.info('[wiki-code] annex modules:', names.join(', '));
    };

    // The initialisation goes on after loadInterface: the initial project, then the
    // code generated from its blocks, are written to the editor in later tasks, and
    // the interface may stay in mixed mode despite ?mode=code. Wait until the text
    // code has been stable for STABLE_MS, switch to code mode, wait again, then import.
    // (On a slow network the default blocks may never come: do not wait for them.)
    const STABLE_MS = 600, TIMEOUT_MS = 30000;
    // Then, as the mixed mode button after an edit in code mode: the program is
    // translated into blocks (lines without a block become "untranslated code"
    // blocks) and stays in the editor. Above 400 characters the interface defers the
    // translation (Python2Blocks.prepareInjection) after switchMixedMode has shown the
    // previous generated code: wait until the translation has replaced the generated
    // code, then refresh the editor, arrange the blocks and show the first one.
    const INJECTION_TIMEOUT_MS = 10000;
    const openInMixedMode = async () => {
        const codeManager = CodeManager.getSharedInstance();
        Main.importCode(code);
        const generatedBefore = codeManager.getGeneratedCode();
        await switchMixedMode(false);
        const start = Date.now();
        while (codeManager.getGeneratedCode() === generatedBefore && Date.now() - start < INJECTION_TIMEOUT_MS) {
            await new Promise((resolve) => setTimeout(resolve, 100));
        }
        if (codeManager.getGeneratedCode() === generatedBefore) {
            console.warn('[wiki-code] program not translated into blocks');
            return;
        }
        Main.updateCodeEditor();
        const workspace = Main.getWorkSpace();
        // the translated forever block keeps the place of the default one and overlaps
        // a longer on_start: arrange the top blocks in a column (Blockly "clean up")
        workspace.cleanUp();
        // ?mode=blocks: show the translated program in block mode (the button's function,
        // as for the other modes). Only reached when the translation succeeded.
        if (openInBlocks) await switchBlockMode(false);
        const first = workspace.getTopBlocks(true)[0];
        if (first) workspace.scrollBoundsIntoView?.(first.getBoundingRectangleWithoutChildren?.() || first.getBoundingRectangle());
    };
    const importWhenStable = () => {
        const start = Date.now();
        let last = null, since = start, switched = false;
        const check = () => {
            const now = Date.now(), current = Main.getTextCode();
            if (current !== last) {
                last = current;
                since = now;
            }
            const settled = now - since >= STABLE_MS;
            if (!settled && now - start < TIMEOUT_MS) {
                setTimeout(check, 100);
            } else if (!switched && Main.getCodingMode() !== MODE_CODE) {
                // the button's function: Main.switchCodingMode alone leaves the mixed layout
                // (blocks workspace, read-only editor) on screen
                switchCodeMode(false);
                switched = true;
                since = Date.now();
                setTimeout(check, 100);
            } else {
                openInMixedMode().catch((error) => console.warn('[wiki-code] opening in mixed mode failed:', error));
            }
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
            try {
                registerFiles();
            } catch (error) {
                console.warn('[wiki-code] annex modules not registered:', error);
            }
            importWhenStable();
            return result;
        };
    }, { once: true });
})();
