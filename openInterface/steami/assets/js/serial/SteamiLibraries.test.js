// Run: node --test openInterface/steami/assets/js/serial/SteamiLibraries.test.js
'use strict';

// The installation of the libraries through the real MicropythonRepl, on a board
// simulated by Python: what the page sends is run, in a folder that stands for /flash.

const assert = require('node:assert');
const { spawn } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const { importedModules, neededLibraries } = require('./SteamiLibraries.js');
const { enhanceSteamiConnection } = require('./SteamiInterfaceConnection.js');
const bundled = require('../constants/main/libraries.js');

const REPL_PATH = path.resolve(__dirname, '../../../../interfaces/assets/js/serial/micropython/MicropythonRepl.js');
const LIB = path.resolve(__dirname, '../../lib');

// Runs each script in the same globals, as the REPL does, and answers its output.
const BOARD = `
import builtins, contextlib, io, json, os, sys, traceback
root = sys.argv[1]
full = sys.argv[2] == 'full'
revision = sys.argv[3]
if revision:
    # The steami package of the firmware: 'old' has no is_v1ab (before v0.78.0).
    import types
    class _Board:
        def __init__(self):
            self._logger = print
        def set_logger(self, logger):
            self._logger = logger
        def end(self):
            pass
    if revision != 'old':
        def is_v1ab(self):
            if self._logger:
                self._logger('[STeaMi] Board ' + revision)
            return revision == 'v1b'
        _Board.is_v1ab = is_v1ab
    steami = types.ModuleType('steami')
    steami.Steami = _Board()
    sys.modules['steami'] = steami
def real(p):
    return root + p[6:] if isinstance(p, str) and p.startswith('/flash') else p
for name in ('mkdir', 'remove', 'stat', 'listdir'):
    setattr(os, name, (lambda f: lambda p='.', *a, **k: f(real(p), *a, **k))(getattr(os, name)))
_rename = os.rename
os.rename = lambda a, b: _rename(real(a), real(b))
_open = open
class Full:
    def __init__(self, f): self.f = f
    def write(self, b): raise OSError(28, 'ENOSPC')
    def close(self): self.f.close()
def board_open(p, *a, **k):
    f = _open(real(p), *a, **k)
    return Full(f) if full and 'w' in (a[0] if a else '') else f
builtins.open = board_open
scope = {'__name__': '__main__'}
for line in sys.stdin:
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        try:
            exec(compile(json.loads(line), '<stdin>', 'exec'), scope)
        except BaseException:
            out.write(traceback.format_exc())
    sys.stdout.write(json.dumps({'out': out.getvalue(), 'names': [n for n in scope if not n.startswith('__')]}) + '\\n')
    sys.stdout.flush()
`;

function createBoard(t, { full = false, corrupt = false, mute = false, cut = null, revision = '' } = {}) {
	const root = fs.mkdtempSync(path.join(os.tmpdir(), 'steami-libraries-'));
	const python = spawn('python3', ['-c', BOARD, root, full ? 'full' : '', revision], { stdio: ['pipe', 'pipe', 'inherit'] });
	t.after(() => {
		python.kill();
		fs.rmSync(root, { recursive: true, force: true });
	});
	const answers = [];
	let rest = '';
	python.stdout.on('data', (data) => {
		rest += data;
		const lines = rest.split('\n');
		rest = lines.pop();
		for (const line of lines) answers.shift()(JSON.parse(line));
	});
	const board = { root, names: [], output: [], lines: [], paste: null, line: '' };
	const run = async (code) => {
		if (mute) return;
		const answer = await new Promise((resolve) => {
			answers.push(resolve);
			python.stdin.write(JSON.stringify(code) + '\n');
		});
		board.names = answer.names;
		const output = answer.out.replace(/\n/g, '\r\n') + '>>> ';
		board.output.push(cut ? cut(output, code) : output);
	};
	board.serial = {
		isConnected: true,
		isDownloading: false,
		hasToClose: false,
		async sleep() { await new Promise((resolve) => setTimeout(resolve, 1)); },
		async read() { return { value: board.output.shift(), done: false }; },
		async write(bytes) {
			assert.ok(bytes.every((byte) => byte < 0x80), 'the REPL drops every byte from 0x80');
			for (const ch of new TextDecoder().decode(bytes)) {
				if (ch === '\x03') {
					board.paste = null;
					board.line = '';
					board.output.push('\r\n>>> ');
				} else if (ch === '\x05') {
					board.paste = [];
					board.output.push('\r\npaste mode; Ctrl-C to cancel, Ctrl-D to finish\r\n=== ');
				} else if (ch === '\x04' && board.paste) {
					const code = board.paste.join('\n');
					board.paste = null;
					board.output.push('\r\n');
					await run(code);
				} else if (ch === '\n') {
					const line = board.line;
					board.line = '';
					if (board.paste) {
						board.paste.push(line);
						board.output.push(line + '\r\n=== ');
					} else {
						board.lines.push(line);
						board.output.push(line + '\r\n');
						await run(corrupt ? line.replace(/(_steami_lib\("write","[^"]*",")..../, '$1AAAA') : line);
					}
				} else if (ch !== '\r') {
					board.line += ch;
				}
			}
		}
	};
	return board;
}

