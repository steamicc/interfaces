// Checks that editing the blocks by hand updates the Python editor
// (steamicc/interfaces#90, #92). The test drives the page with real mouse events
// through Chrome DevTools, as a user would: drag a block from the toolbox, snap it,
// take it out again, pick a value in a dropdown.
//
// Code.renderContent (the Blockly change listener) waits for `projectManager`,
// created by the closed-source loadingPrivate, but only while loadingPrivate runs:
// - on the pruned dev site, loadingPrivate is a stub that creates a project manager;
// - with --checkout, on a plain checkout, the real loadingPrivate creates a visitor
//   project manager. The test then replaces loadingPrivate with an empty function
//   (the dev site before #90), then makes ProjectManagerVisitor.js fail to load (a
//   network error: loadingPrivate throws). No project manager is created, and the
//   blocks must still update the Python editor.
//
// It also checks the toolbox of each revision of the board (V1a, V1b, V1c, steamicc/interfaces#284): each
// block of the toolbox exists, its Python parses, and the toolbox holds the types of the toolbox of the
// Vittascience beta (fixtures/steami-toolbox) minus the DonutBot blocks, plus the blocks of this editor that the beta does not show.
// Run with with-steami-browser.sh (Node 22+, local HTTP site and Chrome DevTools).
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
import {parseArgs} from 'node:util';

const {values: options} = parseArgs({options: {checkout: {type: 'boolean', default: false}}});
const page = new URL(process.env.STEAMI_URL ?? 'http://127.0.0.1:8000/steami/');
const devtools = new URL(process.env.CHROME_DEVTOOLS_URL ?? 'http://127.0.0.1:9222');
for (const url of [page, devtools]) {
  if (url.protocol !== 'http:' || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
    throw new Error('The blocks-to-python test requires local HTTP services');
  }
}

// intercept: {pattern, status, body} served instead of the requests matching pattern
async function openTab(url, {intercept = null} = {}) {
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
    if (message.method === 'Fetch.requestPaused') {
      send('Fetch.fulfillRequest', {
        requestId: message.params.requestId, responseCode: intercept.status,
        responseHeaders: [{name: 'Content-Type', value: 'text/javascript'}],
        body: Buffer.from(intercept.body ?? '', 'utf8').toString('base64'),
      }).catch((error) => console.error('intercepted request not answered:', error.message));
    }
    pending.get(message.id)?.(message);
  });
  async function send(method, params) {
    const id = ++lastId;
    const message = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(method + ' timed out')), 12000);
      pending.set(id, reply => {
        clearTimeout(timer);
        pending.delete(id);
        resolve(reply);
      });
      socket.send(JSON.stringify({id, method, params}));
    });
    if (message.error) throw new Error(message.error.message);
    return message.result;
  }
  async function evaluate(expression) {
    const result = await send('Runtime.evaluate', {expression, awaitPromise: true, returnByValue: true});
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    }
    return result.result.value;
  }
  async function close() {
    socket.close();
    await fetch(new URL('/json/close/' + tab.id, devtools), {signal: AbortSignal.timeout(5000)});
  }
  if (intercept) await send('Fetch.enable', {patterns: [{urlPattern: intercept.pattern}]});
  // wide enough for the toolbox, the flyout and the workspace side by side
  await send('Emulation.setDeviceMetricsOverride', {width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false});
  await send('Page.navigate', {url});
  return {send, evaluate, close};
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

// Real mouse input: Blockly sees the same pointer events, focus changes and
// drags as with a user's mouse.
function mouse(tab) {
  const event = (type, {x, y}, buttons) => tab.send('Input.dispatchMouseEvent', {
    type, x, y, buttons, button: type === 'mouseMoved' && !buttons ? 'none' : 'left', clickCount: 1,
  });
  return {
    async click(point) {
      await event('mouseMoved', point, 0);
      await event('mousePressed', point, 1);
      await event('mouseReleased', point, 0);
      await delay(500);
    },
    // `to` is a point, or a function called once the block is picked up that
    // returns the point to release it at
    async drag(from, to) {
      const move = async (start, end, steps) => {
        for (let step = 1; step <= steps; step++) {
          await event('mouseMoved', {
            x: start.x + (end.x - start.x) * step / steps,
            y: start.y + (end.y - start.y) * step / steps,
          }, 1);
          await delay(25);
        }
      };
      await event('mouseMoved', from, 0);
      await event('mousePressed', from, 1);
      let here = from;
      if (typeof to === 'function') {
        here = {x: from.x + 300, y: from.y};
        await move(from, here, 10);
        to = await to(here);
      }
      await move(here, to, 20);
      await event('mouseReleased', to, 0);
      await delay(1000);
    },
  };
}

