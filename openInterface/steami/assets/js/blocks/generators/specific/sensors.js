/** @fileoverview STeaMi sensor generators. */

const STEAMI_CLASSES = [
    "Temperature", "Humidity", "Pressure", "Distance", "Battery", "Accelerometer",
    "Gyroscope", "Magnetometer", "Compass", "Light", "Color", "Gesture",
    "Buttons", "Microphone", "Screen", "Proximity", "Led", "UsbFile"
];

Blockly.Python.addReservedWords([
    ...STEAMI_CLASSES,
    ...STEAMI_CLASSES.map((name) => "steami_" + name.toLowerCase()),
    "Steami", "Function", "tone", "no_tone", "Pad", "PAD_P24", "PAD_P25", "PAD_P28", "PAD_P29",
    "steami_pad_p24", "steami_pad_p25", "steami_pad_p28", "steami_pad_p29"
].join(","));

Blockly.Python.sensors_steami_temperature = () => steamiReading("Temperature", "read()");
Blockly.Python.sensors_steami_humidity = () => steamiReading("Humidity", "read()");
Blockly.Python.sensors_steami_pressure = (block) => steamiReading("Pressure", block.getFieldValue("DATA_TYPE") + "()");
Blockly.Python.sensors_steami_battery = (block) => steamiReading("Battery", block.getFieldValue("DATA_TYPE") + "()");
Blockly.Python.sensors_steami_batteryCharging = () => steamiReading("Battery", "is_charging()");
Blockly.Python.sensors_steami_acceleration = (block) => steamiReading("Accelerometer", block.getFieldValue("DATA_TYPE") + "()");
Blockly.Python.sensors_steami_rotation = (block) => steamiReading("Gyroscope", block.getFieldValue("DATA_TYPE") + "()");
Blockly.Python.sensors_steami_magneticField = (block) => steamiReading("Magnetometer", block.getFieldValue("DATA_TYPE") + "()");
Blockly.Python.sensors_steami_shaken = () => steamiReading("Accelerometer", "is_shaken()");
Blockly.Python.sensors_steami_compassHeading = () => steamiReading("Compass", "heading()");
Blockly.Python.sensors_steami_compassDirection = () => steamiReading("Compass", "direction()");
Blockly.Python.sensors_steami_compassCalibrate = (block) => steamiCalibration(block, "Compass");
Blockly.Python.sensors_steami_light = () => steamiReading("Light", "read()");
Blockly.Python.sensors_steami_color = (block) => steamiReading("Color", block.getFieldValue("DATA_TYPE") + "()");
Blockly.Python.sensors_steami_gesture = () => steamiReading("Gesture", "read()");
Blockly.Python.sensors_steami_microphoneLevel = () => steamiReading("Microphone", "read()");
Blockly.Python.sensors_steami_microphoneLoud = () => steamiReading("Microphone", "is_loud()");
Blockly.Python.sensors_steami_microphoneFrequency = () => steamiReading("Microphone", "frequency()");

Blockly.Python.sensors_steami_distance = function (block) {
    switch (block.getFieldValue("UNIT")) {
        case "Centimeter":
            return steamiReading("Distance", "cm()");
        case "Meter":
            return [steamiInstance("Distance") + ".cm() / 100", Blockly.Python.ORDER_MULTIPLICATIVE];
        default:
            return steamiReading("Distance", "read()");
    }
};

Blockly.Python.sensors_steami_proximity = () => steamiReading("Proximity", "read()");
Blockly.Python.sensors_steami_isNear = (block) =>
    steamiReading("Proximity", `is_near(${steamiValue(block, "THRESHOLD", "100")})`);
Blockly.Python.sensors_steami_dewPoint = () => steamiReading("Humidity", "dew_point()");
Blockly.Python.sensors_steami_orientation = () => steamiReading("Accelerometer", "orientation()");
Blockly.Python.sensors_steami_falling = () => steamiReading("Accelerometer", "is_falling()");
Blockly.Python.sensors_steami_magnetometerCalibrate = (block) => steamiCalibration(block, "Magnetometer");

function steamiCalibration(block, name) {
    const save = block.getFieldValue("SAVE") === "True";
    return steamiInstance(name) + (save ? ".calibrate(save=True)" : ".calibrate()") + NEWLINE;
}

function steamiCalibrationResult(block, name) {
    const seconds = steamiValue(block, "SECONDS", "12");
    const save = block.getFieldValue("SAVE");
    return steamiReading(name, `calibrate(${seconds}, save=${save})`);
}

Blockly.Python.sensors_steami_compassCalibrationOk = (block) => steamiCalibrationResult(block, "Compass");
Blockly.Python.sensors_steami_magnetometerCalibrationOk = (block) => steamiCalibrationResult(block, "Magnetometer");
