/**
 * @fileoverview Projects saved with the STeaMi interface of steami.cc: its blocks become the ones of this interface when
 * the project is loaded (see ProjectsCleaner.js, CodeManager.loadBlocks).
 */

const STEAMI_PROJECT_COLOURS = {
    WHITE: '#ffffff', LIGHT: '#bbbbbb', GRAY: '#999999', DARK: '#666666', BLACK: '#000000',
    RED: '#ff5555', GREEN: '#77ff77', BLUE: '#5555ff', YELLOW: '#ffff55'
};

/**
 * Blocks of this editor (steamicc/interfaces) with no equivalent on the beta: they stay, renamed in the style of the beta
 * (a verb in camelCase). Projects saved with their previous type are opened with the new one; their fields and inputs
 * keep their names. Same entries as the ones of STEAMI_PROJECT_BLOCKS: previous type -> function returning the block.
 */
const OUR_BLOCKS_RENAMED = Object.fromEntries(Object.entries({
    communication_steami_fileWrite: 'communication_steami_writeFile',
    communication_steami_withOpen: 'communication_steami_openFile',
    display_steami_faceCustom: 'display_steami_showFaceFromValue',
    io_steami_boardBegin: 'io_steami_startBoard',
    io_steami_boardClaim: 'io_steami_claimChip',
    io_steami_boardClaimStatus: 'io_steami_getClaimStatus',
    io_steami_chip: 'io_steami_getChip',
    io_steami_status: 'io_steami_getStatusValue'
}).map(([type, renamed]) => [type, () => ({ type: renamed })]));

/**
 * Block of steami.cc -> function(fields) returning its block here:
 *  - type;
 *  - rename: new names of its fields and inputs (the others keep their name);
 *  - fields: its fields, in place of the ones of the project;
 *  - inputs: blocks of its empty inputs: [type, field, value], or the name of a colour;
 *  - refresh: the screen is refreshed right after the block (a display_steami_refreshScreen block follows it).
 */
