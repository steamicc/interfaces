// Run from Node 22+ against local Vittascience and Chrome DevTools.
import {mkdir, readdir, readFile, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';
import {setTimeout as delay} from 'node:timers/promises';
import {editorUrl, openTab, until as waitUntil} from './lib/steami-page.mjs';

const {values: options, positionals} = parseArgs({
  allowPositionals: true,
  options: {
    wiki: {type: 'string'},
    programs: {type: 'string'},
    filter: {type: 'string'},
    'retry-startup': {type: 'string'},
    revision: {type: 'string'},
    'observe-ms': {type: 'string', default: '3500'},
    jobs: {type: 'string', default: '1'},
  },
});
if (options.wiki && options.programs) throw new Error('--wiki et --programs sont exclusifs');
const programMode = !!(options.wiki || options.programs);
if (options['retry-startup'] && !programMode) throw new Error('--retry-startup nécessite --wiki ou --programs');
const reportDir = positionals[0] ?? 'steami-e2e-report';
if (options['retry-startup'] && resolve(options['retry-startup']) === resolve(reportDir, 'resultats.json')) {
  throw new Error('Choisir un nouveau dossier de rapport pour conserver le premier passage');
}
const releases = ['V1a', 'V1b', 'V1c'];
const revisions = options.revision ? [options.revision] : releases;
if (revisions.some(revision => !releases.includes(revision))) throw new Error('Révision inconnue');
const observeMs = Number(options['observe-ms']);
if (!Number.isInteger(observeMs) || observeMs <= 0) throw new Error('--observe-ms doit être un entier positif');
const jobs = Number(options.jobs);
if (!Number.isInteger(jobs) || jobs < 1 || jobs > 8) throw new Error('--jobs doit être compris entre 1 et 8');
await mkdir(reportDir, {recursive: true});

const until = (description, predicate, timeout = 12000) => waitUntil(description, predicate, timeout);
const newBrowserTab = () => openTab('about:blank', {timeout: 12000});

const program = `import math
from steami import Buttons, Distance, Proximity, Screen, Steami

screen = Screen()
screen.begin()
distance = Distance()
proximity = Proximity()
buttons = Buttons()
tof = Steami.vl53l1x()
print("Statut initial :", tof.range_status())

def show_distance():
    mm = distance.read()
    screen.clear()
    screen.title("Distance")
    screen.value(mm, unit="mm")
    screen.show()
    print("Distance mesurée :", mm, "mm")
    raw = tof.distance_mm()
    print("Pilote :", raw, tof.range_status(), math.isnan(distance.cm()), proximity.read(), proximity.is_near())

show_distance()
while True:
    if buttons.wait_for_press() == "A":
        show_distance()
`;

async function saveScreenshot(browser, filename) {
  const screenshot = await browser.send('Page.captureScreenshot', {format: 'png'});
  await writeFile(join(reportDir, filename), Buffer.from(screenshot.data, 'base64'));
}

async function startProgram(browser, revision, code, {hidden = false, modules = {}} = {}) {
  const {send, evaluate} = browser;
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1440, height: 960, deviceScaleFactor: 1, mobile: false,
  });
  if (jobs > 1 || hidden) {
    // Chrome hides the previous tab when another worker opens a tab.
    // Keep each scenario running as it would in its own foreground window.
    await send('Page.addScriptToEvaluateOnNewDocument', {
      source: 'document.addEventListener("visibilitychange", event => event.stopImmediatePropagation(), true);',
    });
  }
  await send('Page.navigate', {url: editorUrl({mode: 'code'})});
  await until('STeaMi editor', () => evaluate(`
    typeof ace !== "undefined" && typeof CodeManager !== "undefined" &&
    !!document.querySelector("#content_code.ace_editor") &&
    !!document.querySelector("#run_simulator") && !!document.querySelector("#code_mode")
  `), 40000);
  await evaluate('document.querySelector("#code_mode").click()');
  await until('Python mode selected', () => evaluate(
    'CodeManager.getSharedInstance().isCodeSelected() || CodeManager.getSharedInstance().isCodeOnlySelected()',
  ));
  async function setCode(text) {
    await evaluate(`ace.edit("content_code").setValue(${JSON.stringify(text)}, -1)`);
    await until('program saved in the editor', () => evaluate(
      `CodeManager.getSharedInstance().getCode().trim() === ${JSON.stringify(text.trim())}`,
    ));
  }
  const toggle = () => evaluate('document.querySelector("#run_simulator").click()');
  if (Object.keys(modules).length) {
    // The modules beside the program, as the dev site gives those of the wiki programs.
    await until('STeaMi simulator definition', () => evaluate('typeof Simulator !== "undefined" && !!Simulator.Mosaic?.externalLibraries'));
    await evaluate(`
      for (const [name, source] of Object.entries(${JSON.stringify(modules)})) {
        Simulator.Mosaic.externalLibraries["src/lib/" + name] = URL.createObjectURL(new Blob([source]));
      }
    `);
  }
  if (programMode) {
    await until('STeaMi simulator definition', () => evaluate(
      'typeof Simulator !== "undefined" && typeof Simulator.Mosaic?.updateSteamiRelease === "function"',
    ));
    // Opening runs the editor contents immediately, so configure the board first.
    await evaluate(`Simulator.Mosaic.updateSteamiRelease(${JSON.stringify(revision)})`);
    await setCode(code);
    await evaluate(`
      (() => {
        const frequencies = new Set();
        window.steamiE2ETones = frequencies;
        const source = window.AudioScheduledSourceNode?.prototype;
        if (!source || !window.OscillatorNode) return;
        const start = source.start;
        source.start = function (...args) {
          const result = start.apply(this, args);
          if (this instanceof OscillatorNode && frequencies.size < 64) {
            frequencies.add(this.frequency.value);
          }
          return result;
        };
      })()
    `);
    await toggle();
    await until('example is open on the requested revision', () => evaluate(`
      Simulator.isOpen && Simulator.Mosaic.steamiRelease === ${JSON.stringify(revision)}
    `));
  } else {
    await setCode(code);
    await toggle();
    await until('simulator is open', () => evaluate(`
      Simulator.isOpen && typeof document.querySelector("#steami-simulator-release")?.onchange === "function"
    `));
    await evaluate(`
      (() => {
        const select = document.querySelector("#steami-simulator-release");
        select.value = ${JSON.stringify(revision)};
        select.dispatchEvent(new Event("change", {bubbles: true}));
      })()
    `);
    await evaluate('document.querySelector("#simulator_replay").click()');
  }
}

async function testDistance(revision, result) {
  const browser = await newBrowserTab();
  const {send, evaluate} = browser;
  try {
    await startProgram(browser, revision, program);
    const consoleText = () => evaluate('document.querySelector("#console").innerText');
    await until('initial distance of 500 mm', async () => /Distance mesurée\s*:\s*500 mm/.test(await consoleText()), 30000);
    // micropython-steami-lib v0.63.11: range_status() is 255 before a measure, 0 for a valid one.
    await until('driver reading of 500 mm', async () => /Pilote\s*:\s*500 0 False 0 False/.test(await consoleText()));
    if (!/Statut initial\s*:\s*255/.test(await consoleText())) throw new Error('range_status() is not 255 before a measure');

    const image = () => evaluate(`
      (() => {
        const screen = document.querySelector(".canvas-steami-screen");
        const pixels = screen.getContext("2d").getImageData(0, 0, screen.width, screen.height).data;
        if (getComputedStyle(screen).borderRadius !== "50%") throw new Error("The screen is not round");
        if (screen.width !== ${revision === 'V1c' ? 240 : 128}) throw new Error("Unexpected screen resolution");
        if (!pixels.some((value, i) => i % 4 !== 3 && value > 0)) throw new Error("The screen is blank");
        return screen.toDataURL();
      })()
    `);
    const initialImage = await image();
    const before = revision + '-distance-initiale.png';
    await saveScreenshot(browser, before);
    result.captures.push(before);

    async function slideTo(key, keyCode, expected) {
      // Pressing A moves the focus to the board: give it back to the slider.
      await until('distance slider', () => evaluate(`
        (() => {
          const handle = document.querySelector("#vl53l1x_slider .ui-slider-handle");
          if (!handle) return false;
          handle.focus();
          return true;
        })()
      `));
      for (const type of ['keyDown', 'keyUp']) {
        await send('Input.dispatchKeyEvent', {type, key, code: key, windowsVirtualKeyCode: keyCode});
      }
      await until(`distance control reaches ${expected} mm`, () => evaluate(
        `document.querySelector("#vl53l1x_value").textContent.includes("${expected}")`,
      ));
    }
    async function pressA() {
      const position = await until('board button A', () => evaluate(`
        (() => {
          const board = document.querySelector("#board-viewer");
          const button = board?.contentDocument?.querySelector('[data-button="a"]');
          if (!button) return null;
          const outer = board.getBoundingClientRect();
          const inner = button.getBoundingClientRect();
          return {x: outer.left + inner.left + inner.width / 2, y: outer.top + inner.top + inner.height / 2};
        })()
      `));
      for (const type of ['mousePressed', 'mouseReleased']) {
        await send('Input.dispatchMouseEvent', {type, ...position, button: 'left', clickCount: 1});
      }
    }

    // 0 on the slider is "no target": the driver gives 0 with range status 2
    // (signal failed), steami.Distance -1, cm() nan, Proximity 0.
    await slideTo('Home', 36, 0);
    if (await image() !== initialImage || /Distance mesurée\s*:\s*-1 mm/.test(await consoleText())) {
      throw new Error('The reading changed before pressing A');
    }
    await pressA();
    await until('invalid reading after pressing A', async () => {
      const text = await consoleText();
      return /Distance mesurée\s*:\s*-1 mm/.test(text) && /Pilote\s*:\s*0 2 True 0 False/.test(text);
    });

    await slideTo('End', 35, 2500);
    if (/Distance mesurée\s*:\s*2500 mm/.test(await consoleText())) {
      throw new Error('The reading changed before pressing A');
    }
    await pressA();
    await until('new reading after pressing A', async () => /Distance mesurée\s*:\s*2500 mm/.test(await consoleText()));
    await until('valid driver reading after pressing A', async () => /Pilote\s*:\s*2500 0 False 0 False/.test(await consoleText()));
    if (await image() === initialImage) throw new Error('The screen did not show the new reading');
    const after = revision + '-distance-apres-A.png';
    await saveScreenshot(browser, after);
    result.captures.push(after);
  } catch (error) {
    const failure = revision + '-echec.png';
    await saveScreenshot(browser, failure).then(() => result.captures.push(failure), () => {});
    result.error = error.message;
  } finally {
    await browser.close();
  }
}

async function testScreenImport(revision, result) {
  const browser = await newBrowserTab();
  const {evaluate} = browser;
  try {
    // The lib documents `from steami_screen import Screen`: the simulated
    // package must re-export it, not only the color constants. As in the
    // lib, it draws through a display adapter (here the board's).
    await startProgram(browser, revision, [
      'from steami import Steami',
      'from steami_screen import Screen',
      '',
      's = Screen(Steami.display())',
      's.clear(1)',
      's.show()',
      '',
    ].join('\n'));
    const consoleText = () => evaluate('document.querySelector("#console").innerText');
    await until('steami_screen.Screen draws without ImportError', async () => {
      const text = await consoleText();
      if (/Traceback|ImportError|cannot import name/i.test(text)) {
        throw new Error('steami_screen import failed: ' + text.slice(0, 200));
      }
      return evaluate(`
        (() => {
          const screen = document.querySelector(".canvas-steami-screen");
          if (!screen) return false;
          const pixels = screen.getContext("2d").getImageData(0, 0, screen.width, screen.height).data;
          return pixels.some((value, i) => i % 4 !== 3 && value > 0);
        })()
      `);
    }, 30000);
  } catch (error) {
    const failure = revision + '-steami-screen-echec.png';
    await saveScreenshot(browser, failure).then(() => result.captures.push(failure), () => {});
    result.error = error.message;
  } finally {
    await browser.close();
  }
}

async function testBleImport(revision, result) {
  const browser = await newBrowserTab();
  const {evaluate} = browser;
  try {
    // stm32_ble_uart must load even when the program has not imported
    // bluetooth itself: the module's fallback import must not break on a
    // Skulpt Suspension.
    await startProgram(browser, revision, "from stm32_ble_uart import UART_BLE\nprint('ble ok')\n");
    const consoleText = () => evaluate('document.querySelector("#console").innerText');
    await until('UART_BLE import prints ble ok', async () => {
      const text = await consoleText();
      if (/TypeError|Traceback|is not a function|undefined/i.test(text)) {
        throw new Error('UART_BLE import failed: ' + text.slice(0, 200));
      }
      return text.includes('ble ok');
    }, 30000);
  } catch (error) {
    const failure = revision + '-ble-echec.png';
    await saveScreenshot(browser, failure).then(() => result.captures.push(failure), () => {});
    const text = await evaluate('document.querySelector("#console")?.innerText').catch(() => '');
    result.error = error.message + ' | console: ' + String(text).slice(0, 200);
  } finally {
    await browser.close();
  }
}

