// The STeaMi editor in headless Chrome, driven through the Chrome DevTools Protocol: the one driver of the scripts of this
// directory (steamicc/interfaces#142). with-steami-browser.sh serves the page, starts Chrome and gives their addresses in
// STEAMI_URL and CHROME_DEVTOOLS_URL. Node 22+ (WebSocket).
import {setTimeout as delay} from 'node:timers/promises';

const page = new URL(process.env.STEAMI_URL ?? 'http://127.0.0.1:8000/steami/');
const devtools = new URL(process.env.CHROME_DEVTOOLS_URL ?? 'http://127.0.0.1:9222');
for (const url of [page, devtools]) {
  if (url.protocol !== 'http:' || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
    throw new Error('The STeaMi editor and Chrome must be local HTTP services: ' + url.origin);
  }
}

// Address of the editor with these query parameters, for example {mode: 'mixed', board: 'v1a'}.
export function editorUrl(params = {}) {
  const url = new URL(page);
  url.searchParams.delete('simu');
  for (const [name, value] of Object.entries(params)) if (value) url.searchParams.set(name, value);
  return url.href;
}

// Waits for a true value of predicate, whose errors count as "not yet" (the page changes while it loads): the last one is
// in the message when the time is over.
export async function until(description, predicate, timeout = 20000) {
  const end = Date.now() + timeout;
  let last = null;
  do {
    try {
      const value = await predicate();
      if (value) return value;
      last = null;
    } catch (error) {
      last = error;
    }
    await delay(120);
  } while (Date.now() < end);
  throw new Error(description + ' timed out' + (last ? ': ' + last.message : ''));
}

// Opens a tab on a page. Options:
// - viewport: {width, height};
// - intercept: {pattern, status, body} served instead of the requests that match pattern;
// - timeout: the longest wait for an answer of Chrome, in ms. It bounds evaluate() too.
// The tab has:
// - send(method, params): a command of the protocol;
// - evaluate(code, ...args): the value of an expression (text), or of a function called in the page with args. The
//   function is sent as text: it must not use anything of its module. A promise is awaited;
// - errors: the exceptions that the page did not catch;
// - close().
export async function openTab(url, {viewport = null, intercept = null, timeout = 30000} = {}) {
  // Chrome may take more than 12 s to start on a busy runner
  await until('Chrome DevTools', async () => (await fetch(new URL('/json/version', devtools), {signal: AbortSignal.timeout(1000)})).ok, 60000);
  const created = new URL('/json/new', devtools);
  created.search = 'about:blank';
  const response = await fetch(created, {method: 'PUT', signal: AbortSignal.timeout(5000)});
  if (!response.ok) throw new Error('Cannot create a Chrome tab: ' + response.status);
  const target = await response.json();
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  const pending = new Map();
  const errors = [];
  let lastId = 0;

  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.method === 'Fetch.requestPaused') {
      send('Fetch.fulfillRequest', {
        requestId: message.params.requestId, responseCode: intercept.status,
        responseHeaders: [{name: 'Content-Type', value: 'text/javascript'}],
        body: Buffer.from(intercept.body ?? '', 'utf8').toString('base64'),
      }).catch((error) => console.error('intercepted request not answered:', error.message));
    } else if (message.method === 'Runtime.exceptionThrown') {
      const details = message.params.exceptionDetails;
      errors.push(details.exception?.description ?? details.text);
    }
    pending.get(message.id)?.(message);
  });

  function send(method, params = {}) {
    const id = ++lastId;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(method + ' timed out'));
      }, timeout);
      pending.set(id, (message) => {
        clearTimeout(timer);
        pending.delete(id);
        if (message.error) reject(new Error(message.error.message));
        else resolve(message.result);
      });
      socket.send(JSON.stringify({id, method, params}));
    });
  }

  async function evaluate(code, ...args) {
    const expression = typeof code === 'function' ? `(${code})(...${JSON.stringify(args)})` : code;
    const result = await send('Runtime.evaluate', {expression, awaitPromise: true, returnByValue: true});
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    }
    return result.result.value;
  }

  async function close() {
    socket.close();
    await fetch(new URL('/json/close/' + target.id, devtools), {signal: AbortSignal.timeout(5000)}).catch(() => {});
  }

  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Chrome websocket timed out')), 5000);
      socket.addEventListener('open', () => {clearTimeout(timer); resolve();}, {once: true});
      socket.addEventListener('error', () => {clearTimeout(timer); reject(new Error('Chrome websocket failed'));}, {once: true});
    });
    await send('Runtime.enable');
    if (intercept) await send('Fetch.enable', {patterns: [{urlPattern: intercept.pattern}]});
    // A fixed pixel ratio: the layout must not depend on the machine
    if (viewport) await send('Emulation.setDeviceMetricsOverride', {...viewport, deviceScaleFactor: 1, mobile: false});
    await send('Page.navigate', {url});
  } catch (error) {
    await close();
    throw error;
  }
  return {send, evaluate, errors, close};
}

// Opens the editor and waits until it can convert between blocks and Python.
export async function openEditor(params = {mode: 'mixed'}, options = {}) {
  const tab = await openTab(editorUrl(params), options);
  try {
    await until('STeaMi editor', () => tab.evaluate(() => Boolean(window.Blockly?.getMainWorkspace?.()
      && typeof CodeManager !== 'undefined' && window.Python2Blocks && window.SteamiRoundTrip && Blockly.VittaScreenshot?.workspaceSvg)), 30000);
    await tab.evaluate(() => window.Python2Blocks.initParser());
  } catch (error) {
    await tab.close();
    if (tab.errors.length) error.message += '\nErrors of the page:\n' + tab.errors.join('\n');
    throw error;
  }
  return tab;
}
