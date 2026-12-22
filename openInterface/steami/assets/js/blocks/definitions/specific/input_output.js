/**
 * @fileoverview Input/Output blocks for STeaMi.
 */

Blockly.defineBlocksWithJsonArray([ // BEGIN JSON EXTRACT

    // BLOCK ON BUTTON PRESSED
    {
        "type": "io_steami_onSwitchButtonState",
        "message0": "%{BKY_IO_STEAMI_ONSWITCHBUTTONPRESSED_TITLE}",
        "args0": [{
            "type": "field_grid_dropdown",
            "name": "SWITCH",
            "options": [
                ["A", "A_BUTTON"],
                ["B", "B_BUTTON"],
                ["Menu", "MENU_BUTTON"],
                ["%{BKY_IO_STEAMI_BUTTON_UP}", "UP_BUTTON"],
                ["%{BKY_IO_STEAMI_BUTTON_DOWN}", "DOWN_BUTTON"],
                ["%{BKY_IO_STEAMI_BUTTON_LEFT}", "LEFT_BUTTON"],
                ["%{BKY_IO_STEAMI_BUTTON_RIGHT}", "RIGHT_BUTTON"]
            ]
        }, {
            "type": "field_grid_dropdown",
            "name": "STATE",
            "options": [
                ["%{BKY_IO_STM32_PRESSED}", "PRESSED"],
                ["%{BKY_IO_STM32_RELEASED}", "RELEASED"],
            ]
        }],
        "message1": "%1",
        "args1": [{
            "type": "input_statement",
            "name": "DO"
        }],
        "previousStatement": null,
        "nextStatement": null,
        "extensions": [
            "block_init_helpurl",
            "block_init_color"
        ],
        "tooltip": "%{BKY_IO_STEAMI_ONSWITCHBUTTONPRESSED_TOOLTIP}",
    }
]); // END JSON EXTRACT (Do not delete this comment.)

const STEAMI_CHIP_OPTIONS = ['BME280', 'WSEN_HIDS', 'WSEN_PADS', 'APDS9960', 'VL53L1X', 'ISM330DL', 'LIS2MDL', 'BQ27441', 'MCP23009E', 'SSD1327', 'GC9A01', 'IMP34DT05', 'DAPLINK'];
const STEAMI_STATUS_OPTIONS = ['OK', 'NOT_STARTED', 'NOT_RESPONDING', 'NOT_ON_THIS_BOARD', 'UNKNOWN_BOARD', 'NO_MEMORY'];
const STEAMI_BUTTONS_OPTIONS = ['SWITCH', [['A', 'A'], ['B', 'B'], ['Menu', 'MENU'], 'UP', 'DOWN', 'LEFT', 'RIGHT']];
// variable of the pin blocks, named like the sketch of the design: `led` for an output, `contact` for an input
const STEAMI_PIN_VARIABLE = (variable) => ({ type: 'field_variable', name: 'VAR', variable });
const STEAMI_PADS_OPTIONS = ['PAD', ['P24', 'P25', 'P28', 'P29'].map(pad => [pad, pad])];

Blockly.Constants.defineSteamiBlocks('io_blocks', {
    // buttons
    io_steami_getButtonState: { args: [STEAMI_BUTTONS_OPTIONS, ['STATE', ['is_pressed', 'was_pressed', 'was_released']]], output: 'Boolean' },
    io_steami_getPresses: { args: [STEAMI_BUTTONS_OPTIONS], output: 'Number' },
    // button given by a value ('A', 'MENU'...)
    io_steami_getButtonStateFromValue: { args: ['BUTTON:String', ['STATE', ['is_pressed', 'was_pressed', 'was_released']]], output: 'Boolean' },
    io_steami_getPressesFromValue: { args: ['BUTTON:String'], output: 'Number' },
    io_steami_waitForPress: {},
    io_steami_getPressedButton: { args: ['TIMEOUT:Number'], output: 'String' },
    // pads and pins
    io_steami_readPad: { args: [STEAMI_PADS_OPTIONS], output: 'Boolean' },
    io_steami_writePad: { args: [STEAMI_PADS_OPTIONS, 'STATE'] },
    io_steami_setPadMode: { args: [STEAMI_PADS_OPTIONS, ['MODE', ['set_input()', 'set_input(False)', 'set_output()']]] },
    io_steami_readPullUpPin: { args: [['PIN', Blockly.Constants.Pins.digital[BOARD_DEFAULT]]], output: 'Boolean' },
    // pin objects of the program: the pin is a value kept in a variable, which the other blocks name
    io_steami_pin: { args: [['PIN', Blockly.Constants.Pins.digital[BOARD_DEFAULT]], ['MODE', ['OUT', 'IN', 'IN_PULL_UP', 'IN_PULL_DOWN']]], output: null },
    io_steami_pinOnOff: { args: [['STATE', ['on', 'off']], STEAMI_PIN_VARIABLE('led')] },
    io_steami_pinWrite: { args: [STEAMI_PIN_VARIABLE('led'), 'VALUE'] },
    io_steami_pinRead: { args: [STEAMI_PIN_VARIABLE('contact')], output: 'Number' },
    // board
    io_steami_getBoardInfo: { args: [['INFO', ['release_name()', 'revision()', 'origin()', 'board_name()']]], output: 'String' },
    io_steami_isV1c: { output: 'Boolean' },
    io_steami_hasFunction: {
        args: [['FUNCTION', ['temperature', 'humidity', 'pressure', 'distance', 'proximity', 'light', 'color', 'gesture', 'accelerometer', 'gyroscope', 'magnetometer', 'compass', 'microphone', 'battery', 'buttons', 'pads', 'usb_file', 'screen']]],
        output: 'Boolean'
    },
    io_steami_scanI2C: { args: [['BUS', ['internal', 'external']]], output: 'Array' },
    io_steami_printInfo: {},
    io_steami_setBoardName: { args: ['NAME:String'] },
    io_steami_exec: { args: ['CODE:String'] },
    // time
    io_steami_getTicksDiff: { args: ['END:Number', 'START:Number'], output: 'Number' },
    // chips of the library (blocks of this editor, with no equivalent on the beta: the chip is a value, not a menu)
    io_steami_startBoard: {},
    io_steami_getChip: { args: [['CHIP', STEAMI_CHIP_OPTIONS.map(chip => [chip, chip])]], output: null },
    io_steami_getStatusValue: { args: [['STATUS', STEAMI_STATUS_OPTIONS.map(status => [status, status])]], output: null },
    io_steami_claimChip: { args: ['CHIP'] },
    io_steami_getClaimStatus: { args: ['CHIP'], output: null }
});
