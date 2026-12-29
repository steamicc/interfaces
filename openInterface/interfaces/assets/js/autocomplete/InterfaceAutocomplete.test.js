// Completion after a dot in the Python editor of STeaMi, with the real trees: node --test InterfaceAutocomplete.test.js
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const root = path.resolve(__dirname, '../../../..');
const context = vm.createContext({ console, structuredClone, INTERFACE_NAME: 'steami' });
// the scripts of the js-autocomplete part of the page, in their order, then the completer
const page = fs.readFileSync(path.join(root, 'steami/prodBody.html'), 'utf8');
const trees = [...page.match(/<!-- build:js-autocomplete\s*-->([^]*?)<!-- endbuild -->/)[1].matchAll(/src="\/openInterface\/([^"]+)"/g)].map((match) => match[1]);
assert.ok(trees.length >= 3, 'scripts of the completion trees not found in prodBody.html');
for (const file of [...trees, 'interfaces/assets/js/autocomplete/InterfaceAutocomplete.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, { filename: file });
}
const completer = vm.runInContext(`(() => {
  const noMode = { Mode: function () {} };
  globalThis.ace = { define() {}, require: () => ({ ...noMode, addCompleter() {}, setCompleters() {} }) };
  InterfaceAutocomplete.init({ session: { setMode() {}, on() {} }, setOptions() {}, on() {}, commands: { on() {}, addCommand() {} } }, 'steami');
  return InterfaceAutocomplete.pythonCompleter;
})()`, context);

// names proposed at the end of the program
function complete(program) {
  const lines = program.split('\n');
  const line = lines.at(-1);
  const session = { getValue: () => program, getLine: (row) => lines[row] };
  let names;
  completer.getCompletions(null, session, { row: lines.length - 1, column: line.length }, line.match(/\w*$/)[0], (error, items) => {
    names = [...items].map((item) => item.value.replace(/\(\)$/, ''));
  });
  return names;
}
const has = (program, ...names) => {
  const found = complete(program);
  for (const name of names) assert.ok(found.includes(name), `${name} not in [${found.slice(0, 12)}] after:\n${program}`);
};
const nothing = (program) => assert.deepEqual(complete(program), [], program);

const BOARD = 'from steami import *\n';

test('a chained call proposes the members of what the call returns', () => {
  has(`${BOARD}b = Buttons()\nb.wait_for_press().`, 'upper', 'split');
  has(`${BOARD}Steami.i2c().`, 'scan', 'writeto');
  has(`${BOARD}print(Steami.i2c().sc`, 'scan');
  has(`${BOARD}if Steami.release_name().`, 'upper');
  has(`${BOARD}b = Buttons()\nx = b.wait_for_press(timeout_ms=(1 + 2)).up`, 'upper');
  has('import steami\nsteami.Steami.i2c().', 'scan');
  has('import machine\nmachine.Pin("LED_RED").', 'value', 'on');
  has('from machine import Pin\nPin("LED_RED", Pin.OUT).', 'value', 'on');
  has('"a,b".upper().', 'split');
});

test('a variable assigned from a method call has the type the method returns', () => {
  has(`${BOARD}bus = Steami.i2c()\nbus.`, 'scan', 'writeto');
  has(`${BOARD}b = Buttons()\nname = b.wait_for_press()  # a button\nname.`, 'upper');
  has(`${BOARD}radio = Radio()\nmessage = radio.receive()\nmessage.`, 'index', 'count');
  has('from steami import Steami as Board\nbus = Board.i2c()\nbus.', 'scan');
});

test('a call whose type is not known proposes nothing, not the names of the program', () => {
  nothing(`${BOARD}b = Buttons()\nb.unknown().pr`);
  nothing(`${BOARD}Steami.end().pr`);
  nothing('def f():\n    pass\nf().pr');
  nothing('from machine import Pin\nPin("LED_RED").value.pr');
});

test('a variable does not get the type of the first call of a chain', () => {
  assert.ok(!complete('from machine import Pin\nx = Pin("LED_RED").value()\nx.').includes('irq'));
});

test('the other completions do not change', () => {
  has('import machine\nmachine.', 'Pin', 'I2C');
  has('from machine import Pin\np = Pin("LED_RED")\np.', 'value', 'on');
  has(`${BOARD}s = Screen()\ns.`, 'text', 'clear');
  has('"abc".', 'upper');
  has('[1, 2].', 'append');
  has('(1, 2).', 'index');
  has('x = [1, 2]\nx.', 'append');
  has('pri', 'print');
  has('from steami import ', 'Steami');
});