// Page-side helpers, evaluated once per tab. Points are viewport coordinates.
const helpers = `window.__blocksTest = {
  // the block, a few pixels inside its top-left corner, where a drag grabs it
  grip(block) {
    const box = block.getSvgRoot().getBoundingClientRect();
    return {x: box.left + 6, y: box.top + 6};
  },
  // where to release the block being dragged, the pointer being at (x, y), so
  // that its previous connection lands on the given connection
  dropOn(connection, x, y) {
    const scale = Main.getWorkSpace().scale;
    const dragged = Blockly.getSelected();
    const box = dragged.getSvgRoot().getBoundingClientRect();
    const previous = dragged.previousConnection.getOffsetInBlock();
    const target = connection.getSourceBlock().getSvgRoot().getBoundingClientRect();
    const offset = connection.getOffsetInBlock();
    return {x: x + target.left + offset.x * scale - (box.left + previous.x * scale),
      y: y + target.top + offset.y * scale - (box.top + previous.y * scale)};
  },
  center(element) {
    const box = element.getBoundingClientRect();
    return {x: box.left + box.width / 2, y: box.top + box.height / 2};
  },
  forever() {
    return Main.getWorkSpace().getTopBlocks(true).find((block) => block.type === 'forever');
  },
  pauses() {
    return Main.getWorkSpace().getAllBlocks(false).filter((block) => block.type === 'io_pause');
  },
  // the Python editor shows the code generated from the current blocks
  state() {
    const workspace = Main.getWorkSpace();
    return JSON.stringify({
      editor: Main.getCodeEditor().container.getValue(),
      generated: CodeManager.getSharedInstance()._generator.workspaceToCode(workspace),
      projectManager: typeof projectManager === 'undefined' || !projectManager ? 'none'
        : projectManager.constructor === Object ? 'stub' : projectManager.constructor.name,
      pauses: this.pauses().map((block) => ({
        parent: block.getParent()?.type ?? null,
        enabled: block.isEnabled(),
        unit: block.getFieldValue('UNIT'),
      })),
    });
  },
  // the blocks of the toolbox, as created by a drag out of the flyout, with the Python they give alone
  toolboxBlocks() {
    const workspace = new Blockly.Workspace();
    const blocks = [];
    for (const [category, item] of Main.getWorkSpace().getToolbox().getToolboxItems().entries()) {
      const contents = item.getContents?.();
      if (!Array.isArray(contents)) continue;
      let group = 0; // a label starts a new group of the category
      for (const info of contents) {
        if (String(info.kind).toLowerCase() === 'label') group++;
        if (String(info.kind).toLowerCase() !== 'block') continue;
        const xml = info.blockxml && (typeof info.blockxml === 'string' ? Blockly.utils.xml.textToDom(info.blockxml) : info.blockxml);
        const record = {type: info.type ?? xml?.getAttribute('type'), group: category + '.' + group};
        record.defined = Boolean(Blockly.Blocks[record.type]);
        try {
          workspace.clear();
          const block = xml ? Blockly.Xml.domToBlock(xml, workspace)
            : Blockly.serialization.blocks.append({...info, kind: undefined}, workspace);
          Blockly.Python.init(workspace);
          let code = Blockly.Python.blockToCode(block);
          if (Array.isArray(code)) code = code[0];
          record.code = Blockly.Python.finish(code);
        } catch (error) {
          record.error = String(error).slice(0, 200);
        }
        blocks.push(record);
      }
    }
    workspace.dispose();
    return JSON.stringify(blocks);
  },
  // block created alone in a workspace: its Python
  blockCode(type) {
    const workspace = new Blockly.Workspace();
    try {
      const block = workspace.newBlock(type);
      block.initSvg?.();
      Blockly.Python.init(workspace);
      let code = Blockly.Python.blockToCode(block);
      if (Array.isArray(code)) code = code[0];
      return JSON.stringify({code: Blockly.Python.finish(code)});
    } catch (error) {
      return JSON.stringify({error: String(error).slice(0, 200)});
    } finally {
      workspace.dispose();
    }
  },
  // as a user who types a program in code mode, then goes back to mixed mode
  // (the opening of a wiki program on the dev site does the same)
  async openProgram(program) {
    switchCodeMode(false);
    Main.importCode(program);
    await switchMixedMode(false);
  },
};`;

