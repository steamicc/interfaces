/**
 * @fileoverview Input/output generators for STeaMi.
 */

// I2C bus of the connectors, at 100 kHz: supported by every module
const STEAMI_I2C_EXT = 'machine.I2C("I2CEXT", freq=100000)';

// External modules (Grove, NFC, camera): their generators, shared with the WB55, use I2C(1), which is the internal bus
// of the STeaMi (its own sensors, some with the same address as a module). They share one bus of the connectors.
const addStm32Init = Blockly.Python.addInit;
Blockly.Python.addInit = function (initTag, code) {
    if (typeof code === "string" && code.includes("machine.I2C(1)")) {
        addStm32Init.call(this, "steami_i2c_ext", `steami_i2c_ext = ${STEAMI_I2C_EXT}`);
        code = code.replaceAll("machine.I2C(1)", "steami_i2c_ext");
    }
    return addStm32Init.call(this, initTag, code);
};

Blockly.Python.io_steami_onSwitchButtonState = function (block) {
    const button = block.getFieldValue("SWITCH").replace("_BUTTON", "");
    const not = block.getFieldValue("STATE") === "RELEASED" ? "not " : "";
    const branchCode = Blockly.Python.statementToCode(block, "DO") || Blockly.Python.PASS;
    return `if ${not}${getSteamiObject("Buttons")}.is_pressed('${button}'):` + NEWLINE + branchCode;
};

/**
 * Generators returning the result of a method of the steami library.
 * @param {Object} values - type of the block -> function(block) returning the code
 */
function addSteamiValues(values) {
    for (const [type, getCode] of Object.entries(values)) {
        Blockly.Python[type] = (block) => [getCode(block), Blockly.Python.ORDER_ATOMIC];
    }
}

// Board shared by the functions of the library
const getSteamiBoard = () => {
    steamiImport("Steami");
    return "Steami";
};

// Pad (P24, P25, P28 or P29) of the shell of the board
const getSteamiPad = (block) => {
    const pad = block.getFieldValue("PAD");
    const variable = "steami_pad_" + pad.toLowerCase();
    Blockly.Python.addImport("steami_pad", IMPORT_STEAMI("Pad"));
    Blockly.Python.addImport(variable, IMPORT_STEAMI("PAD_" + pad));
    Blockly.Python.addInit(variable, `${variable} = Pad(PAD_${pad})`);
    return variable;
};

