import utils from '/openInterface/interfaces/assets/js/code2blocks/python/utils/utils.js';

const STEAMI_SENSOR_ZERO_ARG = {
	Temperature: {
		read: { type: 'sensors_steami_temperature', fields: {} },
	},
	Humidity: {
		read: { type: 'sensors_steami_humidity', fields: {} },
		dew_point: { type: 'sensors_steami_dewPoint', fields: {} },
	},
	Pressure: {
		read: { type: 'sensors_steami_pressure', fields: { DATA_TYPE: 'read' } },
		altitude: { type: 'sensors_steami_pressure', fields: { DATA_TYPE: 'altitude' } },
	},
	Distance: {
		read: { type: 'sensors_steami_distance', fields: { UNIT: 'Millimeter' } },
		cm: { type: 'sensors_steami_distance', fields: { UNIT: 'Centimeter' } },
	},
	Proximity: {
		read: { type: 'sensors_steami_proximity', fields: {} },
	},
	Battery: {
		percent: { type: 'sensors_steami_battery', fields: { DATA_TYPE: 'percent' } },
		voltage: { type: 'sensors_steami_battery', fields: { DATA_TYPE: 'voltage' } },
		current: { type: 'sensors_steami_battery', fields: { DATA_TYPE: 'current' } },
		capacity: { type: 'sensors_steami_battery', fields: { DATA_TYPE: 'capacity' } },
		full_capacity: { type: 'sensors_steami_battery', fields: { DATA_TYPE: 'full_capacity' } },
		health: { type: 'sensors_steami_battery', fields: { DATA_TYPE: 'health' } },
		temperature: { type: 'sensors_steami_battery', fields: { DATA_TYPE: 'temperature' } },
		minutes_left: { type: 'sensors_steami_battery', fields: { DATA_TYPE: 'minutes_left' } },
		is_charging: { type: 'sensors_steami_batteryCharging', fields: {} },
	},
	Accelerometer: {
		x: { type: 'sensors_steami_acceleration', fields: { DATA_TYPE: 'x' } },
		y: { type: 'sensors_steami_acceleration', fields: { DATA_TYPE: 'y' } },
		z: { type: 'sensors_steami_acceleration', fields: { DATA_TYPE: 'z' } },
		strength: { type: 'sensors_steami_acceleration', fields: { DATA_TYPE: 'strength' } },
		is_shaken: { type: 'sensors_steami_shaken', fields: {} },
		orientation: { type: 'sensors_steami_orientation', fields: {} },
		is_falling: { type: 'sensors_steami_falling', fields: {} },
	},
	Gyroscope: {
		x: { type: 'sensors_steami_rotation', fields: { DATA_TYPE: 'x' } },
		y: { type: 'sensors_steami_rotation', fields: { DATA_TYPE: 'y' } },
		z: { type: 'sensors_steami_rotation', fields: { DATA_TYPE: 'z' } },
	},
	Magnetometer: {
		x: { type: 'sensors_steami_magneticField', fields: { DATA_TYPE: 'x' } },
		y: { type: 'sensors_steami_magneticField', fields: { DATA_TYPE: 'y' } },
		z: { type: 'sensors_steami_magneticField', fields: { DATA_TYPE: 'z' } },
		strength: { type: 'sensors_steami_magneticField', fields: { DATA_TYPE: 'strength' } },
	},
	Compass: {
		heading: { type: 'sensors_steami_compassHeading', fields: {} },
		direction: { type: 'sensors_steami_compassDirection', fields: {} },
	},
	Light: {
		read: { type: 'sensors_steami_light', fields: {} },
	},
	Color: {
		red: { type: 'sensors_steami_color', fields: { DATA_TYPE: 'red' } },
		green: { type: 'sensors_steami_color', fields: { DATA_TYPE: 'green' } },
		blue: { type: 'sensors_steami_color', fields: { DATA_TYPE: 'blue' } },
	},
	Gesture: {
		read: { type: 'sensors_steami_gesture', fields: {} },
	},
	Microphone: {
		read: { type: 'sensors_steami_microphoneLevel', fields: {} },
		is_loud: { type: 'sensors_steami_microphoneLoud', fields: {} },
		frequency: { type: 'sensors_steami_microphoneFrequency', fields: {} },
	},
};

const STEAMI_BUTTONS = new Set(['A', 'B', 'MENU', 'UP', 'DOWN', 'LEFT', 'RIGHT']);
const STEAMI_LED_COLORS = new Set(['RED', 'GREEN', 'BLUE']);
const STEAMI_PADS = new Set(['PAD_P24', 'PAD_P25', 'PAD_P28', 'PAD_P29']);
const STEAMI_FACES = new Set(['happy', 'sad', 'surprised', 'sleeping', 'angry', 'love']);
const STEAMI_FUNCTIONS = new Set([
	'TEMPERATURE', 'HUMIDITY', 'PRESSURE', 'DISTANCE', 'PROXIMITY',
	'ACCELEROMETER', 'GYROSCOPE', 'MAGNETOMETER', 'COMPASS',
	'LIGHT', 'COLOR', 'GESTURE', 'BATTERY', 'BUTTONS',
	'PADS', 'USB_FILE', 'SCREEN', 'MICROPHONE',
]);

function normalizeClassName(className) {
	if (!className) return null;
	if (className.startsWith('steami.')) return className.slice('steami.'.length);
	if (className.startsWith('steami_screen.')) return className.slice('steami_screen.'.length);
	return className;
}

function steamiClassInfo(identifier) {
	if (!identifier || typeof identifier !== 'string') return null;
	const info = utils.python2Blocks?._classes?.[identifier];
	if (!info) return null;
	return { ...info, shortName: normalizeClassName(info.className) };
}