async function testFileErrors(revision, result) {
  const browser = await newBrowserTab();
  const {evaluate} = browser;
  try {
    // Python 3 makes IOError an alias of OSError: both must catch a missing
    // file. Binary files take bytes only and refuse use after close().
    await startProgram(browser, revision, [
      'try:',
      '    open("absent.txt")',
      'except IOError:',
      '    print("ioerror ok")',
      'try:',
      '    open("absent.txt")',
      'except OSError:',
      '    print("oserror ok")',
      'f = open("data.bin", "wb")',
      'try:',
      '    f.write("abc")',
      'except TypeError:',
      '    print("str refused")',
      'f.write(b"ab\\ncd")',
      'f.close()',
      'try:',
      '    f.write(b"x")',
      'except ValueError:',
      '    print("closed refused")',
      'f = open("data.bin", "rb")',
      'assert f.readline() == b"ab\\n"',
      'assert f.read(-1) == b"cd"',
      'f.seek(0)',
      'assert f.read(None) == b"ab\\ncd"',
      'f.close()',
      // Text mode: read(), readline(), readlines(), the iteration and seek()
      // share one position, and a last line without "\n" is a line.
      'f = open("lines.txt", "w")',
      'f.write("ab\\ncd\\n\\nef")',
      'f.close()',
      'f = open("lines.txt")',
      'assert (f.read(1), f.readline(), f.tell()) == ("a", "b\\n", 3)',
      'assert (f.readline(), f.readline(), f.readline(), f.readline()) == ("cd\\n", "\\n", "ef", "")',
      'f.seek(3)',
      'assert (f.readline(), f.read()) == ("cd\\n", "\\nef")',
      'f.seek(0)',
      'assert (f.readline(), f.readlines(), f.readlines()) == ("ab\\n", ["cd\\n", "\\n", "ef"], [])',
      'f.seek(3)',
      'assert [line for line in f] == ["cd\\n", "\\n", "ef"]',
      'f.close()',
      'print("files ok")',
      '',
    ].join('\n'));
    const consoleText = () => evaluate('document.querySelector("#console").innerText');
    await until('file errors and binary I/O', async () => {
      const text = await consoleText();
      if (/Traceback|Error:/.test(text)) throw new Error('file test failed: ' + text.slice(0, 300));
      return text.includes('files ok');
    }, 30000);
    const text = await consoleText();
    for (const marker of ['ioerror ok', 'oserror ok', 'str refused', 'closed refused']) {
      if (!text.includes(marker)) throw new Error('missing "' + marker + '": ' + text.slice(0, 300));
    }
  } catch (error) {
    const failure = revision + '-fichiers-echec.png';
    await saveScreenshot(browser, failure).then(() => result.captures.push(failure), () => {});
    const text = await evaluate('document.querySelector("#console")?.innerText').catch(() => '');
    result.error = error.message + ' | console: ' + String(text).slice(0, 300);
  } finally {
    await browser.close();
  }
}

// collections, and __import__() called by the program (steamicc/interfaces#388).
async function testImports(revision, result) {
  await testProgram(revision, result, 'imports', [
    'from collections import OrderedDict, deque, namedtuple',
    'Point = namedtuple("Point", ("x", "y"))',
    'p = Point(1, 2)',
    'assert (p.x, p.y, p[0], len(p)) == (1, 2, 1, 2)',
    'last = deque((), 2)',
    'for n in range(3):',
    '    last.append(n)',
    'assert (len(last), last.popleft(), last.popleft()) == (2, 1, 2)',
    'assert list(OrderedDict([("b", 1), ("a", 2)])) == ["b", "a"]',
    'import keyword',
    'assert keyword.iskeyword("while") and not keyword.iskeyword("steami")',
    'import math',
    'assert __import__("math") is math',
    'assert __import__("math", None, None, ("pi",)).pi == math.pi',
    'assert __import__("math", {}, {}, ["pi"], 0).pi == math.pi',
    'assert __import__("steami").Steami.release()',
    'assert __import__("annexe").DOUBLE(4) == 8',
    'for bad, expected in (("no_such_module", ImportError), (3, TypeError), ("", ValueError)):',
    '    try:',
    '        __import__(bad)',
    '    except expected:',
    '        pass',
    '    else:',
    '        raise AssertionError(bad)',
  ], {'annexe.py': 'def DOUBLE(n):\n    return n * 2\n'});
}

// raise alone gives the error of MicroPython when there is no exception to raise again.
const testBareRaise = (revision, result) => testProgram(revision, result, 'bare-raise', [
  'try:',
  '    raise',
  'except RuntimeError as error:',
  '    assert str(error) == "no active exception to reraise", str(error)',
  'else:',
  '    raise AssertionError("raise did nothing")',
  'try:',
  '    try:',
  '        raise ValueError("first")',
  '    except ValueError:',
  '        raise',
  'except ValueError as error:',
  '    assert str(error) == "first"',
]);

async function testRandomBits(revision, result) {
  const browser = await newBrowserTab();
  const {evaluate} = browser;
  try {
    // mcp23009e/simon and mcp23009e/reaction-timer draw their rounds this way.
    await startProgram(browser, revision, [
      'import random',
      'from random import getrandbits, randint',
      'for bits in (0, 1, 2, 11, 32):',
      '    draws = [getrandbits(bits) for _ in range(200)]',
      '    assert all(0 <= n < 2 ** bits for n in draws), bits',
      '    assert bits == 0 or len(set(draws)) > 1, bits',
      'assert len({random.getrandbits(2) for _ in range(400)}) == 4',
      'assert 1 <= randint(1, 6) <= 6',
      'for bits in (-1, 33):',
      '    try:',
      '        getrandbits(bits)',
      '    except ValueError:',
      '        print("refused", bits)',
      'print("bits ok")',
      '',
    ].join('\n'));
    const consoleText = () => evaluate('document.querySelector("#console").innerText');
    await until('random.getrandbits', async () => {
      const text = await consoleText();
      if (/Traceback|Error:/.test(text)) throw new Error('getrandbits failed: ' + text.slice(0, 300));
      return /refused -1[\s\S]*refused 33[\s\S]*bits ok/.test(text);
    }, 30000);
  } catch (error) {
    const failure = revision + '-getrandbits-echec.png';
    await saveScreenshot(browser, failure).then(() => result.captures.push(failure), () => {});
    result.error = error.message;
  } finally {
    await browser.close();
  }
}

async function testComprehensions(revision, result) {
  const browser = await newBrowserTab();
  const {evaluate} = browser;
  try {
    // A function called in the element of a dict or set comprehension: Skulpt did not know its name.
    await startProgram(browser, revision, [
      'r = {"a": (1, -2), "b": (3, 9)}',
      'assert {n: max(v) for n, v in r.items()} == {"a": 1, "b": 9}',
      'assert {abs(n) for n in (-1, 1, 2)} == {1, 2}',
      'def nested(limit):',
      '    return {str(n): {k: max(k, limit) for k in (1, 5)} for n, (x, y) in r.items() if abs(y) < limit}',
      'assert nested(4) == {"a": {1: 4, 5: 5}}, nested(4)',
      'assert [abs(n) for n in (-1, 2)] == [1, 2]',
      'print("comprehensions ok")',
      '',
    ].join('\n'));
    await until('comprehensions', async () => {
      const error = await evaluate(`
        [...document.querySelectorAll("#error-message")].filter(e => e.getClientRects().length).map(e => e.innerText).join("")
      `);
      if (error) throw new Error('comprehensions failed: ' + error.slice(0, 300));
      return (await evaluate('document.querySelector("#console").innerText')).includes('comprehensions ok');
    }, 30000);
  } catch (error) {
    const failure = revision + '-comprehensions-echec.png';
    await saveScreenshot(browser, failure).then(() => result.captures.push(failure), () => {});
    result.error = error.message;
  } finally {
    await browser.close();
  }
}

// Run a program that ends with print("<name> ok"), and fail on the error that the page shows.
async function testProgram(revision, result, name, lines, modules = {}) {
  const browser = await newBrowserTab();
  const {evaluate} = browser;
  try {
    await startProgram(browser, revision, [...lines, `print("${name} ok")`, ''].join('\n'), {modules});
    const consoleText = () => evaluate('document.querySelector("#console").innerText');
    await until(name, async () => {
      const error = await pageError(evaluate);
      if (error) throw new Error(name + ' failed: ' + error.slice(0, 300) + ' | console: ' + (await consoleText()).slice(-300));
      return (await consoleText()).includes(name + ' ok');
    }, 40000);
  } catch (error) {
    const failure = revision + '-' + name + '-echec.png';
    await saveScreenshot(browser, failure).then(() => result.captures.push(failure), () => {});
    result.error = error.message;
  } finally {
    await browser.close();
  }
}

const pageError = evaluate => evaluate(`
  [...document.querySelectorAll("#error-message")].filter(e => e.getClientRects().length).map(e => e.innerText).join("")
`);

const testAsyncio = (revision, result) => testProgram(revision, result, 'asyncio', [
  'import asyncio, time',
  'log = []',
  '',
  'async def worker(name, delay, count):',
  '    for i in range(count):',
  '        log.append(name)',
  '        await asyncio.sleep_ms(delay)',
  '    return name',
  '',
  'async def bad():',
  '    await asyncio.sleep_ms(5)',
  '    raise ValueError("boom")',
  '',
  'async def forever():',
  '    try:',
  '        while True:',
  '            await asyncio.sleep(1)',
  '    except asyncio.CancelledError:',
  '        log.append("cancelled")',
  '        raise',
  '',
  'class Counter:',
  '    async def __aenter__(self):',
  '        await asyncio.sleep_ms(1)',
  '        return self',
  '',
  '    async def __aexit__(self, *_):',
  '        log.append("exit")',
  '',
  '    def __aiter__(self):',
  '        self.n = 0',
  '        return self',
  '',
  '    async def __anext__(self):',
  '        await asyncio.sleep_ms(1)',
  '        self.n += 1',
  '        if self.n > 3:',
  '            raise StopAsyncIteration',
  '        return self.n',
  '',
  'async def user(lock, n):',
  '    async with lock:',
  '        log.append(n)',
  '        await asyncio.sleep_ms(5)',
  '        log.append(n)',
  '',
  'async def set_later(event):',
  '    await asyncio.sleep_ms(10)',
  '    event.set()',
  '',
  'async def main():',
  '    assert await asyncio.gather(worker("a", 30, 3), worker("b", 30, 3)) == ["a", "b"]',
  '    assert log == ["a", "b", "a", "b", "a", "b"], log',
  '    # A task that does not await blocks the others, as on the board.',
  '    task = asyncio.create_task(worker("c", 5, 1000))',
  '    await asyncio.sleep_ms(50)',
  '    before = len(log)',
  '    time.sleep_ms(100)',
  '    assert len(log) == before > 6',
  '    task.cancel()',
  '    try:',
  '        await task',
  '        assert False',
  '    except asyncio.CancelledError:',
  '        assert task.done()',
  '    try:',
  '        await asyncio.gather(bad(), worker("d", 1, 1))',
  '        assert False',
  '    except ValueError as error:',
  '        assert str(error) == "boom"',
  '    results = await asyncio.gather(bad(), worker("d", 1, 1), return_exceptions=True)',
  '    assert isinstance(results[0], ValueError) and results[1] == "d"',
  '    try:',
  '        await asyncio.wait_for(forever(), 0.05)',
  '        assert False',
  '    except asyncio.TimeoutError:',
  '        assert log[-1] == "cancelled", log',
  '    async with Counter() as counter:',
  '        assert [n async for n in counter] == [1, 2, 3]',
  '        total = 0',
  '        async for n in counter:',
  '            total += n',
  '        assert total == 6',
  '    assert log[-1] == "exit"',
  '    event, lock = asyncio.Event(), asyncio.Lock()',
  '    asyncio.create_task(set_later(event))',
  '    assert await event.wait() and event.is_set()',
  '    await asyncio.gather(user(lock, 1), user(lock, 2))',
  '    assert log[-4:] == [1, 1, 2, 2], log',
  '    asyncio.create_task(worker("left", 1, 1000))',
  '    return "done"',
  '',
  'assert asyncio.run(main()) == "done"',
  'asyncio.new_event_loop()',
  'assert asyncio.run(worker("again", 1, 2)) == "again"',
  'time.sleep_ms(50)',
  'assert "left" not in log, "a task outlived its loop"',
]);

const testAioble = (revision, result) => testProgram(revision, result, 'aioble', [
  'import asyncio, struct, time',
  'import aioble',
  'import bluetooth',
  'service = aioble.Service(bluetooth.UUID(0x181A))',
  'value = aioble.Characteristic(service, bluetooth.UUID(0x2A6E), read=True, notify=True)',
  'aioble.register_services(service)',
  'value.write(struct.pack("<hB", -300, 7), send_update=True)',
  'assert struct.unpack("<hB", value.read()) == (-300, 7)',
  'assert struct.unpack("<f", struct.pack("<f", 1.5)) == (1.5,) and struct.calcsize("<hHB") == 5',
  '',
  'async def main():',
  '    start = time.ticks_ms()',
  '    async with aioble.scan(300, interval_us=30000, window_us=30000, active=True) as scanner:',
  '        async for found in scanner:',
  '            assert False, "no device is there"',
  '    assert time.ticks_diff(time.ticks_ms(), start) >= 300',
  '    try:',
  '        async with await aioble.advertise(100000, name="STeaMi", timeout_ms=200) as connection:',
  '            assert False, "no device is there"',
  '    except asyncio.TimeoutError:',
  '        print("advertised")',
  '',
  'asyncio.run(main())',
]);

const testAsyncModule = (revision, result) => testProgram(revision, result, 'module', [
  'import asyncio',
  'from blinker import Blinker, blink',
  'assert asyncio.run(blink(3)) == 3',
  'assert asyncio.run(Blinker().run()) == "run"',
], {
  'blinker.py': [
    'import asyncio',
    '',
    'async def blink(times):',
    '    for _ in range(times):',
    '        await asyncio.sleep_ms(1)',
    '    return times',
    '',
    'class Blinker:',
    '    async def run(self):',
    '        await asyncio.gather(blink(1), blink(2))',
    '        return "run"',
    '',
  ].join('\n'),
});

