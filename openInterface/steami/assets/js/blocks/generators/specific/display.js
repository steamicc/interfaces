/**
 * @fileoverview Display generators for STeaMi.
 *
 * The blocks have the names and shapes of the Vittascience beta. No argument is written when it is the default of the
 * library. A show() sends the whole frame by SPI (115 KB on the V1c), so it is written once after the drawings:
 * - in a program without display_steami_refreshScreen, as on the beta: by the last of the drawing blocks that follow
 *   each other (steamicc/interfaces#307);
 * - in a program with that block, as this editor has always done: the program refreshes the screen itself, only the
 *   old text, pixel and line blocks show at once, and clear/background show unless a show surely follows them.
 */

// Screen: 128x128 on V1a and V1b, 240x240 on V1c. The blocks use 128x128 coordinates, converted by u(), or pixels (UNIT field)

Blockly.Python.display_steami_coordinates = function (block, screen, names) {
    const inPixels = block.getFieldValue("UNIT") === "PIXELS";
    return names.map(name => inPixels ? steamiInput(block, name) : `${screen}.u(${steamiInput(block, name)})`).join(", ");
};

// Coordinates of the blocks that have no unit: always on the grid of 128
function steamiScreenCoordinates(block, screen, ...inputs) {
    return inputs.map((input) => `${screen}.u(${steamiValue(block, input, "0")})`).join(", ");
}

// The colour of a drawing or a widget: written, as a keyword, only when it is not the colour the library uses when
// the argument is missing (the code written before the colour input existed).
const STEAMI_DEFAULT_COLOUR = "(255, 255, 255)";
function steamiColourKeyword(block, byDefault = STEAMI_DEFAULT_COLOUR) {
    const color = Blockly.Python.valueToCode(block, "COLOR", Blockly.Python.ORDER_NONE);
    return color && color !== byDefault ? `, color=${color}` : "";
}

// The « filled » field of the shapes: outline is the default of the library (fill=False)
function steamiFillKeyword(block) {
    return block.getFieldValue("FILL") === "FILLED" ? ", fill=True" : "";
}

// The blocks that draw in the frame. Filled below with the types of the generators that call steamiDrawn().
const STEAMI_DRAWING_BLOCKS = new Set();

// True when the program refreshes the screen itself (an enabled display_steami_refreshScreen block, as on the beta).
// The Python to blocks conversion learns and checks each block alone (isCodeCheck): as in the code it converts, where
// each screen.show() becomes a refresh block, the drawings then write no show() of their own (steamicc/interfaces#313).
function steamiIsRefreshedByProgram(workspace) {
    if (workspace.isCodeCheck) return true;
    return workspace.getBlocksByType("display_steami_refreshScreen", false).some((refresh) => refresh.isEnabled());
}

// The code of a drawing block, then the show() of the beta when the program has no refresh block and the next block
// is not a drawing: comments and disabled blocks between two drawings do not end their run.
function steamiDrawn(block, screen, code) {
    if (steamiIsRefreshedByProgram(block.workspace)) return code + NEWLINE;
    let next = block.getNextBlock();
    while (next && (!next.isEnabled() || next.type === "text_comment")) next = next.getNextBlock();
    return code + NEWLINE + (STEAMI_DRAWING_BLOCKS.has(next?.type) ? "" : `${screen}.show()` + NEWLINE);
}

// The drawing blocks that show the screen at once in a program with a refresh block (they come from the screen
// blocks of the first versions)
function steamiSelfShowing(block, screen, code) {
    return steamiIsRefreshedByProgram(block.workspace) ? code + NEWLINE + `${screen}.show()` + NEWLINE
        : steamiDrawn(block, screen, code);
}

Blockly.Python.display_steami_addOledText = function (block) {
    const screen = steamiInstance("Screen");
    const text = steamiTextArg(block, "TEXT");
    const at = Blockly.Python.display_steami_coordinates(block, screen, ["X", "Y"]);
    return steamiSelfShowing(block, screen, `${screen}.text(${text}, at=(${at}))`);
};

