// Dev site only: checks the first-visit notice of the pruned site (dev-notice.js).
// Run with with-steami-browser.sh on the built site (Node 22+, local HTTP site and
// Chrome DevTools). All tabs share one Chrome profile, so one localStorage.
import {setTimeout as delay} from 'node:timers/promises';

const base = new URL(process.env.STEAMI_URL ?? 'http://127.0.0.1:8000/steami/');
const devtools = new URL(process.env.CHROME_DEVTOOLS_URL ?? 'http://127.0.0.1:9222');
for (const url of [base, devtools]) {
  if (url.protocol !== 'http:' || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
    throw new Error('The dev-notice test requires local HTTP services');
  }
}

async function openTab(url) {
  const created = new URL('/json/new', devtools);
  created.search = encodeURIComponent(url);
  const response = await fetch(created, {method: 'PUT', signal: AbortSignal.timeout(5000)});
  if (!response.ok) throw new Error('Cannot create Chrome tab: ' + response.status);
  const tab = await response.json();
  const socket = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, {once: true});
    socket.addEventListener('error', () => reject(new Error('Chrome websocket failed')), {once: true});
  });
  const pending = new Map();
  let lastId = 0;
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    pending.get(message.id)?.(message);
  });
  async function evaluate(expression) {
    const id = ++lastId;
    const message = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Runtime.evaluate timed out')), 12000);
      pending.set(id, reply => {
        clearTimeout(timer);
        pending.delete(id);
        resolve(reply);
      });
      socket.send(JSON.stringify({
        id, method: 'Runtime.evaluate', params: {expression, awaitPromise: true, returnByValue: true},
      }));
    });
    if (message.error) throw new Error(message.error.message);
    if (message.result.exceptionDetails) throw new Error(message.result.exceptionDetails.text);
    return message.result.result.value;
  }
  async function close() {
    socket.close();
    await fetch(new URL('/json/close/' + tab.id, devtools), {signal: AbortSignal.timeout(5000)});
  }
  return {evaluate, close};
}

async function until(description, predicate, timeout = 60000) {
  const end = Date.now() + timeout;
  do {
    const value = await predicate().catch(() => undefined);
    if (value) return value;
    await delay(200);
  } while (Date.now() < end);
  throw new Error(description + ' timed out');
}

const READY = `(() => {
  const loader = document.querySelector('#index-loader');
  return typeof pseudoModal !== 'undefined' && (!loader || getComputedStyle(loader).display === 'none');
})()`;
const NOTICE = `(() => {
  const modal = document.querySelector('#modal-steami-dev-notice');
  if (!modal) return JSON.stringify({present: false});
  return JSON.stringify({
    present: true,
    shown: getComputedStyle(modal).display !== 'none',
    text: modal.innerText,
    link: modal.querySelector('a')?.href,
  });
})()`;

// Opens the page, waits for the interface and gives the notice time to appear.
async function visit(search) {
  const url = new URL(base);
  url.search = search;
  const tab = await openTab(url.href);
  await until('interface loaded (' + url.search + ')', () => tab.evaluate(READY), 90000);
  await delay(2000);
  return tab;
}

const failures = [];
const check = (condition, message) => {
  if (!condition) failures.push(message);
  console.log((condition ? 'PASS ' : 'FAIL ') + message);
};

// 1. Headless Chrome (the other tests of the site) never gets the notice.
let tab = await visit('');
check(!JSON.parse(await tab.evaluate(NOTICE)).present, 'no notice in headless Chrome without ?dev-notice');
await tab.close();

// 2. First visit: the notice shows, links the official editor and closes.
tab = await visit('?dev-notice');
const notice = JSON.parse(await tab.evaluate(NOTICE));
check(notice.present && notice.shown, 'the notice shows on the first visit');
check(/développement|development/i.test(notice.text ?? ''), 'the notice says it is the development version');
check(/expérimental|experimental/i.test(notice.text ?? ''), 'the notice says it is experimental');
check(notice.link === 'https://fr.vittascience.com/steami/', 'the notice links the official editor');
await tab.evaluate('document.querySelector("#steami-dev-notice-ok").click()');
await delay(300);
check(!JSON.parse(await tab.evaluate(NOTICE)).shown, 'the button closes the notice');
check(await tab.evaluate('localStorage.getItem("steami-dev-notice-seen")') === '1', 'the visit is remembered');
await tab.close();

// 3. Next visit: no notice any more.
tab = await visit('?dev-notice');
check(!JSON.parse(await tab.evaluate(NOTICE)).present, 'the notice does not show again');
await tab.close();

if (failures.length) {
  console.error(failures.length + ' check(s) failed');
  process.exit(1);
}
