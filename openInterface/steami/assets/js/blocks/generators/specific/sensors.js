/**
 * @fileoverview Sensors generators for STeaMi.
 */

// names used by the generated code: the classes of the library whose instance the blocks create. Pad and Radio have
// their own names below, and no block creates a Vector.
const STEAMI_CLASSES = Object.keys(STEAMI_API.classes).filter((name) => !["Vector", "Pad", "Radio"].includes(name));
const STEAMI_PAD_INSTANCES = Object.keys(STEAMI_API.pads).map((pad) => "steami_" + pad.toLowerCase());

Blockly.Python.addReservedWords([
    ...STEAMI_CLASSES,
    ...STEAMI_CLASSES.map((name) => "steami_" + name.toLowerCase()),
    "Steami", "Function", "Chip", "Status", "tone", "no_tone", "key_from_text", "Pad", ...Object.keys(STEAMI_API.pads), ...STEAMI_PAD_INSTANCES, "steami_i2c_ext",
    // The radio instance and the helper of the radio messages (generators/specific/communication.js): a variable of
    // the program must not take their names.
    "Radio", "steami_radio", "steami_radio_take", "steami_radio_pending", "steami_radio_asked", "steami_radio_seen"
].join(","));

// The instances the blocks create are reserved names: a variable block naming
// one of them (`show_lines(steami_screen, ...)` in code kept as is) reads that
// instance, instead of a new variable renamed `steami_screen2`.
const STEAMI_INSTANCE_NAMES = new Set([
    ...STEAMI_CLASSES.map((name) => "steami_" + name.toLowerCase()),
    ...STEAMI_PAD_INSTANCES, "steami_i2c_ext", "steami_radio"
]);
const genericVariablesGet = Blockly.Python.variables_get;
Blockly.Python.variables_get = function (block) {
    const name = block.getField("VAR")?.getVariable?.()?.name;
    return STEAMI_INSTANCE_NAMES.has(name) ? [name, Blockly.Python.ORDER_ATOMIC] : genericVariablesGet.call(this, block);
};
// Set, such a variable keeps its name too: `steami_gesture = Gesture()` of a project, read by code kept as is, must not
// become `steami_gesture2 = Gesture()` (steamicc/interfaces#310).
const genericVariablesSet = Blockly.Python.variables_set;
Blockly.Python.variables_set = function (block) {
    const name = block.getField("VAR")?.getVariable?.()?.name;
    if (!STEAMI_INSTANCE_NAMES.has(name)) return genericVariablesSet.call(this, block);
    const value = Blockly.Python.valueToCode(block, "VALUE", Blockly.Python.ORDER_NONE) || "0";
    if (!Blockly.Python.variables_.includes(name)) Blockly.Python.variables_.push(name);
    return name + " = " + value + NEWLINE;
};

Blockly.Python.sensors_steami_read = function (name, method = "read") {
    return [`${getSteamiObject(name)}.${method}()`, Blockly.Python.ORDER_ATOMIC];
};

// The blocks keep the name of the chip of the V1a and V1b, the library reads the one of the board

// APDS9960 sensor (none on V1c: light 0, gesture "none". The distance comes from the VL53L1X)

Blockly.Python.sensors_steami_apds9960_readData = function (block) {
    switch (block.getFieldValue("DATA_TYPE")) {
        case "ambientLight":
            return Blockly.Python.sensors_steami_read("Light");
        case "proximity":
            return Blockly.Python.sensors_steami_read("Proximity");
        case "gesture":
            return [getSteamiObject("Gesture") + ".read()", Blockly.Python.ORDER_ATOMIC];
    }
};

// HTS221 sensor

Blockly.Python.sensors_steami_hts221_readData = function (block) {
    return Blockly.Python.sensors_steami_read(block.getFieldValue("DATA_TYPE") === "humidity" ? "Humidity" : "Temperature");
};

// VL53L1X sensor

Blockly.Python.sensors_steami_vl53l1x_read = function (block) {
    switch (block.getFieldValue("UNIT")) {
        case "Millimeter":
            return Blockly.Python.sensors_steami_read("Distance");
        case "Centimeter":
            return Blockly.Python.sensors_steami_read("Distance", "cm");
        case "Meter":
            return [getSteamiObject("Distance") + ".cm() / 100", Blockly.Python.ORDER_MULTIPLICATIVE];
    }
};