Blockly.Python.display_steami_setOledPixel = function (block) {
    const screen = steamiInstance("Screen");
    const state = steamiValue(block, "STATE", "0");
    const at = steamiScreenCoordinates(block, screen, "X", "Y");
    const color = `((255, 255, 255) if (${state}) else (0, 0, 0))`;
    return steamiSelfShowing(block, screen, `${screen}.pixel(${at}, ${color})`);
};

Blockly.Python.display_steami_drawOledLine = function (block) {
    const screen = steamiInstance("Screen");
    const coords = steamiScreenCoordinates(block, screen, "XA", "YA", "XB", "YB");
    return steamiSelfShowing(block, screen, `${screen}.line(${coords})`);
};

// A clear() only fills the frame in memory. In a program with a refresh block,
// the "clear screen" and "background" blocks add a show() unless the screen is
// surely refreshed right after them.
// That show() would otherwise send a blank frame before the next one: the
// screen flickers (steamicc/interfaces#101).
//
// The next blocks are walked as a small must-reach analysis with three states:
// - SHOWS: every path refreshes the screen before it can wait or leave;
// - FALLTHROUGH: every path runs on to the next block, nothing shown yet;
// - ABORT: a path may wait, loop with no end, leave (return, break, raise) or
//   run unknown code: the cleared screen would stay hidden meanwhile.
const STEAMI_SHOWS = "shows";
const STEAMI_FALLTHROUGH = "fallthrough";
const STEAMI_ABORT = "abort";

// Value blocks that wait for the user, a sensor or the USB flash. The few
// milliseconds a first reading may take (begin() on first use) do not count.
const STEAMI_BLOCKING_VALUES = new Set([
    "io_steami_getPressedButton",
    "sensors_steami_waitForGesture",
    "sensors_steami_getCalibrationResult",
    "communication_steami_usbGetNameResult",
    "communication_steami_usbGetClearResult",
]);

// Values made of code the blocks do not know (raw expressions, generic calls).
const STEAMI_UNKNOWN_VALUE = /^(untranslatable_expression|call_expression)/;

// Blocks that draw and show at once.
const STEAMI_SELF_SHOWING = new Set([
    "display_steami_addOledText",
    "display_steami_setOledPixel",
    "display_steami_drawOledLine",
]);

// Statements that neither wait nor leave: computations and one-shot outputs
// (a print takes a few milliseconds on the serial port, as a sensor reading).
// Every other display_steami_* statement only draws in the frame.
const STEAMI_STRAIGHT_STATEMENTS = new Set([
    "variables_set",
    "variables_set_tuple",
    "variables_increment",
    "communication_serialWrite",
    "math_change",
    "lists_setIndex",
    "lists_append",
    "lists_reverse",
    "lists_sort",
    "lists_getIndex",
    "text_append",
    "text_comment",
    "comment_docstrings",
    "controls_pass_statements",
    "io_initChronometer",
    "actuators_steami_tone",
    "actuators_steami_noTone",
    "io_steami_setPadMode",
    "io_steami_writePad",
]);

// Blocks that run their DO branch when an event is polled, as an if without else: the button states and the
// radio messages (their helper only reads the messages already heard, it does not wait).
const STEAMI_EVENT_BLOCKS = new Set([
    "io_steami_onSwitchButtonState",
    "communication_steami_onRadioDataReceived",
    "communication_steami_onRadioNumberReceived",
    "communication_steami_onRadioValueReceived",
]);

// Loops that end: they may run zero times, so they never show for sure.
const STEAMI_FINITE_LOOPS = new Set(["controls_repeat", "controls_for", "controls_forEach"]);