addSteamiValues({
    // buttons
    io_steami_getButtonState: (block) => `${getSteamiObject("Buttons")}.${block.getFieldValue("STATE")}('${block.getFieldValue("SWITCH")}')`,
    io_steami_getPresses: (block) => `${getSteamiObject("Buttons")}.get_presses('${block.getFieldValue("SWITCH")}')`,
    io_steami_getButtonStateFromValue: (block) => `${getSteamiObject("Buttons")}.${block.getFieldValue("STATE")}(${steamiInput(block, "BUTTON", "'A'")})`,
    io_steami_getPressesFromValue: (block) => `${getSteamiObject("Buttons")}.get_presses(${steamiInput(block, "BUTTON", "'A'")})`,
    io_steami_getPressedButton: (block) => `${getSteamiObject("Buttons")}.wait_for_press(${steamiInput(block, "TIMEOUT", "")})`,
    // pads and pins
    io_steami_readPad: (block) => `${getSteamiPad(block)}.read()`,
    io_steami_readPullUpPin: (block) => {
        const pin = block.getFieldValue("PIN");
        const variable = pin.replace(/'/g, "").toLowerCase() + "_pullup";
        Blockly.Python.addImport("machine", IMPORT_MACHINE);
        Blockly.Python.addInit(variable, `${variable} = machine.Pin(${pin}, machine.Pin.IN, machine.Pin.PULL_UP)`);
        return `${variable}.value()`;
    },
    // board
    io_steami_getBoardInfo: (block) => {
        const info = block.getFieldValue("INFO");
        if (info !== "board_name()") return `${getSteamiBoard()}.${info}`;
        getSteamiBoard();
        Blockly.Python.addFunction("steami_board_name", FUNCTIONS_STEAMI.DEF_STEAMI_BOARD_NAME);
        return "steami_board_name()";
    },
    io_steami_isV1c: () => `${getSteamiBoard()}.is_v1c()`,
    // the name of the function is a constant of the library: Function.TEMPERATURE
    io_steami_hasFunction: (block) => {
        getSteamiBoard();
        Blockly.Python.addImport("steami_Function", IMPORT_STEAMI("Function"));
        return `Steami.has(Function.${block.getFieldValue("FUNCTION").toUpperCase()})`;
    },
    io_steami_scanI2C: (block) => {
        if (block.getFieldValue("BUS") !== "external") return `${getSteamiBoard()}.i2c().scan()`;
        Blockly.Python.addImport("machine", IMPORT_MACHINE);
        Blockly.Python.addInit("steami_i2c_ext", `steami_i2c_ext = ${STEAMI_I2C_EXT}`);
        return "steami_i2c_ext.scan()";
    }
});

// Milliseconds between two values of utime.ticks_ms(), which wraps around
Blockly.Python.io_steami_getTicksDiff = function (block) {
    Blockly.Python.addImport("utime", IMPORT_UTIME);
    return [`utime.ticks_diff(${steamiInput(block, "END", "None")}, ${steamiInput(block, "START", "None")})`, Blockly.Python.ORDER_FUNCTION_CALL];
};

// Runs a text as Python code. A text typed in the block goes through the usual text writer, which escapes its quotes,
// backslashes and line breaks (the kit's injection text has an apostrophe and a line break) and uses quotation marks
// when the text holds apostrophes. The micro:bit block raises a global flag instead, which writes the text between
// quotation marks without any escape and stays raised when the code is not a typed text.
Blockly.Python.io_steami_exec = function (block) {
    return `exec(${steamiValue(block, "CODE", "''")})` + NEWLINE;
};

Blockly.Python.io_steami_waitForPress = function () {
    return `${getSteamiObject("Buttons")}.wait_for_press()` + NEWLINE;
};

Blockly.Python.io_steami_forgetPress = function (block) {
    return `${getSteamiObject("Buttons")}.was_pressed('${block.getFieldValue("SWITCH")}')` + NEWLINE;
};

Blockly.Python.io_steami_writePad = function (block) {
    return `${getSteamiPad(block)}.write(${steamiInput(block, "STATE")})` + NEWLINE;
};

// A pad in input mode with its pull-up resistor says so: set_input(True)
Blockly.Python.io_steami_setPadMode = function (block) {
    const mode = block.getFieldValue("MODE");
    return `${getSteamiPad(block)}.${mode === "set_input()" ? "set_input(True)" : mode}` + NEWLINE;
};

// BEGIN pin blocks: a pin object of the program (`led = Pin('P0', Pin.OUT)`), `led.on()`, `led.value(1)`, `led.value()`
const STEAMI_PIN_MODES = { OUT: "Pin.OUT", IN: "Pin.IN", IN_PULL_UP: "Pin.IN, Pin.PULL_UP", IN_PULL_DOWN: "Pin.IN, Pin.PULL_DOWN" };
const steamiPinName = (block) => Blockly.Python.nameDB_.getName(block.getFieldValue("VAR"), Blockly.VARIABLE_CATEGORY_NAME);

Blockly.Python.io_steami_pin = function (block) {
    const mode = STEAMI_PIN_MODES[block.getFieldValue("MODE")];
    Blockly.Python.addImport("machine_Pin", "from machine import Pin");
    return [`Pin(${block.getFieldValue("PIN")}, ${mode})`, Blockly.Python.ORDER_ATOMIC];
};

// `ADC(Pin('P3')).read_u16()` and `PWM(Pin('P10'), freq=1000, duty_u16=0).duty_u16(...)`, from 0 to 65535, as the examples of
// the library write them: one object for each pin, and for each frequency of a pin.
function steamiMachineObject(name, className, args) {
    Blockly.Python.addImport("machine_" + className, `from machine import ${className}`);
    Blockly.Python.addImport("machine_Pin", "from machine import Pin");
    Blockly.Python.addInit(name, `${name} = ${className}(${args})`);
    return name;
}
const steamiPinId = (block) => block.getFieldValue("PIN").replace(/'/g, "").toLowerCase();

Blockly.Python.io_steami_readAnalog16 = function (block) {
    const adc = steamiMachineObject(`adc_${steamiPinId(block)}`, "ADC", `Pin(${block.getFieldValue("PIN")})`);
    return [`${adc}.read_u16()`, Blockly.Python.ORDER_FUNCTION_CALL];
};

Blockly.Python.io_steami_writePwm16 = function (block) {
    const frequency = block.getFieldValue("FREQUENCY");
    const pwm = steamiMachineObject(`pwm_${steamiPinId(block)}_${frequency}hz`, "PWM",
        `Pin(${block.getFieldValue("PIN")}), freq=${frequency}, duty_u16=0`);
    return `${pwm}.duty_u16(${Blockly.Python.valueToCode(block, "VALUE", Blockly.Python.ORDER_NONE) || "0"})` + NEWLINE;
};

// A kept `from machine import Pin, I2C` that the program has at its head already imports Pin: the import of the pin block
// is written once. The head is read when the code is generated, so the block imports Pin again as soon as that line
// is no longer there (steamicc/interfaces#333).
const sharedFinishWithPin = Blockly.Python.finish;
Blockly.Python.finish = function (userLoop) {
    const imports = Blockly.Python.imports_;
    const importsPin = (code) => {
        const names = /^from\s+machine\s+import\s+([\s\S]+)$/.exec(String(code).replace(/#[^\n]*/g, '').trim())?.[1]
            .trim().replace(/^\(([\s\S]*)\)$/, "$1").split(",").map((name) => name.trim().replace(/\s+/g, " "));
        return Boolean(names?.includes("Pin"));
    };
    if (imports && imports.machine_Pin === "from machine import Pin"
        && Object.entries(imports).some(([tag, code]) => tag !== "machine_Pin" && importsPin(code))) {
        delete imports.machine_Pin;
    }
    return sharedFinishWithPin.call(this, userLoop);
};

// The imports are written at the head of the program, before the statements of the "on start" block: the docstring of
// the program, which comes before its imports, went after them, and `from __future__` after the other imports (it must
// be the first statement after the docstring). The docstring and the `from __future__` lines are put back first
// (steamicc/interfaces#343).
const sharedFinishWithHead = Blockly.Python.finish;
Blockly.Python.finish = function (userLoop) {
    let docstring = null;
    try {
        // the first statements of the "on start" block, up to the docstring: only imports before it
        let block = Blockly.getMainWorkspace()?.getBlocksByType("on_start", false)[0]?.getInputTargetBlock("DO");
        while (block && block.type === "untranslatable_block" && /^(import|from)\s/.test(block.getFieldValue("CODE") || "")) {
            block = block.getNextBlock();
        }
        // a comment before it (`# -*- coding: utf-8 -*-`) stays before it (steamicc/interfaces#347)
        let comments = "";
        for (; block?.type === "text_comment" && !block.data; block = block.getNextBlock()) comments += `#${block.getFieldValue("TEXT")}\n`;
        if (block?.type === "comment_docstrings") docstring = `${comments}"""${block.getFieldValue("COMMENT")}"""\n`;
    } catch {
        docstring = null;
    }
    const code = sharedFinishWithHead.call(this, userLoop);
    const futures = code.match(/^from __future__ import [^\n(]+$/gm) || [];
    let rest = code;
    for (const line of futures) rest = rest.replace(line + "\n", "");
    if (docstring && rest.includes(docstring)) rest = rest.replace(docstring, "");
    if (!futures.length && !(docstring && rest !== code)) return code;
    const head = (docstring && code.includes(docstring) ? docstring : "") + futures.map((line) => line + "\n").join("");
    return head + rest.replace(/^\n+/, head ? "\n" : "");
};

// BEGIN comments at the end of a line (steamicc/interfaces#347)
// The data of a comment block converted from Python says where the comment was (ast_steami.js, commentPlace). A comment
// whose line is not known yet is written with a mark, an invisible character, that finish replaces. A comment that has
// lost its line (block moved, line written in another way) has a line of its own, like the comments of the toolbox.
const COMMENT_MARKS = {"header-end": "\u2063", "return-end": "\u2064", "line-end:": "\u2062"};
let steamiCommentLines = [];

const sharedComment = Blockly.Python.text_comment;
Blockly.Python.text_comment = function (block) {
    const text = block.getFieldValue("TEXT");
    const line = block.data?.startsWith("line-end:") ? block.data.slice("line-end:".length) : null;
    if (line) steamiCommentLines.push({text, line});
    const mark = COMMENT_MARKS[line ? "line-end:" : block.data];
    return mark ? `#${mark}${text}` + NEWLINE : sharedComment.call(this, block);
};

const sharedScrub = Blockly.Python.scrub_;
Blockly.Python.scrub_ = function (block, code, thisOnly) {
    const comment = block.nextConnection?.targetBlock();
    if (thisOnly || typeof code !== "string" || comment?.type !== "text_comment" || comment.data !== "line-end" || !comment.isEnabled()
        || !/(?:^|\n)[^\n]*\S[^\n]*\n$/.test(code) || /(?:^|\n)\s*#[^\n]*\n$/.test(code)) {
        return sharedScrub.call(this, block, code, thisOnly);
    }
    const line = `${code.slice(0, -1)}  #${comment.getFieldValue("TEXT")}` + NEWLINE;
    return sharedScrub.call(this, block, line, true) + this.blockToCode(comment.getNextBlock());
};

function placeSteamiComments(code) {
    const waiting = steamiCommentLines;
    steamiCommentLines = [];
    if (!/#[\u2062-\u2064]/.test(code)) return code;
    const lines = code.split("\n");
    const isCode = (line) => line !== undefined && line.trim() !== "" && !line.trim().startsWith("#");
    lines.forEach((line, index) => {
        const [, indent, mark, text] = line.match(/^(\s*)#([\u2062-\u2064])(.*)$/) || [];
        if (!mark) return;
        let target = -1;
        if (mark === COMMENT_MARKS["header-end"]) {
            target = index - 1;
            // the function blocks write "global" lines between the header and the body; a line already placed is null
            while (target >= 0 && (lines[target] === null || /^\s*global\s/.test(lines[target]))) target -= 1;
            if (!isCode(lines[target]) || !lines[target].trimEnd().endsWith(":")) target = -1;
        } else if (mark === COMMENT_MARKS["return-end"]) {
            if (/^\s*return\b/.test(lines[index + 1] || "")) target = index + 1;
        } else {
            const found = waiting.findIndex((comment) => comment.text === text);
            const [comment] = found >= 0 ? waiting.splice(found, 1) : [];
            if (comment) target = lines.findIndex((other) => other?.trim() === comment.line.trim());
        }
        if (target >= 0) {
            lines[target] = `${lines[target].trimEnd()}  #${text}`;
            lines[index] = null;
        } else {
            lines[index] = `${indent}#${text}`;
        }
    });
    return lines.filter((line) => line !== null).join("\n");
}

const sharedFinishWithComments = Blockly.Python.finish;
Blockly.Python.finish = function (userLoop) {
    return placeSteamiComments(sharedFinishWithComments.call(this, userLoop));
};
// END comments at the end of a line

// `2.0` is a float: the number field reads it as 2, the text of the program is in the data of the block, until the
// number changes (steamicc/interfaces#347)
const sharedNumber = Blockly.Python.math_number;
Blockly.Python.math_number = function (block) {
    const result = sharedNumber.call(this, block);
    const text = block.data;
    return /^-?[\d._]+(?:e[-+]?\d+)?$/i.test(text || "") && Number(text.replaceAll("_", "")) === result[0] ? [text, result[1]] : result;
};

Blockly.Python.io_steami_pinOnOff = function (block) {
    return `${steamiPinName(block)}.${block.getFieldValue("STATE")}()` + NEWLINE;
};

Blockly.Python.io_steami_pinWrite = function (block) {
    return `${steamiPinName(block)}.value(${steamiInput(block, "VALUE", "0")})` + NEWLINE;
};

Blockly.Python.io_steami_pinRead = function (block) {
    return [`${steamiPinName(block)}.value()`, Blockly.Python.ORDER_ATOMIC];
};
// END pin blocks

Blockly.Python.io_steami_printInfo = function () {
    return `${getSteamiBoard()}.print_info()` + NEWLINE;
};

// Name kept in the memory of the board
Blockly.Python.io_steami_setBoardName = function (block) {
    getSteamiBoard();
    Blockly.Python.addFunction("steami_set_board_name", FUNCTIONS_STEAMI.DEF_STEAMI_SET_BOARD_NAME);
    return `steami_set_board_name(${steamiTextArg(block, "NAME")})` + NEWLINE;
};

// Chips and statuses of the library (blocks of this editor, with no equivalent on the beta)

const addSteamiConstantsImport = (name) => Blockly.Python.addImport("steami_" + name.toLowerCase(), IMPORT_STEAMI(name));

Blockly.Python.io_steami_startBoard = function () {
    return `${getSteamiBoard()}.begin()` + NEWLINE;
};

Blockly.Python.io_steami_getChip = function (block) {
    addSteamiConstantsImport("Chip");
    const chip = block.getFieldValue("CHIP");
    return [`Chip.${STEAMI_CHIP_OPTIONS.includes(chip) ? chip : "BME280"}`, Blockly.Python.ORDER_ATOMIC];
};

Blockly.Python.io_steami_getStatusValue = function (block) {
    addSteamiConstantsImport("Status");
    const status = block.getFieldValue("STATUS");
    return [`Status.${STEAMI_STATUS_OPTIONS.includes(status) ? status : "OK"}`, Blockly.Python.ORDER_ATOMIC];
};

// With CHIP left empty, the default chip needs its import too.
const getSteamiClaimedChip = (block) => {
    getSteamiBoard();
    const chip = steamiInput(block, "CHIP", "");
    if (chip) return chip;
    addSteamiConstantsImport("Chip");
    return "Chip.BME280";
};

Blockly.Python.io_steami_claimChip = function (block) {
    return `Steami.claim(${getSteamiClaimedChip(block)})` + NEWLINE;
};

Blockly.Python.io_steami_getClaimStatus = function (block) {
    return [`Steami.claim(${getSteamiClaimedChip(block)})`, Blockly.Python.ORDER_ATOMIC];
};

// Blocks shared with the other boards, with the code of this editor

// The map function is called map_value, as on the beta, so that the map() of Python stays usable
Blockly.Python.math_map = function (block) {
    Blockly.Python.addFunction("map_value", FUNCTIONS_STEAMI.MAP_VALUE);
    const [value, min1, max1, min2, max2] = ["VALUE", "MIN1", "MAX1", "MIN2", "MAX2"]
        .map((name) => Blockly.Python.valueToCode(block, name, Blockly.Python.ORDER_ADDITIVE) || "0");
    return [`map_value(${value}, ${min1}, ${max1}, ${min2}, ${max2})`, Blockly.Python.ORDER_ATOMIC];
};