// BQ27441 sensor

Blockly.Python.sensors_steami_bq27441_readData = function (block) {
    const dataType = block.getFieldValue("DATA_TYPE");
    if (dataType === "voltage_mv") {
        return [getSteamiObject("Battery") + ".voltage() * 1000", Blockly.Python.ORDER_MULTIPLICATIVE];
    }
    const methods = { state_of_charge: "percent", current_average: "current", capacity_full: "full_capacity", capacity_remaining: "capacity" };
    return Blockly.Python.sensors_steami_read("Battery", methods[dataType]);
};

// Humidity: WSEN_HIDS on V1a and V1b, BME280 on V1c

Blockly.Python.sensors_steami_getHumidityData = function (block) {
    return Blockly.Python.sensors_steami_read(block.getFieldValue("DATA_TYPE") === "0" ? "Humidity" : "Temperature");
};

// Pressure: WSEN_PADS on V1a and V1b, BME280 on V1c

Blockly.Python.sensors_steami_getPressureData = function (block) {
    return Blockly.Python.sensors_steami_read(block.getFieldValue("DATA_TYPE") === "0" ? "Pressure" : "Temperature");
};

// Temperature of a motion sensor: not offered by the classes, read with the driver shared by the library

Blockly.Python.sensors_steami_chipTemperature = function (chip) {
    steamiImport("Steami");
    return [`Steami.${chip}().temperature()`, Blockly.Python.ORDER_ATOMIC];
};

// LIS2MDL sensor

Blockly.Python.sensors_steami_lis2mdl_readData = function (block) {
    const axis = ["x", "y", "z"][block.getFieldValue("DATA_TYPE")];
    return axis ? Blockly.Python.sensors_steami_read("Magnetometer", axis) : Blockly.Python.sensors_steami_chipTemperature("lis2mdl");
};

// ISM330DL sensor

Blockly.Python.sensors_steami_ism330dl_readData = function (block) {
    const [dataType, axis] = block.getFieldValue("DATA_TYPE").split("-");
    if (dataType === "temp") return Blockly.Python.sensors_steami_chipTemperature("ism330dl");
    return Blockly.Python.sensors_steami_read(dataType === "acceleration_g" ? "Accelerometer" : "Gyroscope", ["x", "y", "z"][axis]);
};

