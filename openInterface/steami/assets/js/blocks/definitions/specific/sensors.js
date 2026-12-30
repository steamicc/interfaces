
/**
 * @fileoverview STeaMi sensors blocks
 */

/**
 * Blocks showing the name of a chip replaced by the BME280 on the V1c (WSEN_HIDS, WSEN_PADS): in their text or in their
 * menu SENSOR. The blocks are created again when another board is selected.
 */
Blockly.Extensions.register('steami_chip_name', function () {
    if (Blockly.Constants.getSelectedBoard() !== BOARD_STEAMI_V1C) return;
    const getName = (text) => text.replace(/WSEN_(HIDS|PADS)/, 'BME280');
    for (const field of this.inputList.flatMap(input => input.fieldRow)) {
        if (field instanceof Blockly.FieldLabel) field.setValue(getName(field.getText()));
        if (field.name === 'SENSOR') field.setOptions(field.getOptions().map(([text, value]) => [getName(text), value]));
    }
});

// The V1c has a BME280 in place of these chips: selected by default in the menu CHIP
Blockly.Extensions.register('steami_chip_default', function () {
    if (Blockly.Constants.getSelectedBoard() === BOARD_STEAMI_V1C) this.setFieldValue('BME280', 'CHIP');
});

Blockly.defineBlocksWithJsonArray([ // BEGIN JSON EXTRACT

    // BLOCK STEAMI - APDS9960 - READ AMBIENT LIGHT/PROXIMITY/GESTURE
    {
        "type": "sensors_steami_apds9960_readData",
        "message0": "%{BKY_SENSORS_STEAMI_APDS9960_READ_DATA_TITLE}",
         "args0": [
            {
                "type": "field_dropdown",
                "name": "DATA_TYPE",
                "options": [
                    ["%{BKY_SENSORS_STEAMI_APDS9960_AMBIENTLIGHT}", "ambientLight"],
                    ["%{BKY_SENSORS_STEAMI_APDS9960_PROXIMITY}", "proximity"],
                    ["%{BKY_SENSORS_STEAMI_APDS9960_GESTURE}", "gesture"]
                ]
            }
        ],
        "output": "Number",
        "style": "sensors_blocks",
        "tooltip": "%{BKY_SENSORS_STEAMI_APDS9960_READ_DATA_TOOLTIP}",
        "extensions": [
            "block_init_helpurl"
        ]
    },

    // BLOCK STEAMI - HTS221 - READ DATA
    {
        "type": "sensors_steami_hts221_readData",
        "message0": "%{BKY_SENSORS_STEAMI_HTS221_READDATA_TITLE}",
        "output": "Number",
        "args0": [
            {
                "type": "field_dropdown",
                "name": "DATA_TYPE",
                "options": [
                    ["%{BKY_SENSORS_STEAMI_HTS221_TEMPERATURE}", "temperature"],
                    ["%{BKY_SENSORS_STEAMI_HTS221_HUMIDITY}", "humidity"]
                ]
            }
        ],
        "style": "sensors_blocks",
        "tooltip": "%{BKY_SENSORS_STEAMI_HTS221_READDATA_TOOLTIP}",
        "extensions": [
            "block_init_helpurl"
        ]
    },

    // BLOCK STEAMI - VL53L1X - READ
    {
        "type": "sensors_steami_vl53l1x_read",
        "message0": "%{BKY_SENSORS_STEAMI_VL53L1X_READ_TITLE}",
        "args0": [
            {
                "type": "field_grid_dropdown",
                "name": "UNIT",
                "options": [
                    ["mm", "Millimeter"],
                    ["cm", "Centimeter"],
                    ["m", "Meter"]
                ]
            }
        ],
        "output": "Number",
        "style": "sensors_blocks",
        "tooltip": "%{BKY_SENSORS_STEAMI_VL53L1X_READ_TOOLTIP}",
        "extensions": [
            "block_init_helpurl"
        ]
    },

    // BLOCK STEAMI - BQ27441 - READ DATA
    {
        "type": "sensors_steami_bq27441_readData",
        "message0": "%{BKY_SENSORS_STEAMI_BQ27441_READDATA_TITLE}",
        "args0": [
            {
                "type": "field_dropdown",
                "name": "DATA_TYPE",
                "options": [
                    ["%{BKY_SENSORS_STEAMI_BQ27441_SOC}", "state_of_charge"],
                    ["%{BKY_SENSORS_STEAMI_BQ27441_VOLTAGE}", "voltage_mv"],
                    ["%{BKY_SENSORS_STEAMI_BQ27441_CURRENT}", "current_average"],
                    ["%{BKY_SENSORS_STEAMI_BQ27441_FULL_CAPACITY}", "capacity_full"],
                    ["%{BKY_SENSORS_STEAMI_BQ27441_REMAINING_CAPACITY}", "capacity_remaining"]
                ]
            }
        ],
        "output": "Number",
        "style": "sensors_blocks",
        "tooltip": "%{BKY_SENSORS_STEAMI_BQ27441_READDATA_TOOLTIP}",
        "extensions": [
            "block_init_helpurl"
        ]
    },

    // STEAMI - WSEN_HIDS - READ DATA
    {
        "type": "sensors_steami_getHumidityData",
        "message0": "%{BKY_SENSORS_STEAMI_WSEN_HIDS_READDATA_TITLE}",
        "args0": [
            {
                "type": "field_dropdown",
                "name": "DATA_TYPE",
                "options": [
                    ["%{BKY_SENSORS_STEAMI_WSEN_HIDS_HUMIDITY}", "0"],
                    ["%{BKY_SENSORS_STEAMI_WSEN_HIDS_TEMPERATURE}", "1"],
                ]
            }
        ],
        "output": "Number",
        "style": "sensors_blocks",
        "tooltip": "%{BKY_SENSORS_STEAMI_WSEN_HIDS_READDATA_TOOLTIP}",
        "extensions": [
            "block_init_helpurl",
            "steami_chip_name"
        ]
    },

    // STEAMI - WSEN_PADS - READ DATA
    {
        "type": "sensors_steami_getPressureData",
        "message0": "%{BKY_SENSORS_STEAMI_WSEN_PADS_READDATA_TITLE}",
        "args0": [
            {
                "type": "field_dropdown",
                "name": "DATA_TYPE",
                "options": [
                    ["%{BKY_SENSORS_STEAMI_WSEN_PADS_PRESSURE}", "0"],
                    ["%{BKY_SENSORS_STEAMI_WSEN_PADS_TEMPERATURE}", "1"],
                ]
            }
        ],
        "output": "Number",
        "style": "sensors_blocks",
        "tooltip": "%{BKY_SENSORS_STEAMI_WSEN_PADS_READDATA_TOOLTIP}",
        "extensions": [
            "block_init_helpurl",
            "steami_chip_name"
        ]
    },

    // STEAMI - LIS2MDL - READ DATA
    {
        "type": "sensors_steami_lis2mdl_readData",
        "message0": "%{BKY_SENSORS_STEAMI_LIS2MDL_READDATA_TITLE}",
        "args0": [
            {
                "type": "field_dropdown",
                "name": "DATA_TYPE",
                "options": [
                    ["%{BKY_SENSORS_STEAMI_LIS2MDL_MAG_X}", "0"],
                    ["%{BKY_SENSORS_STEAMI_LIS2MDL_MAG_Y}", "1"],
                    ["%{BKY_SENSORS_STEAMI_LIS2MDL_MAG_Z}", "2"],
                    ["%{BKY_SENSORS_STEAMI_LIS2MDL_TEMP}", "3"]
                ]
            }
        ],
        "output": "Number",
        "style": "sensors_blocks",
        "tooltip": "%{BKY_SENSORS_STEAMI_LIS2MDL_READDATA_TOOLTIP}",
        "extensions": [
            "block_init_helpurl"
        ]
    },

    // STEAMI - ISM330DL - READ DATA
    {
        "type": "sensors_steami_ism330dl_readData",
        "message0": "%{BKY_SENSORS_STEAMI_ISM330DL_READDATA_TITLE}",
        "args0": [
            {
                "type": "field_dropdown",
                "name": "DATA_TYPE",
                "options": [
                    ["%{BKY_SENSORS_STEAMI_ISM330DL_ACCELERATION_X}", "acceleration_g-0"],
                    ["%{BKY_SENSORS_STEAMI_ISM330DL_ACCELERATION_Y}", "acceleration_g-1"],
                    ["%{BKY_SENSORS_STEAMI_ISM330DL_ACCELERATION_Z}", "acceleration_g-2"],
                    ["%{BKY_SENSORS_STEAMI_ISM330DL_GYROSCOPE_X}", "gyroscope_dps-0"],
                    ["%{BKY_SENSORS_STEAMI_ISM330DL_GYROSCOPE_Y}", "gyroscope_dps-1"],
                    ["%{BKY_SENSORS_STEAMI_ISM330DL_GYROSCOPE_Z}", "gyroscope_dps-2"],
                    ["%{BKY_SENSORS_STEAMI_ISM330DL_TEMPERATURE}", "temp"]
                ]
            }
        ],
        "output": "Number",
        "style": "sensors_blocks",
        "tooltip": "%{BKY_SENSORS_STEAMI_ISM330DL_READDATA_TOOLTIP}",
        "extensions": [
            "block_init_helpurl"
        ]
    }

]); // END JSON EXTRACT (Do not delete this comment.)