async function openInterface(options, url = page.href) {
  const tab = await openTab(url, options);
  await until('interface loading', () => tab.evaluate(`(() => {
    const loader = document.querySelector('#index-loader');
    return typeof Main !== 'undefined' && Boolean(Main.getCodeEditor()?.container)
      && !(loader && getComputedStyle(loader).display !== 'none');
  })()`));
  await delay(5000);
  await tab.evaluate(helpers);
  return tab;
}

const state = async (tab) => JSON.parse(await tab.evaluate('__blocksTest.state()'));
const failures = [];
const check = (condition, message, detail) => {
  if (!condition) failures.push(message + ': ' + JSON.stringify(detail));
};

// Default project: drag a pause block from the toolbox into the forever loop,
// then take it out of the loop.
async function dragPause(label, options, expectedManager) {
  const tab = await openInterface(options);
  try {
    const pointer = mouse(tab);
    const {projectManager} = await state(tab);
    check(projectManager === expectedManager, label + ': unexpected project manager', projectManager);
    // "Temps" is a subcategory: open "Entrées/Sorties" first
    for (const name of ['Entrées/Sorties', 'Temps']) {
      const category = await until('toolbox category ' + name, () => tab.evaluate(`(() => {
        const row = [...document.querySelectorAll('.blocklyToolboxCategory')].find((element) => element.textContent.trim() === ${JSON.stringify(name)});
        return row && row.getBoundingClientRect().width ? JSON.stringify(__blocksTest.center(row)) : '';
      })()`), 10000);
      await pointer.click(JSON.parse(category));
    }
    const flyoutPause = `Main.getWorkSpace().getFlyout().getWorkspace().getTopBlocks(false).find((block) => block.type === 'io_pause')`;
    await until('pause block in the toolbox', () => tab.evaluate(`Boolean(${flyoutPause}?.getSvgRoot().getBoundingClientRect().width)`), 10000);
    const from = JSON.parse(await tab.evaluate(`JSON.stringify(__blocksTest.grip(${flyoutPause}))`));
    await pointer.drag(from, async ({x, y}) => JSON.parse(await tab.evaluate(
      `JSON.stringify(__blocksTest.dropOn(__blocksTest.forever().getInput('DO').connection, ${x}, ${y}))`)));
    const snapped = await state(tab);
    check(snapped.pauses.length === 1 && snapped.pauses[0].parent === 'forever' && snapped.pauses[0].enabled,
      label + ': pause block not snapped into the forever loop', snapped.pauses);
    check(snapped.editor.includes('utime.sleep('), label + ': Python editor not updated after snapping a block', snapped.editor);
    check(snapped.editor === snapped.generated, label + ': Python editor differs from the blocks after snapping a block', snapped);

    // out of the loop, on an empty part of the workspace: a floating block is
    // disabled and leaves the code
    const [grip, empty] = JSON.parse(await tab.evaluate(`(() => {
      const loop = __blocksTest.forever().getSvgRoot().getBoundingClientRect();
      return JSON.stringify([__blocksTest.grip(__blocksTest.pauses()[0]), {x: loop.left + 40, y: loop.bottom + 200}]);
    })()`));
    await pointer.drag(grip, empty);
    const floating = await state(tab);
    check(floating.pauses.length === 1 && floating.pauses[0].parent === null && !floating.pauses[0].enabled,
      label + ': floating pause block not disabled', floating.pauses);
    check(!floating.editor.includes('utime.sleep'), label + ': Python editor still runs a floating block', floating.editor);
    check(floating.editor === floating.generated, label + ': Python editor differs from the blocks after a move', floating);
  } finally {
    await tab.close();
  }
}

