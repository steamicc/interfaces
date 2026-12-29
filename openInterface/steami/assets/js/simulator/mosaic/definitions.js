Simulator.Mosaic.BOARD_HEADER =
    `<object id="board-viewer" type="image/svg+xml" role="img" aria-labelledby="title-board"></object>
<canvas class="canvas-steami-screen" width="128" height="128"></canvas>`;

const steamiReleaseControl = `<label class="steami-release-control">
    <span id="steami-release-label">STeaMi</span>
    <select id="steami-simulator-release" class="form-select form-select-sm">
        ${STEAMI_BOARD_MODEL.releases.map((release) => `<option>${release}</option>`).join("")}
    </select>
</label>`;

Simulator.Mosaic.steamiRelease = "V1c";
// Whether the simulated release has a chip, by its name in constants/board_model.js
Simulator.Mosaic.hasSteamiChip = function (chip) {
    return STEAMI_BOARD_MODEL.chips[chip].releases.includes(this.steamiRelease);
};
Simulator.Mosaic.steamiGestures = Object.keys(STEAMI_API.classes.Gesture.attributes);
Simulator.Mosaic.pendingSteamiGesture = "NONE";
Simulator.Mosaic.updateSteamiRelease = function (release) {
    if (release !== this.steamiRelease) this.pendingSteamiGesture = "NONE";
    this.steamiRelease = release;
    document.getElementById("simulator").dataset.steamiRelease = release;
    setSteamiOpticsAvailability();
};

function steamiOpticsUnavailableText() {
    return Blockly.Msg.STEAMI_SIMULATOR_OPTICS_UNAVAILABLE
        || (i18next.language?.startsWith("fr")
            ? "Capteur absent sur cette révision"
            : "Sensor unavailable on this revision");
}

function setSteamiOpticsAvailability() {
    const unavailable = !Simulator.Mosaic.hasSteamiChip("APDS9960");
    $("[id^='steami-optical-'] .ui-slider").each(function () {
        $(this).slider("option", "disabled", unavailable);
        const handle = this.querySelector(".ui-slider-handle");
        if (handle) {
            handle.tabIndex = unavailable ? -1 : 0;
            handle.setAttribute("aria-disabled", String(unavailable));
        }
    });
}

Simulator.Mosaic.takeSteamiGesture = function () {
    const gesture = this.pendingSteamiGesture;
    this.pendingSteamiGesture = "NONE";
    return this.hasSteamiChip("APDS9960") ? gesture : "NONE";
};

Simulator.Mosaic.pin_regex = /P[0-9]{1,2}/;

Simulator.Mosaic.getPinDef = (pin, mod) => {
    return {
        name: pin,
        id: pin
    };
};

