'use strict';

/**
 * Libraries that are not in the STeaMi firmware (jacdac): which ones a program
 * needs, and the scripts that install their .mpy files in /flash/lib. Nothing
 * here talks to the board nor to the page: see SteamiInterfaceConnection.js.
 * The files and their sha256 are in constants/main/libraries.js.
 */
(function (root) {
	const LIBRARY_MARKER = '__STEAMI_LIB__';
	// Bytes per write command: 160 characters once in base64, a command about as
	// long as those of an upload (the serial link of the board loses longer ones).
	const CHUNK_BYTES = 120;

	// Pasted once before an installation. Every call prints one line, the marker
	// then SAME, DIFF, OK or ERR and the error. A file is written beside its
	// place, and takes it once its sha256 is the expected one.
	const HELPER = [
		'def _steami_lib(action, name="", arg=""):',
		'  global _steami_file, _steami_temp',
		'  import os',
		'  path = "/flash/lib/" + name',
		'  def sha(p):',
		'    import binascii, hashlib',
		'    h = hashlib.sha256()',
		'    with open(p, "rb") as f:',
		'      while True:',
		'        b = f.read(256)',
		'        if not b:',
		'          return binascii.hexlify(h.digest()).decode()',
		'        h.update(b)',
		'  r = "OK"',
		'  try:',
		'    if action == "check":',
		'      try:',
		'        r = "SAME" if sha(path) == arg else "DIFF"',
		'      except OSError:',
		'        r = "DIFF"',
		'    elif action == "open":',
		'      try:',
		'        os.mkdir("/flash/lib")',
		'      except OSError:',
		'        pass',
		'      _steami_temp = path + ".steami-tmp"',
		'      _steami_file = open(_steami_temp, "wb")',
		'    elif action == "write":',
		'      import binascii',
		'      _steami_file.write(binascii.a2b_base64(arg.encode()))',
		'    elif action == "close":',
		'      _steami_file.close()',
		'      if sha(_steami_temp) != arg:',
		'        raise ValueError("sha256")',
		'      try:',
		'        os.remove(path)',
		'      except OSError:',
		'        pass',
		'      os.rename(_steami_temp, path)',
		'  except Exception as e:',
		'    r = "ERR " + repr(e)',
		'    try:',
		'      _steami_file.close()',
		'    except Exception:',
		'      pass',
		'    try:',
		'      os.remove(_steami_temp)',
		'    except OSError:',
		'      pass',
		`  print("${LIBRARY_MARKER}", r)`,
		'_steami_file, _steami_temp = None, ""',
		'_steami_lib("ready")'
	];
	const CLEANUP = `del _steami_lib, _steami_file, _steami_temp; print("${LIBRARY_MARKER}", "OK")`;

	const call = (...args) => `_steami_lib(${args.map((arg) => JSON.stringify(arg)).join(',')})`;

	/**
	 * Modules imported by a source, by their first name. Those inside a try or a
	 * function count; comments and relative imports do not.
	 * @param {string} source
	 * @returns {Set<string>}
	 */
	function importedModules(source) {
		const modules = new Set();
		const statements = /(?:^\uFEFF?|[;:])[ \t]*(?:from[ \t]+([A-Za-z_]\w*)[\w.]*[ \t]+import\b|import[ \t]+([^;#\r\n]+))/gm;
		for (const line of source.split(/\r\n|\r|\n/)) {
			for (const [, from, names] of line.replace(/#.*/, '').matchAll(statements)) {
				for (const name of from ? [from] : names.split(',')) {
					const module = name.trim().match(/^[A-Za-z_]\w*/);
					if (module) modules.add(module[0]);
				}
			}
		}
		return modules;
	}

	/**
	 * Libraries needed by the sources of a project: one of their modules is
	 * imported, and the project (ownModules) does not have it itself.
	 */
	function neededLibraries(sources, libraries, ownModules = []) {
		const imported = new Set(sources.flatMap((source) => [...importedModules(source)]));
		for (const name of ownModules) imported.delete(name);
		return libraries.filter(({ files }) => files.some(({ name }) => imported.has(name.replace(/\.mpy$/, ''))));
	}

	function writeCommands({ name, sha256 }, bytes) {
		const commands = [call('open', name)];
		for (let i = 0; i < bytes.length; i += CHUNK_BYTES) {
			commands.push(call('write', '', btoa(String.fromCharCode(...bytes.subarray(i, i + CHUNK_BYTES)))));
		}
		commands.push(call('close', name, sha256));
		return commands;
	}

	/**
	 * Answer of the helper in a line of the board, or null (the echo of a command).
	 * @returns {{ status: 'SAME'|'DIFF'|'OK'|'ERR', error: string }|null}
	 */
	function parseAnswer(line) {
		const match = line.match(new RegExp(`${LIBRARY_MARKER} (SAME|DIFF|OK|ERR)(?: (.*))?`));
		return match && { status: match[1], error: (match[2] || '').trim() };
	}

	const api = {
		HELPER,
		CLEANUP,
		importedModules,
		neededLibraries,
		checkCommand: ({ name, sha256 }) => call('check', name, sha256),
		writeCommands,
		parseAnswer
	};
	if (typeof module !== 'undefined' && module.exports) {
		module.exports = api;
	}
	if (root) {
		root.SteamiLibraries = api;
	}
})(typeof window !== 'undefined' ? window : globalThis);