// Screen methods that only draw in the frame, as raw code keeps them (ex: a
// colour the blocks cannot express).
const STEAMI_SCREEN_DRAWING = "title|subtitle|value|gauge|bar|graph|menu|compass|watch|face|text|pixel|line|circle|rect|triangle|arc|clear";

// Statements a function may hold and still only compute, in addition to the straight ones.
const STEAMI_COMPUTING_STATEMENTS = new Set([
    "controls_if",
    "controls_flow_statements",
    "procedures_simple_return",
    "procedures_ifreturn",
    ...STEAMI_FINITE_LOOPS,
]);

// True when the function a block calls is written in the program and cannot wait: all its blocks only compute, as
// those of the functions it calls. `visited` holds the functions already read: each one is read once.
function steamiCallsComputingFunction(call, visited = new Set()) {
    const definition = Blockly.Procedures.getDefinition(call.getFieldValue("NAME"), call.workspace);
    if (!definition?.isEnabled()) return false;
    if (visited.has(definition.id)) return true;
    visited.add(definition.id);
    return definition.getDescendants(false).every((block) => {
        if (block === definition || !block.isEnabled()) return true;
        if (block.type.startsWith("procedures_call")) return steamiCallsComputingFunction(block, visited);
        if (block.previousConnection) {
            return STEAMI_STRAIGHT_STATEMENTS.has(block.type) || STEAMI_COMPUTING_STATEMENTS.has(block.type);
        }
        return !STEAMI_BLOCKING_VALUES.has(block.type) && !STEAMI_UNKNOWN_VALUE.test(block.type);
    });
}

// A call to a function of the program is trusted not to wait in the values
// of a screen block, as before (ex: `une_decimale(...)` in the value of the
// weather station); elsewhere, only when the function surely just computes.
function steamiHasBlockingValue(block) {
    const trustsCalls = block.type.startsWith("display_steami_");
    return block.inputList.some((input) => {
        if (input.connection?.type !== Blockly.ConnectionType.INPUT_VALUE) return false;
        const target = input.connection.targetBlock();
        return target && target.getDescendants(false).some((b) => STEAMI_BLOCKING_VALUES.has(b.type)
            || STEAMI_UNKNOWN_VALUE.test(b.type)
            || (!trustsCalls && b.type.startsWith("procedures_call") && !steamiCallsComputingFunction(b)));
    });
}

// The names raw code gives to the screen of the blocks: steami_screen, and the
// program's variable that code-to-blocks rewrites into `ecran = steami_screen`.
function steamiScreenNames(workspace) {
    const names = new Set(["steami_screen"]);
    for (const raw of workspace.getBlocksByType("untranslatable_block", false)) {
        const alias = (raw.getFieldValue("CODE") || "").trim().match(/^([A-Za-z_]\w*)\s*=\s*steami_screen$/);
        if (alias && raw.isEnabled()) names.add(alias[1]);
    }
    return names;
}

// One raw line calling the screen of the blocks, with no call in its arguments.
function steamiRawScreenCall(block) {
    const call = (block.getFieldValue("CODE") || "").trim()
        .match(new RegExp(`^([A-Za-z_]\\w*)\\.(show|${STEAMI_SCREEN_DRAWING})\\(([^()\\n;]*)\\)$`));
    if (!call || !steamiScreenNames(block.workspace).has(call[1])) return STEAMI_ABORT;
    if (call[2] === "show") return call[3].trim() === "" ? STEAMI_SHOWS : STEAMI_ABORT;
    return STEAMI_FALLTHROUGH;
}

function steamiBranches(block) {
    if (STEAMI_EVENT_BLOCKS.has(block.type)) return {names: ["DO"], exhaustive: false};
    const names = [];
    for (let i = 0; block.getInput("IF" + i); i++) names.push("DO" + i);
    const exhaustive = Boolean(block.getInput("ELSE"));
    if (exhaustive) names.push("ELSE");
    return {names, exhaustive};
}