async function testTasksStop(revision, result) {
  const browser = await newBrowserTab();
  const {evaluate} = browser;
  try {
    // avance/trois-taches of the sample: three tasks, one waits for an interrupt. They all stop with the program.
    await startProgram(browser, revision, [
      'import asyncio',
      'from machine import Pin',
      'button = Pin("A_BUTTON", Pin.IN, Pin.PULL_UP)',
      'pressed = asyncio.ThreadSafeFlag()',
      'button.irq(lambda pin: pressed.set(), Pin.IRQ_FALLING, hard=True)',
      '',
      'async def every(name, delay):',
      '    while True:',
      '        print(name)',
      '        await asyncio.sleep_ms(delay)',
      '',
      'async def count():',
      '    presses = 0',
      '    while True:',
      '        await pressed.wait()',
      '        presses += 1',
      '        print("presses:", presses)',
      '',
      'async def main():',
      '    asyncio.create_task(every("fast", 100))',
      '    asyncio.create_task(every("slow", 300))',
      '    asyncio.create_task(count())',
      '    await asyncio.sleep(60)',
      '',
      'asyncio.run(main())',
      '',
    ].join('\n'));
    const consoleText = () => evaluate('document.querySelector("#console").innerText');
    const times = async word => (await consoleText()).split(word).length - 1;
    await until('two tasks in turn', async () => await times('fast') > 6 && await times('slow') > 2, 30000);
    for (let press = 1; press <= 2; press++) {
      await evaluate('void $("#steami-a-button_slider").slider("value", 1)');
      await until('press ' + press, async () => (await consoleText()).includes('presses: ' + press));
      await evaluate('void $("#steami-a-button_slider").slider("value", 0)');
    }
    const error = await pageError(evaluate);
    if (error) throw new Error(error);
    await evaluate('void Simulator.stop()');
    await delay(500);
    const stopped = await consoleText();
    await delay(1000);
    if (await consoleText() !== stopped) throw new Error('The tasks go on after the stop');
    await evaluate('document.querySelector("#simulator_replay").click()');
    // The console may keep the text of the first run.
    const added = async () => (await consoleText()).replace(stopped, '');
    await until('second run', async () => (await added()).split('fast').length > 6, 30000);
    if ((await added()).includes('presses:')) throw new Error('A press of the first run is counted in the second one');
  } catch (error) {
    const failure = revision + '-taches-echec.png';
    await saveScreenshot(browser, failure).then(() => result.captures.push(failure), () => {});
    result.error = error.message;
  } finally {
    await browser.close();
  }
}

async function testJacdac(revision, result) {
  const browser = await newBrowserTab();
  const {evaluate} = browser;
  try {
    // The library of the board, with no module on the connector: it says so once, then gives its empty readings.
    await startProgram(browser, revision, [
      'import jacdac',
      'from jacdac import KeycapButton, LightSensor, MagnetSensor, RgbRing, RotaryButton, Slider',
      'from jacdac import Accelerometer, EnvSensor, Haptic, LineSensor, MoistureSensor, PhSensor, PowerModule, Relay, RgbStrip, Servo',
      'from jacdac import SolarSensor, SonarSensor, UltrasonicSensor',
      'assert jacdac.devices() == []',
      'button, ring = KeycapButton(), RgbRing()',
      'for _ in range(2):',
      '    assert not button.is_connected() and not button.was_pressed() and button.get_presses() == 0',
      'for value in (LightSensor().light_level(), MagnetSensor().strength(), RotaryButton().position(), Slider().position()):',
      '    assert value != value, value',
      'ring.fill((255, 0, 0))',
      'ring.set_pixel(0, (0, 255, 0))',
      'ring.show()',
      'assert ring.num_pixels() == 0',
      'assert not Slider.choose("Move a slider", timeout_ms=300).is_connected()',
      'climate = EnvSensor()',
      'for value in (climate.temperature(), climate.humidity(), MoistureSensor().moisture(), SolarSensor().light_level(),',
      '              SonarSensor().distance(), UltrasonicSensor().distance(), Accelerometer().x(), PhSensor().ph(), *LineSensor().read()):',
      '    assert value != value, value',
      'Haptic().vibrate(100)',
      'Servo().set_angle(90)',
      'relay, strip = Relay(), RgbStrip()',
      'relay.on()',
      'strip.fill((0, 0, 255))',
      'strip.show()',
      'assert not relay.is_connected() and not PowerModule().is_connected()',
      // The announce of the board to the modules, sent in the background twice a second
      'import _jacdac',
      'assert _jacdac.restarts >= 1, _jacdac.restarts',
      'print("jacdac ok")',
      '',
    ].join('\n'));
    const consoleText = () => evaluate('document.querySelector("#console").innerText');
    const failed = () => evaluate(`
      [...document.querySelectorAll("#error-message")].filter(e => e.getClientRects().length).map(e => e.innerText).join("")
    `);
    await until('jacdac without a module', async () => {
      const error = await failed();
      if (error) throw new Error('jacdac failed: ' + error.slice(0, 300));
      return (await consoleText()).includes('jacdac ok');
    }, 30000);
    const missing = (await consoleText()).match(/Keycap button: not on the Jacdac bus \(J01\)/g) ?? [];
    if (missing.length !== 1) throw new Error('The missing button is said ' + missing.length + ' times');
  } catch (error) {
    const failure = revision + '-jacdac-echec.png';
    await saveScreenshot(browser, failure).then(() => result.captures.push(failure), () => {});
    result.error = error.message;
  } finally {
    await browser.close();
  }
}

async function testBleBytes(revision, result) {
  const browser = await newBrowserTab();
  const {evaluate} = browser;
  try {
    // Bytes written to the BLE UART go through localStorage: they must come
    // back as the same bytes, not as the text of a JSON-serialized Uint8Array.
    await startProgram(browser, revision, [
      'import bluetooth',
      'from stm32_ble_uart import UART_BLE',
      '',
      'uart = UART_BLE(bluetooth.BLE())',
      'uart.write(b"abc")',
      'uart.write("d\u00e9")',
      'if uart.any():',
      '    print("ble read", uart.read(), uart.read())',
      '',
    ].join('\n'));
    // steamicc/interfaces#68: the STeaMi page registers itself in the
    // multiEditor storage on init so simulated BLE UART works on the first run.
    const registered = await evaluate(`
      Boolean(JSON.parse(localStorage.getItem("multiEditor") || "{}")[INTERFACE_NAME]?.[VittaInterface.id])
    `);
    if (!registered) {
      throw new Error('STeaMi page did not register in multiEditor localStorage');
    }
    const consoleText = () => evaluate('document.querySelector("#console").innerText');
    await until('UART_BLE reads back the bytes it wrote', async () => {
      const text = await consoleText();
      return text.includes("ble read b'abc' b'd\\xc3\\xa9'") && text.includes("BLE : b'abc'");
    }, 30000);
  } catch (error) {
    const failure = revision + '-ble-octets-echec.png';
    await saveScreenshot(browser, failure).then(() => result.captures.push(failure), () => {});
    const text = await evaluate('document.querySelector("#console")?.innerText').catch(() => '');
    result.error = error.message + ' | console: ' + String(text).slice(0, 300);
  } finally {
    await browser.close();
  }
}

// The programs of the py2vitta-equal fixtures, with the helper functions of the blocks in the code.
const fixtureProgram = name => readFile(new URL(`fixtures/py2vitta-equal/${name}`, import.meta.url), 'utf8');

async function testBluetoothThermometer(revision, result) {
  const browser = await newBrowserTab();
  const {evaluate} = browser;
  try {
    // The Bluetooth thermometer block: nothing goes on the air in the simulator, but the program must load and run
    // as with Radio: the factory (service, advertisement, irq), then the updates, a missing value (nan) included.
    const program = (await fixtureProgram('thermometre-bluetooth.py')).replace(
      /while True:\n(?:.*\n)+/,
      [
        'for temperature in (21.5, -3.25, float("nan")):',
        '    steami_ble_publish(temperature)',
        '    utime.sleep_ms(50)',
        'print("thermometer ok", bluetooth.BLE().gatts_read(1))',
        '',
      ].join('\n'),
    );
    await startProgram(browser, revision, program);
    const consoleText = () => evaluate('document.querySelector("#console").innerText');
    await until('thermometer runs to the end', async () => {
      const text = await consoleText();
      if (/Traceback|Error|not yet implemented/i.test(text)) {
        throw new Error('thermometer failed: ' + text.slice(0, 300));
      }
      // The last value that is not nan, -3.25 degrees: -325 hundredths, 0xFEBB little-endian.
      return text.includes("thermometer ok b'\\xbb\\xfe'");
    }, 30000);
  } catch (error) {
    const failure = revision + '-thermometre-bluetooth-echec.png';
    await saveScreenshot(browser, failure).then(() => result.captures.push(failure), () => {});
    result.error = error.message + ' | console: ' + String(await evaluate(
      'document.querySelector("#console").innerText').catch(() => '')).slice(-300);
  } finally {
    await browser.close();
  }
}

async function testBoardConfigBlocks(revision, result) {
  const browser = await newBrowserTab();
  const {evaluate} = browser;
  try {
    // The configuration zone blocks. The simulated zone lives in the page memory: the name written is read back
    // in the same run, and nothing is written to a real board (a new run starts with an empty zone).
    const program = (await fixtureProgram('carte-nom-etalonnage.py')).replace(
      /if steami_board_name\(\) == '':\n(?:.*\n)+/,
      [
        'print("avant [" + steami_board_name() + "]")',
        "steami_set_board_name('STeaMi-1')",
        'print("apres [" + steami_board_name() + "]")',
        'print("boussole", steami_calibration_stored("magnetometer"), "micro", steami_calibration_stored("microphone"))',
        'print("zone ok")',
        '',
      ].join('\n'),
    );
    await startProgram(browser, revision, program);
    const consoleText = () => evaluate('document.querySelector("#console").innerText');
    await until('configuration blocks run to the end', async () => {
      const text = await consoleText();
      if (/Traceback|Error/i.test(text)) throw new Error('config blocks failed: ' + text.slice(0, 300));
      return text.includes('zone ok');
    }, 30000);
    const text = await consoleText();
    for (const line of ['avant []', 'apres [STeaMi-1]', 'boussole False micro False']) {
      if (!text.includes(line)) throw new Error(`missing "${line}" in: ${text.slice(0, 300)}`);
    }
  } catch (error) {
    const failure = revision + '-zone-config-echec.png';
    await saveScreenshot(browser, failure).then(() => result.captures.push(failure), () => {});
    result.error = error.message + ' | console: ' + String(await evaluate(
      'document.querySelector("#console").innerText').catch(() => '')).slice(-300);
  } finally {
    await browser.close();
  }
}