const STEAMI_PROJECT_BLOCKS = (() => {
    const number = (value) => ['math_number', 'NUM', value];
    const filled = (value) => ({ FILL: value === 'TRUE' || value === 'True' ? 'FILLED' : 'OUTLINE' });
    const led = (STATE) => ({ COLOR }) => COLOR === 'ALL'
        ? { type: 'display_steami_turnOffLeds', fields: {} }
        : { type: 'display_steami_controlLed', fields: { STATE }, inputs: { LED: ['display_steami_getLedColor', 'LED', COLOR] } };
    const dynamicLed = (STATE) => () => ({ type: 'display_steami_controlLed', rename: { COLOR: 'LED' }, fields: { STATE } });
    const button = (STATE) => ({ BUTTON }) => ({ type: 'io_steami_getButtonState', fields: { SWITCH: BUTTON, STATE } });
    const pad = (type, rename, MODE) => ({ PAD }) => ({ type, rename, fields: { PAD: PAD.replace('PAD_', ''), ...(MODE && { MODE }) } });
    const boardInfo = (INFO) => () => ({ type: 'io_steami_getBoardInfo', fields: { INFO } });
    const axis = (type, kind) => ({ DATA_TYPE }) => ['x', 'y', 'z'].includes(DATA_TYPE)
        ? { type, fields: { DATA_TYPE: kind + 'xyz'.indexOf(DATA_TYPE) } }
        : { type: 'sensors_steami_getStrength', fields: { SENSOR: kind ? 'Accelerometer' : 'Magnetometer' } };
    const calibrate = (type, sensor) => ({ SENSOR = sensor, SAVE }) => ({ type, fields: { SENSOR, SAVE }, inputs: { SECONDS: number(12) } });
    const simple = (type, rename, inputs, fields) => () => ({ type, rename, inputs, fields });
    const coordinates = { RADIUS: 'R', WIDTH: 'W', HEIGHT: 'H', X0: 'XA', Y0: 'YA', X1: 'XB', Y1: 'YB', X2: 'XC', Y2: 'YC' };

    return {
        // screen
        // the first blocks showed the screen at once, the ones of the beta do not: the screen is refreshed after them
        display_steami_addOledText: (fields, inputs) => inputs.COLOR && { type: 'display_steami_addColorText', fields: { SCALE: '1' }, refresh: true },
        display_steami_drawOledLine: (fields, inputs) => inputs.COLOR && { type: 'display_steami_drawLine', refresh: true },
        display_steami_circle: ({ FILL }) => ({ type: 'display_steami_drawCircle', rename: coordinates, fields: filled(FILL), inputs: { COLOR: 'WHITE' } }),
        display_steami_rectangle: ({ FILL }) => ({ type: 'display_steami_drawRectangle', rename: coordinates, fields: filled(FILL), inputs: { COLOR: 'WHITE' } }),
        display_steami_triangle: ({ FILL }) => ({ type: 'display_steami_drawTriangle', rename: coordinates, fields: filled(FILL), inputs: { COLOR: 'WHITE' } }),
        display_steami_arc: simple('display_steami_drawArc', { RADIUS: 'R' }, { COLOR: 'WHITE' }),
        display_steami_show: simple('display_steami_refreshScreen'),
        display_steami_center: simple('display_steami_getCenter'),
        display_steami_title: simple('display_steami_showTitle', {}, { COLOR: 'GRAY' }),
        display_steami_subtitle: simple('display_steami_showSubtitle', {}, { COLOR: 'DARK' }),
        display_steami_scroll: simple('display_steami_scrollText', {}, { DELAY: number(80), COLOR: 'WHITE' }),
        // the projects of before the position have none: the centre
        display_steami_value: ({ AT = 'CENTER' }) => ({ type: 'display_steami_showValue', fields: { AT }, inputs: { COLOR: 'WHITE' } }),
        display_steami_gauge: simple('display_steami_showGauge', {}, { COLOR: 'LIGHT' }),
        display_steami_bar: simple('display_steami_showBar', {}, { OFFSET: number(0), COLOR: 'LIGHT' }),
        display_steami_graph: simple('display_steami_showGraph', { DATA: 'LIST' }, { COLOR: 'LIGHT' }),
        // the items are counted from 1 in the project, from 0 here
        display_steami_menu: () => ({ type: 'display_steami_showMenu', rename: { ITEMS: 'LIST' }, inputs: { COLOR: 'WHITE' }, minusOne: 'SELECTED' }),
        display_steami_compass: simple('display_steami_showCompass', {}, { COLOR: 'LIGHT' }),
        display_steami_watch: simple('display_steami_showWatch', {}, { COLOR: 'LIGHT' }),
        display_steami_face: ({ EXPRESSION, SIZE }) => ({ type: 'display_steami_showFace', fields: { FACE: EXPRESSION, COMPACT: SIZE }, inputs: { COLOR: ['colour_picker', 'COLOUR', '#ffff00'] } }),
        display_steami_textAt: ({ AT }) => ({ type: 'display_steami_addTextAt', fields: { AT, SCALE: '1' }, inputs: { COLOR: 'WHITE' } }),
        display_steami_textPixels: simple('display_steami_addPixelText', {}, { COLOR: 'WHITE' }),
        display_steami_textHeight: (fields, inputs) => ({ type: 'display_steami_getTextHeight', fields: { SCALE: inputs.SCALE || '1' } }),
        display_steami_textWidth: (fields, inputs) => ({ type: 'display_steami_getTextWidth', fields: { SCALE: inputs.SCALE || '1' } }),
        display_steami_dimension: ({ PROP }) => ({ type: 'display_steami_getScreenInfo', fields: { INFO: PROP } }),
        display_steami_toPixels: simple('display_steami_convertToPixels'),
        display_steami_screenColor: ({ COLOR }) => ({ type: 'colour_picker', fields: { COLOUR: STEAMI_PROJECT_COLOURS[COLOR] } }),
        display_steami_screenColorRgb: simple('display_steami_getColorRGB'),
        // RGB LED
        display_steami_ledOn: led('on'),
        display_steami_ledOff: led('off'),
        display_steami_ledToggle: led('toggle'),
        display_steami_ledOnDynamic: dynamicLed('on'),
        display_steami_ledOffDynamic: dynamicLed('off'),
        display_steami_ledToggleDynamic: dynamicLed('toggle'),
        display_steami_ledColor: ({ COLOR }) => ({ type: 'display_steami_getLedColor', fields: { LED: COLOR } }),
        // buttons, pads, buzzer and board
        io_steami_buttonPressed: button('is_pressed'),
        io_steami_buttonWasPressed: button('was_pressed'),
        io_steami_buttonWasReleased: button('was_released'),
        io_steami_buttonPressCount: ({ BUTTON }) => ({ type: 'io_steami_getPresses', fields: { SWITCH: BUTTON } }),
        io_steami_waitForButton: simple('io_steami_getPressedButton'),
        io_steami_padInput: (fields) => pad('io_steami_setPadMode', {}, fields.PULLUP === 'False' ? 'set_input(False)' : 'set_input()')(fields),
        io_steami_padOutput: pad('io_steami_setPadMode', {}, 'set_output()'),
        io_steami_padRead: pad('io_steami_readPad'),
        io_steami_padWrite: pad('io_steami_writePad', { VALUE: 'STATE' }),
        io_steami_readDigitalPinPullUp: simple('io_steami_readPullUpPin'),
        io_steami_tone: simple('actuators_steami_tone', { FREQ: 'FREQUENCY' }),
        io_steami_noTone: simple('actuators_steami_noTone'),
        io_steami_release: boardInfo('release_name()'),
        io_steami_boardRevision: boardInfo('revision()'),
        io_steami_boardOrigin: boardInfo('origin()'),
        io_steami_boardName: boardInfo('board_name()'),
        io_steami_boardIsV1c: simple('io_steami_isV1c'),
        io_steami_hasFunction: ({ FUNCTION }) => ({ type: 'io_steami_hasFunction', fields: { FUNCTION: FUNCTION.toLowerCase() } }),
        io_steami_i2cScan: ({ BUS }) => ({ type: 'io_steami_scanI2C', fields: { BUS: BUS === 'INT' ? 'internal' : 'external' } }),
        io_steami_calibrationStored: simple('sensors_steami_isCalibrationStored'),
        io_steami_handleBegin: ({ HANDLE }) => ({ type: 'sensors_steami_startSensor', fields: { SENSOR: HANDLE } }),
        io_steami_handleBeginStatus: ({ HANDLE }) => ({ type: 'sensors_steami_isAvailable', fields: { SENSOR: HANDLE } }),
        io_steami_handleInfo: ({ HANDLE, INFO }) => ({ type: 'sensors_steami_getSensorInfo', fields: { SENSOR: HANDLE, INFO } }),
        io_steami_ticksDiff: simple('io_steami_getTicksDiff'),
        io_steami_buttonStateDynamic: ({ METHOD }) => ({ type: 'io_steami_getButtonStateFromValue', fields: { STATE: METHOD } }),
        io_steami_buttonPressCountDynamic: simple('io_steami_getPressesFromValue'),
        // sensors
        sensors_steami_distance: simple('sensors_steami_vl53l1x_read'),
        sensors_steami_temperature: simple('sensors_steami_getHumidityData', {}, {}, { DATA_TYPE: '1' }),
        sensors_steami_humidity: simple('sensors_steami_getHumidityData', {}, {}, { DATA_TYPE: '0' }),
        sensors_steami_pressure: ({ DATA_TYPE }) => DATA_TYPE === 'altitude'
            ? { type: 'sensors_steami_getAltitude', fields: {}, inputs: { SEA_LEVEL: number(1013.25) } }
            : { type: 'sensors_steami_getPressureData', fields: { DATA_TYPE: '0' } },
        sensors_steami_battery: ({ DATA_TYPE }) => {
            const data = { percent: 'state_of_charge', current: 'current_average', capacity: 'capacity_remaining', full_capacity: 'capacity_full' }[DATA_TYPE];
            return data ? { type: 'sensors_steami_bq27441_readData', fields: { DATA_TYPE: data } } : { type: 'sensors_steami_getBatteryData', fields: { METHOD: DATA_TYPE } };
        },
        sensors_steami_batteryCharging: simple('sensors_steami_isCharging'),
        sensors_steami_microphoneBuffer: simple('sensors_steami_createSampleBuffer'),
        sensors_steami_microphoneReadInto: simple('sensors_steami_readSamplesInto'),
        sensors_steami_acceleration: axis('sensors_steami_ism330dl_readData', 'acceleration_g-'),
        sensors_steami_rotation: axis('sensors_steami_ism330dl_readData', 'gyroscope_dps-'),
        sensors_steami_magneticField: axis('sensors_steami_lis2mdl_readData', ''),
        sensors_steami_axes: simple('sensors_steami_getAxes'),
        sensors_steami_shaken: simple('sensors_steami_isShaken', {}, { THRESHOLD: number(2) }),
        sensors_steami_falling: simple('sensors_steami_isFalling', {}, { THRESHOLD: number(0.3) }),
        sensors_steami_orientation: simple('sensors_steami_getOrientation'),
        sensors_steami_compassHeading: simple('sensors_steami_getHeading', {}, {}, { METHOD: 'heading' }),
        sensors_steami_compassHeadingTilt: simple('sensors_steami_getHeading', {}, {}, { METHOD: 'heading_tilt_compensated' }),
        sensors_steami_compassDirection: simple('sensors_steami_getDirection'),
        sensors_steami_compassCalibrate: calibrate('sensors_steami_calibrate', 'Compass'),
        sensors_steami_magnetometerCalibrate: calibrate('sensors_steami_calibrate', 'Magnetometer'),
        sensors_steami_calibrateDuration: calibrate('sensors_steami_calibrate'),
        sensors_steami_compassCalibrationOk: calibrate('sensors_steami_getCalibrationResult', 'Compass'),
        sensors_steami_magnetometerCalibrationOk: calibrate('sensors_steami_getCalibrationResult', 'Magnetometer'),
        sensors_steami_light: simple('sensors_steami_apds9960_readData', {}, {}, { DATA_TYPE: 'ambientLight' }),
        sensors_steami_proximity: simple('sensors_steami_apds9960_readData', {}, {}, { DATA_TYPE: 'proximity' }),
        sensors_steami_color: simple('sensors_steami_getColor', { DATA_TYPE: 'METHOD' }),
        sensors_steami_colorRgb: simple('sensors_steami_getColorRGB'),
        // the gestures are in capital letters, in the project as in the code of this editor
        sensors_steami_gesture: simple('sensors_steami_apds9960_readData', {}, {}, { DATA_TYPE: 'gesture' }),
        sensors_steami_gestureTimeout: simple('sensors_steami_waitForGesture'),
        sensors_steami_microphoneLevel: simple('sensors_steami_getSoundLevel', {}, {}, { METHOD: 'read' }),
        sensors_steami_microphonePeak: simple('sensors_steami_getSoundLevel', {}, {}, { METHOD: 'peak' }),
        sensors_steami_microphoneLoud: simple('sensors_steami_isLoud', {}, { THRESHOLD: number(70) }),
        sensors_steami_microphoneLoudThreshold: simple('sensors_steami_isLoud'),
        sensors_steami_microphoneFrequency: simple('sensors_steami_getFrequency', { MIN_DB: 'MIN' }, { MIN: number(50) }),
        sensors_steami_microphoneWindow: simple('sensors_steami_setMicrophoneWindow', { MS: 'DURATION' }, { DURATION: number(200) }),
        sensors_steami_microphoneReady: simple('sensors_steami_isMicrophoneReady'),
        sensors_steami_dewPoint: simple('sensors_steami_getDewPoint'),
        // radio, Bluetooth and USB drive
        communication_steami_radio_config: simple('communication_steami_radioConfig'),
        communication_steami_radio_sendString: simple('communication_steami_radioSendString', { STR: 'TEXT' }),
        communication_steami_radio_sendNumber: simple('communication_steami_radioSendNumber', { N: 'NUMBER' }),
        communication_steami_radio_sendValue: simple('communication_steami_radioSendValue'),
        communication_steami_radio_onStringReceived: simple('communication_steami_onRadioDataReceived'),
        communication_steami_radio_onNumberReceived: simple('communication_steami_onRadioNumberReceived'),
        communication_steami_radio_onValueReceived: simple('communication_steami_onRadioValueReceived'),
        communication_steami_radio_showActivity: simple('communication_steami_radioShowActivity', {}, {}, { STATE: 'True' }),
        communication_steami_radio_advertise: simple('communication_steami_bleAdvertise'),
        communication_steami_radio_interval: simple('communication_steami_bleSetInterval', { MS: 'INTERVAL' }),
        communication_steami_radio_stopAdvertising: simple('communication_steami_bleStopAdvertising'),
        communication_steami_radio_listen: ({ STATE }) => ({ type: 'communication_steami_bleListen', fields: { STATE: STATE === 'STOP' ? 'False' : 'True' } }),
        communication_steami_radio_scan: simple('communication_steami_bleScanFor', { MS: 'DURATION' }),
        communication_steami_radio_received: simple('communication_steami_bleIsReceived'),
        communication_steami_radio_value: simple('communication_steami_bleGetValue'),
        communication_steami_radio_rssi: simple('communication_steami_bleGetRssi'),
        communication_steami_radio_devices: simple('communication_steami_bleGetDevices'),
        communication_steami_radio_name: simple('communication_steami_bleGetName'),
        communication_steami_thermometer: simple('communication_steami_bleSendTemperature'),
        communication_steami_usb_name: simple('communication_steami_usbSetName'),
        communication_steami_usb_nameOk: simple('communication_steami_usbGetNameResult'),
        communication_steami_usb_write: simple('communication_steami_usbWrite'),
        communication_steami_usb_clear: simple('communication_steami_usbClear'),
        communication_steami_usb_clearOk: simple('communication_steami_usbGetClearResult'),
        communication_steami_usb_isEmpty: simple('communication_steami_usbIsEmpty'),
        // text and math
        communication_steami_keyFromText: simple('text_steami_getKeyFromText'),
        text_steami_ord: simple('text_steami_getCharacterCode', { CHAR: 'TEXT' }),
        math_steami_intDivide: simple('math_steami_quotient', { A: 'DIVIDEND', B: 'DIVISOR' }),
        // blocks of this interface renamed after the beta of December 2026: named after the chips of the V1a and V1b
        sensors_steami_wsen_hids_readData: simple('sensors_steami_getHumidityData'),
        sensors_steami_wsen_pads_readData: simple('sensors_steami_getPressureData'),
        // blocks of this editor that the beta does not have
        ...OUR_BLOCKS_RENAMED
    };
})();

