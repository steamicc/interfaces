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
 * Optional settings of the blocks (colour, size, position...), as in MakeCode: a block shows them only when one of them
 * has another value than the usual ones, or when the « + » button is pressed. Nothing is saved: a project and its Python
 * are the same whether the settings are shown or not.
 * Type of the block -> name of the field or of the input -> usual values.
 */
const STEAMI_FOLDED_OPTIONS = {};

/**
 * @param {string} type - type of the block
 * @param {Array} options - [arg, usual values...], arg as in defineSteamiBlocks
 */
Blockly.Constants.foldSteamiOptions = function (type, options) {
  STEAMI_FOLDED_OPTIONS[type] = Object.fromEntries(options.map(([arg, ...values]) =>
    [Array.isArray(arg) ? arg[0] : (arg.name || arg).split(':')[0], values]));
};

Blockly.Extensions.register('steami_folded_options', function () {
  const block = this;
  const usual = STEAMI_FOLDED_OPTIONS[block.type];
  Blockly.Constants.Utils.INIT_BUTTONS_ADD_AND_REMOVE.call(block);

  const isOption = input => input.name in usual || input.fieldRow.some(field => field.name in usual);
  // An empty input keeps the value of the library. A block that is not a plain value is a choice of the program.
  const hasUsualValue = name => {
    if (block.getField(name)) return usual[name].includes(String(block.getFieldValue(name)));
    const value = block.getInputTargetBlock(name);
    if (!value) return true;
    const field = { colour_picker: 'COLOUR', math_number: 'NUM', text: 'TEXT' }[value.type];
    return Boolean(field) && usual[name].includes(String(value.getFieldValue(field)).toLowerCase());
  };

  // null until the block is shown: its fields and its values are not loaded yet
  let folded = null;
  const button = new Blockly.FieldImage(block.ADD_IMAGE_DATAURI, block.buttonSize, block.buttonSize, '+', () => {
    folded = !folded;
    update();
  });
  block.appendDummyInput('STEAMI_OPTIONS').appendField(button, 'MORE');

  const update = () => {
    if (block.isCollapsed()) return;
    folded ??= Object.keys(usual).every(hasUsualValue);
    for (const input of block.inputList) {
      if (isOption(input)) input.setVisible(!folded);
    }
    button.setValue(folded ? block.ADD_IMAGE_DATAURI : block.REMOVE_IMAGE_DATAURI);
    button.setAlt(folded ? '+' : '-');
    if (block.rendered) block.queueRender();
  };

  // A block without a screen (conversion, generation) has no initSvg and keeps all its inputs visible.
  if (!block.initSvg) return;
  const { initSvg, setCollapsed } = block;
  block.initSvg = function () {
    update();
    initSvg.call(block);
  };
  // Blockly shows every input of the block again when it opens it.
  block.setCollapsed = function (collapsed) {
    setCollapsed.call(block, collapsed);
    if (!collapsed && folded !== null) update();
  };
});

/**
 * Defines the blocks of the steami library from a compact table. Messages of a block: <TYPE>_TITLE and <TYPE>_TOOLTIP.
 * @param {string} style - style of the blocks (ex: "display_blocks")
 * @param {Object} blocks - type of the block -> { args, output, body }:
 *  - args: "NAME" or "NAME:Check" (value input), [name, options] (dropdown: an option is [label, value], or a value
 *    whose label is the message STEAMI_<VALUE>), or a JSON definition;
 *  - output: check of the value returned (null: any type). No output: statement block;
 *  - body: true when the block contains instructions (input DO);
 *  - options: optional settings, folded while they keep one of their usual values (see STEAMI_FOLDED_OPTIONS):
 *    [arg as above, usual values...]. Their message is <TYPE>_OPTIONS.
 */
Blockly.Constants.defineSteamiBlocks = function (style, blocks) {
  Blockly.defineBlocksWithJsonArray(Object.entries(blocks).map(([type, { args = [], options = [], output, body, extensions = [] }]) => {
    const key = type.toUpperCase();
    const definitions = list => list.map(arg => {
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
      });
    if (options.length) Blockly.Constants.foldSteamiOptions(type, options);
    return {
      type,
      message0: `%{BKY_${key}_TITLE}`,
      args0: definitions(args),
      ...(options.length && { message1: `%{BKY_${key}_OPTIONS}`, args1: definitions(options.map(([arg]) => arg)) }),
      ...(body && { message1: '%1', args1: [{ type: 'input_statement', name: 'DO' }] }),
      inputsInline: true,
      ...(output === undefined ? { previousStatement: null, nextStatement: null } : { output }),
      style,
      tooltip: `%{BKY_${key}_TOOLTIP}`,
      extensions: ['block_init_helpurl', ...(options.length ? ['steami_folded_options'] : []), ...extensions]
    };
  }));
};
