function getSpecificCompleterTrees() {
    const tree = {};
    const typeTree = {};
    const decorators = {};

    // Every module, class and signature below follows micropython-steami-lib:
    // .github/scripts/check-steami-autocomplete.py compares them with its sources.

    // Split "a, b=(1, 2), *c" at its top-level commas.
    function splitParams(params) {
        const out = [];
        let depth = 0;
        let current = "";
        for (const ch of params) {
            if ("([{".includes(ch)) depth++;
            if (")]}".includes(ch)) depth--;
            if (ch === "," && depth === 0) {
                out.push(current.trim());
                current = "";
            } else {
                current += ch;
            }
        }
        if (current.trim()) out.push(current.trim());
        return out;
    }

    // A function or method from its signature as the library writes it: the
    // snippet asks for the required parameters, by name ("*lines" as "lines").
    function fn(signature, returns, description) {
        const name = signature.slice(0, signature.indexOf("("));
        const required = splitParams(signature.slice(name.length + 1, -1))
            .filter((param) => !param.includes("=") && param !== "*" && !param.startsWith("**"))
            .map((param) => param.replace(/^\*/, ""));
        const placeholders = required.map((param, index) => "${" + (index + 1) + ":" + param + "}");
        const item = {
            value: name,
            meta: "-- <function>",
            title: signature,
            snippet: name + "(" + placeholders.join(", ") + ")"
        };
        if (returns) item.returns = returns;
        if (description) item.description = description;
        return item;
    }

    // The class entry and its constructor entry. options: description (of
    // the class), constructorDescription (defaults to that of the class),
    // parents (the classes it extends, nearest first).
    function cls(signature, meta, options = {}) {
        const name = signature.slice(0, signature.indexOf("("));
        const item = { value: name, meta, kind: "class" };
        const constructor = {
            ...fn(signature, name, options.constructorDescription || options.description),
            value: name + "()",
            meta: "constructor"
        };
        if (options.description) item.description = options.description;
        if (options.parents) {
            item.extends = options.parents;
            constructor.extends = options.parents;
        }
        return [item, constructor];
    }

    // A constant or an attribute.
    function attr(value, returns, meta, description) {
        const item = { value, meta: meta || "constant" };
        if (returns) item.returns = returns;
        if (description) item.description = description;
        return item;
    }

    // ----------------------------------------------------------------------
    // ssd1327
    // ----------------------------------------------------------------------

    tree.ssd1327 = [
        attr("SET_DISP_OFFSET", "int", "ssd1327", "SSD1327_SET_DISP_OFFSET"),
        attr("SET_SEG_REMAP", "int", "ssd1327", "SSD1327_SET_SEG_REMAP"),
        ...cls("SSD1327(width=128, height=128)", "ssd1327", { description: "SSD1327_CLASS_SSD1327" }),
        ...cls("SSD1327_I2C(width, height, i2c, address=0x3C)", "ssd1327", {
            description: "SSD1327_CLASS_SSD1327_I2C", parents: "SSD1327"
        }),
        // SSD1327_SPI is in ssd1327.device only: its members come through typeTree.
        ...cls("WS_OLED_128X128_I2C(i2c, address=0x3C)", "ssd1327", {
            description: "SSD1327_CLASS_WS_OLED_128X128_I2C", parents: ["SSD1327_I2C", "SSD1327"]
        }),
        ...cls("WS_OLED_128X128_SPI(spi, dc, res, cs)", "ssd1327", {
            description: "SSD1327_CLASS_WS_OLED_128X128_SPI", parents: ["SSD1327_SPI", "SSD1327"]
        }),
        {
            value: "const", meta: "ssd1327", kind: "submodule", content: [
                { value: "SET_SEG_REMAP", description: "SSD1327_SET_SEG_REMAP", returns: "int" },
                { value: "SET_DISP_OFFSET", description: "SSD1327_SET_DISP_OFFSET", returns: "int" }
            ]
        }
    ];

    typeTree.SSD1327 = [
        fn("init_display()", null, "SSD1327_INIT_DISPLAY"),
        fn("power_off()", null, "SSD1327_POWEROFF"),
        fn("power_on()", null, "SSD1327_POWERON"),
        fn("contrast(contrast)", null, "SSD1327_CONTRAST"),
        fn("rotate(rotate)", null, "SSD1327_ROTATE"),
        fn("invert(invert)", null, "SSD1327_INVERT"),
        fn("show()", null, "SSD1327_SHOW"),
        fn("show_rows(y, h)", null),
        fn("lookup(data)", null, "SSD1327_LOOKUP"),
        fn("linear_lookup()", null),
        fn("fill(col)", null, "SSD1327_FILL"),
        fn("pixel(x, y, col)", null, "SSD1327_PIXEL"),
        fn("line(x1, y1, x2, y2, col)", null, "SSD1327_LINE"),
        fn("scroll(dx, dy)", null, "SSD1327_SCROLL"),
        fn("text(string, x, y, col=15)", null, "SSD1327_TEXT"),
        fn("fill_rect(x, y, w, h, col)", null),
        fn("write_cmd()", null, "SSD1327_WRITE_CMD"),
        fn("write_data()", null, "SSD1327_WRITE_DATA")
    ];
    typeTree.SSD1327_I2C = [
        fn("write_cmd(cmd)", null, "SSD1327_I2C_WRITE_CMD"),
        fn("write_data(data_buf)", null, "SSD1327_I2C_WRITE_DATA")
    ];
    typeTree.SSD1327_SPI = [
        fn("reset()", null, "SSD1327_SPI_RESET"),
        fn("write_cmd(cmd)", null, "SSD1327_SPI_WRITE_CMD"),
        fn("write_data(buf)", null, "SSD1327_SPI_WRITE_DATA")
    ];

    // ----------------------------------------------------------------------
    // mcp23009e
    // ----------------------------------------------------------------------

    tree.mcp23009e = [
        ...cls("MCP23009E(i2c, address, reset_pin, interrupt_pin=None)", "mcp23009e", {
            description: "MCP23009E_CLASS_MCP23009E", constructorDescription: "MCP23009E_CONSTRUCTOR"
        }),
        ...cls("MCP23009Pin(mcp, pin_number, mode=-1, pull=-1, value=None)", "mcp23009e", {
            description: "MCP23009E_CLASS_MCP23009PIN", constructorDescription: "MCP23009PIN_CONSTRUCTOR"
        }),
        ...cls("MCP23009ActiveLowPin(mcp, pin_number, mode=None, pull=-1, value=None)", "mcp23009e", {
            description: "MCP23009E_CLASS_MCP23009ACTIVELOWPIN", constructorDescription: "MCP23009ACTIVELOWPIN_CONSTRUCTOR"
        }),
        {
            value: "const", meta: "mcp23009e", description: "MCP23009E_SUBMODULE_CONST", kind: "submodule", content: [
                ...cls("MCP23009Config(reg=0x00)", "mcp23009e.const"),
                { value: "MCP23009_BTN_DOWN", description: "MCP23009E_CONST_MCP23009_BTN_DOWN", returns: "int" },
                { value: "MCP23009_BTN_LEFT", description: "MCP23009E_CONST_MCP23009_BTN_LEFT", returns: "int" },
                { value: "MCP23009_BTN_RIGHT", description: "MCP23009E_CONST_MCP23009_BTN_RIGHT", returns: "int" },
                { value: "MCP23009_BTN_UP", description: "MCP23009E_CONST_MCP23009_BTN_UP", returns: "int" },
                { value: "MCP23009_DIR_INPUT", description: "MCP23009E_CONST_MCP23009_DIR_INPUT", returns: "int" },
                { value: "MCP23009_DIR_OUTPUT", description: "MCP23009E_CONST_MCP23009_DIR_OUTPUT", returns: "int" },
                { value: "MCP23009_GPIO1", description: "MCP23009E_CONST_MCP23009_GPIO1", returns: "int" },
                { value: "MCP23009_GPIO2", description: "MCP23009E_CONST_MCP23009_GPIO2", returns: "int" },
                { value: "MCP23009_GPIO3", description: "MCP23009E_CONST_MCP23009_GPIO3", returns: "int" },
                { value: "MCP23009_GPIO4", description: "MCP23009E_CONST_MCP23009_GPIO4", returns: "int" },
                { value: "MCP23009_GPIO5", description: "MCP23009E_CONST_MCP23009_GPIO5", returns: "int" },
                { value: "MCP23009_GPIO6", description: "MCP23009E_CONST_MCP23009_GPIO6", returns: "int" },
                { value: "MCP23009_GPIO7", description: "MCP23009E_CONST_MCP23009_GPIO7", returns: "int" },
                { value: "MCP23009_GPIO8", description: "MCP23009E_CONST_MCP23009_GPIO8", returns: "int" },
                { value: "MCP23009_GPIOS", description: "MCP23009E_CONST_MCP23009_GPIOS", returns: "int" },
                { value: "MCP23009_I2C_ADDR", description: "MCP23009E_CONST_MCP23009_I2C_ADDR", returns: "int" },
                { value: "MCP23009_LOGIC_HIGH", description: "MCP23009E_CONST_MCP23009_LOGIC_HIGH", returns: "int" },
                { value: "MCP23009_LOGIC_LOW", description: "MCP23009E_CONST_MCP23009_LOGIC_LOW", returns: "int" },
                { value: "MCP23009_NO_PULLUP", description: "MCP23009E_CONST_MCP23009_NO_PULLUP", returns: "int" },
                { value: "MCP23009_POL_INVERTED", description: "MCP23009E_CONST_MCP23009_POL_INVERTED", returns: "int" },
                { value: "MCP23009_POL_SAME", description: "MCP23009E_CONST_MCP23009_POL_SAME", returns: "int" },
                { value: "MCP23009_PULLUP", description: "MCP23009E_CONST_MCP23009_PULLUP", returns: "int" },
                { value: "__name__", meta: "mcp23009e.const", description: "MCP23009E_CONST_MODULE" }
            ]
        },
        { value: "__name__", meta: "mcp23009e", description: "MCP23009E_MODULE" }
    ];

    typeTree.MCP23009E = [
        fn("reset()", null, "MCP23009E_RESET"),
        fn("power_off()", null),
        fn("power_on()", null),
        fn("setup(gpx, direction, pullup=MCP23009_NO_PULLUP, polarity=MCP23009_POL_SAME)", null, "MCP23009E_SETUP"),
        fn("set_level(gpx, level)", null, "MCP23009E_SET_LEVEL"),
        fn("get_level(gpx)", "int", "MCP23009E_GET_LEVEL"),
        fn("set_iodir(value)", null, "MCP23009E_SET_IODIR"),
        fn("get_iodir()", "int", "MCP23009E_GET_IODIR"),
        fn("set_ipol(value)", null, "MCP23009E_SET_IPOL"),
        fn("get_ipol()", "int", "MCP23009E_GET_IPOL"),
        fn("set_gpinten(value)", null, "MCP23009E_SET_GPINTEN"),
        fn("get_gpinten()", "int", "MCP23009E_GET_GPINTEN"),
        fn("set_defval(value)", null, "MCP23009E_SET_DEFVAL"),
        fn("get_defval()", "int", "MCP23009E_GET_DEFVAL"),
        fn("set_intcon(value)", null, "MCP23009E_SET_INTCON"),
        fn("get_intcon()", "int", "MCP23009E_GET_INTCON"),
        fn("set_iocon(config)", null, "MCP23009E_SET_IOCON"),
        fn("get_iocon()", "int", "MCP23009E_GET_IOCON"),
        fn("set_gppu(value)", null, "MCP23009E_SET_GPPU"),
        fn("get_gppu()", "int", "MCP23009E_GET_GPPU"),
        fn("get_intf()", "int", "MCP23009E_GET_INTF"),
        fn("get_intcap()", "int", "MCP23009E_GET_INTCAP"),
        fn("set_gpio(value)", null, "MCP23009E_SET_GPIO"),
        fn("get_gpio()", "int", "MCP23009E_GET_GPIO"),
        fn("set_olat(value)", null, "MCP23009E_SET_OLAT"),
        fn("get_olat()", "int", "MCP23009E_GET_OLAT"),
        fn("interrupt_on_change(gpx, callback)", null, "MCP23009E_INTERRUPT_ON_CHANGE"),
        fn("interrupt_on_falling(gpx, callback)", null, "MCP23009E_INTERRUPT_ON_FALLING"),
        fn("interrupt_on_rising(gpx, callback)", null, "MCP23009E_INTERRUPT_ON_RAISING"),
        fn("interrupt_on_raising(gpx, callback)", null, "MCP23009E_INTERRUPT_ON_RAISING"),
        fn("disable_interrupt(gpx)", null, "MCP23009E_DISABLE_INTERRUPT"),
        fn("watch_changes(mask, callback)", null),
        fn("watched()", "int"),
        fn("interrupt_event()", null, "MCP23009E_INTERRUPT_EVENT")
    ];

    const pinConstants = ["IN", "OUT", "PULL_UP", "IRQ_FALLING", "IRQ_RISING"].map((name) => attr(name, "int"));

    typeTree.MCP23009Pin = [
        ...pinConstants,
        attr("IRQ_LOW_LEVEL", "int"),
        attr("IRQ_HIGH_LEVEL", "int"),
        fn("init(mode=-1, pull=-1, value=None)", null, "MCP23009PIN_INIT"),
        fn("value(x=None)", "int", "MCP23009PIN_VALUE"),
        fn("on()", null, "MCP23009PIN_ON"),
        fn("off()", null, "MCP23009PIN_OFF"),
        fn("toggle()", null, "MCP23009PIN_TOGGLE"),
        fn("irq(handler=None, trigger=IRQ_FALLING | IRQ_RISING, hard=False)", null, "MCP23009PIN_IRQ"),
        fn("irq_level()", "int"),
        fn("mode(mode=None)", "int", "MCP23009PIN_MODE"),
        fn("pull(pull=None)", "int", "MCP23009PIN_PULL")
    ];

    typeTree.MCP23009ActiveLowPin = [
        ...pinConstants,
        fn("init(mode=-1, pull=-1, value=None)", null, "MCP23009ACTIVELOWPIN_INIT"),
        fn("value(x=None)", "int", "MCP23009ACTIVELOWPIN_VALUE"),
        fn("on()", null, "MCP23009ACTIVELOWPIN_ON"),
        fn("off()", null, "MCP23009ACTIVELOWPIN_OFF"),
        fn("toggle()", null, "MCP23009ACTIVELOWPIN_TOGGLE"),
        fn("irq(handler=None, trigger=IRQ_FALLING | IRQ_RISING, hard=False)", null, "MCP23009ACTIVELOWPIN_IRQ"),
        fn("irq_level()", "int"),
        fn("mode(mode=None)", "int", "MCP23009ACTIVELOWPIN_MODE"),
        fn("pull(pull=None)", "int", "MCP23009ACTIVELOWPIN_PULL"),
        attr("pin_number", "int", "property", "MCP23009ACTIVELOWPIN_PIN_NUMBER")
    ];

    typeTree.MCP23009Config = [
        fn("set_seqop()", null), fn("clear_seqop()", null), fn("has_seqop()", "bool"),
        fn("set_odr()", null), fn("clear_odr()", null), fn("has_odr()", "bool"),
        fn("set_intpol()", null), fn("clear_intpol()", null), fn("has_intpol()", "bool"),
        fn("set_intcc()", null), fn("clear_intcc()", null), fn("has_intcc()", "bool"),
        fn("get_register_value()", "int")
    ];

    // ----------------------------------------------------------------------
    // vl53l1x
    // ----------------------------------------------------------------------

    tree.vl53l1x = [
        ...cls("VL53L1X(i2c, address=VL53L1X_I2C_DEFAULT_ADDR)", "vl53l1x")
    ];

    typeTree.VL53L1X = [
        fn("device_id()", "int"), fn("reset()", null), fn("power_off()", null), fn("power_on()", null),
        fn("start_ranging()", null), fn("stop_ranging()", null), fn("data_ready()", "bool"),
        // 0 when the measure is not valid; range_status() then tells why (0 = valid).
        fn("distance_mm()", "int"), fn("range_status()", "int"), fn("read()", "int"),
        fn("set_continuous(budget_ms=100, period_ms=None, mode=\"long\")", null)
    ];

    // ----------------------------------------------------------------------
    // steami
    // ----------------------------------------------------------------------

    // Everything comes from the catalogue of the library, constants/steami_api.js.
    const attributes = (entries, meta) => Object.entries(entries || {}).map(([name, returns]) => attr(name, returns, meta));
    const methods = (entries) => Object.entries(entries || {}).map(([signature, returns]) => fn(signature, returns));
    tree.steami = [
        ...methods(STEAMI_API.functions),
        { value: "Steami", meta: "steami", returns: "Steami" },
        ...Object.keys(STEAMI_API.pads).map((pad) => attr(pad, "int"))
    ];
    typeTree.Steami = methods(STEAMI_API.board);
    for (const [name, entry] of Object.entries(STEAMI_API.classes)) {
        tree.steami.push(...cls(entry.signature, "steami"));
        typeTree[name] = [
            // The fields of a Vector are read-only
            ...attributes(entry.attributes, name === "Vector" ? "property" : undefined),
            ...methods(entry.handle ? { ...STEAMI_API.handle, ...entry.methods } : entry.methods)
        ];
    }
    for (const [name, values] of Object.entries(STEAMI_API.constants)) {
        // No constructor entry: "returns" lets the editor complete "Release.".
        tree.steami.push({ value: name, meta: "steami", kind: "class", returns: name });
        typeTree[name] = Object.keys(values).map((value) => attr(value, "str"));
    }

    return { tree, typeTree, decorators };
};