const LIBRARY_FILES = {
	'demo.mpy': Uint8Array.from({ length: 700 }, (_, i) => (i * 7) % 256),
	'demo_extra.mpy': new Uint8Array([77, 6, 0, 31])
};
const DRIVER_FILES = {
	'wsen_pads/__init__.mpy': new Uint8Array([77, 6, 1]),
	'wsen_pads/device.mpy': Uint8Array.from({ length: 300 }, (_, i) => (i * 3) % 256)
};
const DRIVER = {
	name: 'wsen_pads',
	condition: 'v1ab',
	files: Object.entries(DRIVER_FILES).map(([name, bytes]) => ({
		name,
		size: bytes.length,
		sha256: crypto.createHash('sha256').update(bytes).digest('hex')
	}))
};
const LIBRARIES = [{
	name: 'demo',
	files: Object.entries(LIBRARY_FILES).map(([name, bytes]) => ({
		name,
		size: bytes.length,
		sha256: crypto.createHash('sha256').update(bytes).digest('hex')
	}))
}];

async function connect(t, { code = 'from demo import Thing\n', fetchLibrary, externalLibraries = {}, boardOptions, libraryTimeoutMs = 3000, libraries = LIBRARIES } = {}) {
	const board = createBoard(t, boardOptions);
	const messages = [];
	const progress = [];
	const fetched = [];
	const sandbox = {
		console, TextEncoder, TextDecoder, setTimeout, clearTimeout, setInterval, clearInterval,
		INTERFACE_NAME: 'steami',
		jsonPath: (k) => k,
		AnsiUp: class {},
		$: () => ({ addClass() {}, removeClass() {} }),
		InterfaceMonitor: { writeConsole() {}, scrollToBottom() {}, playMusicMessage() {} },
		InterfaceConnection: { varPanel: { isOpen: false } },
		sleep_ms: () => Promise.resolve(),
		document: { querySelector: () => null }
	};
	vm.runInNewContext(fs.readFileSync(REPL_PATH, 'utf8') + '\nthis.MicropythonRepl = MicropythonRepl;', sandbox, { filename: REPL_PATH });
	const repl = new sandbox.MicropythonRepl(board.serial, { progressBar: null, libraries: externalLibraries, writeChunkSize: 0.125 });
	repl.progressBar = {
		displayProgressBar() { progress.push('show'); },
		updateProgressBar(percent) { progress.push(percent); },
		hideProgressBar() { progress.push('hide'); }
	};
	const printed = [];
	repl._printResponseOnConsole = (response) => { printed.push(response); };
	repl.readingDelay = 1;
	const conn = { serial: board.serial, repl, async uploadPython() {}, async openRepl() {}, async doDisconnect() {}, reset() {} };
	enhanceSteamiConnection(conn, {
		monitor: { setup() {}, writeConsole(msg, color) { messages.push({ msg, color }); } },
		vittaInterface: { externalLibraries },
		getCode: () => code,
		libraries,
		fetchLibrary: fetchLibrary || (async (library, file) => {
			fetched.push(file);
			return LIBRARY_FILES[file] || DRIVER_FILES[file];
		}),
		pollIntervalMs: 1,
		libraryTimeoutMs,
		librarySilenceMs: 40
	});
	const loop = repl.readingLoop();
	t.after(async () => {
		board.serial.isConnected = false;
		await loop;
	});
	await repl.open();
	while (!repl.isOpen) await new Promise((resolve) => setTimeout(resolve, 2));
	printed.length = 0;
	const files = () => {
		const lib = path.join(board.root, 'lib');
		if (!fs.existsSync(lib)) return {};
		const names = fs.readdirSync(lib, { recursive: true }).map((f) => f.split(path.sep).join('/'))
			.filter((f) => fs.statSync(path.join(lib, f)).isFile()).sort();
		return Object.fromEntries(names.map((f) => [f, new Uint8Array(fs.readFileSync(path.join(lib, f)))]));
	};
	return { conn, repl, board, messages, progress, fetched, printed, files };
}

