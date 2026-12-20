// Checks that the projects saved before the names of the beta, and the projects saved by the beta, open in the STeaMi editor
// (steamicc/interfaces#284). Run it with with-steami-browser.sh (Node 22+, Chrome):
//
//   bash with-steami-browser.sh <interfaces checkout> node test-project-migration.mjs
//
// Each project is opened the way a saved project is reopened: CodeManager.loadBlocks() of its XML (the project migration
// STEAMI_PROJECT_BLOCKS and the loading of the workspace included), then:
//
//  1. old projects: each block of the reference golden (fixtures/steami-golden/reference.json: the XML that the previous
//     editor saved for every block of its toolbox, with each combination of its dropdowns, then for its other blocks and for
//     blocks with inputs that are not the defaults) is a project of its own. It must load without error, without a block
//     `untranslatable_*`, and generate the Python of the golden (what compare-generated-python.mjs requires of the same blocks
//     migrated one by one).
//  2. projects of the beta: fixtures/beta-projects/*.xml, one project per category of the toolbox of the beta, saved by the
//     beta (export-beta-projects.mjs). Each must load without error, without a warning about an unknown block, without a block
//     `untranslatable_*`, with all its blocks, and generate its code.
import {readFileSync, readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {NO_EQUIVALENT, expectedPython, inPage, revisionUrl} from './steami-golden.mjs';

const fixtures = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');
// blocks of the toolbox of the previous editor (fc0681d1), counted by type
const OLD_TOOLBOX_BLOCKS = 242;

// Page side, sent as text.
function pageSide({generate}) {
  const xmlns = 'xmlns="https://developers.google.com/blockly/xml"';
  return {
    // opens a project: loadBlocks() of its XML, as a saved project is reopened
    open(xml) {
      const logs = [];
      const original = {warn: console.warn, error: console.error};
      console.warn = (...args) => logs.push('warn: ' + args.join(' '));
      console.error = (...args) => logs.push('error: ' + args.join(' '));
      const result = {logs};
      try {
        result.status = CodeManager.getSharedInstance().loadBlocks(xml);
        result.success = result.status === CodeManager.STATUS.DOM.xmlSuccess;
        const workspace = Main.getWorkSpace();
        const tops = workspace.getTopBlocks(true);
        result.types = workspace.getAllBlocks(false).map((block) => block.type);
        result.topCount = tops.length;
        result.python = tops.length === 1 ? generate(tops[0]) : null;
        result.code = CodeManager.getSharedInstance().getGeneratedCode();
        result.unknown = result.types.filter((type) => !Blockly.Blocks[type]);
      } catch (error) {
        result.error = String(error).slice(0, 400);
      } finally {
        Object.assign(console, original);
      }
      return result;
    },
    // the blocks at the top of a project of the beta: how many the page must show
    countTop(xml) {
      return [...Blockly.utils.xml.textToDom(xml).children].filter((child) => ['block', 'shadow'].includes(child.tagName.toLowerCase())).length;
    },
    project(blockXml) {
      const dom = new DOMParser().parseFromString(`<xml ${xmlns}>${blockXml}</xml>`, 'text/xml');
      const block = dom.documentElement.firstElementChild;
      block.setAttribute('x', '20');
      block.setAttribute('y', '20');
      return new XMLSerializer().serializeToString(dom);
    },
  };
}

const failures = [];
const notes = [];
const problem = (kind, name, detail) => failures.push(`FAIL ${kind} ${name}: ${detail}`);
const bad = (result) => [
  ...(result.error ? [result.error] : []),
  ...(result.success === false ? ['loadBlocks() status ' + result.status + ' (the project was replaced by the default one)'] : []),
  ...(result.logs ?? []).filter((log) => /^error: /.test(log) || /not available|unknown|untranslatable/i.test(log)).map((log) => 'console ' + log.slice(0, 200)),
  ...(result.types ?? []).filter((type) => /^untranslatable_/.test(type)).map((type) => 'block ' + type),
  ...(result.unknown ?? []).map((type) => 'unknown block type ' + type),
];

// ---- 1. old projects
const reference = JSON.parse(readFileSync(path.join(fixtures, 'steami-golden/reference.json'), 'utf8')).entries
  .filter((entry) => entry.error === undefined);
const oldToolboxTypes = new Set(reference.filter((entry) => entry.source === 'toolbox').map((entry) => entry.type));
if (oldToolboxTypes.size !== OLD_TOOLBOX_BLOCKS) {
  problem('coverage', 'old toolbox', `${oldToolboxTypes.size} block types in the reference golden, ${OLD_TOOLBOX_BLOCKS} expected`);
}
let oldOpened = 0;
await inPage(revisionUrl('v1c'), pageSide, async (run) => {
  for (const entry of reference) {
    const name = `${entry.type} ${JSON.stringify(entry.fields ?? {})} [${entry.source}]`;
    const project = await run(`window.__golden.project(${JSON.stringify(entry.xml)})`);
    const result = await run(`window.__golden.open(${JSON.stringify(project)})`);
    const known = NO_EQUIVALENT.find(([matches]) => matches(entry, ''));
    if (known) {
      // the migration removes the block: an empty project, opened without error
      if (bad(result).length || result.topCount !== 0) problem('old', name, `expected an empty project (${known[1]}); got ${bad(result).concat(`${result.topCount} top blocks`).join('; ')}`);
      else notes.push(`opens empty, ${name}: ${known[1]}`);
      continue;
    }
    const wrong = bad(result);
    if (wrong.length) {
      problem('old', name, wrong.join('; '));
      continue;
    }
    const expected = expectedPython(entry);
    if (result.topCount !== 1) problem('old', name, `${result.topCount} top blocks, 1 expected`);
    else if (result.python !== expected) problem('old', name, `Python differs\n  expected:\n${expected.replace(/^/gm, '    | ')}\n  actual:\n${(result.python ?? '').replace(/^/gm, '    | ')}`);
    else oldOpened++;
  }
});

// a project of several blocks: the screen is refreshed right after each coloured text and line of the first editor,
// and the block that started the USB drive goes without taking the blocks after it
{
  const block = (type, inner = '', next = '') => `<block type="${type}">${inner}${next && `<next>${next}</next>`}</block>`;
  const number = (name, value) => `<value name="${name}"><shadow type="math_number"><field name="NUM">${value}</field></shadow></value>`;
  const text = (next) => block('display_steami_addOledText', '<value name="TEXT"><shadow type="text"><field name="TEXT">hi</field></shadow></value>'
    + number('X', 3) + number('Y', 4) + '<value name="COLOR"><block type="display_steami_screenColor"><field name="COLOR">GRAY</field></block></value>', next);
  const line = (next) => block('display_steami_drawOledLine', number('X0', 1) + number('Y0', 2) + number('X1', 3) + number('Y1', 4)
    + '<value name="COLOR"><block type="display_steami_screenColor"><field name="COLOR">RED</field></block></value>', next);
  const circle = (next) => block('display_steami_circle', '<field name="FILL">FALSE</field>' + number('X', 0) + number('Y', 0) + number('RADIUS', 10), next);
  const usb = (next) => block('io_steami_handleBegin', '<field name="HANDLE">UsbFile</field>', next);
  const repeat = (next) => block('controls_repeat', '<value name="TIMES"><shadow type="math_number"><field name="NUM">2</field></shadow></value>'
    + `<statement name="DO">${text(usb(line(circle())))}</statement>`, next);
  const chains = {
    'text, usb, line, circle': [text(usb(line(circle()))), ['.text(', '.show(', '.line(', '.show(', '.circle(']],
    'text, circle, usb at the end': [text(circle(usb())), ['.text(', '.show(', '.circle(']],
    'usb first': [usb(text(circle())), ['.text(', '.show(', '.circle(']],
    'in a loop, then a text': [repeat(text()), ['.text(', '.show(', '.line(', '.show(', '.circle(', '.text(', '.show(']],
  };
  await inPage(revisionUrl('v1c'), pageSide, async (run) => {
    for (const [name, [blocks, wanted]] of Object.entries(chains)) {
      const result = await run(`window.__golden.open(${JSON.stringify(`<xml xmlns="https://developers.google.com/blockly/xml">${blocks.replace('<block ', '<block x="20" y="20" ')}</xml>`)})`);
      const wrong = bad(result);
      const drawn = (result.code ?? '').split('\n').map((line) => line.trim()).filter((line) => /steami_screen\.(text|line|circle|show)\(/.test(line))
        .map((line) => /\.(\w+)\(/.exec(line)[0]);
      if (usbStarted(result.code)) wrong.push('the USB drive is still started');
      if (drawn.join() !== wanted.join()) wrong.push(`calls ${drawn.join(' ')}, expected ${wanted.join(' ')}`);
      if (wrong.length) problem('chain', name, wrong.join('; '));
    }
  });
}
function usbStarted(code) {
  return /usbfile/i.test(code ?? '');
}

// ---- 2. projects of the beta
const betaDirectory = path.join(fixtures, 'beta-projects');
const betaProjects = readdirSync(betaDirectory).filter((file) => file.endsWith('.xml')).sort();
if (!betaProjects.length) problem('coverage', 'beta projects', 'no project in ' + betaDirectory);
let betaOpened = 0;
let betaBlocks = 0;
for (const revision of ['v1c', 'v1a', 'v1b']) {
  // the blocks of the V1a and V1b toolboxes that the V1c does not have are opened on their own revision
  const files = betaProjects.filter((file) => (file === `${revision}-only.xml`) || (revision === 'v1c' && !/^v1[ab]-only\.xml$/.test(file)));
  if (!files.length) continue;
  await inPage(revisionUrl(revision), pageSide, async (run) => {
    for (const file of files) {
      const text = readFileSync(path.join(betaDirectory, file), 'utf8').replace(/^\s*<!--[\s\S]*?-->\s*/, '');
      const expectedTop = await run(`window.__golden.countTop(${JSON.stringify(text)})`);
      const result = await run(`window.__golden.open(${JSON.stringify(text)})`);
      const wrong = bad(result);
      if (result.topCount !== expectedTop) wrong.push(`${result.topCount} top blocks loaded, ${expectedTop} saved`);
      if (!result.code && !result.error) wrong.push('no code generated');
      if (wrong.length) problem('beta', `${file} (${revision})`, wrong.join('; '));
      else {
        betaOpened++;
        betaBlocks += expectedTop;
      }
    }
  });
}

for (const failure of failures) console.log(failure);
for (const note of notes) console.log(note);
const summary = {oldToolboxBlocks: oldToolboxTypes.size, oldProjects: reference.length, oldOpened, betaProjects: betaProjects.length, betaOpened, betaBlocks, failures: failures.length};
console.log(JSON.stringify(summary));
process.exit(failures.length ? 1 : 0);