Simulator.Mosaic.externalLibraries = {
    // python common libraries
    'src/lib/_framebuf_accel.js': Simulator.PATH_LIB + 'steami/framebuf_accel.js',
    'src/lib/framebuf.py': Simulator.PATH_LIB_COMMON + 'micropython/framebuf.py',
    // js common libraries
    'src/builtin/sys.js': Simulator.PATH_LIB + 'steami/sys.js',
    'src/lib/os.js': Simulator.PATH_LIB + 'steami/os.js',
    'src/lib/uos.js': Simulator.PATH_LIB + 'steami/os.js',
    'src/lib/_steami_os_base.js': Simulator.PATH_LIB_COMMON + 'micropython/os.js',
    'src/lib/time.js': Simulator.PATH_LIB_COMMON + 'micropython/time.js',
    'src/lib/utime.js': Simulator.PATH_LIB_COMMON + 'micropython/time.js',
    'src/lib/neopixel.js': Simulator.PATH_LIB_COMMON + 'micropython/neopixel.js',
    'src/lib/gc.py': Simulator.PATH_LIB + 'steami/gc.py',
    'src/lib/stm.py': Simulator.PATH_LIB + 'steami/stm.py',
    'src/lib/onewire.js': Simulator.PATH_LIB_COMMON + 'micropython/onewire.js',
    'src/lib/dht.js': Simulator.PATH_LIB_COMMON + 'stm32/micropython/dht.js',
    // js specific board libraries
    'src/lib/_steami_gpio.js': Simulator.PATH_LIB + 'steami/gpio.js',
    'src/lib/machine.py': Simulator.PATH_LIB + 'steami/machine.py',
    'src/lib/machine_stm32.js': Simulator.PATH_LIB.replace('steami', 'wb55') + 'micropython/machine.js',
    'src/lib/pyb.py': Simulator.PATH_LIB + 'steami/pyb.py',
    'src/lib/pyb_stm32.js': Simulator.PATH_LIB.replace('steami', 'wb55') + 'micropython/pyb.js',
    'src/lib/bluetooth.js': Simulator.PATH_LIB + 'steami/bluetooth.js',
    'src/lib/ubluetooth.js': Simulator.PATH_LIB + 'steami/bluetooth.js',
    'src/lib/stm32_ble_uart.js': Simulator.PATH_LIB.replace('steami', 'wb55') + 'bluetooth/stm32_ble_uart.js',
    'src/lib/dht.js': Simulator.PATH_LIB_COMMON + 'stm32/micropython/dht.js',
    'src/lib/stm32_donutbot.js': Simulator.PATH_LIB + 'donutbot/stm32_donutbot.js',
    // js grove libraries
    'src/lib/stm32_lcd_i2c.js': Simulator.PATH_LIB_COMMON + 'stm32/grove/stm32_lcd_i2c.js',
    'src/lib/stm32_tm1637.js': Simulator.PATH_LIB_COMMON + 'stm32/grove/stm32_tm1637.js',
    'src/lib/stm32_vl53l0x.js': Simulator.PATH_LIB_COMMON + 'stm32/grove/stm32_vl53l0x.js',
    'src/lib/stm32_dht.js': Simulator.PATH_LIB_COMMON + 'stm32/grove/stm32_dht.js',
    'src/lib/stm32_sgp30.js': Simulator.PATH_LIB_COMMON + 'stm32/grove/stm32_sgp30.js',
    'src/lib/_steami_scd30_base.js': Simulator.PATH_LIB_COMMON + 'stm32/grove/stm32_scd30.js',
    'src/lib/stm32_scd30.py': Simulator.PATH_LIB + 'steami/stm32_scd30.py',
    'src/lib/stm32_hm330x.js': Simulator.PATH_LIB_COMMON + 'stm32/grove/stm32_hm330x.js',
    'src/lib/stm32_bmp280.js': Simulator.PATH_LIB_COMMON + 'stm32/grove/stm32_bmp280.js',
    'src/lib/stm32_gas.js': Simulator.PATH_LIB_COMMON + 'stm32/grove/stm32_gas.js',
    'src/lib/stm32_si1145.js': Simulator.PATH_LIB_COMMON + 'stm32/grove/stm32_si1145.js',
    'src/lib/stm32_chainableLED.js': Simulator.PATH_LIB_COMMON + 'stm32/grove/stm32_chainableLED.js',
    'src/lib/stm32_ssd1306.js': Simulator.PATH_LIB_COMMON + 'stm32/grove/stm32_ssd1306.js',
    'src/lib/stm32_rgb_led_matrix.js': Simulator.PATH_LIB_COMMON + 'stm32/grove/stm32_rgb_led_matrix.js',
    'src/lib/stm32_my9221.js': Simulator.PATH_LIB_COMMON + 'stm32/grove/stm32_my9221.js',
    'src/lib/stm32_driverAT.js': Simulator.PATH_LIB_COMMON + 'stm32/grove/stm32_driverAT.js',
    'src/lib/stm32_LoRa.js': Simulator.PATH_LIB_COMMON + 'stm32/grove/stm32_LoRa.js',
    'src/lib/stm32_ds18x20.js': Simulator.PATH_LIB_COMMON + 'stm32/grove/stm32_ds18x20.js',
    // js HT16K33 libraries
    'src/lib/stm32_ht16k33.js': Simulator.PATH_LIB_COMMON + 'stm32/HT16K33/stm32_ht16k33.js',
    'src/lib/stm32_ht16k33matrix.js': Simulator.PATH_LIB_COMMON + 'stm32/HT16K33/stm32_ht16k33matrix.js',
    // js infrared libraries
    'src/lib/stm32_ir_receiver.js': Simulator.PATH_LIB_COMMON + 'stm32/infrared/stm32_ir_receiver.js',
    'src/lib/stm32_nec.js': Simulator.PATH_LIB_COMMON + 'stm32/infrared/stm32_nec.js',
    // js steami libraries
    'src/lib/array.js': Simulator.PATH_LIB + 'steami/array.js',
    'src/lib/bq27441.py': Simulator.PATH_LIB + 'steami/bq27441.py',
    'src/lib/im34dt05.py': Simulator.PATH_LIB + 'steami/im34dt05.py',
    'src/lib/gc9a01.py': Simulator.PATH_LIB + 'steami/gc9a01.py',
    'src/lib/ism330dl.py': Simulator.PATH_LIB + 'steami/ism330dl.py',
    'src/lib/struct.js': Simulator.PATH_LIB + 'steami/struct.js',
    'src/lib/ustruct.js': Simulator.PATH_LIB + 'steami/struct.js',
    'src/lib/urandom.js': Simulator.PATH_LIB + 'steami/urandom.js',
    'src/lib/micropython.py': Simulator.PATH_LIB + 'steami/micropython.py',
    'src/lib/_steami_config_json.js': Simulator.PATH_LIB + 'steami/steami_config_json.js',
    'src/lib/steami_config.py': Simulator.PATH_LIB + 'steami/steami_config.py',
    'src/lib/steami.js': Simulator.PATH_LIB + 'steami/steami.js',
    'src/lib/steami_screen/__init__.py': Simulator.PATH_LIB + 'steami/steami_screen/__init__.py',
    'src/lib/steami_screen/const.py': Simulator.PATH_LIB + 'steami/steami_screen/const.py',
    'src/lib/steami_screen/colors.py': Simulator.PATH_LIB + 'steami/steami_screen/colors.py',
    'src/lib/steami_screen/device.py': Simulator.PATH_LIB + 'steami/steami_screen/device.py',
    'src/lib/steami_screen/gc9a01.py': Simulator.PATH_LIB + 'steami/steami_screen/gc9a01.py',
    'src/lib/steami_screen/ssd1327.py': Simulator.PATH_LIB + 'steami/steami_screen/ssd1327.py',
    'src/lib/ssd1327.js': Simulator.PATH_LIB + 'steami/ssd1327.js',
    'src/lib/daplink_bridge/__init__.py': Simulator.PATH_LIB + 'steami/daplink_bridge/__init__.py',
    'src/lib/daplink_bridge/const.py': Simulator.PATH_LIB + 'steami/daplink_bridge/const.py',
    'src/lib/daplink_flash.py': Simulator.PATH_LIB + 'steami/daplink_flash.py',
    'src/lib/bme280/__init__.py': Simulator.PATH_LIB + 'steami/bme280/__init__.py',
    'src/lib/bme280/const.py': Simulator.PATH_LIB + 'steami/bme280/const.py',
    'src/lib/bme280/exceptions.py': Simulator.PATH_LIB + 'steami/bme280/exceptions.py',
    'src/lib/wsen_hids.py': Simulator.PATH_LIB + 'steami/wsen_hids.py',
    'src/lib/wsen_pads/__init__.py': Simulator.PATH_LIB + 'steami/wsen_pads/__init__.py',
    'src/lib/wsen_pads/const.py': Simulator.PATH_LIB + 'steami/wsen_pads/const.py',
    'src/lib/wsen_pads/exceptions.py': Simulator.PATH_LIB + 'steami/wsen_pads/exceptions.py',
    'src/lib/lis2mdl/__init__.py': Simulator.PATH_LIB + 'steami/lis2mdl/__init__.py',
    'src/lib/lis2mdl/device.py': Simulator.PATH_LIB + 'steami/lis2mdl/device.py',
    'src/lib/aioble.py': Simulator.PATH_LIB + 'steami/aioble.py',
    'src/lib/asyncio.py': Simulator.PATH_LIB + 'steami/asyncio.py',
    'src/lib/uasyncio.py': Simulator.PATH_LIB + 'steami/uasyncio.py',
    'src/lib/_asyncio_threads.js': Simulator.PATH_LIB + 'steami/_asyncio_threads.js',
    'src/lib/jacdac.py': Simulator.PATH_LIB + 'steami/jacdac.py',
    'src/lib/_jacdac.py': Simulator.PATH_LIB_PY + 'jacdac/jacdac.py',
    'src/lib/jacdac_accelerometer.py': Simulator.PATH_LIB_PY + 'jacdac/jacdac_accelerometer.py',
    'src/lib/jacdac_choose.py': Simulator.PATH_LIB_PY + 'jacdac/jacdac_choose.py',
    'src/lib/jacdac_devices.py': Simulator.PATH_LIB_PY + 'jacdac/jacdac_devices.py',
    'src/lib/jacdac_envsensor.py': Simulator.PATH_LIB_PY + 'jacdac/jacdac_envsensor.py',
    'src/lib/jacdac_haptic.py': Simulator.PATH_LIB_PY + 'jacdac/jacdac_haptic.py',
    'src/lib/jacdac_keycapbutton.py': Simulator.PATH_LIB_PY + 'jacdac/jacdac_keycapbutton.py',
    'src/lib/jacdac_lightsensor.py': Simulator.PATH_LIB_PY + 'jacdac/jacdac_lightsensor.py',
    'src/lib/jacdac_linesensor.py': Simulator.PATH_LIB_PY + 'jacdac/jacdac_linesensor.py',
    'src/lib/jacdac_magnetsensor.py': Simulator.PATH_LIB_PY + 'jacdac/jacdac_magnetsensor.py',
    'src/lib/jacdac_moisturesensor.py': Simulator.PATH_LIB_PY + 'jacdac/jacdac_moisturesensor.py',
    'src/lib/jacdac_phsensor.py': Simulator.PATH_LIB_PY + 'jacdac/jacdac_phsensor.py',
    'src/lib/jacdac_port_stm32wb.py': Simulator.PATH_LIB + 'steami/jacdac_port_stm32wb.py',
    'src/lib/jacdac_powermodule.py': Simulator.PATH_LIB_PY + 'jacdac/jacdac_powermodule.py',
    'src/lib/jacdac_relay.py': Simulator.PATH_LIB_PY + 'jacdac/jacdac_relay.py',
    'src/lib/jacdac_rgbring.py': Simulator.PATH_LIB_PY + 'jacdac/jacdac_rgbring.py',
    'src/lib/jacdac_rgbstrip.py': Simulator.PATH_LIB_PY + 'jacdac/jacdac_rgbstrip.py',
    'src/lib/jacdac_rotarybutton.py': Simulator.PATH_LIB_PY + 'jacdac/jacdac_rotarybutton.py',
    'src/lib/jacdac_sensor.py': Simulator.PATH_LIB_PY + 'jacdac/jacdac_sensor.py',
    'src/lib/jacdac_servo.py': Simulator.PATH_LIB_PY + 'jacdac/jacdac_servo.py',
    'src/lib/jacdac_slider.py': Simulator.PATH_LIB_PY + 'jacdac/jacdac_slider.py',
    'src/lib/jacdac_solarsensor.py': Simulator.PATH_LIB_PY + 'jacdac/jacdac_solarsensor.py',
    'src/lib/jacdac_sonarsensor.py': Simulator.PATH_LIB_PY + 'jacdac/jacdac_sonarsensor.py',
    'src/lib/jacdac_ultrasonicsensor.py': Simulator.PATH_LIB_PY + 'jacdac/jacdac_ultrasonicsensor.py',
    'src/lib/vl53l1x.js': Simulator.PATH_LIB + 'steami/vl53l1x.js',
    'src/lib/mcp23009e/__init__.js': Simulator.PATH_LIB + 'steami/mcp23009e/__init__.js',
    'src/lib/mcp23009e/pin.py': Simulator.PATH_LIB + 'steami/mcp23009e/pin.py',
    'src/lib/mcp23009e/const/__init__.js': Simulator.PATH_LIB + 'steami/mcp23009e/const/__init__.js',
    'src/lib/apds9960/__init__.js': Simulator.PATH_LIB + 'steami/apds9960/__init__.js',
    'src/lib/apds9960/const/__init__.js': Simulator.PATH_LIB + 'steami/apds9960/const/__init__.js',
};

