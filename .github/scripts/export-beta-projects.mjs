// Exports the projects of fixtures/beta-projects/ from the Vittascience beta (steamicc/interfaces#284). Not run by CI: it needs
// the network. Run it by hand to renew the fixtures, with a headless Chrome that can reach the beta and DevTools on
// localhost (not the one of with-steami-browser.sh, which refuses every other host):
//
//   google-chrome --headless=new --remote-debugging-port=9333 --user-data-dir=<temp> about:blank &
//   CHROME_DEVTOOLS_URL=http://127.0.0.1:9333 node export-beta-projects.mjs --out-dir fixtures/beta-projects
//
// One project per category of the toolbox of the beta (V1c), saved by the beta itself: every block of the category placed in
// the workspace of the page, the XML taken the way the page saves a project (CodeManager._workspaceToXml). The blocks that only
// the toolbox of the V1a or V1b has go in one more project each (v1a-only, v1b-only). The DonutBot blocks are left out: this
// editor hides them. A project is a file <category>.xml, with the label of the category in its first comment.
import {mkdirSync, writeFileSync} from 'node:fs';
import {parseArgs} from 'node:util';
import {openTab} from './lib/steami-page.mjs';

const {values: options} = parseArgs({options: {'out-dir': {type: 'string'}, base: {type: 'string', default: 'https://beta.vittascience.com/steami/'}}});
if (!options['out-dir']) throw new Error('Usage: export-beta-projects.mjs --out-dir DIR');

// Page side, sent as text.
function pageSide() {
  const blocksOf = (item, workspace) => {
    const found = [];
    for (const info of item.getContents?.() ?? []) {
      if (String(info.kind).toLowerCase() !== 'block') continue;
      let xml = info.blockxml && (typeof info.blockxml === 'string' ? Blockly.utils.xml.textToDom(info.blockxml) : info.blockxml);
      if (!xml) {
        const block = Blockly.serialization.blocks.append({...info, kind: undefined}, workspace);
        xml = Blockly.Xml.blockToDom(block, true);
        block.dispose();
      }
      found.push(xml);
    }
    return found;
  };
  return {
    async ready() {
      const deadline = Date.now() + 90000;
      const isReady = () => typeof Main !== 'undefined' && Main.getWorkSpace?.()?.getToolbox?.()?.getToolboxItems?.().length > 5;
      while (!isReady() && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 500));
      if (!isReady()) throw new Error('The beta did not initialize at ' + location.href);
      await new Promise((resolve) => setTimeout(resolve, 8000));
      return true;
    },
    // [{id, name, xmls: [block xml, as text]}] for each category of the toolbox that holds blocks
    categories() {
      const scratch = new Blockly.Workspace();
      const list = [];
      for (const item of Main.getWorkSpace().getToolbox().getToolboxItems()) {
        const xmls = blocksOf(item, scratch).map((xml) => Blockly.Xml.domToText(xml));
        if (xmls.length) list.push({id: item.getId(), name: item.getName(), xmls});
      }
      scratch.dispose();
      return list;
    },
    // a project saved by the page with these blocks, one per row, none connected to another
    save(xmls) {
      const workspace = Main.getWorkSpace();
      const manager = CodeManager.getSharedInstance();
      workspace.clear();
      xmls.forEach((text, row) => {
        const block = Blockly.Xml.domToBlock(Blockly.utils.xml.textToDom(text), workspace);
        block.moveBy(20, 20 + row * 90);
      });
      const project = manager._workspaceToXml();
      workspace.clear();
      return {project, blocks: xmls.length};
    },
  };
}

const typeOf = (text) => /type="([^"]+)"/.exec(text)[1];
const skipped = (text) => /^robots_donutbot_/.test(typeOf(text));

async function read(revision) {
  const tab = await openTab(`${options.base}?board=${revision}&mode=blocks`, {timeout: 120000});
  try {
    await tab.evaluate(`window.__beta = (${pageSide.toString()})(); window.__beta.ready()`);
    const categories = await tab.evaluate('window.__beta.categories()');
    const saved = async (xmls) => (xmls.length ? tab.evaluate(`window.__beta.save(${JSON.stringify(xmls)})`) : null);
    return {categories, saved, close: () => tab.close()};
  } catch (error) {
    await tab.close();
    throw error;
  }
}

mkdirSync(options['out-dir'], {recursive: true});
const summary = [];
const write = async (name, label, saved, xmls) => {
  const result = await saved(xmls);
  if (!result) return;
  writeFileSync(`${options['out-dir']}/${name}.xml`, `<!-- ${label}: ${result.blocks} blocks, saved by the Vittascience beta -->\n${result.project}\n`);
  summary.push({project: name, blocks: result.blocks});
};

const typesInV1c = new Set();
const v1c = await read('v1c');
try {
  for (const category of v1c.categories) {
    const xmls = category.xmls.filter((text) => !skipped(text));
    xmls.forEach((text) => typesInV1c.add(typeOf(text)));
    if (category.id !== 'donutbot') await write(category.id, `${category.name} (V1c)`, v1c.saved, xmls);
  }
} finally {
  await v1c.close();
}
for (const revision of ['v1a', 'v1b']) {
  const other = await read(revision);
  try {
    const only = other.categories.flatMap((category) => category.xmls).filter((text) => !skipped(text) && !typesInV1c.has(typeOf(text)));
    await write(`${revision}-only`, `blocks of the toolbox of the ${revision.toUpperCase()} that the V1c does not have`, other.saved, only);
  } finally {
    await other.close();
  }
}
console.log(JSON.stringify(summary));
process.exit(0);