// Classes of the library using a chip of the board, after the name of this chip (V1a and V1b, see steami_chip_name for the V1c)
const STEAMI_SENSORS_OPTIONS = ['SENSOR', [
    'Temperature', 'Humidity', 'Pressure', 'Distance', 'Proximity', 'Light', 'Color', 'Gesture', 'Accelerometer', 'Gyroscope',
    'Magnetometer', 'Compass', 'Microphone', 'Battery', 'Buttons'
].map(sensor => [`${STEAMI_BOARD_MODEL.functions[sensor.toUpperCase()].v1ab[0]} - %{BKY_STEAMI_${sensor.toUpperCase()}}`, sensor])
    .concat([['%{BKY_STEAMI_SCREEN}', 'Screen'], ['%{BKY_STEAMI_USB_FILE}', 'UsbFile']])];
// chips as the library names them (Chip.WSEN_HIDS is 'WSEN-HIDS')
const STEAMI_CHIP_VALUES = (...names) => names.map(name => STEAMI_API.constants.Chip[name]).map(chip => [chip, chip]);
// sensors with 3 axes, after the name of their chip
const STEAMI_AXES_SENSORS = STEAMI_SENSORS_OPTIONS[1].filter(([, sensor]) => ['Accelerometer', 'Gyroscope', 'Magnetometer'].includes(sensor));

