// The browser side of py2vitta.py, which runs it: node py2vitta-page.mjs JOBS PHASE. Prints the results as JSON, one per job.
//
// Two phases, because the project header must carry the stable XML, which Python builds (see stable_xml): "convert"
// turns {normalizedCode, asWritten} into blocks, "verify" reloads the finished {projectFile} the way Vittascience opens it.
import {readFile} from 'node:fs/promises';
import {openEditor} from './lib/steami-page.mjs';

const [jobsFile, phase] = process.argv.slice(2);
const jobs = JSON.parse(await readFile(jobsFile, 'utf8'));

// Page side, sent as text: turns a program into blocks, lays them out and gives back their XML and their Python.
// The projects keep the whole floats as integers (f(2.0) becomes f(2)), as they always were; asWritten (--raw) shows
// what the editor writes (steamicc/interfaces#347).
function convert(source, asWritten) {
  const p2b = window.Python2Blocks;
  const ws = Blockly.getMainWorkspace();
  const cm = CodeManager.getSharedInstance();
  ws.clear();
  p2b.storedDisabledBlocks = [];
  p2b.steamiWholeFloatsAsIntegers = !asWritten;
  p2b.code = source;
  const injectErrors = [];
  const origErr = console.error;
  console.error = (...args) => {
    injectErrors.push(args.map(a => (a && a.stack) ? a.stack : String(a)).join(' '));
    origErr.apply(console, args);
  };
  try {
    p2b.injectBlocks();
  } finally {
    console.error = origErr;
  }
  // Lay out top-level blocks into clean non-overlapping columns using real bounding boxes.
  const topBlocks = ws.getTopBlocks(true);
  if (topBlocks.length > 1) {
    const primary = [];
    const secondary = [];
    for (const b of topBlocks) {
      if (b.type === 'on_start' || b.type === 'forever') {
        primary.push(b);
      } else {
        secondary.push(b);
      }
    }
    // The start block, then the forever blocks in source order (#146). code2blocks
    // creates the forever blocks in source order, and ws.getTopBlocks(false) keeps the
    // creation order. ws.getTopBlocks(true) sorts by position: organizePrototypeBlocks
    // only moves the first forever block, so the others would come before it.
    const created = ws.getTopBlocks(false);
    const rank = (b) => (b.type === 'on_start' ? -1 : created.indexOf(b));
    primary.sort((a, b) => rank(a) - rank(b));
    let yLeft = 20;
    let maxLeftWidth = 0;
    for (const b of primary) {
      b.render?.();
      const rect = b.getBoundingRectangle();
      const width = rect ? (rect.right - rect.left) : b.getHeightWidth().width;
      const height = rect ? (rect.bottom - rect.top) : b.getHeightWidth().height;
      const pos = b.getRelativeToSurfaceXY();
      b.moveBy(20 - pos.x, yLeft - pos.y);
      maxLeftWidth = Math.max(maxLeftWidth, width);
      yLeft += Math.ceil(height) + 60;
    }
    const xRight = primary.length ? Math.round(20 + maxLeftWidth + 80) : 20;
    let yRight = 20;
    for (const b of secondary) {
      b.render?.();
      const rect = b.getBoundingRectangle();
      const height = rect ? (rect.bottom - rect.top) : b.getHeightWidth().height;
      const pos = b.getRelativeToSurfaceXY();
      b.moveBy(xRight - pos.x, yRight - pos.y);
      yRight += Math.ceil(height) + 60;
    }
    // The code is generated in the order of ws.getTopBlocks(true): by y + x * sin(3°)
    // of each block's bounding box. The forever blocks go down until they come after
    // the last function, so the order is always: start block, functions, forever
    // blocks, the order py2vitta's normalizer gives the objects (#145).
    const scan = Math.sin(3 * Math.PI / 180);
    const key = (b) => {
      const rect = b.getBoundingRectangle();
      return rect.top + scan * rect.left;
    };
    const forevers = primary.filter((b) => b.type === 'forever');
    if (forevers.length && secondary.length) {
      const last = Math.max(...secondary.map(key));
      if (key(forevers[0]) <= last) {
        const shift = Math.ceil(last - key(forevers[0])) + 20;
        for (const b of forevers) b.moveBy(0, shift);
      }
    }
  }
  const allBlocks = ws.getAllBlocks(false);
  const generic = allBlocks
    .filter(b => /^(call_expression|untranslatable_)/.test(b.type))
    .map(b => b.type + ': ' + (b.getFieldValue('NAME') || b.getFieldValue('CODE') || ''));
  const xml = cm._workspaceToXml();
  let regenCode = '';
  let regenError = injectErrors.length && allBlocks.length === 0 ? injectErrors.join(' | ') : null;
  try {
    // Reload from serialized XML so generated code matches the exact order Vittascience produces on open.
    ws.clear();
    cm._xmlToWorkspace(xml);
    regenCode = Blockly.Python.workspaceToCode(ws);
  } catch (e) {
    regenError = String(e);
    regenCode = source;
  }
  return {
    blockCount: allBlocks.length,
    generic,
    xml,
    regenCode,
    regenError,
    injectErrors,
  };
}

// Page side: the Python of a saved project, and how many blocks it has.
function reload(xml) {
  const ws = Blockly.getMainWorkspace();
  ws.clear();
  try {
    CodeManager.getSharedInstance()._xmlToWorkspace(xml);
    return {code: Blockly.Python.workspaceToCode(ws), blocks: ws.getAllBlocks(false).length};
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
