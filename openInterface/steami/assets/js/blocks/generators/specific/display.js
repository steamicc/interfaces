/**
 * @fileoverview Display generators for STeaMi.
 */

// Screen: 128x128 on V1a and V1b, 240x240 on V1c. The blocks use 128x128 coordinates, converted by u(), or pixels (UNIT field)

Blockly.Python.display_steami_coordinates = function (block, screen, names) {
    const inPixels = block.getFieldValue("UNIT") === "PIXELS";
    return names.map(name => inPixels ? steamiInput(block, name) : `${screen}.u(${steamiInput(block, name)})`).join(", ");
};

/**
 * Generators of the drawing blocks. The drawing is sent to the screen by the last of the drawing blocks that follow
 * each other (comments between them do not count): no flicker after "clear", and a single update (a V1c screen has 115 KB of pixels).
 * A program with the block that updates the screen decides itself when the drawings are sent.
 * @param {Object} drawings - type of the block -> function(block, screen) returning the code of the drawing
 */
const steamiDrawings = new Set();
function addSteamiDrawings(drawings) {
    for (const [type, draw] of Object.entries(drawings)) {
        steamiDrawings.add(type);
        Blockly.Python[type] = function (block) {
            const screen = getSteamiObject("Screen");
            let next = block.getNextBlock();
            while (next && (!next.isEnabled() || next.type === "text_comment")) next = next.getNextBlock();
            const isUpdatedByProgram = block.workspace.getBlocksByType("display_steami_refreshScreen").some(update => update.isEnabled());
            const isLast = !isUpdatedByProgram && !steamiDrawings.has(next?.type);
            return draw(block, screen) + NEWLINE + (isLast ? `${screen}.show()` + NEWLINE : "");
        };
    }
}

addSteamiDrawings({
    display_steami_addOledText: (block, screen) => `${screen}.text(${steamiText(block, "TEXT")}, (${Blockly.Python.display_steami_coordinates(block, screen, ["X", "Y"])}))`,
    display_steami_setOledPixel: (block, screen) => {
        const state = Blockly.Python.valueToCode(block, "STATE", Blockly.Python.ORDER_MULTIPLICATIVE) || "0";
        return `${screen}.pixel(${Blockly.Python.display_steami_coordinates(block, screen, ["X", "Y"])}, 15 * ${state})`;
    },
    display_steami_drawOledLine: (block, screen) => `${screen}.line(${Blockly.Python.display_steami_coordinates(block, screen, ["XA", "YA", "XB", "YB"])})`,
    display_steami_clearOledScreen: (block, screen) => `${screen}.clear()`,
    display_steami_fillScreen: (block, screen) => `${screen}.clear(${steamiColour(block)})`,
    // the inversion of the driver would also invert the colours of the V1c screen
    display_steami_setOledBackground: (block, screen) => `${screen}.clear(${block.getFieldValue("BACKGROUND") === "1" ? "(255, 255, 255)" : ""})`,
    // widgets
    display_steami_showTitle: (block, screen) => `${screen}.title(${steamiText(block, "TEXT")}, ${steamiColour(block)})`,
    display_steami_showSubtitle: (block, screen) => {
        const text = steamiInput(block, "TEXT", "''");
        // a value or a text with line breaks may hold several lines: one argument per line
        const isOneLine = text === "''" || (Blockly.Constants.Utils.isInputTextBlock(block, "TEXT") && !text.includes("\\n"));
        const lines = isOneLine ? text : `*str(${text}).split('\\n')`;
        return `${screen}.subtitle(${lines}, color=${steamiColour(block)})`;
    },
    display_steami_showValue: (block, screen) => `${screen}.value(${steamiInput(block, "VALUE")}, ${steamiInput(block, "UNIT", "''")}, '${block.getFieldValue("AT")}', ${steamiInput(block, "LABEL", "''")}, ${steamiColour(block)})`,
    display_steami_showGauge: (block, screen) => `${screen}.gauge(${steamiInput(block, "VALUE")}, ${steamiInput(block, "MIN")}, ${steamiInput(block, "MAX", "100")}, ${steamiColour(block)})`,
    display_steami_showBar: (block, screen) => `${screen}.bar(${steamiInput(block, "VALUE")}, ${steamiInput(block, "MAX", "100")}, ${steamiInput(block, "OFFSET")}, ${steamiColour(block)})`,
    display_steami_showGraph: (block, screen) => `${screen}.graph(${steamiInput(block, "LIST", "[]")}, ${steamiInput(block, "MIN")}, ${steamiInput(block, "MAX", "100")}, ${steamiColour(block)})`,
    display_steami_showMenu: (block, screen) => `${screen}.menu(${steamiInput(block, "LIST", "[]")}, ${steamiInput(block, "SELECTED")}, ${steamiColour(block)})`,
    display_steami_showCompass: (block, screen) => `${screen}.compass(${steamiInput(block, "HEADING")}, ${steamiColour(block)})`,
    display_steami_showWatch: (block, screen) => `${screen}.watch(${["HOURS", "MINUTES", "SECONDS"].map(name => steamiInput(block, name)).join(", ")}, ${steamiColour(block)})`,
    display_steami_showFace: (block, screen) => `${screen}.face('${block.getFieldValue("FACE")}', ${block.getFieldValue("COMPACT")}, ${steamiColour(block)})`,
    display_steami_showCustomFace: (block, screen) => {
        const pixels = block.getFieldValue("PIXELS").split(",");
        const rows = [...Array(8).keys()].map(y => "0b" + [...Array(8).keys()].map(x => pixels[y * 8 + x] ? "1" : "0").join(""));
        return `${screen}.face([${rows.join(", ")}], ${block.getFieldValue("COMPACT")}, ${steamiColour(block)})`;
    },
    // text
    display_steami_addTextAt: (block, screen) => `${screen}.text(${steamiText(block, "TEXT")}, '${block.getFieldValue("AT")}', ${steamiColour(block)}, ${block.getFieldValue("SCALE")})`,
    display_steami_addColorText: (block, screen) => `${screen}.text(${steamiText(block, "TEXT")}, (${Blockly.Python.display_steami_coordinates(block, screen, ["X", "Y"])}), ${steamiColour(block)}, ${block.getFieldValue("SCALE")})`,
    display_steami_addPixelText: (block, screen) => `${screen}.text(${steamiText(block, "TEXT")}, (${steamiInput(block, "X")}, ${steamiInput(block, "Y")}), ${steamiColour(block)})`,
    // shapes
    display_steami_setPixelColor: (block, screen) => `${screen}.pixel(${Blockly.Python.display_steami_coordinates(block, screen, ["X", "Y"])}, ${steamiColour(block)})`,
    display_steami_drawLine: (block, screen) => `${screen}.line(${Blockly.Python.display_steami_coordinates(block, screen, ["XA", "YA", "XB", "YB"])}, ${steamiColour(block)})`,
    display_steami_drawCircle: (block, screen) => `${screen}.circle(${Blockly.Python.display_steami_coordinates(block, screen, ["X", "Y", "R"])}, ${steamiColour(block)}, ${steamiFilled(block)})`,
    display_steami_drawRectangle: (block, screen) => `${screen}.rect(${Blockly.Python.display_steami_coordinates(block, screen, ["X", "Y", "W", "H"])}, ${steamiColour(block)}, ${steamiFilled(block)})`,
    display_steami_drawTriangle: (block, screen) => `${screen}.triangle(${Blockly.Python.display_steami_coordinates(block, screen, ["XA", "YA", "XB", "YB", "XC", "YC"])}, ${steamiColour(block)}, ${steamiFilled(block)})`,
    display_steami_drawArc: (block, screen) => `${screen}.arc(${Blockly.Python.display_steami_coordinates(block, screen, ["X", "Y", "R"])}, ${steamiInput(block, "START")}, ${steamiInput(block, "SWEEP")}, ${steamiColour(block)}, ${Blockly.Python.display_steami_coordinates(block, screen, ["WIDTH"])})`
});

