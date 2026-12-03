const $builtinmodule = function () {
    const vl53l1x = {};
    const none = Sk.builtin.none.none$;
    const integer = value => new Sk.builtin.int_(value);
    const intervalMs = 50;

    vl53l1x.VL53L1X = Sk.misceval.buildClass(vl53l1x, (_globals, locals) => {
        function method(name, parameters, implementation, defaults = []) {
            implementation.co_varnames = ["self", ...parameters];
            implementation.$defaults = defaults;
            locals[name] = new Sk.builtin.func(implementation);
        }

        function start(self) {
            if (self.powered && !self.ranging) {
                self.ranging = true;
                self.nextSample = performance.now() + intervalMs;
            }
            return none;
        }

        function stop(self) {
            self.ranging = false;
            return none;
        }

        function distance(self) {
            if (!self.powered) throw new Sk.builtin.OSError("VL53L1X is powered off");
            start(self);
            self.nextSample = performance.now() + intervalMs;
            const value = document.getElementById("vl53l1x")
                ? Number(Simulator.getSliderValue("vl53l1x", "")) : 500;
            return integer(Math.round(value));
        }

        method("__init__", ["i2c", "address"], (self, i2c, address) => {
            self.i2c = i2c;
            self.address = address;
            self.powered = true;
            return stop(self);
        }, [integer(0x29)]);
        method("device_id", [], self => integer(self.powered ? 0xEACC : 0));
        method("reset", [], self => {
            self.powered = true;
            return stop(self);
        });
        method("power_off", [], self => {
            self.powered = false;
            return stop(self);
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
        method("read", [], distance);
    }, "VL53L1X", []);
    return vl53l1x;
};
