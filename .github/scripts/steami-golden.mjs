// Shared by compare-generated-python.mjs and test-project-migration.mjs: the page of the STeaMi editor in headless Chrome
// (with-steami-browser.sh starts both), and the Python that the previous editor generated, as this editor writes it.
export const page = new URL(process.env.STEAMI_URL ?? 'http://127.0.0.1:8000/steami/');
export const devtools = new URL(process.env.CHROME_DEVTOOLS_URL ?? 'http://127.0.0.1:9222');
for (const url of [page, devtools]) {
  if (url.protocol !== 'http:' || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
    throw new Error('The comparison requires local HTTP services');
  }
}

// What this editor takes from the beta, and nothing else: [pattern, replacement] applied to the Python of the reference.
const ADOPTED = [
  // the variable of the bus of the connectors (Grove modules, I2C scan)
  [/\bsteami_external_i2c\b/g, 'steami_i2c_ext', () => true],
  // the beta names its map function map_value(), so that the map() of Python stays usable
  [/\bmap\(/g, 'map_value(', (python) => python.includes('def map ')],
  [/\bdef map \(value, from_min, from_max, to_min, to_max\):\n {2}return/g, 'def map_value(value, from_min, from_max, to_min, to_max):\n    return', () => true],
  // the variable of a pin read with a pull-up resistor
  [/\b(p\d+)\b(?= = machine\.Pin\(|\.value\(\))/g, '$1_pullup', (python) => python.includes('machine.Pin.PULL_UP')],
  // the show() that the beta writes after the last drawing of a program without the refresh block: every drawing block
  // generated alone gets one (steamicc/interfaces#307)
  [/^(steami_screen\.(?:title|subtitle|value|gauge|bar|graph|menu|compass|watch|face|text|pixel|line|circle|rect|triangle|arc|clear)\(.*\)\n)(?!steami_screen\.show\(\)\n)/gm,
    '$1steami_screen.show()\n', () => true],
];
// The colour constants of steami_screen, as the colour blocks of the beta write them: a tuple of the same colour
export const SCREEN_COLOURS = {
  WHITE: [255, 255, 255], LIGHT: [187, 187, 187], GRAY: [153, 153, 153], DARK: [102, 102, 102], BLACK: [0, 0, 0],
  RED: [255, 85, 85], GREEN: [119, 255, 119], BLUE: [85, 85, 255], YELLOW: [255, 255, 85],
};
// Python of the reference that is not valid, mended by the common code of this editor (an RSA block without its inputs)
const MENDED = [
  [/math_RSA_cipher_message\(, \)/g, "math_RSA_cipher_message('', (3233, 17))"],
  [/math_RSA_decipher_message\(, \)/g, "math_RSA_decipher_message('', (3233, 2753))"],
  // the block that reads the Bluetooth UART wrote its first line with 2 spaces and the next one with 4
  [/^ {2}bluetoothData = /gm, '    bluetoothData = '],
];
// Blocks of the reference that a saved project cannot become, and why: reported, not compared
export const NO_EQUIVALENT = [
  [(entry) => entry.type === 'io_steami_handleBegin' && ['Screen', 'UsbFile'].includes(entry.fields?.HANDLE),
    'the screen and the USB drive are started by their blocks: the migration removes this block'],
];
// The Python that differs in the writing only, not in what it does, for the blocks that the beta shapes differently
// (type of the reference block -> function(python of the reference) giving the Python of this editor)
const EQUIVALENT = {
  // the helpers of the cipher and decipher blocks do not use math (steamicc/interfaces#234)
  math_RSA_cipher_message: (python) => python.replace(/^import math\n+/, ''),
  math_RSA_decipher_message: (python) => python.replace(/^import math\n+/, ''),
  // the beta cannot tell calibrate() from calibrate(12): both are the 12 seconds of the library
  sensors_steami_calibrateDuration: (python) => python.replace('.calibrate(12)', '.calibrate()').replace('.calibrate(12, save=True)', '.calibrate(save=True)'),
  // the beta takes the threshold of is_loud() from an input, empty or not: the default 70 is not written
  sensors_steami_microphoneLoudThreshold: (python) => python.replace('.is_loud(70)', '.is_loud()'),
};
// The colour constants of the old screen (color=RED, from steami_screen import RED) are the tuples of the colour blocks of
// the beta; a colour that is the default of the widget is not written (what the library does without it is the same)
const WIDGET_DEFAULT_COLOURS = {
  title: [153, 153, 153], subtitle: [102, 102, 102], gauge: [187, 187, 187], bar: [187, 187, 187], graph: [187, 187, 187],
  compass: [187, 187, 187], watch: [187, 187, 187], face: [255, 255, 0],
  value: [255, 255, 255], text: [255, 255, 255], circle: [255, 255, 255], rect: [255, 255, 255], line: [255, 255, 255],
  triangle: [255, 255, 255], arc: [255, 255, 255], pixel: [255, 255, 255],
};
function screenColours(python) {
  let text = python;
  const used = new Set();
  for (const [name, rgb] of Object.entries(SCREEN_COLOURS)) {
    const pattern = new RegExp(`\\bcolor=${name}\\b`, 'g');
    if (pattern.test(text)) used.add(name);
    text = text.replace(pattern, `color=(${rgb.join(', ')})`);
  }
  text = text.replace(/^from steami_screen import (.+)\n/gm, (line, names) => {
    const kept = names.split(', ').filter((name) => !used.has(name) || new RegExp(`\\b${name}\\b`).test(text.replace(line, '')));
    return kept.length ? `from steami_screen import ${kept.join(', ')}\n` : '';
  });
  return text.replace(/^(.*steami_screen\.(\w+)\(.*), color=\((\d+), (\d+), (\d+)\)(.*)$/gm,
    (line, before, method, r, g, b, after) => (WIDGET_DEFAULT_COLOURS[method]?.join() === [r, g, b].join() ? before + after : line));
}
// The scale 1 of a text measure is not written
const unitScale = (python) => python.replace(/\.text_height\(1\)/g, '.text_height()').replace(/(\.text_width\(.*), 1\)/g, '$1)');
// The helpers of the common blocks had 2 spaces per level: every level has 4, like the rest of the program
// (steamicc/interfaces#290). The lines inside brackets move with the first line of their statement.
export function fourSpaces(python) {
  const levels = [0];
  let depth = 0;
  let shift = 0;
  return python.split('\n').map((line) => {
    const text = line.trimStart();
    if (!text) return line;
    const width = line.length - text.length;
    const inside = depth > 0;
    for (const bracket of text.replace(/(['"])(?:\\.|(?!\1).)*\1/g, '').replace(/#.*/, '').match(/[()[\]{}]/g) ?? []) depth += '([{'.includes(bracket) ? 1 : -1;
    if (!inside) {
      while (width < levels.at(-1)) levels.pop();
      if (width > levels.at(-1)) levels.push(width);
      shift = 4 * (levels.length - 1) - width;
    }
    return ' '.repeat(width + shift + (inside && width - levels.at(-1) === 2 ? 2 : 0)) + text;
  }).join('\n');
}
const adopted = (python) => ADOPTED.reduce((text, [pattern, replacement, when]) => (when(text) ? text.replace(pattern, replacement) : text), python);

export async function openTab(url) {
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
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    pending.get(message.id)?.(message);
  });
  async function send(method, params, timeout = 20000) {
    const id = ++lastId;
    const message = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(method + ' timed out')), timeout);
      pending.set(id, (reply) => {
        clearTimeout(timer);
        pending.delete(id);
        resolve(reply);
      });
      socket.send(JSON.stringify({id, method, params}));
    });
    if (message.error) throw new Error(message.error.message);
    return message.result;
  }
  async function evaluate(expression, timeout = 120000) {
    const result = await send('Runtime.evaluate', {expression, awaitPromise: true, returnByValue: true}, timeout);
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    }
    return result.result.value;
  }
  async function close() {
    socket.close();
    await fetch(new URL('/json/close/' + tab.id, devtools), {signal: AbortSignal.timeout(5000)});
  }
  await send('Page.navigate', {url});
  return {evaluate, close};
}

// The Python that this editor must give for a block of the reference golden: the Python of the previous editor, with the
// names adopted from the beta and the writings that mean the same thing.
export function expectedPython(entry) {
  if (entry.type === 'display_steami_screenColor' && SCREEN_COLOURS[entry.fields?.COLOR]) {
    // a colour of the old screen, WHITE imported from steami_screen, is the tuple of the same colour for the beta
    return `result = (${SCREEN_COLOURS[entry.fields.COLOR].join(', ')})\n`;
  }
  const mended = MENDED.reduce((text, [pattern, replacement]) => text.replace(pattern, replacement), entry.python);
  return (EQUIVALENT[entry.type] ?? ((python) => python))(unitScale(screenColours(fourSpaces(adopted(mended)))));
}

// Page side helpers, sent as text: they must not use anything of this module.
export function pageHelpers() {
  return {
    generate(block) {
      Blockly.Python.init(block.workspace);
      let code = Blockly.Python.blockToCode(block);
      if (Array.isArray(code)) code = 'result = ' + code[0] + '\n';
      return Blockly.Python.finish(code ?? '').trim() + '\n';
    },
    async ready() {
      const deadline = Date.now() + 60000;
      const isReady = () => typeof Blockly !== 'undefined' && typeof Main !== 'undefined' && Main.getWorkSpace?.()
        && Main.getWorkSpace().getToolbox?.() && Blockly.Python && Blockly.Blocks.io_pause;
      while (!isReady() && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 200));
      if (!isReady()) throw new Error('STeaMi Blockly did not initialize at ' + location.href);
      // the toolbox may be filled after the page is ready: wait until it stops changing
      let count = -1;
      for (let attempt = 0; attempt < 30; attempt++) {
        const now = Main.getWorkSpace().getToolbox().getToolboxItems().length;
        if (now === count && now > 5) break;
        count = now;
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
      await new Promise((resolve) => setTimeout(resolve, 3000));
      return true;
    },
  };
}

// Opens the page, builds `window.__golden` with pageSide(pageHelpers()) (a function without any reference to its module),
// then runs steps(evaluate) with the tab.
export async function inPage(url, pageSide, steps) {
  const tab = await openTab(url);
  try {
    await tab.evaluate(`const helpers = (${pageHelpers.toString()})(); window.__golden = (${pageSide.toString()})(helpers); helpers.ready()`);
    return await steps((expression) => tab.evaluate(expression));
  } finally {
    await tab.close();
  }
}

export const revisionUrl = (revision) => {
  const url = new URL(page);
  if (revision) url.searchParams.set('board', revision);
  return url.href;
};
