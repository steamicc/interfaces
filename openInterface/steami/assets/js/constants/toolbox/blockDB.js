/**
 * Database of defaut blocks in STM32 toolbox.
 * There is only the blocks which require default inputs.
 */

const TOOLBOXES_BLOCKS_CONTENT = {
    /**
     * Get the xml block database.
     * @returns {Object}
     */
    get: function () {
        return {

            /** steami default blocks */

            // display - steami
            "display_stm32_controlColorLed": this.Set.state(),
            "display_steami_controlLed": this.Set.valueInput("LED", '<shadow type="display_steami_getLedColor"></shadow>'),
            "display_steami_addOledText": this.Set.number("X") + this.Set.number("Y") + this.Set.text("TEXT"),
            "display_steami_setOledPixel": this.Set.number("X") + this.Set.number("Y") + this.Set.state(),
            "display_steami_drawOledLine": this.Set.number("XA") + this.Set.number("YA", 32) + this.Set.number("XB", 128) + this.Set.number("YB", 32),
            // steami library
            "display_steami_showTitle": this.Set.text("TEXT", "STeaMi") + this.Set.colour_picker('#ffffff'),
            "display_steami_showSubtitle": this.Set.text("TEXT", "{hello}") + this.Set.colour_picker('#ffffff'),
            "display_steami_showValue": this.Set.number("VALUE", 42) + this.Set.text("UNIT", "") + this.Set.text("LABEL", "") + this.Set.colour_picker('#ffffff'),
            "display_steami_showGauge": this.Set.number("VALUE", 50) + this.Set.number("MIN") + this.Set.number("MAX", 100) + this.Set.colour_picker('#ffffff'),
            "display_steami_showBar": this.Set.number("VALUE", 50) + this.Set.number("MAX", 100) + this.Set.number("OFFSET") + this.Set.colour_picker('#ffffff'),
            "display_steami_showGraph": this.Set.variable("LIST", '{listVariable}') + this.Set.number("MIN") + this.Set.number("MAX", 100) + this.Set.colour_picker('#ffffff'),
            "display_steami_showMenu": this.Set.variable("LIST", '{listVariable}') + this.Set.number("SELECTED") + this.Set.colour_picker('#ffffff'),
            "display_steami_showCompass": this.Set.number("HEADING", 45) + this.Set.colour_picker('#ffffff'),
            "display_steami_showWatch": this.Set.number("HOURS", 10) + this.Set.number("MINUTES", 10) + this.Set.number("SECONDS") + this.Set.colour_picker('#ffffff'),
            "display_steami_showFace": this.Set.colour_picker('#ffff00'),
            "display_steami_showCustomFace": this.Set.colour_picker('#ffff00'),
            "display_steami_addTextAt": this.Set.text("TEXT") + this.Set.colour_picker('#ffffff'),
            "display_steami_addColorText": this.Set.text("TEXT") + this.Set.number("X", 40) + this.Set.number("Y", 60) + this.Set.colour_picker('#ffffff'),
            "display_steami_addPixelText": this.Set.text("TEXT") + this.Set.number("X", 40) + this.Set.number("Y", 60) + this.Set.colour_picker('#ffffff'),
            "display_steami_scrollText": this.Set.text("TEXT", "{hello}") + this.Set.number("DELAY", 80) + this.Set.colour_picker('#ffffff'),
            "display_steami_setPixelColor": this.Set.number("X", 64) + this.Set.number("Y", 64) + this.Set.colour_picker('#ffffff'),
            "display_steami_drawLine": this.Set.number("XA", 20) + this.Set.number("YA", 64) + this.Set.number("XB", 108) + this.Set.number("YB", 64) + this.Set.colour_picker('#ffffff'),
            "display_steami_drawCircle": this.Set.number("X", 64) + this.Set.number("Y", 64) + this.Set.number("R", 30) + this.Set.colour_picker('#ffffff'),
            "display_steami_drawRectangle": this.Set.number("X", 34) + this.Set.number("Y", 44) + this.Set.number("W", 60) + this.Set.number("H", 40) + this.Set.colour_picker('#ffffff'),
            "display_steami_drawTriangle": this.Set.number("XA", 64) + this.Set.number("YA", 30) + this.Set.number("XB", 34) + this.Set.number("YB", 90) + this.Set.number("XC", 94) + this.Set.number("YC", 90) + this.Set.colour_picker('#ffffff'),
            "display_steami_drawArc": this.Set.number("X", 64) + this.Set.number("Y", 64) + this.Set.number("R", 40) + this.Set.number("START") + this.Set.number("SWEEP", 90) + this.Set.number("WIDTH", 5) + this.Set.colour_picker('#ffffff'),
            "display_steami_fillScreen": this.Set.colour_picker('#0000ff'),
            "display_steami_getColorRGB": this.Set.number("R", 255) + this.Set.number("G") + this.Set.number("B"),
            "display_steami_getTextWidth": this.Set.text("TEXT"),
            "display_steami_convertToPixels": this.Set.number("VALUE", 64),
            "io_steami_getPressedButton": this.Set.number("TIMEOUT", 5000),
            "io_readPulseIn": this.Set.state(),
            "io_steami_getButtonStateFromValue": this.Set.text("BUTTON", "A"),
            "io_steami_getPressesFromValue": this.Set.text("BUTTON", "A"),
            "io_steami_getTicksDiff": this.Set.number("END", 1000) + this.Set.number("START", 0),
            "io_steami_writePad": this.Set.state(),
            "io_steami_setBoardName": this.Set.text("NAME", "STeaMi"),
            "io_steami_exec": this.Set.text("CODE", "print(6 * 7)"),
            // the pin block in a "set variable" block, named like the variable of the other pin blocks
            "variables_set-pin": this.Set.field("VAR", "led") + this.Set.valueInput("VALUE", '<block type="io_steami_pin"></block>'),
            "sensors_steami_isShaken": this.Set.number("THRESHOLD", 2),
            "sensors_steami_createSampleBuffer": this.Set.number("SIZE", 1600),
            "sensors_steami_readSamplesInto": this.Set.valueInput("BUFFER", '<shadow type="sensors_steami_createSampleBuffer">' + this.Set.number("SIZE", 1600) + '</shadow>'),
            "sensors_steami_isFalling": this.Set.number("THRESHOLD", 0.3),
            "sensors_steami_calibrate": this.Set.number("SECONDS", 12),
            "sensors_steami_getCalibrationResult": this.Set.number("SECONDS", 12),
            "sensors_steami_isLoud": this.Set.number("THRESHOLD", 70),
            "sensors_steami_getFrequency": this.Set.number("MIN", 50),
            "sensors_steami_setMicrophoneWindow": this.Set.number("DURATION", 100),
            "sensors_steami_getMicrophoneSamples": this.Set.number("COUNT", 128),
            "sensors_steami_waitForGesture": this.Set.number("TIMEOUT", 2000),
            "sensors_steami_isNear": this.Set.number("THRESHOLD", 100),
            "sensors_steami_getAltitude": this.Set.number("SEA_LEVEL", 1013.25),
            "actuators_steami_tone": this.Set.number("FREQUENCY", 440) + this.Set.number("DURATION", 500),
            "communication_steami_radioConfig": this.Set.number("GROUP", 1),
            "communication_steami_radioSendString": this.Set.text("TEXT", "{hello}"),
            "communication_steami_radioSendNumber": this.Set.number("NUMBER", 42),
            "communication_steami_radioSendValue": this.Set.text("NAME", "temp") + this.Set.number("VALUE", 25),
            "communication_steami_bleAdvertise": this.Set.text("NAME", "STeaMi") + this.Set.number("VALUE", 42),
            "communication_steami_bleSetInterval": this.Set.number("INTERVAL", 100),
            "communication_steami_bleScan": this.Set.number("DURATION", 2000),
            "communication_steami_bleGetDevices": this.Set.text("PREFIX", "STeaMi"),
            "communication_steami_bleScanFor": this.Set.number("DURATION", 1000),
            "communication_steami_bleIsReceived": this.Set.text("NAME", "STeaMi"),
            "communication_steami_bleGetValue": this.Set.text("NAME", "STeaMi"),
            "communication_steami_bleGetRssi": this.Set.text("NAME", "STeaMi"),
            "communication_steami_bleSendTemperature": this.Set.number("TEMPERATURE", 21.5),
            "communication_steami_usbSetName": this.Set.text("NAME", "DATA") + this.Set.text("EXT", "CSV"),
            "communication_steami_usbGetNameResult": this.Set.text("NAME", "DATA") + this.Set.text("EXT", "CSV"),
            "communication_steami_usbWrite": this.Set.text("TEXT", "{hello}"),
            "text_steami_formatDecimals": this.Set.number("VALUE", 21.456),
            "text_steami_formatInteger": this.Set.number("VALUE", 7),
            "text_steami_getCharacterCode": this.Set.text("TEXT", "A"),
            "text_steami_getKeyFromText": this.Set.text("TEXT", "(33, 7)"),
            "math_RSA_generate_keys": this.Set.number("PRIME_LENGTH", 16),
            "math_steami_quotient": this.Set.number("DIVIDEND", 64) + this.Set.number("DIVISOR", 10),
            "math_steami_isNaN": this.Set.number("NUM", 0),
            "math_steami_abs": this.Set.number("NUM", -3),
            // display - LCD
            "display_lcdSetText": this.Set.text('TEXT'),
            "display_lcdSetColor": this.Set.number("R") + this.Set.number("G", 255) + this.Set.number("B"),
            "display_lcdSetColorPalette": this.Set.colour_picker('#22b573'),
            // display - OLED
            "display_addOledText": this.Set.number("X") + this.Set.number("Y") + this.Set.text("TEXT"),
            "display_setOledPixel": this.Set.number("X") + this.Set.number("Y") + this.Set.state(),
            "display_drawOledLine": this.Set.number("XA") + this.Set.number("YA", 32) + this.Set.number("XB", 128) + this.Set.number("YB", 32),
            // display - LED matrix
            "display_rgb_led_matrix_DrawBitmap": '<mutation duration="false"></mutation>',
            "display_rgb_led_matrix_setColor": this.Set.colour_picker('#22b573') + '<mutation duration="false"></mutation>',
            // display - LED
            "display_setGroveSocketLed": this.Set.state(),
            "display_setLEDintensity": this.Set.number("VALUE", 100),
            "display_setVariableColorLED": this.Set.number("VALUE", 100),
            "display_setNumberGrove4Digit": this.Set.field("DIO", "'P3'") + this.Set.number("N", 1024),
            "display_setClockGrove4Digit": this.Set.field("DIO", "'P3'"),
            "display_setLevelLedBar": this.Set.field("DCKI", "'P3'") + this.Set.number("VALUE", 3.14),
            "display_my9221_reverse": this.Set.field("DCKI", "'P3'") + this.Set.state(),
            // display - neopixel
            "display_controlNeopixelLed": this.Set.number("LED") + this.Set.number("R", 255) + this.Set.number("G", 255) + this.Set.number("B", 255),
            "display_controlColorNeopixelLed": this.Set.number("LED") + this.Set.colour_picker(),
            "display_neopixel_controlAllLedRGB": this.Set.number("R", 255) + this.Set.number("G") + this.Set.number("B"),
            "display_neopixel_controlAllLedPalette": this.Set.colour_picker(),
            // display - chainable RGB LED
            "display_defineChainableRGBLed": this.Set.field("DIN", "'P3'"),
            "display_setColorChainableRGBLed": this.Set.field("DIN", "'P3'") + this.Set.number("LED") + this.Set.number("R", 255) + this.Set.number("G") + this.Set.number("B"),
            "display_setPaletteColorChainableRGBLed": this.Set.field("DIN", "'P3'") + this.Set.number("LED") + this.Set.colour_picker(),
            "display_setColorAllChainableRGBLed": this.Set.field("DIN", "'P3'") + this.Set.number("R", 255) + this.Set.number("G") + this.Set.number("B"),
            "display_setPaletteAllChainableRGBLed": this.Set.field("DIN", "'P3'") + this.Set.colour_picker(),
            "display_resetAllChainableRGBLed": this.Set.field("DIN", "'P3'"),
            // io - stm32
            "io_pause": this.Set.number("TIME", 1),
            "io_waitUntil": "<value name='UNTIL'><shadow type='logic_compare'>" + this.Set.field("OP", 'EQ') + this.Set.number("B", 1) + "</shadow></value>",
            // io - external modules
            "io_getGroveColoredButton": this.Set.field("PIN", "'P3'"),
            "io_setGroveColoredButton": this.Set.state(),
            "io_getGroveThumbJoystick": this.Set.field("PIN_Y", "'P1'"),
            // io - pins
            "io_writeDigitalPin": this.Set.state(),
            "io_writePwm": this.Set.number("VALUE", 50),
            "io_steami_writePwm16": this.Set.number("VALUE", 32768),
            "io_setPwm": this.Set.number("FREQUENCY", 10),
            "io_getVoltage": this.Set.number("VALUE", 1023),
            // sensors
            "sensors_getGroveHighTemperature": this.Set.field("A1", "'P1'"),
            // communication - serial connection
            "communication_serialWrite": '<mutation newlines="false"></mutation>' + this.Set.text('TEXT', "{hello}"),
            "communication_graphSerialWrite": "<mutation items='1'></mutation>"
                + "<value name='ADD0'><block type='communication_graphSerialWrite_datasFormat'><field name='NAME'>{data1}</field></block></value>",
            "communication_playComputerFrequency": this.Set.number("FREQUENCY", 440),
            // communication - bluetooth
            "communication_ble_STSensorApp_send": "<mutation items='1'></mutation>"
                + "<value name='ADD0'><block type='communication_ble_STSensorApp_service'><mutation isAcce='false'></mutation></block></value>",
            "communication_ble_STSensorApp_service": "<mutation isAcce='false'></mutation>",
            "communication_BLE_SendData": this.Set.text('DATA', "{hello}"),
            "communication_FizziqBT": this.Set.number('VALUE', 25),
            // communication - tracking modules
            "communication_stm32_RTC_setTime": this.Set.number("HOUR", 8) + this.Set.number("MIN", 40) + this.Set.number("SEC", 10),
            // communication - NFC
            "communication_M24SR64_nfc_writeTag": this.Set.text('TEXT', "{hello}"),
            // communication - UART
            "communication_uartInit": this.Set.number("BAUD", 9600),
            "communication_uartWrite": this.Set.text("TEXT", "{hello}"),
            // communication - LoRa
            "communication_loraInit": this.Set.text("APPEUI", "01 01 01 01 01 01 01 02") + this.Set.text("APPKEY", "2B 7E 15 16 28 AE D2 A6 AB F7 15 88 09 CF 4F 3C") + '<mutation devaddr="false"></mutation>',
            // communication - log
            "communication_log_setLabel": "<mutation items='1'></mutation><value name='ADD0'><block type='text'><field name='TEXT'>Label1</field></block></value>",
            "communication_log_addData": "<mutation items='1'></mutation><value name='ADD0'><block type='text'><field name='TEXT'>Data1</field></block></value>",
            // sensors - gas
            "sensors_SCD30_forcedCalibration": this.Set.number('DEFAULT', 420),
            // actuators - motors
            "actuators_setServoAngle": this.Set.servoAngleCentered(),
            "actuators_steami_setJacdacServoAngle": this.Set.servoAngle(),
            "actuators_continuousServo_setSpeed": this.Set.number("SPEED", 100),
            "actuators_setMotorPower": this.Set.number("POWER", 100),
            "actuators_setVibrationMotorState": this.Set.state(),
            "actuators_setGroveRelayState": this.Set.state(),
            // actuators - MOSFET
            "actuators_mosfet_setState": '<mutation pull="false"></mutation>' + this.Set.state(),
            "actuators_mosfet_setPercentValue": '<mutation pull="false"></mutation>' + this.Set.number("VALUE", 100),
            "actuators_mosfet_setFrequency": '<mutation pull="false"></mutation>' + this.Set.number("FREQUENCY", 10),
            // actuators - buzzer/speaker
            "actuators_music_playNotes":
                `<mutation items='3'></mutation>
                <value name='ADD0'><block type='actuators_music_note'><field name='NOTE'>d</field><field name='OCTAVE'>4</field></block></value>
                <value name='ADD1'><block type='actuators_music_note'><field name='NOTE'>f#</field><field name='OCTAVE'>4</field></block></value>
                <value name='ADD2'><block type='actuators_music_note'><field name='NOTE'>g</field><field name='OCTAVE'>4</field></block></value>`,
            "actuators_music_playFrequency": this.Set.number("FREQUENCY", 440) + this.Set.number("DURATION", 500),
            // robots - donutbot
            "robots_donutbot_setGo": this.Set.number("SPEED", 50),
            "robots_donutbot_controlMotor": this.Set.number("SPEED", 50),
            "robots_donutbot_turnTo": this.Set.number("SPEED", 50),
            "robots_donutbot_turnToAngle": this.Set.angle() + this.Set.number("SPEED", 50),
            "robots_donutbot_neopixel_setColor": this.Set.number("R", 255) + this.Set.number("G") + this.Set.number("B"),
            "robots_donutbot_neopixel_setPaletteColor": this.Set.colour_picker('#22b573'),
            "robots_donutbot_blinkRobot": this.Set.colour_picker('#ff0000'),
            "robots_donutbot_lineDetectorThreshold": this.Set.number("THRESHOLD", 50),
            // camera - Wio Lite
            "wio_get_class_data_by_id": this.Set.number("ID", 1),

            /** Python default blocks */

            // logic
            "controls_if": "<value name='IF0'><block type='logic_compare'>" + this.Set.number("B", 1) + "</block></value>",
            "controls_if-else": "<mutation else='1'></mutation><value name='IF0'><block type='logic_compare'>" + this.Set.number("B", 1) + "</block></value>",
            "logic_compare-eq": this.Set.field("OP", 'EQ') + this.Set.number("B", 1),
            "logic_compare-gte": this.Set.field("OP", 'GTE') + this.Set.number("B", 1),
            "logic_compare-lte": this.Set.field("OP", 'LTE') + this.Set.number("B", 1),
            "logic_operation-and": this.Set.field("OP", 'AND'),
            "logic_operation-or": this.Set.field("OP", 'OR'),
            // loop
            "controls_repeat": this.Set.number("TIMES", 10),
            "controls_for": this.Set.number("FROM", 1) + this.Set.number("TO", 10) + this.Set.number("BY", 1),
            // math
            "math_number": this.Set.field("NUM", 42),
            "math_arithmetic-add": this.Set.field("OP", 'ADD') + this.Set.number("B", 1),
            "math_arithmetic-minus": this.Set.field("OP", 'MINUS') + this.Set.number("B", 1),
            "math_arithmetic-multiply": this.Set.field("OP", 'MULTIPLY') + this.Set.number("B", 1),
            "math_arithmetic-divide": this.Set.field("OP", 'DIVIDE') + this.Set.number("B", 1),
            "math_single": this.Set.number("NUM", 9),
            "math_trig": this.Set.number("NUM", 45),
            "math_number_property": this.Set.number("NUMBER_TO_CHECK", 9),
            "math_map": this.Set.number("VALUE", 2048) + this.Set.number("MIN1") + this.Set.number("MAX1", 4095) + this.Set.number("MIN2") + this.Set.number("MAX2", 1023),
            "math_round": this.Set.number("NUM", 3.1),
            "math_round_ndigits": this.Set.number("NUM", 3.14159) + this.Set.number("DIGITS", 2),
            "math_modulo": this.Set.number("DIVIDEND", 64) + this.Set.number("DIVISOR", 10),
            "math_constrain": this.Set.number("LOW", 1) + this.Set.number("HIGH", 100),
            "math_random_int": this.Set.number("FROM", 1) + this.Set.number("TO", 100),
            "math_atan2": this.Set.number("X", 1) + this.Set.number("Y", 1),
            "math_min_max": '<mutation items="2"></mutation>' + this.Set.number("ADD0", 0) + this.Set.number("ADD1", 1),
            // text
            "text_comment": this.Set.field("TEXT", '{comment}'),
            "text_newline": this.Set.number('N', 1),
            "text_append": this.Set.text('TEXT'),
            "text_split": this.Set.text('VALUE') + this.Set.text('SEP', ';'),
            "text_length": this.Set.text('VALUE', 'abc'),
            "text_includesSubstr": this.Set.variable("VALUE", '{textVariable}') + this.Set.text('FIND', 'abc'),
            "text_indexOf": this.Set.variable("VALUE", '{textVariable}') + this.Set.text('FIND', 'abc'),
            "text_charAt": this.Set.variable("VALUE", '{textVariable}'),
            "text_getSubstring": this.Set.variable("STRING", '{textVariable}'),
            "text_count_characters": this.Set.text('TEXT', 'P@ssw0rd'),
            "text_changeCase": this.Set.text('TEXT', 'abc'),
            "text_trim": this.Set.text('TEXT', 'abc'),
            "text_count": this.Set.text('SUB', 'bon') + this.Set.text('TEXT', 'bonbon'),
            "text_replace": this.Set.text('FROM', 'a') + this.Set.text('TO', 'b') + this.Set.text('TEXT', 'abc'),
            "text_reverse": this.Set.text('TEXT', 'abc'),
            "text_random_string": this.Set.number('LENGTH', 6),
            "text_caesar_cipher": this.Set.text('TEXT', '{hello}') + this.Set.number('SHIFT', 3),
            "text_caesar_cipher_brute_force": this.Set.text('TEXT', 'Erqmrxu hw elhqyhqxh vxu Ylwwdvflhqfh'),
            // list
            "lists_create_with-0": '<mutation items="0"></mutation>',
            "lists_repeat": this.Set.number("NUM", 5),
            "lists_indexOf": this.Set.variable("LIST", '{listVariable}'),
            "lists_getIndex": this.Set.variable("VALUE", '{listVariable}'),
            "lists_append": this.Set.variable("LIST", '{listVariable}'),
            "lists_setIndex": this.Set.variable("LIST", '{listVariable}'),
            "lists_getSublist": this.Set.variable("LIST", '{listVariable}'),
            "lists_split": this.Set.text('DELIM', ',')
        }
    }
};