Simulator.Mosaic.addSpecificInitializations = async function () {
    if (!document.getElementById("steami-simulator-release")) {
        document.getElementById("board-container")?.insertAdjacentHTML("afterend", steamiReleaseControl);
    }
    const selector = document.getElementById("steami-simulator-release");
    if (selector) {
        selector.value = Simulator.Mosaic.steamiRelease;
        document.getElementById("steami-release-label").textContent =
            Blockly.Msg.STEAMI_SIMULATOR_BOARD_REVISION
            || (i18next.language?.startsWith("fr") ? "Révision de la carte STeaMi" : "STeaMi board revision");
        selector.onchange = () => Simulator.Mosaic.updateSteamiRelease(selector.value);
    }
    Simulator.Mosaic.updateSteamiRelease(Simulator.Mosaic.steamiRelease);
    await Simulator.waitBoardViewer();
    const board = document.getElementById("board-viewer")?.contentDocument;
    if (!board) return;
    for (const button of board.querySelectorAll("[data-button]")) {
        const name = button.dataset.button;
        const setPressed = (pressed) => {
            button.classList.toggle("is-pressed", pressed);
            const slider = document.getElementById(`steami-${name}-button_slider`);
            if (slider?.classList.contains("ui-slider")) {
                $(slider).slider("value", pressed ? 1 : 0);
            }
        };
        button.onpointerdown = (event) => {
            if (event.button !== 0) return;
            if (event.isTrusted) button.setPointerCapture(event.pointerId);
            setPressed(true);
        };
        button.onpointerup = button.onpointercancel = button.onlostpointercapture = () => setPressed(false);
    }
};