async function testGroveI2c(revision, result) {
  const browser = await newBrowserTab();
  const {evaluate} = browser;
  try {
    // A Grove block generates its own external-bus setup: it must use the
    // firmware's named bus I2CEXT (I2C3), then run in the simulator.
    await startProgram(browser, revision, 'pass\n');
    const code = await evaluate(`(() => {
      const ws = new Blockly.Workspace();
      Blockly.Xml.domToWorkspace(Blockly.utils.xml.textToDom(
        '<xml xmlns="https://developers.google.com/blockly/xml"><block type="on_start">' +
        '<statement name="DO"><block type="communication_serialWrite"><value name="TEXT">' +
        '<block type="sensors_getBmp280Data"><field name="ADDR">0x77</field>' +
        '<field name="DATA">TEMP</field></block></value></block></statement></block></xml>'), ws);
      const generated = Blockly.Python.workspaceToCode(ws);
      ws.dispose();
      return generated;
    })()`);
    if (!code.includes('machine.I2C("I2CEXT", freq=100000)')) {
      throw new Error('Grove bus is not I2CEXT: ' + (code.match(/.*I2C\(.*/)?.[0] ?? code.slice(0, 200)));
    }
    await evaluate(`ace.edit("content_code").setValue(${JSON.stringify(code)}, -1)`);
    await until('Grove program saved in the editor', () => evaluate(
      `CodeManager.getSharedInstance().getCode().trim() === ${JSON.stringify(code.trim())}`,
    ));
    await evaluate('document.querySelector("#simulator_replay").click()');
    await until('Grove BMP280 temperature printed', async () => {
      const state = await evaluate(`({
        error: (() => { const e = document.querySelector("#error-message"); return e?.getClientRects().length ? e.innerText.trim() : ""; })(),
        console: document.querySelector("#console").innerText,
      })`);
      if (state.error) throw new Error('simulator error: ' + state.error.slice(0, 200));
      return /^-?\d+(\.\d+)?\s*$/m.test(state.console);
    }, 30000);
  } catch (error) {
    const failure = revision + '-grove-echec.png';
    await saveScreenshot(browser, failure).then(() => result.captures.push(failure), () => {});
    result.error = error.message;
  } finally {
    await browser.close();
  }
}

async function testWiringView(revision, result) {
  const browser = await newBrowserTab();
  const {evaluate} = browser;
  try {
    await startProgram(browser, revision, 'print("wiring")\n');
    await evaluate(`
      window.steamiE2EErrors = [];
      window.addEventListener("error", event => window.steamiE2EErrors.push(event.message));
      switchWiringMode();
    `);
    const view = () => evaluate(`
      (() => {
        const canvas = WiringSimulator.canvas;
        const {zoom, x, y} = WiringSimulator.view;
        return {wiring: Simulator.isInWiringMode, width: canvas.width, outer: canvas.offsetWidth,
          available: canvas.closest("#simulator-wires").clientWidth,
          finite: [zoom, x, y, WiringSimulator.getScale()].every(Number.isFinite), errors: window.steamiE2EErrors};
      })()
    `);
    const shown = await until('wiring view sized to the panel', async () => {
      const state = await view();
      return state.wiring && state.available > 0 && state.outer <= state.available && state;
    });
    const capture = revision + '-cablage.png';
    await saveScreenshot(browser, capture);
    result.captures.push(capture);
    // A hidden panel measures 0 px: the canvas must keep its size and the view stay finite.
    await evaluate('WiringSimulator.zoom(1); document.querySelector(".ide-simulator").style.display = "none"');
    await delay(500);
    const hidden = await view();
    await evaluate('document.querySelector(".ide-simulator").style.display = ""');
    await delay(500);
    const restored = await view();
    if (hidden.width !== shown.width || !hidden.finite || !restored.finite || restored.errors.length) {
      throw new Error('Wiring view broken: ' + JSON.stringify({shown, hidden, restored}));
    }
  } catch (error) {
    const failure = revision + '-cablage-echec.png';
    await saveScreenshot(browser, failure).then(() => result.captures.push(failure), () => {});
    result.error = error.message;
  } finally {
    await browser.close();
  }
}

async function testVariablesPanel(revision, result) {
  const browser = await newBrowserTab();
  const {evaluate} = browser;
  try {
    await startProgram(browser, revision, 'print("variables")\n');
    // The panel needs the board, and InterfaceConnection.varPanel is only built on connection:
    // the button, the table and their display are checked with a panel built the same way.
    const state = await until('variables panel button in the monitor', () => evaluate(`
      !!document.querySelector("#monitor-div-btn #repl-variables") &&
      !!document.querySelector("#monitor-debugger #variables-table-body-repl")
    `));
    if (!state) throw new Error('No variables panel in the STeaMi monitor');
    const shown = await evaluate(`
      (() => {
        window.steamiE2EVarPanel = new VariablesPanel(null);
        steamiE2EVarPanel.setVariablesPanel(true);
        steamiE2EVarPanel.updateDOM();
        return {
          visible: getComputedStyle(document.querySelector("#monitor-debugger")).display !== "none",
          active: document.querySelector("#repl-variables").classList.contains("activated"),
          rows: document.querySelectorAll("#variables-table-body-repl tr").length,
        };
      })()
    `);
    const hidden = await evaluate(`
      (() => {
        steamiE2EVarPanel.setVariablesPanel(false);
        return getComputedStyle(document.querySelector("#monitor-debugger")).display === "none";
      })()
    `);
    if (!shown.visible || !shown.active || shown.rows !== 1 || !hidden) {
      throw new Error('Variables panel not shown or hidden: ' + JSON.stringify({shown, hidden}));
    }
  } catch (error) {
    const failure = revision + '-variables-echec.png';
    await saveScreenshot(browser, failure).then(() => result.captures.push(failure), () => {});
    result.error = error.message;
  } finally {
    await browser.close();
  }
}

async function testRunIsolation(revision, result) {
  const browser = await newBrowserTab();
  const {evaluate} = browser;
  try {
    // A second run must start from a clean board: no callback, file, LED or
    // builtin left over by the first one.
    await startProgram(browser, revision, [
      'import os',
      'import time',
      'from mcp23009e import MCP23009E',
      'from steami import Buttons, Led, UsbFile',
      '',
      'print("files", len(os.listdir("/flash")))',
      'mcp = MCP23009E(None)',
      'mcp.interrupt_on_change(4, lambda level: print("callback", level))',
      'buttons = Buttons()',
      'buttons.is_pressed("RIGHT")',
      'Led().on(Led.RED)',
      'f = open("/flash/run.txt", "w")',
      'f.write("x")',
      'f.close()',
      'UsbFile().write_line("run")',
      'try:',
      '    memoryview()',
      'except TypeError:',
      '    print("memoryview TypeError")',
      'print("ready")',
      'while True:',
      '    time.sleep_ms(20)',
      '',
    ].join('\n'));
    const consoleText = () => evaluate('document.querySelector("#console").innerText');
    const count = (text, pattern) => (text.match(new RegExp(pattern, 'g')) ?? []).length;
    const ready = runs => until(`run ${runs} ready`, async () => {
      const error = await evaluate(`(() => {
        const element = document.querySelector("#error-message");
        return element?.getClientRects().length ? element.innerText.trim() : "";
      })()`);
      if (error) throw new Error('simulator error: ' + error.slice(0, 200));
      return count(await consoleText(), '\\bready\\b') === runs;
    }, 30000);
    await ready(1);
    await evaluate('document.querySelector("#simulator_replay").click()');
    await ready(2);
    const text = await consoleText();
    if (count(text, 'files 0') !== 2) throw new Error('/flash kept the files of the previous run');
    if (count(text, 'memoryview TypeError') !== 2) throw new Error('memoryview() without argument');
    const namespaces = () => evaluate(`
      ($._data(document.getElementById("steami-right-button_slider"), "events")?.slidechange ?? [])
        .map(handler => handler.namespace).filter(namespace => namespace.startsWith("steami"))
    `);
    const handlers = await namespaces();
    if (handlers.filter(namespace => namespace === 'steamiExpander').length !== 1 ||
        handlers.filter(namespace => namespace === 'steamiButtons').length !== 1) {
      throw new Error('slider listeners of the previous run remain: ' + handlers.join(', '));
    }
    await evaluate('void $("#steami-right-button_slider").slider("value", 1)');
    await until('expander callback', async () => count(await consoleText(), 'callback 0') >= 1);
    await delay(300);
    if (count(await consoleText(), 'callback 0') !== 1) throw new Error('a stopped program callback ran again');
    await evaluate('Simulator.stop()');
    const leftovers = await evaluate(`({
      files: Object.keys(Simulator.fileStorage ?? {}),
      usbFile: Simulator.Mosaic.steamiUsbFile !== undefined,
      leds: document.getElementById("board-viewer").contentDocument.querySelectorAll(".is-lit").length,
      memoryview: Sk.builtins.memoryview === Sk.builtin.memoryview,
    })`);
    const remaining = await namespaces();
    if (leftovers.files.length || leftovers.usbFile || leftovers.leds || !leftovers.memoryview || remaining.length) {
      throw new Error('state left after stop: ' + JSON.stringify({...leftovers, remaining}));
    }
  } catch (error) {
    const failure = revision + '-isolation-echec.png';
    await saveScreenshot(browser, failure).then(() => result.captures.push(failure), () => {});
    result.error = error.message;
  } finally {
    await browser.close();
  }
}

async function testLibraryApi(revision, result) {
  const browser = await newBrowserTab();
  const {evaluate} = browser;
  try {
    // Signatures and behaviours of micropython-steami-lib: a program that
    // runs in the simulator must run the same on the board.
    const v1c = revision === 'V1c';
    await startProgram(browser, revision, [
      'import framebuf',
      'import im34dt05',
      'import ism330dl',
      'import ssd1327',
      'import steami_config',
      'from bq27441 import BQ27441',
      'from lis2mdl import LIS2MDL',
      'from mcp23009e import MCP23009E',
      'from steami import Chip, Distance, Microphone, Radio, Release, Screen, Steami, Temperature, UsbFile',
      'from steami_config import SteamiConfig',
      'from steami_screen import FACES, GC9A01Display, LIGHT, SSD1327Display',
      'from steami_screen import Screen as WidgetScreen',
      'from steami_screen import rgb_to_gray4, rgb_to_rgb8, rgb_to_rgb565',
      'from time import ticks_diff, ticks_ms',
      'from vl53l1x import VL53L1X',
      'from wsen_pads.exceptions import WSENPADSDeviceNotFound, WSENPADSError',
      '',
      'def check(name, ok):',
      '    print(("ok " if ok else "FAIL ") + name)',
      '',
      's = Screen()',
      'red = (255, 0, 0)',
      's.menu(["a", "b"], 0, color=red)',
      's.compass(10, color=red)',
      's.watch(1, 2, 3, color=red)',
      's.face("happy", False, color=red)',
      'display = Steami.display()',
      `check("display adapter", isinstance(display, ${v1c ? 'GC9A01Display' : 'SSD1327Display'}))`,
      'widgets = WidgetScreen(display)',
      'widgets.title("x")',
      `check("steami_screen size", widgets.width == ${v1c ? 240 : 128} and widgets.k == ${v1c ? 2 : 1})`,
      'try:',
      '    WidgetScreen()',
      '    check("steami_screen needs a display", False)',
      'except TypeError:',
      '    check("steami_screen needs a display", True)',
      'check("FACES", len(FACES) == 16 and len(FACES["happy"]) == 18 and FACES["happy"][0] == 0x3D)',
      // Fast measures: read() waits for the next one, so that a loop needs no sleep.
      'def lasts(call, at_least):',
      '    call()',
      '    start = ticks_ms()',
      '    call()',
      '    return ticks_diff(ticks_ms(), start) >= at_least',
      'fast = Distance()',
      'check("Distance.set_fast", fast.set_fast() is True and fast.is_available())',
      'check("Distance.read waits once fast", lasts(fast.read, 25) and fast.read() == 500)',
      'check("Distance.cm once fast", lasts(fast.cm, 25) and fast.cm() == 50.0)',
      'sensor = VL53L1X(None)',
      'for args in ((25,), (15,), (33, 20), (33, 1001), (33, 40, "medium")):',
      '    try:',
      '        sensor.set_continuous(*args)',
      '        check("VL53L1X refuses " + str(args), False)',
      '    except ValueError:',
      '        pass',
      'check("VL53L1X.set_continuous", sensor.set_continuous(33, mode="short") is None',
      '      and lasts(sensor.read, 25) and sensor.read() == 500 and sensor.range_status() == 0)',
      's.clear()',
      's.show_rows(-5, 20)',
      's.show_rows(500, 10)',
      'widgets.show_rows(0, 10)',
      'check("rgb_to_*", rgb_to_gray4(LIGHT) == 11 and rgb_to_rgb8(3) == (51, 51, 51)',
      '      and rgb_to_rgb565((255, 255, 255)) == 0xFFFF)',
      'check("Release.V1AB", Release.V1AB == "V1a/V1b")',
      'check("revision", Steami.revision() is None)',
      'check("daplink_bridge", Steami.daplink_bridge() is Steami.daplink_bridge())',
      'check("daplink_flash", Steami.daplink_flash() is Steami.daplink_flash())',
      'usb = UsbFile()',
      'check("UsbFile empty at start", usb.is_empty() is True)',
      'usb.write_line("a")',
      'check("UsbFile not empty once written", usb.is_empty() is False)',
      'usb.clear()',
      'check("UsbFile empty once erased", usb.is_empty() is True)',
      // As the DAPLink chip: some names are refused, and the file keeps its name.
      'check("UsbFile.set_name", usb.set_name("mesures") is True)',
      'for name in (" a", "a:b", "a.b", "a[", "a]", "a" + chr(92), chr(34)):',
      '    check("UsbFile.set_name refuses " + name, usb.set_name(name) is False)',
      '    try:',
      '        Steami.daplink_flash().set_filename(name, "TXT")',
      '        check("DaplinkFlash.set_filename refuses " + name, False)',
      '    except OSError:',
      '        pass',
      'check("refused names change nothing", Steami.daplink_flash().get_filename() == ("MESURES", "CSV"))',
      'try:',
      '    Steami.begin("V2")',
      '    check("begin validates", False)',
      'except ValueError:',
      '    check("begin validates", True)',
      'check("shared microphone", Steami.imp34dt05() is im34dt05._shared_microphone())',
      'config = Steami.config()',
      'config.set_microphone_calibration(offset=3.0)',
      'config.save()',
      'check("calibrate microphone", Steami.calibrate(Chip.IMP34DT05)',
      '      and Steami.imp34dt05().level_offset() == 3.0)',
      'for value in (float("nan"), float("inf"), -2147483648.0):',
      '    broken = SteamiConfig(Steami.daplink_bridge())',
      '    broken.set_accelerometer_calibration(oy=value)',
      '    try:',
      '        broken.save()',
      '        check("SteamiConfig refuses " + str(value), False)',
      '    except steami_config.SteamiConfigSaveError as error:',
      '        check("SteamiConfig refuses " + str(value), error.reason == "invalid_value" and not error.zone_may_be_empty)',
      'broken.load_strict()',
      'check("a refused save writes nothing", broken.get_microphone_calibration()["offset"] == 3.0)',
      'Steami.ism330dl()',
      'Steami.end()',
      'check("end forgets drivers", not steami_config._drivers)',
      'check("end resets offset", im34dt05._shared_microphone().level_offset() == 0)',
      'for name in ("available", "overruns", "set_level_offset", "level_offset"):',
      '    check("Microphone." + name, not hasattr(Microphone(), name))',
      'check("Temperature.offset", not hasattr(Temperature(), "offset"))',
      'axis = SteamiConfig.unturned_magnetometer_axis',
      'check("unturned axis", axis(50, 200, 200) == "X" and axis(200, float("nan"), 200) == "Y"',
      '      and axis(200, 200, 200) is None)',
      'ism330dl.ISM330DL(None)',
      'try:',
      '    ism330dl.ISM330DL(None, 0x6A)',
      '    check("ISM330DL address", False)',
      'except OSError:',
      '    check("ISM330DL address", True)',
      // The names of the library since micropython-steami-lib#1022.
      'imu = ism330dl.ISM330DL(None)',
      'for rates, name in (((0, 0, 35), "TURNING_RIGHT"), ((0, 0, -35), "TURNING_LEFT"),',
      '        ((35, 0, 0), "TILTING_LEFT"), ((-35, 0, 0), "TILTING_RIGHT"),',
      '        ((0, 35, 0), "TILTING_DOWN"), ((0, -35, 0), "TILTING_UP")):',
      '    imu.gyroscope_dps = lambda: rates',
      '    check("ISM330DL.motion " + name, imu.motion() == (name, 35))',
      // As on the board: an unknown mode or rate is refused and changes nothing.
      'mag = LIS2MDL(None)',
      'for mode in ("single", "idle", "continuous"):',
      '    mag.set_mode(mode)',
      '    check("LIS2MDL.set_mode " + mode, mag.get_mode() == mode)',
      'for mode in ("single", "continuous"):',
      '    mag.power_on(mode)',
      '    check("LIS2MDL.power_on " + mode, mag.get_mode() == mode)',
      'for hz in (10, 20, 50, 100):',
      '    mag.set_odr(hz)',
      '    mag.set_continuous(hz)',
      '    check("LIS2MDL rate " + str(hz), mag._odr_hz == hz)',
      'mag.set_odr(50)',
      'mag.set_mode("single")',
      'for name, value, message in (("set_mode", "Idle", "invalid mode"), ("set_mode", None, "invalid mode"),',
      '        ("power_on", "idle", "invalid mode"), ("power_on", None, "invalid mode"),',
      '        ("set_odr", 25, "hz must be 10, 20, 50 or 100"), ("set_odr", "10", "hz must be 10, 20, 50 or 100"),',
      '        ("set_continuous", 25, "hz must be 10, 20, 50 or 100")):',
      '    try:',
      '        getattr(mag, name)(value)',
      '        refused = False',
      '    except ValueError as error:',
      '        refused = str(error) == message',
      '    check("LIS2MDL." + name + " refuses " + str(value),',
      '          refused and mag.get_mode() == "single" and mag._odr_hz == 50)',
      'check("LIS2MDL constructor rate", LIS2MDL(None, odr_hz=20)._odr_hz == 20)',
      'try:',
      '    LIS2MDL(None, odr_hz=25)',
      '    check("LIS2MDL constructor refuses 25", False)',
      'except ValueError as error:',
      '    check("LIS2MDL constructor refuses 25", str(error) == "hz must be 10, 20, 50 or 100")',
      'expander = MCP23009E(None)',
      'expander.setup(0, 1, 1, 1)',
      'check("MCP23009E polarity", expander.get_level(0) == 0)',
      // The behaviours of micropython-steami-lib v0.93.23.
      'def raises(call, message=None, kind=ValueError):',
      '    try:',
      '        call()',
      '    except kind as error:',
      '        return message is None or str(error) == message',
      '    return False',
      'for name, call in (("setup", lambda: expander.setup(8, 0)),',
      '        ("interrupt_on_change", lambda: expander.interrupt_on_change(8, print)),',
      '        ("interrupt_on_falling", lambda: expander.interrupt_on_falling(8, print)),',
      '        ("interrupt_on_rising", lambda: expander.interrupt_on_rising(8, print))):',
      '    check("MCP23009E." + name + " refuses 8", raises(call, "gpx must be 0 to 7"))',
      'check("MCP23009E ignores 8", expander.set_level(8, 1) is None and expander.get_level(8) == 0',
      '      and expander.disable_interrupt(8) is None)',
      'expander.set_level(1, 1)',
      'expander.setup(1, 0)',
      'check("MCP23009E input keeps its level", expander.get_level(1) == 0)',
      'expander.set_level(1, 1)',
      'check("MCP23009E output level", expander.get_level(1) == 1)',
      'check("MCP23009E starts reset", MCP23009E(None).setup(1, 0) is None and expander.get_level(1) == 0)',
      'gauge = BQ27441(None)',
      'check("BQ27441 flags", gauge.soc_flag() is False and gauge.socf_flag() is False',
      '      and gauge.sealed() is False and gauge.device_id() == 0x0421)',
      'sensor.set_continuous(100)',
      'start = ticks_ms()',
      'sensor.set_continuous(33)',
      'check("VL53L1X.set_continuous waits for the last measure", ticks_diff(ticks_ms(), start) >= 105)',
      ...(v1c ? [
        'from bme280 import BME280',
        'climate = BME280(None)',
        'climate.set_oversampling(humidity=0)',
        't, p, h = climate.read()',
        'check("BME280 without humidity", t == t and p == p and h != h)',
        'climate.set_oversampling(temperature=0, humidity=1)',
        'check("BME280 without temperature", all([value != value for value in climate.read()]))',
        'climate.set_oversampling(temperature=1)',
        'check("BME280 again", all([value == value for value in climate.read()]))',
      ] : [
        'from apds9960 import uAPDS9960',
        'from wsen_pads import WSEN_PADS',
        'light = uAPDS9960(None)',
        'light.set_ambient_light_gain(3)',
        'light.set_proximity_gain(1)',
        'light.set_led_drive(2)',
        'light.enable_light_sensor()',
        'light.enable_proximity_sensor()',
        'check("APDS9960 keeps its settings", (light.get_ambient_light_gain(), light.get_proximity_gain(),',
        '      light.get_led_drive()) == (3, 1, 2))',
        'light.enable_gesture_sensor()',
        'check("APDS9960.gesture timeout", light.gesture(timeout_ms=0) == 0)',
        'pads = WSEN_PADS(None)',
        'check("WSEN_PADS rates", raises(lambda: pads.set_continuous(8), "Invalid ODR value")',
        '      and raises(lambda: pads.set_continuous(6, low_noise=True),',
        '                 "Low-noise mode is not available at 100 Hz or 200 Hz"))',
      ]),
      'check("wsen_pads.exceptions", issubclass(WSENPADSDeviceNotFound, WSENPADSError))',
      'buffer = framebuf.FrameBuffer(bytearray(8), 8, 8, framebuf.MONO_HLSB)',
      'buffer.ellipse(3.5, 3.2, 2.0, 1.0, 1)',
      'check("SSD1327.fill_rect", hasattr(ssd1327.SSD1327, "fill_rect"))',
      // The simulated board is alone on the air: Radio runs and hears nobody.
      'radio = Radio()',
      'check("Radio.begin", radio.begin() and radio.chip() == "STM32WB55" and radio.name() == "STeaMi-0000")',
      'radio.set_interval(200)',
      'radio.listen()',
      'radio.advertise("STeaMi-A", 12)',
      'radio.advertise(value="hello", size=1)',
      'radio.advertise(value=-100, size=1)',
      'check("Radio hears nobody", radio.devices() == [] and radio.value("STeaMi-B") is None',
      '      and radio.rssi("STeaMi-B") is None and not radio.received("STeaMi-B"))',
      'check("Radio.scan", radio.scan(50) == 0)',
      'for args in ((200, 1), (40000, 2), ("a" * 16, 2)):',
      '    try:',
      '        radio.advertise(None, args[0], args[1])',
      '        check("Radio refuses " + str(args), False)',
      '    except ValueError:',
      '        pass',
      // As on the board: size=True is size=1; a name that is not a text and
      // an interval that is not a number raise TypeError.
      'radio.advertise("STeaMi-A", 3, size=True)',
      'for call in (lambda: radio.advertise(5, 3), lambda: radio.set_interval("x")):',
      '    try:',
      '        call()',
      '        check("Radio TypeError", False)',
      '    except TypeError:',
      '        pass',
      'radio.stop_advertising()',
      'radio.listen(False)',
      'radio.end()',
      'print("done")',
      '',
    ].join('\n'));
    await until('library API checks', async () => {
      const state = await evaluate(`({
        error: (() => {
          const element = document.querySelector("#error-message");
          return element?.getClientRects().length ? element.innerText.trim() : "";
        })(),
        console: document.querySelector("#console").innerText,
      })`);
      if (state.error) throw new Error('simulator error: ' + state.error.slice(0, 200));
      return /^done$/m.test(state.console) && state.console;
    }, 30000).then(text => {
      const failures = text.split('\n').filter(line => line.startsWith('FAIL '));
      if (failures.length) throw new Error(failures.join(', '));
    });
  } catch (error) {
    const failure = revision + '-api-echec.png';
    await saveScreenshot(browser, failure).then(() => result.captures.push(failure), () => {});
    result.error = error.message;
  } finally {
    await browser.close();
  }
}

// The helper of the three "if received" blocks, as the blocks write it (the fixture of the Python to blocks tests).
const RADIO_TAKE_HELPER = (await readFile(new URL('fixtures/py2vitta-equal/radio-messages.py', import.meta.url), 'utf8'))
  .match(/^def steami_radio_take[\s\S]*?^steami_radio_seen = \[\]\n/m)[0].trimEnd().split('\n');

// The pixels of every face of the library, lit or not, on the simulated screen: see the fixture.
const FACE_PIXELS = JSON.parse(await readFile(new URL('fixtures/steami-simulator/faces.json', import.meta.url), 'utf8')).faces;

async function shownPixels(evaluate) {
  return evaluate(`(async () => {
    const screen = document.querySelector(".canvas-steami-screen");
    const data = screen.getContext("2d").getImageData(0, 0, screen.width, screen.height).data;
    let lit = "";
    for (let i = 0; i < data.length; i += 4) lit += data[i] || data[i + 1] || data[i + 2] ? "1" : "0";
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(lit)));
    return {width: screen.width, hash: [...hash.slice(0, 8)].map(byte => byte.toString(16).padStart(2, "0")).join("")};
  })()`);
}

async function checkFace(evaluate, name) {
  const {width, hash} = await shownPixels(evaluate);
  if (hash !== FACE_PIXELS[width + ' ' + name]) throw new Error('"' + name + '" is not drawn like the library on ' + width + ' px');
}

// The program shows one face, prints its name and gives the test the time to read it.
async function testFaces(revision, result) {
  const browser = await newBrowserTab();
  const {evaluate} = browser;
  try {
    const size = revision === 'V1c' ? '240 ' : '128 ';
    const names = Object.keys(FACE_PIXELS).filter(key => key.startsWith(size)).map(key => key.slice(size.length));
    await startProgram(browser, revision, [
      'from time import sleep_ms',
      'from steami import Screen',
      'from steami_screen import FACES',
      'screen = Screen()',
      'screen.clear()',
      'screen.face("unknown")',
      'screen.show()',
      'print("shown nothing")',
      'sleep_ms(700)',
      'for name in ' + JSON.stringify(names) + ':',
      '    face = name.split(" ")[0]',
      '    screen.clear()',
      '    screen.face(face, compact="compact" in name)',
      '    screen.show()',
      '    print("shown " + name)',
      '    sleep_ms(700)',
      'screen.clear()',
      'screen.face(FACES["cool"])',
      'screen.show()',
      'print("shown bytes")',
      'sleep_ms(700)',
      'screen.clear()',
      'screen.face((0x80, 0, 0, 0, 0, 0, 0, 0x01))',
      'screen.show()',
      'print("shown drawing")',
      '',
    ].join('\n'));
    const last = async () => (await evaluate('document.querySelector("#console").innerText')).match(/shown .+/g)?.at(-1)?.trim();
    const seen = new Set();
    await until('every face shown', async () => {
      const name = (await last())?.slice(6);
      if (!name || seen.has(name)) return false;
      if (names.includes(name)) await checkFace(evaluate, name);
      if (name === 'bytes') await checkFace(evaluate, 'cool');
      seen.add(name);
      return name === 'drawing';
    }, 60000);
    const missing = names.filter(name => !seen.has(name));
    if (missing.length) throw new Error('not seen: ' + missing.join(', '));
    // A drawing of 8 x 8 squares: the first and the last square
    const corners = await evaluate(`(() => {
      const screen = document.querySelector(".canvas-steami-screen");
      const side = Math.floor(screen.width * 11 / 128);
      const from = screen.width / 2 - 4 * side;
      const lit = (row, col) => screen.getContext("2d")
        .getImageData(from + col * side + side / 2, from + row * side + side / 2, 1, 1).data[0] > 0;
      return [lit(0, 0), lit(7, 7), lit(0, 1), lit(4, 4)].join();
    })()`);
    if (corners !== 'true,true,false,false') throw new Error('8 x 8 drawing: ' + corners);
  } catch (error) {
    const failure = revision + '-faces-echec.png';
    await saveScreenshot(browser, failure).then(() => result.captures.push(failure), () => {});
    result.error = error.message;
  } finally {
    await browser.close();
  }
}

// What Screen.menu() and Screen.value() of the library draw, in pixels: see the fixtures.
const MENUS = JSON.parse(await readFile(new URL('fixtures/steami-simulator/menu.json', import.meta.url), 'utf8')).cases;
const VALUES = JSON.parse(await readFile(new URL('fixtures/steami-simulator/value.json', import.meta.url), 'utf8')).cases;

async function screenPixels(evaluate) {
  const {width, data} = await evaluate(`(() => {
    const screen = document.querySelector(".canvas-steami-screen");
    const {data} = screen.getContext("2d").getImageData(0, 0, screen.width, screen.height);
    let bytes = "";
    for (const byte of data) bytes += String.fromCharCode(byte);
    return {width: screen.width, data: btoa(bytes)};
  })()`);
  const bytes = Buffer.from(data, 'base64');
  return {width, at: (x, y) => [...bytes.subarray(4 * (y * width + x), 4 * (y * width + x) + 3)]};
}

// The font of the browser is not the one of the board: a text may start, end or sit up to half a cell away, and the
// large digits of value() are a little narrower.
function widgetDifferences({width, at}, {bar, texts}) {
  const slack = ([left, , right]) => right - left > 40 && !bar ? [6, 4] : [4, 4];
  const differs = (pixel, ground) => pixel.some((level, channel) => Math.abs(level - ground[channel]) > 30);
  const inside = (x, y, [left, top, right, bottom], [across, down] = [0, 0]) =>
    x >= left - across && x <= right + across && y >= top - down && y <= bottom + down;
  // Between two texts, the pixel belongs to the nearer one.
  const rowsAway = (y, [, top, , bottom]) => Math.max(top - y, y - bottom, 0);
  const textAt = (x, y) => texts.map((text, index) => ({text, index}))
    .filter(({text}) => inside(x, y, text, slack(text)))
    .sort((a, b) => rowsAway(y, a.text) - rowsAway(y, b.text))[0]?.index;
  const found = texts.map(() => [Infinity, Infinity, -Infinity, -Infinity]);
  const differences = [];
  let stray = 0;
  for (let y = 0; y < width; y++) {
    for (let x = 0; x < width; x++) {
      if (!differs(at(x, y), bar && inside(x, y, bar) ? [102, 102, 102] : [0, 0, 0])) continue;
      const box = found[textAt(x, y)];
      if (!box) stray++;
      else box.splice(0, 4, Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y));
    }
  }
  if (stray) differences.push(stray + ' pixels lit away from what the library draws');
  texts.forEach((text, index) => {
    if (text.some((edge, side) => Math.abs(edge - found[index][side]) > slack(text)[side % 2])) {
      differences.push('text ' + (index + 1) + ' at ' + found[index].join() + ' instead of ' + text.join());
    }
  });
  return differences;
}