Blockly.Constants.defineSteamiBlocks('sensors_blocks', {
    // motion and compass
    sensors_steami_getAxes: { args: [['SENSOR', STEAMI_AXES_SENSORS]], output: 'Array' },
    // one axis of a reading kept in a variable: `a.x`
    sensors_steami_getAxis: { args: [['AXIS', [['x', 'x'], ['y', 'y'], ['z', 'z']]], 'VALUE'], output: 'Number' },
    sensors_steami_getStrength: { args: [['SENSOR', STEAMI_AXES_SENSORS.filter(([, sensor]) => sensor !== 'Gyroscope')]], output: 'Number' },
    sensors_steami_isShaken: { args: ['THRESHOLD:Number'], output: 'Boolean' },
    sensors_steami_isFalling: { args: ['THRESHOLD:Number'], output: 'Boolean' },
    sensors_steami_getOrientation: { output: 'String' },
    sensors_steami_isOrientation: { args: [['ORIENTATION', ['SCREEN_UP', 'SCREEN_DOWN', 'TOP_EDGE_DOWN', 'BOTTOM_EDGE_DOWN', 'LEFT_EDGE_DOWN', 'RIGHT_EDGE_DOWN', 'MOVING']]], output: 'Boolean' },
    sensors_steami_getHeading: { args: [['METHOD', ['heading', 'heading_tilt_compensated']]], output: 'Number' },
    sensors_steami_getDirection: { output: 'String' },
    sensors_steami_calibrate: { args: [['SENSOR', ['Compass', 'Magnetometer']], 'SECONDS:Number', ['SAVE', [['%{BKY_STEAMI_SAVE_NO}', 'False'], ['%{BKY_STEAMI_SAVE_YES}', 'True']]]] },
    sensors_steami_getCalibrationResult: { args: [['SENSOR', ['Compass', 'Magnetometer']], 'SECONDS:Number', ['SAVE', [['%{BKY_STEAMI_SAVE_NO}', 'False'], ['%{BKY_STEAMI_SAVE_YES}', 'True']]]], output: 'Boolean' },
    // microphone
    sensors_steami_getSoundLevel: { args: [['METHOD', ['read', 'dbfs', 'peak']]], output: 'Number' },
    sensors_steami_isLoud: { args: ['THRESHOLD:Number'], output: 'Boolean' },
    sensors_steami_getFrequency: { args: ['MIN:Number'], output: 'Number' },
    sensors_steami_setMicrophoneWindow: { args: ['DURATION:Number'] },
    sensors_steami_isMicrophoneReady: { output: 'Boolean' },
    sensors_steami_getMicrophoneSamples: { args: ['COUNT:Number'], output: 'Array' },
    sensors_steami_createSampleBuffer: { args: ['SIZE:Number'], output: 'Array' },
    sensors_steami_readSamplesInto: { args: ['BUFFER:Array'], output: 'Number' },
    // colour, gesture and distance
    sensors_steami_getColor: { args: [['METHOD', ['red', 'green', 'blue']]], output: 'Number' },
    sensors_steami_getColorRGB: { output: 'Colour' },
    sensors_steami_waitForGesture: { args: ['TIMEOUT:Number'], output: 'String' },
    sensors_steami_isNear: { args: ['THRESHOLD:Number'], output: 'Boolean' },
    // climate
    sensors_steami_getDewPoint: { output: 'Number', extensions: ['steami_chip_name'] },
    sensors_steami_getAltitude: { args: ['SEA_LEVEL:Number'], output: 'Number', extensions: ['steami_chip_name'] },
    // battery
    sensors_steami_getBatteryData: { args: [['METHOD', ['voltage', 'minutes_left', 'health', 'temperature']]], output: 'Number' },
    sensors_steami_isCharging: { output: 'Boolean' },
    // check of the sensors
    sensors_steami_startSensor: { args: [STEAMI_SENSORS_OPTIONS], extensions: ['steami_chip_name'] },
    sensors_steami_isAvailable: { args: [STEAMI_SENSORS_OPTIONS], output: 'Boolean', extensions: ['steami_chip_name'] },
    sensors_steami_getStatus: { args: [STEAMI_SENSORS_OPTIONS], output: 'String', extensions: ['steami_chip_name'] },
    sensors_steami_getSensorInfo: { args: [STEAMI_SENSORS_OPTIONS, ['INFO', ['chip', 'error']]], output: 'String', extensions: ['steami_chip_name'] },
    sensors_steami_getChipStatus: {
        args: [['CHIP', STEAMI_CHIP_VALUES('WSEN_HIDS', 'WSEN_PADS', 'APDS9960', 'VL53L1X', 'ISM330DL', 'LIS2MDL', 'BQ27441', 'MCP23009E', 'BME280')]],
        output: 'String',
        extensions: ['steami_chip_default']
    },
    sensors_steami_isCalibrated: { args: [['CHIP', STEAMI_CHIP_VALUES('ISM330DL', 'LIS2MDL', 'WSEN_HIDS', 'WSEN_PADS', 'BME280', 'IMP34DT05')]], output: 'Boolean' },
    sensors_steami_isCalibrationStored: { args: [['SENSOR', [['ISM330DL', 'accelerometer'], ['LIS2MDL', 'magnetometer'], ['WSEN-HIDS', 'wsen_hids'], ['WSEN-PADS', 'wsen_pads'], ['BME280', 'bme280'], ['IMP34DT05', 'microphone']]]], output: 'Boolean' }
});