function steamiAnalyzeBlock(block) {
    if (steamiHasBlockingValue(block)) return STEAMI_ABORT;
    const type = block.type;
    // A clear or a background is shown too: by its own show(), or by the show
    // that surely follows it.
    // scroll() flushes only the rows of its line and blocks until the text has passed: it does not show what is
    // drawn before it, and a show that would come after it comes too late for that. Like a wait.
    if (type === "display_steami_scrollText") return STEAMI_ABORT;
    if (type === "display_steami_refreshScreen" || type === "display_steami_clearOledScreen"
        || type === "display_steami_setOledBackground" || STEAMI_SELF_SHOWING.has(type)) return STEAMI_SHOWS;
    if (type.startsWith("display_steami_") || STEAMI_STRAIGHT_STATEMENTS.has(type)) return STEAMI_FALLTHROUGH;
    if (type === "untranslatable_block") return steamiRawScreenCall(block);
    if (type === "controls_if" || STEAMI_EVENT_BLOCKS.has(type)) {
        const {names, exhaustive} = steamiBranches(block);
        const states = names.map((name) => steamiAnalyzeChain(block.getInputTargetBlock(name)));
        if (states.includes(STEAMI_ABORT)) return STEAMI_ABORT;
        // A missing else runs on: only every branch of an if/else shows for sure.
        return exhaustive && states.every((state) => state === STEAMI_SHOWS) ? STEAMI_SHOWS : STEAMI_FALLTHROUGH;
    }
    if (STEAMI_FINITE_LOOPS.has(type)) {
        // Each turn reaches its end or a show (then the screen is up to date).
        return steamiAnalyzeChain(block.getInputTargetBlock("DO")) === STEAMI_ABORT ? STEAMI_ABORT : STEAMI_FALLTHROUGH;
    }
    return STEAMI_ABORT;
}

function steamiAnalyzeChain(first) {
    for (let block = first; block; block = block.getNextBlock()) {
        // Blockly generates no code for a disabled block and runs on with the next one.
        if (!block.isEnabled()) continue;
        const state = steamiAnalyzeBlock(block);
        if (state !== STEAMI_FALLTHROUGH) return state;
    }
    return STEAMI_FALLTHROUGH;
}

// True when the screen is surely shown after this block, before the program
// can wait or leave. A chain that runs to the end of an if branch goes on
// after the if: the show may follow it there.
function steamiShowFollows(block) {
    let state = steamiAnalyzeChain(block.getNextBlock());
    for (let inner = block; state === STEAMI_FALLTHROUGH;) {
        // The block holding this chain in one of its statement inputs. Out of a
        // loop, a function or the program, the show would come too late.
        const parent = inner.getSurroundParent();
        if (!parent || (parent.type !== "controls_if" && !STEAMI_EVENT_BLOCKS.has(parent.type))) break;
        state = steamiAnalyzeChain(parent.getNextBlock());
        inner = parent;
    }
    return state === STEAMI_SHOWS;
}

Blockly.Python.display_steami_clearOledScreen = function (block) {
    const screen = steamiInstance("Screen");
    if (!steamiIsRefreshedByProgram(block.workspace)) return steamiDrawn(block, screen, `${screen}.clear()`);
    if (steamiShowFollows(block)) {
        return `${screen}.clear()` + NEWLINE;
    }
    return `${screen}.clear()` + NEWLINE + `${screen}.show()` + NEWLINE;
};

Blockly.Python.display_steami_setOledBackground = function (block) {
    const screen = steamiInstance("Screen");
    const color = block.getFieldValue("BACKGROUND") === "1" ? "(255, 255, 255)" : "(0, 0, 0)";
    if (!steamiIsRefreshedByProgram(block.workspace)) return steamiDrawn(block, screen, `${screen}.clear(${color})`);
    if (steamiShowFollows(block)) {
        return `${screen}.clear(${color})` + NEWLINE;
    }
    return `${screen}.clear(${color})` + NEWLINE + `${screen}.show()` + NEWLINE;
};