test('the imports of a program', () => {
	const modules = (code) => [...importedModules(code)].sort();
	assert.deepStrictEqual(modules('import a, b.c as d\nfrom e.f import g, h\n'), ['a', 'b', 'e']);
	assert.deepStrictEqual(modules('try:\n\timport a\nexcept ImportError: import b; import c\n'), ['a', 'b', 'c']);
	assert.deepStrictEqual(modules('# import a\nx = 1  # from b import c\nimport d  # , e\nimportant = 2\nfrom .f import g\n'), ['d']);
	assert.deepStrictEqual(modules('\uFEFFimport a\r\nfrom b import *\r\n'), ['a', 'b']);
});

test('the libraries that a program needs', () => {
	const names = (sources, own) => neededLibraries(sources, LIBRARIES, own).map((l) => l.name);
	assert.deepStrictEqual(names(['import demo']), ['demo']);
	assert.deepStrictEqual(names(['from demo_extra import x']), ['demo'], 'one module asks for the whole library');
	assert.deepStrictEqual(names(['import demonstration']), []);
	assert.deepStrictEqual(names(['import helper', 'import demo']), ['demo'], 'through a module of the project');
	assert.deepStrictEqual(names(['import demo'], ['demo']), [], 'the project has its own module');
});

test('a program that imports the base of a library, in the firmware, gets its drivers', () => {
	const names = (source, own) => neededLibraries([source], bundled.STEAMI_LIBRARIES, own).map((l) => l.name);
	assert.deepStrictEqual(names('from jacdac import Slider'), ['jacdac']);
	assert.deepStrictEqual(names('from jacdac_slider import Slider'), ['jacdac']);
	assert.deepStrictEqual(names('import jacdac', ['jacdac']), [], 'the project has its own module');
	assert.deepStrictEqual(names('import time'), []);
});

test('a missing library is installed, byte for byte, and leaves nothing behind', { timeout: 20000 }, async (t) => {
	const ctx = await connect(t);
	assert.strictEqual(await ctx.conn.installLibraries(), true);
	assert.deepStrictEqual(ctx.files(), LIBRARY_FILES);
	assert.deepStrictEqual(ctx.board.names, [], 'no helper stays in the memory of the program');
	assert.deepStrictEqual(ctx.messages.map((m) => m.color), ['neutral', 'success']);
	assert.ok(ctx.messages[0].msg.includes('demo'));
	// The upload message counts the program only (interfaces#298)
	assert.match(ctx.messages[1].msg, /^Library demo installed on the board \(\d+\.\d\d s\)\.$/);
	assert.strictEqual(ctx.progress[0], 'show');
	assert.strictEqual(ctx.progress[ctx.progress.length - 1], 'hide');
	assert.strictEqual(ctx.repl.isOpen, true);
	assert.deepStrictEqual(ctx.printed, [], 'the installation stays out of the console');
	assert.ok(Math.max(...ctx.board.lines.map((l) => l.length)) <= 200, 'short commands only');
});

test('nothing is downloaded, written nor said when the library is there', { timeout: 20000 }, async (t) => {
	const ctx = await connect(t);
	await ctx.conn.installLibraries();
	ctx.fetched.length = ctx.messages.length = ctx.progress.length = ctx.board.lines.length = 0;
	assert.strictEqual(await ctx.conn.installLibraries(), true);
	assert.deepStrictEqual([ctx.fetched, ctx.messages, ctx.progress], [[], [], []]);
	assert.ok(!ctx.board.lines.some((l) => l.includes('"open"')));
});