addSteamiValues({
    // motion and compass
    sensors_steami_getAxes: (block) => `${getSteamiObject(STEAMI_AXES_CLASSES.has(block.getFieldValue("SENSOR")) ? block.getFieldValue("SENSOR") : "Accelerometer")}.read()`,
    // an empty input reads the accelerometer
    sensors_steami_getAxis: (block) => `${Blockly.Python.valueToCode(block, "VALUE", Blockly.Python.ORDER_MEMBER) || `${getSteamiObject("Accelerometer")}.read()`}.${block.getFieldValue("AXIS")}`,
    sensors_steami_getStrength: (block) => `${getSteamiObject(block.getFieldValue("SENSOR"))}.strength()`,
    // the thresholds are written only when they are not the ones of the library
    sensors_steami_isShaken: (block) => `${getSteamiObject("Accelerometer")}.is_shaken(${steamiDefaultOmitted(block, "THRESHOLD", "2")})`,
    sensors_steami_isFalling: (block) => `${getSteamiObject("Accelerometer")}.is_falling(${steamiDefaultOmitted(block, "THRESHOLD", "0.3")})`,
    sensors_steami_getOrientation: () => `${getSteamiObject("Accelerometer")}.orientation()`,
    sensors_steami_getHeading: (block) => `${getSteamiObject("Compass")}.${block.getFieldValue("METHOD")}()`,
    sensors_steami_getDirection: () => `${getSteamiObject("Compass")}.direction()`,
    // microphone
    sensors_steami_getSoundLevel: (block) => `${getSteamiObject("Microphone")}.${block.getFieldValue("METHOD")}()`,
    sensors_steami_isLoud: (block) => `${getSteamiObject("Microphone")}.is_loud(${steamiDefaultOmitted(block, "THRESHOLD", "70")})`,
    sensors_steami_getFrequency: (block) => `${getSteamiObject("Microphone")}.frequency(${steamiDefaultOmitted(block, "MIN", "50")})`,
    sensors_steami_isMicrophoneReady: () => `${getSteamiObject("Microphone")}.level_ready()`,
    sensors_steami_getMicrophoneSamples: (block) => {
        getSteamiObject("Microphone");
        steamiSampleArray();
        Blockly.Python.addFunction("steami_mic_samples", FUNCTIONS_STEAMI.DEF_STEAMI_MIC_SAMPLES);
        return `steami_mic_samples(${steamiInput(block, "COUNT", "128")})`;
    },
    // buffer of 16-bit samples, filled by readinto() (1600 samples: 100 ms)
    // (no list: the bytes of the buffer are made at once, a list of 1600 numbers would take the heap)
    sensors_steami_createSampleBuffer: (block) => steamiSampleBuffer(Blockly.Python.valueToCode(block, "SIZE", Blockly.Python.ORDER_MULTIPLICATIVE) || "1600"),
    // empty buffer input: the 1600 samples (100 ms) the toolbox puts there
    sensors_steami_readSamplesInto: (block) => {
        const buffer = steamiInput(block, "BUFFER", "") || steamiSampleBuffer("1600");
        return `${getSteamiObject("Microphone")}.readinto(${buffer})`;
    },
    // colour, gesture and distance
    sensors_steami_getColor: (block) => `${getSteamiObject("Color")}.${block.getFieldValue("METHOD")}()`,
    sensors_steami_getColorRGB: () => `${getSteamiObject("Color")}.read()`,
    // the library waits for a gesture up to the timeout (read(timeout)); the names are in capitals, as the library gives them
    sensors_steami_waitForGesture: (block) => `${getSteamiObject("Gesture")}.read(${steamiInput(block, "TIMEOUT")})`,
    sensors_steami_isNear: (block) => `${getSteamiObject("Proximity")}.is_near(${steamiInput(block, "THRESHOLD", "100")})`,
    // climate
    sensors_steami_getDewPoint: () => `${getSteamiObject("Humidity")}.dew_point()`,
    sensors_steami_getAltitude: (block) => `${getSteamiObject("Pressure")}.altitude(${steamiDefaultOmitted(block, "SEA_LEVEL", "1013.25")})`,
    // battery
    sensors_steami_getBatteryData: (block) => `${getSteamiObject("Battery")}.${block.getFieldValue("METHOD")}()`,
    sensors_steami_isCharging: () => `${getSteamiObject("Battery")}.is_charging()`,
    // check of the sensors
    sensors_steami_isAvailable: (block) => `${getSteamiObject(block.getFieldValue("SENSOR"))}.begin()`,
    sensors_steami_getStatus: (block) => `${getSteamiObject(block.getFieldValue("SENSOR"))}.status()`,
    sensors_steami_getSensorInfo: (block) => `${getSteamiObject(block.getFieldValue("SENSOR"))}.${block.getFieldValue("INFO")}()`,
    sensors_steami_getChipStatus: (block) => `${getSteamiBoard()}.claim('${block.getFieldValue("CHIP")}')`,
    sensors_steami_isCalibrated: (block) => `${getSteamiBoard()}.calibrated('${block.getFieldValue("CHIP")}')`,
    sensors_steami_isCalibrationStored: (block) => {
        getSteamiBoard();
        Blockly.Python.addFunction("steami_calibration_stored", FUNCTIONS_STEAMI.DEF_STEAMI_CALIBRATION_STORED);
        return `steami_calibration_stored('${block.getFieldValue("SENSOR")}')`;
    }
});

Blockly.Python.sensors_steami_isOrientation = function (block) {
    return [`${getSteamiObject("Accelerometer")}.orientation() == '${block.getFieldValue("ORIENTATION")}'`, Blockly.Python.ORDER_RELATIONAL];
};

Blockly.Python.sensors_steami_startSensor = (block) => `${getSteamiObject(block.getFieldValue("SENSOR"))}.begin()` + NEWLINE;

// The duration is written only when it is not the 12 seconds of the library, the saving only when it is asked for
Blockly.Python.sensors_steami_calibrate = function (block) {
    const sensor = STEAMI_CALIBRATE_SENSORS.has(block.getFieldValue("SENSOR")) ? block.getFieldValue("SENSOR") : "Compass";
    const seconds = steamiValue(block, "SECONDS", "12");
    const save = block.getFieldValue("SAVE") === "True";
    const args = save ? (seconds === "12" ? "save=True" : `${seconds}, save=True`) : seconds === "12" ? "" : seconds;
    return `${steamiInstance(sensor)}.calibrate(${args})` + NEWLINE;
};

