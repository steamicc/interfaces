/**
 * @fileoverview Communication generators for STeaMi.
 */

// Serial write: no str() around text (literal, join, release name).
Blockly.Python.communication_serialWrite = function (block) {
    const text = steamiTextArg(block, "TEXT");
    let newlines = block.getFieldValue("NEWLINES");
    newlines = newlines === null ? 0 : parseInt(newlines);
    const suffix = newlines ? ` + '${"\\n".repeat(newlines)}'` : "";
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

// Bluetooth between boards: steami.Radio, one instance steami_radio.
// No name: advertise(value=...), the board's own name (Radio.name()). size=1
// only from the menu: an int8; a text ignores it.
Blockly.Python.communication_steami_radio_advertise = function (block) {
    const radio = steamiInstance("Radio");
    const name = steamiValue(block, "NAME", "");
    const value = steamiValue(block, "VALUE", "");
    const args = [];
    if (name) args.push(name);
    if (value) args.push(name ? value : `value=${value}`);
    if (value && block.getFieldValue("SIZE") === "1") args.push("size=1");
    return `${radio}.advertise(${args.join(", ")})` + NEWLINE;
};

Blockly.Python.communication_steami_radio_interval = (block) =>
    steamiInstance("Radio") + `.set_interval(${steamiValue(block, "MS", "100")})` + NEWLINE;

Blockly.Python.communication_steami_radio_stopAdvertising = () =>
    steamiInstance("Radio") + ".stop_advertising()" + NEWLINE;

Blockly.Python.communication_steami_radio_listen = (block) =>
    steamiInstance("Radio") + (block.getFieldValue("STATE") === "STOP" ? ".listen(False)" : ".listen()") + NEWLINE;

Blockly.Python.communication_steami_radio_scan = (block) =>
    steamiInstance("Radio") + `.scan(${steamiValue(block, "MS", "200")})` + NEWLINE;

Blockly.Python.communication_steami_radio_received = (block) =>
    steamiReading("Radio", `received(${steamiValue(block, "NAME", "''")})`);

Blockly.Python.communication_steami_radio_value = (block) =>
    steamiReading("Radio", `value(${steamiValue(block, "NAME", "''")})`);

Blockly.Python.communication_steami_radio_rssi = (block) =>
    steamiReading("Radio", `rssi(${steamiValue(block, "NAME", "''")})`);

// Empty prefix: devices(), every device heard.
Blockly.Python.communication_steami_radio_devices = (block) =>
    steamiReading("Radio", `devices(${steamiValue(block, "PREFIX", "")})`);

Blockly.Python.communication_steami_radio_name = () => steamiReading("Radio", "name()");

// Bluetooth thermometer for a phone: the standard Environmental Sensing service (0x181A) and its Temperature
// characteristic (0x2A6E, int16 in hundredths of a degree, read), as the micropython-steami-sample example
// ble-temperature, but with bluetooth.BLE and no asyncio so that the block can be called in a loop. The factory
// steami_ble_thermometer() runs once, before the program (the powers slot, after the helper functions), and starts the advertisement; its irq starts it
// again after a disconnection. It keeps its state in a closure, with no global variable that py2vitta would rename.
// Like steami.Radio, it takes ble.irq and the radio: a program uses it, steami.Radio or the phone link (UART_BLE),
// not several.
Blockly.Python.communication_steami_thermometer = function (block) {
    // The value first: its sensor is initialized before the thermometer.
    const temperature = steamiValue(block, "TEMPERATURE", "0");
    Blockly.Python.addImport("bluetooth", IMPORT_BLUETOOTH);
    Blockly.Python.addFunction("steami_ble_thermometer", FUNCTIONS_STEAMI.BLE_THERMOMETER);
    Blockly.Python.addPowerOn("steami_ble_publish", "steami_ble_publish = steami_ble_thermometer()");
    return `steami_ble_publish(${temperature})` + NEWLINE;
};
