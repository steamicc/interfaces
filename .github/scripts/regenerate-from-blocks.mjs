// Open Python programs in the STeaMi editor and save the Python of their blocks.
//
// Run via: .github/scripts/with-steami-browser.sh . node .github/scripts/regenerate-from-blocks.mjs PROGRAMS OUTPUT
// PROGRAMS is a JSON object {name: path of the program}; OUTPUT receives {name: {code} or {error}}.
// compare-sample-blocks.py runs it.
import {readFile, writeFile} from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';

const page = new URL(process.env.STEAMI_URL ?? 'http://127.0.0.1:8000/steami/');
const devtools = new URL(process.env.CHROME_DEVTOOLS_URL ?? 'http://127.0.0.1:9222');
page.searchParams.set('mode', 'mixed');
page.searchParams.delete('simu');

async function until(description, predicate, timeout = 20000) {
  const end = Date.now() + timeout;
  do {
    const value = await predicate();
    if (value) return value;
    await delay(120);
  } while (Date.now() < end);
  throw new Error(description + ' timed out');
}

async function openTab() {
  await until('Chrome DevTools ready', async () => {
    try {
      const r = await fetch(new URL('/json/version', devtools), {signal: AbortSignal.timeout(1000)});
      return r.ok;
    } catch {
      return false;
    }
  });
  const url = new URL('/json/new', devtools);
  url.search = 'about:blank';
  const response = await fetch(url, {method: 'PUT', signal: AbortSignal.timeout(5000)});
  if (!response.ok) throw new Error('Cannot create Chrome tab: ' + response.status);
  const tab = await response.json();
  const socket = new WebSocket(tab.webSocketDebuggerUrl);
  const pending = new Map();
  let lastId = 0;
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    const handler = pending.get(message.id);
    if (handler) handler(message);
  });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Chrome websocket timed out')), 5000);
    socket.addEventListener('open', () => {clearTimeout(timer); resolve();}, {once: true});
    socket.addEventListener('error', () => {clearTimeout(timer); reject(new Error('Chrome websocket failed'));}, {once: true});
  });
  function request(method, params = {}) {
    const id = ++lastId;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {pending.delete(id); reject(new Error(method + ' timed out'));}, 20000);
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
    await fetch(new URL('/json/close/' + tab.id, devtools), {signal: AbortSignal.timeout(5000)}).catch(() => {});
  }
  return {request, evaluate, close};
}

const [programs, output] = process.argv.slice(2);
if (!output) throw new Error('Usage: regenerate-from-blocks.mjs PROGRAMS OUTPUT');
const tab = await openTab();
try {
  await tab.request('Page.enable');
  await tab.request('Page.navigate', {url: page.toString()});
  await until('STeaMi editor', () => tab.evaluate(
    'Boolean(window.Blockly && Blockly.getMainWorkspace && Blockly.getMainWorkspace() && window.Python2Blocks)',
  ));
  await tab.evaluate('window.Python2Blocks.initParser()');
  const results = {};
  for (const [name, path] of Object.entries(JSON.parse(await readFile(programs, 'utf8')))) {
    const code = await readFile(path, 'utf8');
    results[name] = await tab.evaluate(`(async () => {
      const workspace = Blockly.getMainWorkspace();
      workspace.clear();
      const converter = window.Python2Blocks;
      converter.code = ${JSON.stringify(code)};
      try {
        converter.injectBlocks();
        await new Promise(resolve => setTimeout(resolve, 250));
        return {code: Blockly.Python.workspaceToCode(workspace)};
      } catch (error) {
        return {error: String(error)};
      }
    })()`);
  }
  await writeFile(output, JSON.stringify(results));
} finally {
  await tab.close();
}
