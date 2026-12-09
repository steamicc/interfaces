// Helper functions of the blocks, written as ast.unparse prints them (4 spaces, single quotes): the translation of a
// program back into blocks recognizes a helper by its code, and py2vitta compares the program with what the blocks
// regenerate. No comment or docstring inside a helper: ast.unparse keeps neither.
const FUNCTIONS_STEAMI = {
    BOARD_NAME: `def steami_board_name():
    config = Steami.config()
    if not config:
        return ''
    return config.board_name or ''`,
    SET_BOARD_NAME: `def steami_set_board_name(name):
    config = Steami.config()
    if not config:
        raise OSError('no config zone')
    config.load_strict()
    config.board_name = name
    config.save()`,
    CALIBRATION_STORED: `def steami_calibration_stored(sensor):
    config = Steami.config()
    if not config:
        return False
    if sensor == 'magnetometer':
        return bool(config.get_magnetometer_calibration())
    if sensor == 'accelerometer':
        return bool(config.get_accelerometer_calibration())
    if sensor == 'microphone':
        return bool(config.get_microphone_calibration())
    return bool(config.get_temperature_calibration(sensor))`
};
function steamiImport(name) {
    Blockly.Python.addImport("steami_" + name, IMPORT_STEAMI(name));
}

function steamiInstance(name) {
    steamiImport(name);
    const instance = "steami_" + name.toLowerCase();
    if (name === "Screen") {
        // Integer keys are emitted first by Object.keys. Allocate the frame
        // before any microphone read, regardless of workspace traversal order.
        Blockly.Python.addInit("0", `${instance} = Screen()\n${instance}.begin()`);
    } else {
        Blockly.Python.addInit(instance, `${instance} = ${name}()`);
    }
    return instance;
}

function steamiReading(name, call) {
    return [steamiInstance(name) + "." + call, Blockly.Python.ORDER_ATOMIC];
}

function steamiValue(block, input, fallback) {
    return Blockly.Python.valueToCode(block, input, Blockly.Python.ORDER_NONE) || fallback;
}

// Code of a text input: as is when the connected block outputs a String
// (text, text_join, io_steami_release), wrapped in str() otherwise.
function steamiTextArg(block, inputName) {
    const code = steamiValue(block, inputName, "''");
    const target = block.getInputTargetBlock(inputName);
    const check = target && target.outputConnection && target.outputConnection.getCheck();
    return check && check.includes("String") ? code : `str(${code})`;
}
