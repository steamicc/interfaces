// Round trip of the toolbox (steamicc/interfaces#284): each STeaMi block of the toolbox of a revision is put in a program,
// blocks -> Python -> blocks -> Python. The second Python must be the first one (the Python of the blocks is the canonical
// form that the converter must keep). The block itself may come back as another block of the same Python (a dynamic
// button state as the static one, a colour block as a tuple): `back` is only counted. Run it with with-steami-browser.sh:
//
//   bash with-steami-browser.sh <interfaces checkout> node test-steami-roundtrip.mjs
//
// EXCEPTIONS lists the blocks that cannot come back as they are, each with the reason. They are checked too: an exception
// that round trips again must leave the list.
import {openTab, revisionUrl} from './steami-golden.mjs';

const EXCEPTIONS = {
  // the numbers of the custom face are written in binary (0b00100100) and come back in decimal (36): same face, other text
  display_steami_showCustomFace: 'binary literals come back as decimal numbers',
};
const REVISIONS = ['v1a', 'v1c'];

let failures = 0;
const summary = [];
for (const revision of REVISIONS) {
  const url = new URL(revisionUrl(revision));
  url.searchParams.set('mode', 'mixed');
  const tab = await openTab(url.href);
  try {
  const result = await tab.evaluate(`(async () => {
      const deadline = Date.now() + 60000;
      while (!(window.Main && Main.getWorkSpace?.() && Main.getWorkSpace().getToolbox?.() && window.Python2Blocks) && Date.now() < deadline) await new Promise(r => setTimeout(r, 200));
      await new Promise(r => setTimeout(r, 4000));
      Python2Blocks.initParser();
      await new Promise(r => setTimeout(r, 2000));
      const ws = Blockly.getMainWorkspace();
      const items = [];
      for (const item of Main.getWorkSpace().getToolbox().getToolboxItems()) {
        const contents = item.getContents?.();
        if (!Array.isArray(contents)) continue;
        for (const info of contents) {
          if (String(info.kind).toLowerCase() !== 'block') continue;
          let xml = info.blockxml;
          if (!xml) continue;
          if (typeof xml !== 'string') xml = Blockly.Xml.domToText(xml);
          const type = Blockly.utils.xml.textToDom(xml).getAttribute('type');
          if (!/_steami_|^io_(writePwm|setPwm|stopPwm)|^actuators_(setServoAngle|continuousServo)/.test(type)) continue;
          items.push({type, xml});
        }
      }
      const out = [];
      for (const {type, xml} of items) {
        const entry = {type};
        try {
          ws.clear();
          const isValue = !!Blockly.Blocks[type] && (() => { const b = new Blockly.Workspace(); const blk = b.newBlock(type); const v = !!blk.outputConnection; b.dispose(); return v; })();
          const inner = isValue
            ? '<block type="variables_set"><field name="VAR">result</field><value name="VALUE">' + xml + '</value></block>'
            : xml;
          const program = '<xml xmlns="https://developers.google.com/blockly/xml"><block type="on_start" x="10" y="10"><statement name="DO">' + inner + '</statement></block></xml>';
          Blockly.Xml.domToWorkspace(Blockly.utils.xml.textToDom(program), ws);
          const code = Blockly.Python.workspaceToCode(ws);
          entry.code = code;
          ws.clear();
          const errors = [];
          const ce = console.error; console.error = (...a) => errors.push(a.map(String).join(' '));
          try { Python2Blocks.code = code; Python2Blocks.injectBlocks(); } finally { console.error = ce; }
          const types = ws.getAllBlocks(false).map(b => b.type);
          entry.back = types.includes(type);
          entry.types = [...new Set(types)].filter(t => !['on_start','forever','variables_set','math_number','text','colour_picker','logic_boolean'].includes(t));
          entry.regen = Blockly.Python.workspaceToCode(ws);
          entry.same = entry.regen === code;
          entry.errors = errors;
        } catch (e) {
          entry.error = String(e).slice(0, 200);
        }
        out.push(entry);
      }
      ws.clear();
      return out;
    })()`);
    const bad = result.filter((e) => e.error || !e.same);
    for (const e of bad) {
      if (Object.hasOwn(EXCEPTIONS, e.type)) continue;
      failures++;
      console.log(`FAIL ${revision} ${e.type}: ${JSON.stringify({same: e.same, error: e.error, types: e.types, errors: e.errors?.slice(0, 2)})}`);
      if (!e.same && !e.error) console.log('  code : ' + JSON.stringify(e.code) + '\n  regen: ' + JSON.stringify(e.regen));
    }
    for (const type of Object.keys(EXCEPTIONS)) {
      const e = result.find((r) => r.type === type);
      if (e && !e.error && e.same) {
        failures++;
        console.log(`FAIL ${revision} ${type}: listed as an exception but it round trips`);
      }
    }
    summary.push({revision, toolboxBlocks: result.length, back: result.filter((e) => e.back).length, same: result.filter((e) => e.same).length, errors: result.filter((e) => e.error).length});
  } finally {
    await tab.close();
  }
}
console.log(JSON.stringify({summary, exceptions: Object.keys(EXCEPTIONS).length, failures}));
process.exit(failures ? 1 : 0);
