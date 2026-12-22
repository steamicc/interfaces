// Dev site only (vittascience.steami.cc), added to the entry point by
// build-pages-site.py; not part of the upstream PR.
//
// Two buttons for the project files of the computer. One opens a project exported
// by Vittascience (its header holds the blocks) or a plain Python file; the other
// saves the current project in the same format. On vittascience.com this comes
// with the accounts and the online projects (project_panel.js,
// ProjectManager.js...), which need the servers of Vittascience: this file only
// reads and writes files, in the browser, with the functions of the open editor.
(() => {
    const TEXTS = {
        fr: {
            open: 'Ouvrir un projet',
            save: 'Enregistrer le projet',
            name: 'Nom du projet :',
            replace: 'Le projet ouvert va remplacer le programme affiché. Continuer ?',
            extension: 'Ce fichier n’est pas un projet : choisir un fichier .py.',
            board: 'Ce projet vient de l’éditeur d’une autre carte : seul son programme Python est ouvert.',
            blocks: 'Les blocs de ce projet n’ont pas pu être ouverts : seul son programme Python est ouvert.',
            read: 'Ce fichier n’a pas pu être lu.',
            write: 'Le projet n’a pas pu être enregistré.',
        },
        en: {
            open: 'Open a project',
            save: 'Save the project',
            name: 'Project name:',
            replace: 'The opened project will replace the current program. Continue?',
            extension: 'This file is not a project: choose a .py file.',
            board: 'This project comes from the editor of another board: only its Python program is opened.',
            blocks: 'The blocks of this project could not be opened: only its Python program is opened.',
            read: 'This file could not be read.',
            write: 'The project could not be saved.',
        },
    };
    const text = (key) => {
        const language = (window.i18next && i18next.language) || navigator.language || 'fr';
        return (String(language).toLowerCase().startsWith('fr') ? TEXTS.fr : TEXTS.en)[key];
    };

    let projectName = 'projet';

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
            name: line('Nom du projet'),
        };
    }

    // Same header, in a docstring that Python reads: a backslash or three quotes in the text of a block would break it,
    // so they are written as XML references, which the opening of the blocks reads back.
    function projectFile(name) {
        const codeManager = CodeManager.getSharedInstance();
        const xml = codeManager._workspaceToXml().replace(/\\/g, '&#92;').replace(/"""/g, '&quot;&quot;&quot;');
        return `"""
Interface: ${INTERFACE_NAME}
Nom du projet: ${name}
Description:
Toolbox: ${Blockly.Constants.getToolboxStyle()}
Mode: ${Main.getCodingMode()}

Blocks: ${xml}

Projet généré par Vittascience.
Ce fichier contient le code textuel ainsi que le code blocs. Il peut être importé de nouveau
sur l'interface https://vittascience.com/${INTERFACE_NAME}

"""

${codeManager.getCode()}`;
    }

    function saveFile() {
        const answer = prompt(text('name'), projectName);
        if (answer === null) return;
        // on one line of the header, and a file name for every system
        projectName = answer.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/ +/g, ' ').trim().slice(0, 80) || 'projet';
        const link = document.createElement('a');
        link.href = URL.createObjectURL(new Blob([projectFile(projectName)], { type: 'text/x-python' }));
        link.download = projectName + '.py';
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 10000);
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
        projectName = project.name || file.name.replace(/\.py$/i, '');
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

    function createButton(id, classes, icon, label) {
        const button = document.createElement('button');
        button.type = 'button';
        button.id = id;
        button.className = 'ide-btn ' + classes;
        button.title = label;
        button.setAttribute('aria-label', label);
        button.innerHTML = `<i class="${icon}" aria-hidden="true"></i>`;
        return button;
    }

    function addButtons() {
        const group = document.createElement('div');
        group.className = 'ide-btn-group ide-btn-group-save';
        group.style.flexDirection = 'row'; // the style sheet stacks the groups of a narrow page
        const open = createButton('steami-open-project', 'ide-btn-open ide-btn-left', 'fas fa-folder-open', text('open'));
        const save = createButton('steami-save-project', 'ide-btn-save ide-btn-right', 'fas fa-save', text('save'));
        const input = document.createElement('input');
        input.type = 'file';
        input.id = 'steami-open-project-file';
        input.accept = '.py';
        input.hidden = true;
        open.addEventListener('click', () => input.click());
        const onSave = () => {
            try {
                saveFile();
            } catch (error) {
                console.error('[project-file]', error);
                alert(text('write'));
            }
        };
        save.addEventListener('click', onSave);
        // "Télécharger .py" (menu of the upload button): the function of buttons.js reads the account of the user,
        // which this site does not have
        window.downloadScript = onSave;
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
        group.append(open, save, input);
        document.querySelector('#code-buttons-panel').after(group);
    }

    // The buttons act on the loaded editor: they come with the end of the loading screen.
    const started = Date.now();
    (function wait() {
        const loader = document.getElementById('index-loader');
        const ready = typeof Main !== 'undefined' && Main.getWorkSpace?.() && Main.getCodeEditor?.()?.container
            && (!loader || getComputedStyle(loader).display === 'none');
        if (ready) {
            addButtons();
        } else if (Date.now() - started < 120000) {
            setTimeout(wait, 250);
        }
    })();
})();
