// For the tests only: the real MicropythonRepl on a fake STeaMi board, for the connection of SteamiInterfaceConnection.js.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const { fakeBoard, BANNER } = require('../../../../interfaces/assets/js/serial/micropython/fakeBoard.js');

const REPL_PATH = path.resolve(__dirname, '../../../../interfaces/assets/js/serial/micropython/MicropythonRepl.js');
const REPL_SOURCE = fs.readFileSync(REPL_PATH, 'utf8') + '\nthis.MicropythonRepl = MicropythonRepl;';

/**
 * Plugs a fake board on conn.serial and starts the reading loop of its REPL, until conn has another REPL or no port.
 *
 * state, read at each command:
 * - mode: 'missing' (no MicroPython), 'busy' (a banner, never a prompt), else the board answers;
 * - version: steami.version.VERSION, null when the firmware has none;
 * - fsMode: 'ok', 'error' or 'silent', the answer of the /flash preparation;
 * - resetMode: 'ok', 'noraw' (no raw REPL) or 'hang' (silent after the soft reset);
 * - writeError: what the serial port throws;
 * - breakMode: 'ignored', 'restarts' (a break of 1 s restarts the board, which answers again) or 'error'.
 *
 * events receives repl.write:, repl.print: (what reaches the console), board.softReset, board.break: (each
 * change of the break signal) and board.runMain.
 */
function plugFakeBoard(conn, { state, events, progressBar }) {
	// main.py runs from a restart until Ctrl-C
	let mainRuns = false;
	const answers = () => !['missing', 'busy', 'hung'].includes(state.mode);
	const board = fakeBoard(() => '', {
		runLine(line) {
			if (line.includes('__STEAMI_FS__')) {
				return { ok: '__STEAMI_FS__ OK\r\n', error: '__STEAMI_FS__ ERR OSError(19,)\r\n' }[state.fsMode] ?? '';
			}
			if (line === 'raise ValueError(1)') {
				return 'Traceback (most recent call last):\r\n  File "<stdin>", line 1, in <module>\r\nValueError: 1\r\n';
			}
			return line.includes('steami.version') ? `__STEAMI_V__ ${state.version === null ? 'None' : state.version}\r\n` : '';
		},
		interrupt() {
			if (state.mode === 'busy') return 'MicroPython v1.29.0 on 2026-12-01; STEAM32-WB55\r\n';
			if (answers() && mainRuns) {
				mainRuns = false;
				return '\r\nTraceback (most recent call last):\r\n  File "main.py", line 3, in <module>\r\nKeyboardInterrupt: \r\n' + BANNER + '>>> ';
			}
			return answers() ? '\r\n>>> ' : '';
		},
		hasPrompt: () => answers() && !mainRuns,
		hasRawRepl: () => answers() && state.resetMode !== 'noraw',
		softReset() {
			if (state.resetMode === 'hang') {
				state.mode = 'hung';
				return null;
			}
			events.push('board.softReset');
			return 'MPY: soft reboot\r\n';
		},
		runMain() {
			mainRuns = true;
			events.push('board.runMain');
		}
	});

	const sandbox = {
		console, TextEncoder, TextDecoder, setTimeout, clearTimeout, setInterval, clearInterval,
		INTERFACE_NAME: 'steami',
		jsonPath: (k) => k,
		AnsiUp: class {},
		$: () => ({ addClass() {}, removeClass() {} }),
		InterfaceMonitor: { writeConsole() {}, scrollToBottom() {}, playMusicMessage() {} },
		InterfaceConnection: { varPanel: { isOpen: false } },
		sleep_ms: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
		document: { querySelector: () => null }
	};
	vm.runInNewContext(REPL_SOURCE, sandbox, { filename: REPL_PATH });

	let repl = null;
	const serial = {
		get isConnected() { return conn.serial.isConnected && conn.repl === repl; },
		get isDownloading() { return conn.serial.isDownloading; },
		get hasToClose() { return conn.serial.hasToClose; },
		sleep: board.sleep,
		read: board.read,
		async write(bytes) {
			if (state.writeError) throw state.writeError;
			events.push(`repl.write:${JSON.stringify(new TextDecoder().decode(bytes))}`);
			await board.write(bytes);
		}
	};
	let brokenAt = null;
	conn.serial.port.setSignals = async (signals) => {
		if (state.breakMode === 'error') throw new Error('NetworkError: Failed to set control signals.');
		events.push(`board.break:${signals.break}`);
		if (signals.break) {
			brokenAt = Date.now();
		} else if (state.breakMode === 'restarts' && Date.now() - brokenAt >= state.breakMs) {
			state.mode = 'up-to-date';
			state.resetMode = 'ok';
			board.hardReset();
		}
	};
	repl = new sandbox.MicropythonRepl(serial, { progressBar: null, libraries: {} });
	repl.progressBar = progressBar;
	repl.readingDelay = 1;
	// The console is a DOM element: only record what reaches it
	repl._printResponseOnConsole = (response) => { events.push(`repl.print:${response}`); };
	conn.repl = repl;
	repl.readingLoop();
	return repl;
}

module.exports = { plugFakeBoard };
