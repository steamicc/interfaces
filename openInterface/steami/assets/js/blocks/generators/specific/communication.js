/**
 * @fileoverview Communication generators for STeaMi.
 */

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

Blockly.Python.communication_setup_logs = function () {
    Blockly.Python.addImport('daplink_bridge', IMPORT_DAPLINK_BRIDGE);
    Blockly.Python.addImport('daplink_flash', IMPORT_DAPLINK_FLASH);
    Blockly.Python.addImport('machine', IMPORT_MACHINE);
    Blockly.Python.addInit('daplink_bridge', 'bridge = DaplinkBridge(machine.I2C(1))');
    Blockly.Python.addInit('daplink_flash', 'flash = DaplinkFlash(bridge)');
    Blockly.Python.addInit('log_file', 'flash.set_filename("DATA", "CSV")');
};

Blockly.Python.communication_extract_logs_data = function (block) {
    const labelArray = [];
    for (let i = 1; i < block.itemCount_ + 1; i++) {
        const label = Blockly.Python.valueToCode(block, "ADD" + (i - 1), Blockly.Python.ORDER_NONE);
        labelArray.push(label.replaceAll("'", ""));
    }
    return labelArray;
};

Blockly.Python.communication_log_setLabel = function (block) {
    Blockly.Python.communication_setup_logs();
    const labels = Blockly.Python.communication_extract_logs_data(block);
    return `flash.write_line("${labels.join(",")}")` + NEWLINE;
};

Blockly.Python.communication_log_addData = Blockly.Python.communication_log_setLabel;

Blockly.Python.communication_log_deleteLogs = function () {
    Blockly.Python.communication_setup_logs();
    Blockly.Python.addFunction('log_erase', FUNCTIONS_STEAMI.DEF_LOG_ERASE);
    return 'log_erase()' + NEWLINE;

}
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
