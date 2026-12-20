// Compares the Python that the blocks of the STeaMi editor generate with a reference (steamicc/interfaces#284).
//
// The editor takes the names and shapes of the blocks of the Vittascience beta and keeps the Python of its own
// generators. This script proves it: it generates the Python of every block of the toolbox and of every STeaMi block
// type, alone, with the default inputs of the toolbox ("toolbox" entries) or with empty inputs and each combination of
// its dropdowns ("bare" entries).
//
//   extract   write that golden as JSON on stdout (run it on the reference checkout, or on the current one)
//   compare   migrate each block of the reference golden to the block of this editor (the real project migration,
//             STEAMI_PROJECT_BLOCKS of steamiProjects.js), generate its Python, and require the reference Python,
//             except for the names this editor adopted from the beta (ADOPTED below); then check that the blocks
//             that are new in the beta still give the Python frozen in the `frozen` golden
//
// Both need the page and Chrome: run them with with-steami-browser.sh (Node 22+).
//
//   bash with-steami-browser.sh <interfaces checkout> node compare-generated-python.mjs extract > golden.json
//   bash with-steami-browser.sh <interfaces checkout> node compare-generated-python.mjs compare \
//       --reference fixtures/steami-golden/reference.json --frozen fixtures/steami-golden/beta-new-blocks.json
//   ... extract --custom fixtures/steami-golden/non-default-inputs.json  adds the hand-written blocks with inputs
//       that are not the defaults (run on the reference checkout; keep only the entries with source "custom")
//   ... compare --update-frozen   rewrites the frozen golden (review the diff before committing it)
import {readFileSync, writeFileSync} from 'node:fs';
import {parseArgs} from 'node:util';

