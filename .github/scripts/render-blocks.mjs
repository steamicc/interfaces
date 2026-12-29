// Render Vittascience block projects (py2vitta output) as standalone SVG images.
// Run via:
//   .github/scripts/with-steami-browser.sh . node .github/scripts/render-blocks.mjs --out-dir DIR PROJECT_vitta.py...
// Writes DIR/<project name without _vitta>.svg. Exit code 1 if a render fails.
// The SVG is byte-reproducible (ids that Blockly generates at random are renamed) and
// has no external CSS or font, so that it displays correctly in an <img>.
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {basename} from 'node:path';
import {openEditor} from './lib/steami-page.mjs';

const args = process.argv.slice(2);
let outDir = null;
const projects = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--out-dir') outDir = args[++i];
  else projects.push(args[i]);
}
if (!outDir || projects.length === 0) {
  console.error('Usage: render-blocks.mjs --out-dir DIR PROJECT_vitta.py...');
  process.exit(2);
}

// Blockly gives some elements an id made of random characters (clip paths, patterns,
// filters) and each block a random id. Rename them in order of appearance.
function normalize(svg) {
  const ids = new Map();
  const attrId = /\b(id|data-id)="([^"]*)"/g;
  for (const match of svg.matchAll(attrId)) {
    if (!ids.has(match[2])) ids.set(match[2], `b${ids.size + 1}`);
  }
  let out = svg.replace(attrId, (_, name, id) => `${name}="${ids.get(id)}"`);
  out = out.replace(/url\(#([^)]*)\)/g, (m, id) => ids.has(id) ? `url(#${ids.get(id)})` : m);
  out = out.replace(/\b(xlink:href|href)="#([^"]*)"/g, (m, name, id) => ids.has(id) ? `${name}="#${ids.get(id)}"` : m);
  // Blockly computes the aria labels of blocks and fields lazily: depending on
  // the timing, a text field reads `Son` or `“, Son, ”`, a dropdown `opérateur:
  // arrondir` or `grille de choix: arrondir`. They are not drawn: drop them.
  out = out.replace(/ aria-label="[^"]*"/g, '');
  return out;
}

function blocksXml(text, file) {
  const match = text.match(/^Blocks:\s*(<xml[\s\S]*?<\/xml>)/m);
  if (!match) throw new Error(`${file}: no "Blocks: <xml>" in the header`);
  return match[1];
}

await mkdir(outDir, {recursive: true});
// Fixed viewport: the layout must not depend on the machine.
const tab = await openEditor({mode: 'blocks'}, {viewport: {width: 1400, height: 900}});
let failed = 0;
try {
  for (const file of projects) {
    const name = basename(file).replace(/\.py$/, '').replace(/_vitta$/, '');
    try {
      const xml = blocksXml(await readFile(file, 'utf8'), file);
      const svg = await tab.evaluate(async (project) => {
        const cm = CodeManager.getSharedInstance();
        const ws = Blockly.getMainWorkspace();
        ws.clear();
        cm._xmlToWorkspace(project);
        ws.cleanUp();
        // let the renderer finish (block sizes depend on the text measures)
        await new Promise(resolve => setTimeout(resolve, 300));
        if (ws.getAllBlocks(false).length === 0) throw new Error('no block loaded');
        return Blockly.VittaScreenshot.workspaceSvg(ws, '');
      }, xml);
      await writeFile(`${outDir}/${name}.svg`, normalize(svg));
      console.log(`[OK] ${file} -> ${outDir}/${name}.svg`);
    } catch (error) {
      failed += 1;
      console.error(`[FAIL] ${file}: ${error.message}`);
    }
  }
} finally {
  await tab.close();
}
process.exit(failed ? 1 : 0);