// Drawings and widgets: they only draw in the frame, the show() comes from steamiDrawn() or from the program
const steamiDrawings = {
    display_steami_fillScreen: (block, screen) => {
        const color = Blockly.Python.valueToCode(block, "COLOR", Blockly.Python.ORDER_NONE);
        return `${screen}.clear(${color && color !== "(0, 0, 0)" ? color : ""})`;
    },
    // widgets
    display_steami_showTitle: (block, screen) => `${screen}.title(${steamiTextArg(block, "TEXT")}${steamiColourKeyword(block, "(153, 153, 153)")})`,
    display_steami_showSubtitle: (block, screen) => `${screen}.subtitle(${steamiSubtitleLines(block)}${steamiColourKeyword(block, "(102, 102, 102)")})`,
    display_steami_showValue: (block, screen) => {
        const value = steamiValue(block, "VALUE", "0");
        const at = block.getFieldValue("AT") === "CENTER" ? "" : `, at='${block.getFieldValue("AT")}'`;
        // The label is optional: empty, nothing is written
        const label = block.getInputTargetBlock("LABEL") ? `, label=${steamiTextArg(block, "LABEL")}` : "";
        return `${screen}.value(${value}, unit=${steamiTextArg(block, "UNIT")}${at}${label}${steamiColourKeyword(block)})`;
    },
    display_steami_showGauge: (block, screen) => `${screen}.gauge(${steamiValue(block, "VALUE", "0")}, ${steamiValue(block, "MIN", "0")}, ${steamiValue(block, "MAX", "100")}${steamiColourKeyword(block, "(187, 187, 187)")})`,
    display_steami_showBar: (block, screen) => {
        const offset = steamiValue(block, "OFFSET", "0");
        return `${screen}.bar(${steamiValue(block, "VALUE", "0")}, ${steamiValue(block, "MAX", "100")}${offset === "0" ? "" : `, y_offset=${offset}`}${steamiColourKeyword(block, "(187, 187, 187)")})`;
    },
    display_steami_showGraph: (block, screen) => `${screen}.graph(${steamiValue(block, "LIST", "[10, 20, 15, 30]")}, ${steamiValue(block, "MIN", "0")}, ${steamiValue(block, "MAX", "100")}${steamiColourKeyword(block, "(187, 187, 187)")})`,
    display_steami_showMenu: (block, screen) => `${screen}.menu(${steamiValue(block, "LIST", "['A', 'B', 'C']")}, selected=${steamiValue(block, "SELECTED", "0")}${steamiColourKeyword(block)})`,
    display_steami_showCompass: (block, screen) => `${screen}.compass(${steamiValue(block, "HEADING", "45")}${steamiColourKeyword(block, "(187, 187, 187)")})`,
    display_steami_showWatch: (block, screen) => {
        const time = [["HOURS", "10"], ["MINUTES", "30"], ["SECONDS", "15"]].map(([name, empty]) => steamiValue(block, name, empty)).join(", ");
        return `${screen}.watch(${time}${steamiColourKeyword(block, "(187, 187, 187)")})`;
    },
    display_steami_showFace: (block, screen) => `${screen}.face('${block.getFieldValue("FACE")}', compact=${block.getFieldValue("COMPACT")}${steamiColourKeyword(block, "(255, 255, 0)")})`,
    display_steami_showCustomFace: (block, screen) => {
        const pixels = block.getFieldValue("PIXELS").split(",");
        const rows = [...Array(8).keys()].map(y => "0b" + [...Array(8).keys()].map(x => pixels[y * 8 + x] ? "1" : "0").join(""));
        return `${screen}.face([${rows.join(", ")}], compact=${block.getFieldValue("COMPACT")}${steamiColourKeyword(block, "(255, 255, 0)")})`;
    },
    // text
    display_steami_addTextAt: (block, screen) => {
        const at = block.getFieldValue("AT");
        const scale = block.getFieldValue("SCALE") === "1" ? "" : `, scale=${block.getFieldValue("SCALE")}`;
        return `${screen}.text(${steamiTextArg(block, "TEXT")}, at='${STEAMI_TEXT_POSITIONS.has(at) ? at : "CENTER"}'${steamiColourKeyword(block)}${scale})`;
    },
    display_steami_addColorText: (block, screen) => {
        const scale = block.getFieldValue("SCALE") === "1" ? "" : `, scale=${block.getFieldValue("SCALE")}`;
        return `${screen}.text(${steamiTextArg(block, "TEXT")}, at=(${Blockly.Python.display_steami_coordinates(block, screen, ["X", "Y"])})${steamiColourKeyword(block)}${scale})`;
    },
    // real pixels: no u() scaling
    display_steami_addPixelText: (block, screen) => `${screen}.text(${steamiTextArg(block, "TEXT")}, at=(${steamiValue(block, "X", "0")}, ${steamiValue(block, "Y", "0")})${steamiColourKeyword(block)})`,
    // shapes
    display_steami_setPixelColor: (block, screen) => `${screen}.pixel(${Blockly.Python.display_steami_coordinates(block, screen, ["X", "Y"])}${steamiColourKeyword(block)})`,
    display_steami_drawLine: (block, screen) => `${screen}.line(${Blockly.Python.display_steami_coordinates(block, screen, ["XA", "YA", "XB", "YB"])}${steamiColourKeyword(block)})`,
    display_steami_drawCircle: (block, screen) => `${screen}.circle(${Blockly.Python.display_steami_coordinates(block, screen, ["X", "Y", "R"])}${steamiColourKeyword(block)}${steamiFillKeyword(block)})`,
    display_steami_drawRectangle: (block, screen) => `${screen}.rect(${Blockly.Python.display_steami_coordinates(block, screen, ["X", "Y", "W", "H"])}${steamiColourKeyword(block)}${steamiFillKeyword(block)})`,
    display_steami_drawTriangle: (block, screen) => `${screen}.triangle(${Blockly.Python.display_steami_coordinates(block, screen, ["XA", "YA", "XB", "YB", "XC", "YC"])}${steamiColourKeyword(block)}, fill=${steamiFilled(block)})`,
    display_steami_drawArc: (block, screen) => {
        const width = Blockly.Python.display_steami_coordinates(block, screen, ["WIDTH"]);
        return `${screen}.arc(${Blockly.Python.display_steami_coordinates(block, screen, ["X", "Y", "R"])}, ${steamiValue(block, "START", "0")}, ${steamiValue(block, "SWEEP", "90")}, width=${width}${steamiColourKeyword(block)})`;
    }
};

