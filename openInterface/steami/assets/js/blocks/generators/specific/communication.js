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

// UART and GPS: generators of the WB55, with the pins of the STeaMi in the comment (the first addInit wins)
for (const type of ['communication_uartInit', 'communication_gps_getNMEA', 'communication_gps_getGGAInformations']) {
    const generator = Blockly.Python[type];
    Blockly.Python[type] = function (block) {
        Blockly.Python.addInit('uart_1', '# UART 1 on the Jacdac connector: RX PB7, TX PB6');
        return generator(block);
    };
}

// Radio between STeaMi boards, and Bluetooth advertising

// Like micro:bit (radio_sendValue): a value that is neither a number, a text nor a boolean (a list, a certificate) goes
// as text, str() around it. A number, a text or a boolean stays as it is, and a block of an unknown type too.
function steamiRadioValue(block) {
    const code = steamiInput(block, "VALUE");
    const target = block.getInputTargetBlock("VALUE");
    const check = target && target.outputConnection && target.outputConnection.getCheck();
    const plain = !check || ["Number", "String", "Boolean"].some((type) => check.includes(type));
    return plain ? code : `str(${code})`;
}

const steamiRadioCall = (call, isValue = false) => (block) => {
    const code = `${getSteamiObject("Radio")}.${call(block)}`;
    return isValue ? [code, Blockly.Python.ORDER_ATOMIC] : code + NEWLINE;
};

