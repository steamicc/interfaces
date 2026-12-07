/** @fileoverview STeaMi screen generators. */

function steamiScreenCoordinates(block, screen, ...inputs) {
    return inputs.map((input) => `${screen}.u(${steamiValue(block, input, "0")})`).join(", ");
}

Blockly.Python.display_steami_addOledText = function (block) {
    const screen = steamiInstance("Screen");
    const text = steamiValue(block, "TEXT", "''");
    const at = steamiScreenCoordinates(block, screen, "X", "Y");
    return `${screen}.text(str(${text}), at=(${at}))` + NEWLINE + `${screen}.show()` + NEWLINE;
};

Blockly.Python.display_steami_setOledPixel = function (block) {
    const screen = steamiInstance("Screen");
    const state = steamiValue(block, "STATE", "0");
    const at = steamiScreenCoordinates(block, screen, "X", "Y");
    const color = `((255, 255, 255) if (${state}) else (0, 0, 0))`;
    return `${screen}.pixel(${at}, ${color})` + NEWLINE + `${screen}.show()` + NEWLINE;
};

Blockly.Python.display_steami_drawOledLine = function (block) {
    const screen = steamiInstance("Screen");
    const coords = steamiScreenCoordinates(block, screen, "XA", "YA", "XB", "YB");
    return `${screen}.line(${coords})` + NEWLINE + `${screen}.show()` + NEWLINE;
};

// True when the next blocks only draw on the screen up to an enabled "show"
// block. Screen blocks have no statement input, so that "show" always runs
// right after them. A "show" anywhere else (in a branch, after a loop) may not run.
function steamiShowFollows(block) {
    for (let next = block.getNextBlock(); next; next = next.getNextBlock()) {
        if (next.type === "display_steami_show" && next.isEnabled()) return true;
        if (!next.type.startsWith("display_steami_")) return false;
    }
    return false;
}

Blockly.Python.display_steami_clearOledScreen = function (block) {
    const screen = steamiInstance("Screen");
    if (steamiShowFollows(block)) {
        return `${screen}.clear()` + NEWLINE;
    }
    return `${screen}.clear()` + NEWLINE + `${screen}.show()` + NEWLINE;
};

Blockly.Python.display_steami_setOledBackground = function (block) {
    const screen = steamiInstance("Screen");
    const color = block.getFieldValue("BACKGROUND") === "1" ? "(255, 255, 255)" : "(0, 0, 0)";
    return `${screen}.clear(${color})` + NEWLINE + `${screen}.show()` + NEWLINE;
};

Blockly.Python.display_steami_circle = function (block) {
    const screen = steamiInstance("Screen");
    const coords = steamiScreenCoordinates(block, screen, "X", "Y", "RADIUS");
    return `${screen}.circle(${coords})` + NEWLINE;
};

Blockly.Python.display_steami_rectangle = function (block) {
    const screen = steamiInstance("Screen");
    const coords = steamiScreenCoordinates(block, screen, "X", "Y", "WIDTH", "HEIGHT");
    return `${screen}.rect(${coords})` + NEWLINE;
};

Blockly.Python.display_steami_show = () => steamiInstance("Screen") + ".show()" + NEWLINE;

Blockly.Python.display_steami_title = function (block) {
    const screen = steamiInstance("Screen");
    const text = steamiValue(block, "TEXT", "''");
    return `${screen}.title(str(${text}))` + NEWLINE;
};

Blockly.Python.display_steami_value = function (block) {
    const screen = steamiInstance("Screen");
    const value = steamiValue(block, "VALUE", "0");
    // A text block gives a string literal; any other block (variable, number) may not be a string.
    const unitBlock = block.getInputTargetBlock("UNIT");
    const unit = steamiValue(block, "UNIT", "''");
    return `${screen}.value(${value}, unit=${!unitBlock || unitBlock.type === "text" ? unit : `str(${unit})`})` + NEWLINE;
};

Blockly.Python.display_steami_gauge = function (block) {
    const screen = steamiInstance("Screen");
    const value = steamiValue(block, "VALUE", "0");
    const min = steamiValue(block, "MIN", "0");
    const max = steamiValue(block, "MAX", "100");
    return `${screen}.gauge(${value}, ${min}, ${max})` + NEWLINE;
};

Blockly.Python.display_steami_bar = function (block) {
    const screen = steamiInstance("Screen");
    const value = steamiValue(block, "VALUE", "0");
    const max = steamiValue(block, "MAX", "100");
    return `${screen}.bar(${value}, ${max})` + NEWLINE;
};

function steamiLed(block, method) {
    const led = steamiInstance("Led");
    const color = block.getFieldValue("COLOR");
    return `${led}.${method}(${color === "ALL" ? "" : "Led." + color})` + NEWLINE;
}

Blockly.Python.display_steami_ledOn = (block) => steamiLed(block, "on");
Blockly.Python.display_steami_ledOff = (block) => steamiLed(block, "off");
Blockly.Python.display_steami_ledToggle = (block) => steamiLed(block, "toggle");

