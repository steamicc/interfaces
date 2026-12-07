// Dev site only: checks the cleanup of the wiki annex modules on the board
// (MicropythonRepl._wikiAnnexCleanupCommands, manifest .vitta-wiki-annexes).
// The commands sent before an upload run with python3 in a temporary folder that
// stands for the board file system. Run with: node --test .github/scripts/test-wiki-annexes.mjs
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';

const replPath = path.resolve(import.meta.dirname,
  '../../openInterface/interfaces/assets/js/serial/micropython/MicropythonRepl.js');
const MANIFEST = '.vitta-wiki-annexes';

// Commands sent by MicropythonRepl._removeLibrariesFromFS for a program and its state
async function cleanupCommands({code, libraries = {}, annexes, requestedLibs}) {
  const sandbox = {
    console, Promise, JSON, RegExp, Set, Object, Array, setInterval, clearInterval,
    INTERFACE_NAME: 'steami',
    AnsiUp: class {},
    jsonPath: (key) => key,
    Main: {getInterface: () => 'steami'},
    VittaInterface: {externalLibraries: libraries, wikiAnnexFiles: annexes},
  };
  vm.runInNewContext(fs.readFileSync(replPath, 'utf8') + '\nthis.MicropythonRepl = MicropythonRepl;',
    sandbox, {filename: replPath});
  const repl = new sandbox.MicropythonRepl({}, {progressBar: null, libraries});
  repl._code = code;
  let sent = null;
  repl.sendPasteCommand = async (commands) => {
    sent = commands;
    setImmediate(() => repl._FSlibrariesRemovedResolve());
  };
  await repl._removeLibrariesFromFS(requestedLibs ?? repl._getRequestedLibraries(code));
  return sent;
}

// Runs the commands on a "board" holding `files` and returns the files left on it
function runOnBoard(commands, files) {
  const board = fs.mkdtempSync(path.join(os.tmpdir(), 'wiki-annexes-'));
  try {
    for (const [name, content] of Object.entries(files)) fs.writeFileSync(path.join(board, name), content);
    execFileSync('python3', ['-c', commands.join('\n')], {cwd: board, encoding: 'utf8'});
    const left = {};
    for (const name of fs.readdirSync(board).sort()) left[name] = fs.readFileSync(path.join(board, name), 'utf8');
    return left;
  } finally {
    fs.rmSync(board, {recursive: true, force: true});
  }
}

const a = 'from b import helper\n';
const b = 'import c as other, time  # comment: import d\nhelper = 1\n';
const c = 'VALUE = 1\n';
const program = 'from a import *\nprint(helper)\n';

test('a wiki upload tracks every annex module the program needs', async () => {
  const libraries = {a, b, c, unused: 'x = 1\n'};
  const commands = await cleanupCommands({code: program, libraries, annexes: ['a.py', 'b.py', 'c.py', 'unused.py']});
  const left = runOnBoard(commands, {'main.py': 'old\n', 'notes.txt': 'kept\n'});
  assert.deepEqual(Object.keys(left), [MANIFEST, 'notes.txt']);
  assert.deepEqual(left[MANIFEST].split('\n').sort(), ['a.py', 'b.py', 'c.py']);
});

test('after a reload, the modules imported by a kept annex stay on the board', async () => {
  // the page no longer knows the annexes: only the program is sent
  const commands = await cleanupCommands({code: program});
  const left = runOnBoard(commands, {
    'main.py': program, 'a.py': a, 'b.py': b, 'c.py': c, 'stale.py': 'x = 1\n', 'user.py': 'untracked\n',
    [MANIFEST]: 'a.py\nb.py\nc.py\nstale.py',
  });
  assert.deepEqual(Object.keys(left), [MANIFEST, 'a.py', 'b.py', 'c.py', 'user.py']);
  assert.deepEqual(left[MANIFEST].split('\n').sort(), ['a.py', 'b.py', 'c.py']);
});

test('a program that no longer imports the annexes removes them and the manifest', async () => {
  const commands = await cleanupCommands({code: 'print(1)\n'});
  const left = runOnBoard(commands, {'a.py': a, 'b.py': b, 'user.py': 'untracked\n', [MANIFEST]: 'a.py\nb.py'});
  assert.deepEqual(Object.keys(left), ['user.py']);
});

test('a missing program or library source does not break the cleanup', async () => {
  for (const code of [undefined, null]) {
    const commands = await cleanupCommands({code, requestedLibs: [{filename: 'a.py', code: null}]});
    const left = runOnBoard(commands, {'b.py': b, [MANIFEST]: 'b.py'});
    assert.deepEqual(Object.keys(left), []);
  }
});