// Buzzer of the board, and Jacdac modules
Blockly.Constants.defineSteamiBlocks('actuators_blocks', {
    actuators_steami_tone: { args: ['FREQUENCY:Number', 'DURATION:Number'] },
    actuators_steami_noTone: {},
    // Servo module of the KittenBot Jacdac kit B: one block per output of the module
    actuators_steami_setJacdacServoAngle: { args: [['OUTPUT', [['1', '1'], ['2', '2']]], 'ANGLE:Number'] }
});

// A project saved with another number of decimals than the block offers (0 to 6): the field limits it when the project
// opens, and the block says that it did, until the number is changed (steamicc/interfaces#333).
Blockly.Extensions.register('steami_decimals_limited', function () {
    const block = this;
    const field = this.getField('DECIMALS');
    const fromXml = field.fromXml;
    field.fromXml = function (element) {
        const saved = element.textContent;
        fromXml.call(this, element);
        if (Number(saved) !== this.getValue() || !/^\s*-?\d+(\.\d+)?\s*$/.test(saved)) {
            const message = Blockly.Msg['TEXT_STEAMI_FORMATDECIMALS_WARNING']
                || 'This project saved %1 decimals, which the block does not offer (0 to 6): it writes %2.';
            block.setWarningText(message.replace('%1', saved.trim()).replace('%2', String(this.getValue())), 'steamiDecimals');
        }
    };
    this.setOnChange(function (event) {
        if (event.type === Blockly.Events.BLOCK_CHANGE && event.blockId === this.id && event.element === 'field' && event.name === 'DECIMALS') {
            this.setWarningText(null, 'steamiDecimals');
        }
    });
});