ProjectsCleaner.DB.steami = {
    targets: ['steami'],
    handler: function (xmlStr) {
        if (!/_steami_/.test(xmlStr)) return xmlStr;
        const xmlDoc = ProjectsCleaner.init(xmlStr);
        const create = (tagName, attributes, ...children) => {
            const element = xmlDoc.createElementNS(xmlDoc.documentElement.namespaceURI, tagName);
            for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
            element.append(...children);
            return element;
        };
        const getChildren = (block, tagName) => [...block.children].filter((child) => child.tagName === tagName);
        const createField = (name, value) => create('field', { name }, String(value));

        // the inner blocks first: the block around may look at them
        for (const block of [...xmlDoc.querySelectorAll('block[type*="_steami_"], shadow[type*="_steami_"]')].reverse()) {
            const type = block.getAttribute('type');
            const fields = Object.fromEntries(getChildren(block, 'field').map((field) => [field.getAttribute('name'), field.textContent]));
            const inputs = Object.fromEntries(getChildren(block, 'value').map((value) => [value.getAttribute('name'), value.querySelector('field')?.textContent ?? '']));
            // screen and USB drive: started by their blocks, the block goes and the blocks after it stay
            if (type === 'io_steami_handleBegin' && ['Screen', 'UsbFile'].includes(fields.HANDLE)) {
                const [next] = getChildren(block, 'next');
                const following = next?.firstElementChild;
                if (following) {
                    for (const name of ['x', 'y']) if (block.hasAttribute(name)) following.setAttribute(name, block.getAttribute(name));
                    block.replaceWith(following);
                } else {
                    // a statement alone, or the last one: its <next> in the block before goes too
                    (block.parentElement.tagName === 'next' ? block.parentElement : block).remove();
                }
                continue;
            }
            const change = STEAMI_PROJECT_BLOCKS[type]?.(fields, inputs);
            if (!change) {
                if (Blockly.Blocks[type]) continue;
                // block without equivalent: the rest of the project is still loaded
                console.warn(`Block ${type} is not available.`);
                const isValue = block.parentElement.tagName === 'value';
                for (const child of [...block.children]) if (child.tagName !== 'next') child.remove();
                block.setAttribute('type', isValue ? 'untranslatable_expression' : 'untranslatable_block');
                block.prepend(createField('CODE', isValue ? 'None' : `# ${type}`));
                continue;
            }
            block.setAttribute('type', change.type);
            if (change.fields) {
                for (const field of getChildren(block, 'field')) field.remove();
                for (const [name, value] of Object.entries(change.fields)) block.prepend(createField(name, value));
            }
            for (const child of [...getChildren(block, 'field'), ...getChildren(block, 'value')]) {
                const name = change.rename?.[child.getAttribute('name')];
                if (name) child.setAttribute('name', name);
            }
            const getInput = (name) => getChildren(block, 'value').find((value) => value.getAttribute('name') === name);
            // a field here, an input in the project
            for (const name of Object.keys(change.fields ?? {})) getInput(name)?.remove();
            for (const [name, content] of Object.entries(change.inputs ?? {})) {
                if (getInput(name)) continue;
                const [inputType, field, value] = typeof content === 'string' ? ['colour_picker', 'COLOUR', STEAMI_PROJECT_COLOURS[content]] : content;
                block.prepend(create('value', { name }, create('shadow', { type: inputType }, createField(field, value))));
            }
            if (change.minusOne && getInput(change.minusOne)) {
                const input = getInput(change.minusOne);
                const [content] = [...input.children].reverse();
                if (content.getAttribute('type') === 'math_number') {
                    const field = content.querySelector('field');
                    field.textContent = Number(field.textContent) - 1;
                } else {
                    input.replaceChildren(create('block', { type: 'math_arithmetic' }, createField('OP', 'MINUS'), create('value', { name: 'A' }, content),
                        create('value', { name: 'B' }, create('shadow', { type: 'math_number' }, createField('NUM', 1)))));
                }
            }
            if (change.refresh) {
                const [next] = getChildren(block, 'next');
                block.append(create('next', {}, create('block', { type: 'display_steami_refreshScreen' }, ...(next ? [next] : []))));
            }
            if (change.upperCase || change.variable) {
                const parent = change.upperCase
                    ? create('block', { type: 'text_changeCase' }, createField('CASE', 'UPPERCASE'), create('value', { name: 'TEXT' }))
                    : create('block', { type: 'variables_set' }, createField('VAR', change.variable), create('value', { name: 'VALUE' }));
                const next = getChildren(block, 'next');
                block.replaceWith(parent);
                parent.querySelector('value').append(block);
                parent.append(...next);
            }
        }
        return ProjectsCleaner.returnXml(xmlDoc);
    }
};
