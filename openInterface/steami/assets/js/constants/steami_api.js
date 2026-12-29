// What the steami package of micropython-steami-lib offers. Data only, the single copy: the lists of the autocompletion,
// of the blocks and of the simulator come from here (steamicc/interfaces#140). Which chip each release of the board has
// is in board_model.js.
//
// .github/scripts/check-steami-autocomplete.py compares this file with the library of the bundled firmware: after a new
// firmware, correct here what it names.
//
// A function or a method is its signature, as the library writes it, with the type that it returns (null: nothing, or a
// type that the editor does not complete).
const STEAMI_API = {
    functions: {
        "tone(frequency, duration_ms=0)": null, "no_tone()": null, "key_from_text(text)": "tuple"
    },
    // Crocodile pads: GPIO numbers of the expander.
    pads: { PAD_P24: 2, PAD_P25: 3, PAD_P28: 0, PAD_P29: 1 },
    // The shared board instance Steami (steami.board._Board).
    board: {
        "begin(release=None)": "str", "end()": null, "release()": "str", "release_name()": "str",
        "origin()": "str", "revision()": "int", "is_prototype()": "bool", "schematic_index()": "int",
        "is_v1c()": "bool", "is_v1ab()": "bool", "has(function)": "bool", "print_info()": null,
        "set_logger(fn)": null, "last_error()": "str", "report(who, code, detail)": null,
        "i2c()": "I2C@machine", "config()": null, "claim(chip)": "str", "calibrated(chip)": "bool",
        "calibrate(chip)": "bool", "display()": null, "bme280()": null, "wsen_hids()": null,
        "wsen_pads()": null, "apds9960()": null, "vl53l1x()": null, "ism330dl()": null, "lis2mdl()": null,
        "bq27441()": null, "mcp23009e()": null, "daplink_bridge()": null, "daplink_flash()": null,
        "imp34dt05()": null
    },
    // Methods of steami.handle.Handle, that the classes with "handle: true" have too.
    handle: {
        "begin()": "bool", "is_available()": "bool", "status()": "str", "error()": "str", "chip()": "str"
    },
    classes: {
        Vector: { signature: "Vector(x, y, z)", attributes: { x: "float", y: "float", z: "float" } },
        Led: {
            signature: "Led()",
            attributes: { RED: "str", GREEN: "str", BLUE: "str" },
            methods: { "on(color)": null, "off(color=None)": null, "toggle(color)": null }
        },
        Temperature: {
            signature: "Temperature()", handle: true,
            methods: { "read()": "float", "set_offset(offset_c)": null }
        },
        Humidity: {
            signature: "Humidity()", handle: true,
            methods: { "read()": "float", "dew_point()": "float" }
        },
        Pressure: {
            signature: "Pressure()", handle: true,
            methods: { "read()": "float", "altitude(sea_level_hpa=1013.25)": "float" }
        },
        Distance: {
            signature: "Distance()", handle: true,
            methods: { "read()": "int", "cm()": "float", "set_fast()": "bool" }
        },
        Battery: {
            signature: "Battery()", handle: true,
            methods: {
                "percent()": "int", "capacity()": "int", "full_capacity()": "int", "voltage()": "float",
                "current()": "int", "is_charging()": "bool", "health()": "int", "temperature()": "float",
                "minutes_left()": "int"
            }
        },
        Accelerometer: {
            signature: "Accelerometer()", handle: true,
            methods: {
                "read()": "Vector", "x()": "float", "y()": "float", "z()": "float", "strength()": "float",
                "is_shaken(threshold_g=2)": "bool", "is_falling(threshold_g=0.3)": "bool", "orientation()": "str"
            }
        },
        Gyroscope: {
            signature: "Gyroscope()", handle: true,
            methods: { "read()": "Vector", "x()": "float", "y()": "float", "z()": "float" }
        },
        Magnetometer: {
            signature: "Magnetometer()", handle: true,
            methods: {
                "read()": "Vector", "x()": "float", "y()": "float", "z()": "float", "strength()": "float",
                "calibrate(seconds=12, save=False)": "bool"
            }
        },
        Compass: {
            signature: "Compass()", handle: true,
            methods: {
                "heading()": "float", "heading_tilt_compensated()": "float", "direction()": "str",
                "calibrate(seconds=12, save=False)": "bool", "set_declination(deg)": null
            }
        },
        Light: {
            signature: "Light()", handle: true,
            methods: { "read()": "int" }
        },
        Proximity: {
            signature: "Proximity()", handle: true,
            methods: { "read()": "int", "is_near(threshold_mm=100)": "bool" }
        },
        Color: {
            signature: "Color()", handle: true,
            methods: { "read()": "tuple", "red()": "int", "green()": "int", "blue()": "int", "rgb()": "tuple" }
        },
        Gesture: {
            signature: "Gesture()", handle: true,
            attributes: { NONE: "str", LEFT: "str", RIGHT: "str", UP: "str", DOWN: "str", NEAR: "str", FAR: "str" },
            methods: { "read(timeout_ms=0)": "str", "name(direction)": "str" }
        },
        Buttons: {
            signature: "Buttons()", handle: true,
            methods: {
                "is_pressed(name)": "bool", "was_pressed(name)": "bool", "was_released(name)": "bool",
                "get_presses(name)": "int", "wait_for_press(timeout_ms=None)": "str"
            }
        },
        Pad: {
            signature: "Pad(pad)", handle: true,
            methods: {
                "set_input(pullup=True)": null, "set_output()": null, "read()": "int", "write(value)": null
            }
        },
        UsbFile: {
            signature: "UsbFile()", handle: true,
            methods: {
                "set_name(name, ext=\"CSV\")": "bool", "write_line(text)": "bool", "is_empty()": "bool", "clear()": "bool"
            }
        },
        Microphone: {
            signature: "Microphone()", handle: true,
            methods: {
                "end()": null, "read()": "float", "dbfs()": "float", "peak()": "int", "is_loud(threshold_db=70)": "bool",
                "level_ready()": "bool", "set_window(ms)": null, "window()": "int", "set_offset(db)": null,
                "offset()": "float", "set_volume(v)": "bool", "volume()": "int", "frequency(min_db=50)": "float",
                "readinto(buf)": "int"
            }
        },
        Radio: {
            signature: "Radio()", handle: true,
            methods: {
                "name()": "str", "advertise(name=None, value=None, size=2)": null, "set_interval(ms=_INTERVAL_MS)": null,
                "stop_advertising()": null, "set_group(group)": null, "send(text)": null,
                "send_value(name, value)": null, "show_activity(screen, on=True)": null, "sending()": "bool",
                "receive()": "tuple", "sniff(on=True)": null, "receive_frame()": "tuple", "listen(on=True)": null, "scan(duration_ms)": "int",
                "devices(prefix=\"\")": "list", "rssi(name)": "int", "value(name)": null, "received(name)": "bool",
                "set_max_age(ms=_MAX_AGE_MS)": null, "end()": null
            }
        },
        Screen: {
            signature: "Screen()", handle: true,
            attributes: {
                CHAR_W: "int", CHAR_H: "int", width: "int", height: "int", center: "tuple", radius: "int",
                max_chars: "int", k: "int"
            },
            methods: {
                "text_height(scale=1)": "int", "text_width(text, scale=1)": "int", "u(v)": "int",
                "title(text, color=GRAY)": null,
                "value(val, unit=None, at=\"CENTER\", label=None, color=WHITE, scale=2, y_offset=0)": null,
                "subtitle(*lines, color=DARK)": null, "bar(val, max_val=100, y_offset=0, color=LIGHT)": null,
                "gauge(val, min_val=0, max_val=100, color=LIGHT, arc_width=None)": null,
                "graph(data, min_val=0, max_val=100, color=LIGHT)": null, "menu(items, selected=0, color=WHITE)": null,
                "compass(heading, color=LIGHT)": null, "watch(hours, minutes, seconds=0, color=LIGHT)": null,
                "face(expression, compact=False, color=(255, 255, 0))": null, "text(text, at=\"CENTER\", color=WHITE, scale=1)": null,
                "line(x1, y1, x2, y2, color=WHITE)": null, "circle(x, y, r, color=WHITE, fill=False)": null,
                "rect(x, y, w, h, color=WHITE, fill=False)": null,
                "triangle(x0, y0, x1, y1, x2, y2, color=WHITE, fill=False)": null,
                "arc(cx, cy, r, start_deg, sweep_deg, color=WHITE, width=1)": null, "pixel(x, y, color=WHITE)": null,
                "clear(color=BLACK)": null, "show()": null, "show_rows(y, h)": null,
                "scroll(text, delay_ms=80, color=None)": null
            }
        }
    },
    // Classes of constants (steami.const) and their values.
    constants: {
        Release: { UNKNOWN: "", V1A: "V1a", V1B: "V1b", V1C: "V1c", V1AB: "V1a/V1b" },
        Chip: {
            BME280: "BME280", WSEN_HIDS: "WSEN-HIDS", WSEN_PADS: "WSEN-PADS", APDS9960: "APDS-9960", VL53L1X: "VL53L1X",
            ISM330DL: "ISM330DL", LIS2MDL: "LIS2MDL", BQ27441: "BQ27441", MCP23009E: "MCP23009E", SSD1327: "SSD1327",
            GC9A01: "GC9A01", IMP34DT05: "IMP34DT05", DAPLINK: "DAPLink"
        },
        Function: {
            TEMPERATURE: "temperature", HUMIDITY: "humidity", PRESSURE: "pressure", DISTANCE: "distance",
            PROXIMITY: "proximity", LIGHT: "light", COLOR: "color", GESTURE: "gesture", ACCELEROMETER: "accelerometer",
            GYROSCOPE: "gyroscope", MAGNETOMETER: "magnetometer", COMPASS: "compass", MICROPHONE: "microphone",
            BATTERY: "battery", BUTTONS: "buttons", PADS: "pads", USB_FILE: "usb_file", SCREEN: "screen"
        },
        Status: {
            OK: "ok", NOT_STARTED: "not started", NOT_RESPONDING: "not responding",
            NOT_ON_THIS_BOARD: "not on this board", UNKNOWN_BOARD: "unknown board", NO_MEMORY: "no memory"
        },
        Origin: { NONE: "none", FORCED: "forced", CONFIG: "config", PROBE: "probe" }
    },
    // Texts that the methods accept: the names of Buttons, the faces of Screen.face().
    buttons: ["A", "B", "MENU", "UP", "DOWN", "LEFT", "RIGHT"],
    // in the order of the menu of the blocks, as the functions above
    faces: [
        "happy", "sad", "surprised", "sleeping", "angry", "love", "neutral", "wink", "joy", "silly", "confused", "cool",
        "skull", "yes", "no", "heart"
    ]
};
