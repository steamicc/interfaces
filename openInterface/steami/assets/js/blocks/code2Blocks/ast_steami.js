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
		heading_tilt_compensated: { type: 'sensors_steami_compassHeadingTilt', fields: {} },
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
		level_ready: { type: 'sensors_steami_microphoneReady', fields: {} },
		peak: { type: 'sensors_steami_microphonePeak', fields: {} },
	},
};

// Names of the library, from its catalogue (constants/steami_api.js, a classic script that the page loads first)
const STEAMI_BUTTONS = new Set(STEAMI_API.buttons);
const STEAMI_LED_COLORS = new Set(Object.keys(STEAMI_API.classes.Led.attributes));
const STEAMI_PADS = new Set(Object.keys(STEAMI_API.pads));
// The screen and the USB drive are started by their own blocks: no block starts them
const STEAMI_BEGUN_BY_BLOCKS = new Set(['Screen', 'UsbFile']);
const STEAMI_TEXT_SCALES = new Set(['1', '2', '3', '4']);
const STEAMI_FACES = new Set(STEAMI_API.faces);
const STEAMI_FUNCTIONS = new Set(Object.keys(STEAMI_API.constants.Function));
// The classes with an instance to start, that the blocks « démarrer » offer: the pads and the radio have their own blocks
const STEAMI_HANDLE_CLASSES = new Set(Object.keys(STEAMI_API.classes)
	.filter((name) => STEAMI_API.classes[name].handle && !['Pad', 'Radio'].includes(name)));
const STEAMI_HANDLE_EXTRA_METHODS = {
	Proximity: new Set(['is_near']),
	Compass: new Set(['calibrate']),
	Magnetometer: new Set(['calibrate']),
	Buttons: new Set(['is_pressed', 'was_pressed', 'was_released', 'get_presses', 'wait_for_press']),
	Microphone: new Set(['set_window', 'readinto']),
	Screen: new Set([
		'clear', 'show', 'title', 'subtitle', 'value', 'gauge', 'bar', 'graph',
		'menu', 'compass', 'watch', 'face', 'text_height', 'text', 'pixel',
		'line', 'circle', 'rect', 'triangle', 'arc', 'u', 'text_width', 'scroll',
	]),
	UsbFile: new Set(['set_name', 'write_line', 'is_empty', 'clear']),
};
const STEAMI_CHIPS = new Set(Object.keys(STEAMI_API.constants.Chip));
const STEAMI_STATUSES = new Set(Object.keys(STEAMI_API.constants.Status));
const TRIPLE_READ_CLASSES = new Set(['Accelerometer', 'Gyroscope', 'Magnetometer', 'Color']);
// No program makes a Vector: read() returns it
const STEAMI_ALL_CLASSES = new Set(Object.keys(STEAMI_API.classes).filter((name) => name !== 'Vector'));
const STEAMI_IMPORTABLE_NAMES = new Set([...STEAMI_ALL_CLASSES, 'Steami', ...Object.keys(STEAMI_API.functions).map((signature) => signature.split('(')[0])]);
// Statements of the module whose bodies are still the module scope, with
// their clauses and blocks (the normalizer's scan_non_steami_bindings).
const MODULE_SCOPE_COMPOUNDS = new Set([
	'if_statement', 'elif_clause', 'else_clause', 'try_statement', 'except_clause',
	'finally_clause', 'with_statement', 'for_statement',
	'while_statement', 'block',
]);
let currentCallNode = null;

function callArgs(callNode) {
	const argList = callNode?.children?.find((c) => c.type === 'argument_list');
	if (!argList) return [];
	return argList.children.filter((c) => !['(', ')', ',', 'comment'].includes(c.type));
}

function getTargetIdentifiers(node, out) {
	if (!node) return;
	if (node.type === 'identifier') {
		out.push(node.text);
		return;
	}
	if (['pattern_list', 'tuple_pattern', 'list_pattern', 'list_splat_pattern', 'dictionary_splat_pattern', 'as_pattern_target'].includes(node.type)) {
		for (const child of node.children || []) {
			getTargetIdentifiers(child, out);
		}
	}
}

function getParamIdentifiers(paramsNode, out) {
	if (!paramsNode) return;
	for (const child of paramsNode.children || []) {
		if (child.type === 'identifier') {
			out.push(child.text);
		} else if (['default_parameter', 'typed_parameter', 'typed_default_parameter'].includes(child.type)) {
			const name = child.children?.find((c) => c.type === 'identifier');
			if (name) out.push(name.text);
		} else if (['list_splat_pattern', 'dictionary_splat_pattern'].includes(child.type)) {
			getTargetIdentifiers(child, out);
		}
	}
}

function reservedPythonWords() {
	return new Set((Blockly?.Python?.RESERVED_WORDS_ || '').split(',').filter(Boolean));
}

function parseThreeAxisUnpackTargets(assignNode, declaredNames, count = 3) {
	if (!assignNode || assignNode.type !== 'assignment' || assignNode.children?.length !== 3) return null;
	const [pattern, equals] = assignNode.children;
	if (equals?.type !== '=') return null;
	if (!['pattern_list', 'tuple_pattern', 'list_pattern'].includes(pattern?.type)) return null;
	const targets = pattern.children.filter((c) => ![',', '(', ')', '[', ']', 'comment'].includes(c.type));
	if (targets.length !== count) return null;
	const reserved = reservedPythonWords();
	const ok = targets.every((target) => target.type === 'identifier'
		&& target.text !== 'on_start'
		&& !reserved.has(target.text)
		&& !declaredNames.has(target.text));
	return ok ? targets : null;
}

function isSupportedThreeAxisMethodCall(clsName, callNode, parentNode, declaredNames) {
	const attr = callNode.children?.[0];
	if (attr?.type !== 'attribute' || attr.children?.length < 3) return false;
	const method = attr.children[2].text;
	const args = callArgs(callNode);
	// alone on its line (« démarrer ») or as a value (« le capteur répond »)
	if (method === 'begin') return args.length === 0;
	if (method === 'read') {
		if (args.length !== 0) return false;
		if (parentNode?.type === 'assignment' && parentNode.children?.[2] === callNode) {
			const lhs = parentNode.children[0];
			if (['pattern_list', 'tuple_pattern', 'list_pattern'].includes(lhs?.type)) {
				return parseThreeAxisUnpackTargets(parentNode, declaredNames) !== null;
			}
		}
		return true;
	}
	if (STEAMI_SENSOR_ZERO_ARG[clsName]?.[method]) {
		return args.length === 0;
	}
	if (method === 'chip' || method === 'error') {
		return args.length === 0;
	}
	if (clsName === 'Magnetometer' && method === 'calibrate') {
		if (args.some((a) => a.type === 'list_splat' || a.type === 'dictionary_splat')) return false;
		const { positional, kwargs } = splitArgs(args);
		const kwKeys = Object.keys(kwargs);
		if (positional.length > 2 || kwKeys.some((k) => k !== 'seconds' && k !== 'save')) return false;
		if (positional.length >= 1 && kwargs.seconds) return false;
		if (positional.length >= 2 && kwargs.save) return false;
		const saveArg = kwargs.save || positional[1];
		return !saveArg || boolLiteralValue(saveArg) !== null;
	}
	return false;
}

function analyzeThreeAxisSensors(p2b) {
	const result = {
		importedClasses: new Set(),
		steamiModuleImported: false,
		safeVars: new Map(),
		declaredNames: new Set(),
	};
	const topLevel = p2b?._moduleChildren;
	if (!Array.isArray(topLevel)) return result;

	const shadowedNames = new Set();
	const bindingCounts = new Map();
	const countBinding = (name) => {
		if (!name) return;
		bindingCounts.set(name, (bindingCounts.get(name) || 0) + 1);
	};

	const walkImportsAndBindings = (node, isTopLevel = false) => {
		if (!node || typeof node !== 'object') return;
		if (node.type === 'import_statement') {
			for (const child of node.children || []) {
				if (child.type === 'dotted_name') {
					const root = child.text.split('.')[0];
					countBinding(root);
					if (isTopLevel && child.text === 'steami') {
						result.steamiModuleImported = true;
					} else if (root === 'steami' || TRIPLE_READ_CLASSES.has(root)) {
						shadowedNames.add(root);
					}
				} else if (child.type === 'aliased_import') {
					const alias = child.children?.[child.children.length - 1]?.text;
					countBinding(alias);
					if (alias === 'steami' || TRIPLE_READ_CLASSES.has(alias)) shadowedNames.add(alias);
				}
			}
			return;
		}
		if (node.type === 'import_from_statement') {
			const hasRelative = node.children?.some((c) => c.type === 'relative_import');
			const dotted = (node.children || []).filter((c) => c.type === 'dotted_name');
			const moduleName = hasRelative ? null : dotted[0]?.text;
			const importedNodes = hasRelative ? dotted : dotted.slice(1);
			const isSteamiMod = isTopLevel && moduleName === 'steami';
			for (const child of node.children || []) {
				if (child.type === 'wildcard_import') {
					if (isSteamiMod) {
						for (const cls of TRIPLE_READ_CLASSES) result.importedClasses.add(cls);
					}
				} else if (child.type === 'aliased_import') {
					const alias = child.children?.[child.children.length - 1]?.text;
					countBinding(alias);
					if (alias === 'steami' || TRIPLE_READ_CLASSES.has(alias)) shadowedNames.add(alias);
				}
			}
			for (const imp of importedNodes) {
				const name = imp.text;
				countBinding(name);
				if (isSteamiMod && TRIPLE_READ_CLASSES.has(name)) {
					result.importedClasses.add(name);
				} else if (name === 'steami' || TRIPLE_READ_CLASSES.has(name)) {
					shadowedNames.add(name);
				}
			}
			return;
		}
		if (node.type === 'class_definition') {
			const name = node.children?.find((c) => c.type === 'identifier')?.text;
			if (name) {
				countBinding(name);
				result.declaredNames.add(name);
				if (name === 'steami' || TRIPLE_READ_CLASSES.has(name)) shadowedNames.add(name);
			}
		} else if (node.type === 'function_definition') {
			const name = node.children?.find((c) => c.type === 'identifier')?.text;
			if (name) {
				countBinding(name);
				result.declaredNames.add(name);
				if (name === 'steami' || TRIPLE_READ_CLASSES.has(name)) shadowedNames.add(name);
			}
			const params = node.children?.find((c) => c.type === 'parameters');
			const paramNames = [];
			getParamIdentifiers(params, paramNames);
			for (const p of paramNames) {
				countBinding(p);
				if (p === 'steami' || TRIPLE_READ_CLASSES.has(p)) shadowedNames.add(p);
			}
		} else if (node.type === 'lambda') {
			const params = node.children?.find((c) => c.type === 'lambda_parameters');
			const paramNames = [];
			getParamIdentifiers(params, paramNames);
			for (const p of paramNames) {
				countBinding(p);
				if (p === 'steami' || TRIPLE_READ_CLASSES.has(p)) shadowedNames.add(p);
			}
		} else if (node.type === 'assignment') {
			const targets = [];
			getTargetIdentifiers(node.children?.[0], targets);
			for (const t of targets) {
				countBinding(t);
				if (t === 'steami' || TRIPLE_READ_CLASSES.has(t)) shadowedNames.add(t);
			}
		} else if (node.type === 'augmented_assignment' || node.type === 'named_expression') {
			const targets = [];
			getTargetIdentifiers(node.children?.[0], targets);
			for (const t of targets) {
				countBinding(t);
				if (t === 'steami' || TRIPLE_READ_CLASSES.has(t)) shadowedNames.add(t);
			}
		} else if (node.type === 'for_statement' || node.type === 'for_in_clause') {
			const forIdx = node.children?.findIndex((c) => c.type === 'for');
			if (forIdx >= 0) {
				const targets = [];
				getTargetIdentifiers(node.children[forIdx + 1], targets);
				for (const t of targets) {
					countBinding(t);
					if (t === 'steami' || TRIPLE_READ_CLASSES.has(t)) shadowedNames.add(t);
				}
			}
		} else if (node.type === 'as_pattern') {
			const target = node.children?.find((c) => c.type === 'as_pattern_target');
			const targets = [];
			getTargetIdentifiers(target, targets);
			for (const t of targets) {
				countBinding(t);
				if (t === 'steami' || TRIPLE_READ_CLASSES.has(t)) shadowedNames.add(t);
			}
		} else if (node.type === 'except_clause') {
			const asIdx = node.children?.findIndex((c) => c.type === 'as');
			if (asIdx >= 0) {
				const targets = [];
				getTargetIdentifiers(node.children[asIdx + 1], targets);
				for (const t of targets) {
					countBinding(t);
					if (t === 'steami' || TRIPLE_READ_CLASSES.has(t)) shadowedNames.add(t);
				}
			}
		} else if (node.type === 'delete_statement') {
			for (const child of (node.children || []).slice(1)) {
				const targets = [];
				getTargetIdentifiers(child, targets);
				for (const t of targets) countBinding(t);
			}
		}
		for (const child of node.children || []) {
			walkImportsAndBindings(child, false);
		}
	};

	for (const stmt of topLevel) {
		walkImportsAndBindings(stmt, true);
	}
	for (const name of shadowedNames) {
		result.importedClasses.delete(name);
	}
	if (shadowedNames.has('steami')) {
		result.steamiModuleImported = false;
	}

	const matchThreeAxisCtor = (callNode) => {
		if (!callNode || callNode.type !== 'call') return null;
		const callee = callNode.children?.[0];
		if (callee?.type === 'identifier' && result.importedClasses.has(callee.text)) {
			return callee.text;
		}
		if (callee?.type === 'attribute' && result.steamiModuleImported
			&& callee.children?.[0]?.type === 'identifier' && callee.children[0].text === 'steami'
			&& TRIPLE_READ_CLASSES.has(callee.children?.[2]?.text)) {
			return callee.children[2].text;
		}
		return null;
	};

	const ctorCounts = new Map();
	const countCtors = (node) => {
		if (!node || typeof node !== 'object') return;
		if (node.type === 'call') {
			const cls = matchThreeAxisCtor(node);
			if (cls) ctorCounts.set(cls, (ctorCounts.get(cls) || 0) + 1);
		}
		for (const child of node.children || []) countCtors(child);
	};
	for (const stmt of topLevel) countCtors(stmt);

	// Find candidate top-level unconditional zero-arg initializations.
	const candidates = new Map();
	topLevel.forEach((stmt, stmtIndex) => {
		if (stmt.type !== 'expression_statement' || stmt.children?.length !== 1) return;
		const assign = stmt.children[0];
		if (assign.type !== 'assignment' || assign.children?.length !== 3) return;
		const [lhs, eq, rhs] = assign.children;
		if (lhs.type !== 'identifier' || eq.type !== '=' || rhs.type !== 'call') return;
		const cls = matchThreeAxisCtor(rhs);
		if (!cls) return;
		if (callArgs(rhs).length !== 0) return;
		if (bindingCounts.get(lhs.text) !== 1) return;
		if (ctorCounts.get(cls) !== 1) return;
		candidates.set(lhs.text, { cls, assign, stmtIndex });
		result.declaredNames.add(lhs.text);
	});

	if (candidates.size === 0) return result;

	// Verify every reference to each candidate across the full module is a supported call.
	const invalid = new Set();
	const checkRefs = (node, ancestors, topIndex) => {
		if (!node || typeof node !== 'object') return;
		if (node.type === 'identifier' && candidates.has(node.text)) {
			const info = candidates.get(node.text);
			const parent = ancestors[ancestors.length - 1];
			const grandParent = ancestors[ancestors.length - 2];
			const greatGrandParent = ancestors[ancestors.length - 3];
			// Ignore the init LHS itself, attribute property names, and keyword argument names.
			if (parent === info.assign && parent.children[0] === node) return;
			if (parent?.type === 'attribute' && parent.children[2] === node) return;
			if (parent?.type === 'keyword_argument' && parent.children[0] === node) return;
			if (topIndex < info.stmtIndex) {
				invalid.add(node.text);
				return;
			}
			const isMethodCall = parent?.type === 'attribute' && parent.children[0] === node
				&& grandParent?.type === 'call' && grandParent.children[0] === parent;
			if (!isMethodCall || !isSupportedThreeAxisMethodCall(info.cls, grandParent, greatGrandParent, result.declaredNames)) {
				invalid.add(node.text);
			}
			return;
		}
		ancestors.push(node);
		for (const child of node.children || []) {
			checkRefs(child, ancestors, topIndex);
		}
		ancestors.pop();
	};

	topLevel.forEach((stmt, idx) => checkRefs(stmt, [], idx));

	for (const [varName, info] of candidates.entries()) {
		if (!invalid.has(varName)) {
			result.safeVars.set(varName, info.cls);
		}
	}
	return result;
}

function collectFunctionScopeBindings(fnNode) {
	const locals = new Set();
	const globalNames = new Set();
	const bodyBound = new Set();
	const timeImported = new Set();
	if (fnNode.type === 'function_definition') {
		const params = fnNode.children?.find((c) => c.type === 'parameters');
		const paramNames = [];
		getParamIdentifiers(params, paramNames);
		for (const p of paramNames) locals.add(p);
	} else if (fnNode.type === 'lambda') {
		const params = fnNode.children?.find((c) => c.type === 'lambda_parameters');
		const paramNames = [];
		getParamIdentifiers(params, paramNames);
		for (const p of paramNames) locals.add(p);
		return { locals, globalBoundNames: new Set() };
	}

	const walkBody = (node) => {
		if (!node || typeof node !== 'object') return;
		if (node !== fnNode && (node.type === 'function_definition' || node.type === 'class_definition')) {
			const name = node.children?.find((c) => c.type === 'identifier')?.text;
			if (name) bodyBound.add(name);
			return;
		}
		if (node !== fnNode && node.type === 'lambda') return;
		if (node.type === 'global_statement') {
			for (const child of node.children || []) {
				if (child.type === 'identifier') globalNames.add(child.text);
			}
			return;
		}
		if (node.type === 'import_statement') {
			for (const child of node.children || []) {
				if (child.type === 'dotted_name') {
					bodyBound.add(child.text.split('.')[0]);
				} else if (child.type === 'aliased_import') {
					const alias = child.children?.[child.children.length - 1]?.text;
					if (alias) bodyBound.add(alias);
				}
			}
			return;
		}
		if (node.type === 'import_from_statement') {
			const hasRelative = node.children?.some((c) => c.type === 'relative_import');
			const dotted = (node.children || []).filter((c) => c.type === 'dotted_name');
			const importedNodes = hasRelative ? dotted : dotted.slice(1);
			for (const child of node.children || []) {
				if (child.type === 'aliased_import') {
					const alias = child.children?.[child.children.length - 1]?.text;
					if (alias) bodyBound.add(alias);
				}
			}
			// `from time import sleep_ms` in the function: the name stays the function of time, which the calls of the
			// function use (steamicc/interfaces#331); another binding of the name in the function hides it
			const isTimeImport = !hasRelative && ['time', 'utime'].includes(dotted[0]?.text);
			for (const imp of importedNodes) {
				if (isTimeImport && TIME_EXPORT_NAMES.has(imp.text)) timeImported.add(imp.text);
				else bodyBound.add(imp.text);
			}
			return;
		}
		if (node.type === 'assignment' || node.type === 'augmented_assignment' || node.type === 'named_expression') {
			const targets = [];
			getTargetIdentifiers(node.children?.[0], targets);
			for (const t of targets) bodyBound.add(t);
		} else if (node.type === 'for_statement' || node.type === 'for_in_clause') {
			const forIdx = node.children?.findIndex((c) => c.type === 'for');
			if (forIdx >= 0) {
				const targets = [];
				getTargetIdentifiers(node.children[forIdx + 1], targets);
				for (const t of targets) bodyBound.add(t);
			}
		} else if (node.type === 'as_pattern') {
			const target = node.children?.find((c) => c.type === 'as_pattern_target');
			const targets = [];
			getTargetIdentifiers(target, targets);
			for (const t of targets) bodyBound.add(t);
		} else if (node.type === 'except_clause') {
			const asIdx = node.children?.findIndex((c) => c.type === 'as');
			if (asIdx >= 0) {
				const targets = [];
				getTargetIdentifiers(node.children[asIdx + 1], targets);
				for (const t of targets) bodyBound.add(t);
			}
		} else if (node.type === 'delete_statement') {
			for (const child of (node.children || []).slice(1)) {
				const targets = [];
				getTargetIdentifiers(child, targets);
				for (const t of targets) bodyBound.add(t);
			}
		}
		for (const child of node.children || []) walkBody(child);
	};

	const body = fnNode.children?.find((c) => c.type === 'block');
	if (body) walkBody(body);

	// a name imported from time and bound a second way (or declared global) is an ordinary binding
	for (const name of timeImported) {
		if (globalNames.has(name) || locals.has(name)) bodyBound.add(name);
	}
	const globalBoundNames = new Set();
	for (const name of bodyBound) {
		if (globalNames.has(name)) {
			globalBoundNames.add(name);
		} else {
			locals.add(name);
		}
	}
	return { locals, globalBoundNames };
}

function steamiInstanceKey(cls, callNode) {
	if (cls === 'Pad') {
		const args = callArgs(callNode);
		const pad = args.length === 1 ? extractPadName(args[0]) : null;
		return pad ? `Pad:${pad}` : 'Pad';
	}
	return cls;
}

// Track genuine STeaMi imports, module-level rebindings, per-class instance
// counts, and function-local shadowing across the whole module (#175).
function analyzeSteamiClasses(p2b) {
	const importedClasses = new Set();
	const shadowedNames = new Set();
	const moduleBindingCounts = new Map();
	// Names the program imports from time or utime: bound name -> name in the module.
	const timeNames = new Map();
	// How many imports from time or utime bind each name, and the names they import: the name is the function of time
	// when no other binding exists, `try: from utime import sleep_ms / except ImportError: from time import sleep_ms`
	// included (steamicc/interfaces#331).
	const timeImportCounts = new Map();
	const timeImportOriginals = new Map();
	const funcScopes = [];
	const validVars = new Map();
	const validInitAssigns = new Set();
	let steamiModuleImported = false;
	let steamiScreenModuleImported = false;

	const countModuleBinding = (name) => {
		if (!name) return;
		moduleBindingCounts.set(name, (moduleBindingCounts.get(name) || 0) + 1);
	};
	const noteTimeImport = (name, original) => {
		timeNames.set(name, original);
		timeImportCounts.set(name, (timeImportCounts.get(name) || 0) + 1);
		if (!timeImportOriginals.has(name)) timeImportOriginals.set(name, new Set());
		timeImportOriginals.get(name).add(original);
	};
	const maybeShadow = (name) => {
		if (name === 'steami' || name === 'steami_screen' || STEAMI_IMPORTABLE_NAMES.has(name)) {
			shadowedNames.add(name);
		}
	};

	const posGte = (a, b) => a.row > b.row || (a.row === b.row && a.column >= b.column);
	const posLte = (a, b) => a.row < b.row || (a.row === b.row && a.column <= b.column);
	const topLevel = p2b?._moduleChildren;
	const isShadowed = (name, node) => {
		if (!node?.start || !node?.end) return false;
		for (const scope of funcScopes) {
			if (posGte(node.start, scope.start) && posLte(node.end, scope.end) && scope.locals.has(name)) {
				return true;
			}
		}
		return false;
	};
	const result = {
		importedClasses,
		steamiModuleImported: false,
		steamiScreenModuleImported: false,
		validVars,
		validInitAssigns,
		isShadowed,
		// True when the module binds the name itself (a function, a variable, an import, a loop variable...).
		isModuleBound: (name) => moduleBindingCounts.has(name),
		moduleBindingCount: (name) => moduleBindingCounts.get(name) || 0,
		timeNames,
		// `from time import *` (or utime) and no other star import that could bind the name (steamicc/interfaces#333)
		timeStarImported: false,
		timeStarName: (name) => result.timeStarImported && TIME_EXPORT_NAMES.has(name) && !moduleBindingCounts.has(name),
		// the name is imported from time or utime only, as the same function every time
		isOnlyTimeImport: (name) => timeImportCounts.has(name) && timeImportCounts.get(name) === (moduleBindingCounts.get(name) || 0)
			&& timeImportOriginals.get(name).size === 1,
		isValidVar: (varName, node) => validVars.has(varName) && !isShadowed(varName, node),
	};
	if (!Array.isArray(topLevel)) return result;

	const collectNestedScopes = (node) => {
		if (!node || typeof node !== 'object') return;
		if (node.type === 'function_definition' || node.type === 'lambda') {
			const { locals, globalBoundNames } = collectFunctionScopeBindings(node);
			if (node.start && node.end) {
				funcScopes.push({ start: node.start, end: node.end, locals });
			}
			for (const g of globalBoundNames) {
				countModuleBinding(g);
				maybeShadow(g);
			}
		}
		for (const child of node.children || []) collectNestedScopes(child);
	};

	const walkModule = (node, isTopLevel = false) => {
		if (!node || typeof node !== 'object') return;
		if (node.type === 'import_statement') {
			for (const child of node.children || []) {
				if (child.type === 'dotted_name') {
					const root = child.text.split('.')[0];
					countModuleBinding(root);
					if (isTopLevel && child.text === 'steami') {
						steamiModuleImported = true;
					} else if (isTopLevel && child.text === 'steami_screen') {
						steamiScreenModuleImported = true;
					} else {
						maybeShadow(root);
					}
				} else if (child.type === 'aliased_import') {
					const alias = child.children?.[child.children.length - 1]?.text;
					countModuleBinding(alias);
					maybeShadow(alias);
				}
			}
			return;
		}
		if (node.type === 'import_from_statement') {
			const hasRelative = node.children?.some((c) => c.type === 'relative_import');
			const dotted = (node.children || []).filter((c) => c.type === 'dotted_name');
			const moduleName = hasRelative ? null : dotted[0]?.text;
			const importedNodes = hasRelative ? dotted : dotted.slice(1);
			const isSteamiMod = isTopLevel && moduleName === 'steami';
			const isSteamiScreenMod = isTopLevel && moduleName === 'steami_screen';
			const isTimeMod = isTopLevel && (moduleName === 'time' || moduleName === 'utime');
			for (const child of node.children || []) {
				if (child.type === 'wildcard_import') {
					if (isSteamiMod) {
						for (const cls of STEAMI_IMPORTABLE_NAMES) importedClasses.add(cls);
					} else if (isSteamiScreenMod) {
						importedClasses.add('Screen');
					}
				} else if (child.type === 'aliased_import') {
					const alias = child.children?.[child.children.length - 1]?.text;
					countModuleBinding(alias);
					maybeShadow(alias);
					const original = child.children?.find((c) => c.type === 'dotted_name')?.text;
					if (isTimeMod && alias && original) noteTimeImport(alias, original);
				}
			}
			for (const imp of importedNodes) {
				const name = imp.text;
				countModuleBinding(name);
				if (isTimeMod) noteTimeImport(name, name);
				if (isSteamiMod && STEAMI_IMPORTABLE_NAMES.has(name)) {
					importedClasses.add(name);
				} else if (isSteamiScreenMod && name === 'Screen') {
					importedClasses.add('Screen');
				} else {
					maybeShadow(name);
				}
			}
			return;
		}
		if (node.type === 'function_definition') {
			const name = node.children?.find((c) => c.type === 'identifier')?.text;
			if (name) {
				countModuleBinding(name);
				maybeShadow(name);
			}
			collectNestedScopes(node);
			return;
		}
		if (node.type === 'lambda') {
			collectNestedScopes(node);
			return;
		}
		if (node.type === 'class_definition') {
			const name = node.children?.find((c) => c.type === 'identifier')?.text;
			if (name) {
				countModuleBinding(name);
				maybeShadow(name);
			}
			for (const child of node.children || []) collectNestedScopes(child);
			return;
		}
		if (node.type === 'assignment' || node.type === 'augmented_assignment' || node.type === 'named_expression') {
			const targets = [];
			getTargetIdentifiers(node.children?.[0], targets);
			for (const t of targets) {
				countModuleBinding(t);
				maybeShadow(t);
			}
		} else if (node.type === 'for_statement' || node.type === 'for_in_clause') {
			const forIdx = node.children?.findIndex((c) => c.type === 'for');
			if (forIdx >= 0) {
				const targets = [];
				getTargetIdentifiers(node.children[forIdx + 1], targets);
				for (const t of targets) {
					countModuleBinding(t);
					maybeShadow(t);
				}
			}
		} else if (node.type === 'as_pattern') {
			const target = node.children?.find((c) => c.type === 'as_pattern_target');
			const targets = [];
			getTargetIdentifiers(target, targets);
			for (const t of targets) {
				countModuleBinding(t);
				maybeShadow(t);
			}
		} else if (node.type === 'except_clause') {
			const asIdx = node.children?.findIndex((c) => c.type === 'as');
			if (asIdx >= 0) {
				const targets = [];
				getTargetIdentifiers(node.children[asIdx + 1], targets);
				for (const t of targets) {
					countModuleBinding(t);
					maybeShadow(t);
				}
			}
		} else if (node.type === 'delete_statement') {
			for (const child of (node.children || []).slice(1)) {
				const targets = [];
				getTargetIdentifiers(child, targets);
				for (const t of targets) {
					countModuleBinding(t);
					maybeShadow(t);
				}
			}
		}
		// The body of an `if`, `try`, `with`, `for` or `while` of the module is
		// still the module: an import there is a module import, as in the
		// normalizer (`try: from steami import Radio`, #188).
		const childTopLevel = isTopLevel && MODULE_SCOPE_COMPOUNDS.has(node.type);
		for (const child of node.children || []) walkModule(child, childTopLevel);
	};

	// A name bound in any class body (even in a function) is a class attribute,
	// and the module's object before it; a name written in a `match` pattern may
	// capture it. Both count as a rebinding, as in the normalizer (#188). They
	// do not hide a STeaMi class or function.
	const countTargets = (targetNode) => {
		const targets = [];
		getTargetIdentifiers(targetNode, targets);
		for (const t of targets) countModuleBinding(t);
	};
	const countClassBody = (node) => {
		if (!node || typeof node !== 'object') return;
		if (node.type === 'function_definition' || node.type === 'class_definition') {
			countModuleBinding(node.children?.find((c) => c.type === 'identifier')?.text);
			return;
		}
		if (node.type === 'lambda') return;
		if (node.type === 'import_statement' || node.type === 'import_from_statement') {
			const hasRelative = node.children?.some((c) => c.type === 'relative_import');
			const dotted = (node.children || []).filter((c) => c.type === 'dotted_name');
			const importedNodes = node.type === 'import_statement' || hasRelative ? dotted : dotted.slice(1);
			for (const imp of importedNodes) countModuleBinding(imp.text.split('.')[0]);
			for (const child of node.children || []) {
				if (child.type === 'aliased_import') countModuleBinding(child.children?.[child.children.length - 1]?.text);
			}
			return;
		}
		if (node.type === 'assignment' || node.type === 'augmented_assignment' || node.type === 'named_expression') {
			countTargets(node.children?.[0]);
		} else if (node.type === 'for_statement' || node.type === 'for_in_clause') {
			const forIdx = node.children?.findIndex((c) => c.type === 'for');
			if (forIdx >= 0) countTargets(node.children[forIdx + 1]);
		} else if (node.type === 'as_pattern') {
			countTargets(node.children?.find((c) => c.type === 'as_pattern_target'));
		} else if (node.type === 'except_clause') {
			const asIdx = node.children?.findIndex((c) => c.type === 'as');
			if (asIdx >= 0) countTargets(node.children[asIdx + 1]);
		} else if (node.type === 'delete_statement') {
			for (const child of (node.children || []).slice(1)) countTargets(child);
		}
		for (const child of node.children || []) countClassBody(child);
	};
	const countIdentifiers = (node) => {
		if (!node || typeof node !== 'object') return;
		if (node.type === 'identifier') countModuleBinding(node.text);
		for (const child of node.children || []) countIdentifiers(child);
	};
	const countClassAndMatchBindings = (node) => {
		if (!node || typeof node !== 'object') return;
		if (node.type === 'class_definition') {
			for (const child of node.children || []) {
				if (child.type !== 'identifier') countClassBody(child);
			}
		} else if (node.type === 'case_clause') {
			for (const child of node.children || []) {
				if (child.type === 'case_pattern') countIdentifiers(child);
			}
		}
		for (const child of node.children || []) countClassAndMatchBindings(child);
	};

	for (const stmt of topLevel) walkModule(stmt, true);
	for (const stmt of topLevel) countClassAndMatchBindings(stmt);

	// The star imports of the program, wherever they are: the ones of steami and steami_screen export no time name.
	const starModules = [];
	const collectStarImports = (node) => {
		if (!node || typeof node !== 'object') return;
		if (node.type === 'import_from_statement' && node.children?.some((c) => c.type === 'wildcard_import')) {
			const relative = node.children.some((c) => c.type === 'relative_import');
			starModules.push(relative ? '.' : (node.children.find((c) => c.type === 'dotted_name')?.text ?? '.'));
		}
		for (const child of node.children || []) collectStarImports(child);
	};
	for (const stmt of topLevel) collectStarImports(stmt);
	result.timeStarImported = starModules.some((m) => m === 'time' || m === 'utime')
		&& starModules.every((m) => ['time', 'utime', 'steami', 'steami_screen'].includes(m));
	result.otherStarImported = starModules.some((m) => !['time', 'utime', 'steami', 'steami_screen'].includes(m));

	for (const name of shadowedNames) importedClasses.delete(name);
	if (shadowedNames.has('steami')) steamiModuleImported = false;
	if (shadowedNames.has('steami_screen')) steamiScreenModuleImported = false;
	result.steamiModuleImported = steamiModuleImported;
	result.steamiScreenModuleImported = steamiScreenModuleImported;

	// A constructor call under a name that a function hides still counts as
	// one more object, as in the normalizer (#188): only top-level assignments
	// create the block object, and there no function hides the class.
	const matchSteamiCtor = (callNode) => {
		if (!callNode || callNode.type !== 'call') return null;
		const callee = callNode.children?.[0];
		if (callee?.type === 'identifier' && STEAMI_ALL_CLASSES.has(callee.text) && importedClasses.has(callee.text)) {
			return callee.text;
		}
		if (callee?.type === 'attribute' && callee.children?.length >= 3 && callee.children[0]?.type === 'identifier') {
			const mod = callee.children[0].text;
			const attr = callee.children[2].text;
			if (mod === 'steami' && steamiModuleImported && STEAMI_ALL_CLASSES.has(attr)) return attr;
			if (mod === 'steami_screen' && steamiScreenModuleImported && attr === 'Screen') return 'Screen';
		}
		return null;
	};

	const ctorCounts = new Map();
	const countCtors = (node) => {
		if (!node || typeof node !== 'object') return;
		if (node.type === 'call') {
			const cls = matchSteamiCtor(node);
			if (cls) {
				const key = steamiInstanceKey(cls, node);
				ctorCounts.set(key, (ctorCounts.get(key) || 0) + 1);
			}
		}
		for (const child of node.children || []) countCtors(child);
	};
	for (const stmt of topLevel) countCtors(stmt);

	for (const stmt of topLevel) {
		if (stmt.type !== 'expression_statement' || stmt.children?.length !== 1) continue;
		const assign = stmt.children[0];
		if (assign.type !== 'assignment' || assign.children?.length !== 3) continue;
		const [lhs, eq, rhs] = assign.children;
		if (lhs.type !== 'identifier' || eq.type !== '=' || rhs.type !== 'call') continue;
		const cls = matchSteamiCtor(rhs);
		if (!cls) continue;
		const key = steamiInstanceKey(cls, rhs);
		if (ctorCounts.get(key) !== 1 || (cls === 'Pad' && ctorCounts.has('Pad'))) continue;
		if (moduleBindingCounts.get(lhs.text) !== 1) continue;
		if (TRIPLE_READ_CLASSES.has(cls) && callArgs(rhs).length > 0) continue;
		if (cls === 'Screen' && utils.rmSpaces(rhs.children?.[0]?.text || '') === 'steami_screen.Screen' && screenModuleUsedElsewhere()) {
			continue;
		}
		validInitAssigns.add(assign);
		validVars.set(lhs.text, cls);
	}

	return result;
}