for (const [type, draw] of Object.entries(steamiDrawings)) {
    Blockly.Python[type] = (block) => {
        const screen = steamiInstance("Screen");
        return steamiDrawn(block, screen, draw(block, screen));
    };
}

for (const type of [...Object.keys(steamiDrawings), "display_steami_addOledText", "display_steami_setOledPixel",
    "display_steami_drawOledLine", "display_steami_clearOledScreen", "display_steami_setOledBackground",
    "display_steami_showFaceFromValue"]) {
    STEAMI_DRAWING_BLOCKS.add(type);
}

const STEAMI_TEXT_POSITIONS = new Set(["CENTER", "N", "NE", "E", "SE", "S", "SW", "W", "NW"]);

// A subtitle takes one argument per line. A plain text block's field may hold real newlines (multi-line subtitle).
// quote_ turns them into line continuations and a triple-quoted literal would get Blockly's indentation inside the
// string: emit a one-line literal with escaped newlines instead.
function steamiSubtitleLines(block) {
    const target = block.getInputTargetBlock("TEXT");
    if (target && target.type === "text") {
        const raw = target.getFieldValue("TEXT")
            .replace(/\\/g, "\\\\")
            .replace(/\r/g, "\\r")
            .replace(/\n/g, "\\n");
        // Same quoting as Python's repr(), like the normalizer's ast.unparse.
        const literal = !raw.includes("'") ? `'${raw}'`
            : !raw.includes('"') ? `"${raw}"` : `'${raw.replace(/'/g, "\\'")}'`;
        // The split is only needed when the literal holds several lines.
        return target.getFieldValue("TEXT").includes("\n") ? `*str(${literal}).split('\\n')` : literal;
    }
    return `*str(${steamiValue(block, "TEXT", "''")}).split('\\n')`;
}

