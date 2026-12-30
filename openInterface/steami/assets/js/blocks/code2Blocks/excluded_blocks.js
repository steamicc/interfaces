/**
 * @fileoverview excluded_blocks.js. The main function "retreive_all_blocks()" is called during the Python2Blocks initialization async initParser() after the interface is completely loaded.
 * @author: Nixoals (Nicolas G.)
 */
// array to be filled with all the blocks that are not in the authorized blocks
const EXCLUDED_BLOCKS_FOR_TRADUCTION = [];

// The blocks without hand written translation are translated by the templates learned from their generators
// (interfaces/assets/js/code2blocks/python/learnedTranslations.js): checked for this interface, they do not lock the editor.
const LEARNED_REVERSE_TRANSLATION = true;

// to modify each time we add a new block in reverse translation

const AUTHORIZED_BLOCKS_DISPLAY = [
    "display_defineNeopixel",
    "display_controlNeopixelLed",
    "display_controlColorNeopixelLed",
    "display_stm32_controlColorLed",
    "display_steami_addOledText",
    "display_steami_addColorText",
    "display_steami_setOledPixel",
    "display_steami_drawOledLine",
    "display_steami_drawLine",
    "display_steami_setOledBackground",
    "display_steami_clearOledScreen",
    "display_steami_drawCircle",
    "display_steami_drawRectangle",
    "display_steami_refreshScreen",
    "display_steami_showTitle",
    "display_steami_showValue",
    "display_steami_showGauge",
    "display_steami_showBar",
    "display_steami_controlLed",
    "display_steami_turnOffLeds",
    "display_steami_getLedColor",
    "display_steami_showSubtitle",
    "display_steami_showGraph",
    "display_steami_showMenu",
    "display_steami_showCompass",
    "display_steami_showWatch",
    "display_steami_showFace",
    "display_steami_drawTriangle",
    "display_steami_drawArc",
    "display_steami_getCenter",
    "display_steami_getScreenInfo",
    "display_steami_getTextHeight",
    "display_steami_addPixelText",
    "display_steami_getTextWidth",
    "display_steami_convertToPixels",
    "display_steami_addTextAt",
    "display_steami_scrollText",
    "colour_picker",
    "display_steami_getColorRGB",
];

const AUTHORIZED_BLOCKS_SENSORS = [
    "sensors_steami_vl53l1x_read",
    "sensors_steami_getHumidityData",
    "sensors_steami_getPressureData",
    "sensors_steami_getAltitude",
    "sensors_steami_getBatteryData",
    "sensors_steami_bq27441_readData",
    "sensors_steami_isCharging",
    "sensors_steami_getStrength",
    "sensors_steami_ism330dl_readData",
    "sensors_steami_lis2mdl_readData",
    "sensors_steami_isShaken",
    "sensors_steami_getHeading",
    "sensors_steami_getDirection",
    "sensors_steami_calibrate",
    "sensors_steami_getCalibrationResult",
    "sensors_steami_apds9960_readData",
    "sensors_steami_getColor",
    "sensors_steami_getSoundLevel",
    "sensors_steami_isLoud",
    "sensors_steami_getFrequency",
    "sensors_steami_createSampleBuffer",
    "sensors_steami_readSamplesInto",
    "sensors_steami_isNear",
    "sensors_steami_getDewPoint",
    "sensors_steami_getOrientation",
    "sensors_steami_isFalling",
];

const AUTHORIZED_BLOCKS_IO = [
    "io_pause",
    "io_waitUntil",
    "io_initChronometer",
    "io_initChronometer_simple",
    "io_getChronometer",
    "io_digital_signal",
    "io_writeDigitalPin",
    "io_steami_onSwitchButtonState",
    "io_steami_getButtonState",
    "io_steami_getPresses",
    "io_steami_getPressedButton",
    "actuators_steami_tone",
    "actuators_steami_noTone",
    "io_steami_getBoardInfo",
    "io_steami_setPadMode",
    "io_steami_readPad",
    "io_steami_writePad",
    "io_steami_pin",
    "io_steami_pinOnOff",
    "io_steami_pinWrite",
    "io_steami_pinRead",
    "io_steami_hasFunction",
    "sensors_steami_startSensor",
    "sensors_steami_isAvailable",
    "io_steami_printInfo",
    "io_steami_setBoardName",
    "sensors_steami_isCalibrationStored",
    "io_steami_scanI2C",
];

const AUTHORIZED_BLOCKS_ACTUATORS = [
];

const AUTHORIZED_BLOCKS_COMMUNICATION = [
    "communication_serialWrite",
    "communication_graphSerialWrite",
    "communication_graphSerialWrite_datasFormat",
    "communication_steami_usbSetName",
    "communication_steami_usbWrite",
    "communication_steami_usbClear",
    "communication_steami_usbGetClearResult",
    "communication_steami_usbIsEmpty",
    "communication_steami_bleAdvertise",
    "communication_steami_bleSetInterval",
    "communication_steami_bleStopAdvertising",
    "communication_steami_bleListen",
    "communication_steami_bleScanFor",
    "communication_steami_bleIsReceived",
    "communication_steami_bleGetValue",
    "communication_steami_bleGetRssi",
    "communication_steami_bleGetDevices",
    "communication_steami_bleGetName",
    // Its generator writes the screen init: a learned (not authorized) block would make the translation ignore that
    // init, and the screen blocks of the program would stay code (steamicc/interfaces#224).
    "communication_steami_radioShowActivity",
    // Their generators take any expression: a learned translation leaves the call generic (steamicc/interfaces#226).
    "communication_steami_radioConfig",
    "communication_steami_radioSendString",
    "communication_steami_radioSendNumber",
    "communication_steami_radioSendValue",
    "communication_steami_bleSendTemperature",
];

// Pin blocks (steamicc/interfaces#326): translated by code2Blocks/ast_steami.js only for a variable that holds a pin of the
// program, never by a template learned from their generators (it would take `timer.on()` or `sensor.value()` for a pin).
const NOT_LEARNED_BLOCKS = ["io_steami_pin", "io_steami_pinOnOff", "io_steami_pinWrite", "io_steami_pinRead"];

/**
 * List of all authorized blocks (concatenation of all the authorized blocks by category)
*/
const AUTHORIZED_BLOCKS = [...AUTHORIZED_BLOCKS_DISPLAY, ...AUTHORIZED_BLOCKS_SENSORS, ...AUTHORIZED_BLOCKS_IO, ...AUTHORIZED_BLOCKS_ACTUATORS, ...AUTHORIZED_BLOCKS_COMMUNICATION];

/**
 * List of all excluded categories that should be automatically added to reverse traduction
 */
const excludedCategories = ['loops', 'logic', 'math', 'text', 'lists', 'variables', 'procedures', 'exception'];
