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
