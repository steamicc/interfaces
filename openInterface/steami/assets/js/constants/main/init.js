//name
const INTERFACE_NAME = "steami";
//code
const DEFAULT_XML_START = {
    "vittascience": '<xml xmlns="https://developers.google.com/blockly/xml"><block type="on_start" id="G[=T#8yqB70`NFgYq}GP" deletable="false" x="0" y="0"></block><block type="forever" id="o[WN]+eeF.OUxGch67@8" x="200" y="0"></block></xml>',
    "scratch": '<xml xmlns="https://developers.google.com/blockly/xml"><block type="scratch_on_start" id="G[=T#8yqB70`NFgYq}GP" deletable="false" x="0" y="0"><next><block type="scratch_forever" id="o[WN]+eeF.OUxGch67@8"></block></next></block></xml>'
};
const DEFAULT_CODE_START = 'from machine import *\nfrom pyb import *\n\nwhile True:\n  pass';
//modes
const MODE_CODE = "code";
const MODE_BLOCKS = "blocks";
const MODE_MIXED = "mixed";
const MODE_CODE_ONLY = "codeOnly";
const MODE_CONSOLE_ONLY = "consoleOnly";
const MODE_SIMU_ONLY = "simuOnly";
//toolbox
const TOOLBOX_STYLE_VITTA = "vittascience";
const TOOLBOX_STYLE_SCRATCH = "scratch";
const TOOLBOX_STYLE_DEFAULT = TOOLBOX_STYLE_VITTA;
//board
const BOARD_STEAMI_V1A = "v1a";
const BOARD_STEAMI_V1B = "v1b";
const BOARD_STEAMI_V1C = "v1c";
const BOARD_SHIELD_GROVE = "shield-grove"
const BOARD_DEFAULT = BOARD_STEAMI_V1C;
//standalone_blocks
const BLOCKS_OUTSIDE_SCOPE = ["on_start", "forever", "scratch_on_start", "procedures_defnoreturn", "procedures_defreturn"];
//example projects (add verified STeaMi project link IDs once published from openInterface/steami/examples/)
const EXAMPLE_PROJECT_LINKS = [];
//adc
const READ_ANALOG_MAX_VALUE = 4095;
const PWM_MAX_DUTY = 255;
//libraries
const LIBRARIES_PATH = {};
//boards
const INTERFACE_BOARDS = {
    [BOARD_STEAMI_V1A]: {
        "id": BOARD_STEAMI_V1A,
        "link": 'STeaMi.svg',
        "name": "STeaMi V1a"
    },
    [BOARD_STEAMI_V1B]: {
        "id": BOARD_STEAMI_V1B,
        "link": 'STeaMi.svg',
        "name": "STeaMi V1b"
    },
    [BOARD_STEAMI_V1C]: {
        "id": BOARD_STEAMI_V1C,
        "link": 'STeaMi.svg',
        "name": "STeaMi V1c"
    }
};
//simulator
const SIMULATOR_DEFAULT_BOARD = INTERFACE_BOARDS[BOARD_DEFAULT];
const SIMULATOR_DEFAULT_ROBOT = 'Alphabot';
//firmware
const STEAMI_FIRMWARE_VERSION = "v0.75.10";
const STEAMI_FIRMWARE_FILE = "steami-micropython-firmware-v0.75.10.bin";
//serial
const SERIAL_OPTIONS = {
    chunkSizes: {
        write: {
            'default': 0.125 // KiB (reduced compared to default STM32)
        },
        readingDelayPerKiB: {
            'default': 150 // ms (increased compared to default STM32)
        }
    },
    boardsFilter: [
        { usbVendorId: 0xd28, usbProductId: 0x204 }, // STeaMi
    ]
};