test('only the missing or different files are written', { timeout: 20000 }, async (t) => {
	const ctx = await connect(t);
	fs.mkdirSync(path.join(ctx.board.root, 'lib'));
	fs.writeFileSync(path.join(ctx.board.root, 'lib/demo.mpy'), LIBRARY_FILES['demo.mpy']);
	fs.writeFileSync(path.join(ctx.board.root, 'lib/demo_extra.mpy'), 'old');
	fs.writeFileSync(path.join(ctx.board.root, 'lib/mine.py'), 'x = 1');
	assert.strictEqual(await ctx.conn.installLibraries(), true);
	assert.deepStrictEqual(ctx.fetched, ['demo_extra.mpy']);
	assert.deepStrictEqual(Object.keys(ctx.files()), ['demo.mpy', 'demo_extra.mpy', 'mine.py']);
	assert.deepStrictEqual(ctx.files()['demo_extra.mpy'], LIBRARY_FILES['demo_extra.mpy']);
});

test('the temporary file of an installation that got no answer is gone after the next one', { timeout: 20000 }, async (t) => {
	// https://github.com/steamicc/interfaces/issues/282: the page gave up, the board kept an empty file.
	const ctx = await connect(t);
	fs.mkdirSync(path.join(ctx.board.root, 'lib'));
	fs.writeFileSync(path.join(ctx.board.root, 'lib/demo.mpy.steami-tmp'), '');
	fs.writeFileSync(path.join(ctx.board.root, 'lib/demo_extra.mpy'), 'old');
	fs.writeFileSync(path.join(ctx.board.root, 'lib/demo_extra.mpy.steami-tmp'), 'partial');
	assert.strictEqual(await ctx.conn.installLibraries(), true);
	assert.deepStrictEqual(ctx.files(), LIBRARY_FILES);
});

test('a program without library sends nothing to the board', { timeout: 20000 }, async (t) => {
	const ctx = await connect(t, { code: 'import time\n' });
	assert.strictEqual(await ctx.conn.installLibraries(), true);
	assert.deepStrictEqual(ctx.board.lines, []);
});

test('a module of the project that imports the library counts, its own library does not', { timeout: 20000 }, async (t) => {
	const through = await connect(t, { code: 'import helper\n', externalLibraries: { helper: 'import demo\n', other: '' } });
	assert.strictEqual(await through.conn.installLibraries(), true);
	assert.deepStrictEqual(through.files(), LIBRARY_FILES);
	const own = await connect(t, { externalLibraries: { demo: 'Thing = 1\n' } });
	assert.strictEqual(await own.conn.installLibraries(), true);
	assert.deepStrictEqual(own.files(), {});
});

