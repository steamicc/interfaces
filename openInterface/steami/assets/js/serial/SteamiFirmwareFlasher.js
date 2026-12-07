'use strict';

/**
 * STeaMi MicroPython firmware detection, Intel HEX conversion, DAPLink
 * resynchronization and WebUSB flashing helpers for Vittascience.
 *
 * Mirrors the proven DAPLink / WebUSB flashing flow used on micro:bit in
 * Vittascience and in the STeaMi wiki (DAP.js + CMSIS-DAP resync), while
 * keeping pure helpers testable under Node.
 */
(function (root) {
	const STEAMI_USB_VENDOR_ID = 0x0d28;
	const STEAMI_USB_PRODUCT_ID = 0x0204;
	// DAPLink's CMSIS-DAP VID/PID are shared with the micro:bit; the USB product
	// string is what tells the boards apart. STeaMi's DAPLink firmware sets
	// CMSIS_DAP_PRODUCT_NAME to "STeaMi" (DAPLink source/board/steami/steami32.c).
	const STEAMI_USB_PRODUCT_NAME_RE = /steami/i;

	function isSteamiDeviceName(productName) {
		return typeof productName === 'string' && STEAMI_USB_PRODUCT_NAME_RE.test(productName);
	}

	function notSteamiError() {
		const err = new Error('The selected USB device is not a STeaMi board.');
		err.code = 'NOT_STEAMI_DEVICE';
		return err;
	}

	// DAP_Info (0x00), info id 0x04 (CMSIS-DAP protocol version).
	const DAP_INFO_VERSION = [0x00, 0x04];
	const RESYNC_MAX_READS = 8;
	const RESYNC_TIMEOUT_MS = 500;

	// MicroPython startup banner (release tag or local git hash).
	const MICROPYTHON_BANNER_RE = /MicroPython (?:v\d+\.\d+\S*|[0-9a-f]{7,40}(?:-[\w.]+)?) on /;
	const VERSION_MARKER = '__STEAMI_V__';

	/**
	 * Convert an Intel HEX string into a contiguous binary Uint8Array.
	 * Gaps between non-contiguous segments (if any) are filled with 0xFF.
	 * Converting the ~1.5 MB .hex to raw ~541 KB binary cuts WebUSB flash time by ~3x.
	 *
	 * @param {string} hexText
	 * @returns {Uint8Array}
	 */
	function parseIntelHexToBinary(hexText) {
		if (typeof hexText !== 'string' || !hexText.trim()) {
			throw new Error('Empty Intel HEX firmware.');
		}
		const lines = hexText.split(/\r?\n/);
		let upperAddress = 0;
		let minAddress = Infinity;
		let maxAddress = 0;
		let sawEof = false;
		const records = [];

		for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
			const line = lines[lineIndex].trim();
			if (!line) continue;
			if (line[0] !== ':' || line.length < 11 || (line.length - 1) % 2 !== 0) {
				throw new Error(`Invalid Intel HEX record at line ${lineIndex + 1}.`);
			}
			const byteCount = parseInt(line.slice(1, 3), 16);
			const address = parseInt(line.slice(3, 7), 16);
			const recordType = parseInt(line.slice(7, 9), 16);
			const expectedLength = 11 + byteCount * 2;
			if (Number.isNaN(byteCount) || Number.isNaN(address) || Number.isNaN(recordType) || line.length !== expectedLength) {
				throw new Error(`Malformed Intel HEX record at line ${lineIndex + 1}.`);
			}

			let checksum = byteCount + (address >> 8) + (address & 0xff) + recordType;
			const data = new Uint8Array(byteCount);
			for (let i = 0; i < byteCount; i++) {
				const value = parseInt(line.slice(9 + i * 2, 11 + i * 2), 16);
				if (Number.isNaN(value)) {
					throw new Error(`Invalid hex byte at line ${lineIndex + 1}.`);
				}
				data[i] = value;
				checksum += value;
			}
			const recordChecksum = parseInt(line.slice(9 + byteCount * 2, 11 + byteCount * 2), 16);
			if (Number.isNaN(recordChecksum) || ((checksum + recordChecksum) & 0xff) !== 0) {
				throw new Error(`Invalid Intel HEX checksum at line ${lineIndex + 1}.`);
			}

			if (recordType === 0x00) {
				const fullAddress = (upperAddress + address) >>> 0;
				if (byteCount > 0) {
					if (fullAddress < minAddress) minAddress = fullAddress;
					if (fullAddress + byteCount > maxAddress) maxAddress = fullAddress + byteCount;
					records.push({ address: fullAddress, data });
				}
			} else if (recordType === 0x01) {
				sawEof = true;
				break;
			} else if (recordType === 0x02) {
				if (byteCount !== 2) throw new Error(`Invalid extended segment address at line ${lineIndex + 1}.`);
				upperAddress = ((data[0] << 8) | data[1]) << 4;
			} else if (recordType === 0x04) {
				if (byteCount !== 2) throw new Error(`Invalid extended linear address at line ${lineIndex + 1}.`);
				upperAddress = (((data[0] << 8) | data[1]) << 16) >>> 0;
			} else if (recordType === 0x03 || recordType === 0x05) {
				// Start segment / start linear address: informational only.
			} else {
				throw new Error(`Unsupported Intel HEX record type 0x${recordType.toString(16)} at line ${lineIndex + 1}.`);
			}
		}

		// A missing end-of-file record means a truncated download or file.
		if (!sawEof) {
			throw new Error('Intel HEX firmware has no end-of-file record.');
		}
		if (records.length === 0 || !Number.isFinite(minAddress) || maxAddress <= minAddress) {
			throw new Error('Intel HEX firmware contains no data records.');
		}

		const output = new Uint8Array(maxAddress - minAddress);
		output.fill(0xff);
		for (const rec of records) {
			output.set(rec.data, rec.address - minAddress);
		}
		return output;
	}

	// Numeric core of "vX.Y.Z[-suffix][+build]": the suffix ("-dirty", "-rc1",
	// "-3-gabc1234") is dropped, so it never turns a component into NaN.
	function _versionCore(version) {
		const core = String(version).trim().replace(/^v/i, '').split(/[-+]/)[0];
		return core.split('.').map((part) => parseInt(part, 10) || 0);
	}

	/**
	 * Compare two semantic versions ("vX.Y.Z" or "X.Y.Z") numerically.
	 * Only the numeric core is compared: "v0.63.1-dirty" equals "v0.63.1" and
	 * "v0.63.2-rc1" is newer than "v0.63.1".
	 *
	 * @param {string} a
	 * @param {string} b
	 * @returns {-1|0|1}
	 */
	function compareVersions(a, b) {
		const pa = _versionCore(a);
		const pb = _versionCore(b);
		const len = Math.max(pa.length, pb.length);
		for (let i = 0; i < len; i++) {
			const x = pa[i] || 0;
			const y = pb[i] || 0;
			if (x !== y) return x < y ? -1 : 1;
		}
		return 0;
	}

	/**
	 * Decide firmware state compared to the interface's target version.
	 * Local "dev" firmwares are never flagged as outdated.
	 *
	 * @param {{ micropython: boolean, version?: string|null }} boardState
	 * @param {string} targetVersion
	 * @returns {'absent'|'outdated'|'dev'|'up-to-date'}
	 */
	function decideFirmwareAction(boardState, targetVersion) {
		if (!boardState || !boardState.micropython) return 'absent';
		if (boardState.version === null || boardState.version === undefined || boardState.version === '') {
			return 'outdated';
		}
		if (boardState.version === 'dev') return 'dev';
		return compareVersions(boardState.version, targetVersion) < 0 ? 'outdated' : 'up-to-date';
	}

	/**
	 * Detect a MicroPython startup banner in serial output.
	 *
	 * @param {string} text
	 * @returns {boolean}
	 */
	function isMicroPythonBanner(text) {
		return typeof text === 'string' && MICROPYTHON_BANNER_RE.test(text);
	}

	/**
	 * Parse the output of the version probe command ("__STEAMI_V__ v0.62.2" or "__STEAMI_V__ None").
	 *
	 * @param {string} text
	 * @returns {{ found: boolean, version: string|null }}
	 */
	function parseVersionOutput(text) {
		if (typeof text !== 'string') return { found: false, version: null };
		const match = text.match(/__STEAMI_V__\s+([^\r\n]+)/);
		if (!match) return { found: false, version: null };
		const raw = match[1].trim();
		if (!raw || raw === 'None') return { found: true, version: null };
		return { found: true, version: raw };
	}

	function _readWithTimeout(transport, timeoutMs) {
		let timer;
		const timeout = new Promise((resolve) => {
			timer = setTimeout(() => resolve(null), timeoutMs);
		});
		return Promise.race([transport.read(), timeout]).finally(() => clearTimeout(timer));
	}

	/**
	 * Resynchronize CMSIS-DAP command/response queue before connecting DAP.js.
	 * If a previous tab closed mid-command, an orphan packet stays queued in the
	 * DAPLink and would cause "Bad response for ..." on the next connection.
	 *
	 * @param {object} transport DAPjs.WebUSB transport instance
	 * @param {{ maxReads?: number, timeoutMs?: number }} [options]
	 * @returns {Promise<{ synced: boolean, discarded: number }>}
	 */
	async function resyncDaplink(transport, { maxReads = RESYNC_MAX_READS, timeoutMs = RESYNC_TIMEOUT_MS } = {}) {
		try {
			await transport.open();
			await transport.write(new Uint8Array(DAP_INFO_VERSION));
			let discarded = 0;
			while (discarded < maxReads) {
				const response = await _readWithTimeout(transport, timeoutMs);
				if (!response) return { synced: false, discarded };
				// A zero-length packet carries no command id: discard it.
				if (response.byteLength > 0 && response.getUint8(0) === DAP_INFO_VERSION[0]) {
					return { synced: true, discarded };
				}
				discarded += 1;
			}
			return { synced: false, discarded };
		} finally {
			await transport.close().catch(() => {});
		}
	}

	/**
	 * Check whether WebUSB is available in the current browser context.
	 *
	 * @param {object} [nav]
	 * @returns {boolean}
	 */
	function isWebUsbAvailable(nav) {
		const target = nav !== undefined ? nav : (typeof navigator !== 'undefined' ? navigator : null);
		return Boolean(target && target.usb);
	}

	/**
	 * Request (or reuse) a STeaMi WebUSB device. Must be called directly inside
	 * a user gesture handler so Chrome allows requestDevice().
	 *
	 * @param {object} [usb]
	 * @returns {Promise<USBDevice>}
	 */
	async function requestSteamiUsbDevice(usb) {
		const usbApi = usb || (typeof navigator !== 'undefined' ? navigator.usb : null);
		if (!usbApi) {
			const err = new Error('WebUSB is not available in this browser.');
			err.code = 'WEBUSB_UNAVAILABLE';
			throw err;
		}
		if (typeof usbApi.getDevices === 'function') {
			try {
				const existing = (await usbApi.getDevices()) || [];
				const matching = existing.filter(
					(d) => d && d.vendorId === STEAMI_USB_VENDOR_ID && (!d.productId || d.productId === STEAMI_USB_PRODUCT_ID)
						&& isSteamiDeviceName(d.productName)
				);
				if (matching.length === 1) {
					return matching[0];
				}
			} catch (e) {
				// Fall back to explicit user picker below.
			}
		}
		const device = await usbApi.requestDevice({
			filters: [{ vendorId: STEAMI_USB_VENDOR_ID, productId: STEAMI_USB_PRODUCT_ID }]
		});
		// The picker filter also matches micro:bit (same VID/PID): refuse a
		// positively identified other board. An absent product name cannot be
		// checked either way, so it is allowed through.
		if (device && device.productName && !isSteamiDeviceName(device.productName)) {
			throw notSteamiError();
		}
		return device;
	}

	function fetchFailedError(detail, cause) {
		const err = new Error(`Failed to fetch firmware (${detail}).`);
		err.code = 'FIRMWARE_FETCH_FAILED';
		if (cause !== undefined) err.cause = cause;
		return err;
	}

	// Network errors (offline, "Failed to fetch", body cut mid-download) are
	// tagged FIRMWARE_FETCH_FAILED so the user sees the download message.
	async function _withFetchFailed(promiseFactory) {
		try {
			return await promiseFactory();
		} catch (e) {
			throw fetchFailedError(e && e.message ? e.message : String(e), e);
		}
	}

	/**
	 * Fetch a STeaMi firmware (.hex or .bin) and return its raw binary ArrayBuffer.
	 *
	 * @param {string} url
	 * @param {function} [fetchImpl]
	 * @returns {Promise<ArrayBuffer>}
	 */
	async function fetchFirmwareBinary(url, fetchImpl) {
		const doFetch = fetchImpl || fetch;
		const response = await _withFetchFailed(() => doFetch(url, { cache: 'no-cache' }));
		if (!response.ok) {
			throw fetchFailedError(response.status);
		}
		if (/\.hex(\?|$)/i.test(url)) {
			const hexText = await _withFetchFailed(() => response.text());
			const bin = parseIntelHexToBinary(hexText);
			return bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength);
		}
		return _withFetchFailed(() => response.arrayBuffer());
	}

	/**
	 * Flash a raw binary firmware buffer onto a STeaMi USBDevice via DAP.js.
	 * Always releases the USB interface in finally.
	 *
	 * @param {USBDevice} device
	 * @param {ArrayBuffer|Uint8Array} firmwareData
	 * @param {{ onProgress?: function, dapjs?: object, resyncOptions?: object }} [options]
	 */
	async function flashDevice(device, firmwareData, { onProgress, dapjs, resyncOptions } = {}) {
		// Defense in depth: never flash a positively identified other board,
		// whatever path selected the device.
		if (device && device.productName && !isSteamiDeviceName(device.productName)) {
			throw notSteamiError();
		}
		const dapLib = dapjs || (typeof DAPjs !== 'undefined' ? DAPjs : null);
		if (!dapLib) {
			const err = new Error('DAP.js library is not loaded.');
			err.code = 'DAPJS_UNAVAILABLE';
			throw err;
		}
		const buffer = firmwareData instanceof Uint8Array
			? firmwareData.buffer.slice(firmwareData.byteOffset, firmwareData.byteOffset + firmwareData.byteLength)
			: firmwareData;

		await resyncDaplink(new dapLib.WebUSB(device), resyncOptions);

		const dap = new dapLib.DAPLink(new dapLib.WebUSB(device));
		const progressHandler = (progress) => {
			if (typeof onProgress === 'function' && typeof progress === 'number') {
				onProgress(Math.max(0, Math.min(1, progress)));
			}
		};
		if (dapLib.DAPLink && dapLib.DAPLink.EVENT_PROGRESS && typeof dap.on === 'function') {
			dap.on(dapLib.DAPLink.EVENT_PROGRESS, progressHandler);
		}
		try {
			await dap.connect();
			await dap.flash(buffer);
		} finally {
			if (dapLib.DAPLink && dapLib.DAPLink.EVENT_PROGRESS && typeof dap.removeListener === 'function') {
				dap.removeListener(dapLib.DAPLink.EVENT_PROGRESS, progressHandler);
			}
			await dap.disconnect().catch(() => {});
			if (device && typeof device.close === 'function') {
				await device.close().catch(() => {});
			}
		}
	}

	/**
	 * Classify a WebUSB / DAPLink error into an i18n error key under modals.steamiFirmware.errors.
	 *
	 * @param {Error|string} error
	 * @returns {'noDevice'|'accessDenied'|'claimed'|'disconnected'|'webusbUnavailable'|'fetchFailed'|'generic'}
	 */
	function classifyFlashError(error) {
		if (error && error.code === 'NOT_STEAMI_DEVICE') return 'notSteami';
		if (error && error.code === 'WEBUSB_UNAVAILABLE') return 'webusbUnavailable';
		if (error && error.code === 'FIRMWARE_FETCH_FAILED') return 'fetchFailed';
		const msg = String(error && error.message ? error.message : error || '');
		const name = error && error.name ? String(error.name) : '';
		if (name === 'NotFoundError' || /No device selected/i.test(msg)) return 'noDevice';
		if (name === 'SecurityError' || /Access denied/i.test(msg)) return 'accessDenied';
		if (/Unable to claim interface/i.test(msg)) return 'claimed';
		if (/disconnected|device was lost|transferOut|transferIn/i.test(msg)) return 'disconnected';
		return 'generic';
	}

	const api = {
		STEAMI_USB_VENDOR_ID,
		STEAMI_USB_PRODUCT_ID,
		DAP_INFO_VERSION,
		VERSION_MARKER,
		parseIntelHexToBinary,
		compareVersions,
		decideFirmwareAction,
		isMicroPythonBanner,
		parseVersionOutput,
		resyncDaplink,
		isWebUsbAvailable,
		requestSteamiUsbDevice,
		fetchFirmwareBinary,
		flashDevice,
		classifyFlashError
	};

	if (typeof module !== 'undefined' && module.exports) {
		module.exports = api;
	}
	if (root) {
		root.SteamiFirmwareFlasher = api;
	}
})(typeof window !== 'undefined' ? window : globalThis);
