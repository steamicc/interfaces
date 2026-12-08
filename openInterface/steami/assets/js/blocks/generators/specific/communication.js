/**
 * @fileoverview Communication generators for STeaMi.
 */

// Serial write: no str() around text (literal, join, release name).
Blockly.Python.communication_serialWrite = function (block) {
    const text = steamiTextArg(block, "TEXT");
    let newlines = block.getFieldValue("NEWLINES");
    newlines = newlines === null ? 0 : parseInt(newlines);
    const suffix = newlines ? ` + "${"\\n".repeat(newlines)}"` : "";
    return `print(${text}${suffix})` + NEWLINE;
};

Blockly.Python.communication_steami_withOpen = function (block) {
    const path = steamiValue(block, 'PATH', 'None');
    const mode = steamiValue(block, 'MODE', '');
    const file = Blockly.Python.nameDB_.getName(block.getFieldValue('VAR'), Blockly.VARIABLE_CATEGORY_NAME);
    const body = Blockly.Python.statementToCode(block, 'DO') || Blockly.Python.PASS;
    const args = mode ? `${path}, ${mode}` : path;
    return `with open(${args}) as ${file}:` + NEWLINE + body;
};

Blockly.Python.communication_steami_fileWrite = function (block) {
    const file = Blockly.Python.nameDB_.getName(block.getFieldValue('VAR'), Blockly.VARIABLE_CATEGORY_NAME);
    const text = steamiValue(block, 'TEXT', "''");
    return `${file}.write(${text})` + NEWLINE;
};

// Legacy log blocks: no longer in the toolbox, still defined so that saved
// projects load. They write to the same USB drive file as the
// communication_steami_usb_* blocks, through steami.UsbFile.
function steamiLegacyLogFile() {
    const file = steamiInstance("UsbFile");
    Blockly.Python.addInit("steami_usbfile_legacy_name", `${file}.set_name('DATA', 'CSV')`);
    return file;
}

Blockly.Python.communication_log_setLabel = function (block) {
    const file = steamiLegacyLogFile();
    const items = [];
    for (let i = 0; i < block.itemCount_; i++) {
        items.push(`str(${steamiValue(block, "ADD" + i, "''")})`);
    }
    return `${file}.write_line(${items.join(" + ',' + ") || "''"})` + NEWLINE;
};

Blockly.Python.communication_log_addData = Blockly.Python.communication_log_setLabel;

Blockly.Python.communication_log_deleteLogs = () => steamiLegacyLogFile() + ".clear()" + NEWLINE;

Blockly.Python.communication_steami_usb_name = function (block) {
    const file = steamiInstance("UsbFile");
    const name = steamiValue(block, "NAME", "'DATA'");
    const ext = steamiValue(block, "EXT", "'CSV'");
    return `${file}.set_name(${name}, ${ext})` + NEWLINE;
};

Blockly.Python.communication_steami_usb_nameOk = function (block) {
    const name = steamiValue(block, "NAME", "'DATA'");
    const ext = steamiValue(block, "EXT", "'CSV'");
    return steamiReading("UsbFile", `set_name(${name}, ${ext})`);
};

Blockly.Python.communication_steami_usb_write = function (block) {
    const file = steamiInstance("UsbFile");
    return `${file}.write_line(str(${steamiValue(block, "TEXT", "''")}))` + NEWLINE;
};

Blockly.Python.communication_steami_usb_clear = () => steamiInstance("UsbFile") + ".clear()" + NEWLINE;

Blockly.Python.communication_steami_usb_clearOk = () => steamiReading("UsbFile", "clear()");
