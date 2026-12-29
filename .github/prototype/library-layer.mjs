// Prototype (steamicc/interfaces#143): the steami package and a driver of micropython-steami-lib, unchanged, in Skulpt.
// Run: with-steami-browser.sh . node .github/prototype/library-layer.mjs PATH_OF_MICROPYTHON_STEAMI_LIB [--patched]
import {readdir, readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {openTab, until, editorUrl} from '../scripts/lib/steami-page.mjs';

const [library, flag] = process.argv.slice(2);
const here = import.meta.dirname;
const files = {};
for (const [name, dir] of [['steami', 'steami/steami'], ['wsen_hids', 'wsen-hids/wsen_hids']]) {
  for (const file of await readdir(join(library, 'lib', dir))) {
    if (file.endsWith('.py')) files[`src/lib/${name}/${file}`] = await readFile(join(library, 'lib', dir, file), 'utf8');
  }
}
files['src/lib/machine.py'] = await readFile(join(here, 'machine.py'), 'utf8');
files['src/lib/_steami_sliders.js'] = await readFile(join(here, '_steami_sliders.js'), 'utf8');

const programs = JSON.parse(await readFile(join(here, 'programs.json'), 'utf8'));
const tab = await openTab(editorUrl({mode: 'code', board: 'v1b'}));
try {
  await until('simulator', () => tab.evaluate(() => typeof VittaInterface !== 'undefined' && VittaInterface?.fetchDir && typeof Simulator !== 'undefined' && Boolean(Simulator.Mosaic?.externalLibraries)));
  await tab.evaluate(async (sources, current) => {
    await Simulator.loadSkulpt();
    window.python3Options = Sk.python3;
    Sk.python3 = true;
    Sk.execLimit = Infinity;
    if (current) return;
    const libraries = Simulator.Mosaic.externalLibraries;
    for (const name of Object.keys(libraries)) if (/^src\/lib\/(steami|wsen_hids|machine)(\.|\/)/.test(name)) delete libraries[name];
    // In memory, not fetched one by one: an import inside a module __getattr__ cannot wait for the network
    for (const [name, url] of Object.entries(libraries)) {
      if (Sk.builtinFiles.files[name] !== undefined) continue; // sys.js wraps the one of Skulpt
      Sk.builtinFiles.files[name] = await (await fetch(url)).text();
      delete libraries[name];
    }
    Object.assign(Sk.builtinFiles.files, sources);
  }, files, flag === '--current');
  if (flag === '--patched') await tab.evaluate((await import('./patches.mjs')).default);
  for (const [name, code] of Object.entries(programs)) {
    const result = await tab.evaluate(async (source) => {
      const printed = [];
      Sk.configure({output: (text) => printed.push(text), read: Simulator.builtinRead, __future__: window.python3Options});
      Sk.sysmodules = new Sk.builtin.dict([]);
      const start = performance.now();
      let error = null;
      const run = async () => {
        const bytes = await Sk.misceval.asyncToPromise(() => Sk.importModule('__builtins_bytearray', false, true));
        Sk.builtins.bytearray = bytes.$d.bytearray;
        await Sk.misceval.asyncToPromise(() => Sk.importMainWithBody('<stdin>', false, source, true));
      };
      try {
        await Promise.race([run(), new Promise((_, reject) => setTimeout(() => reject(new Error('no end after 8 s')), 8000))]);
      } catch (e) {
        error = String(e) + (e.traceback ? ' ' + e.traceback.map((t) => `${t.filename}:${t.lineno}`).join(' < ') : '');
      }
      return {ms: Math.round(performance.now() - start), printed: printed.join(''), error};
    }, code);
    console.log(`## ${name} (${result.ms} ms)\n${result.printed.trimEnd()}${result.error ? '\nERROR ' + result.error : ''}`);
  }
} finally {
  await tab.close();
}