// Show each case of a fixture in turn, and compare the screen with it.
async function testWidget(revision, result, widget, cases, call) {
  const browser = await newBrowserTab();
  const {evaluate} = browser;
  try {
    const names = Object.keys(cases);
    await startProgram(browser, revision, [
      'from time import sleep_ms',
      'from steami import Screen',
      'screen = Screen()',
      ...names.flatMap(name => [
        'screen.clear()',
        call(cases[name]),
        'screen.show()',
        `print("shown ${name}")`,
        'sleep_ms(900)',
      ]),
      'print("shown all")',
      '',
    ].join('\n'));
    const seen = new Set();
    const failures = [];
    await until('every ' + widget + ' shown', async () => {
      const console = await evaluate('document.querySelector("#console").innerText');
      const name = console.match(/shown .+/g)?.at(-1)?.trim().slice(6);
      if (!name || seen.has(name)) return false;
      seen.add(name);
      if (name === 'all') return true;
      const screen = await screenPixels(evaluate);
      const capture = `${revision}-${widget}-${name.replaceAll(' ', '-')}.png`;
      const image = await evaluate('document.querySelector(".canvas-steami-screen").toDataURL("image/png")');
      await writeFile(join(reportDir, capture), Buffer.from(image.split(',')[1], 'base64'));
      result.captures.push(capture);
      failures.push(...widgetDifferences(screen, cases[name][screen.width]).map(difference => `${name}: ${difference}`));
      return false;
    }, 60000);
    const missing = names.filter(name => !seen.has(name));
    if (missing.length) failures.push('not seen: ' + missing.join(', '));
    if (failures.length) throw new Error(failures.join(' ; '));
  } catch (error) {
    const failure = revision + '-' + widget + '-echec.png';
    await saveScreenshot(browser, failure).then(() => result.captures.push(failure), () => {});
    result.error = error.message;
  } finally {
    await browser.close();
  }
}

