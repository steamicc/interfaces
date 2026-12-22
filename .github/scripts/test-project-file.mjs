// Dev site only: checks that the button of project-file.js opens a project file
// of the computer: a project exported by Vittascience (blocks in its header) or
// a plain Python file. Run with with-steami-browser.sh on the pruned site.
import {setTimeout as delay} from 'node:timers/promises';

const page = new URL(process.env.STEAMI_URL ?? 'http://127.0.0.1:8000/steami/');
const devtools = new URL(process.env.CHROME_DEVTOOLS_URL ?? 'http://127.0.0.1:9222');

async function until(description, predicate, timeout = 60000) {
  const end = Date.now() + timeout;
  do {
    const value = await Promise.resolve().then(predicate).catch(() => undefined);
    if (value) return value;
    await delay(200);
  } while (Date.now() < end);
  throw new Error(description + ' timed out');
}

async function openTab(url) {
  const created = new URL('/json/new', devtools);
  created.search = encodeURIComponent(url);
  const tab = await (await fetch(created, {method: 'PUT'})).json();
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
    pending.delete(message.id);
  });
  return {
    async evaluate(expression) {
      const id = ++lastId;
      const reply = await new Promise((resolve) => {
        pending.set(id, resolve);
        socket.send(JSON.stringify({id, method: 'Runtime.evaluate', params: {expression, awaitPromise: true, returnByValue: true}}));
      });
      if (reply.error) throw new Error(reply.error.message);
      if (reply.result.exceptionDetails) throw new Error(reply.result.exceptionDetails.exception?.description ?? reply.result.exceptionDetails.text);
      return reply.result.result.value;
    },
    async close() {
      socket.close();
      await fetch(new URL('/json/close/' + tab.id, devtools));
    },
  };
}

const number = (value) => `<block type="math_number"><field name="NUM">${value}</field></block>`;
const blocksOf = (value) => '<xml xmlns="https://developers.google.com/blockly/xml"><variables><variable id="v">n</variable></variables>'
  + `<block type="on_start" x="0" y="0"><statement name="DO"><block type="variables_set"><field name="VAR" id="v">n</field><value name="VALUE">${number(value)}</value></block></statement></block></xml>`;
const project = ({mode = 'blocks', xml = blocksOf(42), code = 'n = 42\n', name = 'steami'} = {}) =>
  `"""\nInterface: ${name}\nNom du projet: essai\nDescription: \nToolbox: vittascience\nMode: ${mode}\n\nBlocks: ${xml}\n\nProjet généré par Vittascience.\n"""\n\n${code}`;

const state = `JSON.stringify({
  mode: Main.getCodingMode(),
  sent: CodeManager.getSharedInstance().getCode(),
  shown: Main.getCodeEditor().container.getValue(),
  blocks: Main.getWorkSpace().getAllBlocks(false).map((block) => block.type),
  alerts: window.__alerts,
})`;

// Opens the page (in block mode, the default), then the file; `accept` answers the confirmation
async function openFile(name, text, {accept = true, startMode = 'blocks', after = null} = {}) {
  const url = new URL(page);
  url.searchParams.set('mode', startMode);
  const tab = await openTab(url.href);
  try {
    await until('open button', () => tab.evaluate(`(() => {
      const loader = document.querySelector('#index-loader');
      return document.querySelector('#steami-open-project') && (!loader || getComputedStyle(loader).display === 'none');
    })()`));
    await delay(4000);
    await tab.evaluate(`window.__alerts = []; window.alert = (text) => window.__alerts.push(text); window.confirm = () => ${accept};`);
    await tab.evaluate(`(() => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([${JSON.stringify(text)}], ${JSON.stringify(name)}));
      const input = document.querySelector('#steami-open-project-file');
      input.files = transfer.files;
      input.dispatchEvent(new Event('change', {bubbles: true}));
    })()`);
    await delay(3000);
    const result = JSON.parse(await tab.evaluate(state));
    if (after) {
      await tab.evaluate(after);
      await delay(3000);
      result.after = JSON.parse(await tab.evaluate(state));
    }
    return result;
  } finally {
    await tab.close();
  }
}

const failures = [];
const check = (condition, label, detail) => { if (!condition) failures.push(label + ': ' + JSON.stringify(detail)); };
await until('Chrome DevTools', async () => (await fetch(new URL('/json/version', devtools))).ok);

// a project saved in block mode: its blocks, and the program to send is the one of the blocks
const saved = await openFile('essai.py', project(), {
  // a block changed by the user (the editor generates the code once the blocks have had the focus)
  after: `(() => {
    const blocks = document.querySelector('#content_blocks');
    blocks.tabIndex = -1;
    blocks.focus();
    Main.getWorkSpace().getAllBlocks(false).find((block) => block.type === 'math_number').setFieldValue('43', 'NUM');
  })()`,
});
check(saved.mode === 'blocks' && saved.blocks.join() === 'on_start,variables_set,math_number', 'project in blocks', saved);
check(/^n = 42$/m.test(saved.sent) && !saved.alerts.length, 'project in blocks: program to send', saved);
check(/^n = 43$/m.test(saved.after.sent), 'project in blocks: changed block', saved.after);

// CRLF file with a byte order mark, opened from code mode
const windows = await openFile('essai.py', '﻿' + project({mode: 'mixed'}).replaceAll('\n', '\r\n'), {startMode: 'code'});
check(windows.mode === 'mixed' && windows.blocks.includes('variables_set') && /^n = 42$/m.test(windows.shown), 'Windows file in mixed mode', windows);

// a project saved in code mode: its text, even when the blocks of the header are others
const code = await openFile('essai.py', project({mode: 'code', xml: blocksOf(1), code: '# mon code\nn = 7\n'}));
check(code.mode === 'code' && code.sent === '# mon code\nn = 7\n', 'project in code mode', code);

// a plain Python file, whose docstring is not a header; then in blocks
const plainText = '"""Un programme."""\nn = 5\nprint(n)\n';
const plain = await openFile('programme.py', plainText, {after: 'switchBlockMode(false)'});
check(plain.mode === 'code' && plain.sent === plainText, 'plain Python file', plain);
check(plain.after?.mode === 'blocks' && plain.after.blocks.includes('variables_set'), 'plain Python file, then blocks', plain.after);

// nothing changes: refused confirmation, other extension
const refused = await openFile('essai.py', project(), {accept: false});
check(!refused.sent.includes('42') && !refused.alerts.length, 'refused confirmation', refused);
const other = await openFile('image.png', 'x');
check(other.alerts.length === 1 && other.sent !== 'x', 'other extension', other);

// a project of another board, and blocks that do not load: the text of the program, and a message
const microbit = await openFile('essai.py', project({name: 'microbit'}));
check(microbit.mode === 'code' && microbit.sent === 'n = 42\n' && microbit.alerts.length === 1, 'project of another board', microbit);
const broken = await openFile('essai.py', project({xml: '<xml><block type="unknown_block_type"></block></xml>'}));
check(broken.mode === 'code' && broken.sent === 'n = 42\n' && broken.alerts.length === 1, 'blocks that do not load', broken);

if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
console.log('project-file: projects in blocks, mixed and code mode, plain Python, refused and unreadable files');