// Program opened without touching the blocks: the first interaction is a value
// picked in a dropdown, whose menu lives outside the blocks area.
async function changeUnit(label, options = {}) {
  const program = 'import utime\n\nwhile True:\n    utime.sleep(1)\n';
  const tab = await openInterface(options);
  try {
    const pointer = mouse(tab);
    await tab.evaluate(`__blocksTest.openProgram(${JSON.stringify(program)})`);
    await until('program translated into blocks', () => tab.evaluate('__blocksTest.pauses().length === 1'), 15000);
    await delay(1000);
    const opened = await state(tab);
    check(opened.pauses.length === 1 && opened.pauses[0].unit === 'SEC', label + ': program not translated into a pause block', opened);
    const field = await tab.evaluate(`JSON.stringify(__blocksTest.center(__blocksTest.pauses()[0].getField('UNIT').getSvgRoot()))`);
    await pointer.click(JSON.parse(field));
    const option = await until('unit menu', () => tab.evaluate(`(() => {
      const item = [...document.querySelectorAll('.blocklyDropDownDiv .blocklyFieldGridItem')]
        .find((element) => element.textContent.trim().startsWith('milli'));
      return item && item.getBoundingClientRect().width ? JSON.stringify(__blocksTest.center(item)) : '';
    })()`), 10000);
    await pointer.click(JSON.parse(option));
    const changed = await state(tab);
    check(changed.pauses[0]?.unit === 'MILLI', label + ': unit not changed in the block', changed.pauses);
    check(changed.editor.includes('utime.sleep_ms(1)'), label + ': Python editor not updated after a dropdown change', changed.editor);
    check(changed.editor === changed.generated, label + ': Python editor differs from the blocks after a dropdown change', changed);
  } finally {
    await tab.close();
  }
}

// Revisions of the board: the toolbox of each is read from the page opened with ?board=
const revisions = ['v1a', 'v1b', 'v1c'];
const fixture = (revision) => JSON.parse(readFileSync(new URL(`./fixtures/steami-toolbox/beta-${revision}.json`, import.meta.url)));

// Blocks of this editor that the toolbox of the beta does not show
const ownToolboxBlocks = ['display_steami_setOledPixel', 'math_steami_isNaN', 'text_steami_formatDecimals',
  'variables_set', 'io_steami_pin', 'io_steami_pinOnOff', 'io_steami_pinWrite', 'io_steami_pinRead'];
// (variables_set: the pin block in a set variable block, `variables_set-pin` in the toolbox of the pads and pins)
// Blocks of the beta that this editor hides: the DonutBot library (stm32_donutbot) is not in our firmware
const hiddenToolboxBlocks = /^robots_donutbot_/;
// Blocks of this editor without equivalent on the beta, out of the toolbox: old type -> type in the style of the beta
const ownRenamedBlocks = {
  communication_steami_fileWrite: 'communication_steami_writeFile',
  communication_steami_withOpen: 'communication_steami_openFile',
  io_steami_boardBegin: 'io_steami_startBoard',
  io_steami_boardClaim: 'io_steami_claimChip',
  io_steami_boardClaimStatus: 'io_steami_getClaimStatus',
  io_steami_chip: 'io_steami_getChip',
  io_steami_status: 'io_steami_getStatusValue',
  display_steami_faceCustom: 'display_steami_showFaceFromValue',
};

// The Python of the blocks must parse: the version of Python that runs the validator parses it
function pythonErrors(programs) {
  const script = 'import ast, json, sys\n'
    + 'out = []\n'
    + 'for name, code in json.load(sys.stdin):\n'
    + '    try:\n'
    + '        ast.parse(code)\n'
    + '    except SyntaxError as error:\n'
    + '        out.append([name, str(error)])\n'
    + 'print(json.dumps(out))\n';
  return JSON.parse(execFileSync('python3', ['-I', '-c', script], {input: JSON.stringify(programs), encoding: 'utf8'}));
}

