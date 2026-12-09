// Dev site only: checks the multi-editor page of the pruned site (/multi/, built
// from .github/pages/multi.html). Two STeaMi editors side by side: the left one
// advertises with steami.Radio, the right one listens and must receive the value.
// Run with with-steami-browser.sh on the built site (Node 22+, local HTTP site and
// Chrome DevTools); the optional argument is the folder of the screenshot.
import {mkdir, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';

const base = new URL(process.env.STEAMI_URL ?? 'http://127.0.0.1:8000/steami/');
const devtools = new URL(process.env.CHROME_DEVTOOLS_URL ?? 'http://127.0.0.1:9222');
for (const url of [base, devtools]) {
  if (url.protocol !== 'http:' || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
    throw new Error('The multi-editor test requires local HTTP services');
  }
}
const reportDir = process.argv[2] ?? 'multi-editor-report';
const page = new URL('/multi/?iframe1=steami&iframe2=steami&simu=1', base);

async function openTab() {
  const created = new URL('/json/new', devtools);
  created.search = 'about:blank';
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
  function request(method, params = {}) {
    const id = ++lastId;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(method + ' timed out'));
      }, 12000);
      pending.set(id, message => {
        clearTimeout(timer);
        pending.delete(id);
        if (message.error) reject(new Error(message.error.message));
        else resolve(message.result);
      });
      socket.send(JSON.stringify({id, method, params}));
    });
  }
  async function evaluate(expression) {
    const result = await request('Runtime.evaluate', {expression, awaitPromise: true, returnByValue: true});
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    }
    return result.result.value;
  }
  async function close() {
    socket.close();
    await fetch(new URL('/json/close/' + tab.id, devtools), {signal: AbortSignal.timeout(5000)});
  }
  return {request, evaluate, close};
}

async function until(description, predicate, timeout = 60000) {
  const end = Date.now() + timeout;
  let lastError;
  do {
    try {
      const value = await predicate();
      if (value) return value;
    } catch (error) {
      lastError = error;
    }
    await delay(200);
  } while (Date.now() < end);
  throw new Error(description + ' timed out' + (lastError ? ': ' + lastError.message : ''));
}

// The editors are same-origin iframes: the page script reaches their window.
// Their classes (CodeManager, Simulator...) are global bindings, not properties
// of window: evaluate the expression in the scope of the iframe.
const frame = side => `document.getElementById(${JSON.stringify(side + '-iframe')}).contentWindow`;
const inFrame = (side, expression) => `${frame(side)}.eval(${JSON.stringify(expression)})`;

const sender = `import time
from steami import Radio

radio = Radio()
radio.advertise('STeaMi-A', 7)
print('annonce STeaMi-A = 7')
while True:
    time.sleep_ms(200)
`;

const receiver = `import time
from steami import Radio, Screen

screen = Screen()
screen.begin()
radio = Radio()
radio.listen()
for _ in range(400):
    if radio.value('STeaMi-A') is not None:
        break
    time.sleep_ms(50)
value = radio.value('STeaMi-A')
screen.clear()
screen.title('Radio')
screen.value(value)
screen.show()
print('recu', value)
`;

const failures = [];
const check = (condition, message) => {
  if (!condition) failures.push(message);
  console.log((condition ? 'PASS ' : 'FAIL ') + message);
};

await mkdir(reportDir, {recursive: true});
const tab = await openTab();
try {
  await tab.request('Emulation.setDeviceMetricsOverride', {
    width: 1600, height: 900, deviceScaleFactor: 1, mobile: false,
  });
  await tab.request('Page.navigate', {url: page.href});
  await until('multi page', () => tab.evaluate(
    'typeof updateMultiUrl === "function" && document.readyState === "complete"',
  ));
  check(await tab.evaluate('document.title') === 'STeaMi : deux éditeurs', 'the page has its title');
  const sources = await tab.evaluate(`[${frame('first')}.location.href, ${frame('second')}.location.href]`);
  for (const [side, src] of [['first', sources[0]], ['second', sources[1]]]) {
    const url = new URL(src);
    check(url.pathname === '/steami/' && url.searchParams.get('multi') === side &&
      url.searchParams.get('simu') === '1', `the ${side} iframe opens the STeaMi editor with its simulator (${src})`);
  }

  for (const [side, code] of [['first', sender], ['second', receiver]]) {
    const run = expression => tab.evaluate(inFrame(side, expression));
    await until(side + ' STeaMi editor', () => run(`
      typeof ace !== "undefined" && typeof CodeManager !== "undefined" &&
      !!document.querySelector("#content_code.ace_editor") &&
      !!document.querySelector("#code_mode") && !!document.querySelector("#run_simulator")
    `), 120000);
    await run('document.querySelector("#code_mode").click()');
    await until(side + ' Python mode', () => run(
      'CodeManager.getSharedInstance().isCodeSelected() || CodeManager.getSharedInstance().isCodeOnlySelected()',
    ));
    await run(`ace.edit("content_code").setValue(${JSON.stringify(code)}, -1)`);
    await until(side + ' program in the editor', () => run(
      `CodeManager.getSharedInstance().getCode().trim() === ${JSON.stringify(code.trim())}`,
    ));
    // simu=1 opens the simulator with the editor; open it if it is not.
    await until(side + ' simulator defined', () => run('typeof Simulator !== "undefined"'));
    if (!await run('Simulator.isOpen === true')) {
      await run('document.querySelector("#run_simulator").click()');
    }
    await until(side + ' simulator open', () => run(
      'Simulator.isOpen === true && !!document.querySelector("#simulator_replay")',
    ));
  }
  check(true, 'both editors are in Python mode with their simulator open');

  // Start the sender first, then the receiver: it must hear STeaMi-A = 7.
  for (const side of ['first', 'second']) {
    await tab.evaluate(`${frame(side)}.document.querySelector("#simulator_replay").click()`);
    await delay(500);
  }
  const state = side => tab.evaluate(`(() => {
    const d = ${frame(side)}.document;
    const error = d.querySelector("#error-message");
    return {
      error: error?.getClientRects().length ? error.innerText.trim() : "",
      console: d.querySelector("#console")?.innerText ?? "",
    };
  })()`);
  const texts = {};
  try {
    await until('the right editor receives the value', async () => {
      for (const side of ['first', 'second']) {
        const {error, console: text} = await state(side);
        if (error) throw new Error(`simulator error in the ${side} editor: ${error.slice(0, 200)}`);
        texts[side] = text;
      }
      // The console can glue its next message to the print (« recu 7Lancement… »): read the number only.
      return /recu -?\d/.test(texts.second);
    }, 60000);
  } catch (error) {
    check(false, error.message);
  }
  check(/annonce STeaMi-A = 7/.test(texts.first ?? ''), 'the left editor advertises STeaMi-A = 7');
  const received = (texts.second ?? '').match(/recu (-?\d+)/)?.[1];
  check(received === '7', `the right editor receives 7 (${received ?? JSON.stringify((texts.second ?? '').slice(-300))})`);
  await delay(1000);
  const screenshot = await tab.request('Page.captureScreenshot', {format: 'png'});
  await writeFile(join(reportDir, 'multi-radio.png'), Buffer.from(screenshot.data, 'base64'));
} finally {
  await tab.close();
}

if (failures.length) {
  console.error(failures.length + ' check(s) failed');
  process.exit(1);
}
