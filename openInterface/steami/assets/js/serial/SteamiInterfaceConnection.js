'use strict';

/**
 * STeaMi connection enhancement on top of the shared MicroPython Web Serial
 * InterfaceConnection:
 * - Probes the MicroPython REPL with a bounded timeout instead of hanging
 *   forever when no MicroPython firmware is installed.
 * - Distinguishes a missing firmware from a busy/blocked MicroPython board
 *   (startup banner detected) so user files are never wiped accidentally.
 * - Checks the frozen steami.version.VERSION once per connection.
 * - Soft-resets the board before each upload to free the previous program's memory.
 * - Opens a confirmation modal and flashes the STeaMi MicroPython firmware via
 *   WebUSB + DAP.js (with progress bar), then automatically resumes the upload.
 * - Installs in /flash/lib the libraries that the program imports and that are not
 *   in the firmware, before the upload.
 */
(function (root) {
	const PROBE_ATTEMPT_MS = 1200;
	const PROBE_RETRY_MS = 1300;
	const PROBE_POST_FLASH_MS = 4000;
	const VERSION_TIMEOUT_MS = 2000;
	const BOOT_WAIT_MS = 1800;
	const POLL_INTERVAL_MS = 50;
	const RAW_REPL_TIMEOUT_MS = 1500;
	const SOFT_RESET_TIMEOUT_MS = 6000;
	// The DAPLink restarts the board on a serial break of 1 s: 0.3 s is not enough
	const BREAK_MS = 1000;
	// After a restart, a board silent that long has finished answering the probe
	const QUIET_MS = 250;
	const RAW_REPL_BANNER = 'raw REPL; CTRL-B to exit';

	const FS_MARKER = '__STEAMI_FS__';
	const FS_CHECK_TIMEOUT_MS = 3000;
	// One command of the installation of a library, its helper included
	const LIBRARY_TIMEOUT_MS = 8000;
	// A board silent that long without a whole answer is asked for it again
	const LIBRARY_SILENCE_MS = 1000;
	const LIBRARY_READING_DELAY_MS = 10;
	// Move to the flash filesystem, then (for an upload) make sure main.py can be opened
	// for writing. The upload writes with relative paths and the file panel lists the
	// current directory, so the current directory must be /flash.
	// The write chunk size of the REPL options bounds the payload of each f.write()
	// command of an upload, not the length of a command: upload commands are usually
	// longer than these ones.
	function buildFsPrepareCmd(checkMainWritable) {
		return 'exec("import os\\ntry:\\n os.chdir(\'/flash\')\\n' +
			(checkMainWritable ? ' open(\'main.py\',\'a\').close()\\n' : '') +
			' print(\'' + FS_MARKER + '\',\'OK\')\\n' +
			'except Exception as e:\\n print(\'' + FS_MARKER + '\',\'ERR\',repr(e))")';
	}
	const FS_PREPARE_CMD = buildFsPrepareCmd(true);
	const FS_CHDIR_CMD = buildFsPrepareCmd(false);

	const VERSION_PROBE_CMD =
		'exec("try:\\n from steami.version import VERSION as _v\\nexcept:\\n _v=None\\nprint(\'__STEAMI_V__\',_v)\\ndel _v")';

	function sleep(ms) {
		return new Promise((resolve) => setTimeout(resolve, ms));
	}

	function translate(key, fallback, vars) {
		let text = '';
		if (vars && typeof i18next !== 'undefined' && typeof i18next.t === 'function') {
			// i18next.t(key) alone empties {{...}}: give it the values, unescaped since callers use textContent.
			text = i18next.t(key, { ...vars, interpolation: { escapeValue: false } });
		} else if (typeof jsonPath === 'function') {
			text = jsonPath(key);
		}
		if (!text || text === key) {
			text = fallback || key;
		}
		if (vars) {
			for (const [k, v] of Object.entries(vars)) {
				text = text.replace(new RegExp(`\\{\\{${k}\\}\\}`, 'g'), String(v ?? ''));
			}
		}
		return text;
	}

	/**
	 * Enhance a Vittascience MicroPython InterfaceConnection object with STeaMi
	 * firmware probing and WebUSB/DAPLink flashing.
	 *
	 * @param {object} conn The shared InterfaceConnection singleton
	 * @param {object} [deps] Optional dependency overrides (used by unit tests)
	 * @returns {object}
	 */
	function enhanceSteamiConnection(conn, deps = {}) {
		const firmwareVersion = deps.firmwareVersion || deps.flasher || (typeof SteamiFirmwareVersion !== 'undefined' ? SteamiFirmwareVersion : null);
		const usbFlasher = deps.usbFlasher || deps.flasher || (typeof SteamiUsbFlasher !== 'undefined' ? SteamiUsbFlasher : null);
		const monitor = deps.monitor || (typeof InterfaceMonitor !== 'undefined' ? InterfaceMonitor : null);
		// Resolved when used: modal.js is a module script, so pseudoModal is defined
		// after this classic script has enhanced the connection.
		const getModalApi = () => deps.pseudoModal || (typeof pseudoModal !== 'undefined' ? pseudoModal : null);
		const getVittaInterface = () => deps.vittaInterface || (typeof VittaInterface !== 'undefined' ? VittaInterface : null);
		const doc = deps.document || (typeof document !== 'undefined' ? document : null);
		const getFirmwareVersion = deps.getFirmwareVersion || (() => STEAMI_FIRMWARE_VERSION);
		const steamiLibraries = typeof SteamiLibraries !== 'undefined' ? SteamiLibraries
			: typeof require === 'function' ? require('./SteamiLibraries.js') : null;
		const getLibraries = () => deps.libraries || (typeof STEAMI_LIBRARIES !== 'undefined' ? STEAMI_LIBRARIES : []);
		const getCode = deps.getCode || (() => (typeof CodeManager !== 'undefined' ? CodeManager.getSharedInstance().getCode() : ''));
		const fetchLibrary = deps.fetchLibrary || (async (library, file) => {
			const base = typeof _PATH !== 'undefined' ? _PATH : '/openInterface';
			// The version keeps a browser from giving the file of another firmware
			const response = await fetch(`${base}/steami/assets/lib/${library}/${file}?${STEAMI_LIBRARIES_VERSION}`);
			if (!response.ok) throw new Error(`${file}: HTTP ${response.status}`);
			return new Uint8Array(await response.arrayBuffer());
		});
		const getFirmwareFile = deps.getFirmwareFile || (() => STEAMI_FIRMWARE_FILE);
		const getFirmwareUrl = deps.getFirmwareUrl || (() => {
			const base = typeof _PATH !== 'undefined' ? _PATH : '/openInterface';
			return `${base}/steami/assets/firmware/${getFirmwareFile()}`;
		});
		const createProgressBar = deps.createProgressBar || (() => {
			if (typeof ProgressBar !== 'undefined') {
				const bar = new ProgressBar();
				bar.addProgressBarToDom();
				return bar;
			}
			return {
				displayProgressBar() {},
				updateProgressBar() {},
				hideProgressBar() {}
			};
		});
		const timings = {
			probeAttemptMs: deps.probeAttemptMs ?? PROBE_ATTEMPT_MS,
			probeRetryMs: deps.probeRetryMs ?? PROBE_RETRY_MS,
			probePostFlashMs: deps.probePostFlashMs ?? PROBE_POST_FLASH_MS,
			versionTimeoutMs: deps.versionTimeoutMs ?? VERSION_TIMEOUT_MS,
			fsCheckTimeoutMs: deps.fsCheckTimeoutMs ?? FS_CHECK_TIMEOUT_MS,
			libraryTimeoutMs: deps.libraryTimeoutMs ?? LIBRARY_TIMEOUT_MS,
			librarySilenceMs: deps.librarySilenceMs ?? LIBRARY_SILENCE_MS,
			bootWaitMs: deps.bootWaitMs ?? BOOT_WAIT_MS,
			pollIntervalMs: deps.pollIntervalMs ?? POLL_INTERVAL_MS,
			interruptDelayMs: deps.interruptDelayMs ?? 100,
			rawReplTimeoutMs: deps.rawReplTimeoutMs ?? RAW_REPL_TIMEOUT_MS,
			softResetTimeoutMs: deps.softResetTimeoutMs ?? SOFT_RESET_TIMEOUT_MS,
			breakMs: deps.breakMs ?? BREAK_MS,
			quietMs: deps.quietMs ?? QUIET_MS
		};

		const baseUploadPython = conn.uploadPython.bind(conn);
		const baseOpenRepl = conn.openRepl.bind(conn);
		const baseToggleFileSystem = typeof conn.toggleFileSystem === 'function' ? conn.toggleFileSystem.bind(conn) : null;
		const baseDoDisconnect = conn.doDisconnect.bind(conn);
		const baseReset = conn.reset.bind(conn);

		conn._isFlashingFirmware = false;
		conn._firmwareVersionChecked = false;
		conn._firmwareUpdateDeferred = false;
		conn._steamiProgressBar = null;
		// Held while an upload, the REPL opening or the file panel opening prepares the
		// board (probes, version check, /flash), so that two of them never send commands
		// at the same time. Cleared on disconnection in case a flow never ends.
		conn._steamiLock = null;
		conn._relaunchGetter = false;
		conn._boardRestarts = 0;

		conn._getProgressBar = function () {
			if (this.repl && this.repl.progressBar) {
				return this.repl.progressBar;
			}
			if (!this._steamiProgressBar) {
				this._steamiProgressBar = createProgressBar();
			}
			return this._steamiProgressBar;
		};

		conn._writeConsole = function (msg, color = 'neutral') {
			if (monitor && typeof monitor.writeConsole === 'function') {
				monitor.writeConsole(msg, color, true, true);
			}
		};

		conn._notifyError = function (msg) {
			if (deps.notifyError) {
				deps.notifyError(msg);
				return;
			}
			if (typeof VittaNotif !== 'undefined') {
				const notif = new VittaNotif(6);
				notif.displayNotification(null, msg, 'bg-danger');
			}
		};

		/**
		 * Wait for condition() to become truthy within timeoutMs.
		 */
		conn._waitUntil = async function (condition, timeoutMs) {
			const deadline = Date.now() + timeoutMs;
			while (Date.now() < deadline) {
				if (condition()) return true;
				await sleep(timings.pollIntervalMs);
			}
			return Boolean(condition());
		};

		/**
		 * Run task() unless another STeaMi preparation is running.
		 * Returns false without running it in that case.
		 */
		conn._runExclusive = async function (task) {
			if (this._steamiLock) return false;
			const token = {};
			this._steamiLock = token;
			try {
				return await task();
			} finally {
				if (this._steamiLock === token) {
					this._steamiLock = null;
				}
			}
		};

		/**
		 * Normalize the options naming what to do once MicroPython is ready.
		 * @returns {{ action: 'upload'|'repl'|'fs', runningMain: boolean }|null}
		 */
		function resumeFrom({ resumeUpload = false, resumeRepl = false, resumeFileSystem = false, runningMain = true } = {}) {
			if (resumeUpload) return { action: 'upload', runningMain: true };
			if (resumeFileSystem) return { action: 'fs', runningMain: false };
			if (resumeRepl) return { action: 'repl', runningMain: runningMain !== false };
			return null;
		}

		function resumeOptions(resume) {
			return {
				resumeUpload: resume?.action === 'upload',
				resumeRepl: resume?.action === 'repl',
				resumeFileSystem: resume?.action === 'fs',
				runningMain: resume ? resume.runningMain : true
			};
		}

		/**
		 * Probe the MicroPython REPL with a bounded timeout.
		 * Returns { status: 'ready' | 'busy' | 'missing' | 'disconnected' }.
		 */
		conn.probeRepl = async function ({ totalTimeoutMs = null } = {}) {
			if (!this.serial || !this.serial.isConnected || !this.repl) {
				return { status: 'disconnected' };
			}
			if (this.repl.isOpen) {
				return { status: 'ready' };
			}

			const repl = this.repl;
			let bannerSeen = false;
			const stopWatching = repl.watchOutput((text) => {
				if (firmwareVersion && firmwareVersion.isMicroPythonBanner(text)) {
					bannerSeen = true;
				}
			});

			const sendInterrupt = async () => {
				if (!this.serial?.isConnected || !this.repl) return;
				await this.repl.write('\r\x03\x03');
				await sleep(timings.interruptDelayMs);
				if (!this.serial?.isConnected || !this.repl || this.repl.isOpen) return;
				await this.repl.write('\x02');
			};

			try {
				const firstWindow = totalTimeoutMs ? Math.ceil(totalTimeoutMs / 2) : timings.probeAttemptMs;
				const secondWindow = totalTimeoutMs ? Math.floor(totalTimeoutMs / 2) : timings.probeRetryMs;

				await sendInterrupt();
				const gotFirst = await this._waitUntil(
					() => !this.serial?.isConnected || this.repl?.isOpen,
					firstWindow
				);
				if (!this.serial?.isConnected) return { status: 'disconnected' };
				if (gotFirst && this.repl.isOpen) return { status: 'ready' };

				await sendInterrupt();
				const gotSecond = await this._waitUntil(
					() => !this.serial?.isConnected || this.repl?.isOpen,
					secondWindow
				);
				if (!this.serial?.isConnected) return { status: 'disconnected' };
				if (gotSecond && this.repl.isOpen) return { status: 'ready' };

				if (bannerSeen || (firmwareVersion && firmwareVersion.isMicroPythonBanner(this.repl.buffer))) {
					return { status: 'busy' };
				}
				return { status: 'missing' };
			} catch (e) {
				// The serial port refused the interrupt (lost or held elsewhere): never
				// report a missing firmware for that, it would offer to wipe the board.
				console.error(e);
				return { status: this.serial?.isConnected ? 'busy' : 'disconnected' };
			} finally {
				stopWatching();
			}
		};

		/**
		 * Query steami.version.VERSION on an already-open REPL without throwing.
		 * Returns { ok: boolean, version: string|null }.
		 */
		conn.readFirmwareVersion = async function () {
			if (!this.serial?.isConnected || !this.repl?.isOpen || !firmwareVersion) {
				return { ok: false, version: null };
			}

			try {
				const { ok, lines } = await this.repl.exec(VERSION_PROBE_CMD, { timeoutMs: timings.versionTimeoutMs });
				const { found, version } = firmwareVersion.parseVersionOutput(lines.join('\n'));
				return ok && found ? { ok: true, version } : { ok: false, version: null };
			} catch (e) {
				return { ok: false, version: null };
			}
		};

		/**
		 * Soft-reset the board from the raw REPL (Ctrl-A, Ctrl-D, Ctrl-B) to free the
		 * memory of the previous program: the shared REPL runs main.py with
		 * exec(..., globals()), so an interrupted program keeps its objects until a
		 * reset. From the raw REPL, MicroPython runs boot.py but not main.py. Ctrl-D is
		 * sent only once the raw REPL has answered: from the friendly REPL it would start
		 * the previous main.py again. Ctrl-C first empties the REPL line, since Ctrl-A on a
		 * non-empty line only moves the cursor. The reset output stays out of the console.
		 * After a reset, the helpers the REPL defined on the board are gone: the page no
		 * longer counts on them, and a variables getter that was running is relaunched
		 * with the next main.py instead of being stopped on the fresh board, which would
		 * never answer.
		 * Returns { status: 'reset' | 'skipped' | 'failed' }.
		 */
		conn.softResetBoard = async function () {
			if (!this.serial?.isConnected || !this.repl?.isOpen) {
				return { status: 'skipped' };
			}
			const repl = this.repl;
			let rawBanners = 0;
			const stopWatching = repl.watchOutput((text) => {
				if (text.includes(RAW_REPL_BANNER)) {
					rawBanners += 1;
				}
				return true;
			});
			const connected = () => this.serial?.isConnected;
			try {
				await repl.write('\x03');
				await sleep(timings.interruptDelayMs);
				if (!connected()) return { status: 'failed' };
				await repl.write('\x01');
				if (!await this._waitUntil(() => !connected() || rawBanners > 0, timings.rawReplTimeoutMs) || !connected()) {
					// No raw REPL: leave it in case the answer was only late, and upload as before
					if (connected()) await repl.write('\x02');
					return { status: 'skipped' };
				}
				await repl.write('\x04');
				const rebooted = await this._waitUntil(() => !connected() || rawBanners > 1, timings.softResetTimeoutMs);
				if (!connected()) return { status: 'failed' };
				await repl.write('\x02');
				const open = await this._waitUntil(() => !connected() || this.repl?.isOpen, timings.rawReplTimeoutMs);
				if (rebooted) {
					this._forgetBoardState();
				}
				return { status: rebooted && open && connected() && this.repl?.isOpen ? 'reset' : 'failed' };
			} catch (e) {
				console.error(e);
				return { status: 'failed' };
			} finally {
				stopWatching();
			}
		};

		/**
		 * Restart a board that answers neither Ctrl-C nor the raw REPL, e.g. after a fatal MemoryError: a serial break
		 * makes the DAPLink reset it, as the Reset button does, without WebUSB nor erasing anything
		 * (steamicc/interfaces#96). The previous main.py starts again: the probe interrupts it. All that the board prints
		 * meanwhile stays out of the console: the traceback of this interrupt is not an error of the user
		 * (steamicc/interfaces#401). A new prompt then follows the message of the restart, after the banner of
		 * MicroPython when banner is true.
		 * Returns the status of the probe, or null when the port cannot send a break.
		 */
		conn.restartBoard = async function ({ banner = false } = {}) {
			const port = this.serial?.isConnected ? this.serial.port : null;
			if (typeof port?.setSignals !== 'function') return null;
			this._writeConsole(
				translate(
					'modals.steamiFirmware.console.boardRestarting',
					'The STeaMi board is not responding: restarting it...'
				),
				'neutral'
			);
			const stopWatching = this.repl.watchOutput(() => true);
			try {
				await port.setSignals({ break: true });
				try {
					await sleep(timings.breakMs);
				} finally {
					await port.setSignals({ break: false });
				}
				const repl = this.repl;
				if (!repl) return 'disconnected';
				repl.setRepl(false);
				repl.isRawOpen = false;
				repl.isPasteMode = false;
				repl.buffer = '';
				this._forgetBoardState();
				this._boardRestarts++;
				await sleep(timings.bootWaitMs);
				const { status } = await this.probeRepl();
				if (status !== 'ready') return status;
				// The board may still be answering the last keys of the probe
				const probedAt = Date.now();
				const quiet = () => Date.now() - Math.max(probedAt, repl._lastReceivedAt) >= timings.quietMs;
				await this._waitUntil(() => !this.serial?.isConnected || (repl.isOpen && quiet()), timings.rawReplTimeoutMs);
				stopWatching();
				if (!this.serial?.isConnected) return 'disconnected';
				// Ctrl-B prints the banner and a prompt, an empty line a prompt only
				repl.setRepl(false);
				await repl.write(banner ? '\x02' : repl.END_MPY_CMD);
				const open = await this._waitUntil(() => !this.serial?.isConnected || repl.isOpen, timings.rawReplTimeoutMs);
				if (!this.serial?.isConnected) return 'disconnected';
				return open ? 'ready' : 'busy';
			} catch (e) {
				console.error(e);
				return this.serial?.isConnected ? null : 'disconnected';
			} finally {
				stopWatching();
			}
		};

		/**
		 * After a reset: drop what the page knew about the board's RAM.
		 */
		conn._forgetBoardState = function () {
			const repl = this.repl;
			if (repl) {
				// _readFileFromFS is gone: let the next library download define it again
				repl.libDownloaderReady = false;
				if (repl.readingStatus) {
					repl.readingStatus.isError = false;
				}
			}
			// The reset erased the previous program's globals: its rows would stay frozen
			this.varPanel?.empty?.();
			if (this.varPanel?.getterActive) {
				// variables_getter stopped with the reset; relaunch it with the next main.py
				this.varPanel.getterActive = false;
				this._relaunchGetter = true;
			}
		};

		/**
		 * Move the board to /flash and, unless checkMainWritable is false, check that
		 * main.py can be written there. The upload uses paths relative to the current
		 * directory, which is not /flash after e.g. an `mpremote mount` session.
		 * Returns { ok, error }.
		 */
		conn.prepareUploadFilesystem = async function ({ checkMainWritable = true } = {}) {
			if (!this.serial?.isConnected || !this.repl?.isOpen) {
				return { ok: false, error: 'REPL not open' };
			}

			try {
				const { ok, lines } = await this.repl.exec(checkMainWritable ? FS_PREPARE_CMD : FS_CHDIR_CMD, { timeoutMs: timings.fsCheckTimeoutMs });
				const answer = ok && lines.join('\n').match(new RegExp(FS_MARKER + ' (OK|ERR)(?: (.*))?'));
				if (!answer) return { ok: false, error: 'no answer from the board' };
				return answer[1] === 'OK' ? { ok: true, error: null } : { ok: false, error: (answer[2] || '').trim() };
			} catch (e) {
				return { ok: false, error: String(e && e.message || e) };
			}
		};

		/**
		 * Install in /flash/lib the libraries that the program needs and that the
		 * firmware does not have, and on a V1a or V1b the drivers that it no longer
		 * has (condition 'v1ab'). The board is asked its revision once per connection
		 * (the answer is kept on the REPL, made again by a connection). Only the
		 * missing or different files are downloaded, all of them before the first
		 * write. A program that needs nothing sends nothing.
		 * Returns false, after a message, when the program cannot run.
		 */
		conn.installLibraries = async function () {
			const externalLibraries = getVittaInterface()?.externalLibraries || {};
			const repl = this.repl;
			const code = getCode();
			const own = repl?._getRequestedLibraries?.(code) || [];
			const needed = steamiLibraries
				? steamiLibraries.neededLibraries([code, ...own.map((lib) => lib.code)], getLibraries(), Object.keys(externalLibraries))
				: [];
			const drivers = steamiLibraries && repl ? getLibraries().filter(({ condition }) => condition === 'v1ab') : [];
			const ask = drivers.length > 0 && repl._steamiV1ab === undefined;
			if (repl?._steamiV1ab) needed.push(...drivers);
			if (!needed.length && !ask) return true;
			const startedAt = Date.now();

			// What the messages name: the libraries to install once they are known. Before, the
			// ones that may be, with the drivers as long as the board has not said its revision.
			let installed = null;
			const names = () => (installed || [
				...needed.map(({ name }) => name),
				...(ask && repl._steamiV1ab === undefined ? drivers.map(({ name }) => name) : [])
			]).join(', ');
			const warn = (key, fallback, vars = {}) => this._writeConsole(
				translate(`modals.steamiFirmware.console.${key}`, fallback, { libraries: names(), ...vars }),
				'warning'
			);
			let answer = null;
			let number = 0;
			// Sends one script and waits for its answer, then for the prompt. The firmware can
			// lose the end of what it prints (interfaces#282): after a silence, the answer is
			// asked again. The numbers keep a late answer from passing for the next one.
			const run = async (send, text = '') => {
				answer = null;
				number++;
				await send();
				let askedAt = Date.now();
				const deadline = askedAt + timings.libraryTimeoutMs;
				const finished = () => !this.serial?.isConnected || (answer && this.repl?.isOpen);
				const silent = () => !repl.isPasteMode
					&& Date.now() - Math.max(askedAt, repl._lastReceivedAt) >= timings.librarySilenceMs;
				while (!finished() && Date.now() < deadline) {
					await this._waitUntil(() => finished() || silent(), deadline - Date.now());
					if (!finished() && silent()) {
						await repl.write(steamiLibraries.againCommand(text, number) + repl.END_MPY_CMD);
						askedAt = Date.now();
					}
				}
				if (!answer || !this.serial?.isConnected) throw new Error('no answer from the board');
				if (answer.status === 'ERR') throw new Error(answer.error);
				return answer.status;
			};
			const command = (text) => run(() => repl.write(text + repl.END_MPY_CMD), text);

			let stopWatching = null;
			const origDelay = repl.readingDelay;
			let progressBar = null;
			try {
				// Kept out of the console: about a hundred commands
				stopWatching = repl.watchOutput((text) => {
					const received = steamiLibraries.parseAnswer(text);
					if (received?.number === number) answer = received;
					return true;
				});
				repl.readingDelay = Math.min(origDelay, LIBRARY_READING_DELAY_MS);
				await run(() => repl.sendPasteCommand(steamiLibraries.HELPER));
				if (ask) {
					repl._steamiV1ab = await command(steamiLibraries.revisionCommand()) === 'YES';
					if (repl._steamiV1ab) needed.push(...drivers);
				}
				const missing = [];
				for (const { name: library, files } of needed) {
					for (const file of files) {
						if (await command(steamiLibraries.checkCommand(file)) !== 'SAME') missing.push({ library, file });
					}
				}
				if (missing.length) {
					installed = [...new Set(missing.map(({ library }) => library))];
					const message = translate(
						'modals.steamiFirmware.console.libraryInstalling',
						'Installing the library {{libraries}} on the board...',
						{ libraries: names() }
					);
					this._writeConsole(message, 'neutral');
					progressBar = this._getProgressBar();
					progressBar.displayProgressBar(message);
					let contents;
					try {
						contents = await Promise.all(missing.map(async ({ library, file }) => {
							const bytes = await fetchLibrary(library, file.name);
							// The board checks the sha256 of what it wrote
							if (bytes.length !== file.size) throw new Error(`${file.name}: ${bytes.length} bytes`);
							return bytes;
						}));
					} catch (e) {
						console.error(e);
						warn('libraryDownloadError', 'The library {{libraries}} cannot be downloaded: check the Internet connection, reload the page and try again.');
						return false;
					}
					const commands = missing.flatMap(({ file }, i) => steamiLibraries.writeCommands(file, contents[i]));
					for (let i = 0; i < commands.length; i++) {
						await command(commands[i]);
						progressBar.updateProgressBar(Math.round((i + 1) / commands.length * 100));
					}
				}
				// Not in the memory nor in the variables panel of the program
				await command(steamiLibraries.CLEANUP);
				if (installed) {
					// The time given at the end of the upload counts the program only
					const duration = ((Date.now() - startedAt) / 1000).toFixed(2);
					this._writeConsole(translate(
						'modals.steamiFirmware.console.libraryInstalled',
						'Library {{libraries}} installed on the board ({{duration}} s).',
						{ libraries: names(), duration }
					), 'success');
				}
				return true;
			} catch (e) {
				console.error(e);
				const error = String(e && e.message || e);
				if (/OSError\(28\b|ENOSPC/.test(error)) {
					warn('libraryFlashFull', 'The memory of the board is full: the library {{libraries}} cannot be installed. Delete files from the board and try again.');
				} else {
					warn('libraryInstallError', 'The library {{libraries}} cannot be installed on the board ({{error}}). Press Reset and try again.', { error });
				}
				return false;
			} finally {
				stopWatching?.();
				repl.readingDelay = origDelay;
				progressBar?.hideProgressBar();
			}
		};

		/**
		 * Disconnect Web Serial quickly before WebUSB flashing without waiting on
		 * an unresponsive REPL. The progress bar is left as is: the flash shows it.
		 */
		conn._disconnectForFlash = async function () {
			const serial = this.serial;
			if (!serial || !serial.port) return;
			const port = serial.port;
			try {
				if (this.varPanel?.getterActive) {
					await this.varPanel.close().catch(() => {});
				}
			} catch (e) {
				// The variables panel is dropped below anyway
			}
			if (this.repl) {
				this.repl.Queue?.reset();
				this.repl.setRepl(false);
				this.repl.isLoopClosed = true;
			}
			serial.hasToClose = true;
			try {
				await serial.close();
			} catch (e) {
				// Serial.close() throws before closing the port when the reading loop
				// has not piped the port yet (readableStreamClosed still null): close
				// the port here so that it is not left open after the flash.
				try {
					await port.close();
				} catch (closeError) {
					// Already closed or lost
				}
				serial.reset();
			}
			try {
				if (typeof $ !== 'undefined') {
					$('#disconnect-opt').hide();
					$('#connected-icon').remove();
				}
				if (this.FileSystem) {
					this.FileSystem.reset();
				}
			} catch (e) {
				// Interface cleanup only: the flash goes on
			}
			this.repl = null;
			this.FileSystem = null;
			this.varPanel = null;
		};

		/**
		 * Flash the STeaMi MicroPython firmware via WebUSB + DAP.js.
		 * Must be called directly from a user click handler so WebUSB requestDevice()
		 * keeps user-gesture activation.
		 *
		 * @param {{ resumeUpload?: boolean, resumeRepl?: boolean, resumeFileSystem?: boolean, runningMain?: boolean }} [options]
		 * @returns {Promise<boolean>} true when the firmware was installed
		 */
		conn.flashFirmware = async function (options = {}) {
			if (this._isFlashingFirmware || !usbFlasher) return false;
			const resume = resumeFrom(options);
			const modalApi = getModalApi();
			if (modalApi) {
				modalApi.closeModal('modal-steami-firmware');
			}
			const version = getFirmwareVersion();
			if (!usbFlasher.isWebUsbAvailable()) {
				this._writeConsole(
					translate(
						'modals.steamiFirmware.errors.webusbUnavailable',
						'WebUSB is not available in this browser. Download the firmware manually and copy it to the STEAMI drive.'
					),
					'warning'
				);
				return false;
			}

			// Kept until the resumed action returns, so that no other upload, REPL or
			// file panel opening can run while the board restarts and reconnects.
			this._isFlashingFirmware = true;
			try {
				const flashed = await this._installFirmware(version);
				if (flashed && resume) {
					await this._resumeAfterFlash(resume);
				}
				return flashed;
			} finally {
				this._isFlashingFirmware = false;
			}
		};

		/**
		 * Flash phase of flashFirmware(): its errors are installation failures.
		 * @returns {Promise<boolean>}
		 */
		conn._installFirmware = async function (version) {
			let progressBar = null;
			try {
				// Request USB device first while user gesture is active.
				const device = await usbFlasher.requestSteamiUsbDevice();

				if (monitor && typeof monitor.setup === 'function') {
					monitor.setup();
				}
				progressBar = this._getProgressBar();
				progressBar.displayProgressBar(
					translate(
						'modals.steamiFirmware.progress',
						'Installing MicroPython firmware {{version}}...',
						{ version }
					)
				);
				this._writeConsole(
					translate(
						'modals.steamiFirmware.console.flashing',
						'Installing MicroPython {{version}} via WebUSB (do not unplug the board)...',
						{ version }
					),
					'neutral'
				);

				const firmwareBuffer = await usbFlasher.fetchFirmwareBinary(getFirmwareUrl());

				// Release Web Serial before DAPLink resets and flashes the STM32.
				await this._disconnectForFlash();

				let lastPercent = -1;
				await usbFlasher.flashDevice(device, firmwareBuffer, {
					onProgress: (ratio) => {
						const pct = Math.min(100, Math.max(0, Math.round(ratio * 100)));
						if (pct !== lastPercent) {
							lastPercent = pct;
							progressBar.updateProgressBar(pct);
						}
					}
				});

				if (lastPercent < 100) {
					progressBar.updateProgressBar(100);
				}
				this._firmwareVersionChecked = true;
				this._firmwareUpdateDeferred = false;
				this._writeConsole(
					translate(
						'modals.steamiFirmware.console.flashSuccess',
						'MicroPython {{version}} installed successfully! Waiting for the board to restart...',
						{ version }
					),
					'success'
				);

				await sleep(timings.bootWaitMs);
				progressBar.hideProgressBar();
				return true;
			} catch (err) {
				console.error(err);
				if (progressBar) {
					progressBar.hideProgressBar();
				}
				const kind = usbFlasher.classifyFlashError(err);
				const message = translate(
					`modals.steamiFirmware.errors.${kind}`,
					'Failed to install MicroPython firmware via WebUSB.'
				);
				this._writeConsole(message, 'warning');
				if (kind !== 'noDevice') {
					this._notifyError(message);
				}
				return false;
			}
		};

		/**
		 * Reconnect after a successful flash and resume the interrupted action. The
		 * firmware is installed at this point: failures here are not reported as an
		 * installation failure.
		 */
		conn._resumeAfterFlash = async function (resume) {
			const noReply = () => this._writeConsole(
				translate(
					'modals.steamiFirmware.console.postFlashNoReply',
					'MicroPython did not answer after installation. Press the Reset button on the STeaMi and try again.'
				),
				'warning'
			);
			try {
				await this._runExclusive(async () => {
					await this.connectBoard();
					if (!this.serial?.isConnected) {
						return;
					}
					const postProbe = await this.probeRepl({ totalTimeoutMs: timings.probePostFlashMs });
					if (postProbe.status !== 'ready') {
						noReply();
						return;
					}
					await this._runWhenReady(resume);
				});
			} catch (err) {
				console.error(err);
				noReply();
			}
		};

		/**
		 * Run the resumed action once the REPL is known to be open.
		 */
		conn._runWhenReady = async function (resume) {
			if (!resume) return true;
			if (resume.action === 'upload') {
				return this._uploadWhenReady();
			}
			if (resume.action === 'fs') {
				return this._openFileSystemWhenReady();
			}
			await baseOpenRepl(resume.runningMain);
			return true;
		};

		/**
		 * Start the action again through its public entry point (connection,
		 * readiness check and lock included), e.g. after "Later".
		 */
		conn._restartAction = async function (resume) {
			if (!resume) return false;
			if (resume.action === 'upload') {
				return this.uploadPython();
			}
			if (resume.action === 'fs') {
				return this._openFileSystem();
			}
			return this.openRepl(resume.runningMain);
		};

		/**
		 * Open the STeaMi firmware confirmation modal and wire its buttons.
		 *
		 * @param {{ reason: 'absent'|'outdated'|'manual', currentVersion?: string|null, resumeUpload?: boolean, resumeRepl?: boolean, resumeFileSystem?: boolean, runningMain?: boolean }} options
		 */
		conn.openFirmwareModal = function ({ reason = 'absent', currentVersion = null, ...options } = {}) {
			const modalApi = getModalApi();
			if (!modalApi || !doc) return;
			const version = getFirmwareVersion();
			const hasWebUsb = Boolean(usbFlasher && usbFlasher.isWebUsbAvailable());
			const resume = resumeFrom(options);

			modalApi.openModal('modal-steami-firmware');

			const msgEl = doc.getElementById('steami-firmware-message');
			const noUsbEl = doc.getElementById('steami-firmware-no-webusb');
			const installBtn = doc.getElementById('steami-firmware-install-btn');
			const installLabel = doc.getElementById('steami-firmware-install-label');
			const downloadBtn = doc.getElementById('steami-firmware-download-btn');
			const continueBtn = doc.getElementById('steami-firmware-continue-btn');
			const cancelBtn = doc.getElementById('steami-firmware-cancel-btn');

			if (msgEl) {
				if (reason === 'outdated') {
					const key = currentVersion ? 'modals.steamiFirmware.messages.outdatedWithVersion' : 'modals.steamiFirmware.messages.outdated';
					msgEl.textContent = translate(
						key,
						currentVersion
							? `MicroPython ${currentVersion} is installed on this STeaMi, while ${version} is recommended.`
							: `An older MicroPython firmware is installed on this STeaMi (${version} recommended).`,
						{ version, currentVersion }
					);
				} else if (reason === 'manual') {
					msgEl.textContent = translate(
						'modals.steamiFirmware.messages.manual',
						`Install or reinstall MicroPython firmware ${version} on your STeaMi board.`,
						{ version }
					);
				} else {
					msgEl.textContent = translate(
						'modals.steamiFirmware.messages.absent',
						`MicroPython does not appear to be installed on this STeaMi board. Install MicroPython ${version} to upload your program.`,
						{ version }
					);
				}
			}

			if (installLabel) {
				installLabel.textContent = translate(
					'modals.steamiFirmware.buttons.installVersion',
					`Install MicroPython ${version}`,
					{ version }
				);
			}

			if (noUsbEl) {
				noUsbEl.style.display = hasWebUsb ? 'none' : 'block';
			}
			if (installBtn) {
				installBtn.style.display = hasWebUsb ? '' : 'none';
				installBtn.onclick = () => this.flashFirmware(resumeOptions(resume));
			}
			if (downloadBtn) {
				downloadBtn.style.display = hasWebUsb ? 'none' : '';
				downloadBtn.onclick = () => {
					modalApi.closeModal('modal-steami-firmware');
					const vittaInterface = getVittaInterface();
					if (vittaInterface && typeof vittaInterface.downloadFirmware === 'function') {
						vittaInterface.downloadFirmware(getFirmwareFile());
					}
				};
			}
			if (continueBtn) {
				continueBtn.style.display = reason === 'outdated' ? '' : 'none';
				continueBtn.onclick = async () => {
					this._firmwareUpdateDeferred = true;
					this._firmwareVersionChecked = true;
					modalApi.closeModal('modal-steami-firmware');
					// Through the public entry point: the board may have been unplugged
					// while the dialog was open, and the upload must go to /flash.
					await this._restartAction(resume);
				};
			}
			if (cancelBtn) {
				cancelBtn.onclick = () => {
					modalApi.closeModal('modal-steami-firmware');
				};
			}
		};

		/**
		 * Entry point for the dropdown button "Install MicroPython firmware".
		 */
		conn.openInstallFirmwareModal = function () {
			if (this._isFlashingFirmware) return;
			this.openFirmwareModal({ reason: 'manual' });
		};

		/**
		 * Ensure MicroPython is present and responsive on the connected STeaMi before
		 * running uploadPython, openRepl or the file panel.
		 * Returns true if the caller can proceed immediately, false otherwise.
		 *
		 * @param {{ resumeUpload?: boolean, resumeRepl?: boolean, resumeFileSystem?: boolean, runningMain?: boolean }} [options]
		 *   Action resumed from the firmware dialog.
		 */
		conn.ensureMicropythonReady = async function (options = {}) {
			if (!this.serial?.isConnected || !this.repl) {
				return false;
			}
			const resume = resumeOptions(resumeFrom(options));
			let { status } = await this.probeRepl();
			if (status === 'busy' || status === 'missing') {
				const restarted = await this.restartBoard({ banner: !resume.resumeUpload });
				// A board seen with MicroPython once has it: never offer to install it because it is silent now
				if (restarted && !(status === 'busy' && restarted === 'missing')) status = restarted;
				// main.py may be what stopped the board: the REPL opens without running it again
				if (restarted) resume.runningMain = false;
			}
			if (status === 'disconnected') {
				return false;
			}
			if (status === 'busy') {
				this._writeConsole(
					translate(
						'modals.steamiFirmware.console.boardBusy',
						'The STeaMi board is not responding: another tool or a running program may be blocking it. Press Reset and try again.'
					),
					'warning'
				);
				return false;
			}
			if (status === 'missing') {
				this.openFirmwareModal({ reason: 'absent', ...resume });
				return false;
			}

			// REPL is open: check firmware version once per connection.
			if (!this._firmwareVersionChecked && !this._firmwareUpdateDeferred && firmwareVersion) {
				const verResult = await this.readFirmwareVersion();
				this._firmwareVersionChecked = true;
				if (verResult.ok) {
					const decision = firmwareVersion.decideFirmwareAction(
						{ micropython: true, version: verResult.version },
						getFirmwareVersion()
					);
					if (decision === 'outdated') {
						this.openFirmwareModal({
							reason: 'outdated',
							currentVersion: verResult.version,
							...resume
						});
						return false;
					}
				}
			}
			return true;
		};

		/**
		 * Upload once the REPL is open: move to /flash first, then hand over to the
		 * shared upload.
		 */
		conn._uploadWhenReady = async function () {
			if (!this.serial?.isConnected) {
				this._writeConsole(
					translate('code.serialAPI.boardMustBeConnectedForDownload', 'The board must be connected to upload.'),
					'warning'
				);
				return false;
			}
			const reset = await this.softResetBoard();
			if (reset.status === 'failed') {
				// The board may still answer a plain interrupt; never offer the firmware here
				let { status } = await this.probeRepl();
				if (status !== 'ready' && await this.restartBoard() === 'ready') {
					// main.py ran again until the interrupt: free its memory
					status = (await this.softResetBoard()).status === 'failed' ? 'busy' : 'ready';
				}
				if (status !== 'ready') {
					this._writeConsole(
						translate(
							'modals.steamiFirmware.console.boardBusy',
							'The STeaMi board is not responding: another tool or a running program may be blocking it. Press Reset and try again.'
						),
						'warning'
					);
					return false;
				}
			}
			const fs = await this.prepareUploadFilesystem();
			if (!fs.ok) {
				this._writeConsole(
					translate(
						'modals.steamiFirmware.console.uploadFsError',
						'The program cannot be written to the /flash folder of the STeaMi board ({{error}}). Press Reset and try again.',
						{ error: fs.error }
					),
					'warning'
				);
				return false;
			}
			if (!await this.installLibraries()) return false;
			const repl = this.repl;
			// The shared upload ends with a storage help line that names repl.boardName, the
			// board chosen in the interface (STeaMi V1c by default), not the one plugged in
			// (interfaces#296): name the board without its revision.
			if (repl) repl.boardName = 'STeaMi';
			const baseRunFile = this._relaunchGetter && repl && typeof repl.runFile === 'function' ? repl.runFile : null;
			this._relaunchGetter = false;
			let relaunched = false;
			if (baseRunFile) {
				// One shot: the shared upload relaunches the getter only if it saw it active
				repl.runFile = function (...args) {
					repl.runFile = baseRunFile;
					relaunched = true;
					conn.varPanel?.launchGetterCommands?.();
					return baseRunFile.apply(this, args);
				};
			}
			try {
				await baseUploadPython();
			} finally {
				if (baseRunFile) {
					repl.runFile = baseRunFile;
					if (!relaunched) {
						// main.py did not run (ex: the preparation failed): relaunch with the next one
						this._relaunchGetter = true;
					}
				}
			}
			return true;
		};

		conn.uploadPython = async function () {
			await this.waitInitialization();
			if (this._isFlashingFirmware || this.serial?.isDownloading) {
				return false;
			}
			return this._runExclusive(async () => {
				if (monitor && typeof monitor.setup === 'function') {
					monitor.setup();
				}
				if (!this.serial.isConnected) {
					await this.connectBoard();
				}
				if (!this.serial.isConnected) {
					this._writeConsole(
						translate('code.serialAPI.boardMustBeConnectedForDownload', 'The board must be connected to upload.'),
						'warning'
					);
					return false;
				}
				const ready = await this.ensureMicropythonReady({ resumeUpload: true });
				if (!ready) {
					return false;
				}
				return this._uploadWhenReady();
			});
		};

		conn.openRepl = async function (runningMain = true) {
			// Also refused while another flow prepares the board: the shared file panel
			// calls openRepl(false) after this file has already opened the REPL.
			if (this._isFlashingFirmware || this._steamiLock) return false;
			if (this.serial?.isConnected && this.repl && !this.repl.isOpen && !this.repl.isRawOpen) {
				return this._runExclusive(async () => {
					const restarts = this._boardRestarts;
					const ready = await this.ensureMicropythonReady({ resumeRepl: true, runningMain });
					if (!ready) return false;
					await baseOpenRepl(runningMain && this._boardRestarts === restarts);
					return true;
				});
			}
			await baseOpenRepl(runningMain);
			return true;
		};

		/**
		 * Open the file panel once the REPL is open: list /flash, like the upload.
		 */
		conn._openFileSystemWhenReady = async function () {
			if (!baseToggleFileSystem) return false;
			// A failure only leaves the panel on the current directory
			await this.prepareUploadFilesystem({ checkMainWritable: false });
			// Same REPL handling as the shared openRepl(false), whose call from the
			// shared toggleFileSystem() is refused while this flow holds the lock.
			await baseOpenRepl(false);
			await baseToggleFileSystem();
			return true;
		};

		conn._openFileSystem = async function () {
			if (this._isFlashingFirmware || this.serial?.isDownloading) return false;
			return this._runExclusive(async () => {
				if (!this.serial.isConnected) {
					await this.connectBoard();
				}
				if (!this.serial.isConnected) {
					this._writeConsole(
						translate('code.serialAPI.boardMustBeConnectedForDownload', 'The board must be connected to upload.'),
						'warning'
					);
					return false;
				}
				const ready = await this.ensureMicropythonReady({ resumeFileSystem: true });
				if (!ready) return false;
				if (this.FileSystem?.isOpen) return true;
				return this._openFileSystemWhenReady();
			});
		};

		if (baseToggleFileSystem) {
			conn.toggleFileSystem = async function () {
				await this.waitInitialization();
				if (this.FileSystem?.isOpen) {
					// Closing (also done by the shared upload): nothing to prepare
					return baseToggleFileSystem();
				}
				return this._openFileSystem();
			};
		}

		conn.doDisconnect = async function () {
			this._firmwareVersionChecked = false;
			this._steamiLock = null;
			if (this.repl && !this.repl.isOpen) {
				// Prevent hanging in waitClosure if REPL never opened (e.g. no firmware).
				this.repl.isLoopClosed = true;
			}
			return baseDoDisconnect();
		};

		conn.reset = function () {
			this._firmwareVersionChecked = false;
			this._steamiLock = null;
			this._relaunchGetter = false;
			return baseReset();
		};

		return conn;
	}

	if (typeof module !== 'undefined' && module.exports) {
		module.exports = { enhanceSteamiConnection, VERSION_PROBE_CMD };
	}
	if (root) {
		root.enhanceSteamiConnection = enhanceSteamiConnection;
		if (typeof InterfaceConnection !== 'undefined' && InterfaceConnection) {
			enhanceSteamiConnection(InterfaceConnection);
		}
	}
})(typeof window !== 'undefined' ? window : globalThis);
