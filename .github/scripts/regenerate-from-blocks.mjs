// Open Python programs in the STeaMi editor and save the Python of their blocks.
//
// Run via: .github/scripts/with-steami-browser.sh . node .github/scripts/regenerate-from-blocks.mjs PROGRAMS OUTPUT
// PROGRAMS is a JSON object {name: path of the program}; OUTPUT receives {name: {code} or {error}}.
// compare-sample-blocks.py runs it.
import {readFile, writeFile} from 'node:fs/promises';
import {openEditor} from './lib/steami-page.mjs';

const [programs, output] = process.argv.slice(2);
if (!output) throw new Error('Usage: regenerate-from-blocks.mjs PROGRAMS OUTPUT');
const tab = await openEditor({mode: 'mixed'});
try {
  const results = {};
  for (const [name, path] of Object.entries(JSON.parse(await readFile(programs, 'utf8')))) {
    const code = await readFile(path, 'utf8');
    results[name] = await tab.evaluate(async (source) => {
      const workspace = Blockly.getMainWorkspace();
      workspace.clear();
      const converter = window.Python2Blocks;
      converter.code = source;
      try {
        converter.injectBlocks();
        await new Promise(resolve => setTimeout(resolve, 250));
        return {code: Blockly.Python.workspaceToCode(workspace)};
      } catch (error) {
        return {error: String(error)};
      }
    }, code);
  }
  await writeFile(output, JSON.stringify(results));
} finally {
  await tab.close();
}
