/**
 * @fileoverview Communication generators for STeaMi.
 */

// file of the USB drive of the board
Blockly.Python.communication_setup_logs = function () {
    const file = getSteamiObject("UsbFile");
    Blockly.Python.addInit('log_file', file + '.set_name("DATA", "CSV")');
    return file;
};

// values of the block, evaluated on the board (sensors, variables, texts)
Blockly.Python.communication_extract_logs_data = function (block) {
    const values = [];
    for (let i = 0; i < block.itemCount_; i++) {
        values.push("str(" + (Blockly.Python.valueToCode(block, "ADD" + i, Blockly.Python.ORDER_NONE) || "''") + ")");
    }
    return values;
};

Blockly.Python.communication_log_setLabel = function (block) {
    const file = Blockly.Python.communication_setup_logs();
    const values = Blockly.Python.communication_extract_logs_data(block);
    return `${file}.write_line(",".join([${values.join(", ")}]))` + NEWLINE;
};

Blockly.Python.communication_log_addData = Blockly.Python.communication_log_setLabel;

Blockly.Python.communication_log_deleteLogs = function () {
    return Blockly.Python.communication_setup_logs() + '.clear()' + NEWLINE;
};

// UART and GPS: generators of the WB55, with the pins of the STeaMi in the comment (the first addInit wins)
for (const type of ['communication_uartInit', 'communication_gps_getNMEA', 'communication_gps_getGGAInformations']) {
    const generator = Blockly.Python[type];
    Blockly.Python[type] = function (block) {
        Blockly.Python.addInit('uart_1', '# UART 1 on the Jacdac connector: RX PB7, TX PB6');
        return generator(block);
    };
}

// Radio between STeaMi boards, and Bluetooth advertising

const steamiRadioCall = (call, isValue = false) => (block) => {
    const code = `${getSteamiObject("Radio")}.${call(block)}`;
    return isValue ? [code, Blockly.Python.ORDER_ATOMIC] : code + NEWLINE;
};

Object.assign(Blockly.Python, {
    communication_steami_radioConfig: steamiRadioCall(block => `set_group(${steamiInput(block, "GROUP")})`),
    communication_steami_radioSendString: steamiRadioCall(block => `send(${steamiText(block, "TEXT")})`),
    communication_steami_radioSendNumber: steamiRadioCall(block => `send_value('', ${steamiInput(block, "NUMBER")})`),
    communication_steami_radioSendValue: steamiRadioCall(block => `send_value(${steamiInput(block, "NAME", "''")}, ${steamiInput(block, "VALUE")})`),
    communication_steami_radioShowActivity: steamiRadioCall(block => `show_activity(${getSteamiObject("Screen")}, ${block.getFieldValue("STATE")})`),
    // size=1: a number on 1 byte (-128 to 127) in place of 2; a text ignores it
    communication_steami_bleAdvertise: steamiRadioCall(block => {
        const value = steamiInput(block, "VALUE", "None");
        const size = value !== "None" && block.getFieldValue("SIZE") === "1" ? ", size=1" : "";
        return `advertise(${steamiInput(block, "NAME", "None")}, ${value}${size})`;
    }),
    communication_steami_bleStopAdvertising: steamiRadioCall(() => "stop_advertising()"),
    communication_steami_bleSetInterval: steamiRadioCall(block => `set_interval(${steamiInput(block, "INTERVAL", "100")})`),
    communication_steami_bleListen: steamiRadioCall(block => `listen(${block.getFieldValue("STATE")})`),
    communication_steami_bleScan: steamiRadioCall(block => `scan(${steamiInput(block, "DURATION", "1000")})`, true),
    communication_steami_bleScanFor: steamiRadioCall(block => `scan(${steamiInput(block, "DURATION", "1000")})`),
    communication_steami_bleGetDevices: steamiRadioCall(block => `devices(${steamiInput(block, "PREFIX", "''")})`, true),
    communication_steami_bleIsReceived: steamiRadioCall(block => `received(${steamiInput(block, "NAME", "''")})`, true),
    communication_steami_bleGetValue: steamiRadioCall(block => `value(${steamiInput(block, "NAME", "''")})`, true),
    communication_steami_bleGetRssi: steamiRadioCall(block => `rssi(${steamiInput(block, "NAME", "''")})`, true),
    communication_steami_bleGetName: steamiRadioCall(() => "name()", true)
});

