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
                ["Up", "UP_BUTTON"],
                ["Down", "DOWN_BUTTON"],
                ["Left", "LEFT_BUTTON"],
                ["Right", "RIGHT_BUTTON"]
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
    },

    {
        "type": "io_steami_buttonPressed",
        "message0": "%{BKY_IO_STEAMI_BUTTONPRESSED_TITLE}",
        "style": "io_blocks",
        "tooltip": "%{BKY_IO_STEAMI_BUTTONPRESSED_TOOLTIP}",
        "extensions": [
            "block_init_helpurl"
        ],
        "args0": [
            {
                "type": "field_dropdown",
                "name": "BUTTON",
                "options": [
                    [
                        "%{BKY_STEAMI_BUTTON_A}",
                        "A"
                    ],
                    [
                        "%{BKY_STEAMI_BUTTON_B}",
                        "B"
                    ],
                    [
                        "%{BKY_STEAMI_BUTTON_MENU}",
                        "MENU"
                    ],
                    [
                        "%{BKY_STEAMI_BUTTON_UP}",
                        "UP"
                    ],
                    [
                        "%{BKY_STEAMI_BUTTON_DOWN}",
                        "DOWN"
                    ],
                    [
                        "%{BKY_STEAMI_BUTTON_LEFT}",
                        "LEFT"
                    ],
                    [
                        "%{BKY_STEAMI_BUTTON_RIGHT}",
                        "RIGHT"
                    ]
                ]
            }
        ],
        "inputsInline": true,
        "output": "Boolean"
    },
    {
        "type": "io_steami_buttonWasPressed",
        "message0": "%{BKY_IO_STEAMI_BUTTONWASPRESSED_TITLE}",
        "style": "io_blocks",
        "tooltip": "%{BKY_IO_STEAMI_BUTTONWASPRESSED_TOOLTIP}",
        "extensions": [
            "block_init_helpurl"
        ],
        "args0": [
            {
                "type": "field_dropdown",
                "name": "BUTTON",
                "options": [
                    [
                        "%{BKY_STEAMI_BUTTON_A}",
                        "A"
                    ],
                    [
                        "%{BKY_STEAMI_BUTTON_B}",
                        "B"
                    ],
                    [
                        "%{BKY_STEAMI_BUTTON_MENU}",
                        "MENU"
                    ],
                    [
                        "%{BKY_STEAMI_BUTTON_UP}",
                        "UP"
                    ],
                    [
                        "%{BKY_STEAMI_BUTTON_DOWN}",
                        "DOWN"
                    ],
                    [
                        "%{BKY_STEAMI_BUTTON_LEFT}",
                        "LEFT"
                    ],
                    [
                        "%{BKY_STEAMI_BUTTON_RIGHT}",
                        "RIGHT"
                    ]
                ]
            }
        ],
        "inputsInline": true,
        "output": "Boolean"
    },
    {
        "type": "io_steami_waitForButton",
        "message0": "%{BKY_IO_STEAMI_WAITFORBUTTON_TITLE}",
        "style": "io_blocks",
        "tooltip": "%{BKY_IO_STEAMI_WAITFORBUTTON_TOOLTIP}",
        "extensions": [
            "block_init_helpurl"
        ],
        "output": "String"
    },
    {
        "type": "io_steami_tone",
        "message0": "%{BKY_IO_STEAMI_TONE_TITLE}",
        "style": "io_blocks",
        "tooltip": "%{BKY_IO_STEAMI_TONE_TOOLTIP}",
        "extensions": [
            "block_init_helpurl"
        ],
        "args0": [
            {
                "type": "input_value",
                "name": "FREQ",
                "check": "Number"
            },
            {
                "type": "input_value",
                "name": "DURATION",
                "check": "Number"
            }
        ],
        "inputsInline": true,
        "previousStatement": null,
        "nextStatement": null
    },
    {
        "type": "io_steami_noTone",
        "message0": "%{BKY_IO_STEAMI_NOTONE_TITLE}",
        "style": "io_blocks",
        "tooltip": "%{BKY_IO_STEAMI_NOTONE_TOOLTIP}",
        "extensions": [
            "block_init_helpurl"
        ],
        "previousStatement": null,
        "nextStatement": null
    },
    {
        "type": "io_steami_ticksDiff",
        "message0": "%{BKY_IO_STEAMI_TICKS_DIFF_TITLE}",
        "tooltip": "%{BKY_IO_STEAMI_TICKS_DIFF_TOOLTIP}",
        "args0": [
            {
                "type": "input_value",
                "name": "END",
                "check": "Number"
            },
            {
                "type": "input_value",
                "name": "START",
                "check": "Number"
            }
        ],
        "style": "io_blocks",
        "inputsInline": true,
        "output": "Number"
    },
    {
        "type": "io_steami_release",
        "message0": "%{BKY_IO_STEAMI_RELEASE_TITLE}",
        "style": "io_blocks",
        "tooltip": "%{BKY_IO_STEAMI_RELEASE_TOOLTIP}",
        "extensions": [
            "block_init_helpurl"
        ],
        "output": "String"
    },

    {
        "type": "io_steami_padInput",
        "message0": "%{BKY_IO_STEAMI_PADINPUT_TITLE}",
        "tooltip": "%{BKY_IO_STEAMI_PADINPUT_TOOLTIP}",
        "style": "io_blocks",
        "args0": [
            {
                "type": "field_dropdown",
                "name": "PAD",
                "options": [
                    [
                        "P24",
                        "PAD_P24"
                    ],
                    [
                        "P25",
                        "PAD_P25"
                    ],
                    [
                        "P28",
                        "PAD_P28"
                    ],
                    [
                        "P29",
                        "PAD_P29"
                    ]
                ]
            },
            {
                "type": "field_dropdown",
                "name": "PULLUP",
                "options": [
                    [
                        "%{BKY_STEAMI_PAD_PULLUP}",
                        "True"
                    ],
                    [
                        "%{BKY_STEAMI_PAD_FLOATING}",
                        "False"
                    ]
                ]
            }
        ],
        "inputsInline": true,
        "previousStatement": null,
        "nextStatement": null
    },
    {
        "type": "io_steami_padOutput",
        "message0": "%{BKY_IO_STEAMI_PADOUTPUT_TITLE}",
        "tooltip": "%{BKY_IO_STEAMI_PADOUTPUT_TOOLTIP}",
        "style": "io_blocks",
        "args0": [
            {
                "type": "field_dropdown",
                "name": "PAD",
                "options": [
                    [
                        "P24",
                        "PAD_P24"
                    ],
                    [
                        "P25",
                        "PAD_P25"
                    ],
                    [
                        "P28",
                        "PAD_P28"
                    ],
                    [
                        "P29",
                        "PAD_P29"
                    ]
                ]
            }
        ],
        "inputsInline": true,
        "previousStatement": null,
        "nextStatement": null
    },
    {
        "type": "io_steami_padRead",
        "message0": "%{BKY_IO_STEAMI_PADREAD_TITLE}",
        "tooltip": "%{BKY_IO_STEAMI_PADREAD_TOOLTIP}",
        "style": "io_blocks",
        "args0": [
            {
                "type": "field_dropdown",
                "name": "PAD",
                "options": [
                    [
                        "P24",
                        "PAD_P24"
                    ],
                    [
                        "P25",
                        "PAD_P25"
                    ],
                    [
                        "P28",
                        "PAD_P28"
                    ],
                    [
                        "P29",
                        "PAD_P29"
                    ]
                ]
            }
        ],
        "inputsInline": true,
        "output": "Number"
    },
    {
        "type": "io_steami_padWrite",
        "message0": "%{BKY_IO_STEAMI_PADWRITE_TITLE}",
        "tooltip": "%{BKY_IO_STEAMI_PADWRITE_TOOLTIP}",
        "style": "io_blocks",
        "args0": [
            {
                "type": "field_dropdown",
                "name": "PAD",
                "options": [
                    [
                        "P24",
                        "PAD_P24"
                    ],
                    [
                        "P25",
                        "PAD_P25"
                    ],
                    [
                        "P28",
                        "PAD_P28"
                    ],
                    [
                        "P29",
                        "PAD_P29"
                    ]
                ]
            },
            {
                "type": "input_value",
                "name": "VALUE",
                "check": "Number"
            }
        ],
        "inputsInline": true,
        "previousStatement": null,
        "nextStatement": null
    },

    {
        "type": "io_steami_buttonWasReleased",
        "message0": "%{BKY_IO_STEAMI_BUTTONWASRELEASED_TITLE}",
        "args0": [
            {
                "type": "field_dropdown",
                "name": "BUTTON",
                "options": [
                    [
                        "%{BKY_STEAMI_BUTTON_A}",
                        "A"
                    ],
                    [
                        "%{BKY_STEAMI_BUTTON_B}",
                        "B"
                    ],
                    [
                        "%{BKY_STEAMI_BUTTON_MENU}",
                        "MENU"
                    ],
                    [
                        "%{BKY_STEAMI_BUTTON_UP}",
                        "UP"
                    ],
                    [
                        "%{BKY_STEAMI_BUTTON_DOWN}",
                        "DOWN"
                    ],
                    [
                        "%{BKY_STEAMI_BUTTON_LEFT}",
                        "LEFT"
                    ],
                    [
                        "%{BKY_STEAMI_BUTTON_RIGHT}",
                        "RIGHT"
                    ]
                ]
            }
        ],
        "inputsInline": true,
        "style": "io_blocks",
        "tooltip": "%{BKY_IO_STEAMI_BUTTONWASRELEASED_TOOLTIP}",
        "extensions": [
            "block_init_helpurl"
        ],
        "output": "Boolean"
    },
    {
        "type": "io_steami_buttonPressCount",
        "message0": "%{BKY_IO_STEAMI_BUTTONPRESSCOUNT_TITLE}",
        "args0": [
            {
                "type": "field_dropdown",
                "name": "BUTTON",
                "options": [
                    [
                        "%{BKY_STEAMI_BUTTON_A}",
                        "A"
                    ],
                    [
                        "%{BKY_STEAMI_BUTTON_B}",
                        "B"
                    ],
                    [
                        "%{BKY_STEAMI_BUTTON_MENU}",
                        "MENU"
                    ],
                    [
                        "%{BKY_STEAMI_BUTTON_UP}",
                        "UP"
                    ],
                    [
                        "%{BKY_STEAMI_BUTTON_DOWN}",
                        "DOWN"
                    ],
                    [
                        "%{BKY_STEAMI_BUTTON_LEFT}",
                        "LEFT"
                    ],
                    [
                        "%{BKY_STEAMI_BUTTON_RIGHT}",
                        "RIGHT"
                    ]
                ]
            }
        ],
        "inputsInline": true,
        "style": "io_blocks",
        "tooltip": "%{BKY_IO_STEAMI_BUTTONPRESSCOUNT_TOOLTIP}",
        "extensions": [
            "block_init_helpurl"
        ],
        "output": "Number"
    },
    {
        "type": "io_steami_buttonStateDynamic",
        "message0": "%{BKY_IO_STEAMI_BUTTONSTATEDYNAMIC_TITLE}",
        "tooltip": "%{BKY_IO_STEAMI_BUTTONSTATEDYNAMIC_TOOLTIP}",
        "style": "io_blocks",
        "args0": [
            {
                "type": "input_value",
                "name": "BUTTON",
                "check": "String"
            },
            {
                "type": "field_dropdown",
                "name": "METHOD",
                "options": [
                    ["%{BKY_IO_STEAMI_BUTTONSTATEDYNAMIC_IS_PRESSED}", "is_pressed"],
                    ["%{BKY_IO_STEAMI_BUTTONSTATEDYNAMIC_WAS_PRESSED}", "was_pressed"],
                    ["%{BKY_IO_STEAMI_BUTTONSTATEDYNAMIC_WAS_RELEASED}", "was_released"]
                ]
            }
        ],
        "inputsInline": true,
        "output": "Boolean"
    },
    {
        "type": "io_steami_buttonPressCountDynamic",
        "message0": "%{BKY_IO_STEAMI_BUTTONPRESSCOUNTDYNAMIC_TITLE}",
        "tooltip": "%{BKY_IO_STEAMI_BUTTONPRESSCOUNT_TOOLTIP}",
        "style": "io_blocks",
        "args0": [
            {
                "type": "input_value",
                "name": "BUTTON",
                "check": "String"
            }
        ],
        "inputsInline": true,
        "output": "Number"
    },
    {
        "type": "io_steami_hasFunction",
        "message0": "%{BKY_IO_STEAMI_HASFUNCTION_TITLE}",
        "args0": [
            {
                "type": "field_dropdown",
                "name": "FUNCTION",
                "options": [
                    [
                        "%{BKY_STEAMI_FUNCTION_TEMPERATURE}",
                        "TEMPERATURE"
                    ],
                    [
                        "%{BKY_STEAMI_FUNCTION_HUMIDITY}",
                        "HUMIDITY"
                    ],
                    [
                        "%{BKY_STEAMI_FUNCTION_PRESSURE}",
                        "PRESSURE"
                    ],
                    [
                        "%{BKY_STEAMI_FUNCTION_DISTANCE}",
                        "DISTANCE"
                    ],
                    [
                        "%{BKY_STEAMI_FUNCTION_PROXIMITY}",
                        "PROXIMITY"
                    ],
                    [
                        "%{BKY_STEAMI_FUNCTION_ACCELEROMETER}",
                        "ACCELEROMETER"
                    ],
                    [
                        "%{BKY_STEAMI_FUNCTION_GYROSCOPE}",
                        "GYROSCOPE"
                    ],
                    [
                        "%{BKY_STEAMI_FUNCTION_MAGNETOMETER}",
                        "MAGNETOMETER"
                    ],
                    [
                        "%{BKY_STEAMI_FUNCTION_COMPASS}",
                        "COMPASS"
                    ],
                    [
                        "%{BKY_STEAMI_FUNCTION_LIGHT}",
                        "LIGHT"
                    ],
                    [
                        "%{BKY_STEAMI_FUNCTION_COLOR}",
                        "COLOR"
                    ],
                    [
                        "%{BKY_STEAMI_FUNCTION_GESTURE}",
                        "GESTURE"
                    ],
                    [
                        "%{BKY_STEAMI_FUNCTION_BATTERY}",
                        "BATTERY"
                    ],
                    [
                        "%{BKY_STEAMI_FUNCTION_BUTTONS}",
                        "BUTTONS"
                    ],
                    [
                        "%{BKY_STEAMI_FUNCTION_PADS}",
                        "PADS"
                    ],
                    [
                        "%{BKY_STEAMI_FUNCTION_USB_FILE}",
                        "USB_FILE"
                    ],
                    [
                        "%{BKY_STEAMI_FUNCTION_SCREEN}",
                        "SCREEN"
                    ],
                    [
                        "%{BKY_STEAMI_FUNCTION_MICROPHONE}",
                        "MICROPHONE"
                    ]
                ]
            }
        ],
        "inputsInline": true,
        "style": "io_blocks",
        "tooltip": "%{BKY_IO_STEAMI_HASFUNCTION_TOOLTIP}",
        "extensions": [
            "block_init_helpurl"
        ],
        "output": "Boolean"
    }
]); // END JSON EXTRACT (Do not delete this comment.)