// The result of the calibration: the call is always written in full
Blockly.Python.sensors_steami_getCalibrationResult = function (block) {
    const sensor = STEAMI_CALIBRATE_SENSORS.has(block.getFieldValue("SENSOR")) ? block.getFieldValue("SENSOR") : "Compass";
    return steamiReading(sensor, `calibrate(${steamiValue(block, "SECONDS", "12")}, save=${block.getFieldValue("SAVE")})`);
};

Blockly.Python.sensors_steami_setMicrophoneWindow = function (block) {
    return `${getSteamiObject("Microphone")}.set_window(${steamiInput(block, "DURATION", "100")})` + NEWLINE;
};

// Buzzer of the board (block in the category Actuators). The timer of the duration only takes an integer:
// tone(440, 100 / 2) raises a TypeError, hence the int() around both values
Blockly.Python.actuators_steami_tone = function (block) {
    steamiImport("tone");
    return `tone(int(${steamiValue(block, "FREQUENCY", "440")}), int(${steamiValue(block, "DURATION", "0")}))` + NEWLINE;
};

Blockly.Python.actuators_steami_noTone = function () {
    Blockly.Python.addImport("steami_no_tone", IMPORT_STEAMI("no_tone"));
    return "no_tone()" + NEWLINE;
};

// Text

Blockly.Python.text_steami_getKeyFromText = function (block) {
    Blockly.Python.addImport("steami_key", IMPORT_STEAMI("key_from_text"));
    // a key written as a text: an empty input gives the example key (an empty text is not a key)
    return [`key_from_text(${steamiValue(block, "TEXT", "'(3233, 17)'")})`, Blockly.Python.ORDER_FUNCTION_CALL];
};

Blockly.Python.text_steami_getCharacterCode = function (block) {
    // The code of a character: ord(c). A text longer than one character raises TypeError, as ord does.
    return [`ord(${steamiValue(block, "TEXT", "'a'")})`, Blockly.Python.ORDER_FUNCTION_CALL];
};

const steamiNumberSign = (block) => block.getFieldValue("SIGN") === "TRUE" ? "+" : "";

Blockly.Python.text_steami_formatDecimals = function (block) {
    // The field is clamped to the 0..6 the block offers, whatever a saved project holds
    const decimals = Math.min(6, Math.max(0, Math.round(Number(block.getFieldValue("DECIMALS"))) || 0));
    return [`'{:${steamiNumberSign(block)}.${decimals}f}'.format(${steamiValue(block, "VALUE", "0")})`, Blockly.Python.ORDER_FUNCTION_CALL];
};

Blockly.Python.text_steami_formatInteger = function (block) {
    const digits = Math.min(19, Math.max(1, Math.round(Number(block.getFieldValue("WIDTH"))) || 1));
    // One digit is the number as it is: Python needs no width
    const width = digits === 1 ? "" : (block.getFieldValue("FILL") === "SPACES" ? "" : "0") + digits;
    return [`'{:${steamiNumberSign(block)}${width}d}'.format(${steamiValue(block, "VALUE", "0")})`, Blockly.Python.ORDER_FUNCTION_CALL];
};

// Loops

Blockly.Python.loops_steami_forEachValues = function (block) {
    const names = Array.from({ length: block.itemCount_ }, (_, i) =>
        Blockly.Python.nameDB_.getName(block.getFieldValue("VAR" + i), Blockly.VARIABLE_CATEGORY_NAME));
    const list = Blockly.Python.valueToCode(block, "LIST", Blockly.Python.ORDER_RELATIONAL) || "[]";
    const branch = Blockly.Python.addLoopTrap(Blockly.Python.statementToCode(block, "DO"), block) || Blockly.Python.PASS;
    return `for ${names.join(", ")} in ${list}:${NEWLINE}${branch}`;
};

// Math