Blockly.Python.display_steami_refreshScreen = function () {
    return `${getSteamiObject("Screen")}.show()` + NEWLINE;
};

Blockly.Python.display_steami_scrollText = function (block) {
    return `${getSteamiObject("Screen")}.scroll(${steamiText(block, "TEXT")}, ${steamiInput(block, "DELAY", "80")}, ${steamiColour(block)})` + NEWLINE;
};

Blockly.Python.display_steami_getColorRGB = function (block) {
    return [`(${["R", "G", "B"].map(name => steamiInput(block, name)).join(", ")})`, Blockly.Python.ORDER_ATOMIC];
};

Blockly.Python.display_steami_controlLed = function (block) {
    const led = getSteamiObject("Led");
    return `${led}.${block.getFieldValue("STATE")}(${steamiInput(block, "LED", "Led.RED")})` + NEWLINE;
};

Blockly.Python.display_steami_turnOffLeds = function () {
    return getSteamiObject("Led") + ".off()" + NEWLINE;
};

Blockly.Python.display_steami_getLedColor = function (block) {
    Blockly.Python.addImport("steami_led", IMPORT_STEAMI("Led"));
    return [`Led.${block.getFieldValue("LED")}`, Blockly.Python.ORDER_ATOMIC];
};

Blockly.Python.display_steami_getScreenInfo = function (block) {
    return [`${getSteamiObject("Screen")}.${block.getFieldValue("INFO")}`, Blockly.Python.ORDER_ATOMIC];
};

Blockly.Python.display_steami_getTextWidth = function (block) {
    return [`${getSteamiObject("Screen")}.text_width(${steamiText(block, "TEXT")}, ${block.getFieldValue("SCALE")})`, Blockly.Python.ORDER_ATOMIC];
};

Blockly.Python.display_steami_getTextHeight = function (block) {
    return [`${getSteamiObject("Screen")}.text_height(${block.getFieldValue("SCALE")})`, Blockly.Python.ORDER_ATOMIC];
};

Blockly.Python.display_steami_getCenter = function () {
    return [`${getSteamiObject("Screen")}.center`, Blockly.Python.ORDER_MEMBER];
};

Blockly.Python.display_steami_convertToPixels = function (block) {
    return [`${getSteamiObject("Screen")}.u(${steamiInput(block, "VALUE")})`, Blockly.Python.ORDER_ATOMIC];
};


// Face given by a value, without refreshing the screen (block of this editor, with no equivalent on the beta)
Blockly.Python.display_steami_showFaceFromValue = function (block) {
    const screen = getSteamiObject("Screen");
    return `${screen}.face(${steamiInput(block, "EXPRESSION", "'happy'")}, compact=${steamiInput(block, "COMPACT", "False")})` + NEWLINE;
};