function getSteamiState() {
	const p2b = utils.python2Blocks;
	if (!p2b) return null;
	if (!p2b._steamiState || p2b._steamiState.passRef !== p2b.droppedStatements) {
		p2b._steamiState = {
			passRef: p2b.droppedStatements,
			consumedInstances: new Set(),
			consumedTimeImport: false,
			consumedSteamiModule: false,
		};
		p2b.interface_specific_end.steamiCleanup = () => cleanupSteamiBoilerplate(p2b);
	}
	return p2b._steamiState;
}

function markInstanceUsed(identifier) {
	const state = getSteamiState();
	if (state && identifier) {
		state.consumedInstances.add(identifier);
		state.consumedSteamiModule = true;
	}
}

function markSteamiUsed() {
	const state = getSteamiState();
	if (state) state.consumedSteamiModule = true;
}

function markTimeUsed() {
	const state = getSteamiState();
	if (state) state.consumedTimeImport = true;
}

const STEAMI_EXPORT_NAMES = new Set([
	'Temperature', 'Humidity', 'Pressure', 'Distance', 'Proximity', 'Battery',
	'Accelerometer', 'Gyroscope', 'Magnetometer', 'Compass', 'Light', 'Color',
	'Gesture', 'Buttons', 'Microphone', 'Screen', 'Led', 'UsbFile', 'Pad',
	'PAD_P24', 'PAD_P25', 'PAD_P28', 'PAD_P29', 'Steami', 'Function', 'tone', 'no_tone',
	'BLACK', 'WHITE', 'RED', 'GREEN', 'BLUE', 'YELLOW', 'CYAN', 'MAGENTA', 'ORANGE',
	'GRAY', 'LIGHT', 'DARK', 'GRID_DARK', '*',
]);

const TIME_EXPORT_NAMES = new Set(['sleep', 'sleep_ms', 'sleep_us']);

