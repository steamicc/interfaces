/** @fileoverview STeaMi actuator generators. */

Blockly.Python.actuators_continuousServo_setSpeed = function (block) {
    const speed = Blockly.Python.valueToCode(block, "SPEED", Blockly.Python.ORDER_NONE) || "0";
    const direction = block.getFieldValue("DIR");
    const pin = Blockly.Python.Generators.pwm(block.getFieldValue("PIN"), 'Continuous Servo', 50);
    Blockly.Python.addImport('pyb', IMPORT_PYB);
    Blockly.Python.addFunction('setServoSpeed', `def setServoSpeed(pwm, direction, speed):
  if not 0 <= speed <= 100:
    raise ValueError("Continuous servo speed must be between 0 and 100")
  # At 50 Hz, 5%, 7.5% and 10% produce 1, 1.5 and 2 ms pulses.
  pwm.pulse_width_percent(7.5 + direction * speed / 40)`);
    return "setServoSpeed(pwm_" + pin + ", " + direction + ", " + speed + ")" + NEWLINE;
};

// PWM output pins. The blocks are those of the WB55 interface; their generators
// wrote pyb.Timer ticks with pulse_width(), so 255 gave a duty cycle of about
// 0.4 % (steamicc/interfaces#156). On STeaMi the duty cycle is a percentage,
// written with machine.PWM as the MicroPython pages do (duty_u16: 0 to 65535).
// This file loads after the WB55 generators.
function steamiPwm(block) {
    const pins = Blockly.Constants.Pins.PWM[Blockly.Constants.getSelectedBoard()];
    const pin = block.getFieldValue("PIN") || pins[0][1];
    const name = "pwm_" + (pins.find((p) => p[1] == pin) || pins[0])[0].toLowerCase();
    Blockly.Python.addImport("machine", IMPORT_MACHINE);
    Blockly.Python.addInit(name, `${name} = machine.PWM(machine.Pin(${pin}), freq=100, duty_u16=0)`);
    return name;
}

Blockly.Python.io_writePwm = function (block) {
    const percent = Blockly.Python.valueToCode(block, "VALUE", Blockly.Python.ORDER_MULTIPLICATIVE) || "0";
    return `${steamiPwm(block)}.duty_u16(int(${percent} * 65535 / 100))` + NEWLINE;
};

Blockly.Python.io_setPwm = function (block) {
    const pwm = steamiPwm(block);
    const freq = Blockly.Python.valueToCode(block, "FREQUENCY", Blockly.Python.ORDER_NONE) || "0";
    return `${pwm}.freq(${freq})` + NEWLINE + `${pwm}.duty_u16(32768)` + NEWLINE;
};

Blockly.Python.io_stopPwm = (block) => `${steamiPwm(block)}.duty_u16(0)` + NEWLINE;
