/**
 * @fileoverview Sensors generators for STeaMi.
 */

// names used by the generated code
Blockly.Python.addReservedWords("Steami,Screen,Buttons,UsbFile,Temperature,Humidity,Pressure,Distance,Proximity,Light,Gesture,Battery,Accelerometer,Gyroscope,Magnetometer,Compass,Microphone,Color,Radio,Pad,tone,no_tone,key_from_text");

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
            return [getSteamiObject("Gesture") + ".read().lower()", Blockly.Python.ORDER_ATOMIC];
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
    Blockly.Python.addImport("steami", IMPORT_STEAMI("Steami"));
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
    sensors_steami_getAxes: (block) => `list(${getSteamiObject(block.getFieldValue("SENSOR"))}.read())`,
    sensors_steami_getStrength: (block) => `${getSteamiObject(block.getFieldValue("SENSOR"))}.strength()`,
    sensors_steami_isShaken: (block) => `${getSteamiObject("Accelerometer")}.is_shaken(${steamiInput(block, "THRESHOLD", "2")})`,
    sensors_steami_isFalling: (block) => `${getSteamiObject("Accelerometer")}.is_falling(${steamiInput(block, "THRESHOLD", "0.3")})`,
    sensors_steami_getOrientation: () => `${getSteamiObject("Accelerometer")}.orientation()`,
    sensors_steami_getHeading: (block) => `${getSteamiObject("Compass")}.${block.getFieldValue("METHOD")}()`,
    sensors_steami_getDirection: () => `${getSteamiObject("Compass")}.direction()`,
    // microphone
    sensors_steami_getSoundLevel: (block) => `${getSteamiObject("Microphone")}.${block.getFieldValue("METHOD")}()`,
    sensors_steami_isLoud: (block) => `${getSteamiObject("Microphone")}.is_loud(${steamiInput(block, "THRESHOLD", "70")})`,
    sensors_steami_getFrequency: (block) => `${getSteamiObject("Microphone")}.frequency(${steamiInput(block, "MIN", "50")})`,
    sensors_steami_isMicrophoneReady: () => `${getSteamiObject("Microphone")}.level_ready()`,
    sensors_steami_getMicrophoneSamples: (block) => {
        getSteamiObject("Microphone");
        Blockly.Python.addImport("array", "import array");
        Blockly.Python.addFunction("steami_mic_samples", FUNCTIONS_STEAMI.DEF_STEAMI_MIC_SAMPLES);
        return `steami_mic_samples(${steamiInput(block, "COUNT", "128")})`;
    },
    // buffer of 16-bit samples, filled by readinto() (1600 samples: 100 ms)
    sensors_steami_createSampleBuffer: (block) => {
        Blockly.Python.addImport("array", "import array");
        return `array.array('h', [0] * ${steamiInput(block, "SIZE", "1600")})`;
    },
    sensors_steami_readSamplesInto: (block) => {
        const buffer = steamiInput(block, "BUFFER", "");
        if (!buffer) Blockly.Python.addImport("array", "import array");
        return `${getSteamiObject("Microphone")}.readinto(${buffer || "array.array('h', [0] * 1600)"})`;
    },
    // colour, gesture and distance
    sensors_steami_getColor: (block) => `${getSteamiObject("Color")}.${block.getFieldValue("METHOD")}()`,
    sensors_steami_getColorRGB: () => `${getSteamiObject("Color")}.rgb()`,
    sensors_steami_waitForGesture: (block) => {
        getSteamiObject("Gesture");
        Blockly.Python.addImport("utime", IMPORT_UTIME);
        Blockly.Python.addFunction("steami_wait_gesture", FUNCTIONS_STEAMI.DEF_STEAMI_WAIT_GESTURE);
        return `steami_wait_gesture(${steamiInput(block, "TIMEOUT")})`;
    },
    sensors_steami_isNear: (block) => `${getSteamiObject("Proximity")}.is_near(${steamiInput(block, "THRESHOLD", "100")})`,
    // climate
    sensors_steami_getDewPoint: () => `${getSteamiObject("Humidity")}.dew_point()`,
    sensors_steami_getAltitude: (block) => `${getSteamiObject("Pressure")}.altitude(${steamiInput(block, "SEA_LEVEL", "1013.25")})`,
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

const getSteamiCalibration = (block) => `${getSteamiObject(block.getFieldValue("SENSOR"))}.calibrate(${steamiInput(block, "SECONDS", "12")}, ${block.getFieldValue("SAVE")})`;
Blockly.Python.sensors_steami_startSensor = (block) => `${getSteamiObject(block.getFieldValue("SENSOR"))}.begin()` + NEWLINE;

Blockly.Python.sensors_steami_calibrate = (block) => getSteamiCalibration(block) + NEWLINE;
Blockly.Python.sensors_steami_getCalibrationResult = (block) => [getSteamiCalibration(block), Blockly.Python.ORDER_ATOMIC];

Blockly.Python.sensors_steami_setMicrophoneWindow = function (block) {
    return `${getSteamiObject("Microphone")}.set_window(${steamiInput(block, "DURATION", "100")})` + NEWLINE;
};

// Buzzer of the board (block in the category Actuators)

Blockly.Python.actuators_steami_tone = function (block) {
    Blockly.Python.addImport("steami_tone", IMPORT_STEAMI("tone"));
    // the timer of the duration only takes an integer: tone(440, 100 / 2) raises a TypeError
    const duration = steamiInput(block, "DURATION");
    return `tone(${steamiInput(block, "FREQUENCY")}, ${/^\d+$/.test(duration) ? duration : `int(${duration})`})` + NEWLINE;
};

Blockly.Python.actuators_steami_noTone = function () {
    Blockly.Python.addImport("steami_no_tone", IMPORT_STEAMI("no_tone"));
    return "no_tone()" + NEWLINE;
};

// Text

Blockly.Python.text_steami_getKeyFromText = function (block) {
    Blockly.Python.addImport("steami_key", IMPORT_STEAMI("key_from_text"));
    return [`key_from_text(${steamiInput(block, "TEXT", "''")})`, Blockly.Python.ORDER_ATOMIC];
};

Blockly.Python.text_steami_getCharacterCode = function (block) {
    return [`ord(${steamiInput(block, "TEXT", "'A'")})`, Blockly.Python.ORDER_ATOMIC];
};

// Math

Blockly.Python.math_steami_quotient = function (block) {
    const input = (name, empty) => Blockly.Python.valueToCode(block, name, Blockly.Python.ORDER_UNARY_SIGN) || empty;
    return [`${input("DIVIDEND", "0")} // ${input("DIVISOR", "1")}`, Blockly.Python.ORDER_MULTIPLICATIVE];
};
