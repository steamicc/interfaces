// For the tests only: a MicroPython board on a fake serial port, that the real MicropythonRepl drives.
'use strict';

const BANNER = 'MicroPython v1.29.0 on 2026-12-01; STEAM32-WB55\r\nType "help()" for more information.\r\n';

/**
 * Friendly REPL, paste mode and raw REPL. A callback gives what the board prints, or null when the board stops
 * answering (as after a fatal error).
 *
 * @param {function(string): (string|null)} run What a pasted script prints
 * @param {object} [board]
 * @param {function(string): (string|null)} [board.runLine] What a line typed at the prompt prints
 * @param {function(): (string|null)} [board.interrupt] The answer to Ctrl-C, prompt included
 * @param {function(): boolean} [board.hasRawRepl] Whether Ctrl-A opens the raw REPL
 * @param {function(): boolean} [board.hasPrompt] Whether the board is at the prompt, where Ctrl-B prints the banner again
 * @param {function(): (string|null)} [board.softReset] What Ctrl-D prints in the raw REPL, before its banner
 * @param {function(): void} [board.runMain] Called by Ctrl-D at the prompt: the board restarts and runs main.py
 * @returns {object} The serial port, with writes: the characters received by the board, and hardReset(): the board
 *   restarts, even after it stopped answering, and runs main.py
 */
function fakeBoard(run, board = {}) {
	const {
		runLine = () => '',
		interrupt = () => '\r\n>>> ',
		hasRawRepl = () => true,
		hasPrompt = () => true,
		softReset = () => 'MPY: soft reboot\r\n',
		runMain = () => {}
	} = board;
	const RAW_BANNER = 'raw REPL; CTRL-B to exit\r\n>';
	const output = [];
	const writes = [];
	let paste = null;
	let raw = false;
	let stopped = false;
	let line = '';
	const print = (text) => {
		if (text === null) stopped = true;
		else if (!stopped) output.push(text);
	};
	return {
		isConnected: true,
		isDownloading: false,
		hasToClose: false,
		writes,
		hardReset() {
			paste = null;
			raw = false;
			stopped = false;
			line = '';
			output.length = 0;
			runMain();
		},
		// Not a reason to keep the process of the tests alive
		async sleep(ms) { await new Promise((resolve) => setTimeout(resolve, Math.min(ms, 5)).unref()); },
		async read() { return { value: output.shift(), done: false }; },
		async write(bytes) {
			for (const ch of new TextDecoder().decode(bytes)) {
				writes.push(ch);
				if (ch === '\x03') {
					paste = null;
					line = '';
					print(raw ? '' : interrupt());
				} else if (ch === '\x01') {
					if (!hasRawRepl()) continue;
					raw = true;
					line = '';
					print('\r\n' + RAW_BANNER);
				} else if (ch === '\x02') {
					if (paste || (!raw && !hasPrompt())) continue;
					raw = false;
					line = '';
					print('\r\n' + BANNER + '>>> ');
				} else if (ch === '\x05') {
					paste = [];
					print('\r\npaste mode; Ctrl-C to cancel, Ctrl-D to finish\r\n=== ');
				} else if (ch === '\x04' && raw) {
					const printed = softReset();
					print(printed === null ? null : 'OK\r\n' + printed + RAW_BANNER);
				} else if (ch === '\x04' && paste) {
					const printed = run(paste.join('\n'));
					paste = null;
					if (printed !== null) print('\r\n' + printed + '>>> ');
				} else if (ch === '\x04') {
					runMain();
				} else if (ch === '\n') {
					if (paste) {
						paste.push(line);
						print(line + '\r\n=== ');
					} else {
						const printed = runLine(line);
						print(line + '\r\n' + (printed === null ? '' : printed + '>>> '));
					}
					line = '';
				} else if (ch !== '\r') {
					line += ch;
				}
			}
		}
	};
}

module.exports = { fakeBoard, BANNER };
