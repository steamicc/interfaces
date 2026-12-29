const $builtinmodule = function () {
    const vl53l1x = {};
    const none = Sk.builtin.none.none$;
    const integer = value => new Sk.builtin.int_(value);
    const intervalMs = 50;
    const budgetsMs = [15, 20, 33, 50, 100, 200, 500];
    const maxPeriodMs = 1000;
    const shortMaxMm = 1300; // the short mode sees up to about 1.3 m

    vl53l1x.VL53L1X = Sk.misceval.buildClass(vl53l1x, (_globals, locals) => {
        function method(name, parameters, implementation, defaults = []) {
            implementation.co_varnames = ["self", ...parameters];
            implementation.$defaults = defaults;
            locals[name] = new Sk.builtin.func(implementation);
        }

        function start(self) {
            if (self.powered && !self.ranging) {
                self.ranging = true;
                self.nextSample = performance.now() + (self.periodMs || intervalMs);
            }
            return none;
        }

        function stop(self) {
            self.ranging = false;
            return none;
        }

        // Until set_continuous(), and again after reset() or power_off()
        function oneShot(self) {
            self.periodMs = 0;
            self.maxMm = Infinity;
            return stop(self);
        }

        // As the driver: 0 and range status 2 (signal failed) when no target
        // is seen, which the slider gives at 0 mm; 255 until a measure.
        // After set_continuous(), a read waits for the next measure.
        function distance(self) {
            self.rangeStatus = 255;
            if (!self.powered) throw new Sk.builtin.OSError("VL53L1X is powered off");
            start(self);
            if (!self.periodMs) return measure(self);
            const wait = Math.max(0, self.nextSample - performance.now());
            return Sk.misceval.chain(Simulator.sleep_ms(wait, 0), () => measure(self));
        }

        function measure(self) {
            self.nextSample = performance.now() + (self.periodMs || intervalMs);
            const value = Math.round(document.getElementById("vl53l1x")
                ? Number(Simulator.getSliderValue("vl53l1x", "")) : 500);
            self.rangeStatus = value > 0 && value <= self.maxMm ? 0 : 2;
            return integer(self.rangeStatus === 0 ? value : 0);
        }

        method("__init__", ["i2c", "address"], (self, i2c, address) => {
            self.i2c = i2c;
            self.address = address;
            self.powered = true;
            self.rangeStatus = 255;
            self.budgetMs = 100;
            return oneShot(self);
        }, [integer(0x29)]);
        method("set_continuous", ["budget_ms", "period_ms", "mode"], (self, budget, period, mode) => {
            const budgetMs = Sk.ffi.remapToJs(budget);
            const range = Sk.ffi.remapToJs(mode);
            if (range !== "short" && range !== "long") {
                throw new Sk.builtin.ValueError("mode must be 'short' or 'long'");
            }
            if (!budgetsMs.includes(budgetMs) || (budgetMs === 15 && range === "long")) {
                throw new Sk.builtin.ValueError("budget_ms must be 20, 33, 50, 100, 200, 500 or, in short mode, 15");
            }
            const periodMs = period === none ? budgetMs + 5 : Math.trunc(Sk.ffi.remapToJs(period));
            if (!(periodMs >= budgetMs && periodMs <= maxPeriodMs)) {
                throw new Sk.builtin.ValueError("period_ms must be budget_ms to 1000");
            }
            stop(self);
            // As the driver: the measure under way ends before the new settings.
            return Sk.misceval.chain(Simulator.sleep_ms(self.budgetMs + 10, 0), () => {
                self.budgetMs = budgetMs;
                self.periodMs = periodMs;
                self.maxMm = range === "short" ? shortMaxMm : Infinity;
                return start(self);
            });
        }, [integer(100), none, new Sk.builtin.str("long")]);
        method("device_id", [], self => integer(self.powered ? 0xEACC : 0));
        method("reset", [], self => {
            self.powered = true;
            self.budgetMs = 100;
            return oneShot(self);
        });
        method("power_off", [], self => {
            self.powered = false;
            return oneShot(self);
        });
        method("power_on", [], self => {
            self.powered = true;
            return none;
        });
        method("start_ranging", [], start);
        method("stop_ranging", [], stop);
        method("data_ready", [], self =>
            new Sk.builtin.bool(self.ranging && performance.now() >= self.nextSample));
        method("distance_mm", [], distance);
        method("range_status", [], self => integer(self.rangeStatus));
        method("read", [], distance);
    }, "VL53L1X", []);
    return vl53l1x;
};