Blockly.Python.display_steami_refreshScreen = function () {
    return `${steamiInstance("Screen")}.show()` + NEWLINE;
};

// Like the micro:bit's display.scroll(): str() around anything that is not a text. The method flushes the middle band
// itself and blocks until the text has left the screen (no show() of its own to add).
Blockly.Python.display_steami_scrollText = function (block) {
    const delay = steamiValue(block, "DELAY", "80");
    return `${steamiInstance("Screen")}.scroll(${steamiTextArg(block, "TEXT")}${delay === "80" ? "" : `, delay_ms=${delay}`}${steamiColourKeyword(block)})` + NEWLINE;
};

Blockly.Python.display_steami_getColorRGB = function (block) {
    return [`(${["R", "G", "B"].map(name => steamiValue(block, name, "0")).join(", ")})`, Blockly.Python.ORDER_ATOMIC];
};

Blockly.Python.display_steami_controlLed = function (block) {
    const led = getSteamiObject("Led");
    return `${led}.${block.getFieldValue("STATE")}(${steamiInput(block, "LED", "Led.RED")})` + NEWLINE;
};

Blockly.Python.display_steami_turnOffLeds = function () {
    return getSteamiObject("Led") + ".off()" + NEWLINE;
};

Blockly.Python.display_steami_getLedColor = function (block) {
    steamiImport("Led");
    return [`Led.${block.getFieldValue("LED")}`, Blockly.Python.ORDER_ATOMIC];
};

Blockly.Python.display_steami_getScreenInfo = function (block) {
    return [`${getSteamiObject("Screen")}.${block.getFieldValue("INFO")}`, Blockly.Python.ORDER_ATOMIC];
};

// The scale is written only when it is not 1, the default of the library
Blockly.Python.display_steami_getTextWidth = function (block) {
    const scale = block.getFieldValue("SCALE");
    return [`${getSteamiObject("Screen")}.text_width(${steamiValue(block, "TEXT", "''")}${scale === "1" ? "" : `, ${scale}`})`, Blockly.Python.ORDER_ATOMIC];
};

Blockly.Python.display_steami_getTextHeight = function (block) {
    const scale = block.getFieldValue("SCALE");
    return [`${getSteamiObject("Screen")}.text_height(${scale === "1" ? "" : scale})`, Blockly.Python.ORDER_ATOMIC];
};

Blockly.Python.display_steami_getCenter = function () {
    return [`${getSteamiObject("Screen")}.center`, Blockly.Python.ORDER_MEMBER];
};

Blockly.Python.display_steami_convertToPixels = function (block) {
    return [`${getSteamiObject("Screen")}.u(${steamiInput(block, "VALUE")})`, Blockly.Python.ORDER_ATOMIC];
};

// Face given by a value (block of this editor, with no equivalent on the beta): a drawing like the others
Blockly.Python.display_steami_showFaceFromValue = function (block) {
    const screen = getSteamiObject("Screen");
    return steamiDrawn(block, screen, `${screen}.face(${steamiInput(block, "EXPRESSION", "'happy'")}, compact=${steamiInput(block, "COMPACT", "False")})`);
};
