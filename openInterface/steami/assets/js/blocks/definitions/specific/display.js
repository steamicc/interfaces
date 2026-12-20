
/**
 * @fileoverview STeaMi display blocks
 */

Blockly.defineBlocksWithJsonArray([ // BEGIN JSON EXTRACT

    /* Start external screens blocks */

    // BLOCK STEAMI - OLED ADD TEXT
    {
        "type": "display_steami_addOledText",
        "message0": "%{BKY_DISPLAY_STEAMI_OLED_ADDTEXT_TITLE}",
        "args0": [{
            "type": "input_value",
            "name": "TEXT"
        }, {
            "type": "input_value",
            "name": "X",
            "check": "Number"
        }, {
            "type": "input_value",
            "name": "Y",
            "check": "Number"
        }],
        "inputsInline": true,
        "previousStatement": null,
        "nextStatement": null,
        "style": "display_blocks",
        "tooltip": "%{BKY_DISPLAY_STEAMI_OLED_ADDTEXT_TOOLTIP}",
        "extensions": [
            "block_init_helpurl"
        ]
    },

    // BLOCK STEAMI OLED - SET PIXEL
    {
        "type": "display_steami_setOledPixel",
        "message0": "%{BKY_DISPLAY_STEAMI_OLED_SETPIXEL_TITLE}",
        "args0": [{
            "type": "input_value",
            "name": "X",
            "check": "Number"
        }, {
            "type": "input_value",
            "name": "Y",
            "check": "Number"
        }, {
            "type": "input_value",
            "name": "STATE",
            "check": "Boolean"
        }],
        "inputsInline": true,
        "previousStatement": null,
        "nextStatement": null,
        "style": "display_blocks",
        "tooltip": "%{BKY_DISPLAY_STEAMI_OLED_SETPIXEL_TOOLTIP}",
        "extensions": [
            "block_init_helpurl"
        ]
    },

    // BLOCK STEAMI OLED - DRAW LINE
    {
        "type": "display_steami_drawOledLine",
        "message0": "%{BKY_DISPLAY_STEAMI_OLED_DRAWLINE_TITLE}",
        "args0": [{
            "type": "input_value",
            "name": "XA",
            "check": "Number"
        }, {
            "type": "input_value",
            "name": "YA",
            "check": "Number"
        }, {
            "type": "input_value",
            "name": "XB",
            "check": "Number"
        }, {
            "type": "input_value",
            "name": "YB",
            "check": "Number"
        }],
        "previousStatement": null,
        "nextStatement": null,
        "style": "display_blocks",
        "tooltip": "%{BKY_DISPLAY_STEAMI_OLED_DRAWLINE_TOOLTIP}",
        "extensions": [
            "block_init_helpurl"
        ]
    },

    // BLOCK STEAMI OLED - SHOW ICON
    {
        "type": "display_steami_showOledIcon",
        "message0": "%{BKY_DISPLAY_STEAMI_OLED_DRAWICON_TITLE}",
        "args0": [{
            "type": "field_grid_dropdown",
            "name": "ICON",
            "options": Blockly.Constants.Utils.BlockOptions.getOledIcons()
        }, {
            "type": "input_value",
            "name": "X",
            "check": "Number"
        }, {
            "type": "input_value",
            "name": "Y",
            "check": "Number"
        }],
        "inputsInline": true,
        "previousStatement": null,
        "nextStatement": null,
        "style": "display_blocks",
        "tooltip": "%{BKY_DISPLAY_STEAMI_OLED_DRAWICON_TOOLTIP}",
        "extensions": [
            "block_init_helpurl"
        ]
    },

    // BLOCK OLED SET BACKGROUND
    {
        "type": "display_steami_setOledBackground",
        "message0": "%{BKY_DISPLAY_STEAMI_OLED_SETBACKGROUND_TITLE}",
        "args0": [{
            "type": "field_grid_dropdown",
            "name": "BACKGROUND",
            "options": [
                ["%{BKY_DISPLAY_STEAMI_OLED_WHITE}", "1"],
                ["%{BKY_DISPLAY_STEAMI_OLED_BLACK}", "0"]
            ]
        }],
        "previousStatement": null,
        "nextStatement": null,
        "style": "display_blocks",
        "tooltip": "%{BKY_DISPLAY_STEAMI_OLED_SETBACKGROUND_TOOLTIP}",
        "extensions": [
            "block_init_helpurl"
        ]
    },

    // BLOCK STEAMI OLED - CLEAR DISPLAY
    {
        "type": "display_steami_clearOledScreen",
        "message0": "%{BKY_DISPLAY_STEAMI_OLED_CLEARSCREEN_TITLE}",
        "inputsInline": true,
        "previousStatement": null,
        "nextStatement": null,
        "style": "display_blocks",
        "tooltip": "%{BKY_DISPLAY_STEAMI_OLED_CLEARSCREEN_TOOLTIP}",
        "extensions": [
            "block_init_helpurl"
        ]
    },

]); // END JSON EXTRACT (Do not delete this comment.)

// positions and sizes on a grid of 128 x 128 scaled to the screen, or in pixels of the screen (ex: from its centre and its radius)
const STEAMI_UNITS = ['UNIT', ['GRID', 'PIXELS']];
const STEAMI_FACE_SIZES = ['COMPACT', [['%{BKY_STEAMI_BIG}', 'False'], ['%{BKY_STEAMI_SMALL}', 'True']]];