// The sign of a positive number: a setting folded by default
const STEAMI_NUMBER_SIGN = [{ type: 'field_checkbox', name: 'SIGN', checked: false }, 'FALSE'];

Blockly.Constants.defineSteamiBlocks('text_blocks', {
    text_steami_getKeyFromText: { args: ['TEXT:String'], output: 'Array' },
    text_steami_getCharacterCode: { args: ['TEXT:String'], output: 'Number' },
    // A number written with a fixed number of decimals: '{:.Nf}'.format(x), N from 0 to 6, or '{:+.Nf}'
    text_steami_formatDecimals: {
        args: ['VALUE:Number', { type: 'field_number', name: 'DECIMALS', value: 1, min: 0, max: 6, precision: 1 }],
        options: [STEAMI_NUMBER_SIGN],
        output: 'String',
        extensions: ['steami_decimals_limited']
    },
    // An integer written on a number of digits: '{:02d}'.format(x), '{:3d}' with spaces, '{:+d}' with its sign
    text_steami_formatInteger: {
        args: ['VALUE:Number', { type: 'field_number', name: 'WIDTH', value: 2, min: 1, max: 19, precision: 1 }],
        options: [[['FILL', ['ZEROS', 'SPACES']], 'ZEROS'], STEAMI_NUMBER_SIGN],
        output: 'String'
    }
});

// « for a, b in list »: one variable for each value of an item. The conversion of a program makes this block, with as many
// variables as the program has (mutation `items`): it is not in the toolbox.
Blockly.Extensions.registerMutator('loops_steami_forEachValues_mutator', {
    itemCount_: 2,
    mutationToDom: function () {
        const container = Blockly.utils.xml.createElement('mutation');
        container.setAttribute('items', this.itemCount_);
        return container;
    },
    domToMutation: function (xmlElement) {
        this.itemCount_ = Math.max(2, parseInt(xmlElement.getAttribute('items'), 10) || 2);
        this.updateShape_();
    },
    updateShape_: function () {
        const names = this.getInput('NAMES');
        for (let i = 0; this.getField('VAR' + i) || i < this.itemCount_; i++) {
            const shown = !!this.getField('VAR' + i);
            if (i >= this.itemCount_) names.removeField('VAR' + i);
            else if (!shown) names.appendField(new Blockly.FieldVariable(null), 'VAR' + i);
        }
    }
}, function () {
    this.updateShape_();
});

Blockly.defineBlocksWithJsonArray([{
    type: 'loops_steami_forEachValues',
    message0: '%{BKY_LOOPS_STEAMI_FOREACHVALUES_TITLE}',
    args0: [{ type: 'input_dummy', name: 'NAMES' }, { type: 'input_value', name: 'LIST' }],
    message1: '%1',
    args1: [{ type: 'input_statement', name: 'DO' }],
    inputsInline: true,
    previousStatement: null,
    nextStatement: null,
    style: 'loops_blocks',
    tooltip: '%{BKY_LOOPS_STEAMI_FOREACHVALUES_TOOLTIP}',
    extensions: ['block_init_helpurl'],
    mutator: 'loops_steami_forEachValues_mutator'
}]);

Blockly.Constants.defineSteamiBlocks('math_blocks', {
    math_steami_quotient: { args: ['DIVIDEND:Number', 'DIVISOR:Number'], output: 'Number' },
    math_steami_isNaN: { args: ['NUM:Number'], output: 'Boolean' },
    math_steami_abs: { args: ['NUM:Number'], output: 'Number' }
});