function getSteamiClassAnalysis(p2b) {
	const state = getSteamiState();
	if (!state) return null;
	if (!state.steamiClassAnalysis) {
		state.steamiClassAnalysis = analyzeSteamiClasses(p2b);
	}
	return state.steamiClassAnalysis;
}

function getThreeAxisAnalysis(p2b) {
	const state = getSteamiState();
	if (!state) return null;
	if (!state.threeAxisAnalysis) {
		state.threeAxisAnalysis = analyzeThreeAxisSensors(p2b);
	}
	return state.threeAxisAnalysis;
}

function normalizeClassName(className) {
	if (!className) return null;
	if (className.startsWith('steami.')) return className.slice('steami.'.length);
	if (className.startsWith('steami_screen.')) return className.slice('steami_screen.'.length);
	return className;
}

// `contextNode` is the AST node where `identifier` is read: a function or a
// lambda may hide the STeaMi object there (#175). Without a node the scope is
// unknown and the object stays code (#188).
function steamiClassInfo(identifier, contextNode) {
	if (!identifier || typeof identifier !== 'string' || !contextNode) return null;
	const info = utils.python2Blocks?._classes?.[identifier];
	if (!info) return null;
	const analysis = getSteamiClassAnalysis(utils.python2Blocks);
	if (analysis && !analysis.isValidVar(identifier, contextNode)) return null;
	if (info.className === 'steami_screen.Screen' && screenModuleUsedElsewhere()) return null;
	return { ...info, shortName: normalizeClassName(info.className) };
}

// The blocks name their screen instance `steami_screen`, like the module: a
// program that uses the module for more than `steami_screen.Screen(...)` keeps
// that screen raw, or the instance would shadow the module (or the reverse).
function screenModuleUsedElsewhere() {
	const state = getSteamiState();
	if (!state) return false;
	if (state.screenModuleUsedElsewhere === undefined) {
		let used = false;
		const walk = (node, parent) => {
			if (used || !node || typeof node !== 'object') return;
			if (node.type === 'import_statement' || node.type === 'import_from_statement') return;
			if (node.type === 'identifier' && node.text === 'steami_screen') {
				used = !(parent?.type === 'attribute' && parent.children?.[0] === node && parent.children?.[2]?.text === 'Screen');
				return;
			}
			for (const child of node.children || []) walk(child, node);
		};
		for (const stmt of utils.python2Blocks?._moduleChildren || []) walk(stmt, null);
		state.screenModuleUsedElsewhere = used;
	}
	return state.screenModuleUsedElsewhere;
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
			consumedMathNames: new Set(),
		};
		p2b.interface_specific_end.steamiCleanup = () => cleanupSteamiBoilerplate(p2b);
		p2b.interface_specific_end.steamiTrailingStatements = () => absorbTrailingStatements(p2b);
	}
	return p2b._steamiState;
}

// Blocks that write a statement of their own after their call: the graph block
// its `utime.sleep_ms(50)`, the line, text and pixel blocks a `show()`. In the
// program, that statement right after the call is theirs: as a block of its
// own it would be written twice (steamicc/interfaces#124).
const showBlock = (next) => next.type === 'display_steami_refreshScreen';
const STEAMI_TRAILING_STATEMENTS = {
	communication_graphSerialWrite: (next) => next.type === 'io_pause' && next.getFieldValue('UNIT') === 'MILLI'
		&& next.getInputTargetBlock('TIME')?.type === 'math_number'
		&& Number(next.getInputTargetBlock('TIME').getFieldValue('NUM')) === 50,
	display_steami_drawOledLine: showBlock,
	display_steami_addOledText: showBlock,
	display_steami_setOledPixel: showBlock,
};

function absorbTrailingStatements(p2b) {
	const ws = p2b.workspace;
	if (!ws) return;
	const absorbed = [];
	for (const block of ws.getAllBlocks(false)) {
		const isTrailing = STEAMI_TRAILING_STATEMENTS[block.type];
		const next = block.getNextBlock();
		if (isTrailing && next && block.isEnabled() && next.isEnabled() && isTrailing(next)) absorbed.push(next);
	}
	for (const block of absorbed) block.dispose(true);
	if (absorbed.length && p2b.codeManager) p2b.codeManager.setXml();
}

// The graph block comes from the generic print conversion: start the STeaMi
// pass there too, so that its pause is absorbed in a program without sensor.
wrapPrototype('serial_graph', function () {
	getSteamiState();
	return null;
});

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
	'Gesture', 'Buttons', 'Microphone', 'Screen', 'Led', 'UsbFile', 'Pad', 'Radio',
	'PAD_P24', 'PAD_P25', 'PAD_P28', 'PAD_P29', 'Steami', 'Function', 'Chip', 'Status', 'tone', 'no_tone', 'key_from_text',
	'BLACK', 'WHITE', 'RED', 'GREEN', 'BLUE', 'YELLOW', 'CYAN', 'MAGENTA', 'ORANGE',
	'GRAY', 'LIGHT', 'DARK', 'GRID_DARK', '*',
]);

const TIME_EXPORT_NAMES = new Set(['sleep', 'sleep_ms', 'sleep_us', 'ticks_ms', 'ticks_diff']);

// Classes whose blocks create the instance `steami_<class>` (steamiInstance in
// constants/generators/functions.js) with no argument.
const STEAMI_BLOCK_INSTANCE_CLASSES = new Set([
	'Accelerometer', 'Battery', 'Buttons', 'Color', 'Compass', 'Distance', 'Gesture', 'Gyroscope', 'Humidity',
	'Led', 'Light', 'Magnetometer', 'Microphone', 'Pressure', 'Proximity', 'Radio', 'Screen', 'Temperature',
	'UsbFile',
]);