Simulator.Mosaic.addSpecificSkulptFunctions = function () {
    for (const [name, base] of [["KeyboardInterrupt", "BaseException"], ["StopAsyncIteration", "Exception"]]) {
        Sk.builtins[name] ??= Sk.abstr.buildNativeClass(name, {
            constructor: function (...args) {
                Sk.builtin[base].apply(this, args);
            },
            base: Sk.builtin[base]
        });
    }

    // MicroPython has random.getrandbits(), Skulpt does not.
    const randomSource = Sk.builtinFiles.files['src/lib/random.py'];
    const getrandbits = "from urandom import getrandbits";
    if (!randomSource.includes(getrandbits)) {
        Sk.builtinFiles.files['src/lib/random.py'] = `${randomSource}\n${getrandbits}\n`;
    }

    // async and await: see asyncSyntax.js
    const importMain = Sk.importMainWithBody;
    Sk.importMainWithBody = (name, dump, body, suspend) => {
        // The step by step mode stops on the lines of the program, not in these modules: they would be much slower.
        const breakpoints = Sk.breakpoints;
        if (!breakpoints.steami) {
            Sk.breakpoints = (file, ...position) =>
                !/^src\/lib\/(asyncio|aioble|_?jacdac\w*)\.py$/.test(file) && breakpoints(file, ...position);
            Sk.breakpoints.steami = true;
        }
        return importMain(name, dump, SteamiAsyncSyntax.rewrite(body), suspend);
    };
    // The modules that come with a program may use async too. Skulpt takes this function after this call (initSkulpt).
    const builtinRead = Simulator.builtinRead;
    Simulator.builtinRead = (file) => Sk.misceval.chain(
        builtinRead(file),
        (source) => file.endsWith(".py") ? SteamiAsyncSyntax.rewrite(source) : source
    );
    for (const name of ["_async", "_await", "_with", "_for"]) {
        Sk.builtins["_sim" + name] = new Sk.builtin.func((value) => Sk.misceval.chain(
            Sk.importModule("asyncio", false, true),
            (module) => Sk.misceval.callsimOrSuspendArray(module.$d[name], [value])
        ));
    }

    // ultrasonic

    Sk.builtins.grove_getUltrasonicData = function (Pin, data, timeout_us) {
        Sk.builtin.pyCheckArgsLen("grove_getUltrasonicData", arguments.length, 1, 3);
        Sk.builtin.pyCheckType("data", "string", Sk.builtin.checkString(data));
        Sk.builtin.pyCheckType("timeout_us", "integer", Sk.builtin.checkInt(timeout_us));
        const duration = $('#ultrasonic_' + Pin.pin + '_slider_d').slider('option', 'value');
        if (data.v == 'distance') {
            return new Sk.builtin.float_(roundFloat(Simulator.Mosaic.grove.calculs.getDistance(duration), 2));
        } else if (data.v == 'duration') {
            return new Sk.builtin.float_(duration);
        } else {
            throw new Sk.builtin.ValueError("Data option '" + data.v + "' is not valid");
        }
    };
    Sk.builtins.grove_getUltrasonicData.co_varnames = ['pinNumber', 'data', 'timeout_us'];
    Sk.builtins.grove_getUltrasonicData.$defaults = [new Sk.builtin.str('distance'), new Sk.builtin.int_(30000)];

    Sk.builtins.hcsr04_getUltrasonicData = function (trig, echo, data, timeout_us) {
        if (trig !== undefined && echo !== undefined) {
            $("#read-digital_" + echo.pin).hide();
            Sk.builtin.pyCheckArgsLen("hcsr04_getUltrasonicData", arguments.length, 2, 4);
            Sk.builtin.pyCheckType("data", "string", Sk.builtin.checkString(data));
            Sk.builtin.pyCheckType("timeout_us", "integer", Sk.builtin.checkInt(timeout_us));
            const pins = Blockly.Constants.Pins.digital[Blockly.Constants.getSelectedBoard()];
            const id = '#hcsr04_' + trig.pin;
            if (trig.pin == echo.pin) {
                throw new Sk.builtin.AttributeError('[HCSR04] trig and echo cannot be on same pin (' + pins.find(p => p[1] == 'p' + trig.pin)[0] + ')');
            }
            const duration = $(id + '_slider_d').slider('option', 'value');
            if (data.v == 'distance') {
                return new Sk.builtin.float_(roundFloat(Simulator.Mosaic.grove.calculs.getDistance(duration), 2));
            } else if (data.v == 'duration') {
                return new Sk.builtin.float_(roundFloat(duration, 1));
            } else {
                throw new Sk.builtin.ValueError("Data option '" + data.v + "' is not valid");
            }
        } else {
            throw new Sk.builtin.ValueError("Pin '" + trig.pin + "' or '" + echo.pin + "' is not valid");
        }
    };
    Sk.builtins.hcsr04_getUltrasonicData.co_varnames = ['trig', 'echo', 'data', 'timeout_us'];
    Sk.builtins.hcsr04_getUltrasonicData.$defaults = [new Sk.builtin.str('distance'), new Sk.builtin.int_(30000)];

    // pitch

    Sk.builtins.pitch = function (Pin, frequency, duration) {
        const module = Simulator.getModuleByKey('buzzer');
        const stopMusic = function (self) {
            if (self._data.osc) {
                self._data.osc.stop();
                delete self._data.osc;
            }
            Simulator.setAnimator(module, module.id + "_" + Pin.pin, 0);
        };
        const startOscillator = function (self, freq) {
            const volume = self._data.audioCtx.createGain();
            volume.connect(self._data.audioCtx.destination);
            volume.gain.value = self._data.volume;
            self._data.osc = self._data.audioCtx.createOscillator();
            self._data.osc.type = 'sine';
            self._data.osc.frequency.value = freq;
            self._data.osc.connect(volume);
            self._data.osc.start();
        };
        let self = {
            _data: {
                volume: 1,
                audioCtx: null
            }
        };

        if (duration === undefined) {
            duration = 1000;
        } else {
            duration = duration.v;
        }
        return new Sk.misceval.promiseToSuspension(new Promise(async function (resolve) {
            if (!self._data.audioCtx) {
                self._data.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
                Simulator.audioContext = self._data.audioCtx;
            }
            if (self._data.osc) {
                stopMusic(self);
            }
            Simulator.setAnimator(module, module.id + "_" + Pin.pin, frequency.v);

            startOscillator(self, frequency.v);
            if (duration > 0) {
                await sleep_ms(duration + 50);
                stopMusic(self);
                resolve();
            }
            if (Simulator.stop_flag) {
                stopMusic(self);
                resolve();
            }
        }));
    };
};

