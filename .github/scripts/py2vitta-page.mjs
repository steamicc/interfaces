// The browser side of py2vitta.py, which runs it: node py2vitta-page.mjs JOBS PHASE. Prints the results as JSON, one per job.
//
// Two phases, because the project header must carry the stable XML, which Python builds (see stable_xml): "convert"
// turns {normalizedCode, asWritten} into blocks, "verify" reloads the finished {projectFile} the way Vittascience opens it.
import {readFile} from 'node:fs/promises';
import {openEditor} from './lib/steami-page.mjs';

const [jobsFile, phase] = process.argv.slice(2);
const jobs = JSON.parse(await readFile(jobsFile, 'utf8'));

// Page side, sent as text: turns a program into blocks and gives back their XML and their Python.
// The projects keep the whole floats as integers (f(2.0) becomes f(2)), as they always were; asWritten (--raw) shows
// what the editor writes (steamicc/interfaces#347).
function convert(source, asWritten) {
  const {xml, blockTypes, untranslated, warnings} = SteamiRoundTrip.toBlocks(source, {columns: true, wholeFloatsAsIntegers: !asWritten});
  let regenCode = '';
  let regenError = warnings.length && blockTypes.length === 0 ? warnings.join(' | ') : null;
  try {
    // Reload from serialized XML so generated code matches the exact order Vittascience produces on open.
    regenCode = SteamiRoundTrip.toPython(xml).code;
  } catch (e) {
    regenError = String(e);
    regenCode = source;
  }
  return {
    blockCount: blockTypes.length,
    generic: untranslated,
    xml,
    regenCode,
    regenError,
    injectErrors: warnings,
  };
}

// Page side: the Python of a saved project, and how many blocks it has.
function reload(xml) {
  try {
    const {code, blockTypes} = SteamiRoundTrip.toPython(xml);
    return {code, blocks: blockTypes.length};
  } catch (e) {
    return {error: String(e)};
  }
}

async function verify(tab, content) {
  // The header as the editor reads it
  const headerRegExp = /"{3}([\s\S]*?)"{3}/;
  const header = content.match(headerRegExp)[1].trim();
  const blocksMatch = header.match(/Blocks:\s*([\s\S]*?<\/xml>)/);
  const xml = blocksMatch ? blocksMatch[1].trim() : '';
  const saved = content.replace(headerRegExp, '').trim() + '\n';
  const {code, blocks, error} = await tab.evaluate(reload, xml);
  if (error) return {parsedXml: Boolean(xml), reloadedBlocks: 0, synced: false, error};
  // Line-based comparison: whitespace inside string literals matters (a fully whitespace-insensitive check hid
  // indentation leaking into a triple-quoted subtitle). Trailing spaces and blank lines are ignored.
  const norm = (s) => s.split('\n').map((l) => l.replace(/\s+$/, '')).filter((l) => l !== '').join('\n');
  const normA = norm(code);
  const normB = norm(saved);
  const synced = normA === normB;
  let diffHint = null;
  if (!synced) {
    let i = 0;
    while (i < normA.length && i < normB.length && normA[i] === normB[i]) i++;
    diffHint = 'at ' + i + ': reload=' + JSON.stringify(normA.slice(Math.max(0, i - 20), i + 40)) +
      ' vs saved=' + JSON.stringify(normB.slice(Math.max(0, i - 20), i + 40));
  }
  return {parsedXml: Boolean(xml), reloadedBlocks: blocks, synced, diffHint};
}

const tab = await openEditor({mode: 'mixed'}, {timeout: 25000});
try {
  const results = [];
  for (const job of jobs) {
    // One failing job must not abort the batch (results are printed at the end).
    try {
      results.push(phase === 'verify' ? await verify(tab, job.projectFile) : await tab.evaluate(convert, job.normalizedCode, job.asWritten));
    } catch (e) {
      const message = String(e && e.message || e);
      results.push(phase === 'verify'
        ? {parsedXml: false, reloadedBlocks: 0, synced: false, error: message}
        : {error: 'conversion failed: ' + message});
    }
  }
  console.log(JSON.stringify(results, null, 2));
} finally {
  await tab.close();
}
