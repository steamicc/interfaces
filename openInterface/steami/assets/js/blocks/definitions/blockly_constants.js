Blockly.Constants.PRINT_START_N = 0;

Blockly.Constants.LOOP_TYPES = [
  'forever',
  'scratch_forever',
  'controls_repeat',
  'controls_forEach',
  'loops_steami_forEachValues',
  'controls_for',
  'controls_whileUntil'
];

// Constants object for board pins
Blockly.Constants.Pins = Object.create(null);

Blockly.Constants.Pins.digital = {
  [BOARD_DEFAULT]: [
    ["P0", "'P0'"],
    ["P1", "'P1'"],
    ["P2", "'P2'"],
    ["P3", "'P3'"],
    ["P4", "'P4'"],
    ["P5", "'P5'"],
    ["P6", "'P6'"],
    ["P7", "'P7'"],
    ["P8", "'P8'"],
    ["P9", "'P9'"],
    ["P10", "'P10'"],
    ["P11", "'P11'"],
    ["P12", "'P12'"],
    ["P13", "'P13'"],
    ["P14", "'P14'"],
    ["P15", "'P15'"],
    ["P16", "'P16'"]
  ]
};

Blockly.Constants.Pins.PWM = {
  [BOARD_DEFAULT]: [
    ["P7", "'P7'"],
    ["P10", "'P10'"],
    ["P11", "'P11'"]
  ]
};

// Timer and channel of the PWM pins (STM32WB55: P7 = PA9, P10 = PA6, P11 = PA8, see
// https://wiki.steami.cc/docs/hardware/pin-mapping/edge-connector and the STM32WB55 alternate functions)
Blockly.Constants.Pins.PWM_TIMERS = {
  "'P7'": 'TIM1_CH2',
  "'P10'": 'TIM16_CH1',
  "'P11'": 'TIM1_CH1'
};

Blockly.Constants.Pins.analog_read = {
  [BOARD_DEFAULT]: [
    ["P0", "'P0'"],
    ["P1", "'P1'"],
    ["P2", "'P2'"],
    ["P3", "'P3'"],
    ["P4", "'P4'"],
    ["P10", "'P10'"]
  ]
};

// UART 2 is the USB console of the STeaMi: initialising it cuts the upload and the serial monitor
Blockly.Constants.Pins.UART = {
  [BOARD_DEFAULT]: [
    ["1", "1"]
  ]
};

// Same pins on every version of the board
for (const pins of [Blockly.Constants.Pins.digital, Blockly.Constants.Pins.PWM, Blockly.Constants.Pins.analog_read, Blockly.Constants.Pins.UART]) {
  for (const boardId of Object.keys(INTERFACE_BOARDS)) pins[boardId] = pins[BOARD_DEFAULT];
}

/**
 * Defines the blocks of the steami library from a compact table. Messages of a block: <TYPE>_TITLE and <TYPE>_TOOLTIP.
 * @param {string} style - style of the blocks (ex: "display_blocks")
 * @param {Object} blocks - type of the block -> { args, output, body }:
 *  - args: "NAME" or "NAME:Check" (value input), [name, options] (dropdown: an option is [label, value], or a value
 *    whose label is the message STEAMI_<VALUE>), or a JSON definition;
 *  - output: check of the value returned (null: any type). No output: statement block;
 *  - body: true when the block contains instructions (input DO).
 */
Blockly.Constants.defineSteamiBlocks = function (style, blocks) {
  Blockly.defineBlocksWithJsonArray(Object.entries(blocks).map(([type, { args = [], output, body, extensions = [] }]) => {
    const key = type.toUpperCase();
    return {
      type,
      message0: `%{BKY_${key}_TITLE}`,
      args0: args.map(arg => {
        if (typeof arg === 'string') {
          const [name, check] = arg.split(':');
          return { type: 'input_value', name, ...(check && { check }) };
        }
        if (!Array.isArray(arg)) return arg;
        const [name, options] = arg;
        return {
          type: 'field_grid_dropdown',
          name,
          options: options.map(option => Array.isArray(option) ? option : [`%{BKY_STEAMI_${option.toUpperCase().replace(/\W/g, '_')}}`, option])
        };
      }),
      ...(body && { message1: '%1', args1: [{ type: 'input_statement', name: 'DO' }] }),
      inputsInline: true,
      ...(output === undefined ? { previousStatement: null, nextStatement: null } : { output }),
      style,
      tooltip: `%{BKY_${key}_TOOLTIP}`,
      extensions: ['block_init_helpurl', ...extensions]
    };
  }));
};