// Standard Bluetooth thermometer, for the applications of a phone (helper of steami.cc)
Blockly.Python.communication_steami_bleSendTemperature = function (block) {
    // the value first: its sensor is initialized before the thermometer
    const temperature = steamiInput(block, "TEMPERATURE");
    Blockly.Python.addImport("bluetooth", IMPORT_BLUETOOTH);
    Blockly.Python.addFunction("steami_ble_thermometer", FUNCTIONS_STEAMI.DEF_STEAMI_BLE_THERMOMETER);
    Blockly.Python.addPowerOn("steami_ble_publish", "steami_ble_publish = steami_ble_thermometer()");
    return `steami_ble_publish(${temperature})` + NEWLINE;
};

// Helper of steami.cc (constants/generators/functions.js). Each block registers its kind once, before the program
// (steami_radio_asked): a message waits until every block of its kind has seen it.
const steamiRadioTake = (want, block) => {
    getSteamiObject("Radio");
    Blockly.Python.addFunction("steami_radio_take", FUNCTIONS_STEAMI.DEF_STEAMI_RADIO_TAKE);
    Blockly.Python.addPowerOn("steami_radio_asked_" + want + "_" + block.id, `steami_radio_asked.append(${want})`);
    return `steami_radio_take(${want})`;
};

const steamiVariable = (block, name) => Blockly.Python.nameDB_.getName(block.getFieldValue(name), Blockly.Names.NameType.VARIABLE);

// `!= None` as steami.cc writes it: its programs come back unchanged
const onSteamiRadio = (want) => (block) => {
    const variable = steamiVariable(block, "VAR");
    const branchCode = Blockly.Python.statementToCode(block, "DO") || Blockly.Python.PASS;
    return `${variable} = ${steamiRadioTake(want, block)}` + NEWLINE + `if ${variable} != None:` + NEWLINE + branchCode;
};
Blockly.Python.communication_steami_onRadioDataReceived = onSteamiRadio(0);
Blockly.Python.communication_steami_onRadioNumberReceived = onSteamiRadio(1);

Blockly.Python.communication_steami_onRadioValueReceived = function (block) {
    const name = steamiVariable(block, "VAR_NAME");
    const branchCode = Blockly.Python.statementToCode(block, "DO") || Blockly.Python.PASS;
    return `${name}, ${steamiVariable(block, "VAR_VALUE")} = ${steamiRadioTake(2, block)}` + NEWLINE + `if ${name} != None:` + NEWLINE + branchCode;
};

// File of the USB drive

Blockly.Python.communication_steami_usbSetName = function (block) {
    return `${getSteamiObject("UsbFile")}.set_name(${steamiText(block, "NAME")}, ${steamiText(block, "EXT")})` + NEWLINE;
};

Blockly.Python.communication_steami_usbWrite = function (block) {
    return `${getSteamiObject("UsbFile")}.write_line(${steamiText(block, "TEXT")})` + NEWLINE;
};

Blockly.Python.communication_steami_usbIsEmpty = function () {
    return [getSteamiObject("UsbFile") + ".is_empty()", Blockly.Python.ORDER_ATOMIC];
};

Blockly.Python.communication_steami_usbClear = function () {
    return getSteamiObject("UsbFile") + ".clear()" + NEWLINE;
};

Blockly.Python.communication_steami_usbGetNameResult = function (block) {
    return [`${getSteamiObject("UsbFile")}.set_name(${steamiText(block, "NAME")}, ${steamiText(block, "EXT")})`, Blockly.Python.ORDER_ATOMIC];
};

Blockly.Python.communication_steami_usbGetClearResult = function () {
    return [getSteamiObject("UsbFile") + ".clear()", Blockly.Python.ORDER_ATOMIC];
};

// File of the board (blocks of this editor, with no equivalent on the beta)

Blockly.Python.communication_steami_openFile = function (block) {
    const path = steamiInput(block, "PATH", "None");
    const mode = steamiInput(block, "MODE", "");
    const file = steamiVariable(block, "VAR");
    const body = Blockly.Python.statementToCode(block, "DO") || Blockly.Python.PASS;
    const args = mode ? `${path}, ${mode}` : path;
    return `with open(${args}) as ${file}:` + NEWLINE + body;
};

Blockly.Python.communication_steami_writeFile = function (block) {
    return `${steamiVariable(block, "VAR")}.write(${steamiInput(block, "TEXT", "''")})` + NEWLINE;
};
