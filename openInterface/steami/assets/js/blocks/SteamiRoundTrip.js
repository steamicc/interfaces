// Python to blocks and blocks to Python, for the tools and the tests that drive the page (steamicc/interfaces#142): they
// do not depend on the private methods of the editor. Every function replaces the blocks of the workspace. The editor
// itself does not use it.
(function (root) {
	'use strict';

	// The start block and the loops in a column, the functions in another one, by the real size of the blocks
	function arrangeInColumns(ws) {
		const topBlocks = ws.getTopBlocks(true);
		if (topBlocks.length > 1) {
			const primary = [];
			const secondary = [];
			for (const b of topBlocks) {
				if (b.type === 'on_start' || b.type === 'forever') {
					primary.push(b);
				} else {
					secondary.push(b);
				}
			}
			// The start block, then the forever blocks in source order (#146). code2blocks
			// creates the forever blocks in source order, and ws.getTopBlocks(false) keeps the
			// creation order. ws.getTopBlocks(true) sorts by position: organizePrototypeBlocks
			// only moves the first forever block, so the others would come before it.
			const created = ws.getTopBlocks(false);
			const rank = (b) => (b.type === 'on_start' ? -1 : created.indexOf(b));
			primary.sort((a, b) => rank(a) - rank(b));
			let yLeft = 20;
			let maxLeftWidth = 0;
			for (const b of primary) {
				b.render?.();
				const rect = b.getBoundingRectangle();
				const width = rect ? (rect.right - rect.left) : b.getHeightWidth().width;
				const height = rect ? (rect.bottom - rect.top) : b.getHeightWidth().height;
				const pos = b.getRelativeToSurfaceXY();
				b.moveBy(20 - pos.x, yLeft - pos.y);
				maxLeftWidth = Math.max(maxLeftWidth, width);
				yLeft += Math.ceil(height) + 60;
			}
			const xRight = primary.length ? Math.round(20 + maxLeftWidth + 80) : 20;
			let yRight = 20;
			for (const b of secondary) {
				b.render?.();
				const rect = b.getBoundingRectangle();
				const height = rect ? (rect.bottom - rect.top) : b.getHeightWidth().height;
				const pos = b.getRelativeToSurfaceXY();
				b.moveBy(xRight - pos.x, yRight - pos.y);
				yRight += Math.ceil(height) + 60;
			}
			// The code is generated in the order of ws.getTopBlocks(true): by y + x * sin(3°)
			// of each block's bounding box. The forever blocks go down until they come after
			// the last function, so the order is always: start block, functions, forever
			// blocks, the order py2vitta's normalizer gives the objects (#145).
			const scan = Math.sin(3 * Math.PI / 180);
			const key = (b) => {
				const rect = b.getBoundingRectangle();
				return rect.top + scan * rect.left;
			};
			const forevers = primary.filter((b) => b.type === 'forever');
			if (forevers.length && secondary.length) {
				const last = Math.max(...secondary.map(key));
				if (key(forevers[0]) <= last) {
					const shift = Math.ceil(last - key(forevers[0])) + 20;
					for (const b of forevers) b.moveBy(0, shift);
				}
			}
		}
	}

	const typesOf = (ws) => ws.getAllBlocks(false).map((block) => block.type);

	root.SteamiRoundTrip = {
		/**
		 * The parser of Python must be ready: await Python2Blocks.initParser().
		 * @param {string} code
		 * @param {{columns: boolean, wholeFloatsAsIntegers: boolean}} [options] both for the projects of py2vitta.py:
		 *   columns lays the blocks out in two columns, wholeFloatsAsIntegers turns f(2.0) into f(2)
		 * @returns {{xml: string, blockTypes: Array<string>, untranslated: Array<string>, warnings: Array<string>}}
		 *   untranslated: "type: text" of the blocks that only hold Python; warnings: the errors that the editor logged
		 */
		toBlocks(code, { columns = false, wholeFloatsAsIntegers = false } = {}) {
			const ws = Blockly.getMainWorkspace();
			const converter = root.Python2Blocks;
			const warnings = [];
			ws.clear();
			// The disabled blocks of the previous program would come back
			converter.storedDisabledBlocks = [];
			converter.steamiWholeFloatsAsIntegers = wholeFloatsAsIntegers;
			converter.code = code;
			const logError = console.error;
			console.error = (...args) => {
				warnings.push(args.map((arg) => (arg && arg.stack) ? arg.stack : String(arg)).join(' '));
				logError.apply(console, args);
			};
			try {
				converter.injectBlocks();
			} finally {
				console.error = logError;
			}
			if (columns) arrangeInColumns(ws);
			return {
				xml: CodeManager.getSharedInstance()._workspaceToXml(),
				blockTypes: typesOf(ws),
				untranslated: ws.getAllBlocks(false)
					.filter((block) => /^(call_expression|untranslatable_)/.test(block.type))
					.map((block) => block.type + ': ' + (block.getFieldValue('NAME') || block.getFieldValue('CODE') || '')),
				warnings
			};
		},

		/**
		 * Open the blocks of a saved project, as the editor does.
		 * @param {string} xml
		 * @returns {{blockTypes: Array<string>}}
		 */
		openBlocks(xml) {
			const ws = Blockly.getMainWorkspace();
			ws.clear();
			CodeManager.getSharedInstance()._xmlToWorkspace(xml);
			return { blockTypes: typesOf(ws) };
		},

		/**
		 * @param {string} xml
		 * @returns {{code: string, blockTypes: Array<string>}}
		 */
		toPython(xml) {
			const { blockTypes } = this.openBlocks(xml);
			return { code: Blockly.Python.workspaceToCode(Blockly.getMainWorkspace()), blockTypes };
		}
	};
})(window);
