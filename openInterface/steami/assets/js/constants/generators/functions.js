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
    return bool(config.get_temperature_calibration(sensor))`,
    BLE_THERMOMETER: `def steami_ble_thermometer():
    ble = bluetooth.BLE()
    ble.active(True)
    handle = ble.gatts_register_services(((bluetooth.UUID(6170), ((bluetooth.UUID(10862), bluetooth.FLAG_READ),)),))[0][0]
    name = 'STeaMi-{:02X}{:02X}'.format(*ble.config('mac')[1][-2:]).encode()
    advert = bytes([2, 1, 6, 3, 3, 26, 24, len(name) + 1, 9]) + name

    def irq(event, data):
        if event == 2:
            ble.gap_advertise(250000, adv_data=advert, connectable=True)

    def publish(celsius):
        if celsius == celsius:
            hundredths = int(celsius * 100)
            ble.gatts_write(handle, bytes([hundredths & 255, hundredths >> 8 & 255]))
    ble.irq(irq)
    ble.gap_advertise(250000, adv_data=advert, connectable=True)
    return publish`,
    RADIO_TAKE: `def steami_radio_take(want):
    if not steami_radio_pending:
        heard = steami_radio.receive()
        if heard != None:
            steami_radio_pending.append(heard)
    if not steami_radio_pending:
        return None if want < 2 else (None, None)
    message = steami_radio_pending[0]
    if message[0] == 0:
        kind = 0
    elif message[0] == 3 and message[1] == '':
        kind = 3
    elif message[1]:
        kind = 2
    else:
        kind = 1
    if kind == want:
        steami_radio_pending.pop(0)
        return message[2] if want < 2 else (message[1], message[2])
    if kind not in steami_radio_asked:
        steami_radio_pending.pop(0)
    return None if want < 2 else (None, None)

steami_radio_pending = []
steami_radio_asked = []`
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
