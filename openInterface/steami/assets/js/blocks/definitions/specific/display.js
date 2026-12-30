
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
const STEAMI_UNITS = [['UNIT', ['GRID', 'PIXELS']], 'GRID'];
const STEAMI_FACE_SIZES = ['COMPACT', [['%{BKY_STEAMI_BIG}', 'False'], ['%{BKY_STEAMI_SMALL}', 'True']]];

// settings shared by several blocks, with their usual values
const STEAMI_WHITE = ['COLOR:Colour', '#ffffff'];
const STEAMI_LIGHT = ['COLOR:Colour', '#bbbbbb', '#ffffff'];
const STEAMI_TEXT_SCALES = [['x1', '1'], ['x2', '2'], ['x3', '3'], ['x4', '4']];
const STEAMI_TEXT_SCALE = [['SCALE', STEAMI_TEXT_SCALES], '1'];

// Coordinates and sizes: 128x128 like the blocks above, whatever the screen of the board
Blockly.Constants.defineSteamiBlocks('display_blocks', {
    // widgets. The usual colours: the one of the library, and white, the one of the toolbox
    display_steami_showTitle: { args: ['TEXT'], options: [['COLOR:Colour', '#999999', '#ffffff']] },
    display_steami_showSubtitle: { args: ['TEXT'], options: [['COLOR:Colour', '#666666', '#ffffff']] },
    display_steami_showValue: { args: ['VALUE', 'UNIT:String'], options: [['LABEL:String', ''], [['AT', ['CENTER', 'N', 'S', 'E', 'W']], 'CENTER'], STEAMI_WHITE] },
    display_steami_showGauge: { args: ['VALUE:Number', 'MIN:Number', 'MAX:Number'], options: [STEAMI_LIGHT] },
    display_steami_showBar: { args: ['VALUE:Number', 'MAX:Number'], options: [['OFFSET:Number', '0'], STEAMI_LIGHT] },
    display_steami_showGraph: { args: ['LIST', 'MIN:Number', 'MAX:Number'], options: [STEAMI_LIGHT] },
    display_steami_showMenu: { args: ['LIST', 'SELECTED:Number'], options: [STEAMI_WHITE] },
    display_steami_showCompass: { args: ['HEADING:Number'], options: [STEAMI_LIGHT] },
    display_steami_showWatch: { args: ['HOURS:Number', 'MINUTES:Number', 'SECONDS:Number'], options: [STEAMI_LIGHT] },
    display_steami_showFace: { args: [['FACE', STEAMI_API.faces]], options: [[STEAMI_FACE_SIZES, 'False'], ['COLOR:Colour', '#ffff00']] },
    // text
    display_steami_addTextAt: { args: ['TEXT'], options: [[['AT', ['CENTER', 'N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']], 'CENTER'], STEAMI_TEXT_SCALE, STEAMI_WHITE] },
    display_steami_addColorText: { args: ['TEXT', 'X:Number', 'Y:Number'], options: [STEAMI_TEXT_SCALE, STEAMI_WHITE] },
    display_steami_scrollText: { args: ['TEXT'], options: [['DELAY:Number', '80'], STEAMI_WHITE] },
    // shapes
    display_steami_setPixelColor: { args: ['X:Number', 'Y:Number', 'COLOR:Colour'], options: [STEAMI_UNITS] },
    display_steami_drawLine: { args: ['XA:Number', 'YA:Number', 'XB:Number', 'YB:Number', 'COLOR:Colour'], options: [STEAMI_UNITS] },
    display_steami_drawCircle: { args: [['FILL', ['OUTLINE', 'FILLED']], 'X:Number', 'Y:Number', 'R:Number', 'COLOR:Colour'], options: [STEAMI_UNITS] },
    display_steami_drawRectangle: { args: [['FILL', ['OUTLINE', 'FILLED']], 'X:Number', 'Y:Number', 'W:Number', 'H:Number', 'COLOR:Colour'], options: [STEAMI_UNITS] },
    display_steami_drawTriangle: { args: [['FILL', ['OUTLINE', 'FILLED']], 'XA:Number', 'YA:Number', 'XB:Number', 'YB:Number', 'XC:Number', 'YC:Number', 'COLOR:Colour'], options: [STEAMI_UNITS] },
    display_steami_drawArc: { args: ['X:Number', 'Y:Number', 'R:Number', 'START:Number', 'SWEEP:Number', 'WIDTH:Number', 'COLOR:Colour'], options: [STEAMI_UNITS] },
    // screen
    display_steami_fillScreen: { args: ['COLOR:Colour'] },
    display_steami_refreshScreen: {},
    // RGB LED of the board: colour from a menu (display_steami_getLedColor) or a variable
    display_steami_controlLed: { args: [['STATE', ['on', 'off', 'toggle']], 'LED:String'] },
    display_steami_turnOffLeds: {},
    display_steami_getLedColor: { args: [['LED', Object.keys(STEAMI_API.classes.Led.attributes)]], output: 'String' },
    display_steami_getColorRGB: { args: ['R:Number', 'G:Number', 'B:Number'], output: 'Colour' },
    display_steami_getScreenInfo: { args: [['INFO', ['width', 'height', 'radius', 'max_chars', 'center[0]', 'center[1]']]], output: 'Number' },
    display_steami_getCenter: { output: 'Array' },
    display_steami_getTextWidth: { args: ['TEXT', ['SCALE', STEAMI_TEXT_SCALES]], output: 'Number' },
    display_steami_getTextHeight: { args: [['SCALE', STEAMI_TEXT_SCALES]], output: 'Number' },
    display_steami_convertToPixels: { args: ['VALUE:Number'], output: 'Number' },
    display_steami_addPixelText: { args: ['TEXT', 'X:Number', 'Y:Number'], options: [STEAMI_WHITE] },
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
        }
    ],
    message1: '%{BKY_DISPLAY_STEAMI_SHOWCUSTOMFACE_OPTIONS}',
    args1: [
        { type: 'field_grid_dropdown', name: STEAMI_FACE_SIZES[0], options: STEAMI_FACE_SIZES[1] },
        { type: 'input_value', name: 'COLOR', check: 'Colour' }
    ],
    inputsInline: true,
    previousStatement: null,
    nextStatement: null,
    style: 'display_blocks',
    tooltip: '%{BKY_DISPLAY_STEAMI_SHOWCUSTOMFACE_TOOLTIP}',
    extensions: ['block_init_helpurl', 'steami_folded_options']
}]);
Blockly.Constants.foldSteamiOptions('display_steami_showCustomFace', [[STEAMI_FACE_SIZES, 'False'], ['COLOR:Colour', '#ffff00']]);