Object.assign(Blockly.Python, {
    communication_steami_radioConfig: steamiRadioCall(block => `set_group(${steamiInput(block, "GROUP")})`),
    // like micro:bit: str() around anything that is not a text block
    communication_steami_radioSendString: steamiRadioCall(block => `send(${steamiTextArg(block, "TEXT")})`),
    communication_steami_radioSendNumber: steamiRadioCall(block => `send_value('', ${steamiInput(block, "NUMBER")})`),
    communication_steami_radioSendValue: steamiRadioCall(block => `send_value(${steamiInput(block, "NAME", "''")}, ${steamiRadioValue(block)})`),
    // shown by default: written only to stop showing
    communication_steami_radioShowActivity: steamiRadioCall(block => `show_activity(${getSteamiObject("Screen")}${block.getFieldValue("STATE") === "False" ? ", False" : ""})`),
    // No name: advertise(value=...), the board's own name (Radio.name()). size=1 only from the menu: an int8; a text ignores it.
    communication_steami_bleAdvertise: steamiRadioCall(block => {
        const name = steamiInput(block, "NAME", "");
        const value = steamiInput(block, "VALUE", "");
        const args = [];
        if (name) args.push(name);
        if (value) args.push(name ? value : `value=${value}`);
        if (value && block.getFieldValue("SIZE") === "1") args.push("size=1");
        return `advertise(${args.join(", ")})`;
    }),
    communication_steami_bleStopAdvertising: steamiRadioCall(() => "stop_advertising()"),
    communication_steami_bleSetInterval: steamiRadioCall(block => `set_interval(${steamiInput(block, "INTERVAL", "100")})`),
    // listening is the default: written only to stop
    communication_steami_bleListen: steamiRadioCall(block => `listen(${block.getFieldValue("STATE") === "False" ? "False" : ""})`),
    communication_steami_bleScan: steamiRadioCall(block => `scan(${steamiInput(block, "DURATION", "1000")})`, true),
    communication_steami_bleScanFor: steamiRadioCall(block => `scan(${steamiInput(block, "DURATION", "200")})`),
    // empty prefix: devices(), every device heard
    communication_steami_bleGetDevices: steamiRadioCall(block => `devices(${steamiInput(block, "PREFIX", "")})`, true),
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
// The helper first: the functions of the blocks inside come after it in the program.
const onSteamiRadio = (want) => (block) => {
    const take = steamiRadioTake(want, block);
    const variable = steamiVariable(block, "VAR");
    const branchCode = Blockly.Python.statementToCode(block, "DO") || Blockly.Python.PASS;
    return `${variable} = ${take}` + NEWLINE + `if ${variable} != None:` + NEWLINE + branchCode;
};
Blockly.Python.communication_steami_onRadioDataReceived = onSteamiRadio(0);
Blockly.Python.communication_steami_onRadioNumberReceived = onSteamiRadio(1);

Blockly.Python.communication_steami_onRadioValueReceived = function (block) {
    const take = steamiRadioTake(2, block);
    const name = steamiVariable(block, "VAR_NAME");
    const branchCode = Blockly.Python.statementToCode(block, "DO") || Blockly.Python.PASS;
    return `${name}, ${steamiVariable(block, "VAR_VALUE")} = ${take}` + NEWLINE + `if ${name} != None:` + NEWLINE + branchCode;
};

// File of the USB drive

Blockly.Python.communication_steami_usbSetName = function (block) {
    return `${getSteamiObject("UsbFile")}.set_name(${steamiValue(block, "NAME", "'DATA'")}, ${steamiValue(block, "EXT", "'CSV'")})` + NEWLINE;
};

Blockly.Python.communication_steami_usbWrite = function (block) {
    return `${getSteamiObject("UsbFile")}.write_line(str(${steamiValue(block, "TEXT", "''")}))` + NEWLINE;
};

Blockly.Python.communication_steami_usbIsEmpty = function () {
    return [getSteamiObject("UsbFile") + ".is_empty()", Blockly.Python.ORDER_ATOMIC];
};

Blockly.Python.communication_steami_usbClear = function () {
    return getSteamiObject("UsbFile") + ".clear()" + NEWLINE;
};

Blockly.Python.communication_steami_usbGetNameResult = function (block) {
    return [`${getSteamiObject("UsbFile")}.set_name(${steamiValue(block, "NAME", "'DATA'")}, ${steamiValue(block, "EXT", "'CSV'")})`, Blockly.Python.ORDER_ATOMIC];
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

// The helpers of the common RSA and Caesar cipher blocks (loaded before this file), in the form the Python to blocks
// translation recognizes: same code, written as ast.unparse prints it (constants/generators/functions.js).
Object.assign(FUNCTIONS, {
    DEF_MATH_GCD: FUNCTIONS_STEAMI.RSA_GCD,
    DEF_MATH_GCDE: FUNCTIONS_STEAMI.RSA_GCDE,
    DEF_MATH_IS_PRIME: FUNCTIONS_STEAMI.RSA_IS_PRIME,
    DEF_MATH_GENERATE_PRIME: FUNCTIONS_STEAMI.RSA_GENERATE_PRIME,
    DEF_MATH_RSA_GENERATE_KEYS: FUNCTIONS_STEAMI.RSA_GENERATE_KEYS,
    DEF_MATH_MOD_POW: FUNCTIONS_STEAMI.RSA_MOD_POW,
    DEF_MATH_RSA_CIPHER_MESSAGE: FUNCTIONS_STEAMI.RSA_CIPHER,
    DEF_MATH_RSA_DECIPHER_MESSAGE: FUNCTIONS_STEAMI.RSA_DECIPHER,
    // The helpers of the Caesar cipher blocks, the same way (steamicc/interfaces#230).
    DEF_TEXT_CAESAR_CIPHER: FUNCTIONS_STEAMI.CAESAR_CIPHER,
    DEF_TEXT_CAESAR_CIPHER_BRUTE_FORCE: FUNCTIONS_STEAMI.CAESAR_CIPHER_BRUTE_FORCE,
});

// The common cipher and decipher blocks import math, which their helpers do not use: only the generation of the keys
// needs it, for the primality test (steamicc/interfaces#234).
for (const [name, helper, emptyKey] of [["cipher", "CIPHER", "(3233, 17)"], ["decipher", "DECIPHER", "(3233, 2753)"]]) {
    Blockly.Python[`math_RSA_${name}_message`] = function (block) {
        Blockly.Python.addFunction("mod_pow", FUNCTIONS.DEF_MATH_MOD_POW);
        Blockly.Python.addFunction(`RSA_${name}_message`, FUNCTIONS[`DEF_MATH_RSA_${helper}_MESSAGE`]);
        const message = Blockly.Python.valueToCode(block, "MESSAGE", Blockly.Python.ORDER_NONE) || "''";
        const key = Blockly.Python.valueToCode(block, "KEY", Blockly.Python.ORDER_NONE) || emptyKey;
        return [`math_RSA_${name}_message(${message}, ${key})`, Blockly.Python.ORDER_FUNCTION_CALL];
    };
}