Blockly.Python.display_steami_subtitle = function (block) {
    const screen = steamiInstance("Screen");
    // A plain text block's field may hold real newlines (multi-line subtitle).
    // quote_ turns them into line continuations and a triple-quoted literal
    // would get Blockly's indentation inside the string: emit a one-line
    // literal with escaped newlines instead.
    const target = block.getInputTargetBlock("TEXT");
    const text = target && target.type === "text"
        ? "'" + target.getFieldValue("TEXT")
            .replace(/\\/g, "\\\\")
            .replace(/'/g, "\\'")
            .replace(/\r/g, "\\r")
            .replace(/\n/g, "\\n") + "'"
        : steamiValue(block, "TEXT", "''");
    return `${screen}.subtitle(*str(${text}).split("\\n"))` + NEWLINE;
};

Blockly.Python.display_steami_graph = function (block) {
    const screen = steamiInstance("Screen");
    const data = steamiValue(block, "DATA", "[10, 20, 15, 30]");
    const min = steamiValue(block, "MIN", "0");
    const max = steamiValue(block, "MAX", "100");
    return `${screen}.graph(${data}, ${min}, ${max})` + NEWLINE;
};

Blockly.Python.display_steami_menu = function (block) {
    const screen = steamiInstance("Screen");
    const items = steamiValue(block, "ITEMS", "['A', 'B', 'C']");
    const selected = steamiValue(block, "SELECTED", "1");
    return `${screen}.menu(${items}, int(${selected}) - 1)` + NEWLINE;
};

Blockly.Python.display_steami_compass = function (block) {
    const screen = steamiInstance("Screen");
    return `${screen}.compass(${steamiValue(block, "HEADING", "45")})` + NEWLINE;
};

Blockly.Python.display_steami_watch = function (block) {
    const screen = steamiInstance("Screen");
    const hours = steamiValue(block, "HOURS", "10");
    const minutes = steamiValue(block, "MINUTES", "30");
    const seconds = steamiValue(block, "SECONDS", "15");
    return `${screen}.watch(${hours}, ${minutes}, ${seconds})` + NEWLINE;
};

Blockly.Python.display_steami_face = function (block) {
    const screen = steamiInstance("Screen");
    const expression = block.getFieldValue("EXPRESSION");
    const compact = block.getFieldValue("SIZE");
    return `${screen}.face("${expression}", compact=${compact})` + NEWLINE;
};

Blockly.Python.display_steami_faceCustom = function (block) {
    const screen = steamiInstance("Screen");
    const expression = steamiValue(block, "EXPRESSION", '"happy"');
    const compact = steamiValue(block, "COMPACT", "False");
    return `${screen}.face(${expression}, compact=${compact})` + NEWLINE;
};

Blockly.Python.display_steami_textHeight = function (block) {
    const scale = steamiValue(block, "SCALE", "");
    return steamiReading("Screen", scale ? `text_height(${scale})` : "text_height()");
};

Blockly.Python.display_steami_textWidth = function (block) {
    const text = steamiValue(block, "TEXT", "''");
    const scale = steamiValue(block, "SCALE", "");
    return steamiReading("Screen", scale ? `text_width(${text}, ${scale})` : `text_width(${text})`);
};

Blockly.Python.display_steami_textPixels = function (block) {
    // Real pixels: unlike display_steami_addOledText, no u() scaling and no show().
    const screen = steamiInstance("Screen");
    const text = steamiValue(block, "TEXT", "''");
    const x = steamiValue(block, "X", "0");
    const y = steamiValue(block, "Y", "0");
    return `${screen}.text(str(${text}), at=(${x}, ${y}))` + NEWLINE;
};

Blockly.Python.display_steami_dimension = function (block) {
    const prop = block.getFieldValue("PROP");
    return steamiReading("Screen", ["width", "height", "radius", "max_chars"].includes(prop) ? prop : "width");
};

Blockly.Python.display_steami_center = () => steamiReading("Screen", "center");

Blockly.Python.display_steami_toPixels = function (block) {
    return steamiReading("Screen", `u(${steamiValue(block, "VALUE", "0")})`);
};

Blockly.Python.math_steami_intDivide = function (block) {
    const order = Blockly.Python.ORDER_MULTIPLICATIVE;
    const a = Blockly.Python.valueToCode(block, "A", order) || "0";
    const b = Blockly.Python.valueToCode(block, "B", order) || "1";
    return [`${a} // ${b}`, order];
};

Blockly.Python.display_steami_triangle = function (block) {
    const screen = steamiInstance("Screen");
    const coords = steamiScreenCoordinates(block, screen, "X0", "Y0", "X1", "Y1", "X2", "Y2");
    const fill = block.getFieldValue("FILL");
    return `${screen}.triangle(${coords}, fill=${fill})` + NEWLINE;
};

Blockly.Python.display_steami_arc = function (block) {
    const screen = steamiInstance("Screen");
    const coords = steamiScreenCoordinates(block, screen, "X", "Y", "RADIUS");
    const start = steamiValue(block, "START", "0");
    const sweep = steamiValue(block, "SWEEP", "90");
    const width = steamiValue(block, "WIDTH", "1");
    return `${screen}.arc(${coords}, ${start}, ${sweep}, width=${screen}.u(${width}))` + NEWLINE;
};
