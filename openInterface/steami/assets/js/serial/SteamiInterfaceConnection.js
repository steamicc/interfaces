'use strict';

/**
 * STeaMi connection enhancement on top of the shared MicroPython Web Serial
 * InterfaceConnection:
 * - Probes the MicroPython REPL with a bounded timeout instead of hanging
 *   forever when no MicroPython firmware is installed.
 * - Distinguishes a missing firmware from a busy/blocked MicroPython board
 *   (startup banner detected) so user files are never wiped accidentally.
 * - Checks the frozen steami.version.VERSION once per connection.
 * - Opens a confirmation modal and flashes the STeaMi MicroPython firmware via
 *   WebUSB + DAP.js (with progress bar), then automatically resumes the upload.
 */
(function (root) {
	const PROBE_ATTEMPT_MS = 1200;
	const PROBE_RETRY_MS = 1300;
	const PROBE_POST_FLASH_MS = 4000;
	const VERSION_TIMEOUT_MS = 2000;
	const BOOT_WAIT_MS = 1800;
	const POLL_INTERVAL_MS = 50;

	const FS_MARKER = '__STEAMI_FS__';
	const FS_CHECK_TIMEOUT_MS = 3000;
	// Move to the flash filesystem, then make sure main.py can be opened for writing.
	// The upload writes with relative paths, so the current directory must be /flash.
	const FS_PREPARE_CMD =
		'exec("import os\\ntry:\\n os.chdir(\'/flash\')\\n open(\'main.py\',\'a\').close()\\n print(\'' + FS_MARKER + '\',\'OK\')\\n' +
		'except Exception as e:\\n print(\'' + FS_MARKER + '\',\'ERR\',repr(e))")';

	const VERSION_PROBE_CMD =
		'exec("try:\\n from steami.version import VERSION as _v\\nexcept:\\n _v=None\\nprint(\'__STEAMI_V__\',_v)\\ndel _v")';

	function sleep(ms) {
		return new Promise((resolve) => setTimeout(resolve, ms));
	}

	function translate(key, fallback, vars) {
		let text = '';
		if (typeof jsonPath === 'function') {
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
		const flasher = deps.flasher || (typeof SteamiFirmwareFlasher !== 'undefined' ? SteamiFirmwareFlasher : null);
		const monitor = deps.monitor || (typeof InterfaceMonitor !== 'undefined' ? InterfaceMonitor : null);
		const modalApi = deps.pseudoModal || (typeof pseudoModal !== 'undefined' ? pseudoModal : null);
		const vittaInterface = deps.vittaInterface || (typeof VittaInterface !== 'undefined' ? VittaInterface : null);
		const doc = deps.document || (typeof document !== 'undefined' ? document : null);
		const getFirmwareVersion = deps.getFirmwareVersion || (() => STEAMI_FIRMWARE_VERSION);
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
			bootWaitMs: deps.bootWaitMs ?? BOOT_WAIT_MS,
			pollIntervalMs: deps.pollIntervalMs ?? POLL_INTERVAL_MS,
			interruptDelayMs: deps.interruptDelayMs ?? 100
		};

		const baseUploadPython = conn.uploadPython.bind(conn);
		const baseOpenRepl = conn.openRepl.bind(conn);
		const baseDoDisconnect = conn.doDisconnect.bind(conn);
		const baseReset = conn.reset.bind(conn);

		conn._isFlashingFirmware = false;
		conn._firmwareVersionChecked = false;
		conn._firmwareUpdateDeferred = false;
		conn._steamiProgressBar = null;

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

			let bannerSeen = false;
			const origPrint = this.repl._printResponseOnConsole;
			if (typeof origPrint === 'function') {
				this.repl._printResponseOnConsole = function (response) {
					if (flasher && flasher.isMicroPythonBanner(response)) {
						bannerSeen = true;
					}
					return origPrint.call(this, response);
				};
			}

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

				if (bannerSeen || (flasher && flasher.isMicroPythonBanner(this.repl.buffer))) {
					return { status: 'busy' };
				}
				return { status: 'missing' };
			} finally {
				if (this.repl && typeof origPrint === 'function') {
					this.repl._printResponseOnConsole = origPrint;
				}
			}
		};

		/**
		 * Query steami.version.VERSION on an already-open REPL without throwing.
		 * Returns { ok: boolean, version: string|null }.
		 */
		conn.readFirmwareVersion = async function () {
			if (!this.serial?.isConnected || !this.repl?.isOpen || !flasher) {
				return { ok: false, version: null };
			}

			let parsed = { found: false, version: null };
			const origPrint = this.repl._printResponseOnConsole;
			if (typeof origPrint === 'function') {
				this.repl._printResponseOnConsole = function (response) {
					const str = String(response || '');
					if (str.includes('steami.version')) {
						this.isCommand = false;
						return;
					}
					if (str.includes(flasher.VERSION_MARKER)) {
						const result = flasher.parseVersionOutput(str);
						if (result.found) {
							parsed = result;
						}
						return;
					}
					return origPrint.call(this, response);
				};
			}

			try {
				await this.repl.write(VERSION_PROBE_CMD + this.repl.END_MPY_CMD);
				const done = await this._waitUntil(
					() => !this.serial?.isConnected || (parsed.found && this.repl?.isOpen),
					timings.versionTimeoutMs
				);
				if (!done || !parsed.found) {
					return { ok: false, version: null };
				}
				return { ok: true, version: parsed.version };
			} catch (e) {
				return { ok: false, version: null };
			} finally {
				if (this.repl && typeof origPrint === 'function') {
					this.repl._printResponseOnConsole = origPrint;
				}
			}
		};

		/**
		 * Move the board to /flash and check that main.py can be written there.
		 * The upload uses paths relative to the current directory, which is not
		 * /flash after e.g. an `mpremote mount` session. Returns { ok, error }.
		 */
		conn.prepareUploadFilesystem = async function () {
			if (!this.serial?.isConnected || !this.repl?.isOpen) {
				return { ok: false, error: 'REPL not open' };
			}

			let result = null;
			const origPrint = this.repl._printResponseOnConsole;
			if (typeof origPrint === 'function') {
				this.repl._printResponseOnConsole = function (response) {
					const str = String(response || '');
					if (str.includes(FS_MARKER)) {
						const match = str.match(new RegExp(FS_MARKER + ' (OK|ERR)(?: (.*))?'));
						if (match) {
							result = match[1] === 'OK'
								? { ok: true, error: null }
								: { ok: false, error: (match[2] || '').trim() };
						} else {
							// Echo of the command itself
							this.isCommand = false;
						}
						return;
					}
					return origPrint.call(this, response);
				};
			}

			try {
				await this.repl.write(FS_PREPARE_CMD + this.repl.END_MPY_CMD);
				const done = await this._waitUntil(
					() => !this.serial?.isConnected || (result !== null && this.repl?.isOpen),
					timings.fsCheckTimeoutMs
				);
				if (!done || !result) {
					return { ok: false, error: 'no answer from the board' };
				}
				return result;
			} catch (e) {
				return { ok: false, error: String(e && e.message || e) };
			} finally {
				if (this.repl && typeof origPrint === 'function') {
					this.repl._printResponseOnConsole = origPrint;
				}
			}
		};

		/**
		 * Disconnect Web Serial quickly before WebUSB flashing without waiting on
		 * an unresponsive REPL.
		 */
		conn._disconnectForFlash = async function () {
			if (!this.serial || !this.serial.port) return;
			try {
				if (this.varPanel?.getterActive) {
					await this.varPanel.close().catch(() => {});
				}
				if (this.repl) {
					this.repl.progressBar?.hideProgressBar();
					this.repl.Queue?.reset();
					this.repl.setRepl(false);
					this.repl.isLoopClosed = true;
				}
				this.serial.hasToClose = true;
				await this.serial.close().catch(() => {
					this.serial.reset();
				});
				if (typeof $ !== 'undefined') {
					$('#disconnect-opt').hide();
					$('#connected-icon').remove();
				}
				if (this.repl) {
					this.repl = null;
				}
				if (this.FileSystem) {
					this.FileSystem.reset();
					this.FileSystem = null;
				}
				this.varPanel = null;
			} catch (e) {
				this.serial.reset();
			}
		};

		/**
		 * Flash the STeaMi MicroPython firmware via WebUSB + DAP.js.
		 * Must be called directly from a user click handler so WebUSB requestDevice()
		 * keeps user-gesture activation.
		 *
		 * @param {{ resumeUpload?: boolean, resumeRepl?: boolean }} [options]
		 * @returns {Promise<boolean>}
		 */
		conn.flashFirmware = async function ({ resumeUpload = false, resumeRepl = false } = {}) {
			if (this._isFlashingFirmware || !flasher) return false;
			if (modalApi) {
				modalApi.closeModal('modal-steami-firmware');
			}
			const version = getFirmwareVersion();
			if (!flasher.isWebUsbAvailable()) {
				this._writeConsole(
					translate(
						'modals.steamiFirmware.errors.webusbUnavailable',
						'WebUSB is not available in this browser. Download the firmware manually and copy it to the STEAMI drive.'
					),
					'warning'
				);
				return false;
			}

			this._isFlashingFirmware = true;
			let progressBar = null;
			try {
				// Request USB device first while user gesture is active.
				const device = await flasher.requestSteamiUsbDevice();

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

				const firmwareBuffer = await flasher.fetchFirmwareBinary(getFirmwareUrl());

				// Release Web Serial before DAPLink resets and flashes the STM32.
				await this._disconnectForFlash();

				let lastPercent = -1;
				await flasher.flashDevice(device, firmwareBuffer, {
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
				this._isFlashingFirmware = false;

				if (resumeUpload || resumeRepl) {
					await this.connectBoard();
					if (this.serial && this.serial.isConnected) {
						const postProbe = await this.probeRepl({ totalTimeoutMs: timings.probePostFlashMs });
						if (postProbe.status === 'ready') {
							if (resumeUpload) {
								await baseUploadPython();
							} else if (resumeRepl) {
								await baseOpenRepl();
							}
						} else {
							this._writeConsole(
								translate(
									'modals.steamiFirmware.console.postFlashNoReply',
									'MicroPython did not answer after installation. Press the Reset button on the STeaMi and try again.'
								),
								'warning'
							);
						}
					}
				}
				return true;
			} catch (err) {
				console.error(err);
				if (progressBar) {
					progressBar.hideProgressBar();
				}
				this._isFlashingFirmware = false;
				const kind = flasher.classifyFlashError(err);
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
		 * Open the STeaMi firmware confirmation modal and wire its buttons.
		 *
		 * @param {{ reason: 'absent'|'outdated'|'manual', currentVersion?: string|null, resumeUpload?: boolean, resumeRepl?: boolean }} options
		 */
		conn.openFirmwareModal = function ({ reason = 'absent', currentVersion = null, resumeUpload = false, resumeRepl = false } = {}) {
			if (!modalApi || !doc) return;
			const version = getFirmwareVersion();
			const hasWebUsb = Boolean(flasher && flasher.isWebUsbAvailable());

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
				installBtn.onclick = () => this.flashFirmware({ resumeUpload, resumeRepl });
			}
			if (downloadBtn) {
				downloadBtn.style.display = hasWebUsb ? 'none' : '';
				downloadBtn.onclick = () => {
					modalApi.closeModal('modal-steami-firmware');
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
					if (resumeUpload) {
						await baseUploadPython();
					} else if (resumeRepl) {
						await baseOpenRepl();
					}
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
			this.openFirmwareModal({ reason: 'manual', resumeUpload: false, resumeRepl: false });
		};

		/**
		 * Ensure MicroPython is present and responsive on the connected STeaMi before
		 * running uploadPython or openRepl.
		 * Returns true if the caller can proceed immediately, false otherwise.
		 */
		conn.ensureMicropythonReady = async function ({ resumeUpload = false, resumeRepl = false } = {}) {
			if (!this.serial?.isConnected || !this.repl) {
				return false;
			}
			const probe = await this.probeRepl();
			if (probe.status === 'disconnected') {
				return false;
			}
			if (probe.status === 'busy') {
				this._writeConsole(
					translate(
						'modals.steamiFirmware.console.boardBusy',
						'The STeaMi board is not responding: another tool or a running program may be blocking it. Press Reset and try again.'
					),
					'warning'
				);
				return false;
			}
			if (probe.status === 'missing') {
				this.openFirmwareModal({ reason: 'absent', resumeUpload, resumeRepl });
				return false;
			}

			// REPL is open: check firmware version once per connection.
			if (!this._firmwareVersionChecked && !this._firmwareUpdateDeferred && flasher) {
				const verResult = await this.readFirmwareVersion();
				this._firmwareVersionChecked = true;
				if (verResult.ok) {
					const decision = flasher.decideFirmwareAction(
						{ micropython: true, version: verResult.version },
						getFirmwareVersion()
					);
					if (decision === 'outdated') {
						this.openFirmwareModal({
							reason: 'outdated',
							currentVersion: verResult.version,
							resumeUpload,
							resumeRepl
						});
						return false;
					}
				}
			}
			return true;
		};

		conn.uploadPython = async function () {
			await this.waitInitialization();
			if (this._isFlashingFirmware || this.serial?.isDownloading) {
				return;
			}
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
				return;
			}
			const ready = await this.ensureMicropythonReady({ resumeUpload: true });
			if (!ready) {
				return;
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
				return;
			}
			await baseUploadPython();
		};

		conn.openRepl = async function (runningMain = true) {
			if (this._isFlashingFirmware) return;
			if (this.serial?.isConnected && this.repl && !this.repl.isOpen && !this.repl.isRawOpen) {
				const ready = await this.ensureMicropythonReady({ resumeRepl: true });
				if (!ready) return;
			}
			await baseOpenRepl(runningMain);
		};

		conn.doDisconnect = async function () {
			this._firmwareVersionChecked = false;
			if (this.repl && !this.repl.isOpen) {
				// Prevent hanging in waitClosure if REPL never opened (e.g. no firmware).
				this.repl.isLoopClosed = true;
			}
			return baseDoDisconnect();
		};

		conn.reset = function () {
			this._firmwareVersionChecked = false;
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