async function checkToolbox(revision) {
  const url = new URL(page);
  url.searchParams.set('board', revision);
  const tab = await openInterface({}, url.href);
  try {
    const label = 'toolbox ' + revision + ': ';
    // the toolbox may still be filled when the page is ready: read it again until it stops changing
    let blocks = JSON.parse(await tab.evaluate('__blocksTest.toolboxBlocks()'));
    for (let attempt = 0; attempt < 20; attempt++) {
      await delay(1000);
      const again = JSON.parse(await tab.evaluate('__blocksTest.toolboxBlocks()'));
      const unchanged = again.length === blocks.length;
      blocks = again;
      if (unchanged) break;
    }
    check(blocks.length > 100, label + 'toolbox nearly empty', blocks.length);
    check(await tab.evaluate('Blockly.Constants.getSelectedBoard()') === revision, label + 'revision not selected');
    const undefinedTypes = blocks.filter((block) => !block.defined).map((block) => block.type);
    check(!undefinedTypes.length, label + 'types missing from Blockly.Blocks', undefinedTypes);
    const failed = blocks.filter((block) => block.error).map((block) => [block.type, block.error]);
    check(!failed.length, label + 'blocks that do not create or generate', failed);
    const syntax = pythonErrors(blocks.filter((block) => block.code !== undefined).map((block) => [block.type, block.code]));
    check(!syntax.length, label + 'Python that does not parse', syntax);

    // same types as the beta, plus ours
    const types = new Set(blocks.map((block) => block.type));
    const expected = new Set([...fixture(revision).types.filter((type) => !hiddenToolboxBlocks.test(type)), ...ownToolboxBlocks]);
    const missing = [...expected].filter((type) => !types.has(type));
    const unexpected = [...types].filter((type) => !expected.has(type));
    check(!missing.length, label + 'types of the beta toolbox (or of ours) missing', missing);
    check(!unexpected.length, label + 'types that are neither in the beta toolbox nor ours', unexpected);
    // our blocks come last in their group of the category: after the ones of the beta
    for (const type of ownToolboxBlocks.filter((type) => types.has(type))) {
      const index = blocks.findIndex((block) => block.type === type);
      const sameCategory = blocks.slice(index + 1)
        .filter((other) => other.group === blocks[index].group && !ownToolboxBlocks.includes(other.type))
        .map((other) => other.type);
      check(!sameCategory.length, label + type + ' is not at the end of its group', sameCategory);
    }
  } finally {
    await tab.close();
  }
}

// The blocks kept from our editor exist, generate Python that parses, and old projects reach them
async function checkOwnBlocks() {
  const tab = await openInterface({});
  try {
    const label = 'own blocks: ';
    const programs = [];
    for (const [oldType, type] of Object.entries(ownRenamedBlocks)) {
      check(await tab.evaluate(`Boolean(Blockly.Blocks[${JSON.stringify(type)}])`), label + type + ' is not defined');
      check(await tab.evaluate(`typeof Blockly.Python[${JSON.stringify(type)}] === 'function'`), label + type + ' has no generator');
      check(await tab.evaluate(`!Blockly.Blocks[${JSON.stringify(oldType)}]`), label + oldType + ' is still defined next to ' + type);
      const migrated = await tab.evaluate(`STEAMI_PROJECT_BLOCKS[${JSON.stringify(oldType)}]?.({}, {})?.type`);
      check(migrated === type, label + oldType + ' is not migrated to ' + type, migrated);
      const {code, error} = JSON.parse(await tab.evaluate(`__blocksTest.blockCode(${JSON.stringify(type)})`));
      check(code !== undefined, label + type + ' does not generate', error);
      if (code !== undefined) programs.push([type, code]);
    }
    for (const type of ownToolboxBlocks) {
      const {code, error} = JSON.parse(await tab.evaluate(`__blocksTest.blockCode(${JSON.stringify(type)})`));
      check(code !== undefined, label + type + ' does not generate', error);
      if (code !== undefined) programs.push([type, code]);
    }
    const syntax = pythonErrors(programs);
    check(!syntax.length, label + 'Python that does not parse', syntax);
  } finally {
    await tab.close();
  }
}

for (const revision of revisions) await checkToolbox(revision);
await checkOwnBlocks();

if (options.checkout) {
  const emptyLoading = {intercept: {pattern: '*/interfaces/assets/js/events/loadingPrivate.js*', status: 200,
    body: 'async function loadingPrivate() {}\n'}};
  const failedLoading = {intercept: {pattern: '*/interfaces/assets/js/main/ProjectManagerVisitor.js*', status: 404}};
  await dragPause('visitor', {}, 'ProjectManagerVisitor');
  await changeUnit('visitor');
  await dragPause('empty loadingPrivate', emptyLoading, 'none');
  await changeUnit('empty loadingPrivate', emptyLoading);
  await dragPause('ProjectManagerVisitor.js not loaded', failedLoading, 'none');
  await changeUnit('ProjectManagerVisitor.js not loaded', failedLoading);
} else {
  await dragPause('dev site', {}, 'stub');
  await changeUnit('dev site');
}

if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
console.log('blocks-to-python: snapping, moving out and changing a dropdown of a block update the Python editor'
  + (options.checkout ? ' (visitor, empty loadingPrivate, ProjectManagerVisitor.js not loaded)' : ''));