const testMenu = (revision, result) => testWidget(revision, result, 'menu', MENUS, ({items, selected, color}) =>
  `screen.menu(${JSON.stringify(items)}, ${selected}${color ? `, color=(${color.join(', ')})` : ''})`);

const testValue = (revision, result) => testWidget(revision, result, 'value', VALUES, ({arguments: call}) =>
  `screen.value(${call})`);

async function testRadioMessages(revision, result) {
  const browser = await newBrowserTab();
  const {evaluate} = browser;
  try {
    // The kit's radio messages (micropython-steami-lib v0.69.0): the board is
    // alone on the air, so they are validated like the library but heard by
    // nobody. key_from_text parses a key by hand and evaluates nothing.
    await startProgram(browser, revision, [
      'from steami import Radio, Screen, key_from_text',
      '',
      'def check(name, ok):',
      '    print(("ok " if ok else "FAIL ") + name)',
      '',
      'def refused(name, call):',
      '    try:',
      '        call()',
      '        check(name, False)',
      '    except ValueError:',
      '        check(name, True)',
      '',
      'radio = Radio()',
      'radio.set_group(0)',
      'radio.set_group(255)',
      'radio.set_group(True)',
      'radio.set_group(7)',
      'radio.send("hello")',
      'radio.send("")',
      'radio.send("a" * 128)',
      'radio.send("é" * 64)',
      'radio.send_value("t", 21)',
      'radio.send_value("t", True)',
      'radio.send_value("t", 21.5)',
      'radio.send_value("t", "warm")',
      'radio.send_value("n" * 126, 5)',
      'check("receive hears nobody", radio.receive() is None and radio.receive() is None)',
      'check("sending", radio.sending() is False)',
      'radio.sniff()',
      'check("sniff hears nobody", radio.receive_frame() is None)',
      'radio.advertise("n" * 40)', // ignored before any check, as on the board
      'radio.sniff(False)',
      'refused("advertise is back after sniff", lambda: radio.advertise("n" * 40))',
      'screen = Screen()',
      'radio.show_activity(screen)',
      'radio.show_activity(screen, False)',
      'radio.show_activity(screen, on=True)',
      'refused("group 256", lambda: radio.set_group(256))',
      'refused("group -1", lambda: radio.set_group(-1))',
      'refused("group text", lambda: radio.set_group("1"))',
      'refused("group float", lambda: radio.set_group(1.0))',
      'refused("send 129 bytes", lambda: radio.send("a" * 129))',
      'refused("send 130 bytes", lambda: radio.send("é" * 65))',
      'refused("send not a text", lambda: radio.send(5))',
      'refused("send_value too long", lambda: radio.send_value("n" * 127, 5))',
      'refused("send_value text too long", lambda: radio.send_value("t", "v" * 127))',
      'refused("send_value nan", lambda: radio.send_value("t", float("nan")))',
      'refused("send_value inf", lambda: radio.send_value("t", float("inf")))',
      'refused("send_value None", lambda: radio.send_value("t", None))',
      'refused("send_value list", lambda: radio.send_value("t", [1]))',
      'refused("send_value name NUL", lambda: radio.send_value("a\\x00b", 1))',
      'refused("send_value name NUL and a bool", lambda: radio.send_value("a\\x00b", True))',
      'refused("send_value name not a text", lambda: radio.send_value(3, 1))',
      // the length of a float is the one of "%g": -0 has 2 characters, 1e+20 has 5
      'radio.send_value("n" * 125, -0.0)',
      'refused("send_value -0.0 too long", lambda: radio.send_value("n" * 126, -0.0))',
      'radio.send_value("n" * 122, 1e20)',
      'refused("send_value 1e20 too long", lambda: radio.send_value("n" * 123, 1e20))',
      'check("key", key_from_text("(3233, 17)") == (3233, 17))',
      'check("key variants", key_from_text("[3233,17]") == (3233, 17)',
      '      and key_from_text(" 3233   17 ") == (3233, 17) and key_from_text("(3233,17)") == (3233, 17))',
      'check("key is ints", type(key_from_text("(3233, 17)")[0]) is int)',
      'check("key big", key_from_text("(18446744073709551617, 65537)") == (18446744073709551617, 65537))',
      'for text in ("__import__(\'os\')", "(1, 2, 3)", "(1)", "", "-1 2", "+1 2", "1.5 2", "(1; 2)", "1 2)", 5, None):',
      '    refused("key refuses " + repr(text), lambda: key_from_text(text))',
      // MicroPython strips and splits on ASCII whitespace only.
      'for text in ("3233\\xa017", "3233\\u300017", "\\xa0(3233, 17)", "(3233, 17)\\xa0"):',
      '    refused("key refuses " + repr(text), lambda: key_from_text(text))',
      // The helper of the "if received" blocks runs on the simulator's radio, which hears nobody.
      'steami_radio = radio',
      ...RADIO_TAKE_HELPER,
      'steami_radio_asked.append(0)',
      'steami_radio_asked.append(2)',
      'check("take hears nobody", steami_radio_take(0) is None and steami_radio_take(2) == (None, None))',
      'screen.clear()',
      'screen.face("skull")',
      'screen.show()',
      'print("done")',
      '',
    ].join('\n'));
    const state = await until('radio messages checks', async () => {
      const state = await evaluate(`({
        error: (() => {
          const element = document.querySelector("#error-message");
          return element?.getClientRects().length ? element.innerText.trim() : "";
        })(),
        console: document.querySelector("#console").innerText,
      })`);
      if (state.error) throw new Error('simulator error: ' + state.error.slice(0, 200));
      return /^done$/m.test(state.console) && state.console;
    }, 30000).catch(async error => {
      const text = await evaluate('document.querySelector("#console")?.innerText').catch(() => '');
      throw new Error(error.message + ' | console: ' + String(text).slice(0, 300));
    });
    const failures = state.split('\n').filter(line => line.startsWith('FAIL '));
    if (failures.length) throw new Error(failures.join(', '));
    await checkFace(evaluate, 'skull');
  } catch (error) {
    const failure = revision + '-radio-messages-echec.png';
    await saveScreenshot(browser, failure).then(() => result.captures.push(failure), () => {});
    result.error = error.message;
  } finally {
    await browser.close();
  }
}

// Screen.scroll of the library (v0.70.0): the text slides across the middle band, which stays black once it has
// passed; the rest of the frame is kept; a text only, as len() would ask.
async function testScreenScroll(revision, result) {
  const browser = await newBrowserTab();
  const {evaluate} = browser;
  try {
    await startProgram(browser, revision, [
      'from steami import Screen',
      '',
      'def check(name, ok):',
      '    print(("ok " if ok else "FAIL ") + name)',
      '',
      'screen = Screen()',
      'screen.clear()',
      'screen.rect(0, 0, 128, 8, (255, 255, 255), True)',
      'screen.show()',
      'print("start")',
      'screen.scroll("MMMMMMMM", 20)',
      'print("scrolled")',
      'screen.scroll("", 0)',
      'screen.scroll("a", 0, (255, 0, 0))',
      'screen.scroll("b", delay_ms=0, color=None)',
      'try:',
      '    screen.scroll(5, 0)',
      '    check("scroll refuses a number", False)',
      'except TypeError:',
      '    check("scroll refuses a number", True)',
      // as in the library: "if not text: return"
      'check("scroll ignores None", screen.scroll(None) is None and screen.scroll(0) is None)',
      // only the band is shown: this drawing waits for show()
      'screen.rect(0, 0, 4, 4, (0, 0, 255), True)',
      'screen.scroll("c", 0)',
      'print("done")',
      '',
    ].join('\n'));
    // The band of the middle: rows 60 to 67 of the 128 grid, scaled to the panel.
    const band = `(() => {
      const screen = document.querySelector(".canvas-steami-screen");
      const context = screen.getContext("2d");
      const top = Math.floor(screen.height / 2) - 4 * Math.max(1, Math.floor(screen.height / 128));
      const rows = context.getImageData(0, top, screen.width, 8).data;
      let lit = 0;
      for (let i = 0; i < rows.length; i += 4) if (rows[i] > 100 || rows[i + 1] > 100 || rows[i + 2] > 100) lit++;
      const corner = Array.from(context.getImageData(1, 1, 1, 1).data);
      return {lit, corner};
    })()`;
    // While it scrolls, the text is on the band.
    await until('the text on the band while it scrolls', async () => (await evaluate(band)).lit > 20, 15000);
    const state = await until('scroll checks', async () => {
      const state = await evaluate(`({
        error: (() => {
          const element = document.querySelector("#error-message");
          return element?.getClientRects().length ? element.innerText.trim() : "";
        })(),
        console: document.querySelector("#console").innerText,
      })`);
      if (state.error) throw new Error('simulator error: ' + state.error.slice(0, 200));
      return /^done$/m.test(state.console) && state.console;
    }, 30000);
    const failures = state.split('\n').filter(line => line.startsWith('FAIL '));
    if (failures.length) throw new Error(failures.join(', '));
    const end = await evaluate(band);
    if (end.lit) throw new Error('The band is not black after the scroll: ' + end.lit + ' lit pixels');
    if (!(end.corner[0] > 200 && end.corner[1] > 200)) {
      throw new Error('The rest of the screen changed without show(): ' + JSON.stringify(end.corner));
    }
  } catch (error) {
    const failure = revision + '-defilement-echec.png';
    await saveScreenshot(browser, failure).then(() => result.captures.push(failure), () => {});
    result.error = error.message;
  } finally {
    await browser.close();
  }
}

// The kit's RSA program (the fixture of the Python to blocks tests: the helpers of the RSA blocks and a program that
// uses them), the key read back from a text, and the injection text of the chapter 11 run by exec.
const KIT_RSA_FIXTURE = await readFile(new URL('fixtures/py2vitta-equal/kit-rsa.py', import.meta.url), 'utf8');

async function testKitRsaExecKey(revision, result) {
  const browser = await newBrowserTab();
  const {evaluate} = browser;
  try {
    const helpers = KIT_RSA_FIXTURE.slice(0, KIT_RSA_FIXTURE.indexOf('keys = math_RSA_generate_keys(8)')).trimEnd();
    await startProgram(browser, revision, [
      helpers,
      'from steami import Screen',
      '',
      'def check(name, ok):',
      '    print(("ok " if ok else "FAIL ") + name)',
      '',
      'keys = math_RSA_generate_keys(8)',
      'public = keys[0]',
      'private = keys[1]',
      'check("keys of 8 bits", public[0] == private[0] and 128 * 128 <= public[0] < 256 * 256)',
      'chiffre = math_RSA_cipher_message("Bonjour", public)',
      'check("cipher", chiffre != "Bonjour" and len(chiffre.split()) == 7)',
      'check("decipher", math_RSA_decipher_message(chiffre, private) == "Bonjour")',
      'recue = key_from_text(str(public))',
      'check("key read back from a text", recue == public)',
      'check("the key read back enciphers", math_RSA_decipher_message(math_RSA_cipher_message("Salut", recue), private) == "Salut")',
      // The injection of the chapter 11: the second line of the text runs, and draws the skull.
      'steami_screen = Screen()',
      'steami_screen.clear()',
      'exec("1+1\\nsteami_screen.face(\'skull\')")',
      'steami_screen.show()',
      'print("done")',
      '',
    ].join('\n'));
    const state = await until('RSA, exec and key from text checks', async () => {
      const state = await evaluate(`({
        error: (() => {
          const element = document.querySelector("#error-message");
          return element?.getClientRects().length ? element.innerText.trim() : "";
        })(),
        console: document.querySelector("#console").innerText,
      })`);
      if (state.error) throw new Error('simulator error: ' + state.error.slice(0, 200));
      return /^done$/m.test(state.console) && state.console;
    }, 30000).catch(async error => {
      const text = await evaluate('document.querySelector("#console")?.innerText').catch(() => '');
      throw new Error(error.message + ' | console: ' + String(text).slice(0, 300));
    });
    const failures = state.split('\n').filter(line => line.startsWith('FAIL '));
    if (failures.length) throw new Error(failures.join(', '));
    await checkFace(evaluate, 'skull');
  } catch (error) {
    const failure = revision + '-rsa-exec-echec.png';
    await saveScreenshot(browser, failure).then(() => result.captures.push(failure), () => {});
    result.error = error.message;
  } finally {
    await browser.close();
  }
}