Blockly.Python.math_steami_quotient = function (block) {
    const input = (name, empty) => Blockly.Python.valueToCode(block, name, Blockly.Python.ORDER_UNARY_SIGN) || empty;
    return [`${input("DIVIDEND", "0")} // ${input("DIVISOR", "1")}`, Blockly.Python.ORDER_MULTIPLICATIVE];
};

// True when a number is NaN (a sensor that has no value, such as a compass without calibration, returns it)
Blockly.Python.math_steami_isNaN = function (block) {
    Blockly.Python.addImport('math', IMPORT_MATH);
    return [`math.isnan(${steamiInput(block, "NUM", "0")})`, Blockly.Python.ORDER_FUNCTION_CALL];
};

// abs(-3) is 3, as in the programs of the wiki: the shared block writes math.fabs(-3), which is 3.0
Blockly.Python.math_steami_abs = function (block) {
    return [`abs(${steamiInput(block, "NUM", "0")})`, Blockly.Python.ORDER_FUNCTION_CALL];
};

// A threshold or a limit is written in the call only when it is not the default of the library
function steamiDefaultOmitted(block, name, byDefault) {
    const value = steamiValue(block, name, byDefault);
    return value === byDefault ? "" : value;
}

// A buffer of samples for readinto(): array('h') of 16-bit signed integers,
// 16 samples per millisecond (steamicc/interfaces#157).
function steamiSampleArray() {
    Blockly.Python.addImport("array", "from array import array");
}

function steamiSampleBuffer(size) {
    steamiSampleArray();
    return `array('h', bytes(2 * ${size}))`;
}


const STEAMI_AXES_CLASSES = new Set(["Accelerometer", "Gyroscope", "Magnetometer"]);
const STEAMI_CALIBRATE_SENSORS = new Set(["Compass", "Magnetometer"]);

// External Grove modules: the code of this editor, on the bus of the connectors that the beta calls steami_i2c_ext
/** Initialize an external Grove sensor on the edge/STEMMA/Qwiic I2C bus. */
function steamiGroveI2cSensor(name, module, importStatement, constructor, extraArgs = '') {
    Blockly.Python.addImport('machine', IMPORT_MACHINE);
    Blockly.Python.addImport(module, importStatement);
    // "I2CEXT" is the firmware's name for the external bus (I2C3: STEMMA/Qwiic
    // connectors and edge pins P19/P20), defined by the STeaMi board files.
    Blockly.Python.addInit('steami_i2c_ext', 'steami_i2c_ext = machine.I2C("I2CEXT", freq=100000)');
    Blockly.Python.addInit(name, name + ' = ' + constructor + '(i2c=steami_i2c_ext' + extraArgs + ')');
}

function steamiGroveTemperature(block, code) {
    switch (block.getFieldValue("UNIT")) {
        case "FAHRENHEIT":
            return [code + "*9/5 + 32", Blockly.Python.ORDER_ADDITIVE];
        case "KELVIN":
            return [code + " + 273.15", Blockly.Python.ORDER_ADDITIVE];
        default:
            return [code, Blockly.Python.ORDER_ATOMIC];
    }
}

Blockly.Python.sensors_getSgp30Gas = function (block) {
    steamiGroveI2cSensor('sgp30', 'stm32_sgp30', IMPORT_STM32_SGP30, 'SGP30');
    const method = block.getFieldValue("GAS") === "CO2" ? "co2_equivalent" : "total_organic_compound";
    return ["sgp30." + method + "()", Blockly.Python.ORDER_ATOMIC];
};

Blockly.Python.sensors_getMultichannelGas = function (block) {
    steamiGroveI2cSensor('multichannel', 'stm32_gas', IMPORT_STM32_GAS, 'GAS');
    return ["multichannel.calc_gas(multichannel." + block.getFieldValue("GAS") + ")", Blockly.Python.ORDER_ATOMIC];
};

function steamiGroveScd30() {
    steamiGroveI2cSensor('scd30', 'stm32_scd30', IMPORT_STM32_SCD30, 'SCD30');
    Blockly.Python.addImport('utime', IMPORT_UTIME);
    Blockly.Python.addPowerOn('scd30', 'scd30.start_continous_measurement()');
}