// Coordinates and sizes: 128x128 like the blocks above, whatever the screen of the board
Blockly.Constants.defineSteamiBlocks('display_blocks', {
    // widgets
    display_steami_showTitle: { args: ['TEXT', 'COLOR:Colour'] },
    display_steami_showSubtitle: { args: ['TEXT', 'COLOR:Colour'] },
    display_steami_showValue: { args: ['VALUE', 'UNIT:String', 'LABEL:String', ['AT', ['CENTER', 'N', 'S', 'E', 'W']], 'COLOR:Colour'] },
    display_steami_showGauge: { args: ['VALUE:Number', 'MIN:Number', 'MAX:Number', 'COLOR:Colour'] },
    display_steami_showBar: { args: ['VALUE:Number', 'MAX:Number', 'OFFSET:Number', 'COLOR:Colour'] },
    display_steami_showGraph: { args: ['LIST', 'MIN:Number', 'MAX:Number', 'COLOR:Colour'] },
    display_steami_showMenu: { args: ['LIST', 'SELECTED:Number', 'COLOR:Colour'] },
    display_steami_showCompass: { args: ['HEADING:Number', 'COLOR:Colour'] },
    display_steami_showWatch: { args: ['HOURS:Number', 'MINUTES:Number', 'SECONDS:Number', 'COLOR:Colour'] },
    display_steami_showFace: { args: [['FACE', ['happy', 'sad', 'surprised', 'sleeping', 'angry', 'love', 'skull']], STEAMI_FACE_SIZES, 'COLOR:Colour'] },
    // text
    display_steami_addTextAt: { args: ['TEXT', ['AT', ['CENTER', 'N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']], ['SCALE', [['x1', '1'], ['x2', '2'], ['x3', '3']]], 'COLOR:Colour'] },
    display_steami_addColorText: { args: ['TEXT', 'X:Number', 'Y:Number', ['SCALE', [['x1', '1'], ['x2', '2'], ['x3', '3']]], 'COLOR:Colour'] },
    display_steami_scrollText: { args: ['TEXT', 'DELAY:Number', 'COLOR:Colour'] },
    // shapes
    display_steami_setPixelColor: { args: ['X:Number', 'Y:Number', 'COLOR:Colour', STEAMI_UNITS] },
    display_steami_drawLine: { args: ['XA:Number', 'YA:Number', 'XB:Number', 'YB:Number', 'COLOR:Colour', STEAMI_UNITS] },
    display_steami_drawCircle: { args: [['FILL', ['OUTLINE', 'FILLED']], 'X:Number', 'Y:Number', 'R:Number', 'COLOR:Colour', STEAMI_UNITS] },
    display_steami_drawRectangle: { args: [['FILL', ['OUTLINE', 'FILLED']], 'X:Number', 'Y:Number', 'W:Number', 'H:Number', 'COLOR:Colour', STEAMI_UNITS] },
    display_steami_drawTriangle: { args: [['FILL', ['OUTLINE', 'FILLED']], 'XA:Number', 'YA:Number', 'XB:Number', 'YB:Number', 'XC:Number', 'YC:Number', 'COLOR:Colour', STEAMI_UNITS] },
    display_steami_drawArc: { args: ['X:Number', 'Y:Number', 'R:Number', 'START:Number', 'SWEEP:Number', 'WIDTH:Number', 'COLOR:Colour', STEAMI_UNITS] },
    // screen
    display_steami_fillScreen: { args: ['COLOR:Colour'] },
    display_steami_refreshScreen: {},
    // RGB LED of the board: colour from a menu (display_steami_getLedColor) or a variable
    display_steami_controlLed: { args: [['STATE', ['on', 'off', 'toggle']], 'LED:String'] },
    display_steami_turnOffLeds: {},
    display_steami_getLedColor: { args: [['LED', ['RED', 'GREEN', 'BLUE']]], output: 'String' },
    display_steami_getColorRGB: { args: ['R:Number', 'G:Number', 'B:Number'], output: 'Colour' },
    display_steami_getScreenInfo: { args: [['INFO', ['width', 'height', 'radius', 'max_chars', 'center[0]', 'center[1]']]], output: 'Number' },
    display_steami_getCenter: { output: 'Array' },
    display_steami_getTextWidth: { args: ['TEXT', ['SCALE', [['x1', '1'], ['x2', '2'], ['x3', '3']]]], output: 'Number' },
    display_steami_getTextHeight: { args: [['SCALE', [['x1', '1'], ['x2', '2'], ['x3', '3']]]], output: 'Number' },
    display_steami_convertToPixels: { args: ['VALUE:Number'], output: 'Number' },
    display_steami_addPixelText: { args: ['TEXT', 'X:Number', 'Y:Number', 'COLOR:Colour'] },
    // face given by a value: a name of the menu, or the 8 rows of a drawing (block of this editor, with no equivalent on the beta)
    display_steami_showFaceFromValue: { args: ['EXPRESSION', 'COMPACT:Boolean'] }
});

// Face of 8x8 pixels (default: a smile)
Blockly.defineBlocksWithJsonArray([{
    type: 'display_steami_showCustomFace',
    message0: '%{BKY_DISPLAY_STEAMI_SHOWCUSTOMFACE_TITLE}',
    args0: [
        {
            type: 'field_pixel_art', name: 'PIXELS', width: 8, height: 8, palette: ['ffffff'],
            value: [...'0000000000100100001001000000000000000000010000100011110000000000'].map(pixel => pixel === '1' ? 'ffffff' : '').join()
        },
        { type: 'field_grid_dropdown', name: STEAMI_FACE_SIZES[0], options: STEAMI_FACE_SIZES[1] },
        { type: 'input_value', name: 'COLOR', check: 'Colour' }
    ],
    inputsInline: true,
    previousStatement: null,
    nextStatement: null,
    style: 'display_blocks',
    tooltip: '%{BKY_DISPLAY_STEAMI_SHOWCUSTOMFACE_TOOLTIP}',
    extensions: ['block_init_helpurl']
}]);
