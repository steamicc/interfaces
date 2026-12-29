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
import {NO_EQUIVALENT, expectedPython, fourSpaces, inPage, revisionUrl} from './steami-golden.mjs';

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

// Page side. Defined as a function, then sent as text: it must not use anything of this module.
function pageSide({generate}) {
  const record = (workspace, type, source, xml) => {
    const entry = {type, source, xml};
    try {
      const block = Blockly.Xml.domToBlock(Blockly.utils.xml.textToDom(xml), workspace);
      entry.fields = {};
      for (const input of block.inputList) {
        for (const field of input.fieldRow) {
          // a variable field holds the id of a variable, which changes at each run: its Python is the name of the variable
          if (field.name && typeof field.getOptions === 'function' && !(field instanceof Blockly.FieldVariable)) entry.fields[field.name] = String(field.getValue());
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
        if (field.name && typeof field.getOptions === 'function' && !(field instanceof Blockly.FieldVariable)) {
          cases = cases.flatMap((fields) => field.getOptions().map(([, value]) => ({...fields, [field.name]: value})));
        }
      }
    }
    return cases;
  };
  const xmlOf = (block) => Blockly.Xml.domToText(Blockly.Xml.blockToDom(block, true));

  return {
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
    const list = await inPage(revisionUrl(revision), pageSide, (run) => run('window.__golden.toolbox()'));
    toolboxTypes = toolboxTypes.concat(list.map((entry) => entry.type));
    add(revision, list);
  }
  const bare = await inPage(revisionUrl('v1c'), pageSide, (run) => run(`window.__golden.bare(${JSON.stringify([...new Set(toolboxTypes)])})`));
  add('all', bare);
  if (customFile) {
    const xmls = JSON.parse(readFileSync(customFile, 'utf8'));
    add('v1c', await inPage(revisionUrl('v1c'), pageSide, (run) => run(`window.__golden.custom(${JSON.stringify(xmls)})`)));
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
const migrated = await inPage(revisionUrl('v1c'), pageSide, (run) => run(`window.__golden.migrate(${JSON.stringify(reference.map(({key, xml}) => ({key, xml})))})`));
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
  const expected = expectedPython(entry);
  if (result.python === expected) same++;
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
// a block that is defined must generate, whether the toolbox shows it or not: a project that holds one would otherwise
// fail to generate its whole program. The types that cannot are listed here, each with its reason (none for now).
const NO_GENERATOR = {};
const errors = current.filter((entry) => entry.error !== undefined).map((entry) => ({block: entry.type, source: entry.source, error: entry.error}));
for (const entry of errors) {
  if (Object.hasOwn(NO_GENERATOR, entry.block)) notes.push(`no generator, excluded (${NO_GENERATOR[entry.block]}): ${entry.block}`);
  else failures.push(entry);
}
// every block writes its Python with 4 spaces per level, the helper functions of the common blocks too
for (const entry of current) {
  if (entry.python === undefined || entry.python === fourSpaces(entry.python)) continue;
  failures.push({block: entry.type, fields: entry.fields, source: entry.source, error: 'not indented with 4 spaces per level', expected: fourSpaces(entry.python), actual: entry.python});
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