async function testRadioBetweenEditors(revision, result) {
  // steamicc/interfaces#180: as the micro:bit radio of Vittascience, two
  // simulated boards talk through the multiEditor entry of localStorage. Two
  // tabs of the same origin are two editors: A advertises, B listens and
  // answers with its step, which A waits for.
  const sender = await newBrowserTab();
  const receiver = await newBrowserTab();
  const prelude = [
    'import time',
    'from steami import Radio',
    '',
    'def check(name, ok):',
    '    print(("ok " if ok else "FAIL ") + name)',
    '',
    'def wait(condition, ms=8000):',
    '    start = time.ticks_ms()',
    '    while not condition():',
    '        if time.ticks_ms() - start > ms:',
    '            return False',
    '        time.sleep_ms(20)',
    '    return True',
    '',
    'radio = Radio()',
  ];
  try {
    await startProgram(sender, revision, [
      ...prelude,
      'radio.listen()',
      'radio.advertise("STeaMi-A", 42)',
      'radio.advertise("STeaMi-A", 42)',
      'check("A step 1", wait(lambda: radio.value("STeaMi-B") == 1, 20000))',
      'radio.advertise("STeaMi-A", 43)',
      'check("A step 2", wait(lambda: radio.value("STeaMi-B") == 2))',
      'radio.stop_advertising()',
      'check("A step 3", wait(lambda: radio.value("STeaMi-B") == 3))',
      'check("A does not hear itself", radio.devices() == ["STeaMi-B"])',
      'check("A forgets B while B sniffs", wait(lambda: radio.devices() == []))',
      'check("A hears B after sniff", wait(lambda: radio.value("STeaMi-B") == 3))',
      'radio.end()',
      'print("done A")',
      '',
    ].join('\n'), {hidden: true});
    await startProgram(receiver, revision, [
      ...prelude,
      'radio.set_max_age(600)',
      'check("B silent before listening", radio.devices() == [])',
      'radio.listen()',
      'check("B hears A", wait(lambda: radio.devices() == ["STeaMi-A"]))',
      'check("B value and rssi", radio.value("STeaMi-A") == 42 and radio.rssi("STeaMi-A") == -60)',
      'check("B received once", radio.received("STeaMi-A") and not radio.received("STeaMi-A"))',
      'check("B prefix", radio.devices("STeaMi-") == ["STeaMi-A"] and radio.devices("X") == [])',
      'check("B unknown name", radio.value("STeaMi-Z") is None and radio.rssi("STeaMi-Z") is None)',
      'time.sleep_ms(1000)',
      'check("B kept while A advertises", radio.devices() == ["STeaMi-A"] and not radio.received("STeaMi-A"))',
      'check("B scan", radio.scan(200) == 1 and radio.received("STeaMi-A"))',
      'radio.sniff()',
      'check("B hears no name while it sniffs", radio.scan(200) == 0 and radio.receive_frame() is None)',
      'radio.sniff(False)',
      'check("B hears A after sniff", wait(lambda: radio.devices() == ["STeaMi-A"]))',
      'radio.advertise("STeaMi-B", 1)',
      'check("B new value", wait(lambda: radio.value("STeaMi-A") == 43) and radio.received("STeaMi-A")',
      '      and not radio.received("STeaMi-A"))',
      'radio.advertise("STeaMi-B", 2)',
      'check("B still hears A", radio.devices() == ["STeaMi-A"])',
      'check("B forgets A after max_age", wait(lambda: radio.devices() == [], 3000)',
      '      and radio.value("STeaMi-A") is None and radio.rssi("STeaMi-A") is None)',
      'radio.advertise("STeaMi-B", 3)',
      'time.sleep_ms(1500)',
      'radio.sniff()',
      'time.sleep_ms(5000)', // longer than the max_age of A
      'radio.sniff(False)',
      'time.sleep_ms(3000)',
      'radio.end()',
      'print("done B")',
      '',
    ].join('\n'), {hidden: true});
    const state = tab => tab.evaluate(`({
      error: (() => {
        const element = document.querySelector("#error-message");
        return element?.getClientRects().length ? element.innerText.trim() : "";
      })(),
      console: document.querySelector("#console").innerText,
    })`);
    const texts = {};
    await until('both boards finished', async () => {
      for (const [label, tab] of [['A', sender], ['B', receiver]]) {
        const {error, console: text} = await state(tab);
        if (error) throw new Error(`simulator error in ${label}: ${error.slice(0, 200)}`);
        texts[label] = text;
      }
      return /^done A$/m.test(texts.A) && /^done B$/m.test(texts.B);
    }, 60000);
    const failures = [texts.A, texts.B].join('\n').split('\n').filter(line => line.startsWith('FAIL '));
    if (failures.length) throw new Error(failures.join(', '));
    // The console shows each new frame once, not each refresh.
    const shown = texts.A.split('\n').filter(line => / STeaMi-A = 42$/.test(line)).length;
    if (shown !== 1) throw new Error(`advertisement of A shown ${shown} times in its console`);
    if (!/ STeaMi-A = 43$/m.test(texts.A)) throw new Error('changed advertisement of A not shown');
    const capture = revision + '-radio-entre-editeurs.png';
    await saveScreenshot(receiver, capture).then(() => result.captures.push(capture), () => {});
  } catch (error) {
    const failure = revision + '-radio-echec.png';
    await saveScreenshot(receiver, failure).then(() => result.captures.push(failure), () => {});
    result.error = error.message;
  } finally {
    await sender.close();
    await receiver.close();
  }
}

async function testMagnetometerSave(revision, result) {
  const browser = await newBrowserTab();
  const {evaluate} = browser;
  try {
    // calibrate(save=True) stores the calibration in the config zone, and
    // Steami.begin(release) selects that board.
    await startProgram(browser, revision, [
      'from steami import Chip, Magnetometer, Steami',
      '',
      'print("calibrating")',
      'saved = Magnetometer().calibrate(2, save=True)',
      'stored = Steami.config().get_magnetometer_calibration()',
      'print("saved", saved, Steami.calibrated(Chip.LIS2MDL), stored is not None)',
      `print("forced", Steami.begin("${revision === 'V1c' ? 'V1b' : 'V1c'}"))`,
      '',
    ].join('\n'));
    const consoleText = () => evaluate('document.querySelector("#console").innerText');
    await until('calibration started', async () => /calibrating/.test(await consoleText()), 30000);
    for (const value of [-60, 60]) {
      await evaluate(`void ["x", "y", "z"].forEach(axis =>
        $("#steami-magnetic-field-" + axis + "_slider").slider("value", ${value}))`);
      await delay(300);
    }
    await until('calibration saved', async () => /saved True True True/.test(await consoleText()), 10000);
    const forced = revision === 'V1c' ? 'V1b' : 'V1c';
    await until('forced release', async () => (await consoleText()).includes('forced ' + forced));
    const selected = await evaluate(`[Simulator.Mosaic.steamiRelease,
      document.querySelector("#steami-simulator-release").value]`);
    if (selected.some(value => value !== forced)) throw new Error('board not switched: ' + selected);
  } catch (error) {
    const failure = revision + '-magnetometre-echec.png';
    await saveScreenshot(browser, failure).then(() => result.captures.push(failure), () => {});
    result.error = error.message + ' | console: ' + String(await evaluate(
      'document.querySelector("#console").innerText').catch(() => '')).slice(-200);
  } finally {
    await browser.close();
  }
}

async function testChipAccessorSliders(revision, result) {
  // steamicc/interfaces#138: sensor sliders must appear for Steami's lower-case chip accessors.
  const cases = [
    {accessor: 'bme280', sliders: ['hts221-temp', 'hts221-hum', 'steami-pressure']},
    {accessor: 'wsen_hids', sliders: ['hts221-temp', 'hts221-hum']},
    {accessor: 'wsen_pads', sliders: ['hts221-temp', 'steami-pressure']},
    {accessor: 'vl53l1x', sliders: ['vl53l1x']},
    {accessor: 'ism330dl', sliders: ['hts221-temp', 'steami-acceleration-x', 'steami-rotation-x']},
    {accessor: 'lis2mdl', sliders: ['hts221-temp', 'steami-magnetic-field-x']},
    {accessor: 'bq27441', sliders: [
      'steami-battery-percent', 'steami-battery-voltage',
      'steami-battery-current', 'steami-battery-temperature',
    ]},
    {accessor: 'imp34dt05', sliders: ['steami-microphone-level', 'steami-microphone-frequency']},
  ];
  const browser = await newBrowserTab();
  const {evaluate} = browser;
  try {
    const snippet = accessor => [
      'from steami import Steami',
      `chip = Steami.${accessor}()`,
      `print("done ${accessor}", chip is not None)`,
      '',
    ].join('\n');
    for (const [index, {accessor, sliders}] of cases.entries()) {
      const code = snippet(accessor);
      if (index === 0) {
        await startProgram(browser, revision, code);
      } else {
        await evaluate(`ace.edit("content_code").setValue(${JSON.stringify(code)}, -1)`);
        await until('program updated for ' + accessor, () => evaluate(
          `CodeManager.getSharedInstance().getCode().trim() === ${JSON.stringify(code.trim())}`,
        ));
        await evaluate('document.querySelector("#simulator_replay").click()');
      }
      await until('accessor ' + accessor + ' finished', async () => {
        const state = await evaluate(`({
          error: (() => {
            const element = document.querySelector("#error-message");
            return element?.getClientRects().length ? element.innerText.trim() : "";
          })(),
          console: document.querySelector("#console").innerText,
        })`);
        if (state.error) throw new Error(`${accessor}: ${state.error.slice(0, 200)}`);
        return state.console.includes('done ' + accessor);
      }, 30000);
      const missing = await evaluate(`
        ${JSON.stringify(sliders)}.filter(id => !document.getElementById(id + "_slider"))
      `);
      if (missing.length) {
        throw new Error(`board.${accessor}() missing slider(s): ${missing.join(', ')}`);
      }
    }
  } catch (error) {
    const failure = revision + '-accesseurs-echec.png';
    await saveScreenshot(browser, failure).then(() => result.captures.push(failure), () => {});
    result.error = error.message;
  } finally {
    await browser.close();
  }
}

async function wikiInventory(root) {
  const {listerBlocs} = await import(pathToFileURL(join(root, 'scripts/blocs-micropython.mjs')));
  const pages = [];
  for (const name of (await readdir(join(root, 'docs'), {recursive: true})).sort()) {
    if (!/\.mdx?$/.test(name) || name.startsWith('software/arduino/')) continue;
    const chemin = 'docs/' + name;
    pages.push({chemin, texte: await readFile(join(root, chemin), 'utf8')});
  }
  const filters = (options.filter || '').split(',').map(filter => filter.trim());
  return (await listerBlocs(pages, root)).filter(block =>
    filters.some(filter => block.page.includes(filter) || block.source?.includes(filter)) &&
    (block.erreur || block.source || block.bouton || /(?:^|\s)run(?:\s|$)/.test(block.meta))
  );
}

