// Dev site only (vittascience.steami.cc): on the first visit, a pseudo-modal says
// that this editor is the experimental development version of the Vittascience
// editor for STeaMi. Shown once per browser (localStorage). Headless Chrome (the
// tests of the site) does not show it, unless the page address has ?dev-notice.
(function () {
    'use strict';

    const MODAL_ID = 'modal-steami-dev-notice';
    const SEEN_KEY = 'steami-dev-notice-seen';
    const OFFICIAL_URL = 'https://fr.vittascience.com/steami/';
    const MULTI_URL = '/multi/?iframe1=steami&iframe2=steami&simu=1';
    const TEXTS = {
        fr: {
            title: 'Version de développement',
            intro: 'Cet éditeur est la version de développement de l’éditeur Vittascience pour la carte STeaMi.',
            warning: 'Il est expérimental : des fonctions peuvent manquer, changer ou mal fonctionner, et il n’y a ni comptes ni projets en ligne. Un projet s’enregistre sur l’ordinateur.',
            official: 'L’éditeur officiel : ',
            multi: 'Deux cartes simulées qui se parlent par Radio : ',
            multiLink: 'deux éditeurs côte à côte',
            ok: 'J’ai compris',
        },
        en: {
            title: 'Development version',
            intro: 'This editor is the development version of the Vittascience editor for the STeaMi board.',
            warning: 'It is experimental: features may be missing, change or misbehave, and there are no accounts or online projects. A project is saved on the computer.',
            official: 'The official editor: ',
            multi: 'Two simulated boards talking by Radio: ',
            multiLink: 'two editors side by side',
            ok: 'I understand',
        },
    };

    function alreadySeen() {
        try {
            return localStorage.getItem(SEEN_KEY) === '1';
        } catch (e) {
            return false;
        }
    }

    function markSeen() {
        try {
            localStorage.setItem(SEEN_KEY, '1');
        } catch (e) {
            // private browsing without storage: the notice shows again next time
        }
    }

    function texts() {
        const language = (window.i18next && i18next.language) || navigator.language || 'fr';
        return String(language).toLowerCase().startsWith('fr') ? TEXTS.fr : TEXTS.en;
    }

    // Static texts of this file only: safe as HTML. The modal API deep-merges
    // its options, so it takes HTML strings rather than elements.
    function content(t) {
        return `<p>${t.intro}</p><p>${t.warning}</p>` +
            `<p>${t.official}<a href="${OFFICIAL_URL}" target="_blank" rel="noopener">${OFFICIAL_URL}</a></p>` +
            `<p>${t.multi}<a href="${MULTI_URL}">${t.multiLink}</a></p>`;
    }

    function footer(t) {
        return `<button type="button" id="steami-dev-notice-ok" class="btn v-btn">${t.ok}</button>`;
    }

    // The interface is ready: modal API defined and loading screen gone.
    function interfaceReady() {
        if (typeof window.Modal !== 'function' || typeof window.pseudoModal === 'undefined') return false;
        const loader = document.getElementById('index-loader');
        return !loader || getComputedStyle(loader).display === 'none';
    }

    function show() {
        if (alreadySeen() || pseudoModal.contains(MODAL_ID)) return;
        const t = texts();
        const modal = new Modal(MODAL_ID, {
            header: { icon: 'fas fa-flask', title: t.title },
            content: content(t),
            footer: footer(t),
        });
        document.body.appendChild(modal);
        modal.querySelector('#steami-dev-notice-ok')
            .addEventListener('click', () => pseudoModal.closeModal(MODAL_ID));
        pseudoModal.openModal(MODAL_ID);
        markSeen();
    }

    const forced = new URLSearchParams(location.search).has('dev-notice');
    if (alreadySeen() || (!forced && /HeadlessChrome/.test(navigator.userAgent))) return;
    // In the two editors of /multi/, the notice would show twice, inside the frames.
    if (window.self !== window.top) return;

    const started = Date.now();
    (function wait() {
        if (interfaceReady()) {
            show();
        } else if (Date.now() - started < 120000) {
            setTimeout(wait, 250);
        }
    })();
})();
