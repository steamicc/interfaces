// Dev site only: checks that a program sent by the STeaMi wiki in #code=...
// (base64url of the UTF-8 source) opens in the editor of the pruned site.
// Run with with-steami-browser.sh (Node 22+, local HTTP site and Chrome DevTools).
import {setTimeout as delay} from 'node:timers/promises';

const page = new URL(process.env.STEAMI_URL ?? 'http://127.0.0.1:8000/steami/');
const devtools = new URL(process.env.CHROME_DEVTOOLS_URL ?? 'http://127.0.0.1:9222');
for (const url of [page, devtools]) {
  if (url.protocol !== 'http:' || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
    throw new Error('The wiki-code test requires local HTTP services');
  }
}
page.searchParams.set('mode', 'code');

async function openTab(url) {
  const created = new URL('/json/new', devtools);
  created.search = url;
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

// Chrome may still be starting
await until('Chrome DevTools', async () =>
  (await fetch(new URL('/json/version', devtools), {signal: AbortSignal.timeout(2000)})).ok, 15000);

// Interface loaded: loader removed and editor created (the program, if any, is
// imported just after).
const state = `(() => {
  const loader = document.querySelector('#index-loader');
  const editor = typeof Main !== 'undefined' && Main.getCodeEditor()?.container;
  if (!editor || (loader && getComputedStyle(loader).display !== 'none')) return '';
  return JSON.stringify({
    text: Main.getTextCode(),
    editor: editor.getValue(),
    hash: location.hash,
    path: location.pathname,
    codingMode: Main.getCodingMode(),
    readOnly: editor.getReadOnly(),
    blocksWidth: document.querySelector('.ide-block')?.getBoundingClientRect().width ?? null,
    blocks: Main.getWorkSpace().getAllBlocks(false).map((block) => block.type),
    overlaps: (() => {
      const boxes = Main.getWorkSpace().getTopBlocks(true).map((block) => block.getBoundingRectangle());
      return boxes.some((a, i) => boxes.slice(i + 1).some((b) =>
        a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom));
    })(),
  });
})()`;

async function open(fragment, simulate = false, base = page) {
  const url = new URL(base);
  url.hash = fragment;
  const tab = await openTab(url.href);
  try {
    await until('interface loading', () => tab.evaluate(state));
    await delay(5000);
    const result = JSON.parse(await tab.evaluate(state));
    if (simulate) {
      // the simulator runs the program of the editor
      await tab.evaluate('document.querySelector("#run_simulator").click()');
      result.simulated = await until('simulator start', () =>
        tab.evaluate('Simulator.isOpen && Simulator.code ? Simulator.code : ""'), 20000).catch(() => null);
    }
    return result;
  } finally {
    await tab.close();
  }
}

const program = '# Température en °C — essai\nfrom steami import Screen\n\nprint("été ✓ 🌡")\n';
const loaded = await open('code=' + Buffer.from(program, 'utf8').toString('base64url'), true);
const failures = [];
if (loaded.text !== program) failures.push('program not in the code manager: ' + JSON.stringify(loaded.text));
if (loaded.editor !== program) failures.push('program not in the editor: ' + JSON.stringify(loaded.editor));
if (loaded.hash !== '') failures.push('fragment not removed: ' + loaded.hash);
// opened as with the mixed mode button after an edit in code mode: program
// translated into blocks, still in the editor, which stays writable
if (loaded.codingMode !== 'mixed') failures.push('interface not in mixed mode: ' + loaded.codingMode);
if (loaded.readOnly) failures.push('editor read-only');
if (!(loaded.blocksWidth > 0)) failures.push('blocks workspace hidden: width ' + loaded.blocksWidth);
// the default project only has on_start and forever
if (!loaded.blocks.includes('text_comment') || loaded.blocks.includes('forever')) {
  failures.push('program not translated into blocks: ' + loaded.blocks.join(', '));
}
if (!loaded.simulated?.includes('été ✓ 🌡')) {
  failures.push('simulator does not run the program: ' + JSON.stringify(loaded.simulated));
}

// The root redirects to /steami/ and keeps the query and the fragment
const root = new URL('/', page);
root.search = page.search;
const redirected = await open('code=' + Buffer.from(program, 'utf8').toString('base64url'), false, root);
if (redirected.path !== '/steami/' || redirected.text !== program || redirected.codingMode !== 'mixed') {
  failures.push('root redirect lost the program: ' + JSON.stringify(redirected));
}

// Longer than 400 characters: the interface defers its translation into blocks
// (Python2Blocks.prepareInjection), after the switch to mixed mode has shown the
// previous generated code (example of the ISM330DL accelerometer in the wiki)
const longProgram = "from time import sleep_ms\n\nfrom ism330dl import ISM330DL\nfrom machine import I2C\n\ni2c = I2C(\"I2CINT\")\n\nimu = ISM330DL(i2c)\n\nprint(\"ISM330DL example: basic read\")\nprint()\n\nwhile True:\n\n    ax, ay, az = imu.acceleration_g()\n    gx, gy, gz = imu.gyroscope_dps()\n    temp = imu.temperature()\n\n    print(\n        \"A[g]=({:+.2f},{:+.2f},{:+.2f})  \"\n        \"G[dps]=({:+.1f},{:+.1f},{:+.1f})  \"\n        \"T={:.1f}°C\".format(\n            ax, ay, az,\n            gx, gy, gz,\n            temp\n        )\n    )\n\n    sleep_ms(500)";
const long = await open('code=' + Buffer.from(longProgram, 'utf8').toString('base64url'));
if (long.codingMode !== 'mixed' || long.editor !== longProgram || long.text !== longProgram) {
  failures.push('long program not shown in mixed mode: ' + JSON.stringify({mode: long.codingMode, editor: long.editor.slice(0, 60)}));
}
if (long.overlaps) failures.push('top blocks of the long program overlap');
if (!long.blocks.includes('untranslatable_block') || long.blocks.length < 10) {
  failures.push('long program not translated into blocks: ' + long.blocks.join(', '));
}

const invalid = await open('code=%%%not-base64');
if (invalid.editor === program || invalid.hash !== '') {
  failures.push('invalid fragment not ignored: ' + JSON.stringify(invalid));
}

if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
console.log('wiki-code: program loaded from #code (also through the root redirect), invalid fragment ignored');