Blockly.Python.sensors_SCD30_readData = function (block) {
    steamiGroveScd30();
    Blockly.Python.addImport('math', IMPORT_MATH);
    Blockly.Python.addInit('scd30_data', 'scd30_data = [0, 0, 0]');
    Blockly.Python.addInit('t_scd', 't_scd = utime.ticks_ms()');
    Blockly.Python.addFunction('scd30_read', FUNCTIONS_WB55.DEF_SCD30_READ);
    const data = block.getFieldValue("DATA");
    if (data === "TEMP") return steamiGroveTemperature(block, "scd30_read(1)");
    return [data === "CO2" ? "scd30_read(0)" : "scd30_read(2)", Blockly.Python.ORDER_ATOMIC];
};

Blockly.Python.sensors_SCD30_forcedCalibration = function (block) {
    steamiGroveScd30();
    Blockly.Python.addFunction('scd30_calibrateSensor', FUNCTIONS_WB55.DEF_SCD30_CALIBRATE);
    const co2ppm = Blockly.Python.valueToCode(block, "DEFAULT", Blockly.Python.ORDER_ATOMIC) || "0";
    return "scd30_calibrateSensor(" + co2ppm + ")" + NEWLINE;
};

Blockly.Python.sensors_getParticulateMatter = function (block) {
    steamiGroveI2cSensor('hm330x', 'stm32_hm330x', IMPORT_STM32_HM330X, 'HM330X');
    return ["hm330x.getData(" + block.getFieldValue("TYPE") + ")", Blockly.Python.ORDER_ATOMIC];
};

Blockly.Python.sensors_getBmp280Data = function (block) {
    steamiGroveI2cSensor('bmp280', 'stm32_bmp280', IMPORT_STM32_BMP280, 'BMP280', ', addr=' + block.getFieldValue("ADDR"));
    Blockly.Python.addPowerOn('bmp280', 'bmp280.set_default_measure()');
    const data = block.getFieldValue("DATA");
    if (data === "TEMP") return steamiGroveTemperature(block, "bmp280.temperature()");
    return [data === "PRESS" ? "bmp280.pressure()" : "bmp280.altitude()", Blockly.Python.ORDER_ATOMIC];
};

Blockly.Python.sensors_TH02readData = function (block) {
    steamiGroveI2cSensor('th02', 'stm32_th02', IMPORT_STM32_TH02, 'TH02');
    if (block.getFieldValue("DATA") === "TEMP") return steamiGroveTemperature(block, "th02.get_temperature()");
    return ["th02.get_humidity()", Blockly.Python.ORDER_ATOMIC];
};

Blockly.Python.sensors_SHT31readData = function (block) {
    steamiGroveI2cSensor('sht31', 'stm32_sht31', IMPORT_STM32_SHT31, 'SHT31');
    if (block.getFieldValue("DATA") === "TEMP") return steamiGroveTemperature(block, "sht31.get_temp_humi()[0]");
    return ["sht31.get_temp_humi()[1]", Blockly.Python.ORDER_ATOMIC];
};

Blockly.Python.sensors_getSi1145Light = function (block) {
    steamiGroveI2cSensor('si1145', 'stm32_si1145', IMPORT_STM32_SI1145, 'SI1145');
    const method = {UV: "read_uv", VIS: "read_visible", IR: "read_ir"}[block.getFieldValue("LIGHT")];
    return ["si1145." + method + "()", Blockly.Python.ORDER_ATOMIC];
};

Blockly.Python.sensors_colorSensor_getData = function (block) {
    steamiGroveI2cSensor('colorSensor', 'stm32_colorSensor', 'from stm32_colorSensor import TCS34725', 'TCS34725');
    return ["colorSensor.html_rgb(colorSensor.read(raw=True))[" + block.getFieldValue("DATA") + "]", Blockly.Python.ORDER_ATOMIC];
};

Blockly.Python.sensors_VL53L0X_getRangeMillimeters = function (block) {
    steamiGroveI2cSensor('vl53l0x', 'stm32_vl53l0x', IMPORT_STM32_VL53L0X, 'VL53L0X');
    const reading = "vl53l0x.getRangeMillimeters()";
    switch (block.getFieldValue("UNIT")) {
        case "Centimeter":
            return [reading + "/10", Blockly.Python.ORDER_MULTIPLICATIVE];
        case "Meter":
            return [reading + "/1000", Blockly.Python.ORDER_MULTIPLICATIVE];
        default:
            return [reading, Blockly.Python.ORDER_ATOMIC];
    }
};
