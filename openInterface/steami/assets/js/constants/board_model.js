// The chips of each release of the STeaMi board. Data only, the single copy, as steami_api.js: the names are those of
// the classes Chip and Function of the library (STEAMI_API.constants), and check-steami-autocomplete.py compares this
// file with steami/const.py.
//
// A V1a and a V1b have the same chips: the library cannot tell them apart by probing.
const STEAMI_BOARD_MODEL = {
    releases: ["V1a", "V1b", "V1c"],
    // Where a chip is and what drives it: I2C address on the internal bus (null: SPI or PDM), module and class of the
    // driver (null: the screens, which Steami.display() makes).
    chips: {
        BME280: { address: 0x76, driver: ["bme280", "BME280"], releases: ["V1c"] },
        WSEN_HIDS: { address: 0x5F, driver: ["wsen_hids", "WSEN_HIDS"], releases: ["V1a", "V1b"] },
        WSEN_PADS: { address: 0x5D, driver: ["wsen_pads", "WSEN_PADS"], releases: ["V1a", "V1b"] },
        APDS9960: { address: 0x39, driver: ["apds9960", "uAPDS9960"], releases: ["V1a", "V1b"] },
        VL53L1X: { address: 0x29, driver: ["vl53l1x", "VL53L1X"], releases: ["V1a", "V1b", "V1c"] },
        ISM330DL: { address: 0x6B, driver: ["ism330dl", "ISM330DL"], releases: ["V1a", "V1b", "V1c"] },
        LIS2MDL: { address: 0x1E, driver: ["lis2mdl", "LIS2MDL"], releases: ["V1a", "V1b", "V1c"] },
        BQ27441: { address: 0x55, driver: ["bq27441", "BQ27441"], releases: ["V1a", "V1b", "V1c"] },
        MCP23009E: { address: 0x20, driver: ["mcp23009e", "MCP23009E"], releases: ["V1a", "V1b", "V1c"] },
        SSD1327: { address: null, driver: null, releases: ["V1a", "V1b"] },
        GC9A01: { address: null, driver: null, releases: ["V1c"] },
        IMP34DT05: { address: null, driver: ["im34dt05", "IMP34DT05"], releases: ["V1a", "V1b", "V1c"] },
        DAPLINK: { address: 0x3B, driver: ["daplink_bridge", "DaplinkBridge"], releases: ["V1a", "V1b", "V1c"] }
    },
    // The chips that can serve a function, in the order the library tries them. None: the class of the function says
    // Status.NOT_ON_THIS_BOARD and its reads return their neutral value (0, "none"...), without raising.
    functions: {
        TEMPERATURE: { v1ab: ["WSEN_HIDS", "WSEN_PADS"], v1c: ["BME280"] },
        HUMIDITY: { v1ab: ["WSEN_HIDS"], v1c: ["BME280"] },
        PRESSURE: { v1ab: ["WSEN_PADS"], v1c: ["BME280"] },
        DISTANCE: { v1ab: ["VL53L1X"], v1c: ["VL53L1X"] },
        ACCELEROMETER: { v1ab: ["ISM330DL"], v1c: ["ISM330DL"] },
        GYROSCOPE: { v1ab: ["ISM330DL"], v1c: ["ISM330DL"] },
        MAGNETOMETER: { v1ab: ["LIS2MDL"], v1c: ["LIS2MDL"] },
        COMPASS: { v1ab: ["LIS2MDL"], v1c: ["LIS2MDL"] },
        LIGHT: { v1ab: ["APDS9960"], v1c: [] },
        PROXIMITY: { v1ab: ["VL53L1X"], v1c: ["VL53L1X"] },
        COLOR: { v1ab: ["APDS9960"], v1c: [] },
        GESTURE: { v1ab: ["APDS9960"], v1c: [] },
        BATTERY: { v1ab: ["BQ27441"], v1c: ["BQ27441"] },
        BUTTONS: { v1ab: ["MCP23009E"], v1c: ["MCP23009E"] },
        PADS: { v1ab: ["MCP23009E"], v1c: ["MCP23009E"] },
        USB_FILE: { v1ab: ["DAPLINK"], v1c: ["DAPLINK"] },
        SCREEN: { v1ab: ["SSD1327"], v1c: ["GC9A01"] },
        MICROPHONE: { v1ab: ["IMP34DT05"], v1c: ["IMP34DT05"] }
    }
};