// STM32
Simulator.Mosaic.groveRegex = {
    // digital readers
    "read-digital": /(?:pyb\.|machine\.)?Pin\(\s*["']P[0-9]{1,2}["']\s*,\s*(?:(?:pyb|machine)\.)?Pin\.IN\b(?!, id=.*)/gi,
    // analog readers
    "read-analog": /(?:(?:machine|pyb)\.)?ADC\(\s*(?:(?:machine\.)?Pin\(\s*)?["']P[0-9]{1,2}["']/gi,
    // digital writers
    "write-digital": /(?:pyb\.|machine\.)?Pin\(\s*["']P[0-9]{1,2}["']\s*,\s*(?:(?:pyb|machine)\.)?Pin\.OUT\b(?!, id=.*)/gi,
    // pwm
    "pwm": /(?:(?:machine\.)?PWM\(\s*(?:machine\.)?Pin\(\s*["']P[0-9]{1,2}["']|(?:pyb\.|machine\.)?Pin\(\s*["']P[0-9]{1,2}["']\s*,\s*(?:(?:pyb|machine)\.)?Pin\.OUT_PP\b)/gi,
    // I2C modules
    "lcdGrove": /(.|)LCD1602\(/gi,
    "oled": /(.|)SSD1306_I2C\(./gi,
    "sgp30": /(.|)SGP30\(/gi,
    "multichannel": /(.|)GAS\(/gi,
    "scd30-co2": /scd30_read\(0\)/gi,
    "scd30-temp": /scd30_read\(1\)/gi,
    "scd30-hum": /scd30_read\(2\)/gi,
    "multichannelV2": /(.|)GAS_GMXXX\(/gi,
    "hm330x": /(.|)HM330X\(/g,
    "bmp280-temp": /bmp280\.temperature\(\)/gi,
    "bmp280-press": /bmp280\.(pressure|altitude)\(\)/gi,
    "bmp280-alt": /bmp280\.(pressure|altitude)\(\)/gi,
    "si1145": /(.|)SI1145\(/gi,
    "vl53l0x": /(.|)VL53L0X\(/gi,
    "LEDMatrix": /(.|)HT16K33Matrix\(/gi,
    "RGBLEDMatrix": /(.|)GroveTwoRGBLedMatrix\(/gi,
    // Pins on module - inputs
    "gps": /Pin\('(P[0-9]{1,2})',( |)(mode=|)(machine.|pyb.|)Pin.IN, id="gps"/gi,
    // Pins on module - outputs
    "openlog": /Pin\('(P[0-9]{1,2})',( |)(mode=|)(machine.|pyb.|)Pin.IN, id="openlog"/gi,
    "RGBLed": /CHAINABLE_LED_COUNT_((A|D|)[0-9]{1,2})( |)=/gi,
    "LoRa": /(from stm32_LoRa)/gi
};


const steamiAnalogInputs = {
    "steami-battery-percent": {
        regex: /\b(?:Battery|BQ27441)\s*\(|\.bq27441\s*\(/, title: () => i18next.t("code.simulator.modules.batteryLevel"),
        unit: "%", min: 0, max: 100, value: 75, step: 1
    },
    "steami-battery-voltage": {
        regex: /\b(?:Battery|BQ27441)\s*\(|\.bq27441\s*\(/, title: () => Blockly.Msg.SENSORS_STEAMI_BATTERY_VOLTAGE,
        unit: "V", min: 3, max: 4.3, value: 3.8, step: 0.01
    },
    "steami-battery-current": {
        regex: /\b(?:Battery|BQ27441)\s*\(|\.bq27441\s*\(/, title: () => Blockly.Msg.SENSORS_STEAMI_BATTERY_CURRENT,
        unit: "mA", min: -500, max: 500, value: -80, step: 1
    },
    "steami-battery-capacity": {
        regex: /\.(?:capacity|capacity_remaining|minutes_left)\s*\(/, title: () => Blockly.Msg.SENSORS_STEAMI_BATTERY_CAPACITY,
        unit: "mAh", min: 0, max: 2000, value: 750, step: 1
    },
    "steami-battery-full-capacity": {
        regex: /\.(?:full_capacity|capacity_full)\s*\(/, title: () => Blockly.Msg.SENSORS_STEAMI_BATTERY_FULL_CAPACITY,
        unit: "mAh", min: 0, max: 2000, value: 1000, step: 1
    },
    "steami-battery-health": {
        regex: /\.(?:health|state_of_health)\s*\(/, title: () => Blockly.Msg.SENSORS_STEAMI_BATTERY_HEALTH,
        unit: "%", min: 0, max: 100, value: 95, step: 1
    },
    "steami-battery-temperature": {
        regex: /\b(?:Battery|BQ27441)\s*\(|\.bq27441\s*\(/, title: () => Blockly.Msg.SENSORS_STEAMI_BATTERY_TEMPERATURE,
        unit: "°C", min: -20, max: 70, value: 24, step: 0.1
    },
    "steami-microphone-level": {
        regex: /\b(?:Microphone|IMP34DT05)\s*\(|\.imp34dt05\s*\(/, title: () => Blockly.Msg.SENSORS_STEAMI_MICROPHONELEVEL_TITLE,
        unit: "dB SPL", min: 30, max: 100, value: 55, step: 1, microphone: true
    },
    "steami-microphone-frequency": {
        regex: /\b(?:Microphone|IMP34DT05)\s*\(|\.imp34dt05\s*\(/, title: () => Blockly.Msg.SENSORS_STEAMI_MICROPHONEFREQUENCY_TITLE,
        unit: "Hz", min: 30, max: 8000, value: 440, step: 1, microphone: true
    }
};

const steamiProximityPattern = /\bProximity\s*\(/;

const steamiOptics = {
    light: {
        regex: /\bLight\s*\(|\.(?:ambient_light|enable_light_sensor)\s*\(/, title: () => Blockly.Msg.SENSORS_STEAMI_LIGHT_TITLE,
        min: 0, max: 65535, value: 500, picture: "Luminosité.png"
    },
    proximity: {
        regex: /\.(?:enable_proximity_sensor|proximity)\s*\(/,
        title: () => Blockly.Msg.SENSORS_STEAMI_PROXIMITY_TITLE
            || (i18next.language?.startsWith("fr") ? "Proximité (APDS-9960)" : "Proximity (APDS-9960)"),
        min: 0, max: 255, value: 0, picture: "Ultrason.png"
    },
    gesture: {
        regex: /\bGesture\s*\(|\.(?:enable_gesture_sensor|is_gesture_available|gesture)\s*\(/, title: () => i18next.t("code.simulator.modules.gesture"),
        min: 0, max: Simulator.Mosaic.steamiGestures.length - 1, value: 0, picture: "Capteur de gestes.png",
        format: (value) => Simulator.Mosaic.steamiGestures[value]
    }
};
for (const channel of ["red", "green", "blue"]) {
    steamiOptics[channel] = {
        regex: /\bColor\s*\(|\.(?:red|green|blue)_light\s*\(/, title: () => Blockly.Msg.SENSORS_STEAMI_COLOR_TITLE
            .replace("%1", Blockly.Msg["SENSORS_STEAMI_COLOR_" + channel.toUpperCase()]),
        min: 0, max: 65535, value: 0, picture: "feu-tricolore.png"
    };
}
for (const [id, input] of Object.entries(steamiOptics)) {
    steamiAnalogInputs["steami-optical-" + id] = {...input, unit: "", step: 1, optical: true};
}

for (const pad of ["P24", "P25", "P28", "P29"]) {
    steamiAnalogInputs["steami-pad-" + pad.toLowerCase()] = {
        regex: new RegExp("\\b(?:Pad\\s*\\(\\s*|MCP23009Pin\\s*\\([^,]+,\\s*)PAD_" + pad + "\\b"),
        title: () => pad, min: 0, max: 1, value: 1, step: 1, unit: "", picture: "Bouton.png"
    };
}

const steamiAxes = ["x", "y", "z"];
for (const {id, label, regex, unit, min, max, step, defaults, picture} of [
    {
        id: "acceleration", label: "accelerometer", regex: /\b(?:Accelerometer|ISM330DL)\s*\(|\.(?:ism330dl|heading_tilt_compensated)\s*\(/,
        unit: "g", min: -8, max: 8, step: 0.1, defaults: [0, 0, -1], picture: "Accélerateur.png"
    },
    {
        id: "rotation", label: "gyroscope", regex: /\b(?:Gyroscope|ISM330DL)\s*\(|\.ism330dl\s*\(/,
        unit: "°/s", min: -500, max: 500, step: 1, defaults: [0, 0, 0], picture: "gyroscope.png"
    },
    {
        id: "magnetic-field", label: "magneticField", regex: /\b(?:Magnetometer|Compass|LIS2MDL)\s*\(|\.lis2mdl\s*\(/,
        unit: "µT", min: -100, max: 100, step: 1, defaults: [0, 40, 0], picture: "Champ-magnetique.png"
    }
]) {
    for (const [index, axis] of steamiAxes.entries()) {
        steamiAnalogInputs["steami-" + id + "-" + axis] = {
            regex, unit, min, max, step, value: defaults[index], picture,
            title: () => i18next.t("code.simulator.modules." + label) + " · " + axis.toUpperCase()
        };
    }
}

Simulator.Mosaic.specific = {

    extractPin: Object.fromEntries(["read-digital", "write-digital", "read-analog", "pwm"].map(
        kind => [kind, code => code.match(/["'](P[0-9]{1,2})["']/i)?.[1].toUpperCase()]
    )),

    setLed: function (state, name) {
        const board = document.getElementById("board-viewer")?.contentDocument;
        for (const led of board?.querySelectorAll(`[data-led="${name}"]`) || []) {
            led.classList.toggle("is-lit", Boolean(state));
        }
    },

    getSteamiAnalogInput: function (id) {
        return document.getElementById(id) ? Number(Simulator.getSliderValue(id)) : steamiAnalogInputs[id].value;
    },

    onStop: function () {
        Simulator.Mosaic.pendingSteamiGesture = "NONE";
        this.stopSteamiTone?.();
        this.stopSteamiRadio?.();
        this.stopSteamiGpio?.();
        this.stopSteamiTasks?.();
        this.restoreSteamiBuiltins?.();
        // The sliders outlive the run: callbacks of a stopped program must not fire in the next one.
        $(".ui-slider").off(".steamiExpander .steamiButtons");
        // Each run starts from an empty /flash and DAPLink file, as after flashing the board.
        Simulator.fileStorage = {};
        delete Simulator.Mosaic.steamiUsbFile;
        const board = document.getElementById("board-viewer")?.contentDocument;
        for (const led of board?.querySelectorAll("[data-led].is-lit") || []) {
            led.classList.remove("is-lit");
        }
    },

    createSliders: function () {
        for (const [id, {min, max, value, step}] of Object.entries(steamiAnalogInputs)) {
            $("#" + id + "_slider").slider({min, max, value, step});
        }
        setSteamiOpticsAvailability();
        $("#steami-optical-gesture_slider")
            .off("slidechange.steamiGesture")
            .on("slidechange.steamiGesture", (_, ui) => {
                if (Simulator.Mosaic.steamiRelease !== "V1c") {
                    Simulator.Mosaic.pendingSteamiGesture = Simulator.Mosaic.steamiGestures[ui.value];
                }
            });
        // Grove sliders
        $('#vl53l0x_slider').slider({
            min: 50,
            max: 8200,
            value: 500
        });
        $('#vl53l1x_slider').slider({
            // 0 is "no target": the driver gives 0, steami.Distance -1.
            min: 0,
            max: 2500,
            value: 500
        });
        $('#steami-pressure_slider').slider({
            min: 300,
            max: 1100,
            value: 1013.25,
            step: 0.25
        });
        $('#colorSensor_slider_r,' +
            '#colorSensor_slider_g,' +
            '#colorSensor_slider_b').slider({
                min: 0,
                max: 255,
                value: 0
            });
        $('#steami-a-button_slider,' +
            '#steami-b-button_slider,' +
            '#steami-menu-button_slider,' +
            '#steami-up-button_slider,' +
            '#steami-down-button_slider,' +
            '#steami-left-button_slider,' +
            '#steami-right-button_slider').slider({
                min: 0,
                max: 1,
                value: 0
            });

        $('#hts221-temp_slider').slider({
            min: -40,
            max: 120,
            value: 20,
            step: 0.01
        });

        $('#hts221-hum_slider').slider({
            min: 0,
            max: 100,
            value: 50,
            step: 0.01
        });
    },

    calculs: {
        getServoAngle(duty) {
            return (duty / PWM_MAX_DUTY * 100 - 3) * 180 / (12.5 - 3) - 90;
        },
        getServoSpeed(duty) {
            if (duty == 0) {
                return 0;
            }
            return (duty / PWM_MAX_DUTY * 100 - 7.5) * 40;
        }
    },

    definitions: [
        // STM32 modules
        {
            regex: /LED\(3\)|\bPin\(\s*["']LED_BLUE["']|\bLed\s*\(/,
            id: "stm32-led1",
            get title() { return i18next.t('code.simulator.modules.ledBlue') },
            pin: 'STeaMi',
            type: 'output',
            value: 0,
            picture: "LED.png",
            pictureAnimation: "LED-animation.png",
            animate: function (Animator) {
                Animator.led();
                Simulator.Mosaic.specific.setLed(Animator.value, "LED_BLUE");
            }
        },
        {
            regex: /LED\(2\)|\bPin\(\s*["']LED_GREEN["']|\bLed\s*\(/,
            id: "stm32-led2",
            get title() { return i18next.t('code.simulator.modules.ledGreen') },
            pin: 'STeaMi',
            type: 'output',
            value: 0,
            picture: "LED.png",
            pictureAnimation: "LED-animation.png",
            animate: function (Animator) {
                Animator.led();
                Simulator.Mosaic.specific.setLed(Animator.value, "LED_GREEN");
            }
        },
        {
            regex: /LED\(1\)|\bPin\(\s*["']LED_RED["']|\bLed\s*\(/,
            id: "stm32-led3",
            get title() { return i18next.t('code.simulator.modules.ledRed') },
            pin: 'STeaMi',
            type: 'output',
            value: 0,
            picture: "LED.png",
            pictureAnimation: "LED-animation.png",
            animate: function (Animator) {
                Animator.led();
                Simulator.Mosaic.specific.setLed(Animator.value, "LED_RED");
            }
        },
        {
            regex: /.(RTC|datetime)\(/gi,
            id: "rtc",
            get title() { return i18next.t('code.simulator.modules.clock') },
            pin: 'STM32',
            type: 'output',
            value: "",
            picture: null
        },
        {
            regex: /Pin\('(D[0-9]{1,2})',( |)(mode=|)(machine.|pyb.|)Pin.IN,( |)id="bluetooth"/gi,
            id: "bluetooth",
            title: "Bluetooth",
            pin: 'UART',
            codeFlag: 'Bluetooth',
            type: 'output',
            value: "",
            picture: ""
        },
        {
            regex: /\bPin\(\s*["']A_BUTTON["']|\.(?:(?:is_pressed|was_pressed|was_released|get_presses)\s*\(\s*["\x27]A["\x27]|wait_for_press\s*\()/,
            id: "steami-a-button",
            get title() { return i18next.t('code.simulator.modules.buttonName', { name: 'A' }) },
            pin: 'STeaMi',
            type: 'input',
            listeners: [{
                default: "OFF",
                unit: '',
                color: "#1a6da8",
                title: "",
                suffix: ""
            }],
            class: "button",
            picture: "Bouton.png",
            pictureAnimation: "Bouton-animation.png",
            pictureInteraction: "buttonPush",
            animate: function (Animator) {
                Animator.button();
            }
        },
        {
            regex: /\bPin\(\s*["']B_BUTTON["']|\.(?:(?:is_pressed|was_pressed|was_released|get_presses)\s*\(\s*["\x27]B["\x27]|wait_for_press\s*\()/,
            id: "steami-b-button",
            get title() { return i18next.t('code.simulator.modules.buttonName', { name: 'B' }) },
            pin: 'STeaMi',
            type: 'input',
            listeners: [{
                default: "OFF",
                unit: '',
                color: "#1a6da8",
                title: "",
                suffix: ""
            }],
            class: "button",
            picture: "Bouton.png",
            pictureAnimation: "Bouton-animation.png",
            pictureInteraction: "buttonPush",
            animate: function (Animator) {
                Animator.button();
            }
        },
        {
            regex: /\bPin\(\s*["']MENU_BUTTON["']|\.(?:(?:is_pressed|was_pressed|was_released|get_presses)\s*\(\s*["\x27]MENU["\x27]|wait_for_press\s*\()/,
            id: "steami-menu-button",
            get title() { return i18next.t('code.simulator.modules.buttonMenu') },
            pin: 'STeaMi',
            type: 'input',
            listeners: [{
                default: "OFF",
                unit: '',
                color: "#1a6da8",
                title: "",
                suffix: ""
            }],
            class: "button",
            picture: "Bouton.png",
            pictureAnimation: "Bouton-animation.png",
            pictureInteraction: "buttonPush",
            animate: function (Animator) {
                Animator.button();
            }
        },
        {
            regex: /\bMCP23009_BTN_UP\b|readSteamiButton\(\'UP_BUTTON\'\)|\.(?:(?:is_pressed|was_pressed|was_released|get_presses)\s*\(\s*["\x27]UP["\x27]|wait_for_press\s*\()/,
            id: "steami-up-button",
            get title() { return i18next.t('code.simulator.modules.buttonUp') },
            pin: 'STeaMi',
            type: 'input',
            listeners: [{
                default: "OFF",
                unit: '',
                color: "#1a6da8",
                title: "",
                suffix: ""
            }],
            class: "button",
            picture: "Bouton.png",
            pictureAnimation: "Bouton-animation.png",
            pictureInteraction: "buttonPush",
            animate: function (Animator) {
                Animator.button();
            }
        }

        ,
        {
            regex: /\bMCP23009_BTN_DOWN\b|readSteamiButton\(\'DOWN_BUTTON\'\)|\.(?:(?:is_pressed|was_pressed|was_released|get_presses)\s*\(\s*["\x27]DOWN["\x27]|wait_for_press\s*\()/,
            id: "steami-down-button",
            get title() { return i18next.t('code.simulator.modules.buttonDown') },
            pin: 'STeaMi',
            type: 'input',
            listeners: [{
                default: "OFF",
                unit: '',
                color: "#1a6da8",
                title: "",
                suffix: ""
            }],
            class: "button",
            picture: "Bouton.png",
            pictureAnimation: "Bouton-animation.png",
            pictureInteraction: "buttonPush",
            animate: function (Animator) {
                Animator.button();
            }
        },
        {
            regex: /\bMCP23009_BTN_LEFT\b|readSteamiButton\(\'LEFT_BUTTON\'\)|\.(?:(?:is_pressed|was_pressed|was_released|get_presses)\s*\(\s*["\x27]LEFT["\x27]|wait_for_press\s*\()/,
            id: "steami-left-button",
            get title() { return i18next.t('code.simulator.modules.buttonLeft') },
            pin: 'STeaMi',
            type: 'input',
            listeners: [{
                default: "OFF",
                unit: '',
                color: "#1a6da8",
                title: "",
                suffix: ""
            }],
            class: "button",
            picture: "Bouton.png",
            pictureAnimation: "Bouton-animation.png",
            pictureInteraction: "buttonPush",
            animate: function (Animator) {
                Animator.button();
            }
        },
        {
            regex: /\bMCP23009_BTN_RIGHT\b|readSteamiButton\(\'RIGHT_BUTTON\'\)|\.(?:(?:is_pressed|was_pressed|was_released|get_presses)\s*\(\s*["\x27]RIGHT["\x27]|wait_for_press\s*\()/,
            id: "steami-right-button",
            get title() { return i18next.t('code.simulator.modules.buttonRight') },
            pin: 'STeaMi',
            type: 'input',
            listeners: [{
                default: "OFF",
                unit: '',
                color: "#1a6da8",
                title: "",
                suffix: ""
            }],
            class: "button",
            picture: "Bouton.png",
            pictureAnimation: "Bouton-animation.png",
            pictureInteraction: "buttonPush",
            animate: function (Animator) {
                Animator.button();
            }
        },
        {
            regex: /\b(?:Temperature|WSEN_HIDS|WSEN_PADS|BME280|ISM330DL|LIS2MDL)\s*\(|\.(?:wsen_hids|wsen_pads|bme280|ism330dl|lis2mdl|dew_point)\s*\(/,
            id: "hts221-temp",
            builtin: true,
            get title() { return i18next.t('code.simulator.modules.temperature') },
            pin: 'I2C',
            type: 'input',
            listeners: [{
                suffix: "",
                default: 20,
                unit: '°C',
                color: "#f8a10f"
            }],
            multiple: ['hts221-hum'],
            class: 'gauge',
            picture: "Temperature-Pression-Altitude.png",
            pictureAnimation: "Temperature-animation.png",
            animate: function (Animator) {
                Animator.gauge();
            }
        },
        {
            regex: /\b(?:Humidity|WSEN_HIDS|BME280)\s*\(|\.(?:wsen_hids|bme280)\s*\(/,
            id: "hts221-hum",
            builtin: true,
            get title() { return i18next.t('code.simulator.modules.humidity') },
            pin: 'I2C',
            type: 'input',
            listeners: [{
                suffix: "",
                default: 50,
                unit: '%',
                color: "#1a6da8",
            }],
            multiple: ['hts221-temp'],
            class: 'cloud',
            picture: "CO2-COV.png",
            pictureAnimation: "cloud-animation.png",
            animate: function (Animator) {
                Animator.opacity(0, 100);
            }
        },
        {
            regex: new RegExp(/vl53l1x\.read\(\)|\b(?:Distance|VL53L1X)\s*\(|\.vl53l1x\s*\(/.source + "|" + steamiProximityPattern.source),
            id: "vl53l1x",
            builtin: true,
            get title() { return i18next.t('code.simulator.modules.distance') },
            pin: 'I2C',
            type: 'input',
            listeners: [{
                default: 500,
                unit: 'mm',
                color: "#f9d142 ",
                suffix: "",
                title: ""
            }],
            class: 'ultrasonic',
            picture: "Ultrason.png",
            pictureAnimation: "Ultrason-animation.png",
            animate: function (Animator) {
                Animator.opacity(30, 1000);
            }
        },
        {
            regex: /(?:\b(?:Pressure|WSEN_PADS|BME280)\s*\(|\.(?:wsen_pads|bme280)\s*\(|steami_pressure\.(?:read|altitude)\s*\()/,
            id: "steami-pressure",
            get title() { return i18next.t('code.simulator.modules.pressure') },
            pin: 'STeaMi',
            type: 'input',
            listeners: [{
                suffix: "",
                default: 1013.25,
                unit: 'hPa',
                color: "#f9d142"
            }],
            class: 'gauge',
            picture: "Temperature-Pression-Altitude.png",
            pictureAnimation: "Temperature-animation.png",
            animate: function (Animator) {
                Animator.gauge();
            }
        },
        ...Object.entries(steamiAnalogInputs).map(([id, input]) => ({
            id,
            regex: input.regex,
            get title() { return input.title(); },
            pin: "STeaMi",
            type: "input",
            listeners: [{default: input.value, suffix: "", unit: input.unit, color: "#1a6da8"}],
            class: "gauge",
            picture: input.picture || (input.microphone ? "Capteur de son-micro.png" : "battery_buddy.svg"),
            pictureAnimation: input.picture ? undefined : (input.microphone ? "Capteur de son-animation.png" : "battery_buddy_charger.svg"),
            getBodyInjection: input.optical ? () =>
                `<span class="steami-optics-unavailable">${steamiOpticsUnavailableText()}</span>` : undefined,
            animate: function (Animator) {
                if (input.picture) {
                    $(Animator.valueId).text(input.format ? input.format(Animator.value) : Animator.value);
                } else {
                    Animator.gauge();
                }
            }
        }))
    ]
};
