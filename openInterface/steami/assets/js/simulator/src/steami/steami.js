/** Functional STeaMi API for the browser simulator. */
const $builtinmodule = function () {
    const module = {};
    const py = Sk.ffi.remapToPy;
    const js = Sk.ffi.remapToJs;
    const none = Sk.builtin.none.none$;
    const white = py([255, 255, 255]);
    const light = py([187, 187, 187]);
    const black = py([0, 0, 0]);
    // What the library offers and the chips of each release: constants/steami_api.js and constants/board_model.js
    const {buttons, constants: {Chip: chips, Function: functions, Origin: origins, Release: releases, Status: status}} = STEAMI_API;
    const model = STEAMI_BOARD_MODEL;

    const release = () => Simulator.Mosaic.steamiRelease;
    const hasChip = (key) => Simulator.Mosaic.hasSteamiChip(key);
    // The chip that serves a function on the simulated release, "" when there is none
    const chipOf = (name) => {
        const [key] = model.functions[name][release() === "V1c" ? "v1c" : "v1ab"];
        return key ? chips[key] : "";
    };
    const i2cKeys = Object.keys(model.chips).filter(key => model.chips[key].address !== null);
    const i2cChips = () => i2cKeys.filter(hasChip).map(key => chips[key]);
    const screenChip = () => chipOf("SCREEN");
    const opticalChip = () => chipOf("LIGHT");
    const temperatureChip = () => chipOf("TEMPERATURE");
    const pressureChip = () => chipOf("PRESSURE");
    const claimedChips = new Set();
    const calibratedChips = new Set();
    const boardDrivers = Object.fromEntries(i2cKeys.map(key => [model.chips[key].driver[0], chips[key]]));
    const temperatureDrivers = ["ism330dl", "lis2mdl", "bme280", "wsen_hids", "wsen_pads"];
    const routes = new WeakMap();
    const handleReads = new Set([
        "read", "cm", "altitude", "dew_point", "percent", "voltage", "current", "temperature",
        "capacity", "full_capacity", "health", "minutes_left", "is_charging", "x", "y", "z",
        "strength", "orientation", "direction", "heading", "heading_tilt_compensated",
        "is_shaken", "is_falling", "calibrate",
        "red", "green", "blue", "rgb", "is_pressed", "was_pressed", "was_released", "get_presses",
        "wait_for_press", "level_ready", "frequency", "is_loud", "peak", "dbfs", "readinto",
        "clear", "show", "show_rows", "text", "scroll", "pixel", "line", "circle", "rect", "title", "subtitle",
        "value", "gauge", "bar", "graph", "menu", "face", "watch", "compass", "arc", "triangle",
        "set_input", "set_output", "write", "set_name", "write_line"
    ]);
    function startHandle(self, route) {
        const chip = route();
        self.activeChip = chip;
        self.handleStatus = chip ? status.OK : status.NOT_ON_THIS_BOARD;
        if (chip) claimedChips.add(chip);
        return py(Boolean(chip));
    }

    function define(target, name, args, implementation, defaults = []) {
        const route = routes.get(target);
        const callable = route && handleReads.has(name) ? (self, ...values) => {
            startHandle(self, route);
            return implementation(self, ...values);
        } : implementation;
        callable.co_varargs = implementation.co_varargs;
        callable.co_argcount = implementation.co_argcount;
        callable.co_kwonlyargcount = implementation.co_kwonlyargcount;
        callable.$kwdefs = implementation.$kwdefs;
        callable.co_varnames = args;
        callable.$defaults = defaults;
        target[name] = new Sk.builtin.func(callable);
    }

    function classFor(name, methods) {
        module[name] = Sk.misceval.buildClass(module, (_, members) => methods(members), name, []);
    }

    function defineHandle(members, chip) {
        const route = typeof chip === "function" ? chip : () => chip;
        routes.set(members, route);
        define(members, "begin", ["self"], self => startHandle(self, route));
        define(members, "chip", ["self"], self => py(self.activeChip || ""));
        define(members, "status", ["self"], self => py(self.handleStatus || status.NOT_STARTED));
        define(members, "error", ["self"], self => py(
            self.handleStatus === status.OK ? "" : self.handleStatus || status.NOT_STARTED));
        define(members, "is_available", ["self"], self => py(self.handleStatus === status.OK));
    }

    function readSlider(id, fallback) {
        return document.getElementById(id) ? Number(Simulator.getSliderValue(id)) : fallback;
    }

    classFor("Temperature", (members) => {
        defineHandle(members, temperatureChip);
        define(members, "set_offset", ["self", "offset_c"], (self, offset) => {
            self.tempOffset = Number(js(offset));
            return none;
        });
        define(members, "read", ["self"], self =>
            new Sk.builtin.float_(readSlider("hts221-temp", 20) + (self.tempOffset || 0)));
    });
    classFor("Humidity", (members) => {
        defineHandle(members, temperatureChip);
        const humidity = () => readSlider("hts221-hum", 50);
        define(members, "read", ["self"], () => new Sk.builtin.float_(humidity()));
        define(members, "dew_point", ["self"], () => {
            const temperature = readSlider("hts221-temp", 20);
            const gamma = Math.log(Math.max(humidity(), 0.01) / 100) + 17.625 * temperature / (243.04 + temperature);
            return new Sk.builtin.float_(243.04 * gamma / (17.625 - gamma));
        });
    });
    // Distance.set_fast(): 33 ms measures, one every 38 ms, up to about 1.3 m; read() and cm() wait for the next one.
    const fastDistancePeriodMs = 38;
    const fastDistanceMaxMm = 1300;
    let distanceIsFast = false;
    let distanceNextAt = 0;
    function distanceMm() {
        const measured = readSlider("vl53l1x", 500);
        return measured > 0 && !(distanceIsFast && measured > fastDistanceMaxMm) ? measured : -1;
    }
    function afterDistance(read) {
        if (!distanceIsFast) return read();
        return Sk.misceval.chain(Simulator.sleep_ms(Math.max(0, distanceNextAt - Date.now()), 0), () => {
            distanceNextAt = Date.now() + fastDistancePeriodMs;
            return read();
        });
    }
    classFor("Distance", (members) => {
        defineHandle(members, chips.VL53L1X);
        define(members, "set_fast", ["self"], self => {
            distanceIsFast = true;
            distanceNextAt = Date.now() + fastDistancePeriodMs;
            return startHandle(self, () => chips.VL53L1X);
        });
        define(members, "read", ["self"], () => afterDistance(() => py(distanceMm())));
        define(members, "cm", ["self"], () => afterDistance(() => {
            const mm = distanceMm();
            return new Sk.builtin.float_(mm < 0 ? NaN : mm / 10);
        }));
    });

    classFor("Pressure", (members) => {
        defineHandle(members, pressureChip);
        const pressure = () => readSlider("steami-pressure", 1013.25);
        define(members, "read", ["self"], () => py(pressure()));
        define(members, "altitude", ["self", "sea_level_hpa"], (_, seaLevel) => {
            const reference = js(seaLevel);
            return new Sk.builtin.float_(reference > 0
                ? 44330 * (1 - (pressure() / reference) ** 0.1903)
                : NaN);
        }, [py(1013.25)]);
    });

    const analog = (id) => Simulator.Mosaic.specific.getSteamiAnalogInput("steami-" + id);
    classFor("Battery", (members) => {
        defineHandle(members, chips.BQ27441);
        for (const measurement of ["percent", "voltage", "current", "capacity", "full_capacity", "health", "temperature"]) {
            define(members, measurement, ["self"], () => py(analog("battery-" + measurement.replace("_", "-"))));
        }
        define(members, "minutes_left", ["self"], () => {
            const current = analog("battery-current");
            return py(current < 0 ? Math.floor(analog("battery-capacity") * 60 / -current) : -1);
        });
        define(members, "is_charging", ["self"], () => py(analog("battery-current") > 0));
    });

    const microphoneRate = 16000;
    let microphoneWindow = 100;
    let microphoneLevelOffset = 0;
    let microphoneVolume = 5;
    let microphoneReadAt = Date.now();
    let microphonePhase = 0;
    let microphoneLastDrain = Date.now();
    const availableSamples = () => Math.min(1024, Math.floor((Date.now() - microphoneLastDrain) * 16));
    const soundLevel = () => Math.max(analog("microphone-level"), oscillator ? 85 : 0);
    const soundFrequency = () => oscillator ? oscillator.frequency.value : analog("microphone-frequency");
    const level = () => microphoneVolume ? soundLevel() + microphoneLevelOffset : NaN;
    const amplitude = () => Math.min(32767, 32768 * 2 * microphoneVolume * 10 ** ((soundLevel() - 120) / 20));
    const levelReady = () => Date.now() - microphoneReadAt >= microphoneWindow;
    const readLevel = () => {
        microphoneReadAt = Date.now();
        return level();
    };

    classFor("_AudioBufferView", (members) => {
        define(members, "__len__", ["self"], self => py(self.indices.length));
        define(members, "__getitem__", ["self", "index"], (self, index) => {
            if (index instanceof Sk.builtin.slice) {
                const indices = [];
                index.sssiter$(self.indices.length, i => indices.push(self.indices[i]));
                return audioView(self.buffer, indices);
            }
            return Sk.abstr.objectGetItem(self.buffer, py(audioIndex(self, index)));
        });
        define(members, "__setitem__", ["self", "index", "value"], (self, index, value) =>
            Sk.abstr.objectSetItem(self.buffer, py(audioIndex(self, index)), value));
    });
    function audioView(buffer, indices) {
        const view = Sk.misceval.callsimArray(module._AudioBufferView, []);
        view.buffer = buffer;
        view.indices = indices;
        return view;
    }
    function audioIndex(view, index) {
        const relative = js(index);
        const offset = relative < 0 ? relative + view.indices.length : relative;
        if (!Number.isInteger(offset) || offset < 0 || offset >= view.indices.length) {
            throw new Sk.builtin.IndexError("sample index out of range");
        }
        return view.indices[offset];
    }
    const builtinMemoryView = Sk.builtin.memoryview;
    Sk.builtins.memoryview = new Sk.builtin.func((...args) => {
        if (args.length !== 1) throw new Sk.builtin.TypeError("memoryview() takes exactly one argument");
        const [buffer] = args;
        if (js(buffer.typecode || none) !== "h") return builtinMemoryView(buffer);
        return audioView(buffer, Array.from({length: js(Sk.builtin.len(buffer))}, (_, index) => index));
    });
    Simulator.Mosaic.specific.restoreSteamiBuiltins = () => {
        Sk.builtins.memoryview = builtinMemoryView;
    };
    function readSignal(_, buffer, block) {
        if (js(buffer.typecode || none) !== "h" && !(buffer instanceof module._AudioBufferView)) {
            throw new Sk.builtin.TypeError("Expected an array('h')");
        }
        const length = js(Sk.builtin.len(buffer));
        const count = js(block) ? length : Math.min(length, availableSamples());
        if (count) microphoneLastDrain = Date.now();
        const peak = amplitude();
        const increment = 2 * Math.PI * soundFrequency() / microphoneRate;
        for (let i = 0; i < count; i++) {
            const sample = py(Math.round(peak * Math.sin(microphonePhase)));
            Sk.abstr.objectSetItem(buffer, py(i), sample);
            microphonePhase = (microphonePhase + increment) % (2 * Math.PI);
        }
        return count && js(block) ? Simulator.sleep_ms(1000 * count / microphoneRate, count) : py(count);
    }

    // IMP34DT05 driver settings: the Microphone handle of the library has no such methods.
    define(module, "_microphone_available", [], () => py(availableSamples()));
    define(module, "_microphone_overruns", [], () => py(0));
    define(module, "_set_microphone_level_offset", ["offset"], offset => {
        microphoneLevelOffset = js(offset);
        return none;
    });
    define(module, "_microphone_level_offset", [], () => py(microphoneLevelOffset));

    classFor("Microphone", (members) => {
        defineHandle(members, chips.IMP34DT05);
        define(members, "set_window", ["self", "ms"], (_, ms) => {
            microphoneWindow = Math.min(4000, Math.max(1, Math.trunc(js(ms))));
            microphoneReadAt = Date.now();
            return none;
        });
        define(members, "window", ["self"], () => py(microphoneWindow));
        define(members, "set_offset", ["self", "db"], (self, db) => {
            self.offsetDb = Number(js(db));
            return none;
        });
        define(members, "offset", ["self"], self => new Sk.builtin.float_(self.offsetDb || 0));
        define(members, "end", ["self"], self => {
            self.handleStatus = status.NOT_STARTED;
            return none;
        });
        define(members, "set_volume", ["self", "volume"], (_, volume) => {
            const value = js(volume);
            if (!Number.isInteger(value) || value < 0 || value > 6) return py(false);
            microphoneVolume = value;
            return py(true);
        });
        define(members, "volume", ["self"], () => py(microphoneVolume));
        define(members, "level_ready", ["self"], () => py(levelReady()));
        define(members, "read", ["self"], self => new Sk.builtin.float_(readLevel() + (self.offsetDb || 0)));
        define(members, "dbfs", ["self"], () => {
            readLevel();
            const peak = amplitude();
            return new Sk.builtin.float_(peak ? Math.max(-120, 20 * Math.log10(peak / 32768)) : -120);
        });
        define(members, "peak", ["self"], () => {
            readLevel();
            return py(Math.round(amplitude()));
        });
        define(members, "is_loud", ["self", "threshold_db"], (self, threshold) =>
            py(readLevel() + (self.offsetDb || 0) > js(threshold)), [py(70)]);
        define(members, "frequency", ["self", "min_db"], (self, minimum) =>
            new Sk.builtin.float_(level() + (self.offsetDb || 0) < js(minimum) || !microphoneVolume ? NaN : soundFrequency()), [py(50)]);
        define(members, "readinto", ["self", "buffer"], (self, buffer) => readSignal(self, buffer, py(true)));
        define(members, "_read_signal", ["self", "buffer", "block"], readSignal, [py(false)]);
    });

    const axes = ["x", "y", "z"];
    const norm = (sensor) => Math.hypot(...axes.map((axis) => analog(sensor + "-" + axis)));
    const Vector = Sk.misceval.buildClass(module, (_, fields) => {
        for (const [index, axis] of axes.entries()) {
            const get = new Sk.builtin.func(self => Sk.abstr.objectGetItem(self, py(index)));
            fields[axis] = Sk.misceval.callsimArray(Sk.builtin.property, [get]);
        }
    }, "Vector", [Sk.builtin.tuple]);
    module.Vector = Vector;
    function defineAxes(members, sensor) {
        define(members, "read", ["self"], () => Sk.misceval.callsimArray(Vector, [
            new Sk.builtin.tuple(axes.map(axis => new Sk.builtin.float_(analog(sensor + "-" + axis))))
        ]));
        for (const axis of axes) {
            define(members, axis, ["self"], () => new Sk.builtin.float_(analog(sensor + "-" + axis)));
        }
    }

    classFor("Accelerometer", (members) => {
        defineHandle(members, chips.ISM330DL);
        defineAxes(members, "acceleration");
        define(members, "strength", ["self"], () => new Sk.builtin.float_(norm("acceleration")));
        define(members, "is_shaken", ["self", "threshold_g"], (_, threshold) =>
            py(norm("acceleration") > js(threshold)), [py(2)]);
        define(members, "is_falling", ["self", "threshold_g"], (_, threshold) =>
            py(norm("acceleration") < js(threshold)), [py(0.3)]);
        define(members, "orientation", ["self"], () => {
            for (const [axis, positive, negative] of [
                ["z", "SCREEN_DOWN", "SCREEN_UP"], ["x", "TOP_EDGE_DOWN", "BOTTOM_EDGE_DOWN"],
                ["y", "RIGHT_EDGE_DOWN", "LEFT_EDGE_DOWN"]
            ]) {
                const value = analog("acceleration-" + axis);
                if (value > 0.75) return py(positive);
                if (value < -0.75) return py(negative);
            }
            return py("MOVING");
        });
    });
    classFor("Gyroscope", (members) => {
        defineHandle(members, chips.ISM330DL);
        defineAxes(members, "rotation");
    });
    function calibrateMagneticAxes(_, seconds, save) {
        const duration = js(seconds) * 1000;
        if (!Number.isFinite(duration) || duration <= 0) return py(false);
        const deadline = performance.now() + duration;
        const low = axes.map(() => Infinity);
        const high = axes.map(() => -Infinity);
        // The firmware needs a 200 LSB span on each axis (0.15 µT per LSB).
        const minimumSpan = 30;
        return Sk.misceval.promiseToSuspension(new Promise((resolve) => {
            const sample = () => {
                if (Simulator.stop_flag) {
                    resolve(py(false));
                    return;
                }
                for (const [index, axis] of axes.entries()) {
                    const value = analog("magnetic-field-" + axis);
                    low[index] = Math.min(low[index], value);
                    high[index] = Math.max(high[index], value);
                }
                const remaining = deadline - performance.now();
                if (remaining > 0) {
                    setTimeout(sample, Math.min(20, remaining));
                    return;
                }
                // The simulated axes need no correction: the calibration only goes to the config zone.
                if (!high.every((value, index) => value - low[index] >= minimumSpan)) {
                    resolve(py(false));
                } else if (!js(save)) {
                    resolve(py(true));
                } else {
                    const lsb = value => new Sk.builtin.float_(value / 0.15);
                    resolve(Sk.misceval.asyncToPromise(() => Sk.misceval.chain(
                        boardConfigCall("_save_magnetometer_calibration", [
                            ...low.map((value, index) => lsb((value + high[index]) / 2)),
                            ...low.map((value, index) => lsb((high[index] - value) / 2))
                        ]), saved => {
                            if (js(saved)) calibratedChips.add(chips.LIS2MDL);
                            return saved;
                        })));
                }
            };
            sample();
        }));
    }

    classFor("Magnetometer", (members) => {
        defineHandle(members, chips.LIS2MDL);
        defineAxes(members, "magnetic-field");
        define(members, "strength", ["self"], () => new Sk.builtin.float_(norm("magnetic-field")));
        define(members, "calibrate", ["self", "seconds", "save"], calibrateMagneticAxes, [py(12), py(false)]);
    });

    classFor("Compass", (members) => {
        defineHandle(members, chips.LIS2MDL);
        const normalize = (angle) => {
            const normalized = ((angle % 360) + 360) % 360;
            return normalized >= 360 ? 0 : normalized;
        };
        const heading = (self) => {
            const x = analog("magnetic-field-x");
            const y = analog("magnetic-field-y");
            return normalize(Math.atan2(-x, y) * 180 / Math.PI + (self.declination || 0));
        };
        const directions = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
        define(members, "set_declination", ["self", "deg"], (self, deg) => {
            self.declination = Number(js(deg));
            return none;
        });
        define(members, "heading", ["self"], self => new Sk.builtin.float_(heading(self)));
        define(members, "heading_tilt_compensated", ["self"], self => {
            claimedChips.add(chips.ISM330DL);
            const x = analog("magnetic-field-x");
            const y = analog("magnetic-field-y");
            const z = analog("magnetic-field-z");
            const ax = analog("acceleration-x");
            const ay = analog("acceleration-y");
            const az = analog("acceleration-z");
            const gravity = Math.hypot(ax, ay, az);
            if (!(gravity > 0)) return new Sk.builtin.float_(NaN);
            const right = -ay / gravity;
            const top = -ax / gravity;
            const up = -az / gravity;
            const vertical = -z;
            const projectedUp = x * right + y * top + vertical * up;
            const east = vertical * right - x * up;
            const north = y - top * projectedUp;
            return new Sk.builtin.float_(normalize(Math.atan2(east, north) * 180 / Math.PI + (self.declination || 0)));
        });
        define(members, "direction", ["self"], self => py(directions[Math.floor((heading(self) + 22.5) / 45) % 8]));
        define(members, "calibrate", ["self", "seconds", "save"], calibrateMagneticAxes, [py(12), py(false)]);
    });

    const optical = (channel) => opticalChip() ? analog("optical-" + channel) : 0;
    classFor("Proximity", (members) => {
        defineHandle(members, chips.VL53L1X);
        define(members, "read", ["self"], () => {
            const mm = distanceMm();
            return py(mm < 0 ? 0 : Math.max(0, 255 - mm));
        });
        define(members, "is_near", ["self", "threshold_mm"], (_, threshold) => {
            const mm = distanceMm();
            return py(mm >= 0 && mm < js(threshold));
        }, [py(100)]);
    });
    classFor("Light", (members) => {
        defineHandle(members, opticalChip);
        define(members, "read", ["self"], () => py(optical("light")));
    });
    classFor("Color", (members) => {
        defineHandle(members, opticalChip);
        for (const channel of ["red", "green", "blue"]) {
            define(members, channel, ["self"], () => py(optical(channel)));
        }
        define(members, "read", ["self"], () =>
            new Sk.builtin.tuple(["red", "green", "blue"].map((channel) => py(optical(channel)))));
        define(members, "rgb", ["self"], () => {
            const r = optical("red");
            const g = optical("green");
            const b = optical("blue");
            const m = Math.max(r, g, b);
            if (!m) return new Sk.builtin.tuple([py(0), py(0), py(0)]);
            const half = Math.floor(m / 2);
            return new Sk.builtin.tuple([
                py(Math.floor((r * 255 + half) / m)),
                py(Math.floor((g * 255 + half) / m)),
                py(Math.floor((b * 255 + half) / m)),
            ]);
        });
    });
    classFor("Gesture", (members) => {
        defineHandle(members, opticalChip);
        for (const name of Simulator.Mosaic.steamiGestures) members[name] = py(name);
        members.name = Sk.misceval.callsimArray(Sk.builtin.staticmethod, [
            new Sk.builtin.func(direction => py(
                Simulator.Mosaic.steamiGestures.includes(js(direction)) ? js(direction) : "NONE"))
        ]);
        define(members, "read", ["self", "timeout_ms"], () =>
            py(Simulator.Mosaic.takeSteamiGesture()), [py(0)]);
    });

    for (const [name, constants] of Object.entries({
        Chip: chips, Function: functions, Origin: origins, Release: releases, Status: status
    })) {
        classFor(name, members => {
            for (const [key, value] of Object.entries(constants)) members[key] = py(value);
        });
    }
    function chipStatus(chip) {
        if (!i2cChips().includes(chip) && chip !== screenChip() && chip !== chips.IMP34DT05) {
            return status.NOT_RESPONDING;
        }
        return status.OK;
    }
    define(module, "_i2c_addresses", [], () => py(
        i2cKeys.filter(hasChip).map(key => model.chips[key].address).sort((a, b) => a - b)));
    // For the simulated drivers: whether the release has their chip, by its name in the class Chip
    define(module, "_has_chip", ["chip"], (chip) => py(hasChip(js(chip))));
    function boardConfigCall(name, args = []) {
        return Sk.misceval.chain(Sk.importModule("steami_config", false, true), config =>
            Sk.misceval.callsimOrSuspendArray(config.$d[name], args));
    }
    const sharedMicrophone = () =>
        Sk.misceval.chain(Sk.importModule("im34dt05", false, true), driver =>
            Sk.misceval.callsimOrSuspendArray(driver.$d._shared_microphone, []));
    classFor("_Board", (members) => {
        define(members, "begin", ["self", "release"], (_, value) => {
            const forced = value === none ? "" : js(value);
            if (forced === "") return py(release());
            if (!model.releases.includes(forced)) {
                throw new Sk.builtin.ValueError("release must be V1a, V1b or V1c");
            }
            // The program names its board: the simulated board becomes that release.
            if (forced !== release()) {
                Simulator.Mosaic.updateSteamiRelease(forced);
                const selector = document.getElementById("steami-simulator-release");
                if (selector) selector.value = forced;
            }
            return py(release());
        }, [none]);
        define(members, "imp34dt05", ["self"], () => {
            claimedChips.add(chips.IMP34DT05);
            return sharedMicrophone();
        });
        define(members, "daplink_flash", ["self"], () => {
            claimedChips.add(chips.DAPLINK);
            return boardConfigCall("_board_daplink_flash");
        });
        define(members, "display", ["self"], () => {
            claimedChips.add(screenChip());
            return boardConfigCall("_board_display", [py(release() === "V1c")]);
        });
        // The simulated release is chosen, never read from the config zone.
        define(members, "revision", ["self"], () => none);
        define(members, "config", ["self"], () => boardConfigCall("_board_config"));
        define(members, "i2c", ["self"], () => boardConfigCall("_board_i2c"));
        for (const [driver, chip] of Object.entries(boardDrivers)) {
            define(members, driver, ["self"], () => {
                if (chipStatus(chip) !== status.OK) return none;
                claimedChips.add(chip);
                return boardConfigCall("_board_driver", [py(driver)]);
            });
        }
        define(members, "release", ["self"], () => py(release()));
        define(members, "origin", ["self"], () => py(origins.FORCED));
        define(members, "is_v1c", ["self"], () => py(release() === "V1c"));
        define(members, "is_v1ab", ["self"], () => py(release() !== "V1c"));
        define(members, "claim", ["self", "chip"], (_, chip) => {
            const name = js(chip);
            const result = chipStatus(name);
            if (result === status.OK) claimedChips.add(name);
            return py(result);
        });
        define(members, "calibrated", ["self", "chip"], (_, chip) => py(calibratedChips.has(js(chip))));
        define(members, "calibrate", ["self", "chip"], (_, chip) => {
            const name = js(chip);
            if (calibratedChips.has(name)) return py(true);
            if (name === chips.IMP34DT05) {
                claimedChips.add(name);
                return Sk.misceval.chain(boardConfigCall("_apply_microphone_calibration"), result => {
                    if (js(result)) calibratedChips.add(name);
                    return result;
                });
            }
            const driver = temperatureDrivers.find(driver => boardDrivers[driver] === name);
            if (!driver || chipStatus(name) !== status.OK) return py(false);
            claimedChips.add(name);
            return Sk.misceval.chain(boardConfigCall("_apply_board_calibration", [py(driver)]), result => {
                if (js(result)) calibratedChips.add(name);
                return result;
            });
        });
        define(members, "print_info", ["self"], () => {
            Sk.output("STeaMi " + release() + " (forced)\n");
            for (const chip of i2cChips()) {
                Sk.output(chip + ": " + (claimedChips.has(chip) ? "OK" : "not tried") + "\n");
            }
            Sk.output(screenChip() + " screen " + (claimedChips.has(screenChip()) ? "OK" : status.NOT_STARTED) + "\n");
            return none;
        });
        define(members, "release_name", ["self"], () => py(release()));
        define(members, "has", ["self", "function"], (_, fn) => {
            const name = String(js(fn)).toUpperCase();
            return py(name in functions && chipOf(name) !== "");
        });
        define(members, "end", ["self"], () => {
            // The offset outlives the board only when it came from a stored calibration.
            if (calibratedChips.has(chips.IMP34DT05)) microphoneLevelOffset = 0;
            claimedChips.clear();
            calibratedChips.clear();
            return Sk.misceval.chain(boardConfigCall("_forget_board_drivers"), () => none);
        });
    });
    module.Steami = Sk.misceval.callsimArray(module._Board, []);

    const ledModules = {RED: "stm32-led3", GREEN: "stm32-led2", BLUE: "stm32-led1"};
    const lit = new Set();
    function setLed(color, state) {
        const id = ledModules[color];
        if (!id) throw new Sk.builtin.ValueError("unknown LED color " + color);
        if (state) lit.add(color);
        else lit.delete(color);
        const definition = Simulator.getModuleByKey(id);
        if (definition) Simulator.setAnimator(definition, id, Number(state));
    }
    classFor("Led", (members) => {
        const colors = Object.keys(ledModules);
        for (const color of colors) members[color] = py(color);
        define(members, "on", ["self", "color"], (_, color) => {
            setLed(js(color), true);
            return none;
        });
        define(members, "off", ["self", "color"], (_, color) => {
            for (const name of color === none ? colors : [js(color)]) setLed(name, false);
            return none;
        }, [none]);
        define(members, "toggle", ["self", "color"], (_, color) => {
            const name = js(color);
            setLed(name, !lit.has(name));
            return none;
        });
    });

    // By number on the expander
    const padNames = Object.entries(STEAMI_API.pads).sort(([, a], [, b]) => a - b).map(([name]) => name.replace("PAD_", ""));
    const pads = padNames.map(() => ({output: false, value: 1}));
    for (const [index, name] of padNames.entries()) module["PAD_" + name] = py(index);
    function drivePad(self, value) {
        self.pad.value = value;
        self.pad.output = true;
        if (document.getElementById(self.padId + "_slider")) {
            Simulator.setSliderValue(self.padId, value);
        }
        return none;
    }
    classFor("Pad", (members) => {
        defineHandle(members, chips.MCP23009E);
        define(members, "__init__", ["self", "pad"], (self, pad) => {
            const index = js(pad);
            if (!Number.isInteger(index) || !pads[index]) throw new Sk.builtin.ValueError("unknown STeaMi pad");
            self.pad = pads[index];
            self.padId = "steami-pad-" + padNames[index].toLowerCase();
            return none;
        });
        define(members, "set_input", ["self", "pullup"], (self, pullup) => {
            self.pad.output = false;
            self.pad.value = Number(js(pullup));
            if (document.getElementById(self.padId + "_slider")) {
                Simulator.setSliderValue(self.padId, self.pad.value);
            }
            return none;
        }, [py(true)]);
        define(members, "set_output", ["self"], (self) => drivePad(self, 1));
        define(members, "read", ["self"], (self) =>
            py(self.pad.output ? self.pad.value : readSlider(self.padId, self.pad.value)));
        define(members, "write", ["self", "value"], (self, value) =>
            drivePad(self, Number(Sk.misceval.isTrue(value))));
    });
    const usbCapacity = 8 * 1024 * 1024;
    let usbName = "DATA";
    let usbExtension = "CSV";
    let usbData = new Uint8Array(256);
    let usbLength = 0;
    const usbFile = {
        get name() { return usbName + "." + usbExtension; },
        get lines() {
            const lines = new TextDecoder().decode(usbData.subarray(0, usbLength)).split("\n");
            if (lines[lines.length - 1] === "") lines.pop();
            return lines;
        }
    };
    // As the DAPLink chip: these names are refused.
    const usbNameRefused = /^ |["*+,./:;<=>?[\\\]|]/;
    function renameUsbFile(name, extension) {
        if (usbNameRefused.test(js(name).slice(0, 8).padEnd(8) + js(extension).slice(0, 3))) return py(false);
        usbName = js(name).toUpperCase().slice(0, 8);
        usbExtension = js(extension).toUpperCase().slice(0, 3);
        Simulator.Mosaic.steamiUsbFile = usbFile;
        return py(true);
    }
    function appendUsbBytes(bytes) {
        const length = usbLength + bytes.length;
        if (length > usbCapacity) throw new Sk.builtin.OSError("DAPLink virtual file is full");
        if (length > usbData.length) {
            const expanded = new Uint8Array(Math.min(usbCapacity, Math.max(length, usbData.length * 2)));
            expanded.set(usbData.subarray(0, usbLength));
            usbData = expanded;
        }
        usbData.set(bytes, usbLength);
        usbLength = length;
        Simulator.Mosaic.steamiUsbFile = usbFile;
        return py(bytes.length);
    }
    function appendUsbLine(text) {
        return appendUsbBytes(new TextEncoder().encode(js(text) + "\n"));
    }
    function clearUsbFile() {
        usbLength = 0;
        Simulator.Mosaic.steamiUsbFile = usbFile;
        return py(true);
    }
    classFor("UsbFile", (members) => {
        defineHandle(members, chips.DAPLINK);
        define(members, "set_name", ["self", "name", "ext"], (_, name, ext) => renameUsbFile(name, ext), [py("CSV")]);
        define(members, "write_line", ["self", "text"], (_, text) => {
            appendUsbLine(text);
            return py(true);
        });
        define(members, "is_empty", ["self"], () => py(usbLength === 0));
        define(members, "clear", ["self"], clearUsbFile);
    });
    classFor("_VirtualUsbFile", (members) => {
        define(members, "set_filename", ["self", "name", "ext"], (_, name, ext) => {
            if (!js(renameUsbFile(name, ext))) throw new Sk.builtin.OSError("DAPLink filename error: 0x01");
            return none;
        });
        define(members, "get_filename", ["self"], () =>
            new Sk.builtin.tuple([py(usbName), py(usbExtension)]));
        define(members, "clear", ["self"], () => {
            clearUsbFile();
            return none;
        });
        define(members, "write", ["self", "data"], (_, data) => {
            if (data instanceof Sk.builtin.str) return appendUsbBytes(new TextEncoder().encode(js(data)));
            if (!(data.v instanceof Uint8Array)) throw new Sk.builtin.TypeError("Expected bytes or str");
            return appendUsbBytes(data.v);
        });
        define(members, "bytes", ["self"], () => new Sk.builtin.bytes(usbData.slice(0, usbLength)));
    });

    // Bluetooth between boards. As the micro:bit radio of Vittascience, the
    // simulated boards talk through the multiEditor entry of localStorage:
    // each editor (a browser tab, or an iframe of the multi-editor page)
    // writes its advertisement in its own entry, and listening reads the
    // entries of the other STeaMi editors. The arguments are checked as on
    // the board, so that a program the simulator accepts does not raise
    // ValueError there.
    const radioFrameMax = 31;
    const radioDefaultName = "STeaMi-0000";
    // No distance between two tabs: every board heard has this signal.
    const radioRssi = -60;
    function radioPayloadLength(value, size) {
        if (Sk.builtin.checkString(value)) return Math.max(3, 1 + new TextEncoder().encode(js(value)).length);
        if (!Sk.builtin.checkNumber(value)) throw new Sk.builtin.TypeError("value must be an int, a float or a text");
        const number = Math.round(Number(js(value)));
        // A bool is an int on the board: size=True is size=1.
        const bytes = Number(js(size));
        if (bytes !== 1 && bytes !== 2) throw new Sk.builtin.ValueError("size must be 1 or 2");
        const limit = bytes === 1 ? 128 : 32768;
        if (number < -limit || number >= limit) {
            throw new Sk.builtin.ValueError(`value ${number} does not fit in ${bytes} byte${bytes === 1 ? "" : "s"} (${-limit} to ${limit - 1})`);
        }
        return bytes;
    }

    // State of the radio of this board: one Radio object per program, as on the board.
    const air = {
        frame: null, // {name, value} advertised, or null
        frames: 0, // counts the frames that changed: received() of the others
        intervalMs: 100,
        refresh: null, // timer that keeps the advertisement young
        listening: false,
        sniffing: false, // sniff(): the board only listens, for raw frames
        maxAge: 3000,
        table: new Map() // editor id -> {name, value, frame, at, isNew}
    };
    function radioEditors() {
        try {
            const editors = JSON.parse(localStorage.getItem("multiEditor") || "{}");
            return editors && typeof editors === "object" ? editors : {};
        } catch (error) {
            return {};
        }
    }
    // Read, change and write back only the entry of this editor.
    function radioPublish() {
        if (typeof VittaInterface === "undefined") return;
        const editors = radioEditors();
        const mine = (editors[INTERFACE_NAME] ??= {})[VittaInterface.id] ??= {};
        mine.dateUpdated = Math.floor(Date.now() / 1000);
        if (air.frame && !air.sniffing) {
            mine.steami_radio = {...air.frame, frame: air.frames, timestamp: Date.now()};
        } else {
            delete mine.steami_radio;
        }
        try {
            localStorage.setItem("multiEditor", JSON.stringify(editors));
        } catch (error) {
            // Storage full or refused: the board advertises into the void.
        }
    }
    function radioRefresh() {
        clearInterval(air.refresh);
        air.refresh = air.frame && !air.sniffing ? setInterval(radioPublish, Math.max(100, air.intervalMs)) : null;
        radioPublish();
    }
    function radioConsole(text) {
        if (typeof InterfaceMonitor === "undefined") return;
        const clock = new Date().toTimeString().slice(0, 8);
        InterfaceMonitor.writeConsole(clock + " - " + text + "\n");
    }
    const radioFrench = () => typeof i18next !== "undefined" && i18next.language?.startsWith("fr");
    function radioAdvertise(frame) {
        const same = air.frame && frame && air.frame.name === frame.name && air.frame.value === frame.value;
        if (same || (!air.frame && !frame)) return;
        air.frame = frame;
        if (frame) {
            air.frames += 1;
            const shown = frame.value === null ? "" : " = " + JSON.stringify(frame.value);
            radioConsole((radioFrench() ? "Annonce Bluetooth : " : "Bluetooth advertisement: ") + frame.name + shown);
        } else {
            radioConsole(radioFrench() ? "Annonce Bluetooth arrêtée" : "Bluetooth advertisement stopped");
        }
        radioRefresh();
    }
    // Hear the advertisements of the other editors, when listening.
    function radioHear(force = false) {
        if (air.sniffing || !(air.listening || force) || typeof VittaInterface === "undefined") return;
        const now = Date.now();
        const others = radioEditors()[INTERFACE_NAME] || {};
        for (const [id, editor] of Object.entries(others)) {
            const frame = editor?.steami_radio;
            if (id === String(VittaInterface.id) || !frame || typeof frame.name !== "string") continue;
            const at = Number(frame.timestamp);
            if (!(now - at <= air.maxAge)) continue; // silent for max_age: not heard
            const device = air.table.get(id);
            if (!device || device.frame !== frame.frame || device.name !== frame.name) {
                air.table.set(id, {name: frame.name, value: frame.value ?? null, frame: frame.frame, at, isNew: true});
            } else if (at > device.at) {
                device.at = at;
            }
        }
    }
    function radioFresh() {
        const now = Date.now();
        return [...air.table.values()].filter(device => now - device.at <= air.maxAge);
    }
    function radioFind(name) {
        radioHear();
        const wanted = js(name);
        return radioFresh().filter(device => device.name === wanted).sort((a, b) => b.at - a.at)[0];
    }
    Simulator.Mosaic.specific.stopSteamiRadio = () => {
        clearInterval(air.refresh);
        air.refresh = null;
        air.listening = false;
        air.sniffing = false;
        air.table.clear();
        air.intervalMs = 100;
        air.maxAge = 3000;
        if (air.frame) {
            air.frame = null;
            radioPublish();
        }
    };

    // The kit's messages (micropython-steami-lib radio.py and radio_msg.py,
    // v0.69.0): validated like the library, then sent into the void, because
    // the simulated board is alone on the air.
    const radioMessageMax = 128;
    const radioUtf8 = text => new TextEncoder().encode(text).length;
    // Python's "%g" of a finite number.
    function radioFormatG(number) {
        if (number === 0) return Object.is(number, -0) ? "-0" : "0";
        const [mantissa, exponent] = number.toExponential(5).split("e");
        const power = Number(exponent);
        const trim = text => text.includes(".") ? text.replace(/\.?0+$/, "") : text;
        if (power < -4 || power >= 6) {
            return trim(mantissa) + "e" + (power < 0 ? "-" : "+") + String(Math.abs(power)).padStart(2, "0");
        }
        return trim(number.toFixed(5 - power));
    }
    // The body of a message as the library builds it, checked: its length in bytes.
    function radioBodyLength(name, value) {
        const isText = Sk.builtin.checkString(value);
        if (name === undefined) {
            if (!isText) throw new Sk.builtin.ValueError("value must be a text");
            return radioUtf8(js(value));
        }
        if (!Sk.builtin.checkString(name) || js(name).includes("\0")) {
            throw new Sk.builtin.ValueError("name must be a text without NUL");
        }
        let text;
        if (isText) {
            text = js(value);
        } else if (value instanceof Sk.builtin.float_) {
            const number = js(value);
            if (!Number.isFinite(number)) throw new Sk.builtin.ValueError("value must be a finite number");
            text = radioFormatG(number);
        } else if (typeof js(value) === "boolean" || Sk.builtin.checkInt(value)) {
            // A bool is sent as the int 1 or 0.
            text = typeof js(value) === "boolean" ? (js(value) ? "1" : "0") : js(new Sk.builtin.str(value));
        } else {
            throw new Sk.builtin.ValueError("value must be an int, a float or a text");
        }
        return radioUtf8(js(name)) + 1 + radioUtf8(text);
    }
    function radioCheckBody(name, value) {
        const length = radioBodyLength(name, value);
        if (length > radioMessageMax) {
            throw new Sk.builtin.ValueError(`message of ${length} bytes, ${radioMessageMax} at most: shorten it`);
        }
    }

    // The key of the kit, "(n, e)": parsed by hand, nothing is evaluated (steami/keys.py).
    // MicroPython's strip() and split() know the ASCII whitespace only.
    const keySpace = "[\\t-\\r ]";
    define(module, "key_from_text", ["text"], text => {
        const fail = () => new Sk.builtin.ValueError(
            "a key is two integers, such as '(n, e)': " + Sk.misceval.objectRepr(text).v);
        if (!Sk.builtin.checkString(text)) throw new Sk.builtin.ValueError("a key is a text such as '(n, e)'");
        let source = js(text).replace(new RegExp(`^${keySpace}+|${keySpace}+$`, "g"), "");
        if ((source.startsWith("(") && source.endsWith(")")) || (source.startsWith("[") && source.endsWith("]"))) {
            source = source.slice(1, -1);
        }
        const parts = source.replace(/,/g, " ").split(new RegExp(`${keySpace}+`)).filter(Boolean);
        if (parts.length !== 2 || parts.some(part => !/^[0-9]+$/.test(part))) throw fail();
        return new Sk.builtin.tuple(parts.map(part => Sk.misceval.callsimArray(Sk.builtin.int_, [py(part)])));
    });

    classFor("Radio", (members) => {
        defineHandle(members, "STM32WB55");
        define(members, "name", ["self"], () => py(radioDefaultName));
        define(members, "advertise", ["self", "name", "value", "size"], (self, name, value, size) => {
            if (air.sniffing) return none; // before any check, as on the board
            if (name !== none && !Sk.builtin.checkString(name)) {
                throw new Sk.builtin.TypeError("name must be a text or None");
            }
            const label = name === none ? radioDefaultName : js(name);
            let length = 2 + new TextEncoder().encode(String(label)).length;
            if (value !== none) length += 2 + radioPayloadLength(value, size);
            if (length > radioFrameMax) {
                throw new Sk.builtin.ValueError(`frame of ${length} bytes, ${radioFrameMax} at most: shorten the name or the text`);
            }
            let sent = null;
            if (value !== none) {
                sent = Sk.builtin.checkString(value) ? js(value) : Math.round(Number(js(value)));
            }
            radioAdvertise({name: String(label), value: sent});
            return none;
        }, [none, none, py(2)]);
        define(members, "set_interval", ["self", "ms"], (_, ms) => {
            if (!Sk.builtin.checkNumber(ms)) throw new Sk.builtin.TypeError("ms must be a number");
            if (js(ms) < 20) throw new Sk.builtin.ValueError(`interval of ${js(ms)} ms, 20 ms at least`);
            air.intervalMs = Number(js(ms));
            if (air.frame) radioRefresh();
            return none;
        }, [py(100)]);
        define(members, "stop_advertising", ["self"], () => {
            radioAdvertise(null);
            return none;
        });
        define(members, "listen", ["self", "on"], (_, on) => {
            air.listening = Sk.misceval.isTrue(on);
            radioHear();
            return none;
        }, [py(true)]);
        define(members, "set_group", ["self", "group"], (_, group) => {
            const value = js(group);
            const isInt = typeof value === "boolean" || (Sk.builtin.checkInt(group) && !(group instanceof Sk.builtin.float_));
            const number = Number(value);
            if (!isInt || !(number >= 0 && number <= 255)) {
                throw new Sk.builtin.ValueError(`group is ${Sk.misceval.objectRepr(group).v}, 0 to 255 expected`);
            }
            return none;
        });
        define(members, "send", ["self", "text"], (_, text) => {
            radioCheckBody(undefined, text);
            return none;
        });
        define(members, "send_value", ["self", "name", "value"], (_, name, value) => {
            radioCheckBody(name, value);
            return none;
        });
        // Nobody else is on the air: nothing is heard, nothing is being sent, nothing to show.
        define(members, "receive", ["self"], () => none);
        define(members, "receive_frame", ["self"], () => none);
        // While sniffing, the advertisement is paused and no name is heard.
        define(members, "sniff", ["self", "on"], (_, on) => {
            const sniffing = Sk.misceval.isTrue(on);
            if (sniffing !== air.sniffing) {
                air.sniffing = sniffing;
                radioRefresh();
            }
            return none;
        }, [py(true)]);
        define(members, "sending", ["self"], () => py(false));
        define(members, "show_activity", ["self", "screen", "on"], () => none, [py(true)]);
        define(members, "scan", ["self", "duration_ms"], (_, duration) => {
            if (js(duration) <= 0) throw new Sk.builtin.ValueError("duration_ms must be > 0");
            air.table.clear();
            return Sk.misceval.chain(Simulator.sleep_ms(js(duration), 0), () => {
                radioHear(true);
                // The boards heard count as heard at the end of the scan.
                const now = Date.now();
                for (const device of air.table.values()) device.at = now;
                return py(air.table.size);
            });
        });
        define(members, "devices", ["self", "prefix"], (_, prefix) => {
            radioHear();
            const start = js(prefix);
            return new Sk.builtin.list(radioFresh()
                .map(device => device.name)
                .filter(name => name.startsWith(start))
                .map(name => py(name)));
        }, [py("")]);
        define(members, "rssi", ["self", "name"], (_, name) => radioFind(name) ? py(radioRssi) : none);
        define(members, "value", ["self", "name"], (_, name) => {
            const device = radioFind(name);
            return device && device.value !== null ? py(device.value) : none;
        });
        define(members, "received", ["self", "name"], (_, name) => {
            radioHear();
            const wanted = js(name);
            let heard = false;
            for (const device of air.table.values()) {
                if (device.isNew && device.name === wanted) {
                    device.isNew = false;
                    heard = true;
                }
            }
            return py(heard);
        });
        define(members, "set_max_age", ["self", "ms"], (_, ms) => {
            air.maxAge = Number(js(ms));
            return none;
        }, [py(3000)]);
        define(members, "end", ["self"], () => {
            radioAdvertise(null);
            air.listening = false;
            air.sniffing = false;
            air.table.clear();
            return none;
        });
    });

    let buzzerContext;
    let oscillator;
    let buzzerTimeout;
    function stopTone() {
        clearTimeout(buzzerTimeout);
        if (oscillator) {
            oscillator.stop();
            oscillator.disconnect();
            oscillator = null;
        }
    }

    Simulator.Mosaic.specific.stopSteamiTone = () => {
        stopTone();
        if (buzzerContext) {
            buzzerContext.close();
            buzzerContext = null;
        }
    };

    define(module, "tone", ["frequency", "duration_ms"], (frequency, duration) => {
        stopTone();
        const hz = js(frequency);
        if (hz <= 0) return none;
        if (!buzzerContext) {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            buzzerContext = new AudioContext();
        }
        const volume = buzzerContext.createGain();
        volume.gain.value = 0.08;
        oscillator = buzzerContext.createOscillator();
        oscillator.type = "square";
        oscillator.frequency.value = hz;
        oscillator.connect(volume);
        volume.connect(buzzerContext.destination);
        const activeOscillator = oscillator;
        oscillator.onended = () => volume.disconnect();
        oscillator.start();
        buzzerContext.resume();
        if (js(duration) > 0) {
            buzzerTimeout = setTimeout(() => {
                if (oscillator === activeOscillator) stopTone();
            }, js(duration));
        }
        return none;
    }, [py(0)]);
    define(module, "no_tone", [], () => {
        stopTone();
        return none;
    });

    function buttonSlider(name) {
        return document.getElementById("steami-" + name.toLowerCase() + "-button_slider");
    }

    function buttonPressed(name) {
        if (!buttons.includes(name)) {
            throw new Sk.builtin.ValueError("unknown button " + name);
        }
        return readSlider("steami-" + name.toLowerCase() + "-button", 0) === 1;
    }

    classFor("Buttons", (members) => {
        defineHandle(members, chips.MCP23009E);
        define(members, "__init__", ["self"], (self) => {
            self.pressEvents = new Set();
            self.releaseEvents = new Set();
            self.pressCounts = new Map();
            for (const name of buttons) {
                let pressed = buttonPressed(name);
                $(buttonSlider(name)).on("slidechange.steamiButtons", (_, ui) => {
                    const state = ui.value === 1;
                    if (state === pressed) return;
                    pressed = state;
                    if (state) {
                        self.pressEvents.add(name);
                        self.pressCounts.set(name, Math.min(255, (self.pressCounts.get(name) || 0) + 1));
                    } else {
                        self.releaseEvents.add(name);
                    }
                });
            }
            return none;
        });
        define(members, "is_pressed", ["self", "name"], (_, name) => py(buttonPressed(js(name))));
        define(members, "was_pressed", ["self", "name"], (self, name) => {
            buttonPressed(js(name)); // Validate the button name.
            return py(self.pressEvents.delete(js(name)));
        });
        define(members, "was_released", ["self", "name"], (self, name) => {
            const button = js(name);
            buttonPressed(button);
            return py(self.releaseEvents.delete(button));
        });
        define(members, "get_presses", ["self", "name"], (self, name) => {
            const button = js(name);
            buttonPressed(button);
            const presses = self.pressCounts.get(button) || 0;
            self.pressCounts.delete(button);
            return py(presses);
        });
        define(members, "wait_for_press", ["self", "timeout_ms"], (self, timeout) => {
            self.pressEvents.clear();
            const started = Date.now();
            return Sk.misceval.promiseToSuspension(new Promise((resolve) => {
                const poll = () => {
                    const name = buttons.find((button) => self.pressEvents.has(button));
                    if (name) {
                        self.pressEvents.delete(name);
                        resolve(py(name));
                    } else if (Simulator.stop_flag || (timeout !== none && Date.now() - started >= js(timeout))) {
                        resolve(none);
                    } else {
                        setTimeout(poll, 15);
                    }
                };
                poll();
            }));
        }, [none]);
    });

    // The board illustration represents the round V1c panel.
    const panelSize = () => release() === "V1c" ? 240 : 128;
    const pixels = (value) => Math.trunc(value * panelSize() / 128);
    const widgetPixels = (value) => Math.round(value * panelSize() / 240);
    const screenCenter = () => panelSize() / 2;
    let frame;
    function context() {
        const size = panelSize();
        if (!frame || frame.width !== size) {
            frame = document.createElement("canvas");
            frame.width = size;
            frame.height = size;
            frame.getContext("2d").fillRect(0, 0, frame.width, frame.height);
        }
        return frame.getContext("2d");
    }

    function color(value) {
        const rgb = js(value);
        if (typeof rgb === "number") {
            const gray = Math.max(0, Math.min(15, rgb)) * 17;
            return `rgb(${gray},${gray},${gray})`;
        }
        if (panelSize() === 128) {
            const [r, g, b] = rgb;
            const gray = ((r * 77 + g * 150 + b * 29) >> 12) * 17;
            return `rgb(${gray},${gray},${gray})`;
        }
        return "rgb(" + rgb.join(",") + ")";
    }

    function text(value, x, y, ink, align = "left", size = widgetPixels(18), maxWidth = panelSize()) {
        const ctx = context();
        ctx.font = size + "px monospace";
        ctx.textBaseline = "top";
        ctx.textAlign = align;
        ctx.fillStyle = ink;
        ctx.fillText(String(value), x, y, maxWidth);
    }

    // Text in the cells of the library: 8 px per character, 16 px high on the 240 px screen and 8 px on the 128 px one.
    function cellText(value, x, y, ink, factor = 1) {
        const ctx = context();
        const height = (panelSize() === 240 ? 16 : 8) * factor;
        ctx.save();
        ctx.translate(x, y);
        ctx.font = height + "px monospace";
        ctx.scale(8 * factor / ctx.measureText("M").width, 1);
        text(value, 0, 0, ink, "left", height, Math.max(1, ctx.measureText(value).width));
        ctx.restore();
    }

    // First and last column of the round screen on every row from top to bottom.
    function chord(top, bottom) {
        const center = screenCenter();
        const distance = Math.max(Math.abs(top - center), Math.abs(bottom - center));
        const half = Math.trunc(Math.sqrt(Math.max(0, center ** 2 - distance ** 2)));
        return [center - half, center + half];
    }

    // Letters one by one, each in its own cell: advance(letter) px wide, the capitals and the digits sitting on baseline.
    function spacedText(letters, x, baseline, ink, size, advance) {
        const ctx = context();
        ctx.save();
        ctx.font = size + "px monospace";
        ctx.textBaseline = "alphabetic";
        ctx.textAlign = "left";
        ctx.fillStyle = ink;
        const cell = ctx.measureText("M").width;
        const wide = advance("M");
        for (const letter of letters) {
            const step = advance(letter);
            ctx.save();
            // a narrow letter keeps its shape, centred in its cell
            ctx.translate(x - (wide - step) / 2, baseline);
            ctx.scale(wide / cell, 1);
            ctx.fillText(letter, 0, 0);
            ctx.restore();
            x += step;
        }
        ctx.restore();
    }

    // Longest start of a text whose rows, inked(text) = [first, last], stay in the round screen, between left and right
    // and shrink px away from the edge. Returns its letters, its width and the room it has.
    function fitText(content, inked, advance, left, right, shrink = 0, padding = 0) {
        const letters = [...content];
        for (; letters.length; letters.pop()) {
            const [start, end] = chord(...inked(letters.join("")));
            const from = Math.max(start + shrink, left);
            const to = Math.min(end - shrink, right);
            const width = letters.reduce((sum, letter) => sum + advance(letter), 0);
            if (width + padding <= to - from + 1) return {letters, width, left: from, right: to};
        }
        return {letters, width: 0, left, right};
    }

    // Rows that a text of the 240 px screen inks in its cell of 16 px, from its row y.
    const inkedRows = y => content => [y + 2, y + (/[gjpqyçÇÿ_]/.test(content) ? 14 : 11)];

    function fraction(value, min, max) {
        return max > min ? Math.max(0, Math.min(1, (value - min) / (max - min))) || 0 : 0;
    }

    function widgetText(value, y, size, width, ink = "#fff") {
        text(value, screenCenter(), pixels(y), ink, "center", pixels(size), pixels(width));
    }

    function integerLabel(value) {
        return Math.abs(value) < 1e9 ? String(Math.trunc(value)) : "--";
    }

    function drawDial(radius, tickCount, rotation, labels, hands) {
        const ctx = context();
        const center = screenCenter();
        const point = (angle, distance) => {
            const radians = (angle + rotation) * Math.PI / 180;
            return [center + Math.sin(radians) * distance, center - Math.cos(radians) * distance];
        };
        function segment(start, end, ink, width = 1) {
            ctx.lineWidth = width;
            ctx.strokeStyle = ink;
            ctx.beginPath();
            ctx.moveTo(...start);
            ctx.lineTo(...end);
            ctx.stroke();
        }
        ctx.save();
        ctx.beginPath();
        ctx.strokeStyle = "#555";
        ctx.lineWidth = 1;
        ctx.arc(center, center, radius, 0, 2 * Math.PI);
        ctx.stroke();
        for (let index = 0; index < tickCount; index++) {
            const major = index % (tickCount / 4) === 0;
            const angle = index * 360 / tickCount;
            segment(point(angle, radius - pixels(major ? 7 : 4)), point(angle, radius), major ? "#ddd" : "#888");
        }
        for (const [label, angle] of labels) {
            const [x, y] = point(angle, radius - pixels(13));
            text(label, x, y - pixels(5), "#fff", "center", pixels(10));
        }
        for (const [angle, length, width, ink] of hands) {
            if (Number.isFinite(angle)) {
                segment([center, center], point(angle, radius * length), ink, pixels(width));
            }
        }
        ctx.fillStyle = "#aaa";
        ctx.beginPath();
        ctx.arc(center, center, pixels(3), 0, 2 * Math.PI);
        ctx.fill();
        ctx.restore();
    }

    // The faces of the library, FACES of steami_screen/const.py: 6 bytes per shape, in pixels of the 240 px screen.
    // - a ring sector: centre x and y, outer and inner radius (0: a disc or a pie), start / 2 and sweep / 2 in degrees
    //   from 3 o'clock, clockwise; with the two radii swapped, it is drawn in black;
    // - a thick bar: x0, y0, x1, y1, width, 255.
    const faces = Object.fromEntries(Object.entries({
        happy: "3d7f2e20614cb37f2e20614c78843e301334",
        sad: "3d7f2e206130b37f2e207d3078e83e307426",
        surprised: "3d70221400b4b370221400b478ba160800b4",
        sleeping: "3d5c2e200f3cb35c2e200f3c78b60a0000b4",
        angry: "3d7f2e20832ab37f2e20612a508c0b0000b4a08c0b0000b478e83e307426",
        love: "2d6a120000b44d6a120000b43d942900712ca36a120000b4c36a120000b4b3942900712c78843e301334",
        skull: "7866420000b478982a0000b45d6a001400b4936a001400b4787c00141f1c7866465e24027866465e2c027866465e3402",
        neutral: "3d7f2e20614cb37f2e20614c54b19cb10eff",
        wink: "3d7f2e20614cb34a2e200f3c78843e301334",
        joy: "3d7f2e20614cb37f2e20614c78962e00005a",
        silly: "3d7f2e20614cb37f2e20614c4ea5a2a50eff8aab1700005a",
        confused: "3d7f2e20614cb37f2e20614c56bc9aa60eff",
        cool: "1264de640eff3d682800005ab3682800005a78843e301928",
        yes: "467c689e14ff689eb05214ff689e0a0000b4",
        no: "4e4ea2a214ffa24e4ea214ff",
        heart: "5a64220000b49664220000b478bc57007328"
    }).map(([name, hex]) => [name, hex.match(/../g).map(byte => parseInt(byte, 16))]));

    // round() of Python: a half goes to the even neighbour
    function round(value) {
        const near = Math.round(value);
        return near - value === 0.5 && near % 2 ? near - 1 : near;
    }

    // Cosine and sine of an angle in degrees, times 16384, as in the library
    function ray(degrees) {
        const angle = degrees * Math.PI / 180;
        return [round(16384 * Math.cos(angle)), round(16384 * Math.sin(angle))];
    }

    // Same rows of pixels as _arc_rows() of the library: the ring between inner - 1/2 and outer + 1/2, clipped to a sector
    function fillRingSector(ctx, cx, cy, outer, inner, start, sweep) {
        const sectors = [];
        if (sweep < 360) {
            const middle = start + Math.min(sweep, 180);
            sectors.push([...ray(start), ...ray(middle)]);
            if (sweep > 180) sectors.push([...ray(middle), ...ray(start + sweep)]);
        }
        for (let dy = -outer; dy <= outer; dy++) {
            const xOuter = Math.floor(Math.sqrt(Math.floor(((2 * outer + 1) ** 2 - 4 * dy * dy) / 4)));
            const hole = Math.floor(((2 * inner - 1) ** 2 - 4 * dy * dy + 3) / 4);
            const xInner = inner && hole > 0 ? Math.ceil(Math.sqrt(hole)) : 0;
            if (xInner > xOuter) continue;
            for (const [low, high] of xInner ? [[-xOuter, -xInner], [xInner, xOuter]] : [[-xOuter, xOuter]]) {
                if (!sectors.length) ctx.fillRect(cx + low, cy + dy, high - low + 1, 1);
                for (const [startX, startY, endX, endY] of sectors) {
                    let from = low;
                    let to = high;
                    const a = startX * dy;
                    if (startY > 0) to = Math.min(to, Math.floor(a / startY));
                    else if (startY < 0) from = Math.max(from, -Math.floor(a / -startY));
                    else if (a < 0) continue;
                    const b = endX * dy;
                    if (endY > 0) from = Math.max(from, Math.ceil(b / endY));
                    else if (endY < 0) to = Math.min(to, Math.floor(b / endY));
                    else if (b > 0) continue;
                    if (from <= to) ctx.fillRect(cx + from, cy + dy, to - from + 1, 1);
                }
            }
        }
    }

    // Same rows of pixels as _fill_triangle() of the library
    function fillTriangleRows(ctx, ...points) {
        const [[ax, ay], [bx, by], [cx, cy]] = points.sort((p, q) => p[1] - q[1]);
        const at = (y0, x0, y1, x1, y) => y1 === y0 ? x0 : x0 + Math.floor((x1 - x0) * (y - y0) / (y1 - y0));
        for (let y = ay; y <= cy; y++) {
            const long = at(ay, ax, cy, cx, y);
            const short = y < by ? at(ay, ax, by, bx, y) : at(by, bx, cy, cx, y);
            ctx.fillRect(Math.min(long, short), y, Math.abs(long - short) + 1, 1);
        }
    }

    function drawFaceShapes(ctx, shapes, compact, ink) {
        const unit = panelSize() * (compact ? 8 : 11) / 2640;
        const centerX = panelSize() / 2;
        const centerY = centerX - (compact ? Math.floor(panelSize() / 32) : 0);
        for (let i = 0; i < shapes.length; i += 6) {
            const [x, y, p, q, a, b] = shapes.slice(i, i + 6);
            const x0 = centerX + (x - 120) * unit;
            const y0 = centerY + (y - 120) * unit;
            if (b === 255) {
                // Two triangles; (across, down) is half the width, across the bar
                const x1 = centerX + (p - 120) * unit;
                const y1 = centerY + (q - 120) * unit;
                const half = a * unit / 2 / Math.sqrt((x1 - x0) ** 2 + (y1 - y0) ** 2);
                const across = (y0 - y1) * half;
                const down = (x1 - x0) * half;
                const side = [[round(x0 + across), round(y0 + down)], [round(x1 - across), round(y1 - down)]];
                ctx.fillStyle = ink;
                fillTriangleRows(ctx, ...side, [round(x0 - across), round(y0 - down)]);
                fillTriangleRows(ctx, ...side, [round(x1 + across), round(y1 + down)]);
            } else {
                ctx.fillStyle = p < q ? "#000" : ink;
                fillRingSector(ctx, round(x0), round(y0), round(Math.max(p, q) * unit), round(Math.min(p, q) * unit), 2 * a, 2 * b);
            }
        }
    }

    classFor("Screen", (members) => {
        defineHandle(members, screenChip);
        const glyphFactor = () => panelSize() === 240 ? 2 : 1;
        define(members, "__init__", ["self"], self => {
            const size = panelSize();
            for (const [name, value] of Object.entries({width: size, height: size,
                radius: size / 2, k: glyphFactor(), max_chars: size === 240 ? 30 : 16})) {
                Sk.abstr.sattr(self, py(name), py(value));
            }
            Sk.abstr.sattr(self, py("center"), new Sk.builtin.tuple([py(size / 2), py(size / 2)]));
            return none;
        });
        define(members, "text_width", ["self", "text", "scale"], (_, value, scale) =>
            py([...js(value)].length * 8 * Math.max(1, js(scale))), [py(1)]);
        define(members, "text_height", ["self", "scale"], (_, scale) =>
            py(8 * glyphFactor() * Math.max(1, js(scale))), [py(1)]);
        define(members, "begin", ["self"], self => {
            context();
            return startHandle(self, screenChip);
        });
        define(members, "u", ["self", "v"], (_, v) => py(pixels(js(v))));
        define(members, "clear", ["self", "color"], (_, ink) => {
            const ctx = context();
            ctx.fillStyle = color(ink);
            ctx.fillRect(0, 0, frame.width, frame.height);
            return none;
        }, [black]);
        function showFrame(rotated = false, inverted = false, top = 0, rows = context().canvas.height) {
            context();
            const canvas = document.querySelector(".canvas-steami-screen");
            if (!canvas) throw new Sk.builtin.RuntimeError("STeaMi screen is unavailable");
            if (canvas.width !== frame.width || canvas.height !== frame.height) {
                canvas.width = frame.width;
                canvas.height = frame.height;
            }
            const target = canvas.getContext("2d");
            target.save();
            if (rotated) target.setTransform(-1, 0, 0, -1, canvas.width, canvas.height);
            if (inverted) target.filter = "invert(1)";
            target.drawImage(frame, 0, top, frame.width, rows, 0, top, frame.width, rows);
            target.restore();
            return none;
        }
        define(members, "show", ["self"], () => showFrame());
        define(members, "show_rows", ["self", "y", "h"], (_, y, h) => {
            context();
            const top = Math.max(0, js(y));
            const bottom = Math.min(frame.height, js(y) + js(h));
            return bottom > top ? showFrame(false, false, top, bottom - top) : none;
        });
        define(members, "_show_frame", ["self", "rotated", "inverted"],
            (_, rotated, inverted) => showFrame(js(rotated), js(inverted)));
        define(members, "_scroll_frame", ["self", "x", "y"], (_, x, y) => {
            const ctx = context();
            const image = ctx.getImageData(0, 0, frame.width, frame.height);
            ctx.putImageData(image, js(x), js(y));
            return none;
        });
        define(members, "text", ["self", "text", "at", "color", "scale"], (_, value, at, ink, scale) => {
            const position = js(at);
            const content = js(value);
            const factor = Math.max(1, js(scale));
            const height = 8 * glyphFactor() * factor;
            let x, y;
            if (Array.isArray(position)) {
                [x, y] = position;
            } else {
                const center = screenCenter();
                const width = [...content].length * 8 * factor;
                const halfWidth = Math.min(width / 2, center);
                const inset = Math.max(pixels(16 * factor + 4), center - Math.sqrt(center ** 2 - halfWidth ** 2) + 2);
                const sideMargin = pixels(8);
                x = position.includes("W") ? sideMargin
                    : position.includes("E") && position !== "CENTER" ? panelSize() - sideMargin - width
                    : center - width / 2;
                y = position.includes("N") && position !== "CENTER" ? inset
                    : position.includes("S") ? panelSize() - inset - height
                    : center - height / 2;
            }
            cellText(content, x, y, color(ink), factor);
            return none;
        }, [py("CENTER"), white, py(1)]);
        // The library's scroll(): the rows of the middle band are cleared to black and the text slides in from the
        // right, 2 px per frame, 8 px per character, one frame shown per step; blocking, the band stays black. Only the
        // rows of the band are shown, and a value that is false (None, 0) draws nothing, as in the library.
        define(members, "scroll", ["self", "text", "delay_ms", "color"], (_, value, delay, ink) => {
            if (!Sk.misceval.isTrue(value)) return none;
            if (!(value instanceof Sk.builtin.str)) {
                throw new Sk.builtin.TypeError("object of type '" + Sk.abstr.typeName(value) + "' has no len()");
            }
            if (!(delay instanceof Sk.builtin.int_ || delay instanceof Sk.builtin.float_)) {
                throw new Sk.builtin.TypeError("delay_ms must be a number");
            }
            const content = [...js(value)];
            if (!content.length) return none;
            const size = panelSize();
            const height = 8 * glyphFactor();
            const advance = 8;
            const step = 2;
            const top = Math.floor(size / 2) - Math.floor(height / 2);
            const frames = Math.ceil((size + content.length * advance) / step);
            const ink2 = color(ink === none ? white : ink);
            const drawFrame = (i) => {
                const x = size - i * step;
                const ctx = context();
                ctx.fillStyle = color(black);
                ctx.fillRect(0, top, size, height);
                const first = Math.max(0, Math.floor(-x / advance));
                const last = Math.min(content.length, Math.floor((size - x + advance - 1) / advance));
                if (first < last) {
                    const part = content.slice(first, last).join("");
                    cellText(part, x + first * advance, top, ink2);
                }
                showFrame(false, false, top, height);
            };
            const run = (i) => {
                drawFrame(i);
                if (i >= frames) return none;
                return Sk.misceval.chain(Simulator.sleep_ms(Math.max(0, js(delay)), 0), () => run(i + 1));
            };
            return run(1);
        }, [py(80), white]);
        define(members, "pixel", ["self", "x", "y", "color"], (_, x, y, ink) => {
            const ctx = context();
            ctx.fillStyle = color(ink);
            ctx.fillRect(js(x), js(y), 1, 1);
            return none;
        }, [white]);
        define(members, "line", ["self", "x1", "y1", "x2", "y2", "color"], (_, x1, y1, x2, y2, ink) => {
            const ctx = context();
            ctx.strokeStyle = color(ink);
            ctx.beginPath();
            ctx.moveTo(js(x1) + 0.5, js(y1) + 0.5);
            ctx.lineTo(js(x2) + 0.5, js(y2) + 0.5);
            ctx.stroke();
            return none;
        }, [white]);
        define(members, "circle", ["self", "x", "y", "r", "color", "fill"], (_, x, y, radius, ink, fill) => {
            const ctx = context();
            ctx.beginPath();
            ctx.arc(js(x), js(y), Math.max(0, js(radius)), 0, 2 * Math.PI);
            if (js(fill)) {
                ctx.fillStyle = color(ink);
                ctx.fill();
            } else {
                ctx.strokeStyle = color(ink);
                ctx.stroke();
            }
            return none;
        }, [white, py(false)]);
        define(members, "rect", ["self", "x", "y", "w", "h", "color", "fill"], (_, x, y, w, h, ink, fill) => {
            const ctx = context();
            if (js(fill)) {
                ctx.fillStyle = color(ink);
                ctx.fillRect(js(x), js(y), js(w), js(h));
            } else {
                ctx.strokeStyle = color(ink);
                ctx.strokeRect(js(x) + 0.5, js(y) + 0.5, js(w), js(h));
            }
            return none;
        }, [white, py(false)]);
        define(members, "triangle", ["self", "x0", "y0", "x1", "y1", "x2", "y2", "color", "fill"],
            (_, x0, y0, x1, y1, x2, y2, ink, fill) => {
                const ctx = context();
                ctx.save();
                ctx.beginPath();
                ctx.moveTo(js(x0) + 0.5, js(y0) + 0.5);
                ctx.lineTo(js(x1) + 0.5, js(y1) + 0.5);
                ctx.lineTo(js(x2) + 0.5, js(y2) + 0.5);
                ctx.closePath();
                if (js(fill)) {
                    ctx.fillStyle = color(ink);
                    ctx.fill();
                } else {
                    ctx.strokeStyle = color(ink);
                    ctx.lineWidth = 1;
                    ctx.stroke();
                }
                ctx.restore();
                return none;
            }, [white, py(false)]);
        define(members, "arc", ["self", "cx", "cy", "r", "start_deg", "sweep_deg", "color", "width"],
            (_, x, y, radius, start, sweep, ink, width) => {
                const outer = js(radius);
                const span = Math.min(360, js(sweep));
                const thickness = js(width);
                const startDeg = js(start);
                if (![outer, span, thickness, startDeg].every(Number.isFinite)
                    || outer < 0 || span <= 0 || thickness <= 0) return none;
                const angle = (startDeg - 90) * Math.PI / 180;
                const end = angle + span * Math.PI / 180;
                const ctx = context();
                const inner = Math.max(0, outer - thickness + 1);
                const cx = js(x);
                const cy = js(y);
                ctx.beginPath();
                ctx.arc(cx, cy, outer + 0.5, angle, end);
                if (inner > 0) ctx.arc(cx, cy, inner - 0.5, end, angle, true);
                else ctx.lineTo(cx, cy);
                ctx.closePath();
                ctx.fillStyle = color(ink);
                ctx.fill();
                return none;
            }, [white, py(1)]);
        define(members, "title", ["self", "text", "color"], (_, value, ink) => {
            text(js(value), screenCenter(), widgetPixels(37), color(ink), "center", widgetPixels(18), widgetPixels(116));
            return none;
        }, [py([153, 153, 153])]);
        // The library's place of a text at a cardinal position, _at(): width px wide, factor times the 8 px letters of the
        // 128 px screen, with the margins of the factor `margin`.
        function cardinal(at, width, factor, margin = factor) {
            const size = panelSize();
            const center = screenCenter();
            const k = glyphFactor();
            const half = k > 1 ? Math.min(Math.floor(width / 2), 52) : Math.floor(width / 2);
            const row = k === 1 && half >= center ? center : Math.max(
                center - Math.trunc(Math.sqrt(center ** 2 - half ** 2)) + 2,
                Math.floor((16 * margin + 4 * k) * size / (128 * k)));
            const side = Math.floor((8 * margin + 4 * k) * size / (128 * k));
            const x = ["NW", "W", "SW"].includes(at) ? side
                : ["NE", "E", "SE"].includes(at) ? size - side - width : center - Math.floor(width / 2);
            const y = ["N", "NE", "NW"].includes(at) ? row
                : ["S", "SE", "SW"].includes(at) ? size - row - 8 * factor
                : k === 1 ? center - 4 * factor : pixels(64 - 4 * Math.floor(factor / k));
            return [x, y];
        }

        // value() on the 128 px screen: letters of 8 px, scale times for the value, the label above and the unit below.
        function smallValue(content, unit, at, label, ink, scale, offset) {
            const width = [...content].length * 8 * scale;
            const height = 8 * scale;
            const block = unit ? height + Math.floor(height / 3) + 8 : height;
            const middle = {CENTER: 64, W: 32, E: 96}[at];
            const [x, y] = middle ? [middle - Math.floor(width / 2), 64 - Math.floor(block / 2) + offset]
                : cardinal(at, width, scale);
            const beside = (text, top, shade) =>
                cellText(text, x + Math.floor(width / 2) - [...text].length * 4, top, shade);
            if (label) beside(label, y - 12, "#999");
            spacedText(content, x, y + 7 * scale, ink, 9.6 * scale, () => 8 * scale);
            if (unit) beside(unit, y + height, "#bbb");
        }

        // value() on the 240 px screen: digits 1.5 times larger, made smaller until they fit the round screen or their half
        // of it, on the row of the centre with or without a unit.
        function largeValue(content, unit, at, label, ink, scale, offset) {
            const size = panelSize();
            const center = screenCenter();
            const letters = [...content];
            const digits = /^[ +\-.:0-9]*$/.test(content);
            const advanceOf = factor => letter => ".:".includes(letter) ? 2 * factor : 4 * factor;
            const widthOf = (text, factor) => text.reduce((sum, letter) => sum + advanceOf(factor)(letter), 0);
            const side = at === "W" || at === "E";
            const corner = ["NE", "NW", "SE", "SW"].includes(at);
            const half = [at === "E" ? center + pixels(3) + 1 : 0, at === "W" ? center - pixels(3) - 1 : size - 1];
            const inked = (y, factor) => () => digits
                ? [y + Math.floor(8 * factor / 6), y + Math.floor(8 * factor * 19 / 24) - 1]
                : [y + factor, y + 6 * factor - 1];
            let factor = 3 * scale;
            let x, y, width, room, fit;
            for (; ; factor--) {
                if (factor > 2 && factor % 2 && !(digits && factor % 3 === 0)) continue; // no letters of that size
                width = widthOf(letters, factor);
                [x, y] = cardinal(at, width, factor, Math.min(factor, 2 * scale));
                if (!corner && at !== "N" && at !== "S") y = center + pixels(offset) - 4 * factor;
                room = [0, size - 1];
                if (side || corner) {
                    const [left, right] = chord(y, y + 8 * factor - 1);
                    room = [Math.max(left + 2, half[0]), Math.min(right - 2, half[1])];
                }
                fit = fitText(content, inked(y, factor), advanceOf(factor), ...room, 0, side || corner ? 0 : pixels(4));
                const fits = side ? Math.max(width, widthOf([..."88.8"], factor)) <= room[1] - room[0] + 1
                    : corner ? x >= room[0] && x + width - 1 <= room[1] : fit.letters.length === letters.length;
                if (fits || factor <= 2) break;
            }
            // Centred on the screen, in the half of its side, or from the corner.
            const placed = (axis, {left, right, width: wide}) =>
                Math.max(left, Math.min(axis - Math.floor(wide / 2), right - wide + 1));
            const middle = ({left, right}) => side ? Math.floor((left + right + 1) / 2) : center;
            const start = corner ? Math.max(fit.left, Math.min(at[1] === "E" ? x + width - fit.width : x, fit.right - fit.width + 1))
                : placed(middle(fit), fit);
            const around = found => placed(corner ? start + Math.floor(fit.width / 2) : middle(found), found);
            const shrink = side || corner ? 2 : 0;
            if (label) {
                const labelAt = top => fitText(label, text => [top + 1, top + (/[gjpqyçÇÿ_]/.test(text) ? 11 : 8)],
                    () => 6, ...half, shrink);
                let top = y - pixels(4) - 12;
                let found = labelAt(top);
                if (!found.letters.length) {
                    // too close to the edge: the row, nearer the value, that keeps the most letters
                    for (let lower = top + 1; lower <= y - 12; lower++) {
                        const other = labelAt(lower);
                        if (other.letters.length > found.letters.length) [top, found] = [lower, other];
                    }
                }
                spacedText(found.letters, around(found), top + 9, "#999", 11, () => 6);
            }
            spacedText(fit.letters, start, y + factor * (digits ? 19 / 3 : 6), ink, 20 * factor / 3, advanceOf(factor));
            if (unit) {
                const top = y + 7 * factor;
                const found = fitText(unit, inkedRows(top), () => 8, ...half, shrink);
                cellText(found.letters.join(""), around(found), top, "#bbb");
            }
        }

        // The library's value(), v0.97.1.
        define(members, "value", ["self", "val", "unit", "at", "label", "color", "scale", "y_offset"],
            (_, value, unit, at, label, ink, scale, offset) => {
                // str() of the simulator writes 20.0 as "20", the board writes "20.0"
                const content = !(value instanceof Sk.builtin.float_) ? js(new Sk.builtin.str(value))
                    : Math.abs(js(value)) < 1e9 ? value.str$(10, true) : "--";
                const draw = glyphFactor() > 1 ? largeValue : smallValue;
                draw(content, js(unit), js(at), js(label), color(ink), Math.max(1, js(scale)), js(offset));
                return none;
            }, [none, py("CENTER"), none, white, py(2), py(0)]);
        define(members, "bar", ["self", "val", "max_val", "y_offset", "color"], (_, value, max, offset, ink) => {
            const ctx = context();
            const x = pixels(20);
            const y = screenCenter() + pixels(20 + js(offset));
            const width = panelSize() - 2 * x;
            const height = pixels(8);
            ctx.fillStyle = "#333";
            ctx.fillRect(x, y, width, height);
            ctx.fillStyle = color(ink);
            ctx.fillRect(x, y, width * fraction(js(value), 0, js(max)), height);
            return none;
        }, [py(100), py(0), py([187, 187, 187])]);
        define(members, "gauge", ["self", "val", "min_val", "max_val", "color", "arc_width"],
            (_, value, min, max, ink, width) => {
                const ctx = context();
                const cx = screenCenter();
                const cy = screenCenter();
                const thickness = width === none ? Math.max(5, Math.floor(cx / 9)) : js(width);
                const inset = panelSize() > 128 ? pixels(4) : 1;
                const radius = cx - thickness / 2 - inset;
                const start = 0.75 * Math.PI;
                const span = 1.5 * Math.PI;
                const ratio = fraction(js(value), js(min), js(max));
                const arc = (end, stroke, lineWidth) => {
                    ctx.strokeStyle = stroke;
                    ctx.lineWidth = lineWidth;
                    ctx.beginPath();
                    ctx.arc(cx, cy, radius, start, end);
                    ctx.stroke();
                };
                ctx.save();
                arc(start + span, "#555", thickness);
                if (ratio > 0) {
                    arc(start + span * ratio, color(ink), thickness + 2);
                }
                ctx.restore();
                const rLabel = radius - thickness - pixels(10) + (panelSize() > 128 ? thickness / 2 : 0);
                const labelText = (v) => (typeof v === "number" && Math.abs(v) < 1e9 ? String(Math.trunc(v)) : "--");
                for (const [label, deg] of [[labelText(js(min)), 143], [labelText(js(max)), 397]]) {
                    const a = deg * Math.PI / 180;
                    const px = cx + rLabel * Math.cos(a);
                    const py = cy + rLabel * Math.sin(a);
                    text(label, px, py, "#888", "center", widgetPixels(12), widgetPixels(40));
                }
                return none;
            }, [py(0), py(100), py([187, 187, 187]), none]);

        const subtitle = (_, ink, lines) => {
            const values = js(lines);
            const firstRow = 105 - (values.length - 1) * 11;
            for (const [index, value] of values.entries()) {
                const y = firstRow + 11 * index;
                const halfChord = Math.sqrt(Math.max(0, 64 ** 2 - (y + 9 - 64) ** 2));
                if (y >= 0) widgetText(value, y, 9, Math.max(1, 2 * halfChord - 4), color(ink));
            }
            return none;
        };
        subtitle.co_varargs = true;
        subtitle.co_argcount = 1;
        subtitle.co_kwonlyargcount = 1;
        subtitle.$kwdefs = [py([102, 102, 102])];
        define(members, "subtitle", ["self", "color"], subtitle);

        define(members, "graph", ["self", "data", "min_val", "max_val", "color"], (_, data, min, max, ink) => {
            const values = js(data);
            const low = js(min);
            const high = js(max);
            widgetText(integerLabel(values.at(-1)), 27, 11, 76);

            const ctx = context();
            const x = pixels(25);
            const y = pixels(39);
            const width = pixels(81);
            const height = pixels(50);
            ctx.save();
            ctx.lineWidth = 1;
            ctx.strokeStyle = "#777";
            ctx.strokeRect(x, y, width, height);
            text(integerLabel(high), x + 3, y + 3, "#aaa", "left", pixels(8), pixels(33));
            text(integerLabel(low), x + 3, y + height - pixels(9), "#aaa", "left", pixels(8), pixels(33));
            if (values.length > 1 && high > low) {
                ctx.strokeStyle = color(ink);
                ctx.lineWidth = pixels(1);
                ctx.beginPath();
                let previous = false;
                for (const [index, value] of values.entries()) {
                    if (Number.isNaN(value)) {
                        previous = false;
                        continue;
                    }
                    const px = x + index * width / (values.length - 1);
                    const py = y + height * (1 - fraction(value, low, high));
                    if (previous) ctx.lineTo(px, py);
                    else ctx.moveTo(px, py);
                    previous = true;
                }
                ctx.stroke();
            }
            ctx.restore();
            return none;
        }, [py(0), py(100), py([187, 187, 187])]);

        // The library's menu(), v0.97.1: a row every 14 px of the 128 grid, each item centred on the screen, or placed
        // after the marker and cut at the edge of the round screen when it is too wide.
        define(members, "menu", ["self", "items", "selected", "color"], (_, items, selected, ink) => {
            const labels = js(items);
            const active = js(selected);
            const size = panelSize();
            const large = size === 240;
            const center = screenCenter();
            const cell = 8 * glyphFactor();
            const rowTop = row => pixels(35 + 14 * row);
            const rowChord = row => chord(rowTop(row), rowTop(row) + cell - 1);
            let visible = Math.min(labels.length, Math.floor((size - 40) / 14));
            if (large) {
                // the rows that hold the marker and ten characters
                visible = 0;
                while (visible < labels.length && rowTop(visible) + cell <= size) {
                    const [left, right] = rowChord(visible);
                    if (right - left + 1 < 12 * 8) break;
                    visible++;
                }
            }
            // On the grey screen, an ink too close to the grey of the bar is made lighter.
            const activeInk = () => {
                const shown = color(ink);
                const level = Number(shown.match(/\d+/)[0]) / 17;
                return large || level >= 10 ? shown : color(py(10));
            };
            const start = Math.max(0, Math.min(active - Math.floor(visible / 2), labels.length - visible));
            const ctx = context();
            for (let row = 0; row < visible; row++) {
                const index = start + row;
                const y = rowTop(row);
                let [left, right] = rowChord(row);
                let shade = color(py([153, 153, 153]));
                if (index === active) {
                    ctx.fillStyle = color(py([102, 102, 102]));
                    ctx.fillRect(pixels(15), y - pixels(2), size - pixels(30), pixels(14));
                    shade = activeInk();
                    const marker = Math.max(left, pixels(16));
                    cellText(">", marker, y, shade);
                    left = marker + (large ? 16 : 9);
                }
                const label = String(labels[index]);
                const {letters, width, right: end} = large ? fitText(label, inkedRows(y), () => 8, left, size - 1, 2)
                    : fitText(label, () => [y, y + cell - 1], () => 8, left, right);
                cellText(letters.join(""), Math.max(left, Math.min(center - width / 2, end - width + 1)), y, shade);
            }
            return none;
        }, [py(0), white]);

        define(members, "compass", ["self", "heading", "color"], (_, heading, ink) => {
            const value = js(heading);
            const hasHeading = Number.isFinite(value);
            drawDial(pixels(52), 24, hasHeading ? -Math.round(value % 360) : 0,
                [["N", 0], ["E", 90], ["S", 180], ["W", 270]],
                hasHeading ? [[0, 0.62, 3, color(ink)], [180, 0.40, 2, "#888"]] : []);
            return none;
        }, [light]);

        define(members, "watch", ["self", "hours", "minutes", "seconds", "color"], (_, hours, minutes, seconds, ink) => {
            const h = js(hours);
            const m = js(minutes);
            const s = js(seconds);
            drawDial(pixels(56), 12, 0, [["12", 0], ["3", 90], ["6", 180], ["9", 270]], [
                [30 * (h % 12 + m / 60), 0.5, 4, color(ink)],
                [6 * (m + s / 60), 0.75, 3, color(ink)],
                [6 * s, 0.85, 1, "#aaa"]
            ]);
            return none;
        }, [py(0), light]);

        define(members, "face", ["self", "expression", "compact", "color"], (_, expression, compact, ink) => {
            const face = js(expression);
            const bitmap = typeof face === "string" ? (Object.hasOwn(faces, face) ? faces[face] : null)
                : face instanceof Uint8Array ? [...face] : face;
            if (!Array.isArray(bitmap)) return none;
            if (bitmap.length % 6 === 0) {
                drawFaceShapes(context(), bitmap, js(compact), color(ink));
                return none;
            }
            const size = Math.floor(panelSize() * (js(compact) ? 1 / 16 : 11 / 128));
            const x = screenCenter() - 4 * size;
            const y = x - (js(compact) ? Math.floor(size / 2) : 0);
            const ctx = context();
            ctx.fillStyle = color(ink);
            for (const [row, bits] of bitmap.entries()) {
                for (let col = 0; col < 8; col++) {
                    if (bits & (0x80 >> col)) ctx.fillRect(x + col * size, y + row * size, size, size);
                }
            }
            return none;
        }, [py(false), py([255, 255, 0])]); // the yellow of the idle eyes, as in v0.69.0
    });
    return module;
};