function usesInternalSSD1327(example) {
  return example.source?.includes('/ssd1327/examples/') ||
    (/\bssd1327\.WS_OLED_128X128_SPI\s*\(/.test(example.code) &&
      /\bSPI\s*\(\s*1\s*\)/.test(example.code));
}

function isFirmwareBenchmark(code) {
  return /^\s*@micropython\.native\b/m.test(code) &&
    /^\s*@micropython\.viper\b/m.test(code) &&
    /\btime\.ticks_us\s*\(/.test(code) &&
    /\btime\.ticks_diff\s*\(/.test(code);
}

function classifyWikiError(example, revision, message, consoleText) {
  const source = example.source ?? '';
  const intentionalExit = /^SystemExit:/.test(message);
  if (intentionalExit && source.endsWith('/steami_config/examples/erase_config.py') &&
      /No press for 10 s: nothing erased\.|Cancelled: nothing erased\./.test(consoleText)) {
    return 'termine';
  }
  if (revision !== 'V1c') {
    if (/GC9A01 is only available on STeaMi V1c/.test(message)) return 'ecran_absent';
    if (/BME280NotFound:/.test(message) || (intentionalExit && source.includes('/bme280/'))) {
      return 'capteur_absent';
    }
  } else if (
    /WSENPADSDeviceNotFound:|WSEN-HIDS not found/.test(message) ||
    (/ENODEV/.test(message) && source.includes('/apds9960/')) ||
    (intentionalExit && /\/(?:wsen[-_]hids\/|steami\/examples\/light\.py$)/.test(source))
  ) {
    return 'capteur_absent';
  }
  return 'erreur';
}

// {identifiant: {code, modules}}: the programs are run like the wiki ones.
async function programsInventory(file) {
  const programs = JSON.parse(await readFile(file, 'utf8'));
  if (!programs || typeof programs !== 'object' || Array.isArray(programs)) {
    throw new Error('--programs attend un objet {identifiant: {code, modules}}');
  }
  const filters = options.filter === undefined ? null : options.filter.split(',').map(filter => filter.trim());
  const selected = Object.entries(programs).filter(([identifiant]) =>
    !filters || filters.some(filter => filter && identifiant.includes(filter))
  );
  if (filters && !selected.length) throw new Error(`--filter ne correspond à aucun identifiant de ${file}`);
  return selected.map(([identifiant, program]) => {
    if (typeof program?.code !== 'string') return {identifiant, erreur: 'Programme sans code'};
    const modules = program.modules ?? {};
    if (typeof modules !== 'object' || Array.isArray(modules) ||
        Object.values(modules).some(source => typeof source !== 'string')) {
      return {identifiant, erreur: 'modules doit associer un nom de fichier à un texte'};
    }
    return {identifiant, code: program.code, modules};
  });
}

async function testWikiExample(example, result, filename) {
  const browser = await newBrowserTab();
  try {
    await startProgram(browser, result.revision, example.code, {modules: example.modules});
    const startDeadline = Date.now() + 12000;
    let deadline;
    let snapshot;
    const outputs = new Map();
    do {
      snapshot = await browser.evaluate(`
        (() => {
          const error = document.querySelector("#error-message");
          const console = document.querySelector("#console").innerText;
          const screen = document.querySelector(".canvas-steami-screen");
          const frame = screen?.getContext("2d").getImageData(0, 0, screen.width, screen.height).data;
          return {
            started: !!Simulator.mainExecutionStarted,
            finished: !!Simulator.extract_mod,
            error: error?.getClientRects().length ? error.innerText.trim() : "",
            console,
            outputs: Object.entries(Simulator.a11yOutputs ?? {}).flatMap(([id, entry]) =>
              typeof entry.value === "number" && entry.value !== 0 ? [[id, entry.value]] : []
            ),
            tones: [...window.steamiE2ETones],
            display: !!frame?.some((value, i) => i % 4 !== 3 && value > 0),
          };
        })()
      `);
      for (const [id, value] of snapshot.outputs) {
        if (!outputs.has(id)) outputs.set(id, new Set());
        const values = outputs.get(id);
        if (values.size < 64) values.add(value);
      }
      if (snapshot.error || snapshot.finished) break;
      if (snapshot.started && deadline === undefined) deadline = Date.now() + observeMs;
      await delay(120);
    } while (Date.now() < (deadline ?? startDeadline));

    result.console = snapshot.console;
    result.display = snapshot.display;
    result.outputs = Object.fromEntries([...outputs].map(([id, values]) => [id, [...values]]));
    result.tones = snapshot.tones;
    if (snapshot.error) {
      result.status = classifyWikiError(example, result.revision, snapshot.error, snapshot.console);
      if (result.status !== 'termine') result.error = snapshot.error;
    } else if (snapshot.finished) {
      result.status = 'termine';
    } else if (!snapshot.started) {
      result.status = 'demarrage_non_observe';
    } else {
      const printed = snapshot.console.split('\n').filter(line => {
        const text = line.trim();
        return text && !/^((?:Lancement|Arrêt) de la simulation|Simulation (?:started|stopped)|Bienvenue sur l.interface|Welcome to)/i.test(text);
      });
      result.status = snapshot.display || printed.length || outputs.size || result.tones.length ? 'sortie_observee' : 'a_verifier';
    }
  } catch (error) {
    result.status = 'erreur';
    result.error = error.message;
  } finally {
    try {
      await saveScreenshot(browser, filename);
      result.captures.push(filename);
    } catch (error) {
      result.captureError = error.message;
    } finally {
      await browser.close();
    }
  }
}

// The inventory and the report to replay are read and checked before Chrome starts: a wrong file fails at once.
const examples = !programMode ? [] : options.programs
  ? await programsInventory(resolve(options.programs))
  : await wikiInventory(resolve(options.wiki));
if (programMode && !examples.length) {
  throw new Error(options.programs ? 'Aucun programme fourni' : 'Aucun exemple du wiki ne correspond au filtre');
}
const previousResults = options['retry-startup'] ? JSON.parse(await readFile(options['retry-startup'], 'utf8')) : null;
if (previousResults && !Array.isArray(previousResults)) {
  throw new Error('--retry-startup attend le fichier resultats.json d’un passage précédent');
}

function exampleKey(revision, page, line, source) {
  return JSON.stringify([revision, page, line, source]);
}

const results = [];
if (programMode) {
  let queue = revisions.flatMap(revision => examples.map((example, index) => ({
    example, index, revision,
  })));
  if (options['retry-startup']) {
    // a program is told by its identifier; a row of the wiki by its page, line and source
    const key = (revision, identifiant, page, line, source) => options.programs
      ? JSON.stringify([revision, identifiant])
      : exampleKey(revision, page, line, source);
    const pending = new Set(previousResults.filter(row =>
      row.status === 'demarrage_non_observe' && revisions.includes(row.revision)
    ).map(row => key(row.revision, row.identifiant, row.page, row.line, row.source)));
    queue = queue.filter(({example, revision}) => pending.delete(key(revision, example.identifiant, example.page, example.ligne, example.source)));
    if (pending.size) throw new Error(`${pending.size} cas à rejouer sont absents de l’inventaire courant`);
    if (!queue.length) throw new Error('Aucun démarrage à rejouer');
  }
  const completed = new Array(queue.length);
  let next = 0;
  let checkpoint = Promise.resolve();
  async function runQueue() {
    while (next < queue.length) {
      const row = next++;
      const {example, index, revision} = queue[row];
      const result = options.programs ? {
        identifiant: example.identifiant, scenario: example.identifiant, revision, captures: [],
      } : {
        scenario: example.source?.split('/').at(-1) ?? 'Extrait du wiki',
        page: example.page, line: example.ligne, source: example.source, revision, captures: [],
      };
      console.log(`${revision} · ${index + 1}/${examples.length} · ${result.scenario}`);
      if (example.erreur) {
        result.status = 'erreur_inventaire';
        result.error = example.erreur;
      } else if (revision === 'V1c' && usesInternalSSD1327(example)) {
        result.status = 'ecran_absent';
        result.note = 'Le pilote SSD1327 vise l’écran interne des cartes V1a et V1b. La V1c utilise un GC9A01.';
      } else if (isFirmwareBenchmark(example.code)) {
        result.status = 'benchmark_materiel';
        result.note = 'Mesure à effectuer sur carte. Skulpt exécute les fonctions sans les modes de compilation MicroPython native et viper.';
      } else if (example.fichiers?.length) {
        result.status = 'fichiers_requis';
        result.files = example.fichiers;
      } else {
        try {
          await testWikiExample(example, result, `${revision}-${index + 1}.png`);
        } catch (error) {
          result.status = 'erreur';
          result.error = error.message;
        }
      }
      completed[row] = result;
      checkpoint = checkpoint.then(() => writeFile(
        join(reportDir, 'resultats.json'), JSON.stringify(completed.filter(Boolean), null, 2) + '\n',
      ));
      await checkpoint;
    }
  }
  await Promise.all(Array.from({length: Math.min(jobs, queue.length)}, runQueue));
  results.push(...completed);
} else {
  for (const revision of revisions) {
    const result = {scenario: 'Distance sur l’écran après un appui sur A', revision, captures: []};
    console.log(revision + ' · ' + result.scenario);
    results.push(result);
    try {
      await testDistance(revision, result);
    } catch (error) {
      result.error = error.message;
    }
    result.status = result.error ? 'erreur' : 'verifie';
    const screenResult = {scenario: 'Import steami_screen.Screen', revision, captures: []};
    console.log(revision + ' · ' + screenResult.scenario);
    results.push(screenResult);
    await testScreenImport(revision, screenResult);
    screenResult.status = screenResult.error ? 'erreur' : 'verifie';
    const bleResult = {scenario: 'Import stm32_ble_uart.UART_BLE sans import bluetooth', revision, captures: []};
    console.log(revision + ' · ' + bleResult.scenario);
    results.push(bleResult);
    await testBleImport(revision, bleResult);
    bleResult.status = bleResult.error ? 'erreur' : 'verifie';
    const bleBytesResult = {scenario: 'Octets écrits puis relus par stm32_ble_uart.UART_BLE', revision, captures: []};
    console.log(revision + ' · ' + bleBytesResult.scenario);
    results.push(bleBytesResult);
    await testBleBytes(revision, bleBytesResult);
    bleBytesResult.status = bleBytesResult.error ? 'erreur' : 'verifie';
    const fileResult = {scenario: 'Erreurs de fichier et fichiers binaires', revision, captures: []};
    console.log(revision + ' · ' + fileResult.scenario);
    results.push(fileResult);
    await testFileErrors(revision, fileResult);
    fileResult.status = fileResult.error ? 'erreur' : 'verifie';
    const groveResult = {scenario: 'Capteur Grove BMP280 sur le bus I2CEXT', revision, captures: []};
    console.log(revision + ' · ' + groveResult.scenario);
    results.push(groveResult);
    await testGroveI2c(revision, groveResult);
    groveResult.status = groveResult.error ? 'erreur' : 'verifie';
    const wiringResult = {scenario: 'Vue câblage dans un panneau visible puis masqué', revision, captures: []};
    console.log(revision + ' · ' + wiringResult.scenario);
    results.push(wiringResult);
    await testWiringView(revision, wiringResult);
    wiringResult.status = wiringResult.error ? 'erreur' : 'verifie';
    const isolationResult = {scenario: 'Aucun état conservé d’une exécution à la suivante', revision, captures: []};
    console.log(revision + ' · ' + isolationResult.scenario);
    results.push(isolationResult);
    await testRunIsolation(revision, isolationResult);
    isolationResult.status = isolationResult.error ? 'erreur' : 'verifie';
    for (const [scenario, test] of [
      ['Import de collections et appel de __import__()', testImports],
      ['raise seul, avec et sans exception en cours', testBareRaise],
      ['random.getrandbits comme sur la carte', testRandomBits],
      ['Fonctions appelées dans une compréhension de dictionnaire ou d’ensemble', testComprehensions],
      ['Bibliothèque jacdac sans module branché', testJacdac],
      ['Tâches asyncio : syntaxe, attentes, annulation', testAsyncio],
      ['Tâches asyncio : arrêt et relance du programme', testTasksStop],
      ['Module annexe écrit avec async et await', testAsyncModule],
      ['aioble sans voisin, et struct', testAioble],
      ['API identique à micropython-steami-lib', testLibraryApi],
      ['Les seize visages de Screen.face, comme la bibliothèque', testFaces],
      ['Menu de Screen.menu : lignes, flèche et surbrillance comme la bibliothèque', testMenu],
      ['Valeur de Screen.value : place et taille comme la bibliothèque', testValue],
      ['steami.Radio entre deux éditeurs par multiEditor', testRadioBetweenEditors],
      ['Messages radio du kit et key_from_text, sans effet sur une carte seule', testRadioMessages],
      ['Texte défilant de Screen.scroll au milieu de l’écran', testScreenScroll],
      ['RSA, exécuter du code et texte en clé : le programme du kit tourne', testKitRsaExecKey],
      ['Thermomètre Bluetooth : le programme du bloc se charge et tourne', testBluetoothThermometer],
      ['Blocs de la zone de configuration : nom de la carte et étalonnages', testBoardConfigBlocks],
      ['Calibration du magnétomètre enregistrée, révision imposée par Steami.begin()', testMagnetometerSave],
      ['Panneau des variables dans le moniteur', testVariablesPanel],
      ['Curseurs des capteurs via les accesseurs de puces de Steami', testChipAccessorSliders],
    ]) {
      const apiResult = {scenario, revision, captures: []};
      console.log(revision + ' · ' + scenario);
      results.push(apiResult);
      await test(revision, apiResult);
      apiResult.status = apiResult.error ? 'erreur' : 'verifie';
    }
  }
}
await writeFile(join(reportDir, 'resultats.json'), JSON.stringify(results, null, 2) + '\n');

const escape = text => String(text).replace(/[&<>"]/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;',
})[char]);
const labels = {
  verifie: 'Assertions vérifiées',
  termine: 'Programme terminé',
  sortie_observee: 'Sortie observée',
  a_verifier: 'Aucune sortie observée',
  benchmark_materiel: 'Benchmark à exécuter sur carte',
  demarrage_non_observe: 'Démarrage non observé',
  capteur_absent: 'Capteur absent sur cette révision',
  ecran_absent: 'Pilote incompatible avec l’écran de cette révision',
  fichiers_requis: 'Fichiers annexes requis',
  erreur_inventaire: 'Erreur dans l’inventaire du wiki',
  erreur: 'Erreur',
};
const counts = Object.entries(Object.groupBy(results, result => result.status));
const summary = counts.map(([status, rows]) => `<li>${escape(labels[status])} · ${rows.length}</li>`).join('');
const sections = results.map(result => `<details${programMode ? '' : ' open'}>
<summary>${escape(result.revision)} · ${escape(labels[result.status])} · ${escape(result.scenario)}</summary>
${result.page ? `<p>${escape(result.page)}${result.line ? ':' + result.line : ''}</p>` : ''}
${result.error ? `<pre>${escape(result.error)}</pre>` : ''}
${result.note ? `<p>${escape(result.note)}</p>` : ''}
${result.files?.length ? `<p>${escape(result.files.join(', '))}</p>` : ''}
${Object.entries(result.outputs ?? {}).map(([id, values]) =>
  `<p>${escape(id)} · ${escape(values.join(', '))}</p>`
).join('')}
${result.tones?.length ? `<p>Fréquences audio · ${escape(result.tones.join(', '))} Hz</p>` : ''}
${result.console ? `<pre>${escape(result.console)}</pre>` : ''}
${result.captureError ? `<p>Capture indisponible · ${escape(result.captureError)}</p>` : ''}
${result.captures.map(file => `<a href="${escape(file)}"><img loading="lazy" src="${escape(file)}" alt="${escape(file)}"></a>`).join('\n')}
</details>`).join('\n');
await writeFile(join(reportDir, 'index.html'), `<!doctype html>
<html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Tests du simulateur STeaMi</title>
<style>body{font:16px system-ui;margin:2rem;color:#172125}details{margin-block:1rem}pre{white-space:pre-wrap}img{width:min(100%,640px);border:1px solid #ccd5da;margin:0 1rem 1rem 0}</style>
<h1>Tests du simulateur STeaMi</h1>
<p>${programMode ? 'Une sortie observée confirme une activité dans l’interface. Les mesures et interactions précises demandent des assertions dédiées.' : 'Le scénario lit 500 mm, place le curseur à 0 mm (aucune cible : mesure invalide) puis à 2500 mm et appuie chaque fois sur A pour actualiser l’écran.'}</p>
<ul>${summary}</ul>
${sections}
</html>`);
if (results.some(result => ['erreur', 'erreur_inventaire', 'demarrage_non_observe'].includes(result.status) || result.captureError)) {
  process.exitCode = 1;
}