function cleanupSteamiBoilerplate(p2b) {
	const state = p2b._steamiState;
	const ws = p2b.workspace;
	if (!state || !ws) return;

	const initAssignRe = /^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(?:steami\.|steami_screen\.)?([A-Za-z_][A-Za-z0-9_]*)\s*\(/;
	const beginCallRe = /^([A-Za-z_][A-Za-z0-9_]*)\.begin\s*\(\s*\)$/;
	const fromSteamiRe = /^from\s+(?:steami|steami_screen)\s+import\s+(.+)$/;
	const fromTimeRe = /^from\s+(?:time|utime)\s+import\s+(.+)$/;
	const isSteamiBoilerplate = (code) => {
		const m = code.match(initAssignRe);
		if (m && STEAMI_EXPORT_NAMES.has(m[2])) return true;
		if (beginCallRe.test(code)) return true;
		if (code === 'import steami' || fromSteamiRe.test(code)) return true;
		if (code === 'import time' || code === 'import utime' || fromTimeRe.test(code)) return true;
		return false;
	};

	// Keep boilerplate still used by a variable reference or untranslated code.
	const rawCodeFragments = [];
	const variableReferences = new Set();
	for (const block of ws.getAllBlocks(false)) {
		if (block.type === 'variables_get') {
			const variable = block.getField('VAR')?.getVariable();
			if (variable) variableReferences.add(variable.getName());
		} else if (block.type === 'untranslatable_block' || block.type === 'untranslatable_expression') {
			const code = (block.getFieldValue('CODE') || '').trim();
			if (!isSteamiBoilerplate(code)) rawCodeFragments.push(code);
		} else if (/^call_expression/.test(block.type)) {
			rawCodeFragments.push(block.getFieldValue('NAME') || '');
		}
	}
	const otherReferences = (varName) => {
		const re = new RegExp(`\\b${varName}\\b`);
		return variableReferences.has(varName) || rawCodeFragments.some((frag) => re.test(frag));
	};

	const toRemove = [];
	const remainingClasses = new Set();
	for (const block of ws.getAllBlocks(false)) {
		if (block.type !== 'untranslatable_block') continue;
		const code = (block.getFieldValue('CODE') || '').trim();
		const initMatch = code.match(initAssignRe);
		if (initMatch) {
			const [, varName, clsName] = initMatch;
			if (STEAMI_EXPORT_NAMES.has(clsName)) {
				if (state.consumedInstances.has(varName) && !otherReferences(varName)) {
					toRemove.push(block);
				} else {
					remainingClasses.add(clsName);
				}
			}
			continue;
		}
		const beginMatch = code.match(beginCallRe);
		if (beginMatch) {
			const [, varName] = beginMatch;
			if (state.consumedInstances.has(varName) && !otherReferences(varName)) {
				toRemove.push(block);
			}
		}
	}

	for (const block of ws.getAllBlocks(false)) {
		if (block.type !== 'untranslatable_block' || toRemove.includes(block)) continue;
		const code = (block.getFieldValue('CODE') || '').trim();
		if (code === 'import steami' && state.consumedSteamiModule && remainingClasses.size === 0
			&& !otherReferences('steami')) {
			toRemove.push(block);
			continue;
		}
		const fsMatch = code.match(fromSteamiRe);
		if (fsMatch && state.consumedSteamiModule) {
			const names = fsMatch[1].split(',').map((s) => s.trim()).filter(Boolean);
			// Keep the import when a name is still referenced by raw/generic
			// blocks (e.g. a static Steami.last_error() call), not only when an
			// init assignment remains.
			if (names.every((n) => STEAMI_EXPORT_NAMES.has(n) && !remainingClasses.has(n) && !otherReferences(n))) {
				toRemove.push(block);
				continue;
			}
		}
		if ((code === 'import time' || code === 'import utime') && state.consumedTimeImport) {
			if (code === 'import utime' || !otherReferences('time')) {
				toRemove.push(block);
				continue;
			}
		}
		const ftMatch = code.match(fromTimeRe);
		if (ftMatch && state.consumedTimeImport) {
			const names = ftMatch[1].split(',').map((s) => s.trim()).filter(Boolean);
			if (names.every((n) => TIME_EXPORT_NAMES.has(n))) {
				toRemove.push(block);
			}
		}
	}

	for (const block of toRemove) {
		block.dispose(true);
	}
	if (toRemove.length && p2b.codeManager) {
		p2b.codeManager.setXml();
	}
}

function wrapPrototype(name, handler) {
	const previous = utils.prototypeBlocks[name];
	utils.prototypeBlocks[name] = function (...args) {
		const result = handler(...args);
		if (result !== null) return result;
		return typeof previous === 'function' ? previous.apply(this, args) : null;
	};
}

function makeBlock(type, fields = {}, statementsNode = null) {
	const values = {};
	if (statementsNode) {
		for (const key of Object.keys(statementsNode)) {
			values[key] = null;
		}
	}
	return {
		type,
		fields,
		values,
		mutations: null,
		statementsNode: statementsNode && Object.keys(statementsNode).length ? statementsNode : null,
		statements: null,
	};
}

function numNode(n) {
	return { type: 'integer', text: String(n), children: [] };
}

function strNode(s) {
	const escaped = String(s)
		.replace(/\\/g, '\\\\')
		.replace(/'/g, "\\'")
		.replace(/\r/g, '\\r')
		.replace(/\n/g, '\\n');
	return { type: 'string', text: `'${escaped}'`, children: [] };
}

function boolNode(value) {
	return value ? { type: 'true', text: 'True', children: [] } : { type: 'false', text: 'False', children: [] };
}

function unwrapParens(node) {
	let current = node;
	while (current && current.type === 'parenthesized_expression') {
		const inner = current.children?.find((c) => c.type !== '(' && c.type !== ')');
		if (!inner) break;
		current = inner;
	}
	return current;
}

function unwrapSingleArgCall(node, funcName) {
	const n = unwrapParens(node);
	if (!n || n.type !== 'call') return node;
	const fn = n.children?.find((c) => c.type === 'identifier' || c.type === 'attribute');
	const argList = n.children?.find((c) => c.type === 'argument_list');
	if (!fn || !argList) return node;
	const matches = typeof funcName === 'function' ? funcName(fn) : fn.text === funcName;
	if (!matches) return node;
	const args = utils.getArgumentList(argList.children, true);
	return args.length === 1 ? unwrapParens(args[0]) : node;
}

function unwrapStr(node) {
	return unwrapSingleArgCall(node, 'str');
}

function unwrapInt(node) {
	return unwrapSingleArgCall(node, 'int');
}

function unwrapScreenU(node, receiver) {
	return unwrapSingleArgCall(node, (fn) => fn.type === 'attribute' && fn.text === `${receiver}.u`);
}

function splitArgs(nodes) {
	const positional = [];
	const kwargs = {};
	for (const arg of nodes || []) {
		if (arg.type === 'keyword_argument') {
			const name = arg.children?.find((c) => c.type === 'identifier')?.text;
			const value = arg.children?.[arg.children.length - 1];
			if (name && value) kwargs[name] = value;
		} else {
			positional.push(arg);
		}
	}
	return { positional, kwargs };
}

function stringLiteralValue(node) {
	const n = unwrapParens(node);
	if (!n || n.type !== 'string') return null;
	const content = n.children?.find((c) => c.type === 'string_content');
	if (content) return content.text;
	const raw = n.text || '';
	if ((raw.startsWith('"') && raw.endsWith('"')) || (raw.startsWith("'") && raw.endsWith("'"))) {
		return raw.slice(1, -1);
	}
	return null;
}

function boolLiteralValue(node, fallback = null) {
	const n = unwrapParens(node);
	if (!n) return fallback;
	if (n.type === 'true' || n.text === 'True') return 'True';
	if (n.type === 'false' || n.text === 'False') return 'False';
	return fallback;
}

function tupleElements(node) {
	const n = unwrapParens(node);
	if (!n || (n.type !== 'tuple' && n.type !== 'list')) return null;
	return utils.getArgumentList(n.children, true);
}

function isStatementContext(parent) {
	if (!parent) return true;
	if (parent.type === 'statement' || parent.type === 'block' || parent.type === 'module') return true;
	if (parent.type === 'expression_statement') {
		return parent.children?.[0]?.type === 'call';
	}
	return false;
}

function extractColorName(node) {
	const n = unwrapParens(node);
	if (!n) return null;
	const text = n.text || '';
	const suffix = text.includes('.') ? text.split('.').pop() : text;
	return STEAMI_LED_COLORS.has(suffix) ? suffix : null;
}

function extractPadName(node) {
	const n = unwrapParens(node);
	if (!n) return null;
	const text = n.text || '';
	const suffix = text.includes('.') ? text.split('.').pop() : text;
	return STEAMI_PADS.has(suffix) ? suffix : null;
}

function extractFunctionName(node) {
	const n = unwrapParens(node);
	if (!n) return null;
	const text = n.text || '';
	const suffix = text.includes('.') ? text.split('.').pop() : text;
	return STEAMI_FUNCTIONS.has(suffix) ? suffix : null;
}

function unwrapMenuSelected(node) {
	const n = unwrapParens(node);
	if (n && n.type === 'binary_operator' && n.children?.length === 3 && n.children[1].text === '-' && n.children[2].text === '1') {
		return unwrapInt(n.children[0]);
	}
	if (n && n.type === 'integer' && /^-?\d+$/.test(n.text)) {
		return numNode(Number(n.text) + 1);
	}
	return {
		type: 'binary_operator',
		text: `${n.text} + 1`,
		children: [n, { type: '+', text: '+', children: [] }, numNode(1)],
	};
}

function unwrapPixelState(node) {
	const n = unwrapParens(node);
	// ((255, 255, 255) if (state) else (0, 0, 0))
	if (n && n.type === 'conditional_expression') {
		const parts = n.children.filter((c) => c.type !== 'if' && c.type !== 'else');
		if (parts.length === 3) {
			return unwrapParens(parts[1]);
		}
	}
	if (n && n.type === 'tuple') {
		const elems = tupleElements(n);
		if (elems && elems.length === 3 && elems.every((e) => e.text === '0')) {
			return boolNode(false);
		}
		return boolNode(true);
	}
	if (n && n.type === 'integer') {
		return boolNode(n.text !== '0');
	}
	return n;
}

function unwrapSubtitleText(args) {
	if (!args || args.length === 0) return strNode('');
	// *str(text).split("\n")
	const first = args[0];
	if (first.type === 'list_splat') {
		const call = first.children?.find((c) => c.type === 'call');
		const attr = call?.children?.find((c) => c.type === 'attribute');
		const receiver = attr?.children?.[0];
		if (receiver && attr?.children?.[2]?.text === 'split') {
			return unwrapStr(receiver);
		}
	}
	if (args.length === 1) {
		return unwrapStr(first);
	}
	const literals = args.map(stringLiteralValue);
	if (literals.every((v) => v !== null)) {
		// Keep REAL newlines in the string node: beautifyString only strips
		// quotes, so the TEXT field carries actual newlines, which the
		// generator emits with multiline_quote_ and splits back into lines.
		// (An escaped \n here would be double-escaped by quote_ and displayed
		// literally on screen.)
		return { type: 'string', text: `'${literals.join('\n').replace(/\\/g, '\\\\')}'`, children: [] };
	}
	return unwrapStr(first);
}

// Class constructor handler: drops boilerplate `x = Temperature()` / `screen = Screen()` lines
// and records Pad pin for `pad = Pad(PAD_P24)`.
utils.prototypeBlocks['steami_class_init'] = function (rightNode, varName) {
	const info = utils.python2Blocks?._classes?.[varName];
	if (info && normalizeClassName(info.className) === 'Pad') {
		const argList = rightNode?.children?.find((c) => c.type === 'argument_list');
		const args = argList ? utils.getArgumentList(argList.children, true) : [];
		const pad = extractPadName(args[0]);
		if (pad) info.pad = pad;
	}
	return '';
};

// Direct constructor calls as `steami.Temperature()` hit utils.prototypeBlocks['steami.Temperature'].
for (const clsName of [
	'Temperature', 'Humidity', 'Pressure', 'Distance', 'Proximity', 'Battery',
	'Accelerometer', 'Gyroscope', 'Magnetometer', 'Compass', 'Light', 'Color',
	'Gesture', 'Buttons', 'Microphone', 'Screen', 'Led', 'UsbFile', 'Pad',
]) {
	utils.prototypeBlocks[`steami.${clsName}`] = function (type, id, values, mut, statementsNode, stmt, parent) {
		const varName = parent?.children?.[0]?.text;
		if (varName && utils.python2Blocks?._classes?.[varName]) {
			if (clsName === 'Pad') {
				const pad = extractPadName(statementsNode?.[0]);
				if (pad) utils.python2Blocks._classes[varName].pad = pad;
			}
			return '';
		}
		return null;
	};
}

// Suppress standalone `sensor.begin()` / `screen.begin()` calls.
// Returning `{ type: '' }` is truthy (so addNestedFieldExpression accepts it)
// and dropped by getBlockType, then removed by cleanupSteamiBoilerplate.
wrapPrototype('begin', function (type, identifier, values, mutations, statementsNode, statement, parent) {
	const info = steamiClassInfo(identifier);
	if (info && isStatementContext(parent)) {
		markInstanceUsed(identifier);
		return { type: '' };
	}
	return null;
});

// Zero-argument sensor readings and multi-class methods (`read`, `x`, `y`, `z`, `strength`, ...).
const ZERO_ARG_METHODS = new Set();
for (const methods of Object.values(STEAMI_SENSOR_ZERO_ARG)) {
	for (const method of Object.keys(methods)) {
		ZERO_ARG_METHODS.add(method);
	}
}

for (const method of ZERO_ARG_METHODS) {
	wrapPrototype(method, function (type, identifier, values, mutations, statementsNode, statement, parent) {
		const info = steamiClassInfo(identifier);
		if (!info) return null;
		// These blocks have no input for method arguments: an explicit argument
		// (altitude(sea_level), is_shaken(threshold), read(timeout)...) must stay
		// raw rather than be silently dropped.
		const { positional, kwargs } = splitArgs(statementsNode);
		if (positional.length > 0 || Object.keys(kwargs).length > 0) return null;
		const cls = info.shortName;
		if (cls === 'Pad' && method === 'read' && info.pad) {
			markInstanceUsed(identifier);
			return makeBlock('io_steami_padRead', { PAD: info.pad });
		}
		const spec = STEAMI_SENSOR_ZERO_ARG[cls]?.[method];
		if (spec) {
			markInstanceUsed(identifier);
			return makeBlock(spec.type, { ...spec.fields });
		}
		return null;
	});
}

// Intercept `title` before Python's builtin `str.title()` handler in `list_built_in`.
wrapPrototype('list_built_in', function (method, identifier, statementsNode) {
	if (method === 'title') {
		const info = steamiClassInfo(identifier);
		if (info?.shortName === 'Screen') {
			markInstanceUsed(identifier);
			const { positional } = splitArgs(statementsNode);
			return makeBlock('display_steami_title', {}, { TEXT: unwrapStr(positional[0] || strNode('')) });
		}
	}
	return null;
});

// Distance in meters: `d.cm() / 100`
const prevDivInterceptor = utils.binaryInterceptors['_/'];
utils.binaryInterceptors['_/'] = function (left, operator, right) {
	if (left?.type === 'call' && right && (right.text === '100' || right.text === '100.0')) {
		const attr = left.children?.find((c) => c.type === 'attribute');
		if (attr && attr.children?.length >= 3 && attr.children[2].text === 'cm') {
			const info = steamiClassInfo(attr.children[0].text);
			if (info?.shortName === 'Distance') {
				markInstanceUsed(attr.children[0].text);
				return makeBlock('sensors_steami_distance', { UNIT: 'Meter' });
			}
		}
	}
	return typeof prevDivInterceptor === 'function' ? prevDivInterceptor(left, operator, right) : null;
};

// Proximity: `proximity.is_near(threshold)`
wrapPrototype('is_near', function (type, identifier, values, mutations, statementsNode) {
	const info = steamiClassInfo(identifier);
	if (info?.shortName !== 'Proximity') return null;
	markInstanceUsed(identifier);
	const { positional, kwargs } = splitArgs(statementsNode);
	const threshold = positional[0] || kwargs.threshold_mm || kwargs.threshold || numNode(100);
	return makeBlock('sensors_steami_isNear', {}, { THRESHOLD: threshold });
});

// Compass & Magnetometer calibration (statement vs expression)
wrapPrototype('calibrate', function (type, identifier, values, mutations, statementsNode, statement, parent) {
	const info = steamiClassInfo(identifier);
	if (!info || (info.shortName !== 'Compass' && info.shortName !== 'Magnetometer')) return null;
	markInstanceUsed(identifier);
	const { positional, kwargs } = splitArgs(statementsNode);
	const save = boolLiteralValue(kwargs.save || positional[1], 'False');
	const isCompass = info.shortName === 'Compass';
	if (isStatementContext(parent)) {
		// The statement block has no SECONDS input: keep an explicit duration
		// raw rather than silently dropping it.
		if (positional.length > 0 || kwargs.seconds) return null;
		return makeBlock(isCompass ? 'sensors_steami_compassCalibrate' : 'sensors_steami_magnetometerCalibrate', { SAVE: save });
	}
	const seconds = positional[0] || kwargs.seconds || numNode(12);
	return makeBlock(
		isCompass ? 'sensors_steami_compassCalibrationOk' : 'sensors_steami_magnetometerCalibrationOk',
		{ SAVE: save },
		{ SECONDS: seconds },
	);
});

// Buttons
for (const [method, blockType] of [
	['is_pressed', 'io_steami_buttonPressed'],
	['was_pressed', 'io_steami_buttonWasPressed'],
	['was_released', 'io_steami_buttonWasReleased'],
	['get_presses', 'io_steami_buttonPressCount'],
]) {
	wrapPrototype(method, function (type, identifier, values, mutations, statementsNode) {
		const info = steamiClassInfo(identifier);
		if (info?.shortName !== 'Buttons') return null;
		const { positional } = splitArgs(statementsNode);
		const btn = stringLiteralValue(positional[0]);
		if (!btn || !STEAMI_BUTTONS.has(btn)) return null;
		markInstanceUsed(identifier);
		return makeBlock(blockType, { BUTTON: btn });
	});
}

wrapPrototype('wait_for_press', function (type, identifier, values, mutations, statementsNode) {
	const info = steamiClassInfo(identifier);
	if (info?.shortName !== 'Buttons') return null;
	// The block has no timeout input: keep an explicit timeout raw.
	const { positional, kwargs } = splitArgs(statementsNode);
	if (positional.length > 0 || Object.keys(kwargs).length > 0) return null;
	markInstanceUsed(identifier);
	return makeBlock('io_steami_waitForButton');
});

// Buzzer: tone(freq, duration) & no_tone()
wrapPrototype('tone', function (type, identifier, values, mutations, statementsNode) {
	if (identifier && identifier !== 'steami') return null;
	markSteamiUsed();
	const { positional, kwargs } = splitArgs(statementsNode);
	const freq = unwrapInt(positional[0] || kwargs.frequency || kwargs.freq || numNode(440));
	// lib default duration_ms=0: continuous until no_tone().
	const duration = unwrapInt(positional[1] || kwargs.duration_ms || kwargs.duration || numNode(0));
	return makeBlock('io_steami_tone', {}, { FREQ: freq, DURATION: duration });
});

wrapPrototype('no_tone', function (type, identifier) {
	if (identifier && identifier !== 'steami') return null;
	markSteamiUsed();
	return makeBlock('io_steami_noTone');
});

// Board info: Steami.release_name() and Steami.has(Function.X)
wrapPrototype('release_name', function (type, identifier) {
	if (identifier !== 'Steami') return null;
	markSteamiUsed();
	return makeBlock('io_steami_release');
});

wrapPrototype('has', function (type, identifier, values, mutations, statementsNode) {
	if (identifier !== 'Steami') return null;
	const { positional } = splitArgs(statementsNode);
	const fn = extractFunctionName(positional[0]);
	if (!fn) return null;
	markSteamiUsed();
	return makeBlock('io_steami_hasFunction', { FUNCTION: fn });
});

// Pads: set_input, set_output, write (read is handled above)
wrapPrototype('set_input', function (type, identifier, values, mutations, statementsNode) {
	const info = steamiClassInfo(identifier);
	if (info?.shortName !== 'Pad' || !info.pad) return null;
	markInstanceUsed(identifier);
	const { positional, kwargs } = splitArgs(statementsNode);
	const pullup = boolLiteralValue(positional[0] || kwargs.pullup, 'True');
	return makeBlock('io_steami_padInput', { PAD: info.pad, PULLUP: pullup });
});

wrapPrototype('set_output', function (type, identifier) {
	const info = steamiClassInfo(identifier);
	if (info?.shortName !== 'Pad' || !info.pad) return null;
	markInstanceUsed(identifier);
	return makeBlock('io_steami_padOutput', { PAD: info.pad });
});

wrapPrototype('write', function (type, identifier, values, mutations, statementsNode) {
	const info = steamiClassInfo(identifier);
	if (info?.shortName !== 'Pad' || !info.pad) return null;
	markInstanceUsed(identifier);
	const { positional } = splitArgs(statementsNode);
	return makeBlock('io_steami_padWrite', { PAD: info.pad }, { VALUE: positional[0] || numNode(0) });
});

// RGB LED: on / off / toggle
wrapPrototype('on', function (type, identifier, values, mutations, statementsNode) {
	const info = steamiClassInfo(identifier);
	if (info?.shortName !== 'Led') return null;
	const { positional } = splitArgs(statementsNode);
	const color = extractColorName(positional[0]);
	if (!color) return null;
	markInstanceUsed(identifier);
	return makeBlock('display_steami_ledOn', { COLOR: color });
});

wrapPrototype('off', function (type, identifier, values, mutations, statementsNode) {
	const info = steamiClassInfo(identifier);
	if (info?.shortName !== 'Led') return null;
	const { positional } = splitArgs(statementsNode);
	if (positional.length === 0) {
		markInstanceUsed(identifier);
		return makeBlock('display_steami_ledOff', { COLOR: 'ALL' });
	}
	const color = extractColorName(positional[0]);
	if (!color) return null;
	markInstanceUsed(identifier);
	return makeBlock('display_steami_ledOff', { COLOR: color });
});

wrapPrototype('toggle', function (type, identifier, values, mutations, statementsNode) {
	const info = steamiClassInfo(identifier);
	if (info?.shortName !== 'Led') return null;
	const { positional } = splitArgs(statementsNode);
	const color = extractColorName(positional[0]);
	if (!color) return null;
	markInstanceUsed(identifier);
	return makeBlock('display_steami_ledToggle', { COLOR: color });
});

// Screen & UsbFile: clear()
wrapPrototype('clear', function (type, identifier, values, mutations, statementsNode, statement, parent) {
	const info = steamiClassInfo(identifier);
	if (!info) return null;
	if (info.shortName === 'UsbFile') {
		markInstanceUsed(identifier);
		return makeBlock(isStatementContext(parent) ? 'communication_steami_usb_clear' : 'communication_steami_usb_clearOk');
	}
	if (info.shortName === 'Screen') {
		markInstanceUsed(identifier);
		const { positional } = splitArgs(statementsNode);
		if (positional.length === 0) {
			return makeBlock('display_steami_clearOledScreen');
		}
		const arg = unwrapParens(positional[0]);
		const elems = tupleElements(arg);
		if (elems && elems.length === 3) {
			const isBlack = elems.every((e) => e.text === '0');
			return makeBlock('display_steami_setOledBackground', { BACKGROUND: isBlack ? '0' : '1' });
		}
		if (arg?.text === 'WHITE' || arg?.text === '1') {
			return makeBlock('display_steami_setOledBackground', { BACKGROUND: '1' });
		}
		if (arg?.text === 'BLACK' || arg?.text === '0') {
			return makeBlock('display_steami_setOledBackground', { BACKGROUND: '0' });
		}
		return makeBlock('display_steami_clearOledScreen');
	}
	return null;
});

wrapPrototype('show', function (type, identifier) {
	const info = steamiClassInfo(identifier);
	if (info?.shortName !== 'Screen') return null;
	markInstanceUsed(identifier);
	return makeBlock('display_steami_show');
});

wrapPrototype('title', function (type, identifier, values, mutations, statementsNode) {
	const info = steamiClassInfo(identifier);
	if (info?.shortName !== 'Screen') return null;
	markInstanceUsed(identifier);
	const { positional } = splitArgs(statementsNode);
	return makeBlock('display_steami_title', {}, { TEXT: unwrapStr(positional[0] || strNode('')) });
});

wrapPrototype('subtitle', function (type, identifier, values, mutations, statementsNode) {
	const info = steamiClassInfo(identifier);
	if (info?.shortName !== 'Screen') return null;
	markInstanceUsed(identifier);
	const { positional } = splitArgs(statementsNode);
	return makeBlock('display_steami_subtitle', {}, { TEXT: unwrapSubtitleText(positional) });
});

wrapPrototype('value', function (type, identifier, values, mutations, statementsNode) {
	const info = steamiClassInfo(identifier);
	if (info?.shortName !== 'Screen') return null;
	markInstanceUsed(identifier);
	const { positional, kwargs } = splitArgs(statementsNode);
	const val = positional[0] || numNode(0);
	const unit = kwargs.unit || positional[1] || strNode('');
	return makeBlock('display_steami_value', {}, { VALUE: val, UNIT: unit });
});

wrapPrototype('gauge', function (type, identifier, values, mutations, statementsNode) {
	const info = steamiClassInfo(identifier);
	if (info?.shortName !== 'Screen') return null;
	markInstanceUsed(identifier);
	const { positional, kwargs } = splitArgs(statementsNode);
	return makeBlock('display_steami_gauge', {}, {
		VALUE: positional[0] || numNode(0),
		MIN: positional[1] || kwargs.min_val || kwargs.min || numNode(0),
		MAX: positional[2] || kwargs.max_val || kwargs.max || numNode(100),
	});
});

wrapPrototype('bar', function (type, identifier, values, mutations, statementsNode) {
	const info = steamiClassInfo(identifier);
	if (info?.shortName !== 'Screen') return null;
	markInstanceUsed(identifier);
	const { positional, kwargs } = splitArgs(statementsNode);
	return makeBlock('display_steami_bar', {}, {
		VALUE: positional[0] || numNode(0),
		MAX: positional[1] || kwargs.max_val || kwargs.max || numNode(100),
	});
});

wrapPrototype('graph', function (type, identifier, values, mutations, statementsNode) {
	const info = steamiClassInfo(identifier);
	if (info?.shortName !== 'Screen') return null;
	markInstanceUsed(identifier);
	const { positional, kwargs } = splitArgs(statementsNode);
	return makeBlock('display_steami_graph', {}, {
		DATA: positional[0],
		MIN: positional[1] || kwargs.min_val || kwargs.min || numNode(0),
		MAX: positional[2] || kwargs.max_val || kwargs.max || numNode(100),
	});
});

wrapPrototype('menu', function (type, identifier, values, mutations, statementsNode) {
	const info = steamiClassInfo(identifier);
	if (info?.shortName !== 'Screen') return null;
	markInstanceUsed(identifier);
	const { positional, kwargs } = splitArgs(statementsNode);
	const sel = positional[1] || kwargs.selected || numNode(0);
	return makeBlock('display_steami_menu', {}, {
		ITEMS: positional[0],
		SELECTED: unwrapMenuSelected(sel),
	});
});

wrapPrototype('compass', function (type, identifier, values, mutations, statementsNode) {
	const info = steamiClassInfo(identifier);
	if (info?.shortName !== 'Screen') return null;
	markInstanceUsed(identifier);
	const { positional } = splitArgs(statementsNode);
	return makeBlock('display_steami_compass', {}, { HEADING: positional[0] || numNode(0) });
});

wrapPrototype('watch', function (type, identifier, values, mutations, statementsNode) {
	const info = steamiClassInfo(identifier);
	if (info?.shortName !== 'Screen') return null;
	markInstanceUsed(identifier);
	const { positional } = splitArgs(statementsNode);
	return makeBlock('display_steami_watch', {}, {
		HOURS: positional[0] || numNode(0),
		MINUTES: positional[1] || numNode(0),
		SECONDS: positional[2] || numNode(0),
	});
});

wrapPrototype('face', function (type, identifier, values, mutations, statementsNode) {
	const info = steamiClassInfo(identifier);
	if (info?.shortName !== 'Screen') return null;
	const { positional, kwargs } = splitArgs(statementsNode);
	const expr = stringLiteralValue(positional[0]);
	if (!expr || !STEAMI_FACES.has(expr)) return null;
	markInstanceUsed(identifier);
	const compact = boolLiteralValue(kwargs.compact || positional[1], 'False');
	return makeBlock('display_steami_face', { EXPRESSION: expr, SIZE: compact });
});

const STEAMI_CARDINAL_AT = {
	N: [48, 12],
	NE: [80, 24],
	E: [88, 60],
	SE: [80, 96],
	S: [48, 108],
	SW: [24, 96],
	W: [16, 60],
	NW: [24, 24],
	CENTER: [40, 60],
};

wrapPrototype('text', function (type, identifier, values, mutations, statementsNode) {
	const info = steamiClassInfo(identifier);
	if (info?.shortName !== 'Screen') return null;
	markInstanceUsed(identifier);
	const { positional, kwargs } = splitArgs(statementsNode);
	const text = unwrapStr(positional[0] || strNode(''));
	let x = numNode(0);
	let y = numNode(0);
	const atNode = kwargs.at || positional[1];
	const atCoords = atNode ? tupleElements(atNode) : null;
	const atAnchor = atNode ? stringLiteralValue(atNode) : null;
	if (atCoords && atCoords.length >= 2) {
		x = unwrapScreenU(atCoords[0], identifier);
		y = unwrapScreenU(atCoords[1], identifier);
	} else if (atAnchor && STEAMI_CARDINAL_AT[atAnchor]) {
		x = numNode(STEAMI_CARDINAL_AT[atAnchor][0]);
		y = numNode(STEAMI_CARDINAL_AT[atAnchor][1]);
	} else if (!kwargs.at && positional.length >= 3) {
		x = unwrapScreenU(positional[1], identifier);
		y = unwrapScreenU(positional[2], identifier);
	}
	return makeBlock('display_steami_addOledText', {}, { TEXT: text, X: x, Y: y });
});

wrapPrototype('pixel', function (type, identifier, values, mutations, statementsNode) {
	const info = steamiClassInfo(identifier);
	if (info?.shortName !== 'Screen') return null;
	const { positional } = splitArgs(statementsNode);
	if (positional.length < 2) return null;
	markInstanceUsed(identifier);
	return makeBlock('display_steami_setOledPixel', {}, {
		X: unwrapScreenU(positional[0], identifier),
		Y: unwrapScreenU(positional[1], identifier),
		STATE: positional[2] ? unwrapPixelState(positional[2]) : boolNode(true),
	});
});

wrapPrototype('line', function (type, identifier, values, mutations, statementsNode) {
	const info = steamiClassInfo(identifier);
	if (info?.shortName !== 'Screen') return null;
	const { positional } = splitArgs(statementsNode);
	if (positional.length < 4) return null;
	markInstanceUsed(identifier);
	return makeBlock('display_steami_drawOledLine', {}, {
		XA: unwrapScreenU(positional[0], identifier),
		YA: unwrapScreenU(positional[1], identifier),
		XB: unwrapScreenU(positional[2], identifier),
		YB: unwrapScreenU(positional[3], identifier),
	});
});

wrapPrototype('circle', function (type, identifier, values, mutations, statementsNode) {
	const info = steamiClassInfo(identifier);
	if (info?.shortName !== 'Screen') return null;
	const { positional } = splitArgs(statementsNode);
	if (positional.length < 3) return null;
	markInstanceUsed(identifier);
	return makeBlock('display_steami_circle', {}, {
		X: unwrapScreenU(positional[0], identifier),
		Y: unwrapScreenU(positional[1], identifier),
		RADIUS: unwrapScreenU(positional[2], identifier),
	});
});

wrapPrototype('rect', function (type, identifier, values, mutations, statementsNode) {
	const info = steamiClassInfo(identifier);
	if (info?.shortName !== 'Screen') return null;
	const { positional } = splitArgs(statementsNode);
	if (positional.length < 4) return null;
	markInstanceUsed(identifier);
	return makeBlock('display_steami_rectangle', {}, {
		X: unwrapScreenU(positional[0], identifier),
		Y: unwrapScreenU(positional[1], identifier),
		WIDTH: unwrapScreenU(positional[2], identifier),
		HEIGHT: unwrapScreenU(positional[3], identifier),
	});
});

wrapPrototype('triangle', function (type, identifier, values, mutations, statementsNode) {
	const info = steamiClassInfo(identifier);
	if (info?.shortName !== 'Screen') return null;
	const { positional, kwargs } = splitArgs(statementsNode);
	if (positional.length < 6) return null;
	markInstanceUsed(identifier);
	const fill = boolLiteralValue(kwargs.fill || positional[6], 'False');
	return makeBlock('display_steami_triangle', { FILL: fill }, {
		X0: unwrapScreenU(positional[0], identifier),
		Y0: unwrapScreenU(positional[1], identifier),
		X1: unwrapScreenU(positional[2], identifier),
		Y1: unwrapScreenU(positional[3], identifier),
		X2: unwrapScreenU(positional[4], identifier),
		Y2: unwrapScreenU(positional[5], identifier),
	});
});

wrapPrototype('arc', function (type, identifier, values, mutations, statementsNode) {
	const info = steamiClassInfo(identifier);
	if (info?.shortName !== 'Screen') return null;
	const { positional, kwargs } = splitArgs(statementsNode);
	if (positional.length < 5) return null;
	// arc(cx, cy, r, start, sweep, color=WHITE, width=1): the block has no color
	// input, so an explicit color must stay raw. positional[5] is the color,
	// positional[6] the width (lib default 1).
	if (positional.length > 5 || kwargs.color) return null;
	markInstanceUsed(identifier);
	const width = kwargs.width || positional[6] || numNode(1);
	return makeBlock('display_steami_arc', {}, {
		X: unwrapScreenU(positional[0], identifier),
		Y: unwrapScreenU(positional[1], identifier),
		RADIUS: unwrapScreenU(positional[2], identifier),
		START: positional[3],
		SWEEP: positional[4],
		WIDTH: unwrapScreenU(width, identifier),
	});
});

// UsbFile: set_name & write_line (clear is handled above)
wrapPrototype('set_name', function (type, identifier, values, mutations, statementsNode) {
	const info = steamiClassInfo(identifier);
	if (info?.shortName !== 'UsbFile') return null;
	markInstanceUsed(identifier);
	const { positional, kwargs } = splitArgs(statementsNode);
	return makeBlock('communication_steami_usb_name', {}, {
		NAME: positional[0] || strNode('DATA'),
		EXT: positional[1] || kwargs.ext || strNode('CSV'),
	});
});

wrapPrototype('write_line', function (type, identifier, values, mutations, statementsNode) {
	const info = steamiClassInfo(identifier);
	if (info?.shortName !== 'UsbFile') return null;
	markInstanceUsed(identifier);
	const { positional } = splitArgs(statementsNode);
	return makeBlock('communication_steami_usb_write', {}, {
		TEXT: unwrapStr(positional[0] || strNode('')),
	});
});

// A single synchronous file context with a plain variable alias.
utils.prototypeBlocks.with_statement = function (node, p2b) {
	const [keyword, clause, colon, body] = node.children;
	if (keyword?.type !== 'with' || clause?.type !== 'with_clause'
		|| colon?.type !== ':' || body?.type !== 'block') return null;
	const items = clause.children.filter(child => child.type === 'with_item');
	if (items.length !== 1) return null;
	const pattern = items[0].children[0];
	if (pattern?.type !== 'as_pattern') return null;
	const [call, , target] = pattern.children;
	const alias = target?.children[0];
	if (call?.type !== 'call' || call.children[0]?.type !== 'identifier'
		|| call.children[0].text !== 'open' || alias?.type !== 'identifier') return null;
	const argumentsNode = call.children[1];
	const args = argumentsNode.children.filter(child => !['(', ')', ','].includes(child.type));
	if (args.length < 1 || args.length > 2
		|| !args.every(arg => ['string', 'identifier'].includes(arg.type))) return null;

	const name = alias.text;
	const id = p2b.getVariableID(name) || p2b.declareBlocklyVariable(name, null);
	const inputs = { PATH: args[0] };
	if (args.length === 2) inputs.MODE = args[1];
	const block = makeBlock('communication_steami_withOpen', { VAR: { name: 'VAR', id, value: name } }, inputs);
	block.statements = { DO: body };
	return block;
};

// Sleep: accept utime.sleep*, time.sleep*, and bare sleep / sleep_ms / sleep_us
for (const [fn, unit] of [
	['sleep', 'SECOND'],
	['sleep_ms', 'MILLI'],
	['sleep_us', 'MICRO'],
]) {
	wrapPrototype(fn, function (type, identifier, values, mutations, statementsNode) {
		if (identifier === null || identifier === 'utime' || identifier === 'time') {
			const { positional } = splitArgs(statementsNode);
			if (positional.length === 1 && statementsNode.length === 1) {
				markTimeUsed();
				return makeBlock('io_pause', { UNIT: unit }, { TIME: positional[0] });
			}
		}
		return null;
	});
}

// The existing chronometer only represents elapsed time from t0.
for (const module of ['utime', 'time']) {
	const name = `${module}.ticks_diff`;
	const chronometer = utils.prototypeBlocks[name];
	utils.prototypeBlocks[name] = function (type, identifier, values, mutations, args) {
		if (args?.length !== 2 || args.some(arg => arg.type === 'keyword_argument')) return null;
		markTimeUsed();
		if (utils.rmSpaces(args[0].text) === `${module}.ticks_ms()` && args[1].text === 't0') {
			return chronometer(type, identifier, values, mutations, args);
		}
		return makeBlock('io_steami_ticksDiff', {}, { END: args[0], START: args[1] });
	};
}

utils.prototypeBlocks.ticks_ms = function (type, identifier, values, mutations, args) {
	if ((identifier !== 'utime' && identifier !== 'time') || args?.length !== 0) return null;
	markTimeUsed();
	return makeBlock('io_initChronometer_simple');
};