// The firmware can drop the end of a text that it prints while it erases a page of
// its flash: https://github.com/steamicc/interfaces/issues/282
const MARKER = '__STEAMI_LIB__';
const CUTS = {
	'the end of the marker of a write': [/^_steami_lib\("write"/, (out) => out.replace(MARKER, '__STE')],
	'the status of a write': [/^_steami_lib\("write"/, (out) => out.replace('OK\r\n', '\r\n')],
	'the status of a check': [/^_steami_lib\("check"/, (out) => out.replace('DIFF', 'DI')],
	'the prompt after a write': [/^_steami_lib\("write"/, (out) => out.replace('>>> ', '>>')],
	'the answer of the pasted helper': [/def _steami_lib/, (out) => out.replace(MARKER, '_')],
	'the answer of the last command': [/^(?!def).*del _steami_lib/, (out) => out.replace(MARKER, '_')]
};
for (const [name, [command, lose]] of Object.entries(CUTS)) {
	test(`the library is installed although the board loses ${name}`, { timeout: 20000 }, async (t) => {
		let lost = 0;
		const cut = (out, code) => command.test(code) && !lost++ ? lose(out) : out;
		const ctx = await connect(t, { boardOptions: { cut }, libraryTimeoutMs: 1500 });
		assert.strictEqual(await ctx.conn.installLibraries(), true);
		assert.ok(lost, 'the answer was cut');
		assert.deepStrictEqual(ctx.files(), LIBRARY_FILES);
		assert.deepStrictEqual(ctx.board.names, []);
		const writes = ctx.board.lines.filter((l) => l.includes('"write"'));
		assert.strictEqual(new Set(writes).size, writes.length, 'nothing is written twice');
	});
}

const FAILURES = {
	'the network fails': { fetchLibrary: async () => { throw new TypeError('Failed to fetch'); } },
	'the file has not the expected size': { fetchLibrary: async () => new Uint8Array(3) },
	'a byte is lost on the way to the board': { boardOptions: { corrupt: true } },
	'the flash is full': { boardOptions: { full: true }, expected: /full/ },
	'the board stops answering': { boardOptions: { mute: true }, libraryTimeoutMs: 60 }
};
for (const [name, { expected, ...options }] of Object.entries(FAILURES)) {
	test(`no upload and a message when ${name}`, { timeout: 20000 }, async (t) => {
		const ctx = await connect(t, options);
		const original = console.error;
		console.error = () => {};
		t.after(() => { console.error = original; });
		assert.strictEqual(await ctx.conn.installLibraries(), false);
		assert.deepStrictEqual(ctx.files(), {}, 'no partial file');
		const last = ctx.messages[ctx.messages.length - 1];
		assert.strictEqual(last.color, 'warning');
		assert.ok(last.msg.includes('demo'));
		if (expected) assert.match(last.msg, expected);
		if (ctx.progress.length) assert.strictEqual(ctx.progress[ctx.progress.length - 1], 'hide');
	});
}

test('the upload starts once the library is installed, and not after a failure', { timeout: 20000 }, async (t) => {
	for (const installed of [true, false]) {
		const ctx = await connect(t);
		const steps = [];
		ctx.conn.softResetBoard = async () => ({ status: 'reset' });
		ctx.conn.prepareUploadFilesystem = async () => { steps.push('flash'); return { ok: true }; };
		ctx.conn.installLibraries = async () => { steps.push('libraries'); return installed; };
		const uploaded = await ctx.conn._uploadWhenReady();
		assert.deepStrictEqual(steps, ['flash', 'libraries']);
		assert.strictEqual(uploaded, installed);
	}
});

// --- The drivers of the V1a and V1b boards ---------------------------------------

const WITH_DRIVER = () => [...LIBRARIES, DRIVER];
const questions = (ctx) => ctx.board.lines.filter((l) => l === '_steami_lib("v1ab")').length;

test('a driver is not chosen from the imports', () => {
	assert.deepStrictEqual(neededLibraries(['import wsen_pads'], WITH_DRIVER()), []);
	assert.deepStrictEqual(neededLibraries(['import demo, wsen_pads'], WITH_DRIVER()).map((l) => l.name), ['demo']);
});

test('a V1c installs no driver, and is asked once per connection', { timeout: 20000 }, async (t) => {
	const ctx = await connect(t, { code: 'import time\n', libraries: WITH_DRIVER(), boardOptions: { revision: 'v1c' } });
	assert.strictEqual(await ctx.conn.installLibraries(), true);
	assert.deepStrictEqual(ctx.files(), {});
	assert.strictEqual(questions(ctx), 1);
	assert.deepStrictEqual(ctx.board.names, [], 'no helper stays in the memory of the program');
	assert.deepStrictEqual([ctx.messages, ctx.fetched, ctx.printed], [[], [], []], 'nothing said, downloaded nor printed');
	ctx.board.lines.length = 0;
	assert.strictEqual(await ctx.conn.installLibraries(), true);
	assert.deepStrictEqual(ctx.board.lines, [], 'nothing sent the second time');
});

test('a V1b installs the drivers in their folder, whatever the program imports', { timeout: 20000 }, async (t) => {
	const ctx = await connect(t, { code: 'import time\n', libraries: WITH_DRIVER(), boardOptions: { revision: 'v1b' } });
	assert.strictEqual(await ctx.conn.installLibraries(), true);
	assert.deepStrictEqual(ctx.files(), DRIVER_FILES);
	assert.deepStrictEqual(ctx.board.names, []);
	assert.deepStrictEqual(ctx.printed, [], 'the logger of steami stays silent');
	assert.ok(ctx.messages[0].msg.includes('wsen_pads'));
	ctx.fetched.length = 0;
	assert.strictEqual(await ctx.conn.installLibraries(), true);
	assert.strictEqual(questions(ctx), 1, 'asked once per connection');
	assert.deepStrictEqual(ctx.fetched, [], 'up to date: nothing downloaded');
});

test('a V1b with a program that imports a library gets both', { timeout: 20000 }, async (t) => {
	const ctx = await connect(t, { libraries: WITH_DRIVER(), boardOptions: { revision: 'v1b' } });
	assert.strictEqual(await ctx.conn.installLibraries(), true);
	assert.deepStrictEqual(ctx.files(), { ...LIBRARY_FILES, ...DRIVER_FILES });
});

test('the message names what is installed, not the drivers of another board', { timeout: 20000 }, async (t) => {
	for (const [revision, names] of [['v1c', 'demo'], ['v1b', 'demo, wsen_pads']]) {
		const ctx = await connect(t, { libraries: WITH_DRIVER(), boardOptions: { revision } });
		assert.strictEqual(await ctx.conn.installLibraries(), true);
		assert.strictEqual(ctx.messages.length, 2, revision);
		assert.strictEqual(ctx.messages[0].msg, `Installing the library ${names} on the board...`, revision);
		assert.ok(ctx.messages[1].msg.startsWith(`Library ${names} installed on the board (`), revision);
	}
});

test('an older firmware, or a board without steami, installs no driver', { timeout: 20000 }, async (t) => {
	for (const revision of ['old', '']) {
		const ctx = await connect(t, { code: 'import time\n', libraries: WITH_DRIVER(), boardOptions: { revision } });
		assert.strictEqual(await ctx.conn.installLibraries(), true, revision);
		assert.deepStrictEqual(ctx.files(), {}, revision);
		assert.deepStrictEqual(ctx.messages, [], revision);
	}
});

test('the answer to the question is asked again when the board loses it', { timeout: 20000 }, async (t) => {
	let lost = 0;
	const cut = (out, code) => code === '_steami_lib("v1ab")' && !lost++ ? out.replace(MARKER, '_') : out;
	const ctx = await connect(t, { code: 'import time\n', libraries: WITH_DRIVER(), boardOptions: { revision: 'v1b', cut }, libraryTimeoutMs: 1500 });
	assert.strictEqual(await ctx.conn.installLibraries(), true);
	assert.ok(lost);
	assert.deepStrictEqual(ctx.files(), DRIVER_FILES);
});

test('the bundled libraries are those of the bundled firmware', () => {
	const init = fs.readFileSync(path.resolve(__dirname, '../constants/main/init.js'), 'utf8');
	const version = init.match(/^const STEAMI_FIRMWARE_VERSION = "([^"]+)";$/m)[1];
	assert.strictEqual(bundled.STEAMI_LIBRARIES_VERSION, version, 'run .github/scripts/bundle-steami-libraries.py');
	const libraries = bundled.STEAMI_LIBRARIES.filter((l) => !l.condition);
	const drivers = bundled.STEAMI_LIBRARIES.filter((l) => l.condition);
	assert.deepStrictEqual(libraries.map((l) => l.name), ['jacdac']);
	// The drivers that the bundled firmware no longer holds, after the libraries.
	assert.deepStrictEqual(bundled.STEAMI_LIBRARIES.slice(0, 1), libraries);
	for (const driver of drivers) {
		assert.ok(['apds9960', 'wsen_hids', 'wsen_pads'].includes(driver.name), driver.name);
		assert.strictEqual(driver.condition, 'v1ab');
	}
	for (const { name, condition, files, frozen = [] } of bundled.STEAMI_LIBRARIES) {
		// Beside each file of a library, its source: the simulator runs it, with the source
		// of the base that is in the firmware. It has its own copy of the drivers.
		const expected = [...frozen, ...files.flatMap((f) => condition ? [f.name] : [f.name, f.name.replace(/\.mpy$/, '.py')])];
		const found = fs.readdirSync(path.join(LIB, name), { recursive: true }).map((f) => f.split(path.sep).join('/'))
			.filter((f) => fs.statSync(path.join(LIB, name, f)).isFile());
		assert.deepStrictEqual(found.sort(), expected.sort());
		for (const file of files) {
			const bytes = fs.readFileSync(path.join(LIB, name, file.name));
			assert.strictEqual(bytes.length, file.size);
			assert.strictEqual(crypto.createHash('sha256').update(bytes).digest('hex'), file.sha256, file.name);
		}
	}
});

test('the simulator knows every file of the bundled libraries', () => {
	const definitions = fs.readFileSync(path.resolve(__dirname, '../simulator/mosaic/definitions.js'), 'utf8');
	const jacdac = fs.readFileSync(path.resolve(__dirname, '../simulator/src/steami/jacdac.py'), 'utf8');
	const { files, frozen } = bundled.STEAMI_LIBRARIES.find((l) => l.name === 'jacdac');
	const drivers = files.map((f) => f.name.replace(/\.mpy$/, '.py'));
	for (const file of [...frozen, ...drivers]) {
		assert.ok(definitions.includes(`PATH_LIB_PY + 'jacdac/${file}'`), `${file}: add it to definitions.js`);
	}
	for (const file of drivers) {
		assert.match(jacdac, new RegExp(`^from ${file.replace('.py', '')} import `, 'm'), `${file}: import it in jacdac.py`);
	}
});
