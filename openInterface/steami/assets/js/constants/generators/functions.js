// You can modify functions but don't refactoring strings writing format, it is used if python code has to be changed
// Spaces and indents are very important in python code/***** INPUT/OUTPUT CATEGORY ****/
const FUNCTIONS_STEAMI = {

/****** ROBOTS CATEGORY ******/

DEF_DONUTBOT_LINE_FOLLOWING:
`def donutbot_line_following():
  D = donutbot_get_line('right')
  C = donutbot_get_line('center')
  G = donutbot_get_line('left')
  if C and not D and not G:
    donutbot_move_forward(1050)
  if G:
    donutbot_rot_trigo(700)
  if D:
    donutbot_rot_clock(700)`,

/****** INPUT/OUTPUT CATEGORY ******/

// Helpers of steami.cc, taken as they are (its examples call them). Steami.config() is None when the board has no
// configuration zone (old DAPLink firmware)
DEF_STEAMI_BOARD_NAME:
`def steami_board_name():
    config = Steami.config()
    if not config:
        return ''
    return config.board_name or ''`,

// Read again before the write: load_strict() raises if the read fails, so that save() does not erase the calibrations
DEF_STEAMI_SET_BOARD_NAME:
`def steami_set_board_name(name):
    config = Steami.config()
    if not config:
        raise OSError('no config zone')
    config.load_strict()
    config.board_name = name
    config.save()`,

// calibration stored in the configuration zone, applied or not
DEF_STEAMI_CALIBRATION_STORED:
`def steami_calibration_stored(sensor):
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

/****** COMMUNICATION CATEGORY ******/

// Helper of steami.cc, taken as it is (its examples call it): one message pending at a time, for the block that asks
// for its kind (0 text, 1 number, 2 named value); a message no block of the program asks for is dropped
DEF_STEAMI_RADIO_TAKE:
`def steami_radio_take(want):
    if not steami_radio_pending:
        heard = steami_radio.receive()
        if heard != None:
            steami_radio_pending.append(heard)
            steami_radio_seen.clear()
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
    if kind not in steami_radio_asked or len([w for w in steami_radio_seen if w == want]) >= len([k for k in steami_radio_asked if k == want]):
        steami_radio_pending.pop(0)
    else:
        steami_radio_seen.append(want)
    return None if want < 2 else (None, None)

steami_radio_pending = []
steami_radio_asked = []
steami_radio_seen = []`,

// Helper of steami.cc, taken as it is (its examples call it): standard Environmental Sensing service (0x181A),
// Temperature characteristic (0x2A6E, int16 in hundredths of a degree, read by the phone). Started once, before the program.
DEF_STEAMI_BLE_THERMOMETER:
`def steami_ble_thermometer():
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

/****** SENSORS CATEGORY ******/

DEF_STEAMI_MIC_SAMPLES:
`def steami_mic_samples(count):
  samples = array.array('h', [0] * count)
  steami_microphone.readinto(samples)
  return list(samples)`,

DEF_STEAMI_WAIT_GESTURE:
`def steami_wait_gesture(timeout):
  start = utime.ticks_ms()
  gesture = steami_gesture.read()
  while gesture == 'NONE' and utime.ticks_diff(utime.ticks_ms(), start) < timeout:
    utime.sleep_ms(20)
    gesture = steami_gesture.read()
  return gesture.lower()`

};

/**
 * Adds the import and the creation of an object of the steami library.
 * @param {string} name - class of the library (ex: "Temperature")
 * @returns {string} variable of the object (ex: "steami_temperature")
 */
function getSteamiObject(name) {
    const variable = "steami_" + name.toLowerCase();
    Blockly.Python.addImport(variable, IMPORT_STEAMI(name));
    if (name === "Screen") {
        // Integer key: always the first initialization, the screen needs a large free block of RAM
        Blockly.Python.addInit("0", variable + " = Screen()" + NEWLINE + variable + ".begin()");
    } else {
        Blockly.Python.addInit(variable, variable + " = " + name + "()");
    }
    return variable;
}

// Inputs of the blocks of the steami library
const steamiInput = (block, name, empty = "0") => Blockly.Python.valueToCode(block, name, Blockly.Python.ORDER_NONE) || empty;
const steamiText = (block, name) => {
    const text = steamiInput(block, name, "''");
    return text === "''" || Blockly.Constants.Utils.isInputTextBlock(block, name) ? text : `str(${text})`;
};
const steamiColour = (block) => steamiInput(block, "COLOR", "(255, 255, 255)");
const steamiFilled = (block) => block.getFieldValue("FILL") === "FILLED" ? "True" : "False";
