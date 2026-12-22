// Dev site only (vittascience.steami.cc), added to the entry point by
// build-pages-site.py; not part of the upstream PR.
//
// A button that opens a project file of the computer: a project exported by
// Vittascience (its header holds the blocks) or a plain Python file. On
// vittascience.com this comes with the accounts and the online projects
// (project_panel.js, ProjectManager.js...), which need the servers of
// Vittascience: this file only reads the file, in the browser, and gives it to
// the functions of the open editor.
(() => {
    const TEXTS = {
        fr: {
            open: 'Ouvrir un projet',
            replace: 'Le projet ouvert va remplacer le programme affiché. Continuer ?',
            extension: 'Ce fichier n’est pas un projet : choisir un fichier .py.',
            board: 'Ce projet vient de l’éditeur d’une autre carte : seul son programme Python est ouvert.',
            blocks: 'Les blocs de ce projet n’ont pas pu être ouverts : seul son programme Python est ouvert.',
            read: 'Ce fichier n’a pas pu être lu.',
        },
        en: {
            open: 'Open a project',
            replace: 'The opened project will replace the current program. Continue?',
            extension: 'This file is not a project: choose a .py file.',
            board: 'This project comes from the editor of another board: only its Python program is opened.',
            blocks: 'The blocks of this project could not be opened: only its Python program is opened.',
            read: 'This file could not be read.',
        },
    };
    const text = (key) => {
        const language = (window.i18next && i18next.language) || navigator.language || 'fr';
        return (String(language).toLowerCase().startsWith('fr') ? TEXTS.fr : TEXTS.en)[key];
    };

    // Header written by saveDefaultProjectToComputer (buttons.js): a docstring at the start of the file, with
    // "Interface:", "Mode:" and "Blocks: <xml...>". Any other docstring belongs to the program.
    function parseProject(source) {
        const header = source.match(/^\s*"""([\s\S]*?)"""/);
        const blocks = header && header[1].match(/^Blocks:\s*(<xml[\s\S]*?<\/xml>)/m);
        if (!blocks) return { code: source };
        const line = (name) => (header[1].match(new RegExp(`^${name}:[ \\t]*(.*)$`, 'm')) || [])[1]?.trim();
        return {
            code: source.slice(header[0].length).trim() + '\n',
            xml: blocks[1],
            board: line('Interface'),
            mode: line('Mode'),
        };
    }

    function openCode(code) {
        // code mode first: in the other modes the editor shows the code of the blocks
        switchCodeMode(false);
        Main.importCode(code);
    }

    async function openBlocks({ xml, mode }) {
        const codeManager = CodeManager.getSharedInstance();
        codeManager.setXml(xml);
        if (codeManager.loadBlocks() === CodeManager.STATUS.DOM.xmlError) return false;
        // no text written by hand any more: the switch would translate it over the blocks
        codeManager.codeWasManuallyModified = false;
        codeManager.setXml();
        codeManager.setGeneratedCode();
        codeManager.updateTextCode(codeManager.getGeneratedCode());
        await (mode === 'mixed' ? switchMixedMode(false) : switchBlockMode(false));
        Main.updateCodeEditor();
        return true;
    }

    async function openFile(file) {
        if (!/\.py$/i.test(file.name)) return alert(text('extension'));
        const source = (await file.text()).replace(/^﻿/, '').replace(/\r\n?/g, '\n');
        if (!confirm(text('replace'))) return undefined;
        const project = parseProject(source);
        if (!project.xml || project.mode === 'code' || project.mode === 'codeOnly') return openCode(project.code);
        if (project.board && project.board !== INTERFACE_NAME) {
            openCode(project.code);
            return alert(text('board'));
        }
        if (!await openBlocks(project)) {
            openCode(project.code);
            return alert(text('blocks'));
        }
        return undefined;
    }

    function addButton() {
        const group = document.createElement('div');
        group.className = 'ide-btn-group ide-btn-group-save';
        const button = document.createElement('button');
        button.type = 'button';
        button.id = 'steami-open-project';
        button.className = 'ide-btn ide-btn-open ide-btn-alone';
        button.title = text('open');
        button.setAttribute('aria-label', text('open'));
        button.innerHTML = '<i class="fas fa-folder-open" aria-hidden="true"></i>';
        const input = document.createElement('input');
        input.type = 'file';
        input.id = 'steami-open-project-file';
        input.accept = '.py';
        input.hidden = true;
        button.addEventListener('click', () => input.click());
        input.addEventListener('change', async () => {
            const file = input.files[0];
            if (!file) return;
            try {
                await openFile(file);
            } catch (error) {
                console.error('[project-file]', error);
                alert(text('read'));
            } finally {
                input.value = ''; // the same file can be opened again
            }
        });
        group.append(button, input);
        document.querySelector('#code-buttons-panel').after(group);
    }

    // The button acts on the loaded editor: it comes with the end of the loading screen.
    const started = Date.now();
    (function wait() {
        const loader = document.getElementById('index-loader');
        const ready = typeof Main !== 'undefined' && Main.getWorkSpace?.() && Main.getCodeEditor?.()?.container
            && (!loader || getComputedStyle(loader).display === 'none');
        if (ready) {
            addButton();
        } else if (Date.now() - started < 120000) {
            setTimeout(wait, 250);
        }
    })();
})();