const {positionals, values: options} = parseArgs({
  allowPositionals: true,
  options: {
    reference: {type: 'string'},
    frozen: {type: 'string'},
    'update-frozen': {type: 'boolean', default: false},
    report: {type: 'string'},
    custom: {type: 'string'},
  },
});
const command = positionals[0];
if (!['extract', 'compare'].includes(command)) {
  throw new Error('Usage: compare-generated-python.mjs extract | compare --reference FILE --frozen FILE');
}
const page = new URL(process.env.STEAMI_URL ?? 'http://127.0.0.1:8000/steami/');
const devtools = new URL(process.env.CHROME_DEVTOOLS_URL ?? 'http://127.0.0.1:9222');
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
];
// The colour constants of steami_screen, as the colour blocks of the beta write them: a tuple of the same colour
const SCREEN_COLOURS = {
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
const NO_EQUIVALENT = [
  [(entry) => entry.type === 'io_steami_handleBegin' && ['Screen', 'UsbFile'].includes(entry.fields?.HANDLE),
    'the screen and the USB drive are started by their blocks: the migration removes this block'],
  [(entry, error) => entry.type === 'sensors_steami_gesture' && /Connection checks failed/.test(error),
    'the migration puts the gesture (a Number output on the beta) in a text_changeCase: Blockly refuses the connection'],
];
// The Python that differs in the writing only, not in what it does, for the blocks that the beta shapes differently
// (type of the reference block -> function(python of the reference) giving the Python of this editor)
const EQUIVALENT = {
  // the beta cannot tell calibrate() from calibrate(12): both are the 12 seconds of the library
  sensors_steami_calibrateDuration: (python) => python.replace('.calibrate(12)', '.calibrate()').replace('.calibrate(12, save=True)', '.calibrate(save=True)'),
  // the beta takes the threshold of is_loud() from an input, empty or not: the default 70 is not written
  sensors_steami_microphoneLoudThreshold: (python) => python.replace('.is_loud(70)', '.is_loud()'),
  // a project migrated to the beta shape puts the gesture in a text_changeCase (capitals), which changes nothing to
  // the capitals the library gives
  sensors_steami_gesture: (python) => python.replace('.read()', '.read().upper()'),
  sensors_steami_gestureTimeout: (python) => python.replace(/\.read\((.*?)\)\n/, '.read($1).upper()\n'),
};
// The colour constants of the old screen (color=RED, from steami_screen import RED) are the tuples of the colour blocks of
// the beta; a colour that is the default of the widget is not written (what the library does without it is the same)
const WIDGET_DEFAULT_COLOURS = {
  title: [153, 153, 153], subtitle: [102, 102, 102], gauge: [187, 187, 187], bar: [187, 187, 187], graph: [187, 187, 187],
  compass: [187, 187, 187], watch: [187, 187, 187], face: [255, 255, 85],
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
const adopted = (python) => ADOPTED.reduce((text, [pattern, replacement, when]) => (when(text) ? text.replace(pattern, replacement) : text), python);

async function openTab(url) {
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

// Page side. Defined as a function, then sent as text: it must not use anything of this module.
function pageSide() {
  const generate = (block) => {
    Blockly.Python.init(block.workspace);
    let code = Blockly.Python.blockToCode(block);
    if (Array.isArray(code)) code = 'result = ' + code[0] + '\n';
    return Blockly.Python.finish(code ?? '').trim() + '\n';
  };
  const record = (workspace, type, source, xml) => {
    const entry = {type, source, xml};
    try {
      const block = Blockly.Xml.domToBlock(Blockly.utils.xml.textToDom(xml), workspace);
      entry.fields = {};
      for (const input of block.inputList) {
        for (const field of input.fieldRow) {
          if (field.name && typeof field.getOptions === 'function') entry.fields[field.name] = String(field.getValue());
        }
      }
      entry.python = generate(block);
    } catch (error) {
      entry.error = String(error).slice(0, 300);
    }
    workspace.clear();
    return entry;
  };
  const dropdownCombinations = (block) => {
    let cases = [{}];
    for (const input of block.inputList) {
      for (const field of input.fieldRow) {
        if (field.name && typeof field.getOptions === 'function') {
          cases = cases.flatMap((fields) => field.getOptions().map(([, value]) => ({...fields, [field.name]: value})));
        }
      }
    }
    return cases;
  };
  const xmlOf = (block) => Blockly.Xml.domToText(Blockly.Xml.blockToDom(block, true));

  return {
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
    // toolbox blocks, as dragged out of the flyout, with each combination of their dropdowns
    toolbox() {
      const workspace = new Blockly.Workspace();
      const entries = [];
      for (const item of Main.getWorkSpace().getToolbox().getToolboxItems()) {
        const contents = item.getContents?.();
        if (!Array.isArray(contents)) continue;
        for (const info of contents) {
          if (String(info.kind).toLowerCase() !== 'block') continue;
          let xml = info.blockxml && (typeof info.blockxml === 'string' ? Blockly.utils.xml.textToDom(info.blockxml) : info.blockxml);
          if (!xml) {
            const block = Blockly.serialization.blocks.append({...info, kind: undefined}, workspace);
            xml = Blockly.utils.xml.textToDom(xmlOf(block));
            workspace.clear();
          }
          const type = xml.getAttribute('type');
          let cases = [{}];
          try {
            // the blocks of the other boards, shared with this editor, keep the dropdowns of the toolbox
            const block = Blockly.Xml.domToBlock(xml, workspace);
            if (/_steami_/.test(type)) cases = dropdownCombinations(block);
          } catch (error) {
            // the record below reports it
          }
          workspace.clear();
          for (const fields of cases) {
            let text = Blockly.Xml.domToText(xml);
            try {
              const block = Blockly.Xml.domToBlock(xml, workspace);
              for (const [name, value] of Object.entries(fields)) block.setFieldValue(value, name);
              text = xmlOf(block);
            } catch (error) {
              workspace.clear();
              continue; // a dropdown that a previous one removes or replaces
            }
            workspace.clear();
            entries.push(record(workspace, type, 'toolbox', text));
          }
        }
      }
      workspace.dispose();
      return entries;
    },
    // the STeaMi block types that no toolbox shows, with empty inputs, and each combination of their dropdowns
    bare(shownTypes) {
      const workspace = new Blockly.Workspace();
      const entries = [];
      const types = Object.keys(Blockly.Blocks).filter((type) => /^(display|io|sensors|communication|text|math)_steami_/.test(type) && !shownTypes.includes(type));
      for (const type of types.sort()) {
        if (!Blockly.Blocks[type]) continue;
        let cases;
        try {
          const block = workspace.newBlock(type);
          cases = dropdownCombinations(block);
          block.dispose();
        } catch (error) {
          entries.push({type, source: 'bare', error: String(error).slice(0, 300)});
          continue;
        }
        for (const fields of cases) {
          const block = workspace.newBlock(type);
          try {
            for (const [name, value] of Object.entries(fields)) block.setFieldValue(value, name);
          } catch (error) {
            // a dropdown that a previous one removes or replaces: this combination does not exist
            block.dispose();
            continue;
          }
          const xml = xmlOf(block);
          block.dispose();
          entries.push(record(workspace, type, 'bare', xml));
        }
      }
      workspace.dispose();
      return entries;
    },
    // blocks written by hand (XML of the reference editor) with inputs that are not the defaults
    custom(xmls) {
      const workspace = new Blockly.Workspace();
      const entries = xmls.map((xml) => record(workspace, Blockly.utils.xml.textToDom(xml).getAttribute('type'), 'custom', xml));
      workspace.dispose();
      return entries;
    },
    // the blocks of a golden of the reference, migrated to this editor as a saved project would be
    migrate(entries) {
      const workspace = new Blockly.Workspace();
      const xmlns = 'xmlns="https://developers.google.com/blockly/xml"';
      const migrated = entries.map((entry) => {
        const out = {key: entry.key};
        try {
          const text = ProjectsCleaner.DB.steami.handler(`<xml ${xmlns}>${entry.xml}</xml>`);
          const dom = Blockly.utils.xml.textToDom(text);
          const top = [...dom.children].find((child) => child.tagName.toLowerCase() === 'block');
          out.type = top.getAttribute('type');
          out.xml = Blockly.Xml.domToText(top);
          if (/^untranslatable_/.test(out.type)) throw new Error('block without equivalent: ' + out.type);
          const block = Blockly.Xml.domToBlock(top, workspace);
          out.python = generate(block);
        } catch (error) {
          out.error = String(error).slice(0, 300);
        }
        workspace.clear();
        return out;
      });
      workspace.dispose();
      return migrated;
    },
  };
}

async function inPage(url, steps) {
  const tab = await openTab(url);
  try {
    await tab.evaluate(`window.__golden = (${pageSide.toString()})(); window.__golden.ready()`);
    return await steps((expression) => tab.evaluate(expression));
  } finally {
    await tab.close();
  }
}

const revisionUrl = (revision) => {
  const url = new URL(page);
  if (revision) url.searchParams.set('board', revision);
  return url.href;
};

// Entries with a key: type, fields, source and rank among the entries of that type and source.
function keyed(entries) {
  const seen = new Map();
  return entries.map((entry) => {
    const base = [entry.type, JSON.stringify(entry.fields ?? {}), entry.source].join('|');
    const rank = seen.get(base) ?? 0;
    seen.set(base, rank + 1);
    return {key: base + '|' + rank, ...entry};
  });
}

// The blocks of every revision of the board (their toolboxes differ), then the bare blocks once.
async function extractAll(customFile) {
  const entries = new Map();
  const add = (revision, list) => {
    for (const entry of keyed(list)) {
      const existing = entries.get(entry.key);
      if (!existing) entries.set(entry.key, {...entry, revisions: [revision]});
      else existing.revisions.push(revision);
    }
  };
  let toolboxTypes = [];
  for (const revision of ['v1a', 'v1b', 'v1c']) {
    const list = await inPage(revisionUrl(revision), (run) => run('window.__golden.toolbox()'));
    toolboxTypes = toolboxTypes.concat(list.map((entry) => entry.type));
    add(revision, list);
  }
  const bare = await inPage(revisionUrl('v1c'), (run) => run(`window.__golden.bare(${JSON.stringify([...new Set(toolboxTypes)])})`));
  add('all', bare);
  if (customFile) {
    const xmls = JSON.parse(readFileSync(customFile, 'utf8'));
    add('v1c', await inPage(revisionUrl('v1c'), (run) => run(`window.__golden.custom(${JSON.stringify(xmls)})`)));
  }
  return [...entries.values()];
}

if (command === 'extract') {
  console.log(JSON.stringify({entries: await extractAll(options.custom)}, null, 1));
  process.exit(0);
}

// ---- compare
if (!options.reference || !options.frozen) throw new Error('compare needs --reference and --frozen');
const reference = JSON.parse(readFileSync(options.reference, 'utf8')).entries;
const current = await extractAll();

// reference blocks, migrated, in the page of this editor
const migrated = await inPage(revisionUrl('v1c'), (run) => run(`window.__golden.migrate(${JSON.stringify(reference.map(({key, xml}) => ({key, xml})))})`));
const migratedByKey = new Map(migrated.map((entry) => [entry.key, entry]));

const failures = [];
const notes = [];
let same = 0;
let renamed = 0;
for (const entry of reference) {
  if (entry.error !== undefined) continue; // the reference could not generate it either
  const result = migratedByKey.get(entry.key);
  if (result.error !== undefined) {
    const known = NO_EQUIVALENT.find(([matches]) => matches(entry, result.error));
    if (known) notes.push(`not compared, ${entry.type} ${JSON.stringify(entry.fields ?? {})} [${entry.source}]: ${known[1]}`);
    else failures.push({block: entry.type, fields: entry.fields, source: entry.source, error: result.error, expected: entry.python});
    continue;
  }
  if (result.type !== entry.type) renamed++;
  // a colour of the old screen, WHITE imported from steami_screen, is the tuple of the same colour for the beta
  const expected = entry.type === 'display_steami_screenColor' && SCREEN_COLOURS[entry.fields?.COLOR]
    ? `result = (${SCREEN_COLOURS[entry.fields.COLOR].join(', ')})\n`
    : (EQUIVALENT[entry.type] ?? ((python) => python))(unitScale(screenColours(adopted(MENDED.reduce((text, [pattern, replacement]) => text.replace(pattern, replacement), entry.python)))));
  // with a colour, the text and the line of the first editor become the blocks of the beta, which do not call show()
  const showDropped = ['display_steami_addOledText', 'display_steami_drawOledLine'].includes(entry.type) && result.type !== entry.type
    && expected.endsWith('steami_screen.show()\n') && result.python === expected.replace(/steami_screen\.show\(\)\n$/, '');
  if (showDropped) notes.push(`show() dropped by the migration: ${entry.type} becomes ${result.type}, whose Python does not call show() [${entry.source}]`);
  if (result.python === expected || showDropped) same++;
  else failures.push({block: entry.type, becomes: result.type, fields: entry.fields, source: entry.source, expected, actual: result.python});
}

// the blocks new in the beta: their Python is frozen
// (the hand-written blocks are migrated too, but they do not make a type known: the toolbox blocks of a type are frozen)
const customKeys = new Set(reference.filter((entry) => entry.source === 'custom').map((entry) => entry.key));
const migratedTypes = new Set(migrated.filter((entry) => !customKeys.has(entry.key)).map((entry) => entry.type).filter(Boolean));
const fresh = current.filter((entry) => entry.error === undefined && /_steami_/.test(entry.type) && !migratedTypes.has(entry.type))
  .map(({key, type, source, revisions, python}) => ({key, type, source, revisions, python}));
if (options['update-frozen']) {
  writeFileSync(options.frozen, JSON.stringify({entries: fresh}, null, 1) + '\n');
  notes.push(`frozen golden rewritten: ${fresh.length} entries`);
} else {
  const frozen = new Map(JSON.parse(readFileSync(options.frozen, 'utf8')).entries.map((entry) => [entry.key, entry]));
  for (const entry of fresh) {
    const wanted = frozen.get(entry.key);
    if (!wanted) failures.push({block: entry.type, source: entry.source, error: 'new block not in the frozen golden', actual: entry.python});
    else if (wanted.python !== entry.python) failures.push({block: entry.type, source: entry.source, frozen: wanted.python, actual: entry.python});
    frozen.delete(entry.key);
  }
  for (const entry of frozen.values()) failures.push({block: entry.type, source: entry.source, error: 'frozen block no longer generated'});
}
// a block that the toolbox shows, or that a block of the reference becomes, must generate; the others (defined by the beta
// without a generator, out of its toolbox) are only reported
const errors = current.filter((entry) => entry.error !== undefined).map((entry) => ({block: entry.type, source: entry.source, error: entry.error}));
for (const entry of errors) {
  if (entry.source === 'toolbox' || migratedTypes.has(entry.block)) failures.push(entry);
  else notes.push(`not checked, no generator: ${entry.block} (${entry.error})`);
}

const summary = {referenceBlocks: reference.length, samePython: same, renamedByMigration: renamed, newInBeta: fresh.length, failures: failures.length};
if (options.report) writeFileSync(options.report, JSON.stringify({summary, failures}, null, 1));
for (const failure of failures) {
  console.log('FAIL ' + failure.block + (failure.becomes && failure.becomes !== failure.block ? ' -> ' + failure.becomes : '')
    + ' ' + JSON.stringify(failure.fields ?? {}) + ' [' + failure.source + ']' + (failure.error ? ' ' + failure.error : ''));
  if (failure.expected !== undefined && failure.actual !== undefined) {
    console.log('  expected:\n' + failure.expected.replace(/^/gm, '    | '));
    console.log('  actual:\n' + failure.actual.replace(/^/gm, '    | '));
  }
}
for (const note of notes) console.log(note);
console.log(JSON.stringify(summary));
process.exit(failures.length ? 1 : 0);
