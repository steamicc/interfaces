

const $builtinmodule = function () {

    const mcp23009eConst = {};
    mcp23009eConst.__name__ = new Sk.builtin.str("mcp23009e.const");

    // Adresse I2C mise à jour pour 0x20
    mcp23009eConst.MCP23009_I2C_ADDR = new Sk.builtin.int_(0x20)

    // Énumérations pour la configuration des GPIO
    // Direction
    mcp23009eConst.MCP23009_DIR_OUTPUT = new Sk.builtin.int_(0)
    mcp23009eConst.MCP23009_DIR_INPUT = new Sk.builtin.int_(1)

    // Pull-up
    mcp23009eConst.MCP23009_NO_PULLUP = new Sk.builtin.int_(0)
    mcp23009eConst.MCP23009_PULLUP = new Sk.builtin.int_(1)

    // Polarité
    mcp23009eConst.MCP23009_POL_SAME = new Sk.builtin.int_(0)
    mcp23009eConst.MCP23009_POL_INVERTED = new Sk.builtin.int_(1)

    // Niveau logique
    mcp23009eConst.MCP23009_LOGIC_LOW = new Sk.builtin.int_(0)
    mcp23009eConst.MCP23009_LOGIC_HIGH = new Sk.builtin.int_(1)

    // GPIO mapping for the D-PAD
    mcp23009eConst.MCP23009_BTN_UP = new Sk.builtin.int_(7)
    mcp23009eConst.MCP23009_BTN_DOWN = new Sk.builtin.int_(5)
    mcp23009eConst.MCP23009_BTN_LEFT = new Sk.builtin.int_(6)
    mcp23009eConst.MCP23009_BTN_RIGHT = new Sk.builtin.int_(4)

    // GPIO mapping for the croc connectors
    mcp23009eConst.MCP23009_GPIO1 = new Sk.builtin.int_(0)
    mcp23009eConst.MCP23009_GPIO2 = new Sk.builtin.int_(1)
    mcp23009eConst.MCP23009_GPIO3 = new Sk.builtin.int_(2)
    mcp23009eConst.MCP23009_GPIO4 = new Sk.builtin.int_(3)
    mcp23009eConst.MCP23009_GPIO5 = new Sk.builtin.int_(4)
    mcp23009eConst.MCP23009_GPIO6 = new Sk.builtin.int_(5)
    mcp23009eConst.MCP23009_GPIO7 = new Sk.builtin.int_(6)
    mcp23009eConst.MCP23009_GPIO8 = new Sk.builtin.int_(7)

    mcp23009eConst.MCP23009_GPIOS = new Sk.builtin.list([
        mcp23009eConst.MCP23009_GPIO1,
        mcp23009eConst.MCP23009_GPIO2,
        mcp23009eConst.MCP23009_GPIO3,
        mcp23009eConst.MCP23009_GPIO4,
        mcp23009eConst.MCP23009_GPIO5,
        mcp23009eConst.MCP23009_GPIO6,
        mcp23009eConst.MCP23009_GPIO7,
        mcp23009eConst.MCP23009_GPIO8
    ]);

    return mcp23009eConst;
};