const FUNCTIONS_STEAMI = {
DEF_LOG_ERASE: `
def log_erase():
  flash.clear_flash()
  sleep_ms(500)
  print("Flash erased.")`

};
function steamiImport(name) {
    Blockly.Python.addImport("steami_" + name, IMPORT_STEAMI(name));
}

function steamiInstance(name) {
    steamiImport(name);
    const instance = "steami_" + name.toLowerCase();
    if (name === "Screen") {
        // Integer keys are emitted first by Object.keys. Allocate the frame
        // before any microphone read, regardless of workspace traversal order.
        Blockly.Python.addInit("0", `${instance} = Screen()\n${instance}.begin()`);
    } else {
        Blockly.Python.addInit(instance, `${instance} = ${name}()`);
    }
    return instance;
}

function steamiReading(name, call) {
    return [steamiInstance(name) + "." + call, Blockly.Python.ORDER_ATOMIC];
}

function steamiValue(block, input, fallback) {
    return Blockly.Python.valueToCode(block, input, Blockly.Python.ORDER_NONE) || fallback;
}