function escapeRegExp(text) {
	return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// `from <module> import A, B as C`, also in parentheses over several lines with a
// trailing comma: {module, names: [{name, bound, text}]} (`bound` is the name the
// program uses), or null for another statement or one of another module.
function parseFromImport(code, modules) {
	const match = code.replace(/#[^\n]*/g, '').match(/^from\s+([A-Za-z_][\w.]*)\s+import\s+([\s\S]+)$/);
	if (!match || !modules.includes(match[1])) return null;
	let list = match[2].trim();
	if (list.startsWith('(')) {
		if (!list.endsWith(')')) return null;
		list = list.slice(1, -1);
	}
	const names = [];
	for (const part of list.split(',')) {
		const text = part.trim().replace(/\s+/g, ' ');
		if (!text) continue;
		const name = text.match(/^([A-Za-z_]\w*|\*)(?: as ([A-Za-z_]\w*))?$/);
		if (!name) return null;
		names.push({ name: name[1], bound: name[2] || name[1], text });
	}
	return names.length ? { module: match[1], names } : null;
}

function cleanupSteamiBoilerplate(p2b) {
	const state = p2b._steamiState;
	const ws = p2b.workspace;
	if (!state || !ws) return;

	const initAssignRe = /^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(?:steami\.|steami_screen\.)?([A-Za-z_][A-Za-z0-9_]*)\s*\(/;
	const zeroArgInitRe = /^[A-Za-z_][A-Za-z0-9_]*\s*=\s*(?:steami\.)?[A-Za-z_][A-Za-z0-9_]*\s*\(\s*\)$/;
	const beginCallRe = /^([A-Za-z_][A-Za-z0-9_]*)\.begin\s*\(\s*\)$/;
	const steamiImport = (code) => parseFromImport(code, ['steami', 'steami_screen']);
	const timeImport = (code) => parseFromImport(code, ['time', 'utime']);
	const machineImport = (code) => parseFromImport(code, ['machine']);
	const mathImport = (code) => parseFromImport(code, ['math', 'random']);
	// the objects that the blocks write again themselves (a servo, an analog input...), and their imports
	const objectClasses = new Set([...(state.blockObjects?.values() || [])].flatMap(({ module, className }) =>
		(module === 'machine' ? [className, 'Pin'] : [className])));
	const isBlockObject = (code) => [...(state.blockObjects || [])].some(([name, { className }]) =>
		new RegExp(`^${name}\\s*=\\s*${className}\\s*\\(`).test(code));
	const objectImport = (code) => {
		const parsed = parseFromImport(code, ['jacdac', 'machine']);
		return parsed?.names.some(({ name, bound }) => name === bound && objectClasses.has(name)) ? parsed : null;
	};
	const isSteamiBoilerplate = (code) => {
		const m = code.match(initAssignRe);
		if (m && STEAMI_EXPORT_NAMES.has(m[2]) && state.consumedInstances.has(m[1])) return true;
		const bm = code.match(beginCallRe);
		if (bm && state.consumedInstances.has(bm[1])) return true;
		if (code === 'import steami' || code === 'import steami_screen' || steamiImport(code)) return true;
		if (code === 'import time' || code === 'import utime' || timeImport(code)) return true;
		// the import of `Pin` the pin blocks write themselves: not a use of the name
		if (state.consumedPinImport && machineImport(code)?.names.some((n) => n.name === 'Pin')) return true;
		if (state.consumedMathNames.size && mathImport(code)) return true;
		if (isBlockObject(code) || objectImport(code)) return true;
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
		const re = new RegExp(`\\b${escapeRegExp(varName)}\\b`);
		return variableReferences.has(varName) || rawCodeFragments.some((frag) => re.test(frag));
	};
	// `from steami import *` binds names that raw code may use with no trace of
	// the import: keep it while any untranslated code or reference remains.
	const starImportUnused = () => rawCodeFragments.length === 0 && remainingClasses.size === 0
		&& ![...STEAMI_EXPORT_NAMES].some((n) => variableReferences.has(n));
	const importedNameUnused = ({ name, bound }) => (name === '*' ? starImportUnused()
		: STEAMI_EXPORT_NAMES.has(name) && !remainingClasses.has(name) && !otherReferences(bound));
	const timeNameUnused = ({ name, bound }) => TIME_EXPORT_NAMES.has(name) && !otherReferences(bound);

	// The instances the blocks create (`steami_screen = Screen()`...): an alias to
	// one the blocks do not create would raise NameError (steamicc/interfaces#99).
	let generatedCode = null;
	const blocksCreate = (instance) => {
		if (generatedCode === null) {
			try {
				generatedCode = Blockly.Python.workspaceToCode(ws);
			} catch (e) {
				generatedCode = '';
			}
		}
		return new RegExp(`^${escapeRegExp(instance)} = `, 'm').test(generatedCode);
	};

	const toRemove = [];
	const toRewrite = new Map();
	const remainingClasses = new Set();
	const aliasedScreens = new Set();
	const rawBlocks = ws.getAllBlocks(false).filter((block) => block.type === 'untranslatable_block')
		.map((block) => ({ block, code: (block.getFieldValue('CODE') || '').trim() }));
	for (const { block, code } of rawBlocks) {
		const initMatch = code.match(initAssignRe);
		if (!initMatch || !STEAMI_EXPORT_NAMES.has(initMatch[2])) continue;
		const [, varName, clsName] = initMatch;
		if (!state.consumedInstances.has(varName)) {
			remainingClasses.add(clsName);
		} else if (!otherReferences(varName)) {
			toRemove.push(block);
		} else if (STEAMI_BLOCK_INSTANCE_CLASSES.has(clsName) && zeroArgInitRe.test(code)
			&& (block.getSurroundParent()?.type ?? 'on_start') === 'on_start'
			&& blocksCreate(`steami_${clsName.toLowerCase()}`)) {
			// Blocks use the instance (`steami_screen`, `steami_temperature`...) and
			// raw code the program's variable: the variable names the instance of the
			// blocks, so there is one screen or sensor, begun once (steamicc/interfaces#73).
			toRewrite.set(block, `${varName} = steami_${clsName.toLowerCase()}`);
			if (clsName === 'Screen') aliasedScreens.add(varName);
		} else {
			remainingClasses.add(clsName);
		}
	}
	for (const { block, code } of rawBlocks) {
		const beginMatch = code.match(beginCallRe);
		if (!beginMatch) continue;
		const [, varName] = beginMatch;
		// the blocks begin their screen in its init
		if (state.consumedInstances.has(varName) && (!otherReferences(varName) || aliasedScreens.has(varName))) {
			toRemove.push(block);
		}
	}

	// Keep a name while raw code still uses it (e.g. a static Steami.last_error()
	// call or a colour in a raw drawing call), not only when an init remains; the
	// blocks import the names they use themselves.
	const pruneImport = (block, parsed, unused) => {
		if (parsed.names.some((n) => n.name === '*')) {
			if (parsed.names.every(unused)) toRemove.push(block);
			return;
		}
		const kept = parsed.names.filter((n) => !unused(n));
		if (kept.length === 0) {
			toRemove.push(block);
		} else if (kept.length < parsed.names.length || (block.getFieldValue('CODE') || '').includes('\n')) {
			toRewrite.set(block, `from ${parsed.module} import ${kept.map((n) => n.text).join(', ')}`);
		}
	};
	for (const { block, code } of rawBlocks) {
		if (toRemove.includes(block)) continue;
		if (isBlockObject(code)) {
			toRemove.push(block);
			continue;
		}
		const fromObjects = objectImport(code);
		if (fromObjects) {
			pruneImport(block, fromObjects, ({ name, bound }) => name === bound && !otherReferences(name)
				&& (objectClasses.has(name) || (name === 'Pin' && state.consumedPinImport)));
			continue;
		}
		const moduleImport = code.match(/^import\s+(steami|steami_screen)$/)?.[1];
		if (moduleImport && state.consumedSteamiModule && remainingClasses.size === 0
			&& !otherReferences(moduleImport)) {
			toRemove.push(block);
			continue;
		}
		const fromSteami = steamiImport(code);
		if (fromSteami && state.consumedSteamiModule) {
			pruneImport(block, fromSteami, importedNameUnused);
			continue;
		}
		// Untranslated code (a lambda, a call kept raw) may still use the module or
		// a name imported from it: removing the import would raise NameError.
		if ((code === 'import time' || code === 'import utime') && state.consumedTimeImport) {
			if (!otherReferences(code.slice('import '.length))) {
				toRemove.push(block);
				continue;
			}
		}
		const fromTime = timeImport(code);
		if (fromTime && state.consumedTimeImport) {
			pruneImport(block, fromTime, timeNameUnused);
		}
		// the blocks import math and random themselves
		const fromMath = mathImport(code);
		if (fromMath && state.consumedMathNames.size) {
			pruneImport(block, fromMath, ({ bound }) => state.consumedMathNames.has(bound) && !otherReferences(bound));
		}
		// `from machine import Pin`: the pin blocks import it again, other names stay
		const fromMachine = machineImport(code);
		if (fromMachine && state.consumedPinImport) {
			pruneImport(block, fromMachine, ({ name, bound }) => name === 'Pin' && bound === 'Pin' && !otherReferences('Pin'));
		}
	}

	for (const block of toRemove) {
		toRewrite.delete(block);
		block.dispose(true);
	}
	for (const [block, code] of toRewrite) {
		block.setFieldValue(code, 'CODE');
	}
	if ((toRemove.length || toRewrite.size) && p2b.codeManager) {
		p2b.codeManager.setXml();
	}
}

// An override of a Python2Blocks method that cannot be installed is reported:
// the shared translation would otherwise stay in place without a word.
function warnMissingOverride(method) {
	console.warn(`STeaMi code-to-blocks: window.Python2Blocks.${method} is missing, the STeaMi override is not installed`);
}

// Track the active call AST node so STeaMi handlers can check lexical
// shadowing inside enclosing functions (#175).
{
	const p2b = window.Python2Blocks;
	const generic = p2b?.determineCallExpressionBlockType;
	if (typeof generic !== 'function') warnMissingOverride('determineCallExpressionBlockType');
	if (typeof generic === 'function' && !generic.steamiCallScope) {
		const scopedCall = function (node, parent = null) {
			const prev = currentCallNode;
			currentCallNode = node;
			try {
				return generic.call(this, node, parent);
			} finally {
				currentCallNode = prev;
			}
		};
		scopedCall.steamiCallScope = true;
		p2b.determineCallExpressionBlockType = scopedCall;
	}
}

// The method of an object, cut from its object by the shared conversion. `led.off()` is cut into `led.` and a second
// call `off()`, which is read as a call of a bare name: a function of the program (`def off():`), but also a block
// that takes the name of a method (`foo.sleep(1)` gave `foo.` then the pause block with its argument lost, and the load
// failed: the rest of the program disappeared; `sleep_ms`, `t.sleep` after `import time as t` did the same). A method
// is never a bare call: it is converted without the functions of the program, the blocks of its name and the rules of
// the call interceptors, which read the name of a bare call: the generic call block, as for any other method
// (steamicc/interfaces#343).
// The blocks that stand for a bare name (`print`, `list`) or for a statement of the language, and whose translation does
// not look at the object of the call: `foo.print(1)` was written `print(1)`, and `foo.list(1)` lost its argument. A
// method of this name is never their block. A test goes over every block name (steamicc/interfaces#343).
const BARE_ONLY_BLOCKS = new Set(['print', 'print_with_separator', 'list', 'raise_statement', 'define_pin', 'steami_class_init',
	'round', 'str', 'int', 'float', 'bool', 'long', 'type', 'len', 'map', 'sqrt', 'atan2', 'M_SQRT1_2', 'Exception', 'exception_type',
	'color_picker', 'HIGH_STATE_BOOL', 'LOW_STATE_BOOL', 'lists_getIndex', 'text_charAt', 'text_reverse', 'text_join_simple',
	'random_letter', 'math_mean', 'math_median', 'math_modes', 'math_isPrime', 'math_RSA_generate_keys', 'math_RSA_cipher_message',
	'math_RSA_decipher_message']);
{
	const p2b = window.Python2Blocks;
	const generic = p2b?.determineCallExpressionBlockType;
	if (typeof generic === 'function' && !generic.steamiMethodNames) {
		const methodCall = function (node, ...rest) {
			const cut = node?.children?.some((child) => child.type === 'nestedFieldExpression');
			const callee = node?.children?.[0];
			const method = cut ? node.children.find((child) => child.type === 'identifier')?.text
				: callee?.type === 'attribute' && callee.children?.[0]?.type !== 'attribute'
					? callee.children?.[callee.children.length - 1]?.text : null;
			if (!method || (!cut && !BARE_ONLY_BLOCKS.has(method))) return generic.call(this, node, ...rest);
			const functions = this._functions;
			const interceptors = utils.callInterceptors;
			const hadBlock = Object.hasOwn(utils.prototypeBlocks, method);
			const block = utils.prototypeBlocks[method];
			if (cut) {
				if (functions) this._functions = {};
				utils.callInterceptors = [];
			}
			if (hadBlock) delete utils.prototypeBlocks[method];
			try {
				return generic.call(this, node, ...rest);
			} finally {
				if (hadBlock) utils.prototypeBlocks[method] = block;
				if (cut) {
					utils.callInterceptors = interceptors;
					if (functions) this._functions = functions;
				}
			}
		};
		methodCall.steamiMethodNames = true;
		p2b.determineCallExpressionBlockType = methodCall;
	}
}

// A call of a function that the program defines is the call of that function, whatever its name: `def sqrt(a)` with
// `sqrt(4)` was read as the square root block (`math.sqrt(4)`). The block of a function of the same name is set aside
// for this call; the functions that the blocks write themselves (`vittaFunctions`) keep their block.
{
	const p2b = window.Python2Blocks;
	const generic = p2b?.determineCallExpressionBlockType;
	if (typeof generic === 'function' && !generic.steamiProgramFunctions) {
		const programFunction = function (node, ...rest) {
			const callee = node?.children?.[0];
			const name = callee?.type === 'identifier' ? callee.text : null;
			if (!name || !Object.hasOwn(utils.prototypeBlocks, name) || !this._functions || !Object.hasOwn(this._functions, name)
				|| this.vittaFunctions?.has(name)) return generic.call(this, node, ...rest);
			const block = utils.prototypeBlocks[name];
			delete utils.prototypeBlocks[name];
			try {
				return generic.call(this, node, ...rest);
			} finally {
				utils.prototypeBlocks[name] = block;
			}
		};
		programFunction.steamiProgramFunctions = true;
		p2b.determineCallExpressionBlockType = programFunction;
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

/**
 * The blocks this converter builds are described with the names of the blocks of the previous STeaMi editor. They are
 * given the names and shapes of the blocks of the beta here, with the table that opens the old projects
 * (STEAMI_PROJECT_BLOCKS, constants/blocks/steamiProjects.js): type, fields and inputs; the inputs that the old block
 * did not have (a colour, a delay, a threshold...) get the default that the library uses, so that the Python written
 * by the block is the one that was converted. A block that is not in the table already has its name in the beta.
 */
const STEAMI_BETA_INPUT = 'steami_beta_input';

utils.prototypeBlocks[STEAMI_BETA_INPUT] = function (text) {
	const [type, field, value] = JSON.parse(text);
	return {
		type,
		fields: { [field]: value },
		values: {},
		mutations: null,
		statementsNode: null,
		statement: null,
	};
};

function betaInputNode([type, field, value]) {
	return type === 'math_number'
		? numNode(value)
		: { type: 'bypass', block: STEAMI_BETA_INPUT, text: JSON.stringify([type, field, value]), children: [] };
}

// The default colour of the drawings of the beta: its generators write nothing for it.
const whiteColourNode = () => betaInputNode(['colour_picker', 'COLOUR', '#ffffff']);

function betaBlock(type, fields, statementsNode) {
	// no fallback to the old names: the conversion would write blocks that do not exist, without any error
	if (typeof STEAMI_PROJECT_BLOCKS === 'undefined') {
		throw new Error('STEAMI_PROJECT_BLOCKS is not defined: load constants/blocks/steamiProjects.js before code2Blocks/ast_steami.js');
	}
	const table = STEAMI_PROJECT_BLOCKS;
	const present = Object.fromEntries(Object.entries(statementsNode || {}).map(([name, node]) => [name, node?.text ?? '']));
	const change = Object.hasOwn(table, type) ? table[type]({ ...fields }, present) : null;
	if (!change) return { type, fields, statementsNode };
	let newFields = change.fields ? { ...change.fields } : { ...fields };
	let inputs = { ...statementsNode };
	// a field here, an input in the old block
	for (const name of Object.keys(change.fields || {})) delete inputs[name];
	const rename = (names) => Object.fromEntries(Object.entries(names).map(([name, value]) => [change.rename?.[name] ?? name, value]));
	newFields = rename(newFields);
	inputs = rename(inputs);
	for (const [name, content] of Object.entries(change.inputs || {})) {
		if (name in inputs) continue;
		inputs = {
			[name]: betaInputNode(typeof content === 'string' ? ['colour_picker', 'COLOUR', STEAMI_PROJECT_COLOURS[content]] : content),
			...inputs,
		};
	}
	return { type: change.type, fields: newFields, statementsNode: inputs };
}

function makeBlock(oldType, oldFields = {}, oldStatementsNode = null) {
	const { type, fields, statementsNode } = betaBlock(oldType, oldFields, oldStatementsNode);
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

// Binds the arguments of a call to the parameters its block can express: `params`
// in the order of the library signature, `required` of them mandatory, plus
// keyword-only `keywords`. Any other argument (a colour, a scale, a splat...)
// returns null so the call stays raw instead of being silently dropped.
function bindArgs(statementsNode, params, { required = params.length, keywords = [] } = {}) {
	const args = statementsNode || [];
	if (args.some((a) => a.type === 'list_splat' || a.type === 'dictionary_splat')) return null;
	const { positional, kwargs } = splitArgs(args);
	if (positional.length > params.length) return null;
	const bound = {};
	positional.forEach((node, index) => {
		bound[params[index]] = node;
	});
	for (const [name, node] of Object.entries(kwargs)) {
		if (bound[name] || (!params.includes(name) && !keywords.includes(name))) return null;
		bound[name] = node;
	}
	return params.slice(0, required).every((name) => bound[name]) ? bound : null;
}

// utils.getArgumentList only keeps some argument kinds: a splat, a lambda or
// `a or b` never reaches the handlers. The kept list carries its source nodes
// (non-enumerable), so that a handler can see every argument of its call.
const keepArgumentKinds = utils.getArgumentList;
utils.getArgumentList = function (nodes, ...rest) {
	const kept = keepArgumentKinds.call(this, nodes, ...rest);
	if (Array.isArray(kept) && Array.isArray(nodes)) Object.defineProperty(kept, 'sourceNodes', { value: nodes });
	return kept;
};

// Every argument of the call whose kept arguments are `statementsNode`.
function allCallArgs(statementsNode) {
	const source = statementsNode?.sourceNodes;
	return source ? source.filter((c) => !['(', ')', ',', 'comment'].includes(c.type)) : statementsNode || [];
}

function lostArguments(statementsNode) {
	return allCallArgs(statementsNode).length !== (statementsNode || []).length;
}

// A call that lost arguments, kept as code: the generic call blocks would drop
// them too. At statement level the core keeps the statement's own text.
function rawCall(callee, statementsNode) {
	const code = `${callee}(${allCallArgs(statementsNode).map((a) => a.text).join(', ')})`;
	return utils.python2Blocks.untranslatableExpression({ type: 'call', text: code });
}

// Screen colours the blocks can express: black and white, written as the
// generators do (RGB tuples) or as the library constants.
function screenBlackOrWhite(node) {
	const n = unwrapParens(node);
	if (!n) return null;
	if (n.type === 'identifier' || n.type === 'attribute') {
		const suffix = (n.text || '').split('.').pop();
		return suffix === 'WHITE' || suffix === 'BLACK' ? suffix : null;
	}
	if (n.type === 'integer') return n.text === '0' ? 'BLACK' : null;
	const elems = tupleElements(n);
	if (elems?.length === 3) {
		if (elems.every((e) => e.text === '0')) return 'BLACK';
		if (elems.every((e) => e.text === '255')) return 'WHITE';
	}
	return null;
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

// The statement that follows a call statement, in its own block of code (the program, a loop body...).
const NEXT_STATEMENTS = new WeakMap();
function nextStatementOf(callNode) {
	const top = utils.python2Blocks?._moduleChildren;
	if (!Array.isArray(top) || !callNode) return null;
	if (!NEXT_STATEMENTS.has(top)) {
		const next = new Map();
		const walk = (node) => {
			const children = node?.children;
			if (!Array.isArray(children)) return;
			const statements = children.filter((child) => child?.type !== 'comment');
			statements.forEach((child, i) => {
				if (child?.type === 'expression_statement' && child.children?.[0]?.type === 'call' && statements[i + 1]) {
					next.set(child.children[0], statements[i + 1]);
				}
			});
			children.forEach(walk);
		};
		walk({ children: top });
		NEXT_STATEMENTS.set(top, next);
	}
	return NEXT_STATEMENTS.get(top).get(callNode) || null;
}

// Whether the call statement is followed by `screen.show()`: the blocks that draw and show at once take it over.
function followedByShow(callNode, identifier) {
	const next = nextStatementOf(callNode);
	return next?.type === 'expression_statement' && next.text?.trim() === `${identifier}.show()`;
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

// Pixel colour as the STATE of the black-and-white pixel block, or null when the
// colour has no block (the call then stays raw).
function unwrapPixelState(node) {
	if (!node) return boolNode(true); // library default: WHITE
	const n = unwrapParens(node);
	// ((255, 255, 255) if (state) else (0, 0, 0)), as the block generates it
	if (n && n.type === 'conditional_expression') {
		const parts = n.children.filter((c) => c.type !== 'if' && c.type !== 'else');
		if (parts.length === 3 && screenBlackOrWhite(parts[0]) === 'WHITE' && screenBlackOrWhite(parts[2]) === 'BLACK') {
			return unwrapParens(parts[1]);
		}
		return null;
	}
	const color = screenBlackOrWhite(n);
	return color ? boolNode(color === 'WHITE') : null;
}

// Text of a plain string literal (no prefix, no escape sequence), else null.
function plainStringValue(node) {
	const n = unwrapParens(node);
	if (!n || n.type !== 'string') return null;
	const parts = n.children || [];
	if (!parts.every((c) => ['string_start', 'string_content', 'string_end'].includes(c.type))) return null;
	if (!/^("|'|"""|''')$/.test(parts[0]?.text || '')) return null;
	const text = parts.filter((c) => c.type === 'string_content').map((c) => c.text).join('');
	return text.includes('\\') ? null : text;
}

// The text of the subtitle block, without its str(). The str() of a call is
// kept (« convertir en texte »): the call may give a number, which the text
// input of the block refuses (steamicc/interfaces#158).
function subtitleLines(node) {
	const text = unwrapStr(node);
	return text !== node && unwrapParens(text)?.type === 'call' ? keepTextOfCall(node) : text;
}

// TEXT input of the subtitle block, or null when the lines cannot be
// represented (a colour, dynamic lines, a splat other than the block's own).
function unwrapSubtitleText(args) {
	if (!args || args.length === 0) return strNode('');
	if (args.some((a) => a.type === 'keyword_argument' || a.type === 'dictionary_splat')) return null;
	const first = args[0];
	if (first.type === 'list_splat') {
		// *str(text).split("\n"), as the block generates it
		const call = unwrapParens(first.children?.find((c) => c.type !== '*'));
		const attr = call?.type === 'call' ? call.children?.[0] : null;
		const splitCall = callArgs(call);
		if (args.length !== 1 || attr?.type !== 'attribute' || attr.children?.[2]?.text !== 'split'
			|| splitCall.length !== 1 || !['"\\n"', "'\\n'"].includes(splitCall[0].text)) return null;
		// the block's own str(), then the text it converts
		const own = unwrapStr(attr.children[0]);
		return own === attr.children[0] ? own : subtitleLines(own);
	}
	if (args.some((a) => a.type === 'list_splat')) return null;
	if (args.length === 1) {
		return subtitleLines(first);
	}
	const literals = args.map(plainStringValue);
	if (literals.some((v) => v === null)) {
		// Computed lines: one text join of the lines separated by « saut de ligne »
		// blocks, which the generator writes back as `*str(<join>).split('\n')`.
		const joined = [];
		args.forEach((line, i) => {
			if (i > 0) joined.push({ type: 'string', text: '"\\n"', children: [] });
			joined.push(unwrapStr(line));
		});
		// (a learned_block node stands for a block that is already built)
		return { type: 'learned_block', text: '', children: [],
			block: utils.prototypeBlocks['text_join_simple']('text_join', null, null, null, joined, null) };
	}
	// The TEXT field must hold the lines joined with REAL newlines, apostrophes
	// included: the generator escapes them. A raw-text node (is_exec) is used as
	// is, whereas a string node would lose its quotes and apostrophes.
	return { type: 'string', text: literals.join('\n'), is_exec: true, children: [] };
}

// Class constructor handler: drops boilerplate `x = Temperature()` / `screen = Screen()` lines
// and records Pad pin for `pad = Pad(PAD_P24)`.
utils.prototypeBlocks['steami_class_init'] = function (rightNode, varName) {
	const info = utils.python2Blocks?._classes?.[varName];
	const cls = normalizeClassName(info?.className);
	if (info && cls === 'Pad') {
		const args = callArgs(rightNode);
		const pad = extractPadName(args[0]);
		if (pad) info.pad = pad;
	}
	return '';
};

// Direct constructor calls as `steami.Temperature()` (or `steami_screen.Screen(display)`)
// hit utils.prototypeBlocks['steami.Temperature'].
for (const qualifiedName of [
	'Temperature', 'Humidity', 'Pressure', 'Distance', 'Proximity', 'Battery',
	'Accelerometer', 'Gyroscope', 'Magnetometer', 'Compass', 'Light', 'Color',
	'Gesture', 'Buttons', 'Microphone', 'Screen', 'Led', 'UsbFile', 'Pad', 'Radio',
].map((cls) => `steami.${cls}`).concat('steami_screen.Screen')) {
	const clsName = normalizeClassName(qualifiedName);
	utils.prototypeBlocks[qualifiedName] = function (type, id, values, mut, statementsNode, stmt, parent) {
		const varName = parent?.children?.[0]?.text;
		if (varName && steamiClassInfo(varName, parent || currentCallNode)) {
			if (clsName === 'Pad') {
				const pad = extractPadName(statementsNode?.[0]);
				if (pad) utils.python2Blocks._classes[varName].pad = pad;
			}
			return '';
		}
		return null;
	};
}

// Guard three-axis constructor calls with arguments or shadowed classes, and
// convert `x, y, z = sensor.read()` via `variables_set_tuple` only when the
// single-instance, zero-arg, single-read fidelity checks succeed.
function steamiAssignment(node, p2b) {
	if (!node || node.children?.length !== 3 || node.children[1]?.type !== '=') return null;
	const [left, , right] = node.children;

	// Keep STeaMi-named constructor calls raw unless the class is genuinely
	// imported from steami/steami_screen, single-instance, top-level, and never
	// rebound (#175). Must run before utils.js CLASS_METHODS registration.
	const classAnalysis = getSteamiClassAnalysis(p2b);
	if (left?.type === 'identifier' && right?.type === 'call') {
		const callee = right.children?.[0];
		let looksLikeSteamiCtor = false;
		if (callee?.type === 'identifier' && STEAMI_ALL_CLASSES.has(callee.text)) {
			looksLikeSteamiCtor = true;
		} else if (callee?.type === 'attribute' && callee.children?.length >= 3 && callee.children[0]?.type === 'identifier') {
			const mod = callee.children[0].text;
			const attr = callee.children[2].text;
			if ((mod === 'steami' && STEAMI_ALL_CLASSES.has(attr)) || (mod === 'steami_screen' && attr === 'Screen')) {
				looksLikeSteamiCtor = true;
			}
		}
		if (looksLikeSteamiCtor && (!classAnalysis || !classAnalysis.validInitAssigns.has(node))) {
			return p2b.untranslatableBlock(node);
		}
	}

	// `cx, cy = screen.center` unpacks the screen centre with a tuple block.
	if (right?.type === 'attribute' && right.children?.length === 3
		&& right.children[0]?.type === 'identifier' && right.children[2]?.text === 'center'
		&& steamiClassInfo(right.children[0].text, right)?.shortName === 'Screen') {
		const centerTargets = parseThreeAxisUnpackTargets(node, new Set(), 2);
		if (!centerTargets || !Blockly.Blocks.variables_set_tuple
			|| centerTargets.some((t) => Object.hasOwn(p2b._classes, t.text))) return null;
		return {
			type: 'variables_set_tuple',
			fields: {},
			values: { VALUE: null, ITEM0: null, ITEM1: null },
			mutations: { items: 2 },
			statementsNode: { VALUE: right, ITEM0: centerTargets[0], ITEM1: centerTargets[1] },
			statement: null,
		};
	}

	const analysis = getThreeAxisAnalysis(p2b);
	if (!analysis) return null;

	// Unpack `x, y, z = sensor.read()` with a single `.read()` call.
	if (!Blockly.Blocks.variables_set_tuple || right?.type !== 'call') return null;
	const callee = right.children?.[0];
	if (callee?.type !== 'attribute' || callee.children?.length < 3) return null;
	if (callee.children[0]?.type !== 'identifier' || callee.children[2]?.text !== 'read') return null;
	if (callArgs(right).length !== 0) return null;
	const varName = callee.children[0].text;
	if (!analysis.safeVars.has(varName)) return null;

	const targets = parseThreeAxisUnpackTargets(node, analysis.declaredNames);
	if (!targets || targets.some((t) => Object.hasOwn(p2b._classes, t.text))) return null;

	const values = { VALUE: null };
	const statementsNode = { VALUE: right };
	targets.forEach((target, index) => {
		values['ITEM' + index] = null;
		statementsNode['ITEM' + index] = target;
	});
	return {
		type: 'variables_set_tuple',
		fields: {},
		values,
		mutations: { items: targets.length },
		statementsNode,
		statement: null,
	};
}

utils.assignmentInterceptors.push(steamiAssignment);

/** The names of `a, b` before `=` or `in`, or null: fewer than two, something else than a name, an instance or a function of the program. */
function unpackedNames(pattern, p2b) {
	if (!['pattern_list', 'tuple_pattern'].includes(pattern?.type)) return null;
	const names = pattern.children.filter((child) => ![',', '(', ')', 'comment'].includes(child.type));
	const reserved = reservedPythonWords();
	const plain = names.length > 1 && names.every((name) => name.type === 'identifier' && name.text !== 'on_start' && !reserved.has(name.text)
		&& !Object.hasOwn(p2b._classes || {}, name.text) && !Object.hasOwn(p2b._functions || {}, name.text));
	return plain ? names : null;
}

/** The block of a group of two values or more, or null: `(1,)`, `()` and `(*a, b)` have none. */
function tupleBlock(node) {
	const items = (node.children || []).filter((child) => !['(', ')', ',', 'comment'].includes(child.type));
	if (items.length < 2 || items.some((item) => ['list_splat', 'yield', 'named_expression'].includes(item.type))) return null;
	return { ...makeBlock('variables_tuple', {}, Object.fromEntries(items.map((item, i) => ['ITEM' + i, item]))), mutations: { items: items.length } };
}

// `a, b = value`: the block that sets several variables.
utils.assignmentInterceptors.push((node, p2b) => {
	if (node.children?.length !== 3 || node.children[1]?.type !== '=') return null;
	const names = unpackedNames(node.children[0], p2b);
	if (!names || node.children[2].type === 'assignment') return null;
	const inputs = Object.fromEntries(names.map((name, i) => ['ITEM' + i, name]));
	return { ...makeBlock('variables_set_tuple', {}, { VALUE: node.children[2], ...inputs }), mutations: { items: names.length } };
});

// `for a, b in list:`: a loop with one variable for each value of an item.
{
	const p2b = window.Python2Blocks;
	const generic = p2b?.detectForStatementBlockType;
	if (typeof generic !== 'function') warnMissingOverride('detectForStatementBlockType');
	if (typeof generic === 'function' && !generic.steamiSeveralVariables) {
		const severalVariables = function (node, ...rest) {
			const inIndex = node.children.findIndex((child) => child.type === 'in');
			const names = unpackedNames(node.children[inIndex - 1], this);
			const body = node.children.find((child) => child.type === 'block');
			if (!names || !body || node.children.some((child) => child.type === 'else_clause')) return generic.call(this, node, ...rest);
			const fields = {};
			names.forEach((name, i) => {
				const id = this.getVariableID(name.text) || this.declareBlocklyVariable(name.text, null);
				fields['VAR' + i] = { name: 'VAR' + i, id, value: name.text };
			});
			return { ...makeBlock('loops_steami_forEachValues', fields, { LIST: node.children[inIndex + 1] }), mutations: { items: names.length }, statements: { DO: body } };
		};
		severalVariables.steamiSeveralVariables = true;
		p2b.detectForStatementBlockType = severalVariables;
	}
}

// Steami board methods, called on `Steami` (from steami import Steami) or on
// `steami.Steami` (import steami).
const STEAMI_BOARD_METHODS = {};

function isSteamiBoard(identifier, contextNode = currentCallNode) {
	const analysis = getSteamiClassAnalysis(utils.python2Blocks);
	const node = contextNode;
	if (!node) return false;
	if (identifier === 'Steami') {
		return Boolean(analysis && analysis.importedClasses.has('Steami') && !analysis.isShadowed('Steami', node));
	}
	if (identifier === 'steami.Steami') {
		return Boolean(analysis && analysis.steamiModuleImported && !analysis.isShadowed('steami', node));
	}
	return false;
}

STEAMI_BOARD_METHODS.begin = function (type, identifier, values, mutations, statementsNode, statement, parent) {
	if (!isStatementContext(parent)) return null;
	const { positional, kwargs } = splitArgs(statementsNode);
	if (positional.length > 0 || Object.keys(kwargs).length > 0) return null;
	markSteamiUsed();
	return makeBlock('io_steami_boardBegin');
};

// `x = Cls()` at the top of the program: an instance that the blocks' own one
// (`steami_<cls> = Cls()`) can stand for, raw code using it through an alias.
function hasZeroArgTopLevelInit(identifier) {
	return (utils.python2Blocks?._moduleChildren || []).some((stmt) => {
		const assign = stmt.type === 'expression_statement' ? stmt.children?.[0] : null;
		if (assign?.type !== 'assignment' || assign.children?.[0]?.text !== identifier) return false;
		const right = assign.children[2];
		return right?.type === 'call' && callArgs(right).length === 0;
	});
}

// Standalone `sensor.begin()`: the block « démarrer », in its place. error(),
// chip() and is_available() depend on it (steamicc/interfaces#134). The block
// marks the instance used: raw code still using the program's variable gets it
// as an alias of the blocks' instance, one object begun once (steamicc/interfaces#99).
// The screen and the USB drive begin in their init: their begin() makes no block. A marker string is truthy (so addNestedFieldExpression accepts it) and dropped
// by getBlockType, then removed by cleanupSteamiBoilerplate when blocks use the
// instance; an instance created with arguments keeps its begin() that way too.
wrapPrototype('begin', function (type, identifier, values, mutations, statementsNode, statement, parent) {
	if (isSteamiBoard(identifier)) {
		if (lostArguments(statementsNode)) return rawCall(`${identifier}.begin`, statementsNode);
		return STEAMI_BOARD_METHODS.begin(type, identifier, values, mutations, statementsNode, statement, parent);
	}
	const info = steamiClassInfo(identifier, currentCallNode);
	if (info && isStatementContext(parent)) {
		if (!STEAMI_BEGUN_BY_BLOCKS.has(info.shortName) && STEAMI_HANDLE_CLASSES.has(info.shortName)
			&& allCallArgs(statementsNode).length === 0 && hasZeroArgTopLevelInit(identifier)) {
			markInstanceUsed(identifier);
			return makeBlock('io_steami_handleBegin', { HANDLE: info.shortName });
		}
		// a marker that is no block and no generic block: the blocks of the screen and of the USB drive write this
		// begin() themselves, and the block that starts a sensor, which writes it too, must not be learned for it
		return 'steami_begin_absorbed';
	}
	// begin() as a value: the block « démarrer … et vérifier le résultat ».
	if (info && STEAMI_HANDLE_CLASSES.has(info.shortName) && allCallArgs(statementsNode).length === 0
		&& isHandleSafeForError(utils.python2Blocks, identifier, info.shortName)) {
		markInstanceUsed(identifier);
		return makeBlock('io_steami_handleBeginStatus', { HANDLE: info.shortName });
	}
	return null;
});

function isHandleSafeForError(p2b, identifier, clsName) {
	const topLevel = p2b?._moduleChildren;
	if (!Array.isArray(topLevel)) return true;
	const isKnownMethod = (method) => method === 'begin' || method === 'chip' || method === 'error'
		|| Boolean(STEAMI_SENSOR_ZERO_ARG[clsName]?.[method])
		|| (method === 'read' && TRIPLE_READ_CLASSES.has(clsName))
		|| Boolean(STEAMI_HANDLE_EXTRA_METHODS[clsName]?.has(method));
	let safe = true;
	const walk = (node, ancestors) => {
		if (!safe || !node || typeof node !== 'object') return;
		if (node.type === 'identifier' && node.text === identifier) {
			const parent = ancestors[ancestors.length - 1];
			const grandParent = ancestors[ancestors.length - 2];
			if (parent?.type === 'attribute' && parent.children[2] === node) return;
			if (parent?.type === 'keyword_argument' && parent.children[0] === node) return;
			if (parent?.type === 'assignment' && parent.children[0] === node) {
				const rhs = parent.children[2];
				if (rhs?.type !== 'call' || callArgs(rhs).length !== 0) {
					safe = false;
				}
				return;
			}
			const isMethodCall = parent?.type === 'attribute' && parent.children[0] === node
				&& grandParent?.type === 'call' && grandParent.children[0] === parent;
			if (!isMethodCall || !isKnownMethod(parent.children[2]?.text)) {
				safe = false;
			}
			return;
		}
		ancestors.push(node);
		for (const child of node.children || []) walk(child, ancestors);
		ancestors.pop();
	};
	for (const stmt of topLevel) walk(stmt, []);
	return safe;
}

for (const method of ['chip', 'error']) {
	wrapPrototype(method, function (type, identifier, values, mutations, statementsNode) {
		const info = steamiClassInfo(identifier, currentCallNode);
		if (!info || !STEAMI_HANDLE_CLASSES.has(info.shortName)) return null;
		const { positional, kwargs } = splitArgs(statementsNode);
		if (positional.length > 0 || Object.keys(kwargs).length > 0) return null;
		if (method === 'error' && !isHandleSafeForError(utils.python2Blocks, identifier, info.shortName)) {
			return null;
		}
		markInstanceUsed(identifier);
		return makeBlock('io_steami_handleInfo', { HANDLE: info.shortName, INFO: method });
	});
}

// Zero-argument sensor readings and multi-class methods (`read`, `x`, `y`, `z`, `strength`, ...).
const ZERO_ARG_METHODS = new Set();
for (const methods of Object.values(STEAMI_SENSOR_ZERO_ARG)) {
	for (const method of Object.keys(methods)) {
		ZERO_ARG_METHODS.add(method);
	}
}

for (const method of ZERO_ARG_METHODS) {
	wrapPrototype(method, function (type, identifier, values, mutations, statementsNode, statement, parent) {
		const info = steamiClassInfo(identifier, currentCallNode);
		if (!info) return null;
		const cls = info.shortName;
		const { positional, kwargs } = splitArgs(statementsNode);
		const kwKeys = Object.keys(kwargs);
		if (cls === 'Gesture' && method === 'read' && (positional.length > 0 || kwKeys.length > 0)) {
			if ((statementsNode || []).some((a) => a.type === 'list_splat' || a.type === 'dictionary_splat')) return null;
			const singlePos = positional.length === 1 && kwKeys.length === 0;
			const singleKw = positional.length === 0 && kwKeys.length === 1 && Boolean(kwargs.timeout_ms);
			if (singlePos || singleKw) {
				markInstanceUsed(identifier);
				return makeBlock('sensors_steami_gestureTimeout', {}, { TIMEOUT: positional[0] || kwargs.timeout_ms });
			}
			return null;
		}
		if (cls === 'Microphone' && method === 'is_loud' && (positional.length > 0 || kwKeys.length > 0)) {
			if ((statementsNode || []).some((a) => a.type === 'list_splat' || a.type === 'dictionary_splat')) return null;
			const singlePos = positional.length === 1 && kwKeys.length === 0;
			const singleKw = positional.length === 0 && kwKeys.length === 1 && Boolean(kwargs.threshold_db);
			if (singlePos || singleKw) {
				markInstanceUsed(identifier);
				return makeBlock('sensors_steami_microphoneLoudThreshold', {}, { THRESHOLD: positional[0] || kwargs.threshold_db });
			}
			return null;
		}
		// The threshold of frequency(): its optional input (steamicc/interfaces#157).
		if (cls === 'Microphone' && method === 'frequency' && (positional.length > 0 || kwKeys.length > 0)) {
			if ((statementsNode || []).some((a) => a.type === 'list_splat' || a.type === 'dictionary_splat')) return null;
			const singlePos = positional.length === 1 && kwKeys.length === 0;
			const singleKw = positional.length === 0 && kwKeys.length === 1 && Boolean(kwargs.min_db);
			if (singlePos || singleKw) {
				markInstanceUsed(identifier);
				return makeBlock('sensors_steami_microphoneFrequency', {}, { MIN_DB: positional[0] || kwargs.min_db });
			}
			return null;
		}
		// These blocks have no input for method arguments: an explicit argument
		// (altitude(sea_level), is_shaken(threshold), read(timeout)...) must stay
		// raw rather than be silently dropped.
		if (positional.length > 0 || kwKeys.length > 0) return null;
		if (cls === 'Pad' && method === 'read' && info.pad) {
			markInstanceUsed(identifier);
			return makeBlock('io_steami_padRead', { PAD: info.pad });
		}
		if (method === 'read' && TRIPLE_READ_CLASSES.has(cls)) {
			const analysis = getThreeAxisAnalysis(utils.python2Blocks);
			if (analysis?.safeVars.get(identifier) === cls) {
				markInstanceUsed(identifier);
				if (cls === 'Color') return makeBlock('sensors_steami_colorRgb');
				return makeBlock('sensors_steami_axes', { SENSOR: cls });
			}
			return null;
		}
		const spec = STEAMI_SENSOR_ZERO_ARG[cls]?.[method];
		if (spec) {
			markInstanceUsed(identifier);
			return makeBlock(spec.type, { ...spec.fields });
		}
		return null;
	});
}

// `a.x` when `a` only holds readings of a sensor with three axes (`a = accelerometer.read()`)
utils.attributeInterceptors.push((node, parent, p2b) => {
	const [target, , axis] = node.children;
	if (target.type !== 'identifier' || !['x', 'y', 'z'].includes(axis.text)) return null;
	const values = namesOfProgram(p2b).values.get(target.text) || [];
	const isReading = (value) => {
		const [sensor, , method] = value.type === 'call' && value.children[0].type === 'attribute' ? value.children[0].children : [];
		return method?.text === 'read' && sensor.type === 'identifier' && callArgs(value).length === 0
			&& ['Accelerometer', 'Gyroscope', 'Magnetometer'].includes(steamiClassInfo(sensor.text, value)?.shortName);
	};
	return values.length && values.every(isReading) ? makeBlock('sensors_steami_getAxis', { AXIS: axis.text }, { VALUE: target }) : null;
});

// Intercept `title` before Python's builtin `str.title()` handler in `list_built_in`.
wrapPrototype('list_built_in', function (method, identifier, statementsNode) {
	return method === 'title' ? screenTitle(identifier, statementsNode) : null;
});

// Distance in meters: `d.cm() / 100`. code2blocks looks up `_DIVIDE` (the
// operator name of the arithmetic block), not `_/`. `100.0` stays an arithmetic
// block: the meters block writes `/ 100`.
const prevDivInterceptor = utils.binaryInterceptors._DIVIDE;
utils.binaryInterceptors._DIVIDE = function (left, operator, right) {
	// `d.cm(5) / 100`: the meters block has no argument, the call stays code.
	if (left?.type === 'call' && callArgs(left).length === 0 && right?.type === 'integer' && right.text === '100') {
		const attr = left.children?.find((c) => c.type === 'attribute');
		if (attr && attr.children?.length >= 3 && attr.children[2].text === 'cm') {
			const info = steamiClassInfo(attr.children[0].text, left);
			if (info?.shortName === 'Distance') {
				markInstanceUsed(attr.children[0].text);
				return makeBlock('sensors_steami_distance', { UNIT: 'Meter' });
			}
		}
	}
	return typeof prevDivInterceptor === 'function' ? prevDivInterceptor(left, operator, right) : null;
};

// Microphone: `mic.set_window(ms)`
wrapPrototype('set_window', function (type, identifier, values, mutations, statementsNode, statement, parent) {
	const info = steamiClassInfo(identifier, currentCallNode);
	if (info?.shortName !== 'Microphone' || !isStatementContext(parent)) return null;
	if ((statementsNode || []).some((a) => a.type === 'list_splat' || a.type === 'dictionary_splat')) return null;
	const { positional, kwargs } = splitArgs(statementsNode);
	const kwKeys = Object.keys(kwargs);
	const singlePos = positional.length === 1 && kwKeys.length === 0;
	const singleKw = positional.length === 0 && kwKeys.length === 1 && Boolean(kwargs.ms);
	if (!singlePos && !singleKw) return null;
	markInstanceUsed(identifier);
	return makeBlock('sensors_steami_microphoneWindow', {}, { MS: positional[0] || kwargs.ms });
});

// Microphone: `n = mic.readinto(buf)`, the samples into a buffer (steamicc/interfaces#157).
wrapPrototype('readinto', function (type, identifier, values, mutations, statementsNode) {
	if (steamiClassInfo(identifier, currentCallNode)?.shortName !== 'Microphone') return null;
	if ((statementsNode || []).some((a) => a.type === 'list_splat' || a.type === 'dictionary_splat')) return null;
	const { positional, kwargs } = splitArgs(statementsNode);
	const kwKeys = Object.keys(kwargs);
	const singlePos = positional.length === 1 && kwKeys.length === 0;
	const singleKw = positional.length === 0 && kwKeys.length === 1 && Boolean(kwargs.buf);
	if (!singlePos && !singleKw) return null;
	markInstanceUsed(identifier);
	return makeBlock('sensors_steami_microphoneReadInto', {}, { BUFFER: positional[0] || kwargs.buf });
});

// Proximity: `proximity.is_near(threshold_mm=100)`
wrapPrototype('is_near', function (type, identifier, values, mutations, statementsNode) {
	const info = steamiClassInfo(identifier, currentCallNode);
	if (info?.shortName !== 'Proximity') return null;
	if ((statementsNode || []).some((a) => a.type === 'list_splat' || a.type === 'dictionary_splat')) return null;
	const { positional, kwargs } = splitArgs(statementsNode);
	const kwKeys = Object.keys(kwargs);
	if (positional.length > 1 || kwKeys.some((k) => k !== 'threshold_mm')) return null;
	if (positional.length >= 1 && kwargs.threshold_mm) return null;
	markInstanceUsed(identifier);
	const threshold = positional[0] || kwargs.threshold_mm || numNode(100);
	return makeBlock('sensors_steami_isNear', {}, { THRESHOLD: threshold });
});

// Compass & Magnetometer calibration (statement vs expression)
wrapPrototype('calibrate', function (type, identifier, values, mutations, statementsNode, statement, parent) {
	const info = steamiClassInfo(identifier, currentCallNode);
	if (!info || (info.shortName !== 'Compass' && info.shortName !== 'Magnetometer')) return null;
	if ((statementsNode || []).some((a) => a.type === 'list_splat' || a.type === 'dictionary_splat')) return null;
	const { positional, kwargs } = splitArgs(statementsNode);
	const kwKeys = Object.keys(kwargs);
	if (positional.length > 2 || kwKeys.some((k) => k !== 'seconds' && k !== 'save')) return null;
	if (positional.length >= 1 && kwargs.seconds) return null;
	if (positional.length >= 2 && kwargs.save) return null;
	const saveArg = kwargs.save || positional[1];
	const save = saveArg ? boolLiteralValue(saveArg) : 'False';
	if (save === null) return null;
	const isCompass = info.shortName === 'Compass';
	const explicitSeconds = positional[0] || kwargs.seconds;
	markInstanceUsed(identifier);
	if (isStatementContext(parent)) {
		if (explicitSeconds) {
			return makeBlock(
				'sensors_steami_calibrateDuration',
				{ SENSOR: info.shortName, SAVE: save },
				{ SECONDS: explicitSeconds },
			);
		}
		return makeBlock(isCompass ? 'sensors_steami_compassCalibrate' : 'sensors_steami_magnetometerCalibrate', { SAVE: save });
	}
	return makeBlock(
		isCompass ? 'sensors_steami_compassCalibrationOk' : 'sensors_steami_magnetometerCalibrationOk',
		{ SAVE: save },
		{ SECONDS: explicitSeconds || numNode(12) },
	);
});

// Buttons
for (const [method, blockType] of [
	['is_pressed', 'io_steami_buttonPressed'],
	['was_pressed', 'io_steami_buttonWasPressed'],
	['was_released', 'io_steami_buttonWasReleased'],
	['get_presses', 'io_steami_buttonPressCount'],
]) {
	wrapPrototype(method, function (type, identifier, values, mutations, statementsNode, statement, parent) {
		const info = steamiClassInfo(identifier, currentCallNode);
		if (info?.shortName !== 'Buttons') return null;
		if ((statementsNode || []).some((a) => a.type === 'list_splat' || a.type === 'dictionary_splat')) return null;
		const { positional, kwargs } = splitArgs(statementsNode);
		if (positional.length !== 1 || Object.keys(kwargs).length > 0) return null;
		const btn = stringLiteralValue(positional[0]);
		markInstanceUsed(identifier);
		if (btn && STEAMI_BUTTONS.has(btn)) {
			// alone on its line, the answer is ignored: the program forgets a press
			if (method === 'was_pressed' && isStatementContext(parent)) return makeBlock('io_steami_forgetPress', { SWITCH: btn });
			return makeBlock(blockType, { BUTTON: btn });
		}
		if (method === 'get_presses') {
			return makeBlock('io_steami_buttonPressCountDynamic', {}, { BUTTON: positional[0] });
		}
		return makeBlock('io_steami_buttonStateDynamic', { METHOD: method }, { BUTTON: positional[0] });
	});
}

wrapPrototype('wait_for_press', function (type, identifier, values, mutations, statementsNode, statement, parent) {
	const info = steamiClassInfo(identifier, currentCallNode);
	if (info?.shortName !== 'Buttons') return null;
	if ((statementsNode || []).some((a) => a.type === 'list_splat' || a.type === 'dictionary_splat')) return null;
	// Alone, without a timeout: the statement block that only waits (the other one gives the button as a value).
	if (isStatementContext(parent) && !(statementsNode || []).length) {
		markInstanceUsed(identifier);
		return makeBlock('io_steami_waitForPress');
	}
	// The timeout is the optional input of the block (steamicc/interfaces#164).
	const { positional, kwargs } = splitArgs(statementsNode);
	const kwKeys = Object.keys(kwargs);
	if (positional.length + kwKeys.length > 1 || kwKeys.some((k) => k !== 'timeout_ms')) return null;
	const timeout = positional[0] || kwargs.timeout_ms;
	// None (wait without end) is no number for the TIMEOUT input: keep it as code.
	if (timeout && unwrapParens(timeout)?.type === 'none') return null;
	markInstanceUsed(identifier);
	return timeout ? makeBlock('io_steami_waitForButton', {}, { TIMEOUT: timeout }) : makeBlock('io_steami_waitForButton');
});

// Buzzer: tone(frequency, duration_ms=0) & no_tone()
function isSteamiToneFunction(fnName, identifier) {
	const analysis = getSteamiClassAnalysis(utils.python2Blocks);
	if (!analysis) return false;
	if (!identifier) return analysis.importedClasses.has(fnName) && !analysis.isShadowed(fnName, currentCallNode);
	if (identifier === 'steami') return analysis.steamiModuleImported && !analysis.isShadowed('steami', currentCallNode);
	return false;
}

wrapPrototype('tone', function (type, identifier, values, mutations, statementsNode) {
	if (!isSteamiToneFunction('tone', identifier)) return null;
	if ((statementsNode || []).some((a) => a.type === 'list_splat' || a.type === 'dictionary_splat')) return null;
	const { positional, kwargs } = splitArgs(statementsNode);
	const kwKeys = Object.keys(kwargs);
	if (positional.length > 2 || kwKeys.some((k) => k !== 'frequency' && k !== 'duration_ms')) return null;
	if (positional.length >= 1 && kwargs.frequency) return null;
	if (positional.length >= 2 && kwargs.duration_ms) return null;
	const rawFreq = positional[0] || kwargs.frequency;
	if (!rawFreq) return null;
	markSteamiUsed();
	const freq = unwrapInt(rawFreq);
	// lib default duration_ms=0: continuous until no_tone().
	const duration = unwrapInt(positional[1] || kwargs.duration_ms || numNode(0));
	return makeBlock('io_steami_tone', {}, { FREQ: freq, DURATION: duration });
});

// « convertir le texte en clé »: key_from_text(text) of the library. The block sits among the RSA blocks of the
// maths category, whose blocks are not learned: its translation is written by hand, like the one of the tone blocks.
wrapPrototype('key_from_text', function (type, identifier, values, mutations, statementsNode) {
	if (!isSteamiToneFunction('key_from_text', identifier)) return null;
	if (lostArguments(statementsNode)) return null;
	const a = bindArgs(statementsNode, ['text']);
	if (!a) return null;
	markSteamiUsed();
	return makeBlock('communication_steami_keyFromText', {}, { TEXT: a.text });
});

// The Caesar cipher blocks of the text category (steamicc/interfaces#230): caesar_cipher(text, shift, 'ENCODE' or
// 'DECODE') and caesar_cipher_brute_force(text). Their translation is written by hand, like the one of the RSA key:
// it applies only when the program holds the helper the blocks write (the function is then a function of the blocks),
// not a function of the same name that does something else.
function isCaesarHelperCall(name) {
	return Boolean(utils.python2Blocks?.vittaFunctions?.has(name));
}

wrapPrototype('caesar_cipher', function (type, identifier, values, mutations, statementsNode) {
	if (identifier || !isCaesarHelperCall('caesar_cipher') || lostArguments(statementsNode)) return null;
	const a = bindArgs(statementsNode, ['text', 'shift', 'mode']);
	if (!a) return null;
	const mode = stringLiteralValue(a.mode);
	if (mode !== 'ENCODE' && mode !== 'DECODE') return null;
	return makeBlock('text_caesar_cipher', { MODE: mode }, { TEXT: a.text, SHIFT: a.shift });
});

wrapPrototype('caesar_cipher_brute_force', function (type, identifier, values, mutations, statementsNode) {
	if (identifier || !isCaesarHelperCall('caesar_cipher_brute_force') || lostArguments(statementsNode)) return null;
	// The block has a language field the generated code ignores: the helper keeps its default, French.
	const a = bindArgs(statementsNode, ['text']);
	if (!a) return null;
	return makeBlock('text_caesar_cipher_brute_force', { LANG: 'fr' }, { TEXT: a.text });
});

// The block « code of the character »: ord(c) (steamicc/interfaces#231). The call is the block unless the program gives
// `ord` another meaning (a function or a variable of that name).
wrapPrototype('ord', function (type, identifier, values, mutations, statementsNode) {
	if (identifier || lostArguments(statementsNode)) return null;
	const analysis = getSteamiClassAnalysis(utils.python2Blocks);
	if (!analysis || analysis.isShadowed('ord', currentCallNode) || analysis.isModuleBound('ord')) return null;
	const { positional, kwargs } = splitArgs(statementsNode);
	if (positional.length !== 1 || Object.keys(kwargs).length) return null;
	return makeBlock('text_steami_ord', {}, { CHAR: positional[0] });
});

// The block « absolute value »: abs(x), under the same conditions.
wrapPrototype('abs', function (type, identifier, values, mutations, statementsNode, statement) {
	// a call alone on its line has no use for the block, which gives a value
	if (identifier || statement || lostArguments(statementsNode)) return null;
	const analysis = getSteamiClassAnalysis(utils.python2Blocks);
	if (!analysis || analysis.isShadowed('abs', currentCallNode) || analysis.isModuleBound('abs')) return null;
	const { positional, kwargs } = splitArgs(statementsNode);
	if (positional.length !== 1 || Object.keys(kwargs).length) return null;
	return makeBlock('math_steami_abs', {}, { NUM: positional[0] });
});

wrapPrototype('no_tone', function (type, identifier) {
	if (!isSteamiToneFunction('no_tone', identifier)) return null;
	markSteamiUsed();
	return makeBlock('io_steami_noTone');
});

// Board info: Steami.release_name() and Steami.has(Function.X)
STEAMI_BOARD_METHODS.release_name = function (type, identifier, values, mutations, statementsNode) {
	const { positional, kwargs } = splitArgs(statementsNode);
	if (positional.length > 0 || Object.keys(kwargs).length > 0) return null;
	markSteamiUsed();
	return makeBlock('io_steami_release');
};

STEAMI_BOARD_METHODS.has = function (type, identifier, values, mutations, statementsNode) {
	const { positional, kwargs } = splitArgs(statementsNode);
	if (positional.length !== 1 || Object.keys(kwargs).length > 0) return null;
	const fn = extractFunctionName(positional[0]);
	if (!fn) return null;
	markSteamiUsed();
	return makeBlock('io_steami_hasFunction', { FUNCTION: fn });
};

STEAMI_BOARD_METHODS.is_v1c = function (type, identifier, values, mutations, statementsNode) {
	const { positional, kwargs } = splitArgs(statementsNode);
	if (positional.length > 0 || Object.keys(kwargs).length > 0) return null;
	markSteamiUsed();
	return makeBlock('io_steami_boardIsV1c');
};

STEAMI_BOARD_METHODS.claim = function (type, identifier, values, mutations, statementsNode, statement, parent) {
	const { positional, kwargs } = splitArgs(statementsNode);
	if (positional.length !== 1 || Object.keys(kwargs).length > 0) return null;
	markSteamiUsed();
	return makeBlock(
		isStatementContext(parent) ? 'io_steami_boardClaim' : 'io_steami_boardClaimStatus',
		{},
		{ CHIP: positional[0] },
	);
};

for (const [method, handler] of Object.entries(STEAMI_BOARD_METHODS)) {
	if (method !== 'begin') {
		wrapPrototype(method, function (type, identifier, values, mutations, statementsNode, statement, parent) {
			if (!isSteamiBoard(identifier)) return null;
			if (lostArguments(statementsNode)) return rawCall(`${identifier}.${method}`, statementsNode);
			return handler(type, identifier, values, mutations, statementsNode, statement, parent);
		});
	}
	// The core keeps one attribute level for method calls: `steami.Steami.has(...)`
	// reaches utils.prototypeBlocks under its full name, without identifier.
	utils.prototypeBlocks[`steami.Steami.${method}`] = function (type, identifier, values, mutations, statementsNode, statement, parent) {
		if (lostArguments(statementsNode)) return rawCall(`steami.Steami.${method}`, statementsNode);
		return handler(method, 'steami.Steami', values, mutations, statementsNode, statement, parent);
	};
}

for (const chip of STEAMI_CHIPS) {
	const handler = function () {
		markSteamiUsed();
		return makeBlock('io_steami_chip', { CHIP: chip });
	};
	utils.prototypeBlocks[`Chip.${chip}`] = handler;
	utils.prototypeBlocks[`steami.Chip.${chip}`] = handler;
}

for (const status of STEAMI_STATUSES) {
	const handler = function () {
		markSteamiUsed();
		return makeBlock('io_steami_status', { STATUS: status });
	};
	utils.prototypeBlocks[`Status.${status}`] = handler;
	utils.prototypeBlocks[`steami.Status.${status}`] = handler;
}

// Pads: set_input, set_output, write (read is handled above)
wrapPrototype('set_input', function (type, identifier, values, mutations, statementsNode) {
	const info = steamiClassInfo(identifier, currentCallNode);
	if (info?.shortName !== 'Pad' || !info.pad) return null;
	markInstanceUsed(identifier);
	const { positional, kwargs } = splitArgs(statementsNode);
	const pullup = boolLiteralValue(positional[0] || kwargs.pullup, 'True');
	return makeBlock('io_steami_padInput', { PAD: info.pad, PULLUP: pullup });
});

wrapPrototype('set_output', function (type, identifier) {
	const info = steamiClassInfo(identifier, currentCallNode);
	if (info?.shortName !== 'Pad' || !info.pad) return null;
	markInstanceUsed(identifier);
	return makeBlock('io_steami_padOutput', { PAD: info.pad });
});

wrapPrototype('write', function (type, identifier, values, mutations, statementsNode, statement, parent) {
	const info = steamiClassInfo(identifier, currentCallNode);
	if (info?.shortName === 'Pad' && info.pad) {
		markInstanceUsed(identifier);
		const { positional } = splitArgs(statementsNode);
		return makeBlock('io_steami_padWrite', { PAD: info.pad }, { VALUE: positional[0] || numNode(0) });
	}
	if (!info && identifier && isStatementContext(parent)) {
		const p2b = utils.python2Blocks;
		const positions = getOpenFileWritePositions(p2b);
		const { positional, kwargs } = splitArgs(statementsNode);
		const hasSplat = (statementsNode || []).some((a) => a.type === 'list_splat' || a.type === 'dictionary_splat');
		const key = positional[0]?.start ? `${positional[0].start.row}:${positional[0].start.column}:${identifier}` : null;
		if (key && positions.has(key) && !hasSplat && positional.length === 1 && Object.keys(kwargs).length === 0) {
			const id = p2b.getVariableID(identifier) || p2b.declareBlocklyVariable(identifier, null);
			return makeBlock('communication_steami_fileWrite', { VAR: { name: 'VAR', id, value: identifier } }, { TEXT: positional[0] });
		}
	}
	return null;
});

// RGB LED: on / off / toggle
// A colour that is not a constant (a variable, a parameter): the LED blocks
// with a value input (steamicc/interfaces#134). One argument, by position.
function ledDynamic(type, identifier, statementsNode) {
	const args = allCallArgs(statementsNode);
	if (args.length !== 1 || ['keyword_argument', 'list_splat', 'dictionary_splat'].includes(args[0].type)) return null;
	markInstanceUsed(identifier);
	return makeBlock(type, {}, { COLOR: args[0] });
}

wrapPrototype('on', function (type, identifier, values, mutations, statementsNode) {
	const info = steamiClassInfo(identifier, currentCallNode);
	if (info?.shortName !== 'Led') return null;
	const { positional } = splitArgs(statementsNode);
	const color = extractColorName(positional[0]);
	if (!color) return ledDynamic('display_steami_ledOnDynamic', identifier, statementsNode);
	markInstanceUsed(identifier);
	return makeBlock('display_steami_ledOn', { COLOR: color });
});

wrapPrototype('off', function (type, identifier, values, mutations, statementsNode) {
	const info = steamiClassInfo(identifier, currentCallNode);
	if (info?.shortName !== 'Led') return null;
	const { positional } = splitArgs(statementsNode);
	if (positional.length === 0) {
		markInstanceUsed(identifier);
		return makeBlock('display_steami_ledOff', { COLOR: 'ALL' });
	}
	const color = extractColorName(positional[0]);
	if (!color) return ledDynamic('display_steami_ledOffDynamic', identifier, statementsNode);
	markInstanceUsed(identifier);
	return makeBlock('display_steami_ledOff', { COLOR: color });
});

wrapPrototype('toggle', function (type, identifier, values, mutations, statementsNode) {
	const info = steamiClassInfo(identifier, currentCallNode);
	if (info?.shortName !== 'Led') return null;
	const { positional } = splitArgs(statementsNode);
	const color = extractColorName(positional[0]);
	if (!color) return ledDynamic('display_steami_ledToggleDynamic', identifier, statementsNode);
	markInstanceUsed(identifier);
	return makeBlock('display_steami_ledToggle', { COLOR: color });
});

// `Led.RED` as a value (a variable, an argument): the LED colour block.
for (const color of STEAMI_LED_COLORS) {
	const handler = function () {
		markSteamiUsed();
		return makeBlock('display_steami_ledColor', { COLOR: color });
	};
	utils.prototypeBlocks[`Led.${color}`] = handler;
	utils.prototypeBlocks[`steami.Led.${color}`] = handler;
}

// Screen & UsbFile: clear()
wrapPrototype('clear', function (type, identifier, values, mutations, statementsNode, statement, parent) {
	const info = steamiClassInfo(identifier, currentCallNode);
	if (!info) return null;
	if (info.shortName === 'UsbFile') {
		markInstanceUsed(identifier);
		return makeBlock(isStatementContext(parent) ? 'communication_steami_usb_clear' : 'communication_steami_usb_clearOk');
	}
	if (info.shortName !== 'Screen') return null;
	if (lostArguments(statementsNode)) return rawCall(`${identifier}.clear`, statementsNode);
	const args = bindArgs(statementsNode, ['color'], { required: 0 });
	if (!args) return rawCall(`${identifier}.clear`, statementsNode);
	if (!args.color) {
		markInstanceUsed(identifier);
		return makeBlock('display_steami_clearOledScreen');
	}
	markInstanceUsed(identifier);
	// The background block only knows black and white: another colour fills the screen (steamicc/interfaces#436).
	const color = screenBlackOrWhite(args.color);
	if (!color) return makeBlock('display_steami_fillScreen', {}, { COLOR: screenColorArg(args.color) });
	return makeBlock('display_steami_setOledBackground', { BACKGROUND: color === 'WHITE' ? '1' : '0' });
});

// Screen methods whose block maps each input to one library parameter. The
// block has no colour, scale or offset input: such arguments keep the call as
// code (the generic call blocks do not keep every argument either).
function screenCall(method, identifier, statementsNode, params, options, build) {
	if (steamiClassInfo(identifier, currentCallNode)?.shortName !== 'Screen') return null;
	const args = lostArguments(statementsNode) ? null : bindArgs(statementsNode, params, options);
	const block = args && build(args);
	if (!block) return rawCall(`${identifier}.${method}`, statementsNode);
	markInstanceUsed(identifier);
	return block;
}

// The colours of the screen (steamicc/interfaces#151): the constants of
// steami_screen have the colour block, an RGB tuple the RGB block.
const STEAMI_SCREEN_COLORS = new Set(['WHITE', 'LIGHT', 'GRAY', 'DARK', 'BLACK', 'RED', 'GREEN', 'BLUE', 'YELLOW']);

// Tuple items an RGB input can hold: numbers and what computes one. A text
// would fail the Number check of the input.
const STEAMI_RGB_ITEM_TYPES = new Set(['integer', 'float', 'identifier', 'binary_operator', 'unary_operator',
	'call', 'attribute', 'subscript', 'parenthesized_expression']);

// The colour argument of a drawing, for its COLOR input: an RGB tuple is marked
// so that the tuple conversion makes the RGB block of it.
function screenColorArg(node) {
	const n = unwrapParens(node);
	if (n?.type === 'tuple') n.steamiScreenColor = true;
	return node;
}

// `fill=` of the « plein » box: a literal only. Unticked writes nothing.
function screenFillFields(fill) {
	if (!fill) return {};
	const value = boolLiteralValue(fill);
	if (!value) return null;
	return value === 'True' ? { FILL: 'TRUE' } : {};
}

// Shape coordinates in the 128 grid, all written `screen.u(...)`. For any other
// coordinate, the shape has the unit « pixels » (a text in pixels has its own
// block).
function inScreenUnits(identifier, ...coordinates) {
	return coordinates.every((n) => unwrapScreenU(n, identifier) !== n);
}

// A shape in the pixels of the screen: each coordinate as the program writes it (steamicc/interfaces#434).
function shapeInPixels(type, inputs, color, fields = {}) {
	return makeBlock(type, { ...fields, UNIT: 'PIXELS' }, { ...inputs, COLOR: color ? screenColorArg(color) : whiteColourNode() });
}

function outlineOrFilled(filled) {
	return { FILL: filled ? 'FILLED' : 'OUTLINE' };
}

function withColor(inputs, color) {
	return color ? { ...inputs, COLOR: screenColorArg(color) } : inputs;
}

wrapPrototype('show', function (type, identifier, values, mutations, statementsNode) {
	return screenCall('show', identifier, statementsNode, [], {}, () => makeBlock('display_steami_show'));
});

function screenTitle(identifier, statementsNode) {
	return screenCall('title', identifier, statementsNode, ['text'], { keywords: ['color'] },
		({ text, color }) => makeBlock('display_steami_title', {}, withColor({ TEXT: unwrapStr(text) }, color)));
}

wrapPrototype('title', function (type, identifier, values, mutations, statementsNode) {
	return screenTitle(identifier, statementsNode);
});

// scroll(text, delay_ms=80, color=WHITE): the delay and the colour are inputs of the block.
wrapPrototype('scroll', function (type, identifier, values, mutations, statementsNode) {
	return screenCall('scroll', identifier, statementsNode, ['text'], { keywords: ['delay_ms', 'color'] },
		({ text, delay_ms: delay, color }) => makeBlock('display_steami_scroll', {},
			withColor({ TEXT: unwrapStr(text), ...(delay ? { DELAY: delay } : {}) }, color)));
});

wrapPrototype('subtitle', function (type, identifier, values, mutations, statementsNode) {
	if (steamiClassInfo(identifier, currentCallNode)?.shortName !== 'Screen') return null;
	// The block's own form, `*str(text).split("\n")`, is a splat: read every argument. The colour is the keyword
	// `color=` after the lines.
	const args = allCallArgs(statementsNode);
	const isColor = (a) => a.type === 'keyword_argument' && a.children?.find((c) => c.type === 'identifier')?.text === 'color';
	const color = args.filter(isColor).map((a) => a.children[a.children.length - 1])[0];
	const text = unwrapSubtitleText(args.filter((a) => !isColor(a)));
	if (!text) return rawCall(`${identifier}.subtitle`, statementsNode);
	markInstanceUsed(identifier);
	return makeBlock('display_steami_subtitle', {}, withColor({ TEXT: text }, color));
});

// value() draws str(x) and x alike, except a float out of range: x shows '--',
// str(x) shows 'nan' (steamicc/interfaces#153). The shared translation drops
// the str() of a call (`print(str(f()))`), so the value marks it to keep it.
function keepTextOfCall(node) {
	const n = unwrapParens(node);
	if (unwrapStr(n) !== n && unwrapParens(unwrapStr(n))?.type === 'call') n.steamiKeepStr = true;
	return node;
}

function strBlock(node) {
	return {
		type: 'variables_force_type',
		fields: { TYPE: 'TEXT' },
		values: { VALUE: null },
		mutations: {},
		statementsNode: { VALUE: unwrapStr(node) },
		statement: null,
	};
}

utils.callInterceptors.push((node) => (node.steamiKeepStr ? strBlock(node) : null));

// The shared translation drops the str() of a call for print(str(f())), whose
// block writes the str() back, but it drops it everywhere: `t = str(round(x, 1))`
// stored a number (steamicc/interfaces#187). Out of a print or a concatenation
// (the same test as the shared translation), the str() stays.
utils.callInterceptors.push((node, parent) => {
	const inner = unwrapStr(node);
	if (inner === node || unwrapParens(inner)?.type !== 'call') return null;
	if (parent && (parent.text?.match(/print/g) || parent.type === 'binary_operator')) return null;
	return strBlock(node);
});

// The positions of the list of the value block (AT), fewer than those of the library.
const STEAMI_VALUE_AT = new Set(['CENTER', 'N', 'S', 'E', 'W']);

wrapPrototype('value', function (type, identifier, values, mutations, statementsNode) {
	// The label drawn above the value is an optional input (steamicc/interfaces#164), the position a field
	// (steamicc/interfaces#404).
	return screenCall('value', identifier, statementsNode, ['val', 'unit', 'at'], { required: 1, keywords: ['label', 'color'] },
		({ val, unit, at, label, color }) => {
			const anchor = at ? stringLiteralValue(at) : 'CENTER';
			if (!STEAMI_VALUE_AT.has(anchor)) return null;
			return makeBlock('display_steami_value', { AT: anchor },
				withColor({ VALUE: keepTextOfCall(val), UNIT: unit || strNode(''), ...(label ? { LABEL: label } : {}) }, color));
		});
});

wrapPrototype('gauge', function (type, identifier, values, mutations, statementsNode) {
	return screenCall('gauge', identifier, statementsNode, ['val', 'min_val', 'max_val', 'color'], { required: 1 },
		(a) => makeBlock('display_steami_gauge', {}, withColor({
			VALUE: a.val,
			MIN: a.min_val || numNode(0),
			MAX: a.max_val || numNode(100),
		}, a.color)));
});

wrapPrototype('bar', function (type, identifier, values, mutations, statementsNode) {
	return screenCall('bar', identifier, statementsNode, ['val', 'max_val'], { required: 1, keywords: ['y_offset', 'color'] },
		(a) => makeBlock('display_steami_bar', {}, withColor({
			VALUE: a.val,
			MAX: a.max_val || numNode(100),
			...(a.y_offset ? { OFFSET: a.y_offset } : {}),
		}, a.color)));
});

wrapPrototype('graph', function (type, identifier, values, mutations, statementsNode) {
	return screenCall('graph', identifier, statementsNode, ['data', 'min_val', 'max_val'], { required: 1, keywords: ['color'] },
		(a) => makeBlock('display_steami_graph', {}, withColor({
			DATA: a.data,
			MIN: a.min_val || numNode(0),
			MAX: a.max_val || numNode(100),
		}, a.color)));
});

wrapPrototype('menu', function (type, identifier, values, mutations, statementsNode) {
	return screenCall('menu', identifier, statementsNode, ['items', 'selected'], { required: 1, keywords: ['color'] },
		(a) => makeBlock('display_steami_menu', {}, withColor({
			ITEMS: a.items,
			SELECTED: a.selected || numNode(0),
		}, a.color)));
});

wrapPrototype('compass', function (type, identifier, values, mutations, statementsNode) {
	return screenCall('compass', identifier, statementsNode, ['heading'], { keywords: ['color'] },
		({ heading, color }) => makeBlock('display_steami_compass', {}, withColor({ HEADING: heading }, color)));
});

wrapPrototype('watch', function (type, identifier, values, mutations, statementsNode) {
	return screenCall('watch', identifier, statementsNode, ['hours', 'minutes', 'seconds'], { required: 2, keywords: ['color'] },
		(a) => makeBlock('display_steami_watch', {}, withColor({
			HOURS: a.hours,
			MINUTES: a.minutes,
			SECONDS: a.seconds || numNode(0),
		}, a.color)));
});

wrapPrototype('face', function (type, identifier, values, mutations, statementsNode) {
	const info = steamiClassInfo(identifier, currentCallNode);
	if (info?.shortName !== 'Screen') return null;
	if ((statementsNode || []).some((a) => a.type === 'list_splat' || a.type === 'dictionary_splat')) return null;
	const { positional, kwargs } = splitArgs(statementsNode);
	const kwKeys = Object.keys(kwargs);
	if (positional.length < 1 || positional.length > 2 || kwKeys.some((k) => k !== 'compact' && k !== 'color')) return null;
	if (positional.length === 2 && kwargs.compact) return null;
	const compactArg = kwargs.compact || positional[1];
	const compactLit = compactArg ? boolLiteralValue(compactArg) : 'False';
	const expr = stringLiteralValue(positional[0]);
	if (expr && STEAMI_FACES.has(expr) && compactLit !== null) {
		markInstanceUsed(identifier);
		return makeBlock('display_steami_face', { EXPRESSION: expr, SIZE: compactLit }, withColor({}, kwargs.color));
	}
	// the block of a face given as a value has no colour input
	if (kwargs.color) return null;
	markInstanceUsed(identifier);
	return makeBlock('display_steami_faceCustom', {}, {
		EXPRESSION: positional[0],
		COMPACT: compactArg || boolNode(false),
	});
});

wrapPrototype('text_height', function (type, identifier, values, mutations, statementsNode) {
	const info = steamiClassInfo(identifier, currentCallNode);
	if (info?.shortName !== 'Screen') return null;
	if ((statementsNode || []).some((a) => a.type === 'list_splat' || a.type === 'dictionary_splat')) return null;
	const { positional, kwargs } = splitArgs(statementsNode);
	const kwKeys = Object.keys(kwargs);
	if (positional.length === 0 && kwKeys.length === 0) {
		markInstanceUsed(identifier);
		return makeBlock('display_steami_textHeight');
	}
	const singlePos = positional.length === 1 && kwKeys.length === 0;
	const singleKw = positional.length === 0 && kwKeys.length === 1 && Boolean(kwargs.scale);
	if (singlePos || singleKw) {
		if (!STEAMI_TEXT_SCALES.has(unwrapParens(positional[0] || kwargs.scale).text)) return null;
		markInstanceUsed(identifier);
		return makeBlock('display_steami_textHeight', {}, { SCALE: positional[0] || kwargs.scale });
	}
	return null;
});

// Screen properties read as attributes: `screen.width`, `screen.center`...
const STEAMI_SCREEN_DIMENSIONS = new Set(['width', 'height', 'radius', 'max_chars']);

function steamiAttribute(node) {
	if (node?.children?.length !== 3 || node.children[0]?.type !== 'identifier') return null;
	const identifier = node.children[0].text;
	const property = node.children[2]?.text;
	if (steamiClassInfo(identifier, node)?.shortName !== 'Screen') return null;
	if (STEAMI_SCREEN_DIMENSIONS.has(property)) {
		markInstanceUsed(identifier);
		return makeBlock('display_steami_dimension', { PROP: property });
	}
	if (property === 'center') {
		markInstanceUsed(identifier);
		return makeBlock('display_steami_center');
	}
	return null;
}

utils.attributeInterceptors.push(steamiAttribute);

wrapPrototype('text_width', function (type, identifier, values, mutations, statementsNode) {
	const info = steamiClassInfo(identifier, currentCallNode);
	if (info?.shortName !== 'Screen') return null;
	if ((statementsNode || []).some((a) => a.type === 'list_splat' || a.type === 'dictionary_splat')) return null;
	const { positional, kwargs } = splitArgs(statementsNode);
	if (Object.keys(kwargs).some((k) => k !== 'scale' && k !== 'text')) return null;
	if (positional.length > 2 || (positional.length >= 1 && kwargs.text) || (positional.length === 2 && kwargs.scale)) return null;
	const text = positional[0] || kwargs.text;
	const scale = positional[1] || kwargs.scale;
	if (!text) return null;
	// the scale is a menu of the block: 1 to 4
	if (scale && !STEAMI_TEXT_SCALES.has(unwrapParens(scale).text)) return null;
	markInstanceUsed(identifier);
	return makeBlock('display_steami_textWidth', {}, scale ? { TEXT: text, SCALE: scale } : { TEXT: text });
});

wrapPrototype('u', function (type, identifier, values, mutations, statementsNode) {
	const info = steamiClassInfo(identifier, currentCallNode);
	if (info?.shortName !== 'Screen') return null;
	if ((statementsNode || []).some((a) => a.type === 'list_splat' || a.type === 'dictionary_splat')) return null;
	const { positional, kwargs } = splitArgs(statementsNode);
	const kwKeys = Object.keys(kwargs);
	const value = positional.length === 1 && kwKeys.length === 0 ? positional[0]
		: positional.length === 0 && kwKeys.length === 1 ? kwargs.v : null;
	if (!value) return null;
	markInstanceUsed(identifier);
	return makeBlock('display_steami_toPixels', {}, { VALUE: value });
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
	return screenCall('text', identifier, statementsNode, ['text', 'at', 'color', 'scale'], { required: 1 }, (args) => {
		const text = unwrapStr(args.text);
		// The size is a menu of the block: x1 to x4 (steamicc/interfaces#437).
		const size = args.scale ? unwrapParens(args.scale).text : '1';
		if (!STEAMI_TEXT_SCALES.has(size)) return null;
		const atCoords = args.at ? tupleElements(args.at) : null;
		if (atCoords) {
			if (atCoords.length !== 2) return null;
			// Coordinates that are not `screen.u(...)` are real pixels: the 128 grid
			// block would scale them again, so they get the pixel block.
			const isScaled = (n) => unwrapScreenU(n, identifier) !== n;
			if (!(isScaled(atCoords[0]) && isScaled(atCoords[1]))) {
				if (size !== '1') return null;
				return makeBlock('display_steami_textPixels', {}, withColor({ TEXT: text, X: atCoords[0], Y: atCoords[1] }, args.color));
			}
			const inputs = {
				TEXT: text,
				X: unwrapScreenU(atCoords[0], identifier),
				Y: unwrapScreenU(atCoords[1], identifier),
			};
			// The block that shows the screen at once only where a show() follows (it takes it over): elsewhere the
			// block of the beta, so that the program does not gain a show() after each text().
			if (size !== '1' || (!args.color && !followedByShow(currentCallNode, identifier))) {
				return makeBlock('display_steami_addColorText', { SCALE: size }, { ...inputs, COLOR: args.color ? screenColorArg(args.color) : whiteColourNode() });
			}
			return makeBlock('display_steami_addOledText', {}, withColor(inputs, args.color));
		}
		// A named position (library default "CENTER"): the library centres the
		// text or puts it against an edge (steamicc/interfaces#151). A dynamic
		// one stays raw.
		const anchor = args.at ? stringLiteralValue(args.at) : 'CENTER';
		if (!Object.hasOwn(STEAMI_CARDINAL_AT, anchor ?? '')) return null;
		if (size !== '1') {
			return makeBlock('display_steami_addTextAt', { AT: anchor, SCALE: size }, { TEXT: text, COLOR: args.color ? screenColorArg(args.color) : whiteColourNode() });
		}
		return makeBlock('display_steami_textAt', { AT: anchor }, withColor({ TEXT: text }, args.color));
	});
});

wrapPrototype('pixel', function (type, identifier, values, mutations, statementsNode) {
	return screenCall('pixel', identifier, statementsNode, ['x', 'y', 'color'], { required: 2 }, (a) => {
		if (!inScreenUnits(identifier, a.x, a.y)) return shapeInPixels('display_steami_setPixelColor', { X: a.x, Y: a.y }, a.color);
		const at = { X: unwrapScreenU(a.x, identifier), Y: unwrapScreenU(a.y, identifier) };
		// The block that shows the screen at once only where a show() follows (it takes it over).
		const state = a.color ? unwrapPixelState(a.color) : null;
		if (state && followedByShow(currentCallNode, identifier)) {
			return makeBlock('display_steami_setOledPixel', {}, { ...at, STATE: state });
		}
		return makeBlock('display_steami_setPixelColor', {}, { ...at, COLOR: a.color ? screenColorArg(a.color) : whiteColourNode() });
	});
});

wrapPrototype('line', function (type, identifier, values, mutations, statementsNode) {
	return screenCall('line', identifier, statementsNode, ['x1', 'y1', 'x2', 'y2', 'color'], { required: 4 }, (a) => {
		if (!inScreenUnits(identifier, a.x1, a.y1, a.x2, a.y2)) {
			return shapeInPixels('display_steami_drawLine', { XA: a.x1, YA: a.y1, XB: a.x2, YB: a.y2 }, a.color);
		}
		const coordinates = {
			XA: unwrapScreenU(a.x1, identifier),
			YA: unwrapScreenU(a.y1, identifier),
			XB: unwrapScreenU(a.x2, identifier),
			YB: unwrapScreenU(a.y2, identifier),
		};
		// The block that shows the screen at once only where a show() follows (it takes it over).
		if (!a.color && !followedByShow(currentCallNode, identifier)) {
			return makeBlock('display_steami_drawLine', {}, { ...coordinates, COLOR: whiteColourNode() });
		}
		return makeBlock('display_steami_drawOledLine', {}, withColor(coordinates, a.color));
	});
});

// circle(x, y, r, color=WHITE, fill=False) and rect(x, y, w, h, color=WHITE,
// fill=False): the colour input and the « plein » box; fill must be a literal.
wrapPrototype('circle', function (type, identifier, values, mutations, statementsNode) {
	return screenCall('circle', identifier, statementsNode, ['x', 'y', 'r', 'color', 'fill'], { required: 3 }, (a) => {
		const fill = screenFillFields(a.fill);
		if (!fill) return null;
		if (!inScreenUnits(identifier, a.x, a.y, a.r)) {
			return shapeInPixels('display_steami_drawCircle', { X: a.x, Y: a.y, R: a.r }, a.color, outlineOrFilled(fill.FILL));
		}
		return makeBlock('display_steami_circle', fill, withColor({
			X: unwrapScreenU(a.x, identifier),
			Y: unwrapScreenU(a.y, identifier),
			RADIUS: unwrapScreenU(a.r, identifier),
		}, a.color));
	});
});

wrapPrototype('rect', function (type, identifier, values, mutations, statementsNode) {
	return screenCall('rect', identifier, statementsNode, ['x', 'y', 'w', 'h', 'color', 'fill'], { required: 4 }, (a) => {
		const fill = screenFillFields(a.fill);
		if (!fill) return null;
		if (!inScreenUnits(identifier, a.x, a.y, a.w, a.h)) {
			return shapeInPixels('display_steami_drawRectangle', { X: a.x, Y: a.y, W: a.w, H: a.h }, a.color, outlineOrFilled(fill.FILL));
		}
		return makeBlock('display_steami_rectangle', fill, withColor({
			X: unwrapScreenU(a.x, identifier),
			Y: unwrapScreenU(a.y, identifier),
			WIDTH: unwrapScreenU(a.w, identifier),
			HEIGHT: unwrapScreenU(a.h, identifier),
		}, a.color));
	});
});

// triangle(x0, y0, x1, y1, x2, y2, color=WHITE, fill=False): the colour input
// (steamicc/interfaces#151); fill must be a literal.
wrapPrototype('triangle', function (type, identifier, values, mutations, statementsNode) {
	return screenCall('triangle', identifier, statementsNode, ['x0', 'y0', 'x1', 'y1', 'x2', 'y2', 'color', 'fill'], { required: 6 }, (a) => {
		const fill = a.fill ? boolLiteralValue(a.fill) : 'False';
		if (!fill) return null;
		if (!inScreenUnits(identifier, a.x0, a.y0, a.x1, a.y1, a.x2, a.y2)) {
			return shapeInPixels('display_steami_drawTriangle', { XA: a.x0, YA: a.y0, XB: a.x1, YB: a.y1, XC: a.x2, YC: a.y2 }, a.color,
				outlineOrFilled(fill === 'True'));
		}
		return makeBlock('display_steami_triangle', { FILL: fill }, withColor({
			X0: unwrapScreenU(a.x0, identifier),
			Y0: unwrapScreenU(a.y0, identifier),
			X1: unwrapScreenU(a.x1, identifier),
			Y1: unwrapScreenU(a.y1, identifier),
			X2: unwrapScreenU(a.x2, identifier),
			Y2: unwrapScreenU(a.y2, identifier),
		}, a.color));
	});
});

// arc(cx, cy, r, start, sweep, color=WHITE, width=1): the colour is an input of the block, written as a keyword
// like the width; a colour given by position keeps the call raw.
wrapPrototype('arc', function (type, identifier, values, mutations, statementsNode) {
	return screenCall('arc', identifier, statementsNode, ['cx', 'cy', 'r', 'start_deg', 'sweep_deg'], { keywords: ['width', 'color'] },
		(a) => (!inScreenUnits(identifier, a.cx, a.cy, a.r, ...(a.width ? [a.width] : [])) ? shapeInPixels('display_steami_drawArc',
			{ X: a.cx, Y: a.cy, R: a.r, START: a.start_deg, SWEEP: a.sweep_deg, WIDTH: a.width || numNode(1) }, a.color) : makeBlock('display_steami_arc', {}, withColor({
			X: unwrapScreenU(a.cx, identifier),
			Y: unwrapScreenU(a.cy, identifier),
			RADIUS: unwrapScreenU(a.r, identifier),
			START: a.start_deg,
			SWEEP: a.sweep_deg,
			WIDTH: unwrapScreenU(a.width || numNode(1), identifier),
		}, a.color))));
});
// UsbFile: set_name, write_line & is_empty (clear is handled above)
wrapPrototype('set_name', function (type, identifier, values, mutations, statementsNode, statement, parent) {
	const info = steamiClassInfo(identifier, currentCallNode);
	if (info?.shortName !== 'UsbFile') return null;
	markInstanceUsed(identifier);
	const { positional, kwargs } = splitArgs(statementsNode);
	return makeBlock(
		isStatementContext(parent) ? 'communication_steami_usb_name' : 'communication_steami_usb_nameOk',
		{},
		{
			NAME: positional[0] || strNode('DATA'),
			EXT: positional[1] || kwargs.ext || strNode('CSV'),
		},
	);
});

wrapPrototype('write_line', function (type, identifier, values, mutations, statementsNode) {
	const info = steamiClassInfo(identifier, currentCallNode);
	if (info?.shortName !== 'UsbFile') return null;
	markInstanceUsed(identifier);
	const { positional } = splitArgs(statementsNode);
	return makeBlock('communication_steami_usb_write', {}, {
		TEXT: unwrapStr(positional[0] || strNode('')),
	});
});

// A value only: alone on its line, the call stays code.
wrapPrototype('is_empty', function (type, identifier, values, mutations, statementsNode, statement, parent) {
	const info = steamiClassInfo(identifier, currentCallNode);
	if (info?.shortName !== 'UsbFile') return null;
	if (isStatementContext(parent) || allCallArgs(statementsNode).length) return rawCall(`${identifier}.is_empty`, statementsNode);
	markInstanceUsed(identifier);
	return makeBlock('communication_steami_usb_isEmpty');
});

// Radio: the Bluetooth blocks. A call whose arguments a block cannot hold
// stays code; so does scan() as a value (the block drops the count).
function radioCall(method, identifier, statementsNode, params, build, required = params.length) {
	if (steamiClassInfo(identifier, currentCallNode)?.shortName !== 'Radio') return null;
	const args = lostArguments(statementsNode) ? null : bindArgs(statementsNode, params, { required });
	const block = args && build(args);
	if (!block) return rawCall(`${identifier}.${method}`, statementsNode);
	markInstanceUsed(identifier);
	return block;
}

function isNoneNode(node) {
	const n = unwrapParens(node);
	return n?.type === 'none' || n?.text === 'None';
}

// An argument whose evaluation has no effect: evaluated before or after
// another, it gives the same program.
function isPureArgument(node) {
	const n = unwrapParens(node);
	if (!n) return false;
	if (['integer', 'float', 'true', 'false', 'none', 'identifier'].includes(n.type)) return true;
	if (n.type === 'attribute') return /^[A-Za-z_][\w.]*$/.test(n.text || '');
	if (n.type === 'string') return !(n.children || []).some((c) => c.type === 'interpolation');
	if (n.type === 'unary_operator') {
		const operand = n.children?.[n.children.length - 1];
		return ['integer', 'float'].includes(unwrapParens(operand)?.type);
	}
	return false;
}

function sourceOrder(node) {
	return node?.start ? node.start.row * 1e6 + node.start.column : 0;
}

wrapPrototype('advertise', function (type, identifier, values, mutations, statementsNode, statement, parent) {
	if (!isStatementContext(parent)) return null;
	return radioCall('advertise', identifier, statementsNode, ['name', 'value', 'size'], (a) => {
		// The block writes name then value: value=f(), name=g() would call g() first.
		if (a.name && a.value && sourceOrder(a.value) < sourceOrder(a.name)
			&& !isPureArgument(a.name) && !isPureArgument(a.value)) return null;
		const inputs = {};
		if (a.name && !isNoneNode(a.name)) inputs.NAME = a.name;
		if (a.value && !isNoneNode(a.value)) inputs.VALUE = a.value;
		let size = '2';
		if (a.size) {
			// The block writes size=1 only with a value: a size alone would be lost.
			size = unwrapParens(a.size)?.text;
			if (!inputs.VALUE || (size !== '1' && size !== '2')) return null;
		}
		return makeBlock('communication_steami_radio_advertise', { SIZE: size }, inputs);
	}, 0);
});

wrapPrototype('set_interval', function (type, identifier, values, mutations, statementsNode, statement, parent) {
	if (!isStatementContext(parent)) return null;
	return radioCall('set_interval', identifier, statementsNode, ['ms'],
		(a) => makeBlock('communication_steami_radio_interval', {}, { MS: a.ms }));
});

wrapPrototype('stop_advertising', function (type, identifier, values, mutations, statementsNode, statement, parent) {
	if (!isStatementContext(parent)) return null;
	return radioCall('stop_advertising', identifier, statementsNode, [],
		() => makeBlock('communication_steami_radio_stopAdvertising'));
});

wrapPrototype('listen', function (type, identifier, values, mutations, statementsNode, statement, parent) {
	if (!isStatementContext(parent)) return null;
	return radioCall('listen', identifier, statementsNode, ['on'], (a) => {
		const on = a.on ? boolLiteralValue(a.on) : 'True';
		return on && makeBlock('communication_steami_radio_listen', { STATE: on === 'True' ? 'START' : 'STOP' });
	}, 0);
});

wrapPrototype('scan', function (type, identifier, values, mutations, statementsNode, statement, parent) {
	if (!isStatementContext(parent)) return null;
	return radioCall('scan', identifier, statementsNode, ['duration_ms'],
		(a) => makeBlock('communication_steami_radio_scan', {}, { MS: a.duration_ms }));
});

for (const [method, type] of [
	['received', 'communication_steami_radio_received'],
	['value', 'communication_steami_radio_value'],
	['rssi', 'communication_steami_radio_rssi'],
]) {
	wrapPrototype(method, function (t, identifier, values, mutations, statementsNode) {
		return radioCall(method, identifier, statementsNode, ['name'],
			(a) => makeBlock(type, {}, { NAME: a.name }));
	});
}

wrapPrototype('devices', function (type, identifier, values, mutations, statementsNode) {
	return radioCall('devices', identifier, statementsNode, ['prefix'],
		(a) => makeBlock('communication_steami_radio_devices', {}, a.prefix ? { PREFIX: a.prefix } : {}), 0);
});

wrapPrototype('name', function (type, identifier, values, mutations, statementsNode) {
	return radioCall('name', identifier, statementsNode, [],
		() => makeBlock('communication_steami_radio_name'));
});

// The radio activity block: `radio.show_activity(screen)`, whatever the names of the radio and the screen. Its generator
// also writes the screen init, so it has its own translation (and is an authorized block): the learned translation of a
// block ignores the inits of the block in the next pass, and the screen blocks of the program would stay code
// (steamicc/interfaces#224). The receiver is checked like the one of the message blocks (isRadioMessageReceiver): the
// name `steami_radio` is enough, the tests pin the odd cases (no init, two constructors, raw code using the radio).
wrapPrototype('show_activity', function (type, identifier, values, mutations, statementsNode, statement, parent) {
	if (!isStatementContext(parent) || !isRadioMessageReceiver(identifier)) return null;
	const args = allCallArgs(statementsNode);
	if (args.length < 1 || args.length > 2 || args[0].type !== 'identifier' || lostArguments(statementsNode)) return null;
	const screen = args[0].text;
	if (steamiClassInfo(screen, currentCallNode)?.shortName !== 'Screen') return null;
	// the second argument is the menu of the block (hide): False only, True is the default and would not be written back
	const state = args.length === 2 ? boolLiteralValue(args[1]) : 'True';
	if (state !== 'True' && state !== 'False') return null;
	if (args.length === 2 && state !== 'False') return null;
	markInstanceUsed(identifier);
	markInstanceUsed(screen);
	return makeBlock('communication_steami_radioShowActivity', { STATE: state });
});

// The radio message blocks (set_group, send, send_value). Their generators take any expression in each socket (a cipher of a
// text, the text of a key...), which a learned translation cannot read back: it would leave the call generic, and drag
// the radio's import and init into generic code (steamicc/interfaces#226). The radio is checked by the name the
// block writes as well as by its class: a learned block of the radio makes the next pass ignore the radio's own init.
function isRadioMessageReceiver(identifier) {
	return identifier === 'steami_radio' || steamiClassInfo(identifier, currentCallNode)?.shortName === 'Radio';
}

// A value that is certainly a text (a text, a join, a cipher or a str() call): the block of a number does not hold it.
function looksTextual(node) {
	const n = unwrapParens(node);
	if (!n) return false;
	if (n.type === 'string' || n.type === 'concatenated_string') return true;
	if (n.type === 'binary_operator') return (n.children || []).some((c) => looksTextual(c));
	if (n.type === 'call') {
		const fn = n.children?.find((c) => c.type === 'identifier' || c.type === 'attribute')?.text || '';
		return fn === 'str' || /^math_RSA_(cipher|decipher)_message$/.test(fn);
	}
	return false;
}

function isEmptyText(node) {
	const n = unwrapParens(node);
	return n?.type === 'string' && /^(''|"")$/.test(n.text || '');
}

function radioMessageArgs(identifier, statementsNode, parent, params) {
	if (!isStatementContext(parent) || !isRadioMessageReceiver(identifier) || lostArguments(statementsNode)) return null;
	return bindArgs(statementsNode, params);
}

wrapPrototype('set_group', function (type, identifier, values, mutations, statementsNode, statement, parent) {
	const a = radioMessageArgs(identifier, statementsNode, parent, ['group']);
	if (!a) return null;
	markInstanceUsed(identifier);
	return makeBlock('communication_steami_radioConfig', {}, { GROUP: a.group });
});

wrapPrototype('send', function (type, identifier, values, mutations, statementsNode, statement, parent) {
	const a = radioMessageArgs(identifier, statementsNode, parent, ['message']);
	if (!a) return null;
	markInstanceUsed(identifier);
	// The block wraps what it holds in str() unless it is a text: str(x) comes back as x.
	return makeBlock('communication_steami_radio_sendString', {}, { STR: unwrapStr(a.message) });
});

wrapPrototype('send_value', function (type, identifier, values, mutations, statementsNode, statement, parent) {
	const a = radioMessageArgs(identifier, statementsNode, parent, ['name', 'value']);
	if (!a) return null;
	// The block writes the name then the value: value=f(), name=g() would call g() first.
	if (sourceOrder(a.value) < sourceOrder(a.name) && !isPureArgument(a.name) && !isPureArgument(a.value)) return null;
	markInstanceUsed(identifier);
	// A number has no name: the block of a number writes send_value('', n).
	if (isEmptyText(a.name) && !looksTextual(a.value)) {
		return makeBlock('communication_steami_radio_sendNumber', {}, { N: a.value });
	}
	return makeBlock('communication_steami_radio_sendValue', {}, { NAME: a.name, VALUE: a.value });
});

function parseConvertibleWithOpen(node) {
	const [keyword, clause, colon, body] = node?.children || [];
	if (keyword?.type !== 'with' || clause?.type !== 'with_clause'
		|| colon?.type !== ':' || body?.type !== 'block') return null;
	const items = clause.children.filter((child) => child.type === 'with_item');
	if (items.length !== 1) return null;
	const pattern = items[0].children[0];
	if (pattern?.type !== 'as_pattern') return null;
	const [call, , target] = pattern.children;
	const alias = target?.children[0];
	if (call?.type !== 'call' || call.children[0]?.type !== 'identifier'
		|| call.children[0].text !== 'open' || alias?.type !== 'identifier') return null;
	const argumentsNode = call.children[1];
	const args = argumentsNode.children.filter((child) => !['(', ')', ','].includes(child.type));
	if (args.length < 1 || args.length > 2
		|| !args.every((arg) => ['string', 'identifier'].includes(arg.type))) return null;
	return { alias: alias.text, args, body };
}

function getOpenFileWritePositions(p2b) {
	const state = getSteamiState();
	if (!state) return new Set();
	if (state.openFileWritePositions) return state.openFileWritePositions;
	const positions = new Set();
	const topLevel = p2b?._moduleChildren;
	if (!Array.isArray(topLevel)) {
		state.openFileWritePositions = positions;
		return positions;
	}
	const isReboundIn = (node, name) => {
		if (!node || typeof node !== 'object') return false;
		if (['assignment', 'augmented_assignment', 'named_expression'].includes(node.type)) {
			const targets = [];
			getTargetIdentifiers(node.children?.[0], targets);
			if (targets.includes(name)) return true;
		} else if (node.type === 'for_statement' || node.type === 'for_in_clause') {
			const forIdx = node.children?.findIndex((c) => c.type === 'for');
			if (forIdx >= 0) {
				const targets = [];
				getTargetIdentifiers(node.children[forIdx + 1], targets);
				if (targets.includes(name)) return true;
			}
		} else if (node.type === 'as_pattern') {
			const target = node.children?.find((c) => c.type === 'as_pattern_target');
			const targets = [];
			getTargetIdentifiers(target, targets);
			if (targets.includes(name)) return true;
		} else if (node.type === 'function_definition' || node.type === 'class_definition') {
			const defName = node.children?.find((c) => c.type === 'identifier')?.text;
			if (defName === name) return true;
			const params = node.children?.find((c) => c.type === 'parameters');
			const paramNames = [];
			getParamIdentifiers(params, paramNames);
			if (paramNames.includes(name)) return true;
		} else if (node.type === 'delete_statement') {
			for (const child of (node.children || []).slice(1)) {
				const targets = [];
				getTargetIdentifiers(child, targets);
				if (targets.includes(name)) return true;
			}
		}
		return (node.children || []).some((child) => isReboundIn(child, name));
	};
	const walk = (node, activeFiles) => {
		if (!node || typeof node !== 'object') return;
		if (node.type === 'with_statement') {
			const parsed = parseConvertibleWithOpen(node);
			if (parsed && !isReboundIn(parsed.body, parsed.alias)) {
				const nextFiles = new Set(activeFiles);
				nextFiles.add(parsed.alias);
				walk(parsed.body, nextFiles);
				return;
			}
		}
		if (node.type === 'expression_statement' && node.children?.length === 1 && node.children[0]?.type === 'call') {
			const call = node.children[0];
			const callee = call.children?.[0];
			const args = callArgs(call);
			if (callee?.type === 'attribute' && callee.children?.length >= 3
				&& callee.children[0]?.type === 'identifier' && callee.children[2]?.text === 'write'
				&& activeFiles.has(callee.children[0].text) && args.length === 1 && args[0]?.start) {
				positions.add(`${args[0].start.row}:${args[0].start.column}:${callee.children[0].text}`);
			}
		}
		if (node.type === 'function_definition' || node.type === 'class_definition') {
			// Do not leak outer `with` aliases across nested function/class definitions.
			for (const child of node.children || []) walk(child, new Set());
			return;
		}
		for (const child of node.children || []) walk(child, activeFiles);
	};
	for (const stmt of topLevel) walk(stmt, new Set());
	state.openFileWritePositions = positions;
	return positions;
}

// A single synchronous file context with a plain variable alias.
utils.prototypeBlocks.with_statement = function (node, p2b) {
	const parsed = parseConvertibleWithOpen(node);
	if (!parsed) return null;
	const { alias: name, args, body } = parsed;
	const id = p2b.getVariableID(name) || p2b.declareBlocklyVariable(name, null);
	const inputs = { PATH: args[0] };
	if (args.length === 2) inputs.MODE = args[1];
	const block = makeBlock('communication_steami_withOpen', { VAR: { name: 'VAR', id, value: name } }, inputs);
	block.statements = { DO: body };
	return block;
};

/**
 * The name in the time module that a bare call `name(...)` calls, or null: the program imported it from time or utime
 * (`from time import ticks_ms`, also `as`) and binds it once, not again by an assignment, a def, a loop or a parameter
 * (steamicc/interfaces#322).
 */
function importedTimeFunction(name) {
	const analysis = getSteamiClassAnalysis(utils.python2Blocks);
	if (analysis && !analysis.timeNames.has(name) && analysis.timeStarName(name) && !analysis.isShadowed(name, currentCallNode)) return name;
	const original = analysis?.timeNames.get(name);
	if (!original || !analysis.isOnlyTimeImport(name) || analysis.isShadowed(name, currentCallNode)) return null;
	return original;
}

// A bare time function that the program does not import is the function of time, unless it defines the name.
function bareTimeNameFree(name) {
	const analysis = getSteamiClassAnalysis(utils.python2Blocks);
	if (!analysis || analysis.isShadowed(name, currentCallNode)) return false;
	// a name that the program does not import itself can come from another star import
	if (!analysis.timeNames.has(name) && analysis.otherStarImported) return false;
	return analysis.timeNames.has(name) ? importedTimeFunction(name) !== null : !analysis.isModuleBound(name);
}

// Sleep: accept utime.sleep*, time.sleep*, and bare sleep / sleep_ms / sleep_us
for (const [fn, unit] of [
	['sleep', 'SECOND'],
	['sleep_ms', 'MILLI'],
	['sleep_us', 'MICRO'],
]) {
	wrapPrototype(fn, function (type, identifier, values, mutations, statementsNode) {
		if ((identifier === null && bareTimeNameFree(fn)) || identifier === 'utime' || identifier === 'time') {
			const { positional } = splitArgs(statementsNode);
			if (positional.length === 1 && statementsNode.length === 1) {
				markTimeUsed();
				return makeBlock('io_pause', { UNIT: unit }, { TIME: positional[0] });
			}
		}
		return null;
	});
}

// The type block writes `str(type(n))`, a text: `type(n) == int` was always false, and `t = type(n)` held a text. The call
// stays code, except as the value of a print, where the text prints the same (steamicc/interfaces#343).
wrapPrototype('type', function (type, identifier, values, mutations, args, statement, parent) {
	if (identifier !== null && identifier !== undefined) return null;
	// the statement is the print of this call alone: the parent given is the statement around the print
	const printed = !!currentCallNode && utils.rmSpaces(parent?.text || '') === `print(${utils.rmSpaces(currentCallNode.text)})`;
	return printed || !currentCallNode ? null : utils.python2Blocks.untranslatableExpression(currentCallNode);
});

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

// A name imported from time (`from time import sleep_ms, ticks_diff, ticks_ms`, also with `as`) is the block of
// the same function written `time.<name>` (steamicc/interfaces#322).
utils.callInterceptors.push((node, parent, p2b) => {
	const callee = node.children?.[0];
	if (callee?.type !== 'identifier') return null;
	const original = importedTimeFunction(callee.text);
	if (!original) return null;
	const argList = node.children.find((child) => child.type === 'argument_list');
	// unpacking cannot be a block (same rule as the guard below, which does not know the aliases)
	if (argList?.children?.some((child) => child.type === 'list_splat' || child.type === 'dictionary_splat')) {
		return p2b.untranslatableExpression(node);
	}
	const args = utils.getArgumentList(argList?.children || [], true);
	if (original === 'ticks_ms') return utils.prototypeBlocks.ticks_ms('ticks_ms', 'time', null, null, args);
	if (original === 'ticks_diff') return utils.prototypeBlocks['time.ticks_diff']('ticks_diff', 'time', null, null, args);
	if (TIME_EXPORT_NAMES.has(original)) return utils.prototypeBlocks[original](original, null, null, null, args);
	return null;
});

// math.isnan(x), also written isnan(x) after `from math import isnan`: the block that writes it. The name must be
// the one of the math module: not rebound by an assignment, a parameter, a loop variable or another import.
function isMathNameRebound(code, name) {
	// The syntax tree sees what the text does not: a walrus, an annotated assignment, a lambda parameter, a `del`,
	// a tuple in parentheses. The module binds the name once (its import) and no function or lambda around the call
	// binds it; any other count is a rebinding.
	const analysis = getSteamiClassAnalysis(utils.python2Blocks);
	if (analysis && (analysis.moduleBindingCount(name) > 1 || analysis.isShadowed(name, currentCallNode))) return true;
	const word = escapeRegExp(name);
	// `import math` and `import os, math` bind the module itself (steamicc/interfaces#333): the line keeps its other
	// items, which can rebind the name (`import math, os as math`)
	const withoutImports = code
		.replace(/^from\s+math\s+import\s+[^\n]*[ \t]*(?:#[^\n]*)?$/gm, '')
		.replace(/^import[ \t]+[^\n#;\\]+/gm, (line) => 'import ' + line.slice('import'.length).split(',')
			.filter((item) => item.trim() !== 'math').join(','));
	return [
		new RegExp(`^\\s*([\\w.]+\\s*,\\s*)*${word}\\s*(,\\s*[\\w.]+\\s*)*(=(?!=)|[-+*/%]=)`, 'm'),
		new RegExp(`\\bdef\\s+${word}\\b`),
		new RegExp(`\\bdef\\s+\\w+\\s*\\([^)]*\\b${word}\\b`),
		new RegExp(`\\bfor\\s+[^\\n]*\\b${word}\\b[^\\n]*\\bin\\b`),
		new RegExp(`\\b(global|import|as)\\s+[^\\n]*\\b${word}\\b`),
	].some((re) => re.test(withoutImports));
}

function mathImports(code, form) {
	const text = String(code || '');
	if (form === 'module') {
		return [...text.matchAll(/^import[ \t]+([^\n#;\\]+?)[ \t]*(?:#[^\n]*)?$/gm)]
			.some((match) => match[1].split(',').some((item) => item.trim() === 'math'));
	}
	return [...text.matchAll(/^from\s+math\s+import\s+(\([^)]*\)|[^\n]+)/gm)].some((match) => {
		const parsed = parseFromImport(match[0].replace(/\s*\n\s*/g, ' '), ['math']);
		return parsed?.names.some(({ name, bound }) => name === 'isnan' && bound === 'isnan');
	});
}

wrapPrototype('isnan', function (type, identifier, values, mutations, args) {
	const code = String(utils.python2Blocks?.code || '');
	const known = identifier === 'math' ? mathImports(code, 'module') && !isMathNameRebound(code, 'math')
		: identifier === null && mathImports(code, 'from') && !isMathNameRebound(code, 'isnan');
	if (!known || args?.length !== 1 || args[0].type === 'keyword_argument' || args[0].type === 'list_splat'
		|| args[0].type === 'dictionary_splat') return null;
	return makeBlock('math_steami_isNaN', {}, { NUM: args[0] });
});

// The blocks that stand for a function of Python or of the math module called by its bare name. A call of such a name
// is that block only when the program does not bind the name itself: a variable, a lambda, a parameter, a loop variable
// or an import from another module (`sqrt = lambda a: a * 2`, `def g(sqrt)`, `from mymath import sqrt`, `print = 5`).
// The call then stays code. `from math import sqrt` (the only binding of the name) keeps the block. A function that the
// program defines is handled by the call of that function (steamicc/interfaces#343).
const BARE_FUNCTION_BLOCKS = new Set(['print', 'str', 'int', 'float', 'bool', 'long', 'type', 'len', 'sum', 'max', 'min', 'list',
	'ord', 'abs', 'round', 'map', 'Exception', 'sqrt', 'atan2']);
const BARE_MATH_FUNCTIONS = new Set(['sqrt', 'atan2']);

function fromMathBinds(code, name) {
	return [...String(code || '').matchAll(/^from\s+math\s+import\s+(\([^)]*\)|[^\n]+)/gm)].some((match) => {
		const parsed = parseFromImport(match[0].replace(/\s*\n\s*/g, ' '), ['math']);
		return parsed?.names.some((item) => item.name === name && item.bound === name);
	});
}

// The functions of math and random with a block, and the number of arguments that the block takes; the constants of math.
const MODULE_FUNCTIONS = {
	math: { sin: 1, cos: 1, tan: 1, asin: 1, acos: 1, atan: 1, sqrt: 1, exp: 1, log: 1, log10: 1, floor: 1, ceil: 1, fabs: 1, atan2: 2, isnan: 1 },
	random: { choice: 1, randint: 2, random: 0 },
};
const MODULE_CONSTANTS = { math: new Set(['pi', 'e']) };

/**
 * The module and the name in it of a name that the program imports from math or random (`from math import cos`, also with
 * `as`), or null: a name bound a second time by the program, or hidden by a function, has another meaning.
 */
function importedMathName(bound, node, p2b) {
	const analysis = getSteamiClassAnalysis(p2b);
	if (!analysis || analysis.moduleBindingCount(bound) !== 1 || analysis.isShadowed(bound, node)) return null;
	for (const statement of p2b._moduleChildren || []) {
		if (statement.type !== 'import_from_statement') continue;
		const parsed = parseFromImport(statement.text.replace(/\s*\n\s*/g, ' '), Object.keys(MODULE_FUNCTIONS));
		const found = parsed?.names.find((item) => item.bound === bound);
		if (found) return { module: parsed.module, name: found.name };
	}
	return null;
}

/** `module.name` in place of an imported name. */
function moduleAttribute(node, { module, name }) {
	const attribute = Object.create(node);
	const part = (type, text, children = []) => {
		const made = type === 'attribute' ? attribute : Object.create(node);
		for (const [key, value] of Object.entries({ type, text, children, namedChildren: children.filter((child) => child.type !== '.') })) {
			Object.defineProperty(made, key, { value, enumerable: true });
		}
		return made;
	};
	return part('attribute', `${module}.${name}`, [part('identifier', module), part('.', '.'), part('identifier', name)]);
}

const consumeMathName = (name) => getSteamiState()?.consumedMathNames.add(name);

// `from math import cos` then `cos(a)`: the block of `math.cos(a)`, which imports math itself. A function without a block
// stays code, with its import (steamicc/interfaces#424).
utils.callInterceptors.push((node, parent, p2b) => {
	const callee = node?.children?.[0];
	if (callee?.type === 'attribute' && callee.text === 'math.atan2' && mathImports(p2b.code, 'module') && !isMathNameRebound(p2b.code, 'math')) {
		const [y, x, ...others] = callArgs(node);
		return x && !others.length && !lostArguments([y, x]) ? makeBlock('math_atan2_rad', {}, { X: x, Y: y }) : null;
	}
	if (callee?.type !== 'identifier') return null;
	const imported = importedMathName(callee.text, node, p2b);
	const args = callArgs(node);
	if (!imported || MODULE_FUNCTIONS[imported.module][imported.name] !== args.length || !Object.hasOwn(MODULE_FUNCTIONS[imported.module], imported.name)
		|| lostArguments(args) || args.some((arg) => arg.type === 'keyword_argument')) return null;
	let block;
	if (imported.name === 'isnan') block = makeBlock('math_steami_isNaN', {}, { NUM: args[0] });
	else if (imported.name === 'atan2') block = makeBlock('math_atan2_rad', {}, { X: args[1], Y: args[0] });
	else {
		const call = Object.create(node);
		const attribute = moduleAttribute(callee, imported);
		Object.defineProperty(call, 'children', { value: [attribute, ...node.children.slice(1)], enumerable: true });
		Object.defineProperty(call, 'text', { value: attribute.text + node.text.slice(callee.text.length), enumerable: true });
		block = p2b.determineCallExpressionBlockType(call, parent);
	}
	// without a block of its own, the call would name a module that the program does not import
	if (!block || /^(call_expression|untranslatable)/.test(block.type)) return null;
	consumeMathName(callee.text);
	return block;
});

{
	const p2b = window.Python2Blocks;
	const generic = p2b?.determineIdentifierBlockType;
	if (typeof generic === 'function' && !generic.steamiMathConstants) {
		const mathConstants = function (node, ...rest) {
			const imported = typeof node?.text === 'string' ? importedMathName(node.text, node, this) : null;
			if (!imported || !MODULE_CONSTANTS[imported.module]?.has(imported.name)) return generic.call(this, node, ...rest);
			const block = this.determineAttributeBlockType(moduleAttribute(node, imported), ...rest);
			if (block?.type !== 'math_constant') return generic.call(this, node, ...rest);
			consumeMathName(node.text);
			return block;
		};
		mathConstants.steamiMathConstants = true;
		p2b.determineIdentifierBlockType = mathConstants;
	}
}

utils.callInterceptors.push((node, parent, p2b) => {
	const callee = node?.children?.[0];
	const name = callee?.type === 'identifier' ? callee.text : null;
	if (!name || !BARE_FUNCTION_BLOCKS.has(name) || (p2b._functions && Object.hasOwn(p2b._functions, name))) return null;
	const analysis = getSteamiClassAnalysis(p2b);
	if (!analysis) return null;
	const bindings = analysis.moduleBindingCount(name);
	const own = bindings === 1 && BARE_MATH_FUNCTIONS.has(name) && fromMathBinds(p2b.code, name);
	return analysis.isShadowed(name, node) || (bindings > 0 && !own) ? p2b.untranslatableExpression(node) : null;
});

// Python constructs that the generic translation gets wrong in STeaMi programs.

// The argument filtering of the generic call translation cannot represent
// unpacking in timing calls: they stay as code.
utils.callInterceptors.push((node, parent, p2b) => {
	if (/^(?:u?time\.)?(?:ticks_ms|ticks_diff|sleep(?:_ms|_us)?)$/.test(node.children[0]?.text)
		&& node.children.find((child) => child.type === 'argument_list')?.children
			.some((child) => child.type === 'list_splat' || child.type === 'dictionary_splat')) {
		return p2b.untranslatableExpression(node);
	}
	return null;
});

// The shared translation of a builtin method names its receiver by its code:
// on a list item, `NOMS[choix].lower()` read a variable called `NOMS[choix]`,
// written `NOMS_5Bchoix_5D`. The text methods take the item itself as their
// text; the other builtin methods (append, pop...) stay as code.
const TEXT_METHODS_ON_ANY_VALUE = new Set(['find', 'rfind', 'count', 'replace', 'split', 'upper', 'lower', 'title', 'strip', 'lstrip', 'rstrip']);
const LIST_ITEM_RAW_METHODS = new Set(['append', 'copy', 'extend', 'index', 'insert', 'pop', 'remove', 'reverse', 'sort', 'join']);

utils.callInterceptors.push((node, parent, p2b) => {
	const callee = node.children[0];
	const receiver = callee?.type === 'attribute' ? callee.children?.[0] : null;
	if (receiver?.type !== 'subscript') return null;
	const method = callee.children[2]?.text;
	if (TEXT_METHODS_ON_ANY_VALUE.has(method)) {
		const args = utils.getArgumentList(node.children.find((child) => child.type === 'argument_list')?.children || [], true);
		return utils.prototypeBlocks['list_built_in'](method, receiver, args, parent) || p2b.untranslatableExpression(node);
	}
	return LIST_ITEM_RAW_METHODS.has(method) ? p2b.untranslatableExpression(node) : null;
});

// steamicc/interfaces#159: the list blocks write an index in one of these ways
// (getAdjustedInt of the shared generators): « premier » l[0], « dernier » l[-1],
// « n° » k l[k] or l[int(expression)], « n° depuis la fin » k l[-(k + 1)]. The
// shared translation read any other index as one of them and changed the
// program without a warning: `l[i] = v` became `l[0] = v`, `l[i]` became
// `l[int(i)]`, `l[-i]` became `l[-int(i + 1)]`, `f()[0]` became `f(0)` and
// `x = l.pop()` became `x = l[0]`. An index that the blocks write back the same
// is a block; any other index stays code.

/** The list and the index of `list[index]`, or null (slice, tuple of indexes...). */
function subscriptParts(node) {
	if (node?.type !== 'subscript') return null;
	const parts = (node.children || []).filter((child) => !['[', ']', 'comment'].includes(child.type));
	return parts.length === 2 ? { list: parts[0], index: parts[1] } : null;
}

/** Position of a literal index: `0`, `k`, `-1` or `-k` (decimal integers), or null. */
function literalIndex(node) {
	if (node?.type === 'integer' && /^(0|[1-9]\d*)$/.test(node.text)) {
		return node.text === '0' ? { where: 'FIRST' } : { where: 'FROM_START', at: node };
	}
	const [sign, value] = node?.type === 'unary_operator' ? node.children || [] : [];
	if (sign?.text === '-' && node.children.length === 2 && value?.type === 'integer' && /^[1-9]\d*$/.test(value.text)) {
		return value.text === '1' ? { where: 'LAST' } : { where: 'FROM_END', at: numNode(Number(value.text) - 1) };
	}
	return null;
}

/** Position of `int(expression)`, which the « n° » input writes for a computed index, or null. */
function intIndex(node) {
	if (node?.type !== 'call' || node.children?.[0]?.type !== 'identifier' || node.children[0].text !== 'int') return null;
	const args = callArgs(node);
	if (args.length !== 1 || ['keyword_argument', 'list_splat', 'dictionary_splat'].includes(args[0].type)) return null;
	// int(3) or int(2.5): the block would write the number itself, l[3] or l[2]
	if (['integer', 'float'].includes(unwrapParens(args[0])?.type)) return null;
	const sign = args[0].type === 'unary_operator' ? unwrapParens(args[0].children?.[1]) : null;
	if (['integer', 'float'].includes(sign?.type)) return null;
	return { where: 'FROM_START', at: args[0] };
}

// Functions whose result is an integer, by their full name.
const INTEGER_FUNCTIONS = new Set(['len', 'int', 'ord', 'random.randint', 'random.randrange', 'random.getrandbits', 'math.floor', 'math.ceil',
	'time.ticks_ms', 'time.ticks_us', 'time.ticks_diff', 'time.ticks_add', 'utime.ticks_ms', 'utime.ticks_us', 'utime.ticks_diff', 'utime.ticks_add']);
const INTEGER_OPERATORS = new Set(['+', '-', '*', '//', '%', '&', '|', '^', '<<', '>>']);

/**
 * What the program gives to each name, whatever the function it is in: two variables of the same name are one. A value
 * is a node, `{ item: node }` (an item of this value), `{ parameter, of }`, `{ imported }`, 'integer' or 'unknown'.
 */
function namesOfProgram(p2b) {
	const known = p2b._steamiNames;
	if (known && known.program === p2b._moduleChildren) return known;
	const names = { program: p2b._moduleChildren, values: new Map(), calls: new Map(), escaped: new Set() };
	const give = (name, value) => names.values.set(name, [...(names.values.get(name) || []), value]);
	const giveAll = (target, value) => {
		const targets = [];
		getTargetIdentifiers(target, targets);
		for (const name of targets) give(name, value);
	};
	const elements = (node) => node.children.filter((child) => !['(', ')', '[', ']', ',', 'comment'].includes(child.type));
	const giveValue = (target, value) => {
		if (target.type === 'identifier') {
			give(target.text, value);
			return;
		}
		const [targets, parts] = [target, value].map((node) => (/^(pattern_list|tuple_pattern|expression_list|tuple)$/.test(node.type) ? elements(node) : []));
		if (targets.length && targets.length === parts.length && targets.every((child) => child.type === 'identifier')) {
			targets.forEach((child, i) => give(child.text, parts[i]));
		} else giveAll(target, 'unknown');
	};
	const loop = (target, sequence) => {
		const callee = sequence?.type === 'call' ? sequence.children[0].text : null;
		if (callee === 'range' && target.type === 'identifier') give(target.text, { builtin: 'range' });
		else if (callee === 'enumerate' && /^(pattern_list|tuple_pattern)$/.test(target.type) && elements(target)[0].type === 'identifier') {
			const [index, ...others] = elements(target);
			give(index.text, { builtin: 'enumerate' });
			for (const other of others) giveAll(other, 'unknown');
		} else if (['list', 'tuple'].includes(sequence?.type) && target.type === 'identifier') {
			for (const element of elements(sequence)) give(target.text, element);
		} else giveAll(target, 'unknown');
	};
	const walk = (node, parent) => {
		const children = node.children || [];
		if (node.type === 'assignment') {
			const equal = children.findIndex((child) => child.type === '=');
			if (equal > 0) giveValue(children[0], children[children.length - 1]);
		} else if (node.type === 'augmented_assignment') {
			const operator = children[1].text.slice(0, -1);
			giveAll(children[0], INTEGER_OPERATORS.has(operator) ? children[children.length - 1] : 'unknown');
		} else if (node.type === 'named_expression') {
			giveAll(children[0], children[children.length - 1]);
		} else if (node.type === 'for_statement' || node.type === 'for_in_clause') {
			const start = children.findIndex((child) => child.type === 'for');
			const middle = children.findIndex((child) => child.type === 'in');
			loop(children[start + 1], children[middle + 1]);
		} else if (node.type === 'function_definition' || node.type === 'lambda') {
			const name = node.type === 'lambda' ? null : children.find((child) => child.type === 'identifier').text;
			if (name) give(name, { definition: node });
			const parameters = children.find((child) => /parameters$/.test(child.type));
			const list = elements(parameters || { children: [] });
			const plain = name && parent === null && list.every((child) => ['identifier', 'default_parameter'].includes(child.type));
			const own = [];
			getParamIdentifiers(parameters, own);
			own.forEach((parameter, i) => give(parameter, plain
				? { parameter, position: i, of: name, preset: list[i].type === 'default_parameter' ? list[i].children[list[i].children.length - 1] : null }
				: 'unknown'));
		} else if (node.type === 'class_definition') {
			give(children.find((child) => child.type === 'identifier').text, 'unknown');
		} else if (node.type === 'import_from_statement') {
			const { module, names: imported } = importedNames(node);
			for (const [local, original] of imported) give(local, { imported: `${module}.${original}` });
			return;
		} else if (node.type === 'import_statement') {
			for (const child of children) {
				if (child.type === 'dotted_name') give(child.text.split('.')[0], { module: child.text });
				if (child.type === 'aliased_import') give(child.children[child.children.length - 1].text, { module: child.children[0].text });
			}
			return;
		} else if (node.type === 'delete_statement') {
			// `del l[i]` reads i, `del i` removes it
			for (const child of children) giveAll(child.type === 'expression_list' ? { ...child, type: 'pattern_list' } : child, 'unknown');
		} else if (['as_pattern_target', 'case_pattern'].includes(node.type)) {
			const inside = (child) => {
				if (child.type === 'identifier') give(child.text, 'unknown');
				(child.children || []).forEach(inside);
			};
			inside(node);
		} else if (node.type === 'call' && children[0].type === 'identifier') {
			names.calls.set(children[0].text, [...(names.calls.get(children[0].text) || []), node]);
		} else if (node.type === 'identifier') {
			const definition = parent?.type === 'function_definition';
			const callee = parent?.type === 'call' && parent.children[0] === node;
			const label = ['attribute', 'keyword_argument'].includes(parent?.type) && (parent.children[0] === node) === (parent.type === 'keyword_argument');
			if (!definition && !callee && !label) names.escaped.add(node.text);
		}
		for (const child of children) walk(child, node);
	};
	for (const child of p2b._moduleChildren || []) walk(child, null);
	p2b._steamiNames = names;
	return names;
}

/** The module and the names, [local, original], of `from module import name, other as local`. */
function importedNames(node) {
	const at = node.children.findIndex((child) => child.type === 'import');
	const names = [];
	for (const child of node.children.slice(at + 1)) {
		if (child.type === 'dotted_name') names.push([child.text, child.text]);
		if (child.type === 'aliased_import') names.push([child.children[child.children.length - 1].text, child.children[0].text]);
	}
	return { module: node.children[1].text, names };
}

/** The full name of what is called, `len` or `random.randint`, or null when the program gives the name another meaning. */
function calledFunction(callee, names) {
	if (callee.type === 'identifier') {
		const values = names.values.get(callee.text);
		if (!values) return callee.text;
		return values.length === 1 ? values[0].imported || null : null;
	}
	if (callee.type !== 'attribute' || callee.children[0].type !== 'identifier') return null;
	const values = names.values.get(callee.children[0].text);
	return values?.length === 1 && values[0].module ? `${values[0].module}.${callee.children[2].text}` : null;
}

/** True when an expression can only be an integer: every value that the program gives to its variables is one. */
function isSurelyInteger(node, p2b, seen = new Set()) {
	const names = namesOfProgram(p2b);
	const all = (nodes) => nodes.every((child) => isSurelyInteger(child, p2b, seen));
	const n = unwrapParens(node);
	const children = (n?.children || []).filter((child) => child.type !== 'comment');
	switch (n?.type) {
		case 'integer': return true;
		case 'unary_operator': return all([children[1]]);
		case 'binary_operator': return INTEGER_OPERATORS.has(children[1].text) && all([children[0], children[2]]);
		case 'conditional_expression': return all([children[0], children[4]]);
		case 'assignment': return all([children[children.length - 1]]);
		case 'call': {
			const name = calledFunction(children[0], names);
			const args = callArgs(n);
			if (['abs', 'min', 'max'].includes(name)) return args.length > (name === 'abs' ? 0 : 1) && all(args);
			return name === 'round' ? args.length === 1 : INTEGER_FUNCTIONS.has(name);
		}
		case 'identifier': break;
		default: return false;
	}
	if (seen.has(n.text)) return true;
	seen.add(n.text);
	const values = names.values.get(n.text) || [];
	return values.length > 0 && values.every((value) => {
		if (value.builtin) return !names.values.has(value.builtin);
		if (value.of) return parameterValues(value, names).every((given) => given && isSurelyInteger(given, p2b, seen));
		return !!value.type && isSurelyInteger(value, p2b, seen);
	});
}

/** The values that the calls of the program give to a parameter; null for one that is not known. */
function parameterValues({ parameter, position, of, preset }, names) {
	const calls = names.calls.get(of) || [];
	if (!calls.length || names.escaped.has(of) || names.values.get(of).length !== 1) return [null];
	return calls.map((call) => {
		const args = callArgs(call);
		if (args.some((arg) => ['list_splat', 'dictionary_splat'].includes(arg.type))) return null;
		const named = args.find((arg) => arg.type === 'keyword_argument' && arg.children[0].text === parameter);
		if (named) return named.children[2];
		const plain = args.filter((arg) => arg.type !== 'keyword_argument');
		return plain[position] || preset;
	});
}

/**
 * Position of an index that is not a literal, or null: `int(expression)`, or an integer, which int() does not change
 * (steamicc/interfaces#430). A dictionary has keys, not positions.
 */
function computedIndex(list, index, p2b) {
	const position = intIndex(index);
	if (position || !index) return position;
	// `+1`, `int(2)`: the block would hold a number, and write l[1]
	if (!/[A-Za-z_]/.test(index.text.replace(/\bint\b/g, ''))) return null;
	const values = list.type === 'identifier' ? namesOfProgram(p2b).values.get(list.text) || [] : [];
	if (values.some((value) => /^dictionary/.test(value.type) || (value.type === 'call' && /dict$/i.test(value.children[0].text)))) return null;
	return isSurelyInteger(index, p2b) ? { where: 'FROM_START', at: index } : null;
}

/** The block of an item of `list` at `position`: read (lists_getIndex, text_charAt) or written (lists_setIndex). */
function itemBlock(type, list, position, extra = {}) {
	const listInput = type === 'lists_setIndex' ? 'LIST' : 'VALUE';
	const statementsNode = { [listInput]: list, ...(extra.statementsNode || {}) };
	if (position.at) statementsNode.AT = position.at;
	const values = {};
	for (const key of Object.keys(statementsNode)) values[key] = null;
	return {
		type,
		fields: { ...(extra.fields || {}), WHERE: position.where },
		values,
		mutations: { ...(extra.mutations || {}), at: position.at ? 'true' : 'false' },
		statementsNode,
		statement: null,
	};
}

// Reading an item: `l[int(i)]` is « obtenir l'élément n° i » (on a text,
// « obtenir la lettre n° i »), also on an item of a list of lists. Literal
// indexes of a variable keep the shared translation, which writes them back.
{
	const p2b = window.Python2Blocks;
	const generic = p2b?.determineSubscriptExpressionBlockType;
	if (typeof generic !== 'function') warnMissingOverride('determineSubscriptExpressionBlockType');
	if (typeof generic === 'function' && !generic.steamiListIndex) {
		const listIndex = function (node, ...rest) {
			const parts = subscriptParts(node);
			if (!parts) return generic.call(this, node, ...rest);
			if (parts.index.type === 'slice') {
				// the shared translation only finds a list that is a name, a text or a call, and bounds without a call: any
				// other slice lost its list (`[f(1), 2][1:]` gave `[][1:]`, steamicc/interfaces#63)
				const bounds = parts.index.children.filter((child) => child.type !== ':');
				const known = ['identifier', 'string', 'call'].includes(parts.list.type)
					&& bounds.every((bound) => ['integer', 'identifier', 'unary_operator'].includes(bound.type));
				return known ? generic.call(this, node, ...rest) : this.untranslatableExpression(node);
			}
			if (this.toolboxBlocks?.has('dictionaries_get_item') && this.dictionarySubscript(node)) return generic.call(this, node, ...rest);
			const { list, index } = parts;
			// a key of a dictionary (string): code, also of a call (the shared
			// translation passed the key to the call)
			if (index.type === 'string') return list.type === 'call' ? this.untranslatableExpression(node) : generic.call(this, node, ...rest);
			const literal = literalIndex(index);
			if (literal && (list.type === 'identifier' || list.type === 'string')) return generic.call(this, node, ...rest);
			const position = literal || computedIndex(list, index, this);
			if (!position || !['identifier', 'subscript'].includes(list.type)) return this.untranslatableExpression(node);
			if (list.type === 'identifier' && this._variables[list.text]?.type === 'string') {
				return itemBlock('text_charAt', list, position);
			}
			return itemBlock('lists_getIndex', list, position, { fields: { MODE: 'GET' } });
		};
		listIndex.steamiListIndex = true;
		p2b.determineSubscriptExpressionBlockType = listIndex;
	}
}

// Writing an item: `l[int(i)] = v` is « mettre l'élément n° i à v ».
utils.assignmentInterceptors.push((node, p2b) => {
	const [target, operator, value] = node.children || [];
	if (node.children?.length !== 3 || operator?.type !== '=' || target?.type !== 'subscript') return null;
	const parts = subscriptParts(target);
	if (!parts || ['slice', 'expression_list'].includes(parts.index.type)) return p2b.untranslatableBlock(node);
	if (p2b.toolboxBlocks?.has('dictionaries_update_item') && p2b.dictionarySubscript(target)) return null;
	const { list, index } = parts;
	// a key of a dictionary (string): kept as code by the shared translation
	if (index.type === 'string') return null;
	const literal = literalIndex(index);
	if (literal && list.type === 'identifier') return null;
	const position = literal || computedIndex(list, index, p2b);
	if (!position || !['identifier', 'subscript'].includes(list.type)) return p2b.untranslatableBlock(node);
	return itemBlock('lists_setIndex', list, position, { fields: { MODE: 'SET' }, statementsNode: { TO: value } });
});

// pop(): as a value, « obtenir et supprimer l'élément » at the index it names;
// as a statement at int(i), « supprimer l'élément n° i ». The shared statement
// translation writes back pop(), pop(0), pop(k) and pop(-k).
utils.callInterceptors.push((node, parent, p2b) => {
	const callee = node.children[0];
	const list = callee?.type === 'attribute' ? callee.children?.[0] : null;
	if (list?.type !== 'identifier' || callee.children[2]?.text !== 'pop') return null;
	if (p2b._dictionary?.[list.text]) return null;
	const args = callArgs(node);
	if (args.length > 1) return null;
	let position;
	if (args.length === 0) {
		position = { where: 'LAST' };
	} else {
		position = computedIndex(list, args[0], p2b);
		const literal = literalIndex(args[0]);
		// pop(-1) is written « depuis la fin » n° 0, which the block writes as pop(-1)
		if (literal?.where === 'LAST') position = { where: 'FROM_END', at: numNode(0) };
		else if (literal) position = literal;
	}
	// a statement of its own: the shared translation (list_built_in) also took
	// the call in `print(l.pop())` for one, and plugged a statement into print
	const standAlone = parent?.type === 'block' || parent?.type === 'statement'
		|| (parent?.type === 'expression_statement' && parent.children?.[0]?.text === node.text);
	if (standAlone) {
		if (!computedIndex(list, args[0], p2b) || literalIndex(args[0])) return null;
		return itemBlock('lists_getIndex', list, position, { fields: { MODE: 'REMOVE' }, mutations: { statement: 'true', mode: 'true' } });
	}
	if (!position) return p2b.untranslatableExpression(node);
	return itemBlock('lists_getIndex', list, position, { fields: { MODE: 'GET_REMOVE' }, mutations: { statement: 'false', mode: 'true' } });
});

// The shared translation of `.format()` (ast_list.js) only round-trips the text
// join block, `('{}' * N).format(a, b, ...)` with string and name arguments: any
// other call loses its format string (`"{:.1f}".format(v)` became `str(v)`) or its
// other arguments. Those calls stay as code (steamicc/interfaces#73).
function isTextJoinFormat(node) {
	const receiver = unwrapParens(node.children[0].children[0]);
	if (receiver?.type !== 'binary_operator' || receiver.children?.[1]?.type !== '*') return false;
	const [template, , count] = receiver.children;
	const args = callArgs(node);
	return stringLiteralValue(template) === '{}' && count?.type === 'integer' && Number(count.text) === args.length
		&& args.length >= 3 && args.every((arg) => arg.type === 'string' || arg.type === 'identifier');
}

// A `.format()` whose fields are all `{}` (`'Nombre : {}'.format(n)`) is a text
// join: the texts between the fields and the arguments, in order. `{{` and `}}`
// are the text `{` and `}`. A field with a format (`{:.1f}`, `{:02d}`) is the block
// that writes this format, around its argument (see formatNode). Any other field (`{0}`, `{nom}`, `{:6.1f}`), a stray
// brace, a text with an escape sequence or an argument that is not a plain
// positional value gives null: the call stays as code, with no text lost.
// A template that is a single field with a format gives that block alone.
function plainFormatItems(node) {
	const callee = node.children[0];
	const template = formatTemplateValue(callee.children[0]);
	const args = callArgs(node);
	if (template === null || args.length === 0
		|| args.some((arg) => ['keyword_argument', 'list_splat', 'dictionary_splat'].includes(arg.type))) return null;
	const texts = [''];
	const formats = [];
	let fields = 0;
	for (let i = 0; i < template.length; i++) {
		const pair = template.slice(i, i + 2);
		const field = /^\{(?::([^{}]+))?\}/.exec(template.slice(i));
		if (pair === '{{' || pair === '}}') {
			texts[fields] += template[i];
			i++;
		} else if (field) {
			fields++;
			formats.push(field[1] ?? null);
			texts.push('');
			i += field[0].length - 1;
		} else if (template[i] === '{' || template[i] === '}') {
			return null;
		} else {
			texts[fields] += template[i];
		}
	}
	if (fields !== args.length) return null;
	const items = [];
	args.forEach((arg, i) => {
		if (texts[i] !== '') items.push(templateTextNode(texts[i]));
		items.push(formats[i] === null ? arg : formatNode(arg, formats[i]));
	});
	if (items.includes(null)) return null;
	if (texts[fields] !== '') items.push(templateTextNode(texts[fields]));
	return items;
}

// The text of the template of a format() call, with the escape sequences it holds decoded, or null. The text block
// writes back a line feed, a tab, a backslash and the quotes as they were written: any other escape (a hexadecimal or
// unicode one, a carriage return, a null, a backslash at the end of a line) stays code, and so does a bytes or f-string.
// A raw string is its text (steamicc/interfaces#333).
const TEMPLATE_ESCAPES = { '\\n': '\n', '\\t': '\t', '\\\\': '\\', "\\'": "'", '\\"': '"' };
function formatTemplateValue(node) {
	const n = unwrapParens(node);
	if (!n || n.type !== 'string') return null;
	const parts = n.children || [];
	const raw = /^[rR]/.test(parts[0]?.text || '');
	if (parts[0]?.type !== 'string_start' || !/^[rR]?("|'|"""|''')$/.test(parts[0].text) || parts[parts.length - 1]?.type !== 'string_end') return null;
	// the escape sequences are inside the string_content parts: read the text of the literal itself
	if (!parts.slice(1, -1).every((part) => part.type === 'string_content')) return null;
	const content = parts.slice(1, -1).map((part) => part.text).join('');
	return raw ? content : decodeTemplate(content);
}

function decodeTemplate(content) {
	let supported = true;
	const text = content.replace(/\\([\s\S])/g, (escape) => {
		if (!(escape in TEMPLATE_ESCAPES)) supported = false;
		return TEMPLATE_ESCAPES[escape] ?? escape;
	});
	return supported ? text : null;
}

// The items of the text join that says an f-string, or texts written side by side (`'a' f'{x}'`), like the ones of a
// format(): the texts, the values, and the block of its format around a value (`{x:.1f}`, `{x:02d}`). Null for what the blocks cannot
// say (`{x!r}`, `{x=}`, any other format, an escape that the text block does not write, bytes): the text stays code
// (steamicc/interfaces#428).
function joinedTextItems(node) {
	const items = [];
	let text = '';
	const endText = () => {
		if (text !== '') items.push({ ...templateTextNode(text), joinedText: text });
		text = '';
	};
	for (const string of node.type === 'concatenated_string' ? node.children : [node]) {
		if (string.type === 'comment') return null;
		const parts = string.children || [];
		const prefix = /^([rRuUfF]*)("|'|"""|''')$/.exec(parts[0]?.text || '')?.[1];
		if (prefix === undefined || parts[parts.length - 1]?.type !== 'string_end') return null;
		for (const part of parts.slice(1, -1)) {
			if (part.type === 'string_content') {
				const content = /r/i.test(prefix) ? part.text : decodeTemplate(part.text);
				if (content === null) return null;
				text += /f/i.test(prefix) ? content.replace(/([{}])\1/g, '$1') : content;
				continue;
			}
			if (part.type !== 'interpolation') return null;
			const [value, ...rest] = part.children.filter((child) => child.type !== '{' && child.type !== '}');
			if (!value || rest.length > 1 || ['expression_list', 'yield', 'list_splat', 'comment'].includes(value.type)) return null;
			const format = rest[0]?.text ?? '';
			const item = format === '' || format === '!s' ? value : formatNode(value, format.slice(1));
			if (!item || format[0] === '!' && format !== '!s') return null;
			endText();
			items.push(item);
		}
	}
	endText();
	return items;
}

function joinedTextBlock(node) {
	const items = joinedTextItems(node);
	if (!items) return null;
	// a text alone, without any value
	if (items.every((item) => item.joinedText)) return makeBlock('text', { TEXT: items[0]?.joinedText ?? '' });
	if (items.length === 1 && items[0].type === 'learned_block') return items[0].block;
	return utils.prototypeBlocks['text_join_simple']('text_join', null, null, null, items, null);
}

// A text of the template, as a text block when it holds a character that a program writes with an escape.
function templateTextNode(text) {
	if (!/[\\\n\t]/.test(text)) return strNode(text);
	return { type: 'learned_block', text: '', children: [], block: makeBlock('text', { TEXT: text }) };
}

// The block that writes `'{:format}'.format(x)`, as a node that stands for a block already built: `.Nf` (N from 0 to 6) is
// the decimals block, `d`, `Nd` and `0Nd` (N from 2 to 19) the integer block, all with an optional `+`. Null for any other
// format.
function formatNode(value, format) {
	const decimals = /^(\+)?\.([0-6])f$/.exec(format);
	const integer = /^(\+)?(?:(0)?([2-9]|1\d))?d$/.exec(format);
	if (!decimals && !integer) return null;
	const SIGN = (decimals || integer)[1] ? 'TRUE' : 'FALSE';
	const block = decimals
		? makeBlock('text_steami_formatDecimals', { DECIMALS: decimals[2], SIGN }, { VALUE: value })
		: makeBlock('text_steami_formatInteger',
			{ WIDTH: integer[3] || '1', FILL: integer[3] && !integer[2] ? 'SPACES' : 'ZEROS', SIGN }, { VALUE: value });
	return { type: 'learned_block', text: '', children: [], block };
}

utils.callInterceptors.push((node, parent, p2b) => {
	const callee = node.children[0];
	if (callee?.type !== 'attribute' || callee.children?.[2]?.text !== 'format') return null;
	// a comment between the arguments would be lost, with the text join as with any block
	if (node.children.some((child) => child.type === 'argument_list' && child.children?.some((c) => c.type === 'comment'))) {
		return p2b.untranslatableExpression(node);
	}
	if (isTextJoinFormat(node)) return null;
	const items = plainFormatItems(node);
	if (items?.length === 1 && items[0].type === 'learned_block') return items[0].block;
	if (items) return utils.prototypeBlocks['text_join_simple']('text_join', null, null, null, items, null);
	return p2b.untranslatableExpression(node);
});

// The shared `print(x)` translation (ast_communication.js) removes every quote
// from the text of its argument. A string is translated from its content, but
// an argument kept as code is written from that text: `print("{:.1f}".format(v))`
// would give `print(str({:.1f}.format(v)))`. Give such an argument its text back.
function hasEscapedText(node) {
	return (node.children || []).some((child) => child.type === 'string'
		&& child.children?.[1]?.children?.some((part) => part.type === 'escape_sequence'));
}
// The shared translation reads the first text of an f-string only: `print(x + f'\n{y}')` lost y.
function holdsFString(node) {
	return (node.type === 'string_start' && /f/i.test(node.text)) || (node.children || []).some(holdsFString);
}
function isValueThenNewlines(node) {
	const [value, operator, text] = node.children || [];
	const parts = text?.type === 'string' ? text.children?.[1]?.children : null;
	return node.children.length === 3 && operator?.type === '+' && value?.type !== 'binary_operator'
		&& parts?.length > 0 && parts.every((part) => part.type === 'escape_sequence' && part.text === '\\n');
}
const sharedPrint = utils.prototypeBlocks.print;
if (typeof sharedPrint === 'function') {
	utils.prototypeBlocks.print = function (type, fields, values, mutations, statementsNode, statement) {
		// The shared translation reads a text with an escape sequence in a join as
		// lines to add after the value (`print(x + '\n')`) and drops the rest of
		// the join: `print('a\tb' + str(n))` became `print(str(n) + '\n')`. Any
		// other join is printed as it is.
		const joined = statementsNode?.length === 1 && statementsNode[0]?.type === 'binary_operator' ? statementsNode[0] : null;
		if (joined && (holdsFString(joined) || (hasEscapedText(joined) && !isValueThenNewlines(joined)))) {
			return {
				type: 'communication_serialWrite',
				fields: {},
				values: { TEXT: null },
				mutations: { newlines: false },
				statementsNode: { TEXT: joined },
				statement: null,
			};
		}
		// print(*values): the text block would write print(str(*values)), and print(a, *values) lost the values
		const args = allCallArgs(statementsNode);
		if (args.length && lostArguments(statementsNode)) {
			const inputs = Object.fromEntries(args.map((arg, index) => [`items${index}`, arg]));
			return { ...makeBlock('print_with_separator', {}, inputs), mutations: { items: args.length } };
		}
		const argument = statementsNode?.length === 1 && statementsNode[0]?.type !== 'string' ? statementsNode[0] : null;
		const text = argument?.text;
		const block = sharedPrint.call(this, type, fields, values, mutations, statementsNode, statement);
		if (argument && typeof text === 'string') argument.text = text;
		return block;
	};
}

// Options of the comparison blocks (the last four are offered in Python only).
const COMPARISON_OPTIONS = {
	'==': 'EQ', '!=': 'NEQ', '<': 'LT', '<=': 'LTE', '>': 'GT', '>=': 'GTE', is: 'IS', 'is not': 'ISNOT', in: 'IN', 'not in': 'NOTIN',
};

/** The values and the operators of a comparison: `is not` and `not in` are one operator, in one or two nodes. */
function comparisonParts(node) {
	const operands = [];
	const operators = [];
	let words = [];
	for (const child of node.children) {
		if (child.type === 'comment') continue;
		if (Object.hasOwn(COMPARISON_OPTIONS, child.type) || child.type === 'not') {
			words.push(child.text);
			continue;
		}
		if (words.length) operators.push(words.join(' '));
		words = [];
		operands.push(child);
	}
	return { operands, operators };
}

/** A value of a comparison without its parentheses: the block writes them again where Python needs them. */
function comparisonOperand(node) {
	const inner = unwrapParens(node);
	return ['identifier', 'integer', 'float', 'call', 'attribute', 'binary_operator', 'unary_operator', 'subscript', 'comparison_operator',
		'boolean_operator', 'not_operator'].includes(inner?.type) ? inner : node;
}

utils.binaryExpressionInterceptors.push((node, p2b) => {
	if (node.type === 'comparison_operator') {
		const { operands, operators } = comparisonParts(node);
		const names = operators.map((operator) => COMPARISON_OPTIONS[operator]);
		// `a < b < c`: the block of two comparisons writes it as it is, so its middle operand is evaluated once and the
		// last one only if needed. A longer chain has no block: code.
		if (operators.length === 2 && names.every(Boolean)) {
			const [A, B, C] = operands.map(comparisonOperand);
			return makeBlock('logic_compare_2', { OP0: names[0], OP1: names[1] }, { A, B, C });
		}
		if (operators.length > 1) return p2b.untranslatableExpression({ ...node, text: `(${node.text})` });
		if (['IN', 'NOTIN'].includes(names[0])) {
			const [A, B] = operands.map(comparisonOperand);
			return makeBlock('logic_compare', { OP: names[0] }, { A, B });
		}
	}
	// Integer quotient: a dedicated block.
	if (node.children?.[1]?.text === '//') {
		const [left, right] = p2b.binaryOperands(node);
		return {
			type: 'math_steami_quotient',
			fields: {},
			values: { DIVIDEND: null, DIVISOR: null },
			mutations: null,
			statementsNode: { DIVIDEND: left, DIVISOR: right },
			statement: null,
		};
	}
	return null;
});

// `-x`, `-(a + b)`: the opposite, an option of the maths block. A negative number is a number block (shared
// translation). The input of the block takes a number: the opposite of a condition stays code, as `+x` and `~x`.
{
	const p2b = window.Python2Blocks;
	const generic = p2b?.determineUnaryExpressionBlockType;
	if (typeof generic !== 'function') warnMissingOverride('determineUnaryExpressionBlockType');
	if (typeof generic === 'function' && !generic.steamiOpposite) {
		const opposite = function (node, ...rest) {
			const parts = (node.children || []).filter((child) => child.type !== 'comment');
			const value = unwrapParens(parts[1]);
			if (parts.length !== 2 || parts[0].type !== '-' || ['integer', 'float'].includes(parts[1].type)
				|| !['identifier', 'call', 'attribute', 'subscript', 'binary_operator', 'unary_operator', 'integer', 'float'].includes(value?.type)) {
				return generic.call(this, node, ...rest);
			}
			return makeBlock('math_single', { OP: 'NEG' }, { NUM: value });
		};
		opposite.steamiOpposite = true;
		p2b.determineUnaryExpressionBlockType = opposite;
	}
}

// Calls that give a new list, set...: `x *= 2` changes such an object itself.
const MUTABLE_CONSTRUCTORS = new Set(['list', 'sorted', 'set', 'dict', 'bytearray', 'array', 'deque']);

/** True when a variable of the program may hold an object that `x *= y` or `x -= y` changes in place (a list, a set...). */
function mayHoldMutable(name, p2b) {
	const values = [];
	let unknown = false;
	const functions = new Set();
	const walk = (node) => {
		if (node.type === 'function_definition' || node.type === 'lambda') {
			if (node.type === 'function_definition') functions.add(node.children.find((child) => child.type === 'identifier')?.text);
			const parameters = [];
			getParamIdentifiers(node.children.find((child) => /parameters$/.test(child.type)), parameters);
			if (parameters.includes(name)) unknown = true;
		} else if (node.type === 'assignment' || node.type === 'named_expression') {
			const targets = [];
			getTargetIdentifiers(node.children[0], targets);
			if (targets.includes(name)) {
				if (node.children[0].type === 'identifier') values.push(node.children[node.children.length - 1]);
				else unknown = true;
			}
		} else if (node.type === 'for_statement' || node.type === 'for_in_clause') {
			const targets = [];
			getTargetIdentifiers(node.children[node.children.findIndex((child) => child.type === 'for') + 1], targets);
			// the numbers of range()
			const sequence = node.children[node.children.findIndex((child) => child.type === 'in') + 1];
			if (targets.includes(name) && !(sequence?.type === 'call' && sequence.children[0].text === 'range')) unknown = true;
		}
		for (const child of node.children || []) walk(child);
	};
	for (const child of p2b._moduleChildren || []) walk(child);
	if (unknown) return true;
	// what gives a number, a text or a condition, whatever the names in it
	const immutable = (value) => {
		const node = unwrapParens(value);
		if (['integer', 'float', 'string', 'true', 'false', 'none', 'comparison_operator', 'not_operator', 'unary_operator'].includes(node?.type)) return true;
		if (node?.type === 'identifier') return node.text === name;
		if (node?.type === 'binary_operator') return ['/', '//', '%', '-', '**'].includes(node.children[1].type) || immutable(node.children[0]) && immutable(node.children[2]);
		if (node?.type === 'conditional_expression') return immutable(node.children[0]) && immutable(node.children[node.children.length - 1]);
		if (node?.type !== 'call') return false;
		const callee = node.children[0];
		return callee.type === 'attribute' || (callee.type === 'identifier' && !MUTABLE_CONSTRUCTORS.has(callee.text) && !functions.has(callee.text));
	};
	return !values.every(immutable);
}

/** True when the program gives a set to the variable. */
function holdsSet(name, p2b) {
	const gives = (node) => (node.type === 'assignment' && node.children[0].text === name
		&& /^(\{(?![^{}]*:)|(frozen)?set\()/.test(node.children[node.children.length - 1].text))
		|| (node.children || []).some(gives);
	return (p2b._moduleChildren || []).some(gives);
}

// `x -= 1`, `x *= 2`, `x /= 2`, `x //= 2`, `x %= 2`: set the variable to `x - 1`... (`x += 1` has its own block). On a
// list or a set, Python changes the object itself, which its other names see: such a statement stays code.
{
	const p2b = window.Python2Blocks;
	const generic = p2b?.determineAugmentedAssignmentBlockType;
	if (typeof generic !== 'function') warnMissingOverride('determineAugmentedAssignmentBlockType');
	if (typeof generic === 'function' && !generic.steamiOperations) {
		const operations = function (node, ...rest) {
			const [target, operator, value] = (node.children || []).filter((child) => child.type !== 'comment');
			const name = target?.text;
			if (target?.type !== 'identifier' || !['-=', '*=', '/=', '//=', '%='].includes(operator?.type) || !value) return generic.call(this, node, ...rest);
			// only a list has `*=`, only a set has `-=`: a parameter is a number for the others
			if (operator.type === '*=' && mayHoldMutable(name, this)) return generic.call(this, node, ...rest);
			if (operator.type === '-=' && holdsSet(name, this)) return generic.call(this, node, ...rest);
			const derived = (type, text, children) => {
				const made = Object.create(node);
				for (const [key, own] of Object.entries({ type, text, children, namedChildren: children.filter((child) => /^[a-z]/.test(child.type)) })) {
					Object.defineProperty(made, key, { value: own, enumerable: true });
				}
				return made;
			};
			const sign = (text) => derived(text, text, []);
			const right = ['identifier', 'integer', 'float', 'call', 'attribute', 'subscript', 'parenthesized_expression'].includes(value.type)
				? value : derived('parenthesized_expression', `(${value.text})`, [sign('('), value, sign(')')]);
			const operation = derived('binary_operator', `${name} ${operator.type.slice(0, -1)} ${right.text}`, [target, sign(operator.type.slice(0, -1)), right]);
			const id = this.getVariableID(name) || this.declareBlocklyVariable(name, null);
			return makeBlock('variables_set', { VAR: { name: 'VAR', id, value: name } }, { VALUE: operation });
		};
		operations.steamiOperations = true;
		p2b.determineAugmentedAssignmentBlockType = operations;
	}
}

// Parenthesized comparisons, boolean operations and negations are operands of
// the arithmetic and logic blocks (ast.unparse writes `a and (not b)`).
utils.binaryOperandTypes.push('comparison_operator', 'boolean_operator', 'not_operator', 'unary_operator', 'conditional_expression');

// `try: ... finally:` (e.g. turning the LED off) uses the finally option of the try block.
utils.translateFinallyClause = true;

// The global block holds one name: `global temp, hum` kept only the last one
// (`global hum`). A statement with several names becomes one block per name
// (`global temp` then `global hum`), in a function, in a nested function or at
// the module level. Whatever statement list is not split keeps the statement as code.
{
	const p2b = window.Python2Blocks;
	const serialize = p2b?.serializeMultipleNodes;
	if (typeof serialize !== 'function') warnMissingOverride('serializeMultipleNodes');
	if (typeof serialize === 'function' && !serialize.steamiSplitsGlobal) {
		const splitGlobal = (node) => {
			const names = node?.type === 'global_statement' ? (node.children || []).filter((child) => child.type === 'identifier') : [];
			if (names.length < 2) return [node];
			return names.map((name) => {
				const single = Object.create(node);
				single.children = [(node.children || []).find((child) => child.text === 'global') || { type: 'global', text: 'global' }, name];
				single.namedChildren = [name];
				single.text = `global ${name.text}`;
				return single;
			});
		};
		const splitsGlobal = function (nodes, ...rest) {
			return serialize.call(this, Array.isArray(nodes) ? nodes.flatMap(splitGlobal) : nodes, ...rest);
		};
		splitsGlobal.steamiSplitsGlobal = true;
		p2b.serializeMultipleNodes = splitsGlobal;
	}
}
{
	const p2b = window.Python2Blocks;
	const generic = p2b?.determineGlobalBlockType;
	if (typeof generic !== 'function') warnMissingOverride('determineGlobalBlockType');
	if (typeof generic === 'function' && !generic.steamiKeepsAllNames) {
		const keepsAllNames = function (node, ...rest) {
			const names = (node.children || []).filter((child) => child.type === 'identifier');
			return names.length > 1 ? this.untranslatableBlock(node) : generic.call(this, node, ...rest);
		};
		keepsAllNames.steamiKeepsAllNames = true;
		p2b.determineGlobalBlockType = keepsAllNames;
	}
}

// A block that writes `name(a, b, ...)`, with a block for each argument.
function genericCallBlock(name, args) {
	const inputs = Object.fromEntries(args.map((arg, index) => [`items${index}`, arg]));
	return { ...makeBlock('call_expression_editable_return', { NAME: name }, inputs), mutations: { items: args.length } };
}

// max(), min() and sum() have a block for a list only, and the shared translation
// gave it the first argument of any call: `max(a, b)` became `max(a)`. A call with
// several values keeps them all, in the min / max block. The constrain block stands for
// `min(max(value, low), high)` only (steamicc/interfaces#245).
function isConstrain(name, args) {
	const inner = unwrapParens(args[0]);
	if (name !== 'min' || args.length !== 2 || inner !== args[0] || inner?.type !== 'call' || inner.children[0]?.text !== 'max') return false;
	const bounds = callArgs(inner);
	return bounds.length === 2 && utils.getArgumentList(bounds).length === 2
		&& bounds.every((arg) => arg.type !== 'keyword_argument' && arg.type !== 'parenthesized_expression');
}

for (const name of ['max', 'min', 'sum']) {
	const listBlock = utils.prototypeBlocks[name];
	if (typeof listBlock !== 'function') continue;
	utils.prototypeBlocks[name] = function (type, identifier, values, mutations, statementsNode, ...rest) {
		// a method of an object (`stats.max(1, 2)`), or a call without a list of arguments
		if (identifier || !statementsNode) return null;
		if (lostArguments(statementsNode) || statementsNode.some((arg) => arg.type === 'keyword_argument')) return rawCall(name, statementsNode);
		if (statementsNode.length === 1 || isConstrain(name, statementsNode)) {
			return listBlock.call(this, type, identifier, values, mutations, statementsNode, ...rest);
		}
		// the min / max block of several values, when the toolbox has it
		const minMax = name === 'sum' ? null : listBlock.call(this, type, identifier, values, mutations, statementsNode, ...rest);
		return minMax?.type === 'math_min_max' ? minMax : genericCallBlock(name, statementsNode);
	};
}

// The generic call blocks only take some kinds of arguments: `tuple(f(x) for x in l)`
// became `tuple()`, `f(*args)` became `f()`. Such a call stays code
// (steamicc/interfaces#62, steamicc/interfaces#245).
{
	const p2b = window.Python2Blocks;
	const generic = p2b?.determineCallExpressionBlockType;
	if (typeof generic === 'function' && !generic.steamiKeepsArguments) {
		const keepsArguments = function (node, ...rest) {
			const block = generic.call(this, node, ...rest);
			if (!/^(call_expression|procedures_call)/.test(block?.type) || typeof node.text !== 'string') return block;
			const args = callArgs(node);
			const lost = node.children.some((child) => child.type === 'generator_expression')
				|| utils.getArgumentList(args, true).length !== args.length;
			return lost ? this.untranslatableExpression(node) : block;
		};
		keepsArguments.steamiKeepsArguments = true;
		p2b.determineCallExpressionBlockType = keepsArguments;
	}
}

// The shared translation took the value of a keyword argument for its name when
// the value is a name too: `f(fill=flag)` became `f(flag==)` (steamicc/interfaces#62).
{
	const p2b = window.Python2Blocks;
	const generic = p2b?.determineKeywordArgumentBlockType;
	if (typeof generic !== 'function') warnMissingOverride('determineKeywordArgumentBlockType');
	if (typeof generic === 'function' && !generic.steamiKeepsNames) {
		const keepsNames = function (node, ...rest) {
			const [name, , value] = node.children || [];
			if (node.children?.length !== 3 || name.type !== 'identifier') return generic.call(this, node, ...rest);
			return makeBlock('keyword_argument', { NAME: name.text }, { VALUE: value });
		};
		keepsNames.steamiKeepsNames = true;
		p2b.determineKeywordArgumentBlockType = keepsNames;
	}
}

// The shared translation moves every import to the head of the program and
// leaves `pass` in its place: an import inside a try, an if or a with lost its
// protection (`except ImportError` no longer caught it). An import below the
// top level stays code, where it is (steamicc/interfaces#192).
{
	const p2b = window.Python2Blocks;
	const generic = p2b?.determineImportBlockType;
	if (typeof generic !== 'function') warnMissingOverride('determineImportBlockType');
	if (typeof generic === 'function' && !generic.steamiKeepsNestedImports) {
		const keepsNestedImports = function (node, ...rest) {
			return node.start?.column > 0 ? this.untranslatableBlock(node) : generic.call(this, node, ...rest);
		};
		keepsNestedImports.steamiKeepsNestedImports = true;
		p2b.determineImportBlockType = keepsNestedImports;
	}
}

// The procedure blocks hold plain parameter names: `def f(r, s=3):` came back
// as `def f(r):` and a call `f(1)` that worked raised a TypeError. A function
// with another kind of parameter (default value, annotation, *args, **kwargs,
// a lone * or /) stays code, with its calls (steamicc/interfaces#193).
const PLAIN_PARAMETER_TOKENS = new Set(['identifier', '(', ')', ',', 'comment']);
{
	const p2b = window.Python2Blocks;
	const generic = p2b?.determineFunctionBlockType;
	if (typeof generic !== 'function') warnMissingOverride('determineFunctionBlockType');
	if (typeof generic === 'function' && !generic.steamiKeepsParameterForms) {
		const keepsParameterForms = function (node, ...rest) {
			const parameters = node.children?.find((child) => child.type === 'parameters');
			const plain = (parameters?.children || []).every((child) => PLAIN_PARAMETER_TOKENS.has(child.type));
			return plain ? generic.call(this, node, ...rest) : this.untranslatableBlock(node);
		};
		keepsParameterForms.steamiKeepsParameterForms = true;
		p2b.determineFunctionBlockType = keepsParameterForms;
	}
}

// The text of a Python string literal: each escape sequence is the character it
// stands for, so that the text generator writes it back once (`'\n'`, not `'\\n'`).
const PYTHON_SIMPLE_ESCAPES = { '\n': '', '\\': '\\', "'": "'", '"': '"', a: '\x07', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t', v: '\v' };
function decodePythonEscapes(text) {
	return text.replace(/\\(x[0-9a-fA-F]{2}|u[0-9a-fA-F]{4}|U[0-9a-fA-F]{8}|[0-7]{1,3}|[\s\S])/g, (escape, code) => {
		if (/^[xuU]/.test(code) && code.length > 1) return String.fromCodePoint(parseInt(code.slice(1), 16));
		if (/^[0-7]+$/.test(code)) return String.fromCodePoint(parseInt(code, 8));
		return code in PYTHON_SIMPLE_ESCAPES ? PYTHON_SIMPLE_ESCAPES[code] : escape;
	});
}

// A plain string literal keeps the quote characters of its text: the generic
// conversion removes every quote, so "l'ecran" would become "lecran" and the
// code regenerated by the blocks would differ from the program.
{
	const p2b = window.Python2Blocks;
	const generic = p2b?.determineStringLiteralBlockType;
	if (typeof generic !== 'function') warnMissingOverride('determineStringLiteralBlockType');
	if (typeof generic === 'function' && !generic.steamiKeepsQuotes) {
		const keepsQuotes = function (node, ...rest) {
			if (/f/i.test(node.children?.[0]?.type === 'string_start' ? node.children[0].text : '')) {
				return joinedTextBlock(node) || this.untranslatableExpression(node);
			}
			const result = generic.call(this, node, ...rest);
			// Line breaks alone between texts joined with + (steamicc/interfaces#164): the
			// « saut de ligne » block is written "\n" and the join adds str() around it;
			// the text block is written '\n', as the program wrote it.
			const joined = result?.type === 'text_newline' && rest[0]?.type === 'binary_operator'
				&& rest[0].children?.[1]?.type === '+';
			const escapedPlain = result?.type === 'untranslatable_expression';
			if ((result?.type !== 'text' && !joined && !escapedPlain) || node.is_exec) return result;
			const parts = node.children || [];
			const start = parts.find((c) => c.type === 'string_start')?.text || '';
			const end = parts.find((c) => c.type === 'string_end')?.text || '';
			if (!/^("|')$/.test(start) || end !== start) return result;
			if (!parts.every((c) => ['string_start', 'string_content', 'string_end', 'escape_sequence'].includes(c.type))) return result;
			// The text between the quotes, read from the parts: the generic print
			// conversion removes the quotes from node.text itself, so slicing it
			// would lose the first and last characters ('no result' -> 'o resul').
			const inner = parts.filter((c) => c.type === 'string_content' || c.type === 'escape_sequence')
				.map((c) => c.text).join('');
			// The XML of the blocks turns a carriage return into a line feed: it stays code.
			if (escapedPlain && decodePythonEscapes(inner).includes('\r')) return result;
			if (joined || escapedPlain) {
				return { type: 'text', fields: { TEXT: decodePythonEscapes(inner) }, values: {}, mutations: null,
					statementsNode: null, statement: null };
			}
			result.fields = { ...result.fields, TEXT: decodePythonEscapes(inner) };
			return result;
		};
		keepsQuotes.steamiKeepsQuotes = true;
		p2b.determineStringLiteralBlockType = keepsQuotes;
	}
}

// The colour constants of steami_screen that the program imports by their name
// (`from steami_screen import RED, WHITE`) and does not bind otherwise.
function importedScreenColors(code) {
	const names = new Set();
	// Names an import of steami_screen binds to something else (`GREEN as RED`).
	const aliased = new Set();
	const text = String(code || '');
	const importRe = /^from\s+steami_screen\s+import\s+(\([^)]*\)|[^\n]+)/gm;
	for (const match of text.matchAll(importRe)) {
		const parsed = parseFromImport(match[0].replace(/\s*\n\s*/g, ' '), ['steami_screen']);
		for (const { name, bound } of parsed?.names || []) {
			if (name !== bound) aliased.add(bound);
			else if (STEAMI_SCREEN_COLORS.has(name)) names.add(name);
		}
	}
	for (const name of aliased) names.delete(name);
	for (const name of [...names]) {
		const word = escapeRegExp(name);
		const rebound = [
			// an assignment, also of several names: `RED = ...`, `a, RED = ...`
			new RegExp(`^\\s*([\\w.]+\\s*,\\s*)*${word}\\s*(,\\s*[\\w.]+\\s*)*(=(?!=)|[-+*/%]=)`, 'm'),
			new RegExp(`\\bdef\\s+\\w+\\s*\\([^)]*\\b${word}\\b`),
			new RegExp(`\\bfor\\s+[^\\n]*\\b${word}\\b[^\\n]*\\bin\\b`),
			new RegExp(`\\b(global|import|as)\\s+[^\\n]*\\b${word}\\b`),
		];
		const withoutImports = text.replace(importRe, '');
		if (rebound.some((re) => re.test(withoutImports))) names.delete(name);
	}
	return names;
}

// A colour constant imported from steami_screen is the colour block: it writes
// the same name and imports it again (steamicc/interfaces#151).
{
	const p2b = window.Python2Blocks;
	const generic = p2b?.determineIdentifierBlockType;
	if (typeof generic !== 'function') warnMissingOverride('determineIdentifierBlockType');
	if (typeof generic === 'function' && !generic.steamiScreenColors) {
		const screenColors = function (node, ...rest) {
			if (STEAMI_SCREEN_COLORS.has(node?.text) && importedScreenColors(this.code).has(node.text)) {
				markSteamiUsed();
				return makeBlock('display_steami_screenColor', { COLOR: node.text });
			}
			return generic.call(this, node, ...rest);
		};
		screenColors.steamiScreenColors = true;
		p2b.determineIdentifierBlockType = screenColors;
	}
}

// Methods whose colour argument has a block input, with the position of the
// colour among their positional arguments.
// (the others take it by keyword only)
const STEAMI_SCREEN_COLOR_POSITION = {
	rect: 4, circle: 3, triangle: 6, line: 4, text: 2, value: 4, gauge: 3,
	title: Infinity, subtitle: Infinity, scroll: Infinity, bar: Infinity, graph: Infinity, menu: Infinity,
	compass: Infinity, watch: Infinity, face: Infinity, arc: Infinity,
};

function namedChildren(node) {
	return (node?.children || []).filter((c) => c.isNamed !== false && !['(', ')', '[', ']', ',', 'comment'].includes(c.type));
}

// The tuples of the program that are colours, by position (`row:column`): the
// colour arguments of the drawings, and the tuples a colour name holds. A name
// holds colours when the program draws with it (directly, through a for loop
// over it, or one of its items), and a list holds colours when one of its items
// is a colour. The value of such a name counts as a whole: a tuple, a branch
// of a conditional value, the items of a list.
function screenColorTuples(p2b) {
	const code = String(p2b?.code || '');
	if (p2b._steamiColorTuples?.code === code) return p2b._steamiColorTuples.tuples;
	const tuples = new Set();
	p2b._steamiColorTuples = { code, tuples };
	let tree = null;
	try {
		tree = p2b.parserTS?.parse(code);
	} catch (e) {
		tree = null;
	}
	if (!tree) return tuples;
	const constants = importedScreenColors(code);
	const screens = new Set(['steami_screen']);
	for (const m of code.matchAll(/^\s*([A-Za-z_]\w*)\s*=\s*(?:steami\.|steami_screen\.)?Screen\(/gm)) screens.add(m[1]);
	const all = [];
	const walk = (node) => {
		all.push(node);
		for (const child of node.children || []) walk(child);
	};
	walk(tree.rootNode);
	const key = (n) => `${n.startPosition.row}:${n.startPosition.column}`;
	const unwrap = (n) => {
		while (n?.type === 'parenthesized_expression') n = namedChildren(n)[0];
		return n;
	};
	// The colour arguments of the drawings.
	const colorArgs = [];
	for (const node of all) {
		if (node.type !== 'call') continue;
		const fn = node.children?.[0];
		const args = node.children?.find((c) => c.type === 'argument_list');
		if (fn?.type !== 'attribute' || !args) continue;
		const [receiver, , method] = fn.children || [];
		if (!screens.has(receiver?.text) || !Object.hasOwn(STEAMI_SCREEN_COLOR_POSITION, method?.text)) continue;
		const items = namedChildren(args);
		const keyword = items.find((a) => a.type === 'keyword_argument' && a.children?.[0]?.text === 'color');
		const positional = items.filter((a) => a.type !== 'keyword_argument');
		const color = keyword ? keyword.children[keyword.children.length - 1] : positional[STEAMI_SCREEN_COLOR_POSITION[method.text]];
		if (color) colorArgs.push(color);
	}
	// Assignments `name = value` and loops `for name in sequence`.
	const assigned = new Map();
	const loops = [];
	for (const node of all) {
		if (node.type === 'assignment' && node.children?.[0]?.type === 'identifier') {
			const value = node.children[node.children.length - 1];
			if (!assigned.has(node.children[0].text)) assigned.set(node.children[0].text, []);
			assigned.get(node.children[0].text).push(value);
		} else if (node.type === 'for_statement' && node.children?.[1]?.type === 'identifier') {
			loops.push({ target: node.children[1].text, sequence: unwrap(node.children[3]) });
		}
	}
	const colorNames = new Set(constants);
	const colorLists = new Set();
	// The functions of the program that give a colour: the values they return are colours.
	const colorFunctions = new Set();
	const returns = new Map();
	for (const node of all) {
		if (node.type !== 'function_definition') continue;
		const name = node.children?.find((c) => c.type === 'identifier')?.text;
		if (!name) continue;
		const values = returns.get(name) || [];
		const collect = (n) => {
			if (n.type === 'return_statement') {
				const value = namedChildren(n).find((c) => c.type !== 'return');
				if (value) values.push(value);
			}
			if (n.type !== 'function_definition' || n === node) for (const child of n.children || []) collect(child);
		};
		collect(node);
		returns.set(name, values);
	}
	// The leaves of a colour value: itself, the branches of a conditional value.
	const leaves = (n) => {
		n = unwrap(n);
		if (n?.type === 'conditional_expression') {
			const parts = namedChildren(n);
			return [...leaves(parts[0]), ...leaves(parts[2])];
		}
		return n ? [n] : [];
	};
	// The parameters of the functions of the program, by position and name, and the calls of those functions.
	const parameters = new Map();
	for (const node of all) {
		if (node.type !== 'function_definition') continue;
		const name = node.children?.find((c) => c.type === 'identifier')?.text;
		const list = node.children?.find((c) => c.type === 'parameters');
		if (!name || !list) continue;
		parameters.set(name, namedChildren(list).map((p) => (p.type === 'identifier' ? p.text : p.children?.find((c) => c.type === 'identifier')?.text)));
	}
	const userCalls = [];
	for (const node of all) {
		if (node.type !== 'call' || node.children?.[0]?.type !== 'identifier' || !parameters.has(node.children[0].text)) continue;
		const args = node.children.find((c) => c.type === 'argument_list');
		if (args) userCalls.push({ name: node.children[0].text, items: namedChildren(args) });
	}
	const colorValues = [];
	const addColor = (n) => {
		for (const leaf of leaves(n)) {
			if (leaf.type === 'tuple') tuples.add(key(leaf));
			else if (leaf.type === 'identifier') colorNames.add(leaf.text);
			else if (leaf.type === 'call' && leaf.children?.[0]?.type === 'identifier' && returns.has(leaf.children[0].text)) colorFunctions.add(leaf.children[0].text);
			else if (leaf.type === 'subscript' && leaf.children?.[0]?.type === 'identifier') colorLists.add(leaf.children[0].text);
		}
	};
	colorArgs.forEach(addColor);
	for (let changed = true; changed;) {
		const before = tuples.size + colorNames.size + colorLists.size + colorFunctions.size;
		for (const name of [...colorFunctions]) returns.get(name).forEach(addColor);
		// A colour given to a parameter that the function uses as a colour (`pave(x, y, GREEN)`).
		for (const { name, items } of userCalls) {
			const names = parameters.get(name);
			items.forEach((item, index) => {
				const keyword = item.type === 'keyword_argument';
				const target = keyword ? item.children[0].text : names[index];
				if (target && colorNames.has(target) && names.includes(target)) addColor(keyword ? item.children[item.children.length - 1] : item);
			});
		}
		for (const { target, sequence } of loops) {
			if (colorNames.has(target) && sequence?.type === 'identifier') colorLists.add(sequence.text);
		}
		for (const [name, values] of assigned) {
			for (const value of values) {
				if (colorNames.has(name)) addColor(value);
				const list = unwrap(value);
				if (list?.type !== 'list') continue;
				const items = namedChildren(list);
				const holdsColor = items.some((i) => (i.type === 'identifier' && colorNames.has(i.text)) || tuples.has(key(i)));
				if (holdsColor) colorLists.add(name);
				if (colorLists.has(name)) items.forEach(addColor);
			}
		}
		changed = tuples.size + colorNames.size + colorLists.size + colorFunctions.size !== before;
	}
	tree.delete?.();
	return tuples;
}

// An RGB tuple is the RGB colour block where the program uses it as a colour:
// three numbers from 0 to 255, or, given to the colour input of a drawing, any
// three numeric items. Any other tuple is the block of values put together.
{
	const p2b = window.Python2Blocks;
	const generic = p2b?.determineTupleBlockType;
	if (typeof generic !== 'function') warnMissingOverride('determineTupleBlockType');
	if (typeof generic === 'function' && !generic.steamiScreenColors) {
		const rgb = function (node, ...rest) {
			const items = (node?.children || []).filter((c) => !['(', ')', ',', 'comment'].includes(c.type));
			const byte = (c) => c.type === 'integer' && /^\d+$/.test(c.text) && Number(c.text) <= 255;
			const isRgb = items.length === 3 && (node.steamiScreenColor
				? items.every((c) => STEAMI_RGB_ITEM_TYPES.has(c.type))
				: items.every(byte) && node.start && screenColorTuples(this).has(`${node.start.row}:${node.start.column}`));
			if (isRgb) {
				return makeBlock('display_steami_screenColorRgb', {}, { R: items[0], G: items[1], B: items[2] });
			}
			return tupleBlock(node) || generic.call(this, node, ...rest);
		};
		rgb.steamiScreenColors = true;
		p2b.determineTupleBlockType = rgb;
	}
}

// BEGIN pin blocks (steamicc/interfaces#326): `led = Pin('P0', Pin.OUT)`, `led.on()`, `led.value(1)`, `led.value()`
// A variable is a pin of the blocks only when the program binds that name once, to a `Pin(...)` of `from machine import Pin`
// that the pin block writes back as it is. Any other call stays code: the name of a variable that holds something else
// (a LED of the board, a sensor, a timer...) has the same methods.
const STEAMI_PIN_BEGIN_MODES = {
	'Pin.OUT': 'OUT',
	'Pin.IN': 'IN',
	'Pin.IN,Pin.PULL_UP': 'IN_PULL_UP',
	'Pin.IN,Pin.PULL_DOWN': 'IN_PULL_DOWN',
};
const STEAMI_PIN_VALUE = 'steami_pin_value';

utils.prototypeBlocks[STEAMI_PIN_VALUE] = function (text) {
	const { pin, mode } = JSON.parse(text);
	markPinImportConsumed();
	return {
		type: 'io_steami_pin',
		fields: { PIN: pin, MODE: mode },
		values: {},
		mutations: null,
		statementsNode: null,
		statement: null,
	};
};

function markPinImportConsumed() {
	const state = getSteamiState();
	if (state) state.consumedPinImport = true;
}

// The pin and the mode of a `Pin(...)` call that the pin block writes back as it is, or null.
function pinOfCall(call) {
	if (call?.type !== 'call' || call.children?.length !== 2) return null;
	const [callee, argList] = call.children;
	if (callee?.type !== 'identifier' || callee.text !== 'Pin' || argList?.type !== 'argument_list') return null;
	const args = argList.children || [];
	// a comment in the arguments would be lost
	if (args.some((c) => c.type === 'comment')) return null;
	const items = args.filter((c) => !['(', ')', ','].includes(c.type));
	if (items.length < 2 || items.length > 3) return null;
	const digital = typeof BOARD_DEFAULT !== 'undefined' ? Blockly?.Constants?.Pins?.digital?.[BOARD_DEFAULT] : null;
	const name = plainStringValue(items[0]);
	if (!name || !Array.isArray(digital) || !digital.some(([, value]) => value === `'${name}'`)) return null;
	if (items.some((c, i) => i > 0 && c.type !== 'attribute')) return null;
	const mode = STEAMI_PIN_BEGIN_MODES[items.slice(1).map((c) => c.text.replace(/\s+/g, '')).join(',')];
	return mode ? { pin: `'${name}'`, mode } : null;
}

// A `Pin(...)` that the blocks refuse but whose `.on()` and `.off()` the previous conversion writes right (a digital
// write block of the same pin, an output): the literal name is in the list of the pins, the mode is `Pin.OUT` (by
// position or `mode=`), and the only other argument is `value=`. Any other form made it write another pin or mode.
function isPlainOutputPin(call) {
	if (call?.type !== 'call' || call.children?.length !== 2) return false;
	const [callee, argList] = call.children;
	if (callee?.type !== 'identifier' || callee.text !== 'Pin' || argList?.type !== 'argument_list') return false;
	const items = (argList.children || []).filter((c) => !['(', ')', ','].includes(c.type));
	if ((argList.children || []).some((c) => c.type === 'comment')) return false;
	const digital = typeof BOARD_DEFAULT !== 'undefined' ? Blockly?.Constants?.Pins?.digital?.[BOARD_DEFAULT] : null;
	const name = plainStringValue(items[0]);
	if (!name || !Array.isArray(digital) || !digital.some(([, value]) => value === `'${name}'`)) return false;
	const rest = items.slice(1);
	const positional = rest.filter((c) => c.type !== 'keyword_argument');
	const keywords = rest.filter((c) => c.type === 'keyword_argument');
	const keyword = (node) => node.children?.find((c) => c.type === 'identifier')?.text;
	const valueOf = (node) => node.children?.[node.children.length - 1]?.text.replace(/\s+/g, '');
	if (rest.some((c) => !['keyword_argument', 'attribute'].includes(c.type)) || positional.length > 1) return false;
	const modes = [...positional.map((c) => c.text.replace(/\s+/g, '')),
		...keywords.filter((c) => keyword(c) === 'mode').map(valueOf)];
	return modes.length === 1 && modes[0] === 'Pin.OUT' && keywords.every((c) => ['mode', 'value'].includes(keyword(c)))
		&& keywords.filter((c) => keyword(c) === 'value').length <= 1;
}

// True when the Python generator writes the variable under the name the program gives it: not an accent, not a
// reserved word (`print`, `input`, `abs`...). A fresh table of names, so that the answer does not depend on the names
// of a previous generation; without the table, only the plain ASCII names that no builtin takes.
function generatorKeepsName(name) {
	try {
		const names = new Blockly.Names(Blockly.Python.RESERVED_WORDS_);
		return names.getName(name, Blockly.Variables?.NAME_TYPE ?? 'VARIABLE') === name;
	} catch {
		return false;
	}
}

function analyzePins(p2b) {
	// `bindings`: name -> the nodes that bind it, null when an import of every name of a module may bind any
	const result = { variables: new Map(), assignments: new Map(), previous: new Set(), bindings: null };
	const top = p2b?._moduleChildren;
	if (!Array.isArray(top)) return result;
	const bindings = new Map();
	const candidates = new Map();
	const plainOutputs = new Set();
	let unknown = false;
	const bind = (name, node) => {
		if (!bindings.has(name)) bindings.set(name, []);
		bindings.get(name).push(node);
	};
	const bindTargets = (target, node) => {
		const names = [];
		getTargetIdentifiers(target, names);
		for (const name of names) bind(name, node);
	};
	const walk = (node) => {
		if (!node || typeof node !== 'object') return;
		switch (node.type) {
			case 'case_pattern': {
				// a capture, a `*rest`, a `**rest`, an `as` target or the value of a class pattern can bind any name of the
				// pattern (steamicc/interfaces#333): each name counts as one more binding, as an assignment does
				const names = [];
				const collect = (child) => {
					if (child?.type === 'identifier') names.push(child.text);
					for (const next of child?.children || []) collect(next);
				};
				collect(node);
				for (const name of names) bind(name, node);
				break;
			}
			case 'expression_statement': {
				const assign = node.children?.[0];
				if (assign?.type === 'assignment' && assign.children?.length === 3 && assign.children[1]?.type === '='
					&& assign.children[0]?.type === 'identifier') {
					const info = pinOfCall(assign.children[2]);
					if (info) candidates.set(assign, info);
					if (isPlainOutputPin(assign.children[2])) plainOutputs.add(assign);
				}
				break;
			}
			case 'import_statement':
				for (const child of node.children || []) {
					if (child.type === 'dotted_name') bind(child.text.split('.')[0], node);
					else if (child.type === 'aliased_import') bind(child.children?.[child.children.length - 1]?.text, node);
				}
				break;
			case 'import_from_statement': {
				const dotted = (node.children || []).filter((c) => c.type === 'dotted_name');
				const relative = node.children?.some((c) => c.type === 'relative_import');
				for (const imp of relative ? dotted : dotted.slice(1)) bind(imp.text, node);
				for (const child of node.children || []) {
					if (child.type === 'aliased_import') bind(child.children?.[child.children.length - 1]?.text, node);
					else if (child.type === 'wildcard_import' && !['steami', 'steami_screen', 'time', 'utime'].includes(dotted[0]?.text)) unknown = true;
				}
				break;
			}
			case 'function_definition':
			case 'class_definition': {
				const name = node.children?.find((c) => c.type === 'identifier')?.text;
				if (name) bind(name, node);
				if (node.type === 'function_definition') {
					const names = [];
					getParamIdentifiers(node.children?.find((c) => c.type === 'parameters'), names);
					for (const param of names) bind(param, node);
				}
				break;
			}
			case 'lambda': {
				const names = [];
				getParamIdentifiers(node.children?.find((c) => c.type === 'lambda_parameters'), names);
				for (const param of names) bind(param, node);
				break;
			}
			case 'assignment':
			case 'augmented_assignment':
			case 'named_expression':
				bindTargets(node.children?.[0], node);
				break;
			case 'for_statement':
			case 'for_in_clause': {
				const forIdx = node.children?.findIndex((c) => c.type === 'for');
				if (forIdx >= 0) bindTargets(node.children[forIdx + 1], node);
				break;
			}
			case 'as_pattern':
				bindTargets(node.children?.find((c) => c.type === 'as_pattern_target'), node);
				break;
			case 'except_clause': {
				const asIdx = node.children?.findIndex((c) => c.type === 'as');
				if (asIdx >= 0) bindTargets(node.children[asIdx + 1], node);
				break;
			}
			case 'delete_statement':
				for (const child of (node.children || []).slice(1)) bindTargets(child, node);
				break;
		}
		for (const child of node.children || []) walk(child);
	};
	walk({ children: top });
	if (unknown) return result;
	result.bindings = bindings;
	// the variables whose `.on()` and `.off()` keep the previous conversion: bound once, to a plain output pin
	for (const [name, nodes] of bindings) {
		if (nodes.length === 1 && plainOutputs.has(nodes[0])) result.previous.add(name);
	}
	// `Pin` is the one of `from machine import Pin`, at the top of the program
	const pinBindings = bindings.get('Pin') || [];
	if (pinBindings.length !== 1 || !top.includes(pinBindings[0])) return result;
	const machineImport = pinBindings[0].type === 'import_from_statement' ? parseFromImport(pinBindings[0].text, ['machine']) : null;
	if (!machineImport?.names.some(({ name, bound }) => name === 'Pin' && bound === 'Pin')) return result;
	for (const [name, nodes] of bindings) {
		// the blocks write the variable under the name the generator gives it: a pin block for a name that it rewrites
		// (`entrée` -> `entr_C3_A9e`, `input` -> `input2`) would leave the calls that stay code on another name
		if (nodes.length === 1 && candidates.has(nodes[0]) && generatorKeepsName(name)) {
			result.variables.set(name, candidates.get(nodes[0]));
			result.assignments.set(nodes[0], candidates.get(nodes[0]));
		}
	}
	return result;
}

function getPinAnalysis(p2b) {
	const state = getSteamiState();
	if (!state) return null;
	if (!state.pinAnalysis) state.pinAnalysis = analyzePins(p2b);
	return state.pinAnalysis;
}

// `led = Pin('P0', Pin.OUT)`: the variable is set to a pin block.
utils.assignmentInterceptors.push(function pinAssignment(node, p2b) {
	const analysis = getPinAnalysis(p2b);
	const info = analysis?.assignments.get(node);
	if (!info) {
		// A `Pin(...)` that the pin blocks refuse stays where it is, as code. The core would delete it inside a function,
		// and write it again at the start of the program at top level (steamicc/interfaces#331). Only a pin of the
		// previous conversion (bound once, a plain output) is left to it: its blocks write the pin again where it is used.
		const name = node.children?.[0]?.text;
		const right = node.children?.[2];
		if (analysis && node.children?.length === 3 && right?.type === 'call' && right.children?.[0]?.type === 'identifier'
			&& right.children[0].text === 'Pin' && !analysis.previous.has(name)) return p2b.untranslatableBlock(node);
		return null;
	}
	const name = node.children[0].text;
	return {
		type: 'variables_set',
		fields: { VAR: { name: 'VAR', id: p2b.getVariableID(name) || p2b.declareBlocklyVariable(name, null), value: name } },
		values: { VALUE: null },
		mutations: null,
		statementsNode: { VALUE: { type: 'bypass', block: STEAMI_PIN_VALUE, text: JSON.stringify(info), children: [] } },
		statement: null,
	};
});

// True when the text of a pin argument (`'P0'`, `"P3"`) is a name of the list of the digital pins of the board.
function listedPinText(text) {
	const digital = typeof BOARD_DEFAULT !== 'undefined' ? Blockly?.Constants?.Pins?.digital?.[BOARD_DEFAULT] : null;
	const quoted = String(text).replace(/^"(.*)"$/, "'$1'");
	return Array.isArray(digital) && digital.some(([, value]) => value === quoted);
}

function pinBlock(type, name, statementsNode, fields = {}) {
	markPinImportConsumed();
	const p2b = utils.python2Blocks;
	const id = p2b.getVariableID(name) || p2b.declareBlocklyVariable(name, null);
	return makeBlock(type, { ...fields, VAR: { name: 'VAR', id, value: name } }, statementsNode);
}

// A call on a variable: the block of the pin it holds, or null when the variable is not a pin of the program. A pin
// that the blocks cannot write back keeps its calls as code, unless it is a plain output (`mode=Pin.OUT`, `value=1`)
// that the previous conversion handles right: the core would otherwise turn the calls into those of another pin or mode
// (`Pin('P99', Pin.OUT)`, `Pin(5, Pin.OUT)`, `Pin('P0', Pin.OPEN_DRAIN)`...).
function pinCall(method, identifier, statementsNode, parent, build) {
	const callee = currentCallNode?.children?.[0];
	if (callee?.type !== 'attribute' || callee.children?.length !== 3 || callee.children[0]?.type !== 'identifier'
		|| callee.children[0].text !== identifier || callee.children[2]?.text !== method) return null;
	const analysis = getPinAnalysis(utils.python2Blocks);
	const isPin = analysis?.variables.has(identifier);
	const info = utils.python2Blocks._classes?.[identifier];
	// `x = machine.Pin('P99', ...)`: the generic digital write would turn `x.on()` into a call on the first pin of the
	// list. A pin that is not in the list (a name, a number) keeps its calls as code (steamicc/interfaces#333).
	if (!isPin && (info?.className === 'machine.Pin' || info?.className === 'pyb.Pin') && info.pin !== undefined
		&& info.pin !== null && String(info.pin) !== '2' && !listedPinText(info.pin)) return rawCall(`${identifier}.${method}`, statementsNode);
	if (!isPin && info?.className !== 'Pin') return null;
	// a pin of the previous conversion, which writes it right for on() and off()
	if (!isPin && (method === 'on' || method === 'off') && analysis?.previous.has(identifier)) return null;
	const block = isPin && !lostArguments(statementsNode) ? build(splitArgs(statementsNode)) : null;
	return block || rawCall(`${identifier}.${method}`, statementsNode);
}

for (const [method, state] of [['on', 'on'], ['off', 'off']]) {
	wrapPrototype(method, function (type, identifier, values, mutations, statementsNode, statement, parent) {
		return pinCall(method, identifier, statementsNode, parent, ({ positional, kwargs }) => {
			if (!isStatementContext(parent) || positional.length || Object.keys(kwargs).length) return null;
			return pinBlock('io_steami_pinOnOff', identifier, null, { STATE: state });
		});
	});
}

wrapPrototype('value', function (type, identifier, values, mutations, statementsNode, statement, parent) {
	return pinCall('value', identifier, statementsNode, parent, ({ positional, kwargs }) => {
		if (Object.keys(kwargs).length || positional.length > 1) return null;
		if (positional.length === 0) return pinBlock('io_steami_pinRead', identifier);
		return isStatementContext(parent) ? pinBlock('io_steami_pinWrite', identifier, { VALUE: positional[0] }) : null;
	});
});
// END pin blocks

// BEGIN objects that the blocks write themselves: `servo = Servo(output=1)`, `servo.set_angle(90)`, `capteur = ADC(Pin('P3'))`,
// `capteur.read_u16()`...
// These blocks write their own object, for an output or a pin (`jacdac_servo_1`, `adc_p3`), so a block can stand for the
// object of the program only when nothing else uses it: a name bound once, at the start of a line, that the program uses
// for the method of the block alone, and one object for each output or pin. Anything else stays code.
const withoutSpaces = (node) => node.text.replace(/\s+/g, '');
const listedPin = (kind, text) => (Blockly?.Constants?.Pins?.[kind]?.[BOARD_DEFAULT] || []).some(([, value]) => value === text);
const plainPin = (kind, text) => {
	const pin = text?.match(/^Pin\(["'](P\d+)["']\)$/)?.[1];
	return pin && listedPin(kind, `'${pin}'`) ? `'${pin}'` : null;
};
// class -> its module, the method of the block, its value (null: the block gives one), and the fields that the arguments
// of the object give to the block, the first one telling the objects apart
const BLOCK_OBJECTS = {
	Servo: {
		module: 'jacdac', method: 'set_angle', block: 'actuators_steami_setJacdacServoAngle', value: 'ANGLE',
		fields: (args) => {
			const output = args.join(',').match(/^(?:output=([12]))?$/);
			return output && { OUTPUT: output[1] || '1' };
		},
	},
	ADC: {
		module: 'machine', method: 'read_u16', block: 'io_steami_readAnalog16', value: null,
		fields: (args) => {
			const pin = args.length === 1 ? plainPin('analog_read', args[0]) : null;
			return pin && { PIN: pin };
		},
	},
	PWM: {
		module: 'machine', method: 'duty_u16', block: 'io_steami_writePwm16', value: 'VALUE',
		fields: (args) => {
			const pin = args.length === 3 ? plainPin('PWM', args[0]) : null;
			const frequency = args[1]?.match(/^freq=([1-9]\d*)$/)?.[1];
			return pin && frequency && args[2] === 'duty_u16=0' ? { PIN: pin, FREQUENCY: frequency } : null;
		},
	},
};

function analyzeBlockObjects(p2b) {
	const objects = new Map();
	const top = p2b?._moduleChildren;
	const bindings = getPinAnalysis(p2b)?.bindings;
	if (!bindings) return objects;
	const importedFrom = (module, className) => {
		const imports = bindings.get(className) || [];
		return imports.length === 1 && top.includes(imports[0]) && imports[0].type === 'import_from_statement'
			&& Boolean(parseFromImport(imports[0].text, [module])?.names.some(({ name, bound }) => name === className && bound === className));
	};
	for (const statement of top) {
		const assign = statement.type === 'expression_statement' ? statement.children[0] : null;
		const call = assign?.type === 'assignment' && assign.children.length === 3 ? assign.children[2] : null;
		if (call?.type !== 'call' || assign.children[0].type !== 'identifier') continue;
		const className = call.children[0].text;
		const kind = Object.hasOwn(BLOCK_OBJECTS, className) ? BLOCK_OBJECTS[className] : null;
		if (!kind || !importedFrom(kind.module, className) || (kind.module === 'machine' && !importedFrom('machine', 'Pin'))) continue;
		const fields = kind.fields(callArgs(call).map(withoutSpaces));
		const name = assign.children[0].text;
		if (fields && bindings.get(name).length === 1) objects.set(name, { ...kind, fields, className, assign });
	}
	const used = new Set();
	const refused = new Set();
	const walk = (node, parent, grandparent) => {
		const object = node.type === 'identifier' ? objects.get(node.text) : null;
		if (object && object.assign !== parent) {
			// `<name>.set_angle(<angle>)`, a statement of its own, or `<name>.read_u16()`, a value
			const call = grandparent?.node;
			const args = call?.type === 'call' && call.children[0] === parent ? callArgs(call) : null;
			const asBlock = args && parent.type === 'attribute' && parent.children.length === 3 && parent.children[0] === node
				&& parent.children[2].text === object.method
				&& (grandparent.parent?.type === 'expression_statement') === Boolean(object.value)
				&& (object.value ? args.length === 1 && !/argument$|splat$/.test(args[0].type) : args.length === 0);
			(asBlock ? used : refused).add(node.text);
		}
		for (const child of node.children || []) walk(child, node, parent && { node: parent, parent: grandparent?.node });
	};
	for (const statement of top) walk(statement, null, null);
	const id = ({ className, fields }) => `${className} ${Object.values(fields)[0]}`;
	for (const [name, object] of objects) {
		if (!used.has(name) || [...objects].some(([other, value]) => other !== name && id(value) === id(object))) refused.add(name);
	}
	for (const name of refused) objects.delete(name);
	return objects;
}

function getBlockObjects(p2b) {
	const state = getSteamiState();
	if (!state) return new Map();
	if (!state.blockObjects) state.blockObjects = analyzeBlockObjects(p2b);
	return state.blockObjects;
}

// Kept as code for now: cleanupSteamiBoilerplate removes it with the import, once the blocks are there.
utils.assignmentInterceptors.unshift((node, p2b) => ([...getBlockObjects(p2b).values()].some((object) => object.assign === node)
	? p2b.untranslatableBlock(node) : null));

for (const { method, block, value } of Object.values(BLOCK_OBJECTS)) {
	wrapPrototype(method, function (type, identifier) {
		// the analysis has checked each use of the object: a statement for a block that is one, else a value
		const object = getBlockObjects(utils.python2Blocks).get(identifier);
		if (object?.block !== block) return null;
		return makeBlock(block, object.fields, value ? { [value]: callArgs(currentCallNode)[0] } : {});
	});
}
// END objects that the blocks write themselves

// An assignment that the conversion leaves without a block (a pin of another module, an object of a driver whose
// initialization the blocks write again where they use it) is deleted inside a function, a loop, a test: only the
// statements at the start of a line are written again at the start of the program. A line of the student's program
// must not disappear: below the top level, such an assignment stays code at its place (steamicc/interfaces#331).
{
	const p2b = window.Python2Blocks;
	const generic = p2b?.getBlockType;
	if (typeof generic !== 'function') warnMissingOverride('getBlockType');
	if (typeof generic === 'function' && !generic.steamiKeepsAssignments) {
		const keepsAssignments = function (node, ...rest) {
			const blockType = generic.call(this, node, ...rest);
			const dropped = !blockType || (typeof blockType === 'string' && blockType !== 'multiNode')
				|| (typeof blockType === 'object' && !blockType.type);
			if (dropped && node?.type === 'expression_statement' && node.children?.[0]?.type === 'assignment'
				&& node.start?.column > 0) return this.untranslatableBlock(node);
			return blockType;
		};
		keepsAssignments.steamiKeepsAssignments = true;
		p2b.getBlockType = keepsAssignments;
	}
}

// BEGIN names that the Python generator rewrites (steamicc/interfaces#333)
// The generator writes a variable under another name when the program's name is a reserved word (`input` -> `input2`,
// `print` -> `print2`) or has an accent (`entrée` -> `entr_C3_A9e`). The blocks stay consistent with themselves, but a
// piece of code kept as it is would still name the variable as the program does: two names for one variable.
// - a name that the program never binds (`handler = print`) is the builtin: it stays code, never a variable;
// - a rewritten name that the code kept as it is also names: every binding and every read of it is code.
// `bound`: every name that the program binds; `variables`: those that are variables (not an import, a function, a class).
function programBoundNames(top) {
	const bound = new Set();
	const variables = new Set();
	// `others`: every binding but `import time` / `import utime` (also `import time as utime`)
	const others = new Set();
	// the functions of the program (a procedure block each)
	const functions = new Set();
	const addVariable = (name) => {
		bound.add(name);
		variables.add(name);
		others.add(name);
	};
	const addOther = (name) => {
		bound.add(name);
		others.add(name);
	};
	const add = (target) => {
		const names = [];
		getTargetIdentifiers(target, names);
		for (const name of names) addVariable(name);
	};
	const walk = (node) => {
		if (!node || typeof node !== 'object') return;
		switch (node.type) {
			case 'assignment':
			case 'augmented_assignment':
			case 'named_expression':
				add(node.children?.[0]);
				break;
			case 'function_definition':
			case 'class_definition': {
				const name = node.children?.find((c) => c.type === 'identifier')?.text;
				if (name) addOther(name);
				if (name && node.type === 'function_definition') functions.add(name);
				const names = [];
				getParamIdentifiers(node.children?.find((c) => c.type === 'parameters'), names);
				for (const param of names) addVariable(param);
				break;
			}
			case 'lambda': {
				// a parameter of a lambda, a target of a comprehension: bound in their own scope, not variables of the program
				const names = [];
				getParamIdentifiers(node.children?.find((c) => c.type === 'lambda_parameters'), names);
				for (const param of names) bound.add(param);
				break;
			}
			case 'for_in_clause': {
				const forIdx = node.children?.findIndex((c) => c.type === 'for');
				const names = [];
				if (forIdx >= 0) getTargetIdentifiers(node.children[forIdx + 1], names);
				for (const name of names) bound.add(name);
				break;
			}
			case 'for_statement': {
				const forIdx = node.children?.findIndex((c) => c.type === 'for');
				if (forIdx >= 0) add(node.children[forIdx + 1]);
				break;
			}
			case 'as_pattern':
				add(node.children?.find((c) => c.type === 'as_pattern_target'));
				break;
			case 'except_clause': {
				const asIdx = node.children?.findIndex((c) => c.type === 'as');
				if (asIdx >= 0) add(node.children[asIdx + 1]);
				break;
			}
			case 'import_statement':
				for (const child of node.children || []) {
					const timeModule = (text) => text === 'time' || text === 'utime';
					if (child.type === 'dotted_name' && timeModule(child.text)) bound.add(child.text);
					else if (child.type === 'dotted_name') addOther(child.text.split('.')[0]);
					else if (child.type === 'aliased_import') {
						const alias = child.children?.[child.children.length - 1]?.text;
						if (timeModule(child.children?.find((c) => c.type === 'dotted_name')?.text) && timeModule(alias)) bound.add(alias);
						else addOther(alias);
					}
				}
				break;
			case 'import_from_statement':
				for (const child of node.children || []) {
					if (child.type === 'dotted_name' && child !== node.children.find((c) => c.type === 'dotted_name')) addOther(child.text);
					else if (child.type === 'aliased_import') addOther(child.children?.[child.children.length - 1]?.text);
				}
				break;
			case 'global_statement':
			case 'nonlocal_statement':
				for (const child of node.children || []) if (child.type === 'identifier') addVariable(child.text);
				break;
		}
		for (const child of node.children || []) walk(child);
	};
	walk({ children: top });
	return { bound, variables, others, functions };
}

// True when the Python generator writes a variable of this name under another name. The instances that the blocks
// create (`steami_screen`) are reserved but written as they are.
function generatorRewrites(name) {
	return !generatorKeepsName(name) && !(typeof STEAMI_INSTANCE_NAMES !== 'undefined' && STEAMI_INSTANCE_NAMES.has(name));
}

// The names that the program binds and the generator rewrites, for the program being converted.
function renamedNamesOf(p2b) {
	const top = p2b?._moduleChildren;
	if (!Array.isArray(top)) return null;
	if (p2b._steamiRenamed?.top !== top) {
		const { bound, variables, others, functions } = programBoundNames(top);
		// Blockly compares the names of the variables without the case: `n` and `N` would be one variable, and the
		// workspace refuses them (the whole conversion fails). Such variables stay code.
		// The same for the functions (`Foo` and `foo` would be one procedure).
		const collide = (group) => {
			const byLowerCase = new Map();
			for (const name of group) {
				const key = name.toLowerCase();
				byLowerCase.set(key, [...(byLowerCase.get(key) || []), name]);
			}
			return [...byLowerCase.values()].filter((names) => names.length > 1).flat();
		};
		const collisions = new Set([...collide(variables), ...collide(functions)]);
		// a function that the generator renames (`def input(p)`) is a name of the same kind as a variable
		const rewritten = new Set([...variables, ...functions].filter(generatorRewrites));
		p2b._steamiRenamed = { top, bound, others, functions, collisions, rewritten };
	}
	return p2b._steamiRenamed;
}

// `utime` or `time` that the program binds as something else than the module (a variable, a parameter, a function,
// another import): the blocks write the time calls `utime.<name>(...)`, which would call something else than the
// program does (`from time import sleep_ms` then `utime = 5`). Every time call stays code (steamicc/interfaces#333).
utils.callInterceptors.unshift((node, parent, p2b) => {
	const others = renamedNamesOf(p2b)?.others;
	if (!others || !(others.has('utime') || others.has('time'))) return null;
	const callee = node?.children?.[0];
	if (callee?.type === 'attribute') {
		const object = callee.children?.[0];
		// the blocks write `utime.<name>`: `time` matters only for the calls that name `time` itself
		return object?.type === 'identifier' && (object.text === 'utime' || object.text === 'time')
			&& (others.has('utime') || others.has(object.text)) ? p2b.untranslatableExpression(node) : null;
	}
	if (callee?.type !== 'identifier' || !others.has('utime')) return null;
	const timeFunction = importedTimeFunction(callee.text) !== null
		|| (['sleep', 'sleep_ms', 'sleep_us'].includes(callee.text) && bareTimeNameFree(callee.text));
	return timeFunction ? p2b.untranslatableExpression(node) : null;
});

// The templates learned from the generators would turn such a call back into a time block: the code that names the
// time module or a function imported from it is converted by the hand written translation only.
{
	const p2b = window.Python2Blocks;
	const generic = p2b?.resolveBlockType;
	if (typeof generic !== 'function') warnMissingOverride('resolveBlockType');
	if (typeof generic === 'function' && !generic.steamiTimeRebound) {
		const withoutLearned = function (node, parent = null, grandParent = null) {
			// the learned block of a call (`print(x)`) is written from the text of the call: not for a name that the program binds
			const analysis = typeof node?.text === 'string' && node.type !== 'block' ? getSteamiClassAnalysis(this) : null;
			if (analysis && [...node.text.matchAll(/\b([A-Za-z_]\w*)\s*\(/g)].some(([, name]) => BARE_FUNCTION_BLOCKS.has(name)
				&& !(this._functions && Object.hasOwn(this._functions, name))
				&& (analysis.moduleBindingCount(name) > 0 || analysis.isShadowed(name, node)))) {
				return this.getNodeBlockType(node, parent, grandParent);
			}
			const others = renamedNamesOf(this)?.others;
			if (others && (others.has('utime') || (others.has('time') && /\btime\./.test(node?.text || ''))) && typeof node?.text === 'string' && node.type !== 'block') {
				const imported = [...(getSteamiClassAnalysis(this)?.timeNames.keys() || [])];
				const names = ['utime', 'time', 'sleep', 'sleep_ms', 'sleep_us', ...imported].map(escapeRegExp).join('|');
				if (new RegExp(`\\b(?:${names})\\b`).test(node.text)) return this.getNodeBlockType(node, parent, grandParent);
			}
			return generic.call(this, node, parent, grandParent);
		};
		withoutLearned.steamiTimeRebound = true;
		p2b.resolveBlockType = withoutLearned;
	}
}

// An expression kept as code that spans lines outside any bracket (`('a {} '` newline `'b'.format(a))`: the
// parentheses of the program were its brackets) does not parse alone where the blocks write it: it is written between
// parentheses (steamicc/interfaces#333).
function breaksOutsideBrackets(code) {
	let depth = 0;
	let quote = null;
	for (let i = 0; i < code.length; i++) {
		const c = code[i];
		if (quote) {
			if (c === '\\') i += 1;
			else if (code.startsWith(quote, i)) {
				i += quote.length - 1;
				quote = null;
			}
			continue;
		}
		if (c === '#') {
			while (i < code.length && code[i] !== '\n') i += 1;
			i -= 1;
		} else if (c === '"' || c === "'") {
			quote = code.startsWith(c.repeat(3), i) ? c.repeat(3) : c;
			i += quote.length - 1;
		} else if ('([{'.includes(c)) depth += 1;
		else if (')]}'.includes(c)) depth -= 1;
		else if (c === '\n' && depth <= 0 && code[i - 1] !== '\\') return true;
	}
	return false;
}

{
	const p2b = window.Python2Blocks;
	const generic = p2b?.untranslatableExpression;
	if (typeof generic !== 'function') warnMissingOverride('untranslatableExpression');
	if (typeof generic === 'function' && !generic.steamiParentheses) {
		const parenthesized = function (node, ...rest) {
			const block = generic.call(this, node, ...rest);
			const code = block?.fields?.CODE;
			if (typeof code === 'string' && code.includes('\n') && breaksOutsideBrackets(code)) block.fields.CODE = `(${code})`;
			return block;
		};
		parenthesized.steamiParentheses = true;
		p2b.untranslatableExpression = parenthesized;
	}
}

// The names whose every binding and read is code: the rewritten names that the kept code names, and the names that
// differ only by case.
function keptAsCodeNames(p2b) {
	const info = renamedNamesOf(p2b);
	const named = p2b?._steamiKeepsAsCode?.names;
	if (!info) return named || new Set();
	if (!named?.size) return info.collisions;
	return new Set([...named, ...info.collisions]);
}

// A function defined inside another one is written at module level by the blocks: it loses the names of the function
// around it, and two nested functions of the same name become one. The outer function stays code, whole and at its
// place, when a nested function uses a name that the outer one binds (a parameter, a variable, an import), declares
// `nonlocal`, or has the name of another function of the program (steamicc/interfaces#333). A self-contained nested
// function keeps its conversion.
function nestedFunctionsNeedOuterScope(node, p2b) {
	const nested = [];
	const find = (n) => {
		for (const child of n.children || []) {
			if (child.type === 'function_definition') nested.push(child);
			else if (child.type !== 'lambda' && child.type !== 'class_definition') find(child);
		}
	};
	const body = node.children?.find((c) => c.type === 'block');
	if (!body) return false;
	find(body);
	if (!nested.length) return false;
	const outer = new Set(collectFunctionScopeBindings(node).locals);
	// the names that the outer function imports (the time functions are not in its locals)
	const addImports = (n) => {
		if (n.type === 'function_definition' && n !== node) return;
		if (n.type === 'import_statement') {
			for (const c of n.children || []) {
				if (c.type === 'dotted_name') outer.add(c.text.split('.')[0]);
				else if (c.type === 'aliased_import') outer.add(c.children?.[c.children.length - 1]?.text);
			}
		} else if (n.type === 'import_from_statement') {
			const dotted = (n.children || []).filter((c) => c.type === 'dotted_name');
			for (const c of dotted.slice(1)) outer.add(c.text);
			for (const c of n.children || []) if (c.type === 'aliased_import') outer.add(c.children?.[c.children.length - 1]?.text);
		}
		for (const c of n.children || []) addImports(c);
	};
	addImports(node);
	const counts = new Map();
	const countDefs = (n) => {
		if (n.type === 'function_definition') {
			const name = n.children?.find((c) => c.type === 'identifier')?.text;
			counts.set(name, (counts.get(name) || 0) + 1);
		}
		for (const child of n.children || []) countDefs(child);
	};
	countDefs({ children: p2b._moduleChildren || [] });
	const usesOuter = (n) => {
		if (n.type === 'nonlocal_statement') return true;
		if (n.type === 'identifier' && outer.has(n.text)) return true;
		return (n.children || []).some(usesOuter);
	};
	return nested.some((fn) => {
		const name = fn.children?.find((c) => c.type === 'identifier')?.text;
		// the name of the nested function itself is bound by the outer one: look at its parameters and body only
		const inner = fn.children?.filter((c) => c.type !== 'identifier' || c !== fn.children.find((d) => d.type === 'identifier')) || [];
		return counts.get(name) > 1 || inner.some(usesOuter);
	});
}

{
	const p2b = window.Python2Blocks;
	const blockType = p2b?.getBlockType;
	if (typeof blockType === 'function' && !blockType.steamiNestedFunctions) {
		const keepsOuter = function (node, ...rest) {
			// `return a, b`, `x = a, b`: a tuple without parentheses
			if (node?.type === 'expression_list') return tupleBlock(node) || this.untranslatableExpression(node);
			if (node?.type === 'concatenated_string') return joinedTextBlock(node) || this.untranslatableExpression(node);
			const block = blockType.call(this, node, ...rest);
			// only a function that becomes a procedure block: the functions that the blocks write themselves keep theirs
			if (node?.type === 'function_definition' && /^procedures_def/.test(block?.type) && nestedFunctionsNeedOuterScope(node, this)) {
				return this.untranslatableBlock(node);
			}
			return block;
		};
		keepsOuter.steamiNestedFunctions = true;
		p2b.getBlockType = keepsOuter;
	}
}

// An import of the program that the blocks do not write is written again at the start of the program when no generated
// line is the same. The shared test reads every line, the indented ones too: the same import inside a function made it
// pass for generated, and the module-level import was lost (steamicc/interfaces#333). An import is looked for among the
// lines at the start of a line only.
{
	const p2b = window.Python2Blocks;
	const generic = p2b?.restoreDroppedStatements;
	if (typeof generic !== 'function') warnMissingOverride('restoreDroppedStatements');
	if (typeof generic === 'function' && !generic.steamiTopLevelImports) {
		const restoresImports = function (workspace, ...rest) {
			generic.call(this, workspace, ...rest);
			const onStart = Blockly.Blocks['on_start'] && workspace.getBlocksByType('on_start')[0];
			// (an import on several lines is restored by the shared function: its text never equals one line)
			const imports = (this.droppedStatements || []).filter((node) => /^import_(from_)?statement$/.test(node.type) && !node.text.includes('\n'));
			if (!imports.length || !onStart) return;
			const topLines = new Set(Blockly.Python.workspaceToCode(workspace).split('\n').filter((line) => !/^\s/.test(line)).map((line) => utils.rmSpaces(line)));
			const lost = new Set(imports.filter((node) => !topLines.has(utils.rmSpaces(node.text))).map((node) => node.text));
			let connection = onStart.getInput('DO').connection;
			for (const code of lost) {
				const block = workspace.newBlock('untranslatable_block');
				block.setFieldValue(code, 'CODE');
				if (workspace.rendered) block.initSvg();
				connection.connect(block.previousConnection);
				connection = block.nextConnection;
			}
			if (lost.size && workspace.rendered) workspace.render();
		};
		restoresImports.steamiTopLevelImports = true;
		p2b.restoreDroppedStatements = restoresImports;
	}
}

// A comment inside the brackets of an expression is a child of the expression in the syntax tree: the blocks lose it, and
// an operand that follows it (`x = (1 +` newline `# inside` newline `2)` gave `x = 1 + # inside`: the program is lost).
// The statement that holds such an expression stays code, comment included (steamicc/interfaces#343).
const STATEMENTS_WITH_EXPRESSIONS = new Set(['expression_statement', 'return_statement', 'assert_statement', 'raise_statement', 'delete_statement']);
// The header of a compound statement (its condition, its parameters, the range of a loop), not its bodies: the whole
// statement stays code when a comment is inside the brackets of a header.
const COMPOUND_STATEMENTS = new Set(['if_statement', 'while_statement', 'for_statement', 'with_statement', 'function_definition',
	'class_definition', 'try_statement']);
const HEADER_CLAUSES = new Set(['elif_clause', 'else_clause', 'except_clause', 'except_group_clause', 'finally_clause']);
function headerHoldsComment(node) {
	return (node?.children || []).some((child) => {
		if (child.type === 'block' || child.type === 'comment') return false;
		return HEADER_CLAUSES.has(child.type) ? headerHoldsComment(child) : holdsComment(child);
	});
}
function holdsComment(node) {
	return (node?.children || []).some((child) => child.type === 'comment' || (child.type !== 'block' && holdsComment(child)));
}
{
	const p2b = window.Python2Blocks;
	const blockType = p2b?.getBlockType;
	if (typeof blockType === 'function' && !blockType.steamiCommentInBrackets) {
		const keepsComment = function (node, ...rest) {
			if (definitionsKeptInPlace.has(node)) return this.untranslatableBlock(node);
			if ((STATEMENTS_WITH_EXPRESSIONS.has(node?.type) && holdsComment(node))
				|| (COMPOUND_STATEMENTS.has(node?.type) && headerHoldsComment(node))) return this.untranslatableBlock(node);
			return blockType.call(this, node, ...rest);
		};
		keepsComment.steamiCommentInBrackets = true;
		p2b.getBlockType = keepsComment;
	}
}

// A function is defined where the blocks write the functions: before the code of the module. Its decorators and the
// default values of its parameters are evaluated when it is defined, so a function that reads a name that the code of the
// module binds (`level = 3` then `def f(x=level)` or `@deco(level)`) stays code at its place, in the start block
// (steamicc/interfaces#343). The import, the functions and the classes of the program are not such names.
const definitionsKeptInPlace = new WeakSet();
function namesReadAtDefinition(node) {
	const names = new Set();
	const read = (n) => {
		if (n.type === 'identifier') names.add(n.text);
		for (const child of n.children || []) read(child);
	};
	const fn = node.type === 'decorated_definition' ? node.children?.find((c) => c.type === 'function_definition') : node;
	for (const child of node.children || []) if (child.type === 'decorator') read(child);
	for (const child of fn?.children?.find((c) => c.type === 'parameters')?.children || []) {
		if (child.type === 'default_parameter' || child.type === 'typed_default_parameter') read(child.children[child.children.length - 1]);
	}
	return names;
}
{
	const p2b = window.Python2Blocks;
	p2b.keepsDefinitionInPlace = function (node) {
		if (node.type !== 'function_definition' && node.type !== 'decorated_definition') return false;
		const read = namesReadAtDefinition(node);
		if (!read.size) return false;
		const bound = new Set();
		for (const statement of this._moduleChildren || []) {
			if (['function_definition', 'decorated_definition', 'import_statement', 'import_from_statement'].includes(statement.type)) continue;
			const names = [];
			const collect = (n) => {
				if (n.type === 'assignment' || n.type === 'augmented_assignment' || n.type === 'named_expression') getTargetIdentifiers(n.children?.[0], names);
				else if (n.type === 'for_statement' || n.type === 'for_in_clause') {
					const forIdx = n.children?.findIndex((c) => c.type === 'for');
					if (forIdx >= 0) getTargetIdentifiers(n.children[forIdx + 1], names);
				} else if (n.type === 'class_definition') names.push(n.children?.find((c) => c.type === 'identifier')?.text);
				if (n.type === 'function_definition' || n.type === 'lambda' || n.type === 'class_definition') return;
				for (const child of n.children || []) collect(child);
			};
			collect(statement);
			for (const name of names) if (name) bound.add(name);
		}
		const keeps = [...read].some((name) => bound.has(name));
		if (keeps) definitionsKeptInPlace.add(node);
		return keeps;
	};
}

// The names of `names` that `node` binds by its own header (a target, a parameter, `as`, `global`): not its body.
function nodeBindsAny(node, names) {
	const hit = (target) => {
		const found = [];
		getTargetIdentifiers(target, found);
		return found.some((name) => names.has(name));
	};
	switch (node?.type) {
		case 'expression_statement': {
			let assign = node.children?.[0];
			while (['assignment', 'augmented_assignment'].includes(assign?.type)) {
				if (hit(assign.children?.[0])) return true;
				assign = assign.type === 'assignment' ? assign.children?.[assign.children.length - 1] : null;
			}
			return false;
		}
		case 'decorated_definition':
			return nodeBindsAny(node.children?.find((c) => c.type === 'function_definition'), names);
		case 'function_definition': {
			const found = [];
			getParamIdentifiers(node.children?.find((c) => c.type === 'parameters'), found);
			// the name of the function itself too: the procedure block would write it under another name
			return names.has(node.children?.find((c) => c.type === 'identifier')?.text) || found.some((name) => names.has(name));
		}
		case 'for_statement': {
			const forIdx = node.children?.findIndex((c) => c.type === 'for');
			return forIdx >= 0 && hit(node.children[forIdx + 1]);
		}
		case 'with_statement': {
			const find = (n) => (n.type === 'as_pattern_target' ? hit(n) : (n.children || []).some((c) => c.type !== 'block' && find(c)));
			return find(node);
		}
		case 'try_statement':
			return (node.children || []).some((clause) => {
				if (clause.type !== 'except_clause' && clause.type !== 'except_group_clause') return false;
				const asIdx = clause.children?.findIndex((c) => c.type === 'as');
				return asIdx >= 0 && hit(clause.children[asIdx + 1]);
			});
		case 'global_statement':
		case 'nonlocal_statement':
		case 'delete_statement':
			return (node.children || []).some((c) => (c.type === 'identifier' && names.has(c.text)) || hit(c));
	}
	return false;
}

// The names of a piece of code, without those that a comprehension or a lambda binds itself where it reads them:
// `machine` is the variable of the program in the second argument only of `f([machine for machine in a], machine)`
// (steamicc/interfaces#347).
function namesReadByCode(p2b, text) {
	const names = new Set();
	const walk = (node, local) => {
		const children = node.children || [];
		switch (node.type) {
			case 'identifier':
				if (!local.has(node.text)) names.add(node.text);
				return;
			case 'lambda': {
				const parameters = children.find((c) => c.type === 'lambda_parameters');
				const own = [];
				getParamIdentifiers(parameters, own);
				// a default value is read out of the lambda
				for (const parameter of parameters?.children || []) {
					if (/default_parameter$/.test(parameter.type)) walk(parameter.children[parameter.children.length - 1], local);
				}
				walk(children[children.length - 1], new Set([...local, ...own]));
				return;
			}
			case 'list_comprehension':
			case 'set_comprehension':
			case 'dictionary_comprehension':
			case 'generator_expression': {
				const own = [];
				const clauses = children.filter((c) => c.type === 'for_in_clause');
				for (const clause of clauses) getTargetIdentifiers(clause.children[clause.children.findIndex((c) => c.type === 'for') + 1], own);
				const inside = new Set([...local, ...own]);
				// the first iterable is read out of the comprehension
				const outside = clauses[0]?.children[clauses[0].children.length - 1];
				if (outside) walk(outside, local);
				for (const child of children) {
					if (child !== clauses[0]) walk(child, inside);
				}
				return;
			}
		}
		for (const child of children) walk(child, local);
	};
	let root = null;
	try {
		root = p2b.parserTS.parse(text).rootNode;
	} catch {
		root = null;
	}
	const broken = !root || (typeof root.hasError === 'function' ? root.hasError() : root.hasError);
	// a piece that does not parse alone: every word
	if (broken) return new Set(text.match(/[\p{L}_][\p{L}\p{N}_]*/gu) || []);
	walk(root, new Set());
	return names;
}

// The rewritten names that appear in the code that the conversion keeps as it is (a block of code, a call kept as
// code, a statement dropped and written again): the first conversion's result is read, and the second one keeps these
// names as code.
function namesOfKeptCode(p2b, xmlText) {
	const info = renamedNamesOf(p2b);
	const names = new Set();
	if (!info?.rewritten.size) return names;
	const texts = (p2b.droppedStatements || []).map((node) => node.text);
	const dom = Blockly.utils.xml.textToDom(xmlText);
	for (const block of dom.querySelectorAll('block')) {
		const type = block.getAttribute('type') || '';
		const field = type.startsWith('untranslatable_') ? 'CODE' : type.startsWith('call_expression') ? 'NAME' : null;
		if (!field) continue;
		for (const child of block.children) if (child.getAttribute('name') === field) texts.push(child.textContent);
	}
	for (const text of texts) for (const word of namesReadByCode(p2b, text)) if (info.rewritten.has(word)) names.add(word);
	return names;
}

// A call of a function or a variable that stays code is code: the procedure block would write the name of the
// function under another one (`def input(p)` -> `input2`), and `Foo` and `foo` would call the same function.
utils.callInterceptors.unshift((node, parent, p2b) => {
	const callee = node?.children?.[0];
	if (callee?.type !== 'identifier') return null;
	const info = renamedNamesOf(p2b);
	return info?.functions?.has(callee.text) && keptAsCodeNames(p2b).has(callee.text) ? p2b.untranslatableExpression(node) : null;
});

{
	const p2b = window.Python2Blocks;
	const identifier = p2b?.determineIdentifierBlockType;
	if (typeof identifier !== 'function') warnMissingOverride('determineIdentifierBlockType');
	if (typeof identifier === 'function' && !identifier.steamiRenamedNames) {
		const readsName = function (node, ...rest) {
			const name = node?.text;
			const info = renamedNamesOf(this);
			if (info && typeof name === 'string' && (keptAsCodeNames(this).has(name)
				|| (generatorRewrites(name) && !info.bound.has(name)))) return this.untranslatableExpression(node);
			return identifier.call(this, node, ...rest);
		};
		readsName.steamiRenamedNames = true;
		p2b.determineIdentifierBlockType = readsName;
	}
	const blockType = p2b?.getBlockType;
	if (typeof blockType !== 'function') warnMissingOverride('getBlockType');
	if (typeof blockType === 'function' && !blockType.steamiRenamedNames) {
		const bindsName = function (node, ...rest) {
			const names = keptAsCodeNames(this);
			if (names.size && nodeBindsAny(node, names)) return this.untranslatableBlock(node);
			return blockType.call(this, node, ...rest);
		};
		bindsName.steamiRenamedNames = true;
		p2b.getBlockType = bindsName;
	}
	const convert = p2b?.convertAstToXml;
	if (typeof convert !== 'function') warnMissingOverride('convertAstToXml');
	if (typeof convert === 'function' && !convert.steamiRenamedNames) {
		// injectBlocks converts twice (functions, then blocks): the names are found on the first conversion
		const keepsNames = function (firstPass = true, ast = null) {
			if (firstPass !== true || ast !== null) return convert.call(this, firstPass, ast);
			let state = this._steamiKeepsAsCode;
			if (!state || state.calls >= 2 || state.code !== this.code) state = this._steamiKeepsAsCode = { code: this.code, names: null, calls: 0 };
			state.calls += 1;
			let xml = convert.call(this);
			if (state.names === null) {
				state.names = new Set();
				// a function kept as code for its name can name other variables: again until no new name appears
				for (let known = -1; known < state.names.size;) {
					known = state.names.size;
					for (const name of namesOfKeptCode(this, xml)) state.names.add(name);
					if (state.names.size > known) {
						this.resetBlocks();
						xml = convert.call(this);
					}
				}
			}
			return xml;
		};
		keepsNames.steamiRenamedNames = true;
		p2b.convertAstToXml = keepsNames;
	}
}
// END names that the Python generator rewrites

// BEGIN comments at the end of a line, and floats with a whole value (steamicc/interfaces#347)
// A comment block is a line of its own: `x = 1  # first` gave the comment on the next line, and the comment of a header
// (`if x:  # second`), out of the body in the syntax tree, was lost. The comment of a header goes first in the body, and
// the comment block remembers its place in its data, that the generator reads (generators/specific/input_output.js):
// - "line-end": after the block before it;
// - "header-end": after the header of the body it starts;
// - "return-end": after the value that the function block returns;
// - "line-end:<code>": after this line of the program, that no block of the body writes (an import, an instance).
function placeComments(node) {
	const children = node?.children;
	if (!Array.isArray(children)) return;
	const body = children.findIndex((child) => child.type === 'block');
	const colon = children.findLastIndex((child, index) => index < body && child.type === ':');
	if (body > 0 && colon >= 0) {
		const comments = children.slice(colon + 1, body).filter((child) => child.type === 'comment');
		for (const comment of comments) if (comment.start.row === children[colon].end.row) comment.steamiPlace = 'header-end';
		if (comments.length) {
			children[body].children.unshift(...comments);
			node.children = children.filter((child) => !comments.includes(child));
		}
	}
	// nothing can follow the block of `break` or `continue`: the comment of its line goes on the line before
	children.forEach((child, index) => {
		const before = children[index - 1];
		if (child.type !== 'comment' || !['break_statement', 'continue_statement'].includes(before?.type) || before.end.row !== child.start.row) return;
		children.splice(index - 1, 2, child, before);
	});
	children.forEach((child, index) => {
		const before = children[index - 1];
		if (child.type === 'comment' && !child.steamiPlace && /_statement$/.test(before?.type || '') && before.end.row === child.start.row) {
			child.steamiAfter = before;
			before.steamiHasComment = true;
		}
		placeComments(child);
	});
}

// `a = b = 0` has several names for one value, and a block has one: it is read as `a = 0` then `b = 0`, or `a = f()` then
// `b = a` when the value is not a constant (computed once, and one list for both names). Names only, each one once; an
// object (`a = b = Led()`) stays code.
const CONSTANT_VALUES = new Set(['integer', 'float', 'string', 'true', 'false', 'none']);
function splitAssignments(node) {
	if (!Array.isArray(node?.children)) return;
	node.children = node.children.flatMap((child) => {
		splitAssignments(child);
		const parts = child.type === 'expression_statement' && child.children.length === 1 ? [child.children[0]] : [];
		while (parts.at(-1)?.type === 'assignment' && parts.at(-1).children.length === 3) parts.push(parts.at(-1).children[2]);
		if (parts.length < 3) return [child];
		const value = parts.pop();
		const names = parts.map((part) => part.children[0]);
		if (names.some((name) => name.type !== 'identifier') || new Set(names.map((name) => name.text)).size !== names.length
			|| value.type === 'assignment' || (value.type === 'call' && /^(\w+\.)*[A-Z]\w*$/.test(value.children[0].text))) return [child];
		const constant = CONSTANT_VALUES.has((value.type === 'unary_operator' ? value.children[1] : value).type)
			&& !(value.children || []).some((part) => part.type === 'interpolation');
		return names.map((name, index) => {
			const given = index === 0 ? value : structuredClone(constant ? value : names[0]);
			const text = `${name.text} = ${given.text}`;
			return { ...child, text, children: [{ ...parts[index], text, children: [name, parts[index].children[1], given] }] };
		});
	});
}

function commentPlace(node) {
	if (node.steamiPlace) return node.steamiPlace;
	const before = node.steamiAfter;
	if (!before) return null;
	if (before.type === 'pass_statement') return before.steamiHasBlock ? 'line-end' : null;
	if (before.steamiHasBlock && !/^import_/.test(before.type)) return 'line-end';
	if (before.type === 'return_statement') return 'return-end';
	return before.text.includes('\n') ? null : `line-end:${before.text}`;
}

{
	const p2b = window.Python2Blocks;
	const wrap = (name, build) => {
		const original = p2b?.[name];
		if (typeof original !== 'function') return warnMissingOverride(name);
		if (original.steamiPlaces) return;
		p2b[name] = build(original);
		p2b[name].steamiPlaces = true;
	};
	wrap('parseCode', (parse) => function (...args) {
		const ast = parse.apply(this, args);
		splitAssignments(ast);
		placeComments(ast);
		return ast;
	});
	// the statement before the comment made a block, or not (an instance that the blocks create)
	wrap('serializeNode', (serialize) => function (node, ...rest) {
		const xml = serialize.call(this, node, ...rest);
		if (node?.steamiHasComment) node.steamiHasBlock = Boolean(xml?.getAttribute && this.blockConnections(xml.getAttribute('type')).previous);
		return xml;
	});
	wrap('rawStatementXml', (raw) => function (node, ...rest) {
		if (node?.steamiHasComment) node.steamiHasBlock = true;
		return raw.call(this, node, ...rest);
	});
	wrap('createBlocklyBlockXml', (create) => function (node, type, fields, ...rest) {
		const xml = create.call(this, node, type, fields, ...rest);
		let data = null;
		if (type === 'text_comment' && node?.type === 'comment') data = commentPlace(node);
		// the number field reads 2.0 as 2, an integer: the text of the program is kept beside it (not by py2vitta.py, whose
		// projects do not change)
		if (!this.steamiWholeFloatsAsIntegers && type === 'math_number' && typeof node?.text === 'string' && /^-?\s*[\d._]+(?:e[-+]?\d+)?$/i.test(node.text) && /[.e]/i.test(node.text)
			&& Number.isInteger(Number(node.text.replace(/[_\s]/g, '')))) data = node.text.replace(/\s/g, '');
		if (data && xml?.append) xml.append(utils.newNode('data', {}, data, node));
		return xml;
	});
}
// END comments at the end of a line, and floats with a whole value
