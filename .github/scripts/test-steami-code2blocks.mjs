// Run via: .github/scripts/with-steami-browser.sh . node .github/scripts/test-steami-code2blocks.mjs
// Optional argument: path to a micropython-steami-lib checkout for the raw-example diagnostic.
import {spawnSync} from 'node:child_process';
import {readdir, readFile} from 'node:fs/promises';
import {openEditor, until} from './lib/steami-page.mjs';

// Programs of the py2vitta-equal fixtures: the helper functions of the blocks are in the code as the blocks write them.
const fixtureProgram = (name) => readFile(new URL(`fixtures/py2vitta-equal/${name}`, import.meta.url), 'utf8');
const BOARD_CONFIG_PROGRAM = await fixtureProgram('carte-nom-etalonnage.py');
const BLE_THERMOMETER_PROGRAM = await fixtureProgram('thermometre-bluetooth.py');
const RADIO_MESSAGES_PROGRAM = await fixtureProgram('radio-messages.py');
const KIT_CH04_CLIENT_PROGRAM = await fixtureProgram('kit-ch04-client.py');
const KIT_CH04_CLIENT_FULL_PROGRAM = await fixtureProgram('kit-ch04-client-complet.py');
const KIT_CH04_SERVER_PROGRAM = await fixtureProgram('kit-ch04-serveur.py');
const KIT_CH10_CLIENT_PROGRAM = await fixtureProgram('kit-ch10-client.py');
const KIT_CH10_SERVER_PROGRAM = await fixtureProgram('kit-ch10-serveur.py');
const KIT_CH11_ATTACKER_PROGRAM = await fixtureProgram('kit-ch11-malveillante.py');
const KIT_RSA_PROGRAM = await fixtureProgram('kit-rsa.py');
const KIT_CH13_PROGRAM = await fixtureProgram('kit-ch13-chiffre.py');
const KIT_CH06_CLIENT_PROGRAM = await fixtureProgram('kit-ch06-client.py');
const KIT_CH06_SERVER_PROGRAM = await fixtureProgram('kit-ch06-serveur.py');
const KIT_CH07_SAFE_PROGRAM = await fixtureProgram('kit-ch07-coffre-fort.py');
const KIT_CH09_SAFE_PROGRAM = await fixtureProgram('kit-ch09-coffre-fort.py');
const KIT_CH09_SAFE_START_PROGRAM = await fixtureProgram('kit-ch09-coffre-fort-depart.py');
const KIT_CH09_TRANSMITTER_PROGRAM = await fixtureProgram('kit-ch09-emettrice.py');

// The helper of the Caesar cipher block, in the form the STeaMi blocks write it (steamicc/interfaces#230).
const CAESAR_CIPHER_HELPER = `def caesar_cipher(text, shift, mode):
    result = ''
    for c in text:
        if c.isalpha():
            decalage = shift % 26
            if mode == 'DECODE':
                decalage = -decalage
            base = ord('A') if c.isupper() else ord('a')
            result = result + chr((ord(c) - base + decalage) % 26 + base)
        else:
            result = result + c
    return result
`;
const CAESAR_BRUTE_FORCE_HELPER = `def caesar_cipher_brute_force(text):
    known_words = ['le', 'la', 'les', 'de', 'des', 'et', 'bonjour', 'salut', 'tu', 'es', 'un', 'une', 'je', 'il']
    best_results = []
    best_score = 0
    print('Message à décrypter : ' + str(text))
    print('Tentatives de déchiffrement (force brute) :')
    for key in range(1, 26):
        attempt = caesar_cipher(text, key, 'DECODE')
        score = 0
        lower_text = attempt.lower()
        for word in known_words:
            if word in lower_text:
                score = score + 1
        key_text = str(key)
        if key < 10:
            key_text = ' ' + str(key_text)
        print('Clé ' + str(key_text) + ' : ' + str(attempt) + ' (score: ' + str(score) + ')')
        if score > best_score:
            best_results = [(key, attempt)]
            best_score = score
        elif score == best_score:
            best_results.append((key, attempt))
    print('\\nMeilleure(s) correspondance(s) :')
    for best in best_results:
        key_text = str(best[0])
        if best[0] < 10:
            key_text = ' ' + str(key_text)
        print('>> Clé ' + str(key_text) + ' : ' + str(best[1]))
    return [best[1] for best in best_results]
`;

const CASES = [
  {
    name: 'trigonometry-in-degrees-converts-to-the-degree-block',
    code: `import math
a = 30
print(math.sin(a / 180.0 * math.pi))
print(math.cos((a + 1) / 180.0 * math.pi))
print(math.tan(2 * a / 180.0 * math.pi))
`,
    expectTypes: ['math_trig'],
    regenMustInclude: ['math.sin(a / 180.0 * math.pi)', 'math.cos((a + 1) / 180.0 * math.pi)', 'math.tan((2 * a) / 180.0 * math.pi)'],
  },
  {
    // the angle is not the whole argument: a degree block would drop a term
    name: 'trigonometry-that-ends-like-degrees-stays-in-radians',
    code: `import math
a = 30
b = 2
print(math.sin(a * b + a / 180.0 * math.pi))
print(math.sin(a))
`,
    expectTypes: ['math_trig_rad'],
    regenMustExclude: ['math.sin(a / 180.0 * math.pi)'],
  },
  {
    name: 'indent-nested',
    code: `while True:
    for i in range(3):
        print(i)
`,
    expectTypes: [],
    allowGeneric: true,
    regenMustInclude: ['\n        print(str(i))'],
    regenMustExclude: ['\n  print'],
  },
  {
    name: 'no-machine',
    code: `from steami import Screen
steami_screen = Screen()
steami_screen.begin()
steami_screen.show()
`,
    expectTypes: [],
    allowGeneric: true,
    regenMustExclude: ['import machine'],
  },
  {
    name: 'title-literal',
    code: `from steami import Screen
s = Screen()
s.title('Bonjour')
`,
    expectTypes: ['display_steami_showTitle'],
    regenMustInclude: ["steami_screen.title('Bonjour')"],
    regenMustExclude: ["str('Bonjour')"],
  },
  {
    name: 'subtitle-literal',
    code: `from steami import Screen
s = Screen()
s.subtitle('distance : oui')
`,
    expectTypes: ['display_steami_showSubtitle'],
    regenMustInclude: ["subtitle('distance : oui')"],
    regenMustExclude: ['split('],
  },
  {
    name: 'print-release',
    code: `from steami import Steami
print(Steami.release_name())
`,
    expectTypes: ['io_steami_getBoardInfo'],
    regenMustInclude: ['print(Steami.release_name())'],
    regenMustExclude: ['str(Steami.release_name())'],
  },
  {
    name: 'print-variable',
    code: `compteur = 1
print(compteur)
`,
    expectTypes: [],
    allowGeneric: true,
    regenMustInclude: ['print(str(compteur))'],
  },
  {
    name: 'handle-chip-error-and-usb-set-name-expr',
    code: `from steami import Screen, Humidity, UsbFile
screen = Screen()
humidite = Humidity()
fichier = UsbFile()
print(screen.chip())
print(humidite.chip())
if fichier.set_name('TEMP', 'CSV'):
    fichier.write_line('ok')
else:
    print(fichier.error())
`,
    expectTypes: ['sensors_steami_getSensorInfo', 'communication_steami_usbGetNameResult', 'communication_steami_usbWrite'],
    regenMustInclude: [
      'steami_screen.chip()',
      'steami_humidity.chip()',
      "steami_usbfile.set_name('TEMP', 'CSV')",
      'steami_usbfile.error()',
    ],
  },
  {
    // dbfs() has no block (readinto() has one since steamicc/interfaces#157).
    name: 'handle-error-stays-raw-when-instance-has-raw-method',
    code: `from steami import Microphone
micro = Microphone()
n = micro.dbfs()
if n != n:
    print(micro.error())
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['sensors_steami_getSensorInfo'],
    regenMustInclude: ['micro = Microphone()', 'micro.dbfs()', 'micro.error()'],
  },
  {
    // steamicc/interfaces#134: a begin() whose sensor the blocks take over is the
    // block « démarrer », not dropped: error() would otherwise say "not started".
    name: 'sensor-begin-becomes-the-start-block',
    code: `from steami import Microphone
micro = Microphone()
micro.begin()
if micro.error() != '':
    print('pas de micro')
print(micro.read())
`,
    expectTypes: ['sensors_steami_startSensor', 'sensors_steami_getSensorInfo', 'sensors_steami_getSoundLevel'],
    regenMustMatch: ["steami_microphone = Microphone\\(\\)\\n+steami_microphone\\.begin\\(\\)\\nif steami_microphone\\.error\\(\\) != '':"],
    regenMustExclude: ['micro.begin()'],
  },
  {
    // The block « démarrer » as a condition: begin() answers True when the sensor answered.
    name: 'sensor-begin-as-a-condition-and-a-value',
    code: `from steami import Battery, Gesture
batterie = Battery()
gestes = Gesture()
if not batterie.begin():
    print(batterie.error())
a_des_gestes = gestes.begin()
print(a_des_gestes)
`,
    expectTypes: ['sensors_steami_isAvailable', 'logic_negate', 'variables_set'],
    regenMustInclude: ['if not steami_battery.begin():\n', 'a_des_gestes = steami_gesture.begin()\n'],
  },
  {
    // The screen block begins its screen in its init: no « démarrer » block for it.
    name: 'screen-begin-makes-no-start-block',
    code: `from steami import Screen
ecran = Screen()
ecran.begin()
ecran.title('a')
ecran.show()
`,
    expectTypes: ['display_steami_showTitle'],
    forbiddenTypes: ['sensors_steami_startSensor'],
    regenMustMatch: ['^(?![\\s\\S]*\\.begin\\(\\)[\\s\\S]*\\.begin\\(\\))'],
  },
  {
    name: 'board-begin-is-v1c-claim-chip-and-status',
    code: `from steami import Steami, Chip, Status
Steami.begin()
if Steami.is_v1c():
    for chip in [Chip.BME280, Chip.LIS2MDL]:
        Steami.claim(chip)
    if Steami.claim(Chip.BME280) == Status.OK:
        print('ok')
`,
    expectTypes: [
      'io_steami_startBoard',
      'io_steami_isV1c',
      'io_steami_getChip',
      'io_steami_getStatusValue',
      'io_steami_claimChip',
      'io_steami_getClaimStatus',
    ],
    regenMustInclude: [
      'Steami.begin()',
      'Steami.is_v1c()',
      'Chip.BME280',
      'Chip.LIS2MDL',
      'Steami.claim(chip)',
      'Steami.claim(Chip.BME280) == Status.OK',
    ],
  },
  {
    name: 'board-begin-with-release-arg-stays-raw',
    code: `from steami import Steami
Steami.begin('V1c')
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['io_steami_startBoard'],
    regenMustInclude: ["Steami.begin('V1c')"],
  },
  {
    name: 'buttons-dynamic-name-converts-to-block',
    code: `from steami import Buttons
buttons = Buttons()
for name in ['A', 'B']:
    if buttons.is_pressed(name):
        print(buttons.get_presses(name))
    if buttons.was_pressed(name) or buttons.was_released(name):
        print(name)
`,
    expectTypes: ['io_steami_getButtonStateFromValue', 'io_steami_getPressesFromValue'],
    regenMustInclude: [
      'steami_buttons.is_pressed(name)',
      'steami_buttons.get_presses(name)',
      'steami_buttons.was_pressed(name)',
      'steami_buttons.was_released(name)',
    ],
  },
  {
    name: 'buttons-dynamic-invalid-args-stay-raw',
    code: `from steami import Buttons
buttons = Buttons()
print(buttons.get_presses(name, 1))
print(buttons.was_released())
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['io_steami_getButtonStateFromValue', 'io_steami_getPressesFromValue'],
    regenMustInclude: ['buttons.get_presses(name, 1)', 'buttons.was_released()'],
  },
  {
    name: 'microphone-window-ready-peak-and-loud-threshold',
    code: `from steami import Microphone
mic = Microphone()
mic.set_window(200)
while True:
    if mic.level_ready():
        print(mic.read(), mic.peak(), mic.is_loud(70))
`,
    expectTypes: [
      'sensors_steami_setMicrophoneWindow',
      'sensors_steami_isMicrophoneReady',
      'sensors_steami_getSoundLevel',
      'sensors_steami_isLoud',
    ],
    regenMustInclude: [
      'steami_microphone.set_window(200)',
      'steami_microphone.level_ready()',
      'steami_microphone.peak()',
      // the threshold of 70 is the default of the block: it is not written
      'steami_microphone.is_loud()',
    ],
  },
  {
    name: 'microphone-invalid-args-stay-raw',
    code: `from steami import Microphone
mic = Microphone()
mic.set_window(200, 1)
print(mic.level_ready(1))
print(mic.peak(1))
print(mic.is_loud(70, 1))
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: [
      'sensors_steami_setMicrophoneWindow',
      'sensors_steami_isMicrophoneReady',
      'sensors_steami_getSoundLevel',
      'sensors_steami_isLoud',
    ],
    regenMustInclude: ['mic.set_window(200, 1)', 'mic.level_ready(1)', 'mic.peak(1)', 'mic.is_loud(70, 1)'],
  },
  {
    name: 'screen-text-height-default-and-scaled',
    code: `from steami import Screen
screen = Screen()
h1 = screen.text_height()
h2 = screen.text_height(2)
h3 = screen.text_height(scale=3)
print(h1, h2, h3)
`,
    expectTypes: ['display_steami_getTextHeight'],
    regenMustInclude: ['steami_screen.text_height()', 'steami_screen.text_height(2)', 'steami_screen.text_height(3)'],
  },
  {
    name: 'screen-text-height-invalid-args-stays-raw',
    code: `from steami import Screen
screen = Screen()
print(screen.text_height(1, 2))
print(screen.text_height(other=2))
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['display_steami_getTextHeight'],
    regenMustInclude: ['screen.text_height(1, 2)', 'screen.text_height(other=2)'],
  },
  {
    name: 'screen-face-custom-bitmap-and-dynamic-compact',
    code: `from steami import Screen
CLIN_D_OEIL = [0, 4, 100, 0, 0, 66, 60, 0]
compact = True
screen = Screen()
screen.clear()
screen.face(CLIN_D_OEIL, compact=True)
screen.face('happy', compact=compact)
screen.show()
`,
    expectTypes: ['display_steami_showFaceFromValue'],
    forbiddenTypes: ['display_steami_showFace'],
    regenMustInclude: [
      'steami_screen.face(CLIN_D_OEIL, compact=True)',
      "steami_screen.face('happy', compact=compact)",
    ],
  },
  {
    // The face of the beta has a colour input: whatever the colour is, it goes in the input.
    name: 'screen-face-with-a-colour-expression-fills-the-colour-input',
    code: `from steami import Screen
screen = Screen()
screen.face('happy', compact=True, color=1)
`,
    expectTypes: ['display_steami_showFace'],
    forbiddenTypes: ['display_steami_showFaceFromValue'],
    regenMustInclude: ["steami_screen.face('happy', compact=True, color=1)"],
  },
  {
    // The block of a face given as a value has no colour input.
    name: 'screen-face-from-a-value-with-a-colour-stays-raw',
    code: `from steami import Screen
screen = Screen()
visage = 'happy'
screen.face(visage, compact=True, color=1)
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['display_steami_showFace', 'display_steami_showFaceFromValue'],
    regenMustInclude: ["screen.face(visage, compact=True, color=1)"],
  },
  {
    name: 'calibrate-seconds-statement-converts-to-block',
    code: `from steami import Compass, Magnetometer
boussole = Compass()
champ = Magnetometer()
boussole.calibrate(12)
champ.calibrate(8, save=True)
`,
    expectTypes: ['sensors_steami_calibrate'],
    countTypes: {sensors_steami_calibrate: 2},
    // the 12 seconds of the library are the default of the block: they are not written
    regenMustInclude: ['steami_compass.calibrate()', 'steami_magnetometer.calibrate(8, save=True)'],
  },
  {
    name: 'calibrate-invalid-kwargs-stays-raw',
    code: `from steami import Compass
boussole = Compass()
boussole.calibrate(12, flag)
boussole.calibrate(12, extra=1)
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['sensors_steami_calibrate'],
    regenMustInclude: ['boussole.calibrate(12, flag)', 'boussole.calibrate(12, extra=1)'],
  },
  {
    name: 'with-open-file-write-converts-to-block',
    code: `with open('/flash/mesures.csv', 'a') as fichier:
    for seconde in range(10):
        fichier.write(str(seconde) + ';ok\\n')
`,
    expectTypes: ['communication_steami_openFile', 'communication_steami_writeFile'],
    regenMustInclude: ["with open('/flash/mesures.csv', 'a') as fichier:", 'fichier.write('],
  },
  {
    // steamicc/interfaces#258: the number field reads 1_000 as 0.
    name: 'numbers-with-underscores',
    code: String.raw`from machine import SPI
a = 1_000_000
b = 0xFF_FF
c = 1_000.5
spi = SPI(2, baudrate=1_000_000)
if a > 10_000:
    a = -5_000
`,
    expectTypes: ['math_number'],
    allowGeneric: true,
    regenMustInclude: [
      String.raw`a = 1000000
`,
      String.raw`b = 65535
`,
      String.raw`c = 1000.5
`,
      String.raw`baudrate=1000000)`,
      String.raw`a > 10000:`,
      String.raw`a = -5000
`,
    ],
  },
  {
    name: 'file-write-outside-with-open-or-as-expr-stays-raw',
    code: `with open('/flash/mesures.csv', 'a') as fichier:
    written = fichier.write('x')
other.write('y')
`,
    expectTypes: ['communication_steami_openFile'],
    allowGeneric: true,
    forbiddenTypes: ['communication_steami_writeFile'],
    regenMustInclude: ["written = fichier.write('x')", "other.write('y')"],
  },
  {
    name: 'gesture-read-with-timeout-converts-to-block',
    code: `from steami import Gesture
geste = Gesture()
while True:
    direction = geste.read(200)
    if direction != 'NONE':
        print(direction)
`,
    expectTypes: ['sensors_steami_waitForGesture'],
    forbiddenTypes: ['sensors_steami_apds9960_readData'],
    regenMustInclude: ['steami_gesture.read(200)'],
  },
  {
    name: 'gesture-read-with-keyword-timeout-converts-to-block',
    code: `from steami import Gesture
geste = Gesture()
direction = geste.read(timeout_ms=150)
print(direction)
`,
    expectTypes: ['sensors_steami_waitForGesture'],
    forbiddenTypes: ['sensors_steami_apds9960_readData'],
    regenMustInclude: ['steami_gesture.read(150)'],
  },
  {
    name: 'gesture-read-invalid-args-stays-raw',
    code: `from steami import Gesture
geste = Gesture()
print(geste.read(200, 1))
print(geste.read(other=200))
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['sensors_steami_waitForGesture', 'sensors_steami_apds9960_readData'],
    regenMustInclude: ['geste.read(200, 1)', 'geste.read(other=200)'],
  },
  {
    name: 'color-read-unpacking-preserves-single-read',
    code: `from steami import Color
couleur = Color()
while True:
    rouge, vert, bleu = couleur.read()
    print(rouge, vert, bleu)
`,
    expectTypes: ['variables_set_tuple', 'sensors_steami_getColorRGB'],
    forbiddenTypes: ['sensors_steami_getColor'],
    regenMustInclude: ['rouge, vert, bleu = steami_color.read()'],
  },
  {
    name: 'color-read-preserves-constructor-arguments',
    code: `from steami import Color
couleur = Color(custom_bus)
r, g, b = couleur.read()
print(r, g, b)
`,
    expectTypes: ['untranslatable_block'],
    allowGeneric: true,
    forbiddenTypes: ['sensors_steami_getColorRGB'],
    regenMustInclude: ['couleur = Color(custom_bus)', 'r, g, b = couleur.read()'],
  },
  {
    name: 'color-read-preserves-instance-with-raw-method',
    code: `from steami import Color
couleur = Color()
print(couleur.rgb())
r, g, b = couleur.read()
print(r, g, b)
`,
    expectTypes: ['untranslatable_block'],
    allowGeneric: true,
    forbiddenTypes: ['sensors_steami_getColorRGB'],
    regenMustInclude: ['couleur = Color()', 'r, g, b = couleur.read()'],
  },
  {
    name: 'three-axis-unpacking-accelerometer-magnetometer-gyroscope',
    code: `from steami import Accelerometer, Magnetometer, Gyroscope
acc = Accelerometer()
champ = Magnetometer()
gyro = Gyroscope()
while True:
    ax, ay, az = acc.read()
    mx, my, mz = champ.read()
    gx, gy, gz = gyro.read()
    print(ax, ay, az, mx, my, mz, gx, gy, gz)
`,
    expectTypes: ['variables_set_tuple', 'sensors_steami_getAxes'],
    forbiddenTypes: ['sensors_steami_ism330dl_readData', 'sensors_steami_lis2mdl_readData'],
    regenMustInclude: [
      'ax, ay, az = steami_accelerometer.read()',
      'mx, my, mz = steami_magnetometer.read()',
      'gx, gy, gz = steami_gyroscope.read()',
    ],
  },
  {
    name: 'three-axis-unpacking-parenthesized-and-qualified-steami',
    code: `import steami
acc = steami.Accelerometer()
(x, y, z) = acc.read()
print(x, y, z)
`,
    expectTypes: ['variables_set_tuple', 'sensors_steami_getAxes'],
    forbiddenTypes: ['sensors_steami_ism330dl_readData'],
    regenMustInclude: ['x, y, z = steami_accelerometer.read()'],
  },
  {
    name: 'three-axis-read-to-single-variable',
    code: `from steami import Accelerometer
acc = Accelerometer()
vec = acc.read()
print(vec)
`,
    expectTypes: ['variables_set', 'sensors_steami_getAxes'],
    forbiddenTypes: ['sensors_steami_ism330dl_readData'],
    regenMustInclude: ['vec = steami_accelerometer.read()'],
  },
  {
    name: 'three-axis-read-preserves-constructor-arguments',
    code: `from steami import Accelerometer
acc = Accelerometer(custom_bus)
x, y, z = acc.read()
print(x, y, z)
`,
    expectTypes: ['untranslatable_block'],
    allowGeneric: true,
    forbiddenTypes: ['sensors_steami_getAxes'],
    regenMustInclude: ['acc = Accelerometer(custom_bus)', 'x, y, z = acc.read()'],
  },
  {
    name: 'three-axis-read-preserves-rebound-instance',
    code: `from steami import Accelerometer
acc = Accelerometer()
acc = other_sensor
x, y, z = acc.read()
print(x, y, z)
`,
    expectTypes: ['untranslatable_block'],
    allowGeneric: true,
    forbiddenTypes: ['sensors_steami_getAxes'],
    regenMustInclude: ['x, y, z = acc.read()'],
  },
  {
    // steamicc/interfaces#252: a value without block is kept as code by the block of the call.
    name: 'arguments-without-block-are-kept',
    code: String.raw`a = 1
b = None
l = ['1', '2']
c = b'1,2'
print('A', [hex(x) for x in l])
print('B', b or 'OK', l[0])
print('C {}'.format(a), end='\r')
print(*l)
print('D', *l)
print(a, {'x': 1}, lambda x: x)
s = ';'.join((str(a), 'x'))
t = '-'.join(sorted(l))
u = ''.join(l)
v = ';'.join(['a', str(a)])
d = c.decode().split('\n')
e = s.strip().split(',')
f = s.split(',', 1)
g = s.split(',')
h = s.split()
`,
    expectTypes: ['print_with_separator', 'lists_split'],
    allowGeneric: true,
    regenMustInclude: [
      String.raw`print('A', [hex(x) for x in l])`,
      String.raw`print('B', b or 'OK', l[0])`,
      String.raw`end='\r')`,
      String.raw`print(*l)`,
      String.raw`print('D', *l)`,
      String.raw`print(a, {'x': 1}, lambda x: x)`,
      String.raw`s = ';'.join((str(a), 'x'))`,
      String.raw`t = '-'.join(sorted(l))`,
      String.raw`u = ''.join(l)`,
      String.raw`v = ';'.join(['a', str(a)])`,
      String.raw`d = c.decode().split(`,
      String.raw`e = s.strip().split(',')`,
      String.raw`f = s.split(',', 1)`,
      String.raw`g = s.split(',')`,
      String.raw`h = s.split()`,
    ],
  },
  {
    name: 'three-axis-read-preserves-shadowed-parameter',
    code: `from steami import Accelerometer
acc = Accelerometer()
def read_axes(acc):
    x, y, z = acc.read()
    return x
`,
    expectTypes: ['untranslatable_block'],
    allowGeneric: true,
    forbiddenTypes: ['sensors_steami_getAxes'],
    regenMustInclude: ['x, y, z = acc.read()'],
  },
  {
    name: 'three-axis-read-preserves-instance-with-raw-method',
    code: `from steami import Magnetometer
mag = Magnetometer()
print(mag.status())
x, y, z = mag.read()
print(x, y, z)
`,
    expectTypes: ['untranslatable_block'],
    allowGeneric: true,
    forbiddenTypes: ['sensors_steami_getAxes'],
    regenMustInclude: ['mag = Magnetometer()', 'x, y, z = mag.read()'],
  },
  {
    name: 'three-axis-read-preserves-multiple-instances',
    code: `from steami import Accelerometer
a1 = Accelerometer()
a2 = Accelerometer()
x, y, z = a1.read()
print(x, y, z)
`,
    expectTypes: ['untranslatable_block'],
    allowGeneric: true,
    forbiddenTypes: ['sensors_steami_getAxes'],
    regenMustInclude: ['x, y, z = a1.read()'],
  },
  {
    name: 'three-axis-read-ignores-non-steami-class',
    code: `class Accelerometer:
    def read(self):
        return (1, 2, 3)
acc = Accelerometer()
x, y, z = acc.read()
print(x, y, z)
`,
    expectTypes: ['untranslatable_block'],
    allowGeneric: true,
    forbiddenTypes: ['sensors_steami_getAxes'],
    regenMustInclude: ['x, y, z = acc.read()'],
  },
  {
    name: 'three-axis-read-with-args-and-bad-unpack-stays-raw',
    code: `from steami import Gyroscope
gyro = Gyroscope()
x, y, z = gyro.read(1)
a, b = gyro.read()
head, *rest = gyro.read()
_, ny, nz = gyro.read()
print(x, a, head, ny, nz)
`,
    expectTypes: ['untranslatable_block'],
    allowGeneric: true,
    forbiddenTypes: ['sensors_steami_getAxes'],
    regenMustInclude: [
      'x, y, z = gyro.read(1)',
      'a, b = gyro.read()',
      'head, *rest = gyro.read()',
      '_, ny, nz = gyro.read()',
    ],
  },
  {
    name: 'non-three-axis-tuple-unpacking-is-a-block',
    code: `def comfort_label(temp, hum, pres):
    return 'OK', 1
label, color = comfort_label(20, 50, 1013)
print(label, color)
`,
    expectTypes: ['variables_set_tuple', 'variables_tuple'],
    allowGeneric: true,
    forbiddenTypes: ['untranslatable_block'],
    regenMustInclude: ['label, color = comfort_label(20, 50, 1013)'],
  },
  {
    name: 'chained-comparison-keeps-all-bounds-and-one-read',
    code: `def read_value():
    return 3
if 1 < read_value() <= 5:
    print('ok')
`,
    expectTypes: ['logic_compare_2'],
    fieldsMustInclude: ['logic_compare_2.OP0=LT', 'logic_compare_2.OP1=LTE'],
    allowGeneric: true,
    forbiddenTypes: ['untranslatable_expression'],
    regenMustInclude: ['if 1 < read_value() <= 5:'],
  },
  {
    name: 'parenthesized-chain-keeps-all-bounds',
    code: `low = 1
value = 3
high = 5
if value > 0 and (low < value <= high):
    print('ok')
`,
    expectTypes: ['logic_compare_2', 'logic_operation'],
    regenMustInclude: ['value > 0 and low < value <= high'],
  },
  {
    name: 'chain-of-more-than-three-values-stays-code',
    code: `x = 3
a = 1 < x < 5 < 9
b = 1 < x in [2, 3]
c = (1 < x < 5) == True
`,
    expectTypes: ['untranslatable_expression', 'logic_compare_2'],
    allowGeneric: true,
    genericMustInclude: ['untranslatable_expression: (1 < x < 5 < 9)'],
    regenMustInclude: ['a = (1 < x < 5 < 9)\n', 'b = 1 < x in [2, 3]\n', 'c = (1 < x < 5) == True\n'],
  },
  {
    name: 'opposite-of-an-expression-is-the-math-block',
    code: `x = 3
y = -x
z = -(x + 2)
w = 4 * -x
v = 5 - -x
u = -x ** 2
t = (-x) ** 2
s = -5
if x < -y:
    print(-x)
`,
    expectTypes: ['math_single'],
    countTypes: {math_single: 8},
    fieldsMustInclude: ['math_single.OP=NEG', 'math_number.NUM=-5'],
    regenMustInclude: ['y = -x\n', 'z = -(x + 2)\n', 'w = 4 * -x\n', 'v = 5 - -x\n', 't = (-x) ** 2\n', 's = -5\n', 'if x < -y:\n', 'print(str(-x))\n'],
    regenMustMatch: ['u = -\\(?x \\*\\* 2\\)?\\n'],
    regenMustExclude: ['import math'],
  },
  {
    // the number input of the block refuses a condition
    name: 'opposite-of-a-condition-stays-code',
    code: `x = 3
r = -(x < 2)
s = +x
t = ~x
`,
    expectTypes: ['untranslatable_expression'],
    forbiddenTypes: ['math_single'],
    allowGeneric: true,
    regenMustInclude: ['r = -(x < 2)\n', 's = +x\n', 't = ~x\n'],
  },
  {
    name: 'in-and-not-in-are-comparison-blocks',
    code: `names = ['a', 'b']
name = 'a'
if name in names:
    print('yes')
if name not in names and 'i' in name:
    print('no')
`,
    expectTypes: ['logic_compare'],
    countTypes: {logic_compare: 3},
    fieldsMustInclude: ['logic_compare.OP=IN', 'logic_compare.OP=NOTIN'],
    regenMustInclude: ['if name in names:\n', "if name not in names and 'i' in name:\n"],
  },
  {
    // the value between parentheses was lost: `2 - 0`, `x - 0`
    name: 'values-between-parentheses-are-kept',
    code: `x = 3
a = (-3) ** 2
b = 2 - (-3)
c = x - (1 if x else 2)
d = x > (1 if x else 2)
`,
    expectTypes: ['logic_ternary'],
    regenMustInclude: ['a = (-3) ** 2\n', 'b = 2 - -3\n', 'c = x - (1 if x else 2)\n', 'd = x > (1 if x else 2)\n'],
  },
  {
    name: 'augmented-assignments-set-the-variable',
    code: `def step():
    global x
    x -= 1
def left(n):
    n -= 1
    return n
x = 10
x -= x - 2
x *= x + 1
x /= 2
x //= 3
x %= 5
x -= (1 if x else 2)
`,
    expectTypes: ['variables_set', 'math_steami_quotient'],
    forbiddenTypes: ['untranslatable_block'],
    allowGeneric: true,
    regenMustInclude: ['    x = x - 1\n', '    n = n - 1\n', 'x = x - (x - 2)\n', 'x = x * (x + 1)\n', 'x = x / 2\n', 'x = x // 3\n', 'x = x % 5\n', 'x = x - (1 if x else 2)\n'],
  },
  {
    // Python changes the list or the set itself: another name of it sees the change
    name: 'augmented-assignments-in-place-stay-code',
    code: `def double(values):
    values *= 2
items = [1, 2]
same = items
items *= 2
same *= 2
seen = {1, 2}
seen -= {1}
x = 4
x >>= 1
items[0] -= 1
`,
    expectTypes: ['untranslatable_block'],
    allowGeneric: true,
    genericMustInclude: ['values *= 2', 'items *= 2', 'same *= 2', 'seen -= {1}', 'x >>= 1', 'items[0] -= 1'].map(code => `untranslatable_block: ${code}`),
    regenMustInclude: ['values *= 2\n', 'items *= 2\n', 'same *= 2\n', 'seen -= {1}\n', 'x >>= 1\n', 'items[0] -= 1\n'],
  },
  {
    // a melody: a list of pairs, read by a loop with two variables
    name: 'list-of-pairs-and-loop-with-two-variables',
    code: `from time import sleep_ms
from steami import tone
melody = [(262, 200), (330, 400)]
for note, duration in melody:
    if note == 0:
        continue
    tone(note, duration)
    sleep_ms(50)
`,
    expectTypes: ['variables_tuple', 'loops_steami_forEachValues', 'controls_flow_statements', 'actuators_steami_tone'],
    countTypes: {variables_tuple: 2},
    regenMustInclude: ['melody = [(262, 200), (330, 400)]\n', 'for note, duration in melody:\n    if note == 0:\n        continue\n'],
  },
  {
    name: 'several-variables-set-at-once',
    code: `def limits(x):
    low, high = x - 1, x + 1
    return low, high
a, b = 1, 2
a, b = b, a
(c, d) = limits(a)
pair = a, b
first, last = pair
`,
    expectTypes: ['variables_set_tuple', 'variables_tuple'],
    countTypes: {variables_set_tuple: 5, variables_tuple: 5},
    allowGeneric: true,
    forbiddenTypes: ['untranslatable_block', 'untranslatable_expression'],
    regenMustInclude: ['    low, high = x - 1, x + 1\n', '    return (low, high)\n', 'a, b = 1, 2\n', 'a, b = b, a\n', 'c, d = limits(a)\n',
      'pair = (a, b)\n', 'first, last = pair\n'],
  },
  {
    name: 'loop-variables-of-a-function-stay-local',
    code: `points = [(1, 2, 3)]
def total():
    s = 0
    for x, y, z in points:
        s += x * y * z
    return s
print(total())
`,
    expectTypes: ['loops_steami_forEachValues'],
    allowGeneric: true,
    forbiddenTypes: ['untranslatable_block'],
    regenMustInclude: ['    for x, y, z in points:\n'],
    regenMustExclude: ['global'],
  },
  {
    // no block for a target that is not a name, for a loop with else, for a tuple of no or one value
    name: 'other-unpackings-stay-code',
    code: `l = [1, 2]
l[0], b = 3, 4
a, *rest = l
places = [('x', (1, 2))]
for name, (x, y) in places:
    print(name)
for a, b in places:
    print(a)
else:
    print('end')
one = (1,)
none = ()
`,
    expectTypes: ['untranslatable_block', 'untranslatable_expression'],
    forbiddenTypes: ['variables_set_tuple', 'loops_steami_forEachValues'],
    allowGeneric: true,
    regenMustInclude: ['l[0], b = 3, 4\n', 'a, *rest = l\n', 'for name, (x, y) in places:\n', 'else:\n    print(\'end\')', 'one = (1,)\n', 'none = ()\n'],
  },
  {
    name: 'names-imported-from-math-and-random-are-blocks',
    code: `from math import cos, pi, sqrt as root, isnan
from random import choice, randint, random
names = ['a', 'b']
a = choice(names)
b = randint(1, 6)
c = random()
d = cos(2 * pi)
e = root(4)
f = isnan(d)
`,
    expectTypes: ['math_on_list', 'math_random_int', 'math_random_float', 'math_trig_rad', 'math_constant', 'math_single', 'math_steami_isNaN'],
    regenMustInclude: ['import math\n', 'import random\n', 'a = random.choice(names)\n', 'b = random.randint(1, 6)\n', 'c = random.random()\n',
      'd = math.cos((2 * math.pi))\n', 'e = math.sqrt(4)\n', 'f = math.isnan(d)\n'],
    regenMustExclude: ['from math', 'from random'],
  },
  {
    // no block: the function keeps its import, the others lose theirs
    name: 'imported-function-without-a-block-keeps-its-import',
    code: `from math import cos, radians
from random import randrange
a = cos(radians(30))
b = randrange(3)
`,
    expectTypes: ['math_trig_rad'],
    allowGeneric: true,
    regenMustInclude: ['from math import radians\n', 'from random import randrange\n', 'a = math.cos(radians(30))\n', 'b = randrange(3)\n'],
  },
  {
    name: 'imported-name-with-another-meaning-stays-code',
    code: `from math import cos, sin, pi
from random import choice
def f(cos):
    return cos(1)
sin = 3
pi = 4
def choice(l):
    return l[0]
a = f(abs)
b = choice([1])
c = pi
`,
    expectTypes: [],
    forbiddenTypes: ['math_trig_rad', 'math_on_list', 'math_constant'],
    allowGeneric: true,
    regenMustInclude: ['from math import cos, sin, pi\n', '    return cos(1)\n'],
  },
  {
    // atan2(y, x): the arguments were swapped
    name: 'atan2-keeps-the-order-of-its-arguments',
    code: `import math
from math import atan2
a = atan2(1, 2)
b = math.atan2(3, 4)
`,
    expectTypes: ['math_atan2_rad'],
    countTypes: {math_atan2_rad: 2},
    regenMustInclude: ['a = math.atan2(1, 2)\n', 'b = math.atan2(3, 4)\n'],
    regenMustExclude: ['from math'],
  },
  {
    // set_group() on a radio of any name, like send() (steamicc/interfaces#426).
    name: 'radio-group-any-name',
    code: 'from steami import Radio\nGROUPE = 4\nradio = Radio()\nradio.set_group(GROUPE)\nradio.set_group(group=GROUPE + 1)\nradio.send(\'salut\')\n',
    expectTypes: ['communication_steami_radioConfig', 'communication_steami_radioSendString'],
    countTypes: {communication_steami_radioConfig: 2, communication_steami_radioSendString: 1},
    regenMustInclude: ['steami_radio = Radio()\n', 'steami_radio.set_group(GROUPE)\n', 'steami_radio.set_group(GROUPE + 1)\n',
      "steami_radio.send('salut')\n"],
    regenMustExclude: ['\nradio = Radio()'],
  },
  {
    // What the block cannot hold stays code: a value, no argument, two arguments, another object.
    name: 'radio-group-kept-as-code',
    code: 'from steami import Radio\nclass Equipe:\n    def set_group(self, n):\n        self.n = n\nradio = Radio()\nequipe = Equipe()\n'
      + 'equipe.set_group(2)\nx = radio.set_group(3)\nradio.set_group()\nradio.set_group(1, 2)\n',
    expectTypes: [],
    forbiddenTypes: ['communication_steami_radioConfig'],
    allowGeneric: true,
    regenMustInclude: ['equipe.set_group(2)\n', 'x = radio.set_group(3)\n', 'radio.set_group()\n', 'radio.set_group(1, 2)\n',
      'radio = Radio()\n'],
  },
  {
    // An f-string gives the blocks of its .format() (steamicc/interfaces#428).
    name: 'f-string-as-a-join',
    code: `from steami import Screen
screen = Screen()
x = 3
print(f'v {x} {{ok}} {x / 2:.1f}')
screen.title(f"T {x + 1:.2f}")
a = f'{x}'
b = f'{x:.0f}'
c = f'plain'
d = f"{x!s} l'eau"
e = f'''two
lines {x}'''
`,
    expectTypes: ['text_join_simple', 'text_steami_formatDecimals', 'display_steami_showTitle', 'communication_serialWrite'],
    countTypes: {text_steami_formatDecimals: 3},
    regenMustInclude: ["print('v ' + str(x) + ' {ok} ' + '{:.1f}'.format(x / 2))\n",
      "steami_screen.title('T ' + '{:.2f}'.format(x + 1))\n", 'a = str(x)\n', "b = '{:.0f}'.format(x)\n", "c = 'plain'\n",
      `d = str(x) + " l'eau"\n`, "e = 'two\\nlines ' + str(x)\n"],
  },
  {
    name: 'texts-side-by-side',
    code: `x = 3
a = 'a' f'{x}' "b" 'c'
b = ('one '
     'two')
print('x' f'{x:.1f}')
`,
    expectTypes: ['text_join_simple', 'text_steami_formatDecimals', 'text'],
    regenMustInclude: ["a = 'a' + str(x) + 'bc'\n", "b = 'one two'\n", "print('x' + '{:.1f}'.format(x))\n"],
  },
  {
    // The fields that no block writes: the whole text stays as it is.
    name: 'f-string-kept-as-code',
    code: String.raw`x = 3
w = 5
a = f'{x!r}'
b = f'{x=}'
c = f'n {x:>2d}'
d = f'{x:{w}}'
e = f'{x, w}'
f = f'{x:.7f}'
g = 'a' f'{x!r}'
i = f'{x}\x41'
j = b'a' b'b'
`,
    expectTypes: [],
    forbiddenTypes: ['text_join_simple', 'text_steami_formatDecimals', 'text'],
    allowGeneric: true,
    regenMustInclude: ["a = f'{x!r}'\n", "b = f'{x=}'\n", "c = f'n {x:>2d}'\n", "d = f'{x:{w}}'\n", "e = f'{x, w}'\n", "f = f'{x:.7f}'\n",
      "g = 'a' f'{x!r}'\n", "i = f'{x}\\x41'\n", "j = b'a' b'b'\n"],
  },
  {
    // print() reads the end of a join to find its line breaks: nothing of an f-string is lost
    name: 'f-string-in-a-printed-join',
    code: String.raw`x = 3
y = 4
print('a' + f'b{x}')
print(str(x) + f'\n{y}')
print(str(x) + f'{y}\n')
print(str(x) + f'\n')
print('u' f'{y!r}' + str(x))
`,
    expectTypes: ['communication_serialWrite', 'text_join_simple'],
    allowGeneric: true,
    regenMustInclude: ["print('a' + str('b' + str(x)))\n", "print(str(x) + str('\\n' + str(y)))\n", "print(str(x) + str(str(y) + '\\n'))\n",
      "f'{y!r}'"],
    genericMustInclude: ["untranslatable_expression: 'u' f'{y!r}'"],
  },
  {
    // An f-string in the places where a text is read from its quotes
    name: 'f-string-in-other-blocks',
    code: `from steami import Screen
screen = Screen()
x = 3
d = {}
d[f'k{x}'] = 1
if f'{x}' == '3':
    print('a' + f'b{x}')
n = len(f'{x}')
u = f'a{x}'.upper()
screen.subtitle(f'{x} mm', f'{x} cm')
t = [f'{x}', 'b']
`,
    expectTypes: ['text_join_simple', 'display_steami_showSubtitle'],
    allowGeneric: true,
    regenMustInclude: ["str(x) == '3'"],
  },
  {
    // An index that is certainly an integer: int(i) is i (steamicc/interfaces#430).
    name: 'list-item-at-an-integer-index',
    code: `from random import randint
import time
notes = [1, 2, 3]
i = 0
a = notes[i]
for k in range(3):
    b = notes[k]
    b = notes[(k + 1) % 3]
i += 1
i = (i + 1) % len(notes)
notes[i] = 4
c = notes[randint(0, 2)]
for n, note in enumerate(notes):
    d = notes[n]
j, m = 1, 2
e = notes[j] + notes[m - 1]
f = notes.pop(i)
for p in (0, 2):
    g = notes[p]
h = notes[time.ticks_ms() % 3]
def lire(q, r):
    return notes[q] + notes[r]
lire(1, 0)
lire(i, r=k)
grille = [[1], [2]]
o = grille[i][j]
notes[i] += 1
del notes[j]
`,
    expectTypes: ['lists_getIndex', 'lists_setIndex'],
    allowGeneric: true,
    regenMustInclude: ['a = notes[int(i)]\n', '    b = notes[int(k)]\n', '    b = notes[int((k + 1) % 3)]\n', 'notes[int(i)] = 4\n',
      'c = notes[int(random.randint(0, 2))]\n', '    d = notes[int(n)]\n', 'e = notes[int(j)] + notes[int(m - 1)]\n', 'f = notes.pop(int(i))\n',
      '    g = notes[int(p)]\n', '    return notes[int(q)] + notes[int(r)]\n', 'o = grille[int(i)][int(j)]\n'],
  },
  {
    // In doubt the item stays code: a value that may not be an integer, a dictionary, a name with another meaning.
    name: 'list-item-at-an-unknown-index-stays-code',
    code: `def len(x):
    return 'a'
notes = {'a': 1}
liste = [1, 2]
x = 1
x = 'a'
a = liste[x]
y = 4 / 2
b = liste[y]
for z in liste:
    c = liste[z]
n = 1
d = notes[n]
e = liste[len(liste)]
def lire(q):
    return liste[q]
lire(1)
lire(y)
def passe(r):
    return liste[r]
passe(1)
g = passe
w = 1
w /= 2
f = liste[w]
import machine as t
h = liste[t]
u = 3
def autre(u):
    return liste[u]
v = 1
k = liste[v]
del v
`,
    expectTypes: [],
    forbiddenTypes: ['lists_getIndex'],
    allowGeneric: true,
    regenMustInclude: ['a = liste[x]\n', 'b = liste[y]\n', '    c = liste[z]\n', 'd = notes[n]\n', 'e = liste[len(liste)]\n', '    return liste[q]\n',
      '    return liste[r]\n', 'f = liste[w]\n', 'h = liste[t]\n', '    return liste[u]\n', 'k = liste[v]\n'],
  },
  {
    name: 'screen-color-import-kept-for-variable-reference',
    code: `from steami import Screen
from steami_screen import GREEN
screen = Screen()
screen.show()
print(GREEN)
`,
    // GREEN is the colour block of the beta, which writes the RGB tuple of the constant
    expectTypes: ['display_steami_refreshScreen', 'colour_picker'],
    allowGeneric: true,
    regenMustInclude: ['print(str((119, 255, 119)))'],
    regenMustExclude: ['import GREEN'],
  },
  {
    name: 'with-open-preserves-context-and-loop',
    code: `try:
    with open('/flash/mesures.csv') as fichier:
        for ligne in fichier:
            print(ligne.rstrip())
except OSError:
    print('No file')
`,
    expectTypes: ['communication_steami_openFile', 'controls_forEach', 'exception_try'],
    regenMustInclude: ["with open('/flash/mesures.csv') as fichier:", 'for ligne in fichier:', 'except OSError:'],
  },
  {
    name: 'with-open-explicit-mode-is-preserved',
    code: `with open('data', 'rb') as stream:
    print(stream)
`,
    expectTypes: ['communication_steami_openFile'],
    regenMustInclude: ["with open('data', 'rb') as stream:"],
  },
  {
    name: 'with-multiple-contexts-stays-raw',
    code: `with open('data') as stream, open('other') as other:
    print(stream, other)
`,
    expectTypes: ['untranslatable_block'],
    allowGeneric: true,
    forbiddenTypes: ['communication_steami_openFile'],
    regenMustInclude: ["with open('data') as stream, open('other') as other:"],
  },
  {
    name: 'ticks-with-explicit-operands',
    code: `import utime
start = utime.ticks_ms()
print(utime.ticks_diff(utime.ticks_ms(), start))
`,
    expectTypes: ['io_initChronometer_simple', 'io_steami_getTicksDiff'],
    regenMustInclude: ['utime.ticks_diff(utime.ticks_ms(), start)'],
    forbiddenTypes: ['io_getChronometer'],
  },
  {
    // steamicc/interfaces#259: the block holds an index without its sign.
    name: 'slices-from-a-negated-variable',
    code: String.raw`n = 3
l = [1, 2, 3, 4]
a = l[-n:]
b = l[:-n]
c = l[-n]
d = l[-n:-1]
e = l[-(n + 1):]
f = l[:]
g = l[-3:]
h = l[1:3]
i = l[:-1]
`,
    expectTypes: ['lists_getSublist'],
    allowGeneric: true,
    regenMustInclude: [
      String.raw`a = l[-n:]`,
      String.raw`b = l[:-n]`,
      String.raw`c = l[int(-n)]`,
      String.raw`d = l[-n:-1]`,
      String.raw`e = l[-(n + 1):]`,
      String.raw`f = l[:]`,
      String.raw`g = l[-3:]`,
      String.raw`h = l[1:3]`,
      String.raw`i = l[:-1]`,
    ],
    regenMustExclude: [String.raw`NaN`],
  },
  {
    // The block lost any list that is not a name, a text or a call, and a bound that is a call (steamicc/interfaces#63).
    name: 'slices-of-an-expression',
    code: `import utime
a = [utime.ticks_ms(), 2][0]
b = [f(1), g(2) + 1][1:]
c = [f(1), 2][::-1]
d = (1, 2, 3)[1:]
e = l[0][1:]
h = (l + l)[1:3]
i = o.data[1:]
j = {'a': [f(1)]}['a'][1:]
k = l[f(1):]
m = l[1:]
n = f(3)[1:]
`,
    expectTypes: ['lists_getSublist'],
    allowGeneric: true,
    countTypes: {lists_getSublist: 2},
    regenOrder: ['a = [utime.ticks_ms(), 2][0]\n', 'b = [f(1), g(2) + 1][1:]\n', 'c = [f(1), 2][::-1]\n', 'd = (1, 2, 3)[1:]\n',
      'e = l[0][1:]\n', 'h = (l + l)[1:3]\n', 'i = o.data[1:]\n', "j = {'a': [f(1)]}['a'][1:]\n", 'k = l[f(1):]\n', 'm = l[1:]\n',
      'n = f(3)[1:]\n'],
  },
  {
    name: 'ticks-from-time-module',
    code: `import time
start = time.ticks_ms()
print(time.ticks_diff(time.ticks_ms(), start))
`,
    expectTypes: ['io_initChronometer_simple', 'io_steami_getTicksDiff'],
    regenMustInclude: ['utime.ticks_diff(utime.ticks_ms(), start)'],
    forbiddenTypes: ['io_getChronometer'],
  },
  {
    // steamicc/interfaces#322: names imported from time are the time blocks.
    name: 'time-names-imported',
    code: `from time import sleep_ms, ticks_diff, ticks_ms
debut = ticks_ms()
while ticks_diff(ticks_ms(), debut) < 15000:
    sleep_ms(20)
`,
    expectTypes: ['io_initChronometer_simple', 'io_steami_getTicksDiff', 'io_pause'],
    allowGeneric: false,
    regenMustInclude: ['utime.ticks_diff(utime.ticks_ms(), debut)', 'sleep_ms(20)'],
  },
  {
    name: 'time-names-imported-with-alias',
    code: `from time import ticks_ms as maintenant, ticks_diff as ecart
debut = maintenant()
print(ecart(maintenant(), debut))
`,
    expectTypes: ['io_initChronometer_simple', 'io_steami_getTicksDiff'],
    allowGeneric: false,
  },
  {
    // A name the program binds again is not the time function.
    name: 'time-name-rebound-stays-raw',
    code: `from time import ticks_ms
ticks_ms = 3
print(ticks_ms())
`,
    expectTypes: [],
    forbiddenTypes: ['io_initChronometer_simple'],
    allowGeneric: true,
    regenMustInclude: ['from time import ticks_ms', 'ticks_ms = 3', 'ticks_ms()'],
  },
  {
    // Unpacking is not a block, with the imported name as with time.<name>.
    name: 'time-name-imported-with-unpacking-stays-raw',
    code: `from time import sleep_ms
a = [1]
sleep_ms(1, *a)
`,
    forbiddenTypes: ['io_pause'],
    expectTypes: [],
    allowGeneric: true,
    regenMustInclude: ['sleep_ms(1, *a)'],
  },
  {
    // steamicc/interfaces#331: the import in a function binds the name in that function only; the call is still the
    // block (it was before #327), and the program keeps a binding of the name wherever it is used.
    name: 'time-name-imported-in-function',
    code: `def f():
    from time import sleep_ms
    sleep_ms(10)
f()
`,
    expectTypes: ['io_pause'],
    allowGeneric: true,
    regenExact: `import utime

def f():
    utime.sleep_ms(10)

f()
`,
  },
  {
    name: 'time-names-imported-in-function-keep-the-import-of-raw-names',
    code: `def f():
    from time import ticks_ms, ticks_diff, sleep_ms
    t = ticks_ms()
    sleep_ms(10)
    return ticks_diff(ticks_ms(), t)
print(f())
`,
    expectTypes: ['io_pause'],
    allowGeneric: true,
    regenExact: `import utime

def f():
    from time import ticks_ms, ticks_diff
    t = ticks_ms()
    utime.sleep_ms(10)
    return ticks_diff(ticks_ms(), t)

print(str(f()))
`,
  },
  {
    name: 'time-names-imported-in-try-and-except',
    code: `try:
    from utime import sleep_ms, ticks_ms, ticks_diff
except ImportError:
    from time import sleep_ms, ticks_ms, ticks_diff
t0 = ticks_ms()
sleep_ms(10)
print(ticks_diff(ticks_ms(), t0))
`,
    expectTypes: ['io_pause', 'io_initChronometer_simple', 'io_steami_getTicksDiff'],
    allowGeneric: true,
    // every call is a block: the imports of the names that the blocks write themselves are not needed any more
    regenExact: `import utime

try:
    pass
except ImportError:
    pass
t0 = utime.ticks_ms()
utime.sleep_ms(10)
print(str(utime.ticks_diff(utime.ticks_ms(), t0)))
`,
  },
  {
    // The name that the function binds again (a parameter, an assignment) is not the time function.
    name: 'time-name-imported-in-function-and-rebound-stays-raw',
    code: `def f(sleep_ms):
    from time import sleep_ms
    sleep_ms(10)
def g():
    from time import sleep_ms
    sleep_ms = autre
    sleep_ms(10)
f(1)
g()
`,
    expectTypes: [],
    forbiddenTypes: ['io_pause'],
    allowGeneric: true,
    regenMustInclude: ['def f(sleep_ms):\n    from time import sleep_ms\n    sleep_ms(10)\n', 'sleep_ms = autre\n    sleep_ms(10)'],
  },
  {
    // steamicc/interfaces#333: `from time import *` binds the time names; no other binding or star import hides them
    name: 'time-names-from-star-import',
    code: `from time import *
debut = ticks_ms()
while ticks_diff(ticks_ms(), debut) < 15000:
    sleep_ms(20)
`,
    expectTypes: ['io_initChronometer_simple', 'io_steami_getTicksDiff', 'io_pause'],
    allowGeneric: true,
    regenMustInclude: ['from time import *', 'utime.ticks_diff(utime.ticks_ms(), debut)', 'utime.sleep_ms(20)'],
    regenMustExclude: [' ticks_ms()\n'],
  },
  {
    name: 'time-names-from-star-imports-of-time-and-utime',
    code: `from utime import *
from time import *
debut = ticks_ms()
print(ticks_diff(ticks_ms(), debut))
`,
    expectTypes: ['io_initChronometer_simple', 'io_steami_getTicksDiff'],
    allowGeneric: true,
    regenMustInclude: ['from utime import *', 'from time import *', 'utime.ticks_diff(utime.ticks_ms(), debut)'],
  },
  {
    // the star import of steami exports no time name
    name: 'time-names-from-star-import-with-the-steami-star-import',
    code: `from steami import *
from time import *
debut = ticks_ms()
print(ticks_diff(ticks_ms(), debut))
`,
    expectTypes: ['io_initChronometer_simple', 'io_steami_getTicksDiff'],
    allowGeneric: true,
  },
  {
    // another star import can bind the names: the calls stay code
    name: 'time-names-from-star-import-with-another-star-import-stay-raw',
    code: `from time import *
from outils import *
debut = ticks_ms()
print(ticks_diff(ticks_ms(), debut))
sleep_ms(20)
`,
    expectTypes: [],
    forbiddenTypes: ['io_initChronometer_simple', 'io_steami_getTicksDiff', 'io_pause'],
    allowGeneric: true,
    regenMustInclude: ['from outils import *', 'debut = ticks_ms()', 'ticks_diff(ticks_ms(), debut)', 'sleep_ms(20)'],
  },
  {
    name: 'time-names-from-star-import-rebound-stay-raw',
    code: `from time import *
def ticks_ms():
    return 3
sleep_ms = print
print(ticks_ms())
sleep_ms(1)
`,
    expectTypes: [],
    forbiddenTypes: ['io_initChronometer_simple', 'io_pause'],
    allowGeneric: true,
    regenMustInclude: ['def ticks_ms():', 'sleep_ms = print', 'sleep_ms(1)', 'ticks_ms()'],
  },
  {
    // the parameter of a function and of a lambda hides the star import there only
    name: 'time-names-from-star-import-hidden-in-a-function',
    code: `from time import *
def f(ticks_diff):
    return ticks_diff(1, 2)
g = lambda ticks_ms: ticks_ms()
print(f(max))
print(g(min))
print(ticks_diff(ticks_ms(), 0))
`,
    expectTypes: ['io_steami_getTicksDiff'],
    allowGeneric: true,
    regenMustInclude: ['return ticks_diff(1, 2)', 'lambda ticks_ms: ticks_ms()', 'utime.ticks_diff(utime.ticks_ms(), 0)'],
  },
  {
    // a name imported from time and from utime is the same function
    name: 'time-name-imported-from-time-and-utime',
    code: `from time import sleep_ms, ticks_ms
from utime import sleep_ms, ticks_ms
sleep_ms(10)
print(ticks_ms())
`,
    expectTypes: ['io_pause', 'io_initChronometer_simple'],
    allowGeneric: true,
    regenMustInclude: ['utime.sleep_ms(10)'],
  },
  {
    // the same name for two different functions is not one of them
    name: 'time-name-imported-as-two-functions-stays-raw',
    code: `from time import sleep_ms as attendre
from utime import sleep_us as attendre
attendre(10)
`,
    expectTypes: [],
    forbiddenTypes: ['io_pause'],
    allowGeneric: true,
    regenMustInclude: ['attendre(10)'],
  },
  {
    // steamicc/interfaces#333: the escapes of a template are in the text of the join, which writes them back
    name: 'format-template-with-an-escape-is-a-text-join',
    code: `a = 1
texte = 'x\\n{}'.format(a)
print(texte)
`,
    expectTypes: ['text_join_simple', 'text'],
    forbiddenTypes: ['untranslatable_expression'],
    allowGeneric: false,
    regenMustInclude: ["texte = 'x\\n' + str(a)"],
  },
  {
    name: 'format-template-with-escapes-and-decimals',
    code: `a = 1
b = 2.5
texte = '{}\\t|\\\\|\\'|{:.2f}\\n'.format(a, b)
`,
    expectTypes: ['text_join_simple', 'text_steami_formatDecimals'],
    forbiddenTypes: ['untranslatable_expression'],
    allowGeneric: false,
    regenExact: `a = 1
b = 2.5
texte = str(a) + "\\t|\\\\|'|" + '{:.2f}'.format(b) + '\\n'
`,
  },
  {
    // a raw string is its text, backslashes included
    name: 'format-template-raw-string-is-a-text-join',
    code: `a = 1
texte = r'x\\n{}'.format(a)
`,
    expectTypes: ['text_join_simple', 'text'],
    forbiddenTypes: ['untranslatable_expression'],
    allowGeneric: false,
    regenMustInclude: ["texte = 'x\\\\n' + str(a)"],
  },
  {
    // an escape that the text block does not write back as it is stays code
    name: 'format-template-with-another-escape-stays-code',
    code: `a = 1
t1 = '\\x41{}'.format(a)
t2 = '\\u00e9{}'.format(a)
t3 = '\\r{}'.format(a)
t4 = '\\0{}'.format(a)
t6 = b'x{}'.format(a)
`,
    expectTypes: [],
    forbiddenTypes: ['text_join_simple'],
    allowGeneric: true,
    regenMustInclude: ["'\\x41{}'.format(a)", "'\\u00e9{}'.format(a)", "'\\r{}'.format(a)", "'\\0{}'.format(a)", "b'x{}'.format(a)"],
  },
  {
    // steamicc/interfaces#331: the comments between the arguments of a multi-line format() call were lost.
    name: 'format-with-comments-between-arguments-stays-raw',
    code: `a = 1
b = 2
print('{} et {}'.format(
    a,  # premier
    b,  # second
))
texte = '{} / {}'.format(
    a,  # un
    b,
)
joint = ('{}' * 3).format(
    texte,
    texte,  # deux
    texte,
)
valeur = '{:.2f}'.format(  # decimales
    a)
`,
    expectTypes: [],
    allowGeneric: true,
    regenMustInclude: ['# premier', '# second', '# un', '# deux', '# decimales'],
  },
  {
    // A name that raw code still uses keeps its place in the import.
    name: 'time-import-partial-keeps-used-name',
    code: `from time import ticks_ms, ticks_diff
debut = ticks_ms()
f = ticks_diff
print(f(ticks_ms(), debut))
`,
    expectTypes: ['io_initChronometer_simple'],
    allowGeneric: true,
    regenMustInclude: ['from time import ticks_diff', 'f = ticks_diff'],
  },
  {
    name: 'try-finally-preserves-led-cleanup',
    code: `from steami import Led
led = Led()
try:
    led.on(Led.RED)
finally:
    led.off()
`,
    expectTypes: ['exception_try'],
    regenMustInclude: ['from steami import Led', 'finally:', '.off()'],
  },
  {
    name: 'sensors-custom-names',
    code: `from steami import Temperature, Humidity, Pressure, Distance, Proximity
from steami import Battery, Accelerometer, Gyroscope, Magnetometer, Compass
from steami import Light, Color, Gesture, Microphone
import time

t = Temperature()
h = Humidity()
p = Pressure()
d = Distance()
pr = Proximity()
bat = Battery()
acc = Accelerometer()
gyr = Gyroscope()
mag = Magnetometer()
cmp = Compass()
lgt = Light()
col = Color()
ges = Gesture()
mic = Microphone()

while True:
    v1 = t.read()
    v2 = h.read()
    v3 = h.dew_point()
    v4 = p.read()
    v5 = p.altitude()
    v6 = d.read()
    v7 = d.cm()
    v8 = d.cm() / 100
    v9 = pr.read()
    v10 = pr.is_near(80)
    v11 = bat.percent()
    v12 = bat.voltage()
    v13 = bat.is_charging()
    v14 = acc.x()
    v15 = acc.is_shaken()
    v16 = acc.orientation()
    v17 = acc.is_falling()
    v18 = gyr.z()
    v19 = mag.strength()
    v20 = cmp.heading()
    v21 = cmp.direction()
    v22 = lgt.read()
    v23 = col.red()
    v24 = ges.read()
    v25 = mic.read()
    v26 = mic.is_loud()
    v27 = mic.frequency()
    time.sleep_ms(500)
`,
    expectTypes: [
      'sensors_steami_getHumidityData', 'sensors_steami_getHumidityData', 'sensors_steami_getDewPoint',
      'sensors_steami_getPressureData', 'sensors_steami_getAltitude', 'sensors_steami_vl53l1x_read', 'sensors_steami_apds9960_readData',
      'sensors_steami_isNear', 'sensors_steami_bq27441_readData', 'sensors_steami_getBatteryData', 'sensors_steami_isCharging',
      'sensors_steami_ism330dl_readData', 'sensors_steami_isShaken', 'sensors_steami_getOrientation',
      'sensors_steami_isFalling', 'sensors_steami_getStrength',
      'sensors_steami_getHeading', 'sensors_steami_getDirection', 'sensors_steami_apds9960_readData',
      'sensors_steami_getColor', 'sensors_steami_apds9960_readData', 'sensors_steami_getSoundLevel',
      'sensors_steami_isLoud', 'sensors_steami_getFrequency', 'io_pause',
    ],
  },
  {
    name: 'io-buttons-buzzer-pads-board',
    code: `from steami import Buttons, Pad, PAD_P24, PAD_P28, Steami, Function, tone, no_tone
from time import sleep

b = Buttons()
p_in = Pad(PAD_P24)
p_out = Pad(PAD_P28)
p_in.set_input(True)
p_out.set_output()
rel = Steami.release_name()
has_t = Steami.has(Function.TEMPERATURE)
btn = b.wait_for_press()

while True:
    if b.is_pressed("A"):
        tone(880, 150)
        p_out.write(1)
    if b.was_pressed("B"):
        no_tone()
    if b.was_released("MENU"):
        n = b.get_presses("UP")
        x = p_in.read()
    sleep(1)
`,
    expectTypes: [
      'io_steami_setPadMode', 'io_steami_setPadMode', 'io_steami_getBoardInfo', 'io_steami_hasFunction',
      'io_steami_getPressedButton', 'io_steami_getButtonState', 'actuators_steami_tone', 'io_steami_writePad',
      'io_steami_getButtonState', 'actuators_steami_noTone', 'io_steami_getButtonState',
      'io_steami_getPresses', 'io_steami_readPad', 'io_pause',
    ],
  },
  {
    name: 'usbfile-is-empty',
    code: `from steami import UsbFile

f = UsbFile()
if f.is_empty():
    f.write_line("temps_s;temperature_C")
vide = f.is_empty()
`,
    expectTypes: ['communication_steami_usbIsEmpty', 'communication_steami_usbWrite'],
    regenMustInclude: ['if steami_usbfile.is_empty():', 'vide = steami_usbfile.is_empty()'],
  },
  {
    // A value only: with an argument, or alone on its line, no block holds the call.
    name: 'usbfile-is-empty-stays-raw',
    code: `from steami import UsbFile

f = UsbFile()
f.is_empty()
vide = f.is_empty(1)
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['communication_steami_usbIsEmpty'],
    regenMustInclude: ['f.is_empty()', 'f.is_empty(1)'],
  },
  {
    name: 'display-screen-led-usbfile',
    code: `from steami import Screen, Led, UsbFile, Temperature

s = Screen()
s.begin()
led = Led()
f = UsbFile()
temp = Temperature()

f.set_name("TEMP", "CSV")
f.clear()
f.write_line("celsius")
led.on(Led.RED)
led.toggle(Led.BLUE)
led.off()

while True:
    s.clear()
    s.title("Meteo")
    s.value(temp.read(), unit="C")
    s.subtitle("STeaMi")
    s.gauge(50, 0, 100)
    s.bar(75, 100)
    s.compass(90)
    s.watch(10, 30, 0)
    s.face("happy", compact=True)
    s.circle(s.u(64), s.u(64), s.u(20))
    s.rect(s.u(10), s.u(10), s.u(30), s.u(20))
    s.triangle(s.u(10), s.u(10), s.u(20), s.u(30), s.u(40), s.u(10), fill=True)
    s.arc(s.u(64), s.u(64), s.u(30), 0, 180, width=s.u(3))
    s.show()
`,
    expectTypes: [
      'communication_steami_usbSetName', 'communication_steami_usbClear', 'communication_steami_usbWrite',
      'display_steami_controlLed', 'display_steami_controlLed', 'display_steami_controlLed',
      'display_steami_clearOledScreen', 'display_steami_showTitle', 'display_steami_showValue',
      'display_steami_showSubtitle', 'display_steami_showGauge', 'display_steami_showBar',
      'display_steami_showCompass', 'display_steami_showWatch', 'display_steami_showFace',
      'display_steami_drawCircle', 'display_steami_drawRectangle', 'display_steami_drawTriangle',
      'display_steami_drawArc', 'display_steami_refreshScreen',
    ],
  },
  {
    name: 'calibration-statement-and-expr',
    code: `from steami import Compass, Magnetometer

c = Compass()
m = Magnetometer()
c.calibrate(save=True)
ok = m.calibrate(10, save=False)
`,
    expectTypes: [
      'sensors_steami_calibrate',
      'sensors_steami_getCalibrationResult',
    ],
  },
  {
    // A static Steami call that stays raw must keep its import, even when every
    // imported class init was translated (remainingClasses is then empty).
    name: 'import-kept-for-raw-static-call',
    code: `from steami import Steami, Temperature

t = Temperature()
print(t.read())
Steami.last_error()
`,
    expectTypes: ['sensors_steami_getHumidityData'],
    allowGeneric: true,
    regenMustInclude: ['Steami.last_error()'],
    regenMustMatch: ['import[^\\n]*\\bSteami\\b'],
  },
  {
    // tone(freq) is continuous in the lib (duration_ms=0), not a 250 ms beep.
    name: 'tone-continuous-default',
    code: `from steami import tone

tone(880)
`,
    expectTypes: ['actuators_steami_tone'],
    regenMustMatch: ['tone\\(int\\(880\\)(, int\\(0\\))?\\)'],
  },
  {
    // Methods whose block has no input for the argument must stay raw.
    name: 'sensor-args-kept-raw',
    code: `from steami import Pressure, Accelerometer, Gesture, Microphone

p = Pressure()
a = Accelerometer()
g = Gesture()
m = Microphone()
print(p.altitude(1020))
print(a.is_shaken(3))
print(g.read(500))
print(m.is_loud(80))
print(m.frequency(60))
`,
    expectTypes: [],
    allowGeneric: true,
    regenMustInclude: ['altitude(1020)', 'is_shaken(3)', 'read(500)', 'is_loud(80)', 'frequency(60)'],
  },
  {
    // calibrate(seconds) as a statement must keep the duration.
    name: 'calibrate-seconds-statement',
    code: `from steami import Compass

c = Compass()
c.calibrate(10)
`,
    expectTypes: [],
    allowGeneric: true,
    regenMustInclude: ['calibrate(10'],
  },
  {
    // steamicc/interfaces#164: the timeout of wait_for_press() is the optional
    // input of the block; empty, the block waits without end as before.
    name: 'wait-for-press-timeout',
    code: `from steami import Buttons

b = Buttons()
nom = b.wait_for_press(5000)
autre = b.wait_for_press()
print(str(nom) + str(autre))
`,
    expectTypes: ['io_steami_getPressedButton'],
    countTypes: {io_steami_getPressedButton: 2},
    regenMustInclude: ['nom = steami_buttons.wait_for_press(5000)\n', 'autre = steami_buttons.wait_for_press()\n'],
  },
  {
    // A timeout of None waits without end: it is not a number for the TIMEOUT input,
    // so the call stays code (steamicc/interfaces#164, review).
    name: 'wait-for-press-none-stays-code',
    code: `from steami import Buttons
b = Buttons()
nom = b.wait_for_press(None)
print(nom)
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['io_steami_getPressedButton'],
    regenMustInclude: ['wait_for_press(None)'],
  },
  {
    // arc default width is 1 in the lib; an explicit color cannot be represented.
    name: 'arc-width-and-color',
    code: `from steami import Screen

s = Screen()
s.arc(s.u(64), s.u(64), s.u(30), 0, 90)
s.arc(120, 120, 50, 0, 90, s.RED, 3)
`,
    expectTypes: ['display_steami_drawArc'],
    allowGeneric: true,
    regenMustMatch: ['width=\\w+\\.u\\(1\\)'],
    regenMustInclude: ['s.RED'],
  },
  {
    // Multi-line subtitle: the regenerated string literal must contain an
    // escaped newline (\n) so the generator's .split("\n") yields two lines,
    // not a literal backslash-n displayed on screen.
    name: 'subtitle-multiline',
    code: `from steami import Screen

s = Screen()
s.subtitle("ligne1", "ligne2")
`,
    expectTypes: ['display_steami_showSubtitle'],
    regenMustInclude: ["str('ligne1\\nligne2').split('\\n')"],
  },
  {
    // Inside a loop Blockly indents every generated line: a triple-quoted
    // literal would get the indentation inside the string (second line shown
    // with leading spaces). The newline must stay an escape sequence.
    name: 'subtitle-multiline-in-loop',
    code: `from steami import Screen

s = Screen()
while True:
    s.subtitle("ligne1", "ligne2")
`,
    expectTypes: ['display_steami_showSubtitle'],
    regenMustInclude: ["str('ligne1\\nligne2').split('\\n')"],
  },
  {
    name: 'screen-geometry-centered-text-explicit-calls',
    code: `from steami import Screen, Temperature
from time import sleep

screen = Screen()
temperature = Temperature()
cx, cy = screen.center
h = screen.text_height()

while True:
    t = round(temperature.read(), 1)
    screen.clear()
    screen.text("Température", at=(cx - screen.text_width("Température") // 2, cy - h))
    screen.text(str(t) + " °C", at=(cx - screen.text_width(str(t) + " °C") // 2, cy))
    screen.show()
    sleep(1)
`,
    expectTypes: ['variables_set_tuple', 'display_steami_getCenter', 'display_steami_getTextHeight',
      'display_steami_getTextWidth', 'math_steami_quotient', 'display_steami_addPixelText'],
    regenMustInclude: [
      'steami_screen.center',
      'h = steami_screen.text_height()',
      "steami_screen.text('Température', at=(cx - steami_screen.text_width('Température') // 2, cy - h))",
      '// 2, cy))',
      'steami_screen.show()',
    ],
  },
  {
    name: 'screen-geometry-centered-text-in-a-loop-with-two-variables',
    code: `from steami import Screen, Temperature
from time import sleep

screen = Screen()
temperature = Temperature()
cx, cy = screen.center
h = screen.text_height()

while True:
    t = round(temperature.read(), 1)
    screen.clear()
    for texte, y in (("Température", cy - h), (str(t) + " °C", cy)):
        screen.text(texte, at=(cx - screen.text_width(texte) // 2, y))
    screen.show()
    sleep(1)
`,
    expectTypes: ['variables_set_tuple', 'display_steami_getCenter', 'display_steami_getTextHeight', 'loops_steami_forEachValues', 'variables_tuple'],
    regenMustInclude: [
      "for texte, y in (('Température', cy - h), (str(t) + ' °C', cy)):",
      'steami_screen.text(str(texte), at=(cx - steami_screen.text_width(texte) // 2, y))',
    ],
  },
  {
    name: 'screen-dimensions-u-and-integer-quotient',
    code: `from steami import Screen

screen = Screen()
w = screen.width
hh = screen.height
r = screen.radius
n = screen.max_chars
m = screen.u(10)
q = 15 * hh // 2
screen.text("ok", at=(screen.u(8), screen.u(16)))
screen.text("px", at=(w // 2, r), scale=2)
`,
    expectTypes: ['display_steami_getScreenInfo', 'display_steami_convertToPixels', 'math_steami_quotient',
      'display_steami_addColorText'],
    allowGeneric: true,
    regenMustInclude: [
      'w = steami_screen.width', 'hh = steami_screen.height', 'r = steami_screen.radius',
      'n = steami_screen.max_chars', 'm = steami_screen.u(10)', 'q = (15 * hh) // 2',
      'screen.text("px", at=(w // 2, r), scale=2)',
    ],
  },
  {
    name: 'screen-text-width-scale-and-bad-args',
    code: `from steami import Screen

screen = Screen()
a = screen.text_width("abc")
b = screen.text_width("abc", 2)
c = screen.text_width("abc", scale=3)
d = screen.text_width("abc", 1, 2)
`,
    expectTypes: ['display_steami_getTextWidth'],
    allowGeneric: true,
    regenMustInclude: [
      "a = steami_screen.text_width('abc')",
      "b = steami_screen.text_width('abc', 2)",
      "c = steami_screen.text_width('abc', 3)",
      "screen.text_width('abc', 1, 2)",
    ],
  },
  {
    name: 'integer-quotient-outside-screen-and-true-division',
    code: `a = 7
b = a // 2
c = a / 2
d = (a + 1) // (a - 1)
`,
    expectTypes: ['math_steami_quotient', 'math_arithmetic'],
    regenMustInclude: ['b = a // 2', 'c = a / 2', 'd = (a + 1) // (a - 1)'],
  },
  {
    // time.ticks_diff with the t0 chronometer reuses the shared translation.
    name: 'ticks-diff-chronometer-from-time-module',
    code: `import time
t0 = time.ticks_ms()
print(time.ticks_diff(time.ticks_ms(), t0))
`,
    expectTypes: ['io_getChronometer'],
    allowGeneric: true,
    regenMustInclude: ['ticks_diff(utime.ticks_ms(), t0)'],
  },
  {
    // `*` is not a name: the cleanup must neither crash nor keep the star import
    // once every use is translated.
    name: 'star-import-converts-and-is-removed',
    code: `from steami import *
t = Temperature()
print(t.read())
`,
    expectTypes: ['sensors_steami_getHumidityData'],
    regenMustExclude: ['import *', 't = Temperature()'],
  },
  {
    name: 'star-import-kept-for-raw-code',
    code: `from steami import *
t = Temperature()
print(t.read())
Steami.last_error()
`,
    expectTypes: ['sensors_steami_getHumidityData'],
    allowGeneric: true,
    regenMustInclude: ['from steami import *', 'Steami.last_error()'],
  },
  {
    // triangle(x0, y0, x1, y1, x2, y2, color, fill): the 7th argument is the colour,
    // given to the colour input (steamicc/interfaces#151); a fill that is not
    // True or False has no choice of the block.
    name: 'screen-triangle-color-and-dynamic-fill-stay-raw',
    code: `from steami import Screen
from steami_screen import RED
s = Screen()
s.triangle(s.u(0), s.u(0), s.u(10), s.u(0), s.u(5), s.u(8), RED, True)
s.triangle(s.u(0), s.u(0), s.u(10), s.u(0), s.u(5), s.u(8), fill=flag)
s.triangle(s.u(0), s.u(0), s.u(10), s.u(0), s.u(5), s.u(8), fill=True)
`,
    expectTypes: ['display_steami_drawTriangle', 'colour_picker'],
    allowGeneric: true,
    regenMustInclude: ['steami_screen.u(8), color=(255, 85, 85), fill=True)', 'fill=flag)', 'steami_screen.u(8), fill=True)'],
    regenMustExclude: ['fill=False'],
  },
  {
    // Arguments without a block input (colour, fill, scale, offset) keep the call raw. The label of
    // value() has an input since steamicc/interfaces#164 (case value-label).
    name: 'screen-arguments-without-input-stay-raw',
    code: `from steami import Screen
s = Screen()
s.circle(10, 10, 5, s.RED, flag)
s.rect(1, 2, 3, 4, fill=flag)
s.pixel(1, 2, (255, 0, 0))
s.text('a', at='N', color=s.RED, scale=flag)
s.value(3, unit='C', label='T', scale=3)
s.gauge(3, 0, 10, s.RED, 4)
s.clear(s.RED)
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['display_steami_drawCircle', 'display_steami_drawRectangle', 'display_steami_drawOledLine',
      'display_steami_setOledPixel', 'display_steami_addOledText', 'display_steami_addTextAt', 'display_steami_showValue',
      'display_steami_showGauge', 'display_steami_clearOledScreen', 'display_steami_setOledBackground'],
    regenMustInclude: ['s.RED, flag)', 'fill=flag)', '(255, 0, 0)', 'scale=flag)', "label='T', scale=3)",
      'gauge(3, 0, 10, s.RED, 4)', 'steami_screen.clear(s.RED)'],
  },
  {
    // Dynamic or lost arguments (a variable position, a splat, `a or b`) keep the call raw.
    name: 'screen-dynamic-arguments-stay-raw',
    code: `from steami import Screen
s = Screen()
s.text('a', pos)
s.text('a', 10, 20)
s.text('a', at='XX')
s.text(a or b)
s.clear(c)
s.clear(*c)
s.subtitle(*lines)
s.pixel(1, 2, c)
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['display_steami_addOledText', 'display_steami_clearOledScreen', 'display_steami_showSubtitle',
      'display_steami_setOledPixel'],
    regenMustInclude: ["s.text('a', pos)", "s.text('a', 10, 20)", "s.text('a', at='XX')", "steami_screen.text(str(a or b), at='CENTER')",
      'steami_screen.clear(c)', 's.clear(*c)', 's.subtitle(*lines)', 'steami_screen.pixel(1, 2, color=c)'],
  },
  {
    // text() without `at` is centred by the library: the block of the named
    // positions, at the centre (steamicc/interfaces#151); a pixel tuple keeps its pixels.
    name: 'screen-text-default-center-and-positional-pixels',
    code: `from steami import Screen
s = Screen()
s.text('a')
s.text('b', (10, 20))
s.clear(WHITE)
`,
    expectTypes: ['display_steami_addTextAt', 'display_steami_addPixelText', 'display_steami_setOledBackground'],
    forbiddenTypes: ['display_steami_addOledText'],
    regenMustInclude: ["text('a', at='CENTER')", "text('b', at=(10, 20))", 'clear((255, 255, 255))'],
  },
  {
    // The colours of the screen: the library constants, imported as a program
    // imports them, and RGB tuples (steamicc/interfaces#151).
    name: 'screen-colours-of-the-drawings',
    code: `from steami import Screen
from steami_screen import RED, WHITE
s = Screen()
ORANGE = (255, 165, 0)
s.clear()
s.rect(s.u(1), s.u(2), s.u(3), s.u(4), color=RED, fill=True)
s.circle(s.u(1), s.u(2), s.u(3), color=ORANGE)
s.circle(s.u(1), s.u(2), s.u(3), fill=True)
s.triangle(s.u(1), s.u(2), s.u(3), s.u(4), s.u(5), s.u(6), color=(0, 0, 255), fill=True)
s.value('ON', unit='', color=RED)
s.gauge(3, 0, 10, color=RED)
s.text('a', at='N', color=WHITE)
s.text('b', at=(10, 20), color=RED)
s.line(s.u(1), s.u(2), s.u(3), s.u(4), color=WHITE)
s.show()
`,
    expectTypes: ['colour_picker', 'display_steami_getColorRGB', 'display_steami_drawRectangle',
      'display_steami_drawCircle', 'display_steami_drawTriangle', 'display_steami_showValue', 'display_steami_showGauge',
      'display_steami_addTextAt', 'display_steami_addPixelText', 'display_steami_drawLine'],
    // the colour blocks of the beta write the RGB tuple of the constants (white, the default, is not written)
    regenMustInclude: ['ORANGE = (255, 165, 0)',
      'steami_screen.rect(steami_screen.u(1), steami_screen.u(2), steami_screen.u(3), steami_screen.u(4), color=(255, 85, 85), fill=True)',
      'steami_screen.circle(steami_screen.u(1), steami_screen.u(2), steami_screen.u(3), color=ORANGE)\n',
      'steami_screen.circle(steami_screen.u(1), steami_screen.u(2), steami_screen.u(3), fill=True)',
      'steami_screen.u(6), color=(0, 0, 255), fill=True)', "steami_screen.value('ON', unit='', color=(255, 85, 85))",
      'steami_screen.gauge(3, 0, 10, color=(255, 85, 85))', "steami_screen.text('a', at='N')\n",
      "steami_screen.text('b', at=(10, 20), color=(255, 85, 85))",
      'steami_screen.line(steami_screen.u(1), steami_screen.u(2), steami_screen.u(3), steami_screen.u(4))\n'],
    regenMustExclude: ['WHITE = ', 'RED = ', 'import RED', 'import WHITE'],
  },
  {
    // A colour given by a function of the program (activites/sound-meter).
    name: 'screen-colour-returned-by-a-function',
    code: `from steami import Screen
from steami_screen import GREEN, RED
s = Screen()
def couleur(db):
    if db >= 80:
        return RED
    return GREEN
db = 70
s.gauge(db, 30, 100, color=couleur(db))
s.show()
`,
    expectTypes: ['colour_picker', 'display_steami_showGauge', 'procedures_callreturn'],
    regenMustInclude: ['return (255, 85, 85)', 'return (119, 255, 119)', 'steami_screen.gauge(db, 30, 100, color=couleur(db))'],
    regenMustExclude: ['import GREEN', 'import RED'],
  },
  {
    // A name the program does not import from steami_screen is its own variable,
    // and an RGB tuple of something else than 0..255 numbers is no colour block.
    name: 'screen-colour-names-of-the-program-stay-variables',
    code: `from steami import Screen
s = Screen()
RED = (200, 0, 0)
point = (1, 2, 300)
s.rect(s.u(1), s.u(2), s.u(3), s.u(4), color=RED)
s.show()
`,
    expectTypes: ['display_steami_drawRectangle', 'display_steami_getColorRGB'],
    forbiddenTypes: ['colour_picker'],
    allowGeneric: true,
    regenMustInclude: ['RED = (200, 0, 0)', 'point = (1, 2, 300)', 'steami_screen.u(4), color=RED)'],
    regenMustExclude: ['from steami_screen import RED'],
  },
  {
    // An import by another name binds the colour name to another colour: the name
    // stays a variable and the import stays, so the drawing keeps its colour.
    name: 'screen-colour-name-bound-by-an-aliased-import',
    code: `from steami import Screen
from steami_screen import RED
from steami_screen import GREEN as RED
s = Screen()
s.rect(s.u(1), s.u(2), s.u(3), s.u(4), color=RED)
s.show()
`,
    expectTypes: ['display_steami_drawRectangle'],
    forbiddenTypes: ['colour_picker'],
    allowGeneric: true,
    regenMustMatch: ['from steami_screen import RED\\n(.*\\n)*from steami_screen import GREEN as RED\\n'],
    regenMustInclude: ['steami_screen.u(4), color=RED)'],
  },
  {
    // A colour imported from steami_screen and bound again by a parameter or an
    // assignment is the program's variable there.
    name: 'screen-colour-name-shadowed-by-a-parameter-or-an-assignment',
    code: `from steami import Screen
from steami_screen import BLUE, RED
s = Screen()
def dessiner(RED):
    s.rect(s.u(1), s.u(2), s.u(3), s.u(4), color=RED)
BLUE = 3
dessiner(BLUE)
s.show()
`,
    expectTypes: ['display_steami_drawRectangle'],
    forbiddenTypes: ['colour_picker'],
    allowGeneric: true,
    regenMustInclude: ['def dessiner(RED):', 'BLUE = 3', 'steami_screen.u(4), color=RED)'],
  },
  {
    // A tuple of three bytes is an RGB block only as a colour: given to a colour
    // input, or held by a name the program draws with (directly, in a list of
    // colours or a branch of a conditional value). Other tuples are no colour.
    name: 'rgb-literal-only-where-the-program-uses-a-colour',
    code: `from steami import Screen
from steami_screen import RED
s = Screen()
version = (1, 0, 2)
for i in (1, 2, 3):
    print(i)
FOND = (10, 20, 30)
JAUGE = RED if version[0] > 0 else (170, 170, 170)
couleurs = [RED, (0, 0, 255)]
for couleur in couleurs:
    s.rect(s.u(1), s.u(2), s.u(3), s.u(4), color=couleur)
s.rect(s.u(1), s.u(2), s.u(3), s.u(4), color=FOND)
s.gauge(3, 0, 10, color=JAUGE)
s.circle(s.u(1), s.u(2), s.u(3), color=(1, 2, 3))
s.show()
`,
    expectTypes: ['display_steami_getColorRGB'],
    countTypes: { display_steami_getColorRGB: 4 },
    allowGeneric: true,
    regenMustInclude: ['version = (1, 0, 2)', 'for i in (1, 2, 3):', 'FOND = (10, 20, 30)', 'couleurs = [(255, 85, 85), (0, 0, 255)]',
      'JAUGE = (255, 85, 85) if version[0] > 0 else (170, 170, 170)', 'color=(1, 2, 3))'],
  },
  {
    // Any three numeric items given as a colour: the RGB block.
    name: 'screen-colour-rgb-of-variables',
    code: `from steami import Screen
s = Screen()
r = 255
g = 165
b = 0
s.rect(s.u(1), s.u(2), s.u(3), s.u(4), color=(r, g, b), fill=True)
s.show()
`,
    expectTypes: ['display_steami_drawRectangle', 'display_steami_getColorRGB'],
    regenMustInclude: ['steami_screen.u(4), color=(r, g, b), fill=True)'],
  },
  {
    // A colour other than black and white: the block that fills the screen (steamicc/interfaces#436).
    name: 'screen-cleared-in-a-colour',
    code: `from steami import Screen
from steami_screen import RED, WHITE
s = Screen()
s.begin()
s.clear(RED)
s.title('A')
s.show()
c = (1, 2, 3)
s.clear(c)
s.clear(color=(4, 5, 6))
s.clear(WHITE)
s.show()
`,
    expectTypes: ['display_steami_fillScreen', 'display_steami_setOledBackground', 'display_steami_showTitle'],
    countTypes: {display_steami_fillScreen: 3},
    regenMustInclude: ["steami_screen.clear((255, 85, 85))\nsteami_screen.title('A')\nsteami_screen.show()\n", 'steami_screen.clear(c)\n',
      'steami_screen.clear((4, 5, 6))\n', 'steami_screen.clear((255, 255, 255))\n'],
  },
  {
    // The size of a text (steamicc/interfaces#437).
    name: 'screen-text-size',
    code: `from steami import Screen
from steami_screen import YELLOW
s = Screen()
s.text('a', scale=2)
s.text('b', color=YELLOW, scale=2)
s.text('c', 'N', YELLOW, 3)
s.text('d', at=(s.u(3), s.u(4)), scale=3)
s.text('e', at=(s.u(3), s.u(4)), color=YELLOW, scale=2)
s.text('f', scale=1)
s.text('g', scale=4)
n = s.text_width('g', 4) + s.text_height(4)
s.show()
`,
    expectTypes: ['display_steami_addTextAt', 'display_steami_addColorText'],
    countTypes: {display_steami_addTextAt: 5, display_steami_addColorText: 2, display_steami_getTextWidth: 1, display_steami_getTextHeight: 1},
    regenMustInclude: ["steami_screen.text('a', at='CENTER', scale=2)\n", "steami_screen.text('b', at='CENTER', color=(255, 255, 85), scale=2)\n",
      "steami_screen.text('c', at='N', color=(255, 255, 85), scale=3)\n", "steami_screen.text('d', at=(steami_screen.u(3), steami_screen.u(4)), scale=3)\n",
      "steami_screen.text('e', at=(steami_screen.u(3), steami_screen.u(4)), color=(255, 255, 85), scale=2)\n", "steami_screen.text('f', at='CENTER')\n",
      "steami_screen.text('g', at='CENTER', scale=4)\n", "n = steami_screen.text_width('g', 4) + steami_screen.text_height(4)\n"],
  },
  {
    name: 'screen-text-size-without-block-stays-code',
    code: `from steami import Screen
s = Screen()
n = 2
s.text('a', scale=n)
s.text('b', scale=5)
s.text('c', at=(10, 20), scale=2)
s.show()
`,
    expectTypes: [],
    forbiddenTypes: ['display_steami_addTextAt', 'display_steami_addPixelText'],
    allowGeneric: true,
    regenMustInclude: ["s.text('a', scale=n)", "s.text('b', scale=5)", "s.text('c', at=(10, 20), scale=2)"],
  },
  {
    // The shape blocks have a unit: the grid of 128 x 128 (`u(...)` everywhere) or the pixels (steamicc/interfaces#434).
    name: 'screen-shapes-in-pixels',
    code: `from steami import Screen
from steami_screen import RED
s = Screen()
cx, cy = s.center
demi = s.radius // 2
s.rect(0, 10, 128, 10, RED, fill=True)
s.circle(cx, cy - demi, demi)
s.triangle(0, 0, 10, 0, 5, 8)
s.line(0, 0, s.u(10), s.u(10), RED)
s.line(0, 1, 2, 3)
s.pixel(cx, 20)
s.arc(cx, cy, 30, 0, 180, width=3)
s.arc(s.u(64), s.u(64), s.u(30), 0, 180, width=4)
s.circle(s.u(64), s.u(64), s.u(8))
s.show()
`,
    expectTypes: ['display_steami_drawRectangle', 'display_steami_drawCircle', 'display_steami_drawTriangle', 'display_steami_drawLine',
      'display_steami_setPixelColor', 'display_steami_drawArc', 'display_steami_convertToPixels'],
    fieldsMustInclude: ['display_steami_drawRectangle.UNIT=PIXELS', 'display_steami_drawCircle.UNIT=PIXELS', 'display_steami_drawCircle.UNIT=GRID',
      'display_steami_drawTriangle.UNIT=PIXELS', 'display_steami_drawLine.UNIT=PIXELS', 'display_steami_setPixelColor.UNIT=PIXELS',
      'display_steami_drawArc.UNIT=PIXELS'],
    regenMustInclude: ['steami_screen.rect(0, 10, 128, 10, color=(255, 85, 85), fill=True)\n', 'steami_screen.circle(cx, cy - demi, demi)\n',
      'steami_screen.triangle(0, 0, 10, 0, 5, 8, fill=False)\n',
      'steami_screen.line(0, 0, steami_screen.u(10), steami_screen.u(10), color=(255, 85, 85))\n', 'steami_screen.line(0, 1, 2, 3)\n',
      'steami_screen.pixel(cx, 20)\n', 'steami_screen.arc(cx, cy, 30, 0, 180, width=3)\n',
      'steami_screen.arc(steami_screen.u(64), steami_screen.u(64), steami_screen.u(30), 0, 180, width=4)\n',
      'steami_screen.circle(steami_screen.u(64), steami_screen.u(64), steami_screen.u(8))\n'],
  },
  {
    // A shape filled or not by a value: the block has a menu.
    name: 'screen-shape-with-a-computed-fill-stays-code',
    code: `from steami import Screen
s = Screen()
i = 2
s.circle(64, 64, 8, fill=i == 2)
s.rect(0, 0, 8, 8, fill=i == 2)
`,
    expectTypes: [],
    forbiddenTypes: ['display_steami_drawCircle', 'display_steami_drawRectangle'],
    allowGeneric: true,
    regenMustInclude: ['s.circle(64, 64, 8, fill=i == 2)', 's.rect(0, 0, 8, 8, fill=i == 2)'],
  },
  {
    // The subtitle block generates a splat: converting its code back keeps every text.
    name: 'subtitle-generated-splat-round-trip',
    code: `from steami import Screen
s = Screen()
s.subtitle(*str('A').split("\\n"))
s.subtitle(*str('B').split("\\n"))
`,
    expectTypes: ['display_steami_showSubtitle'],
    regenMustInclude: ["subtitle('A')", "subtitle('B')"],
    regenMustExclude: ['split('],
  },
  {
    // steamicc/interfaces#134: py2vitta writes `subtitle(a, b)` as one text split
    // into lines; a line computed by a block is part of the text.
    name: 'subtitle-of-a-text-and-a-value-split-into-lines',
    code: `from steami import Battery, Screen
s = Screen()
b = Battery()
s.subtitle(*str('Pas de jauge\\n' + str(b.error())).split('\\n'))
`,
    expectTypes: ['display_steami_showSubtitle', 'sensors_steami_getSensorInfo'],
    regenMustInclude: [String.raw`steami_screen.subtitle(*str('Pas de jauge\n' + str(steami_battery.error())).split('\n'))`],
  },
  {
    // steamicc/interfaces#305: lines that are not all plain literals are one text
    // join of the lines separated by newline blocks, written back as a split text.
    name: 'subtitle-of-computed-lines-is-one-block',
    code: `from steami import Battery, Screen
ecran = Screen()
batterie = Battery()
t = 3.14159
nom_carte = 'STeaMi'
ecran.subtitle('Pas de jauge', batterie.error())
ecran.subtitle('T: ' + str(round(t, 1)) + ' mA', 'ADV R: ' + str(t), nom_carte)
`,
    expectTypes: ['display_steami_showSubtitle', 'text_join_simple', 'text_newline'],
    countTypes: {display_steami_showSubtitle: 2, text_newline: 3},
    forbiddenTypes: ['untranslatable_block', 'untranslatable_expression'],
    regenMustInclude: [
      String.raw`steami_screen.subtitle(*str('Pas de jauge' + str("\n") + str(steami_battery.error())).split('\n'))`,
      String.raw`str("\n") + str(nom_carte)).split('\n'))`,
    ],
    regenMustExclude: ['ecran'],
  },
  {
    // The program written by the blocks gives the same lines when converted again
    // (the beta wrote str('Pas de jauge') as the first line: same lines).
    name: 'subtitle-of-computed-lines-round-trip',
    code: `from steami import Battery, Screen
ecran = Screen()
batterie = Battery()
ecran.subtitle(*str('Pas de jauge' + str("\\n") + str(batterie.error())).split('\\n'))
`,
    expectTypes: ['display_steami_showSubtitle', 'text_join_simple', 'text_newline'],
    forbiddenTypes: ['untranslatable_block', 'untranslatable_expression'],
    regenMustInclude: [String.raw`steami_screen.subtitle(*str('Pas de jauge' + str("\n") + str(steami_battery.error())).split('\n'))`],
  },
  {
    // steamicc/interfaces#305: x is None / x is not None are comparison blocks.
    name: 'is-none-and-is-not-none-are-comparison-blocks',
    code: `x = None
if x is None:
    print('vide')
if x is not None:
    print('plein')
y = x is None
z = 1 < x < 5
`,
    expectTypes: ['logic_compare', 'logic_null'],
    countTypes: {logic_compare: 3},
    fieldsMustInclude: ['logic_compare.OP=IS', 'logic_compare.OP=ISNOT'],
    allowGeneric: true,
    regenMustInclude: ['if x is None:\n', 'if x is not None:\n', 'y = x is None\n', 'z = 1 < x < 5\n'],
  },
  {
    // steamicc/interfaces#305: max(a, b) and min(a, b) are the min / max block.
    name: 'max-min-of-two-values-are-the-min-max-block',
    code: `a = 1
b = 2
c = max(a, b)
d = min(a, b)
e = max(a, b, 3)
`,
    expectTypes: ['math_min_max'],
    countTypes: {math_min_max: 3},
    forbiddenTypes: ['call_expression_editable_return', 'math_on_list'],
    fieldsMustInclude: ['math_min_max.OP=MAX', 'math_min_max.OP=MIN'],
    regenMustInclude: ['c = max(a, b)\n', 'd = min(a, b)\n', 'e = max(a, b, 3)\n'],
  },
  {
    // steamicc/interfaces#134: the value block writes its unit, '' for none, and the
    // blocks write the functions right after the objects (py2vitta's order).
    name: 'value-without-unit-and-function-after-the-objects',
    code: `from steami import Microphone, Screen
s = Screen()
s.begin()
m = Microphone()
N = 3

def dessiner(niveau):
    s.value(niveau, unit='')
    s.show()
dessiner(m.read())
`,
    expectTypes: ['display_steami_showValue', 'procedures_defnoreturn'],
    regenMustInclude: ["steami_screen.value(niveau, unit='')"],
    regenMustMatch: ['steami_microphone = Microphone\\(\\)\\n+def dessiner\\(niveau\\):[\\s\\S]*\\nN = 3\\n'],
  },
  {
    // steamicc/interfaces#134: a colour held by a variable or passed as an argument.
    name: 'led-of-a-variable-colour',
    code: `from steami import Led
leds = Led()

def allumer(couleur):
    leds.on(couleur)
    leds.toggle(couleur)
    leds.off(couleur)
allumer(Led.BLUE)
c = Led.RED
leds.on(c)
leds.on(Led.GREEN)
`,
    expectTypes: ['display_steami_controlLed', 'display_steami_controlLed', 'display_steami_controlLed',
      'display_steami_getLedColor', 'display_steami_controlLed'],
    regenMustInclude: ['steami_led.on(couleur)\n', 'steami_led.toggle(couleur)\n', 'steami_led.off(couleur)\n',
      'allumer(Led.BLUE)\n', 'c = Led.RED\n', 'steami_led.on(c)\n', 'steami_led.on(Led.GREEN)\n', 'from steami import Led\n'],
  },
  {
    // steamicc/interfaces#134: a connector pin read with its pull-up resistor.
    name: 'digital-pin-read-with-pull-up',
    // the block of the beta names its variable after the pin and its pull-up resistor
    code: `import machine
p1_pullup = machine.Pin('P1', machine.Pin.IN, machine.Pin.PULL_UP)
p2 = machine.Pin('P2', machine.Pin.IN)
niveau = p1_pullup.value()
autre = p2.value()
`,
    expectTypes: ['io_steami_readPullUpPin', 'io_readDigitalPin'],
    regenMustInclude: ["p1_pullup = machine.Pin('P1', machine.Pin.IN, machine.Pin.PULL_UP)\n", 'niveau = p1_pullup.value()\n',
      "p2 = machine.Pin('P2', machine.Pin.IN)\n", 'autre = p2.value()\n'],
  },
  {
    name: 'subtitle-multiline-keeps-apostrophe',
    code: `from steami import Screen
s = Screen()
s.subtitle("L'eau", "ok")
`,
    expectTypes: ['display_steami_showSubtitle'],
    regenMustInclude: ["str(\"L'eau\\nok\").split"],
  },
  {
    // Generated literals are written like ast.unparse (Python repr): single quotes.
    name: 'python-style-quotes-buttons-face-subtitle',
    code: `from steami import Screen, Buttons
s = Screen()
b = Buttons()
s.face("happy", compact=False)
if b.is_pressed("A"):
    s.title("x")
if b.was_pressed("B"):
    s.title("y")
s.value(b.get_presses("UP"))
s.subtitle(*str(1).split("\\n"))
print("fin" + "\\n")
`,
    expectTypes: ['display_steami_showFace', 'io_steami_getButtonState', 'io_steami_getButtonState',
      'display_steami_showSubtitle', 'io_steami_getPresses'],
    regenMustInclude: ["get_presses('UP')", "steami_screen.face('happy', compact=False)", "steami_buttons.is_pressed('A')",
      "steami_buttons.was_pressed('B')", ".split('\\n'))", " + '\\n')"],
    regenMustExclude: ['"'],
  },
  {
    // Text with an apostrophe: written as repr() does, in double quotes.
    name: 'python-style-quotes-text-with-apostrophe',
    code: `from steami import Screen
s = Screen()
s.title("l'écran")
s.subtitle("l'écran")
`,
    expectTypes: ['display_steami_showTitle', 'display_steami_showSubtitle'],
    regenMustInclude: ['steami_screen.title("l\'écran")', 'steami_screen.subtitle("l\'écran")'],
  },
  {
    // steamicc/interfaces#123: round() is a builtin, the program does not import math.
    name: 'round-without-math-import',
    code: `from steami import Screen, Microphone
s = Screen()
m = Microphone()
s.value(round(m.read()), unit="dB")
print(round(m.read()))
`,
    expectTypes: ['math_round', 'display_steami_showValue'],
    regenMustInclude: ['round(steami_microphone.read())'],
    regenMustExclude: ['import math'],
  },
  {
    // The math functions still import math next to a round().
    name: 'round-with-math-function-keeps-math-import',
    code: `import math
print(round(2.5))
print(math.sqrt(2))
`,
    expectTypes: ['math_round'],
    regenMustInclude: ['import math', 'round(2.5)', 'math.sqrt(2)'],
  },
  {
    // steamicc/interfaces#124: a printed literal keeps its first and last characters.
    name: 'print-literal-keeps-its-text',
    code: `print('Bonjour !')
print("no result")
print("l'eau")
`,
    expectTypes: ['communication_serialWrite', 'text'],
    regenMustInclude: ["print('Bonjour !')", "print('no result')", 'print("l\'eau")'],
  },
  {
    // steamicc/interfaces#124: the literals of a join are not wrapped in str().
    name: 'print-join-of-literals-and-str',
    code: `x = 3
print('a' + str(x) + 'b')
`,
    expectTypes: ['communication_serialWrite'],
    regenMustInclude: ["print('a' + str(x) + 'b')"],
  },
  {
    // steamicc/interfaces#251: joined to a name, str() is not written back by a
    // join block. Without it the program adds a text and a number.
    name: 'str-joined-to-a-name',
    code: `nom = 'LED'
x = 1.234
n = 3
print(nom + str(round(x, 2)) + ' mA')
print(nom + ' : ' + str(round(x - n, 2)) + " mA d'écart")
print(nom + str(n))
a = nom + str(n)
b = str(round(x, 1)) + nom
c = nom + str(n + 1)
d = str(n) * 2
if nom == str(round(x)):
    print(str(round(x)) + ' V')
print(str(round(x, 2)))
`,
    expectTypes: ['variables_force_type', 'math_arithmetic', 'text_join_simple'],
    regenMustInclude: [
      "nom + str(round(x, 2))", "str(round(x - n, 2))", 'a = nom + str(n)', 'b = str(round(x, 1)) + nom',
      'c = nom + str(n + 1)', 'd = str(n) * 2', 'nom == str(round(x))',
      "print(str(round(x)) + ' V')", 'print(str(round(x, 2)))'],
    regenMustExclude: ['str(str('],
  },
  {
    // steamicc/interfaces#124: the graph block writes its own utime.sleep_ms(50).
    name: 'graph-serial-write-absorbs-its-pause',
    code: `from steami import Temperature
import utime
t = Temperature()
while True:
    print('@Graph:Temp:' + str(t.read()) + '|')
    utime.sleep_ms(50)
    utime.sleep(1)
`,
    expectTypes: ['communication_graphSerialWrite', 'io_pause'],
    regenMustInclude: ["    utime.sleep_ms(50)\n    utime.sleep(1)"],
    regenMustMatch: ['^(?![\\s\\S]*sleep_ms\\(50\\)[\\s\\S]*sleep_ms\\(50\\))'],
  },
  {
    // A pause of another length after the graph stays a pause block.
    name: 'graph-serial-write-keeps-another-pause',
    code: `from steami import Temperature
import utime
t = Temperature()
print('@Graph:Temp:' + str(t.read()) + '|')
utime.sleep_ms(200)
`,
    expectTypes: ['communication_graphSerialWrite', 'io_pause'],
    regenMustInclude: ['utime.sleep_ms(50)\nutime.sleep_ms(200)'],
  },
  {
    // steamicc/interfaces#124: the line, text and pixel blocks show the screen
    // themselves: the show() after them is theirs, not a second show block.
    name: 'self-showing-screen-blocks-absorb-their-show',
    code: `from steami import Screen
s = Screen()
s.clear()
s.line(s.u(24), s.u(64), s.u(104), s.u(64))
s.show()
s.text('a', at=(s.u(40), s.u(60)))
s.show()
s.triangle(s.u(64), s.u(24), s.u(29), s.u(84), s.u(99), s.u(84), fill=False)
s.show()
`,
    expectTypes: ['display_steami_drawOledLine', 'display_steami_addOledText', 'display_steami_drawTriangle'],
    regenMustInclude: ['steami_screen.line(steami_screen.u(24), steami_screen.u(64), steami_screen.u(104), steami_screen.u(64))\n'
      + 'steami_screen.show()\nsteami_screen.text(',
    "steami_screen.text('a', at=(steami_screen.u(40), steami_screen.u(60)))\nsteami_screen.show()\nsteami_screen.triangle("],
    regenMustExclude: ['steami_screen.show()\nsteami_screen.show()'],
  },
  {
    // steamicc/interfaces#124: the voltage is written like ast.unparse.
    name: 'adc-voltage-spaced-like-ast-unparse',
    code: `import pyb
p0 = pyb.ADC('P0')
print(p0.read() / 4096 * 3.3)
`,
    expectTypes: ['io_getVoltage'],
    regenMustInclude: ['p0.read() / 4096 * 3.3'],
  },
  {
    // A name imported from time and still used by raw code must keep its import.
    name: 'time-import-kept-for-raw-reference',
    code: `from time import sleep
sleep(1)
f = lambda: sleep(2)
f()
`,
    expectTypes: ['io_pause'],
    allowGeneric: true,
    regenMustInclude: ['from time import sleep', 'lambda: sleep(2)'],
  },
  {
    name: 'qualified-steami-board-methods',
    code: `import steami
steami.Steami.begin()
print(steami.Steami.release_name())
if steami.Steami.has(steami.Function.SCREEN) and steami.Steami.is_v1c():
    steami.Steami.claim(steami.Chip.BME280)
`,
    expectTypes: ['io_steami_startBoard', 'io_steami_getBoardInfo', 'io_steami_hasFunction', 'io_steami_isV1c',
      'io_steami_claimChip', 'io_steami_getChip'],
    regenMustInclude: ['Steami.release_name()', 'Steami.has(Function.SCREEN)', 'Steami.claim(Chip.BME280)'],
  },
  {
    // steamicc/interfaces#256: a decorator runs before the "on start" block.
    name: 'imports-before-the-functions-kept-as-code',
    code: String.raw`import micropython
from os import getcwd, listdir

@micropython.native
def somme(n):
    return n

def relire():
    import gc
    gc.collect()

print(somme(1), listdir(getcwd()))
relire()
`,
    expectTypes: [],
    allowGeneric: true,
    regenMustMatch: ['^\\s*import micropython\\n[^@]*@micropython\\.native\\ndef somme', 'getcwd, listdir\\n[^@]*@', 'def relire\\(\\):\\n    import gc\\n'],
  },
  {
    name: 'steami-screen-module-screen',
    code: `import steami_screen
screen = steami_screen.Screen(display)
screen.title("ok")
screen.show()
`,
    expectTypes: ['display_steami_showTitle', 'display_steami_refreshScreen'],
    regenMustExclude: ['import steami_screen'],
  },
  {
    // The blocks name the screen instance `steami_screen`: when the program uses
    // the module for more than the constructor, the screen stays raw, in order.
    name: 'steami-screen-module-used-elsewhere-stays-raw',
    code: `import steami_screen
screen = steami_screen.Screen(display)
screen.text("ok", color=steami_screen.RED)
screen.show()
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['display_steami_refreshScreen'],
    regenMustMatch: ['import steami_screen\\n+screen = steami_screen\\.Screen\\(display\\)\\n[^\\n]*color=steami_screen\\.RED\\)\\nscreen\\.show\\(\\)'],
  },
  {
    // steamicc/interfaces#73: the shared converter turns any .format() call into
    // a text join of its string and name arguments, dropping the format string.
    name: 'format-with-spec-stays-raw',
    code: `def une_decimale(valeur):
    return "{:.1f}".format(valeur) if valeur > 0 else "--"

print("{:.1f}".format(3.14159))
print("{:>4} et {}".format(1, len("ab")))
print(foo("a"))
`,
    expectTypes: ['untranslatable_expression'],
    allowGeneric: true,
    // print(x) removes the quotes of its argument's text (shared ast_communication.js)
    // the decimals block writes its text in single quotes
    regenMustInclude: ["'{:.1f}'.format(valeur)", "'{:.1f}'.format(3.14159)", '"{:>4} et {}".format(1, len("ab"))', "foo('a')"],
    regenMustExclude: ['str(valeur)', '{:.1f}.format(3', 'foo(a)'],
  },
  {
    // The text join block writes ('{}' * N).format(...): that shape still converts.
    name: 'format-of-a-text-join-converts',
    code: `a = 1
c = 2
print(('{}' * 3).format(a, 'b', c))
`,
    expectTypes: ['text_join'],
    regenMustInclude: ["('{}' * 3).format(a, 'b', c)"],
  },
  {
    // steamicc/interfaces#73: a screen or sensor that raw code still uses (a
    // drawing option the blocks lack, a tuple of sensors) names the instance of
    // the blocks: one Screen() and one begin(), as in the program.
    name: 'instance-kept-by-raw-code-aliases-the-block-instance',
    code: `from steami import Screen, Temperature
from steami_screen import RED
ecran = Screen()
ecran.begin()
t = Temperature()
for capteur in (t,):
    capteur.begin()
ecran.clear()
ecran.title("T")
ecran.gauge(1, 0, 3, RED, 4)
ecran.value(t.read(), unit="C")
ecran.show()
`,
    expectTypes: ['display_steami_showTitle', 'display_steami_showValue', 'sensors_steami_getHumidityData'],
    allowGeneric: true,
    regenMustInclude: ['ecran = steami_screen', 't = steami_temperature', 'ecran.gauge(1, 0, 3, RED, 4)',
      'from steami_screen import RED'],
    regenMustExclude: ['ecran = Screen()', 'ecran.begin()', 't = Temperature()'],
    regenMustMatch: ['^(?![\\s\\S]*Screen\\(\\)[\\s\\S]*Screen\\(\\))', '^(?![\\s\\S]*\\.begin\\(\\)[\\s\\S]*screen\\.begin\\(\\))',
      'steami_screen = Screen\\(\\)[\\s\\S]*ecran = steami_screen',
      // steamicc/interfaces#101: the raw drawing call runs on to the show()
      'steami_screen\\.clear\\(\\)\\nsteami_screen\\.title'],
  },
  {
    // steamicc/interfaces#99, #134: the block « démarrer » uses the instance of the
    // blocks, the raw call the program's variable, made its alias: one object
    // begun once, no NameError.
    name: 'sensor-with-only-raw-calls-aliases-the-instance-of-the-start-block',
    code: `from steami import Pressure
p = Pressure()
p.begin()
print(p.altitude(1013.25))
`,
    expectTypes: ['sensors_steami_startSensor'],
    allowGeneric: true,
    regenMustInclude: ['from steami import Pressure', 'steami_pressure = Pressure()', 'p = steami_pressure',
      'steami_pressure.begin()', 'p.altitude(1013.25)'],
    regenMustExclude: ['p = Pressure()', 'p.begin()'],
  },
  {
    name: 'screen-with-only-raw-calls-keeps-its-instance',
    code: `from steami import Screen
from steami_screen import RED
ecran = Screen()
ecran.begin()
ecran.gauge(50, 0, 100, RED, 4)
`,
    expectTypes: [],
    allowGeneric: true,
    regenMustInclude: ['from steami import Screen', 'ecran = Screen()', 'ecran.begin()',
      'ecran.gauge(50, 0, 100, RED, 4)'],
    regenMustExclude: ['= steami_screen', 'steami_screen = ', 'steami_screen.'],
  },
  {
    // begin() alone is the block « démarrer »: the program keeps its sensor, started.
    name: 'begin-only-instance-is-the-start-block',
    code: `from steami import Temperature
t = Temperature()
t.begin()
`,
    expectTypes: ['sensors_steami_startSensor'],
    regenMustInclude: ['from steami import Temperature', 'steami_temperature = Temperature()', 'steami_temperature.begin()'],
    regenMustExclude: ['t = Temperature()', 't.begin()'],
  },
  {
    // steamicc/interfaces#73: an import over several lines, every name translated.
    name: 'multiline-steami-import-is-removed',
    code: `from steami import (
    Temperature,
    Humidity,
)
t = Temperature()
h = Humidity()
print(t.read(), h.read())
`,
    expectTypes: ['sensors_steami_getHumidityData', 'sensors_steami_getHumidityData'],
    regenMustExclude: ['from steami import (', 't = Temperature()'],
  },
  {
    // steamicc/interfaces#73: the names the blocks import leave the raw import,
    // which keeps only the names raw code still uses.
    name: 'steami-import-keeps-only-raw-names',
    code: `from steami import (Temperature, Humidity, Steami as S,)
t = Temperature()
h = Humidity()
print(t.read(), h.read())
S.last_error()
`,
    expectTypes: ['sensors_steami_getHumidityData', 'sensors_steami_getHumidityData'],
    allowGeneric: true,
    regenMustInclude: ['from steami import Steami as S\n', 'S.last_error()'],
    regenMustExclude: ['Humidity, Steami', 't = Temperature()'],
  },
  {
    // steamicc/interfaces#73, micropython-steami-sample examples/steami-board/weather-station
    // (docstring shortened): the three symptoms together. The page titles are read
    // at PAGES[int(page)], the index the list block writes: PAGES[page] stays code
    // (steamicc/interfaces#159), and code in the title would add a show() after clear().
    name: 'weather-station-example',
    code: `"""Carte : une station météo sur quatre pages de l'écran."""

import math
from time import sleep_ms

from steami import (
    Buttons,
    Compass,
    Gesture,
    Humidity,
    Pressure,
    Screen,
    Steami,
    Temperature,
)
from steami_screen import BLUE, RED

ecran = Screen()
ecran.begin()  # réserve l'image en mémoire, au début du programme
temperature = Temperature()
humidite = Humidity()
pression = Pressure()
boussole = Compass()
boutons = Buttons()
gestes = Gesture()  # V1a et V1b seulement
for fonction in (temperature, humidite, pression, boussole, boutons):
    fonction.begin()
a_des_gestes = gestes.begin()  # sur une V1c : écrit E20 et rend False
Steami.print_info()

COULEUR_JAUGE = BLUE if Steami.is_v1c() else (170, 170, 170)
PAGES = ("Température", "Humidité", "Pression", "Boussole")
TAILLE_HISTORIQUE = 40
historique = []  # les 40 dernières pressions
page = 0


def une_decimale(valeur):
    """La valeur avec une décimale, ou « -- » quand elle vaut nan."""
    return "{:.1f}".format(valeur) if not math.isnan(valeur) else "--"


def dessiner(page):
    ecran.clear()
    if page == 0:
        ecran.title(PAGES[int(page)])
        ecran.value(une_decimale(temperature.read()), unit="C")
    elif page == 1:
        h = humidite.read()
        ecran.gauge(h, min_val=0, max_val=100, color=COULEUR_JAUGE)
        ecran.title(PAGES[int(page)])
        ecran.value(une_decimale(h), unit="%")
    elif page == 2:
        ecran.title(PAGES[int(page)])
        ecran.graph(historique, min_val=950, max_val=1050, color=RED)
        ecran.subtitle("hPa")
    else:
        ecran.compass(boussole.heading())  # la rose remplit l'écran : pas d'autre texte
    ecran.show()


try:
    while True:
        if boutons.was_pressed("RIGHT") or boutons.was_pressed("A"):
            page = (page + 1) % 4
        if boutons.was_pressed("LEFT") or boutons.was_pressed("B"):
            page = (page + 3) % 4
        if a_des_gestes and gestes.read() == Gesture.RIGHT:
            page = (page + 1) % 4
        historique.append(pression.read())
        if len(historique) > TAILLE_HISTORIQUE:
            historique.pop(0)
        dessiner(page)
        sleep_ms(200)
except KeyboardInterrupt:
    pass
finally:
    ecran.clear()
    ecran.show()
`,
    expectTypes: ['display_steami_showTitle', 'display_steami_showValue', 'sensors_steami_getHumidityData', 'io_steami_getButtonState'],
    allowGeneric: true,
    regenMustInclude: ["'{:.1f}'.format(valeur)", 'temperature = steami_temperature',
      'gestes = steami_gesture', 'steami_screen.gauge(h, 0, 100, color=COULEUR_JAUGE)',
      // the colours have their blocks (steamicc/interfaces#151), which write the RGB tuple of the constant; the graph has
      // its colour input in the beta, so no raw call is left on the screen
      'COULEUR_JAUGE = (85, 85, 255) if Steami.is_v1c() else (170, 170, 170)',
      'steami_screen.graph(historique, 950, 1050, color=(255, 85, 85))'],
    regenMustExclude: ['str(valeur)', 'ecran = Screen()', 'ecran = steami_screen', 'from steami_screen import RED', 'ecran.begin()', 'from steami import ('],
    regenMustMatch: ['^(?![\\s\\S]*Screen\\(\\)[\\s\\S]*Screen\\(\\))', '^(?![\\s\\S]*\\ntemperature = Temperature\\(\\))',
      // Gesture stays imported for the raw Gesture.RIGHT; Steami.print_info() has
      // its block (steamicc/interfaces#157), which imports Steami.
      'from steami import Gesture\\n', 'from steami import Steami\\n', '\\nSteami\\.print_info\\(\\)\\n',
      // steamicc/interfaces#101: the show() after the if/elif/else is enough
      'steami_screen\\.clear\\(\\)\\n\\s*if page == 0:'],
  },
  {
    // steamicc/interfaces#101: every branch of the if/else shows the screen.
    name: 'clear-before-an-if-else-showing-in-every-branch',
    code: `from steami import Screen
ecran = Screen()
page = 0
ecran.clear()
if page == 0:
    ecran.title("Page 0")
    ecran.show()
else:
    ecran.title("Page 1")
    ecran.show()
`,
    expectTypes: ['display_steami_clearOledScreen', 'controls_if', 'display_steami_refreshScreen'],
    regenMustMatch: ['steami_screen\\.clear\\(\\)\\nif page == 0:'],
  },
  {
    // steamicc/interfaces#101: the else branch does not show the cleared screen.
    name: 'clear-before-an-if-else-with-a-branch-not-showing',
    code: `from steami import Screen
ecran = Screen()
page = 0
ecran.clear()
if page == 0:
    ecran.title("Page 0")
    ecran.show()
else:
    ecran.title("Page 1")
`,
    expectTypes: ['display_steami_clearOledScreen', 'controls_if', 'display_steami_refreshScreen'],
    regenMustInclude: ['steami_screen.clear()\nsteami_screen.show()\nif page == 0:'],
  },
  {
    // steamicc/interfaces#130: ast.unparse writes `a and (not b)`; the negation in
    // parentheses is an operand of the and/or block, not an empty input (True).
    name: 'parenthesized-not-in-a-boolean-operation',
    code: `fort = False
maintenant = True
if maintenant and (not fort):
    print('a')
x = fort or (not maintenant)
`,
    expectTypes: ['logic_operation', 'logic_negate'],
    regenMustInclude: ['if maintenant and (not fort):', 'x = fort or (not maintenant)'],
  },
  {
    // steamicc/interfaces#130: a text method on a list item works on that item,
    // not on a variable named after the code (`NOMS_5Bchoix_5D.lower()`). The
    // index is written int(choix), as the block writes it (steamicc/interfaces#159).
    name: 'text-method-on-a-list-item',
    code: `NOMS = ['HAPPY', 'SAD']
choix = 0
print(NOMS[int(choix)].lower())
`,
    expectTypes: ['text_changeCase', 'lists_getIndex'],
    regenMustInclude: ['print(NOMS[int(choix)].lower())'],
    regenMustExclude: ['_5B'],
  },
  {
    // A list method on a list item has no block for that item: it stays code.
    name: 'list-method-on-a-list-item-stays-code',
    code: `L = [[1], [2]]
L[0].append(3)
`,
    expectTypes: [],
    allowGeneric: true,
    regenMustInclude: ['L[0].append(3)'],
    regenMustExclude: ['_5B'],
  },
  {
    // steamicc/interfaces#130: the global block holds one name; a statement with
    // several names keeps them all (one block per name) instead of only the last one.
    name: 'global-with-several-names-keeps-them-all',
    code: `temp = 0
hum = 0

def lire():
    global temp, hum
    temp = 1
    hum = 2
`,
    expectTypes: ['procedures_defnoreturn'],
    countTypes: {variables_global: 2},
    regenMustInclude: ['    global temp\n    global hum\n'],
  },
  {
    // steamicc/interfaces#321: `global compteur, son_actif` in a function called from the loop.
    name: 'global-several-names',
    code: `from time import sleep

compteur = 0
son_actif = False

def attendre(pas):
    global compteur, son_actif
    for pause in range(int(pas)):
        son_actif = not son_actif
        compteur = compteur + 1
        sleep(0.1)

while True:
    attendre(5)
`,
    expectTypes: ['procedures_defnoreturn', 'variables_global'],
    allowGeneric: false,
    countTypes: {variables_global: 2},
    regenMustInclude: ['    global compteur\n    global son_actif\n', 'compteur = compteur + 1'],
  },
  {
    // steamicc/interfaces#321: a function inside a function, three names.
    name: 'global-several-names-nested',
    code: `a = 0
b = 0
c = 0

def dehors():
    def dedans():
        global a, b, c
        a = 1
        b = 2
        c = 3
    dedans()

dehors()
`,
    expectTypes: ['procedures_defnoreturn', 'variables_global'],
    allowGeneric: false,
    countTypes: {variables_global: 3},
    regenMustInclude: ['global a\n', 'global b\n', 'global c\n'],
  },
  {
    // steamicc/interfaces#321: at module level (a no-op in Python) no name is lost.
    name: 'global-at-module-level',
    code: `x = 0
y = 0
global x, y
x = 1
y = 2
`,
    expectTypes: ['variables_global'],
    allowGeneric: false,
    countTypes: {variables_global: 2},
    regenMustInclude: ['global x', 'global y', 'x = 1', 'y = 2'],
    regenMustExclude: ['global x, y'],
  },
  {
    // steamicc/interfaces#321: the statement follows an `if` in the body of a function.
    name: 'global-several-names-after-if',
    code: `a = 0
b = 0

def regler(cond):
    if cond:
        print('oui')
    global a, b
    a = 1
    b = 2

regler(True)
`,
    expectTypes: ['procedures_defnoreturn', 'variables_global'],
    allowGeneric: false,
    countTypes: {variables_global: 2},
    regenMustInclude: ['global a\n', 'global b\n', 'a = 1', 'b = 2'],
    regenMustExclude: ['global a, b'],
  },
  {
    // steamicc/interfaces#321: the statement is inside the body of an `if` (Python accepts it).
    name: 'global-several-names-in-if',
    code: `a = 0
b = 0

def regler(cond):
    if cond:
        global a, b
        a = 1
        b = 2

regler(True)
`,
    expectTypes: ['procedures_defnoreturn', 'variables_global'],
    allowGeneric: false,
    countTypes: {variables_global: 2},
    regenMustInclude: ['global a\n', 'global b\n', 'a = 1', 'b = 2'],
    regenMustExclude: ['global a, b'],
  },
  {
    // steamicc/interfaces#192: an import protected by try stays where it is, as
    // code; moved to the head, it raised the error that except should catch.
    name: 'import-inside-try-stays-in-place',
    code: `try:
    import bluetooth
except ImportError:
    bluetooth = None

if bluetooth:
    print('BLE')
`,
    expectTypes: [],
    allowGeneric: true,
    genericMustInclude: ['untranslatable_block: import bluetooth'],
    regenMustInclude: ['try:\n    import bluetooth\nexcept ImportError:\n'],
    regenMustExclude: ['    pass\n'],
  },
  {
    // steamicc/interfaces#192: an import inside a function or an if stays there too.
    name: 'import-inside-a-function-stays-in-place',
    code: `def attendre():
    import machine
    machine.idle()

if True:
    from steami import Screen
`,
    expectTypes: ['procedures_defnoreturn'],
    allowGeneric: true,
    genericMustInclude: ['untranslatable_block: import machine', 'untranslatable_block: from steami import Screen'],
    regenMustInclude: ['def attendre():\n    import machine\n', 'if True:\n    from steami import Screen\n'],
  },
  {
    // steamicc/interfaces#193: the procedure block holds plain parameter names;
    // a default value, *args or **kwargs keeps the function as code, with its calls.
    name: 'function-with-a-default-parameter-stays-code',
    code: `def f(r, s=3):
    return r + s

def g(*valeurs, **options):
    print(len(valeurs))

x = f(1)
g(1, 2)
`,
    expectTypes: [],
    allowGeneric: true,
    genericMustInclude: ['untranslatable_block: def f(r, s=3):\n    return r + s'],
    regenMustInclude: ['def f(r, s=3):\n', 'def g(*valeurs, **options):\n', 'x = f(1)\n'],
  },
  {
    name: 'function-with-plain-parameters-is-a-block',
    code: `def f(r, s):
    return r + s

x = f(1, 3)
`,
    expectTypes: ['procedures_defreturn', 'procedures_callreturn'],
    regenMustInclude: ['def f(r, s):\n'],
  },
  {
    name: 'global-with-one-name-is-a-block',
    code: `temp = 0

def lire():
    global temp
    temp = 1
`,
    expectTypes: ['variables_global'],
    regenMustInclude: ['    global temp\n'],
  },
  {
    // steamicc/interfaces#130: the screen passed to a function of the program is
    // the screen of the blocks, not a second variable `steami_screen2`.
    name: 'screen-passed-to-a-raw-function-keeps-its-name',
    code: `from steami import Screen
from show_lines import show_lines
steami_screen = Screen()
steami_screen.clear()
show_lines(steami_screen, ['a', 'b'])
steami_screen.show()
`,
    expectTypes: ['display_steami_clearOledScreen'],
    allowGeneric: true,
    regenMustInclude: ["show_lines(steami_screen, ['a', 'b'])"],
    regenMustExclude: ['steami_screen2'],
  },
  {
    // steamicc/interfaces#130: a text keeps its escape sequences as one character
    // each, written back like ast.unparse (`'\nClap'`, not `'\\nClap'`).
    name: 'escape-sequences-in-texts',
    code: String.raw`n = 3
x = 'Claps: ' + str(n) + '\nClap your hands'
y = 'a\tb\\c'
z = "l'eau\n"
print('fin\x01')
`,
    expectTypes: ['text_join_simple', 'text'],
    regenMustInclude: [String.raw`x = 'Claps: ' + str(n) + '\nClap your hands'`, String.raw`y = 'a\tb\\c'`,
      String.raw`z = "l'eau\n"`, String.raw`print('fin\x01')`],
  },
  {
    // steamicc/interfaces#130: the shared print reads a text with an escape
    // sequence in a join as newlines to add and dropped the rest of the join.
    name: 'print-of-a-join-with-an-escape-sequence-keeps-the-join',
    code: String.raw`n = 3
print('a\tb' + str(n))
print(str(n) + '\n')
`,
    expectTypes: ['communication_serialWrite'],
    regenMustInclude: [String.raw`print('a\tb' + str(n))`, String.raw`print(str(n) + '\n')`],
  },
  {
    // steamicc/interfaces#130: the menu block writes the selection as the library
    // names it (`selected=choix`), not `int(choix + 1) - 1`.
    name: 'menu-selection-written-as-a-keyword',
    code: `from steami import Screen
s = Screen()
e = ['a', 'b']
choix = 0
s.menu(e, selected=choix)
s.menu(e, 1)
s.menu(e, selected=choix * 2)
`,
    expectTypes: ['display_steami_showMenu'],
    regenMustInclude: ['steami_screen.menu(e, selected=choix)\n', 'steami_screen.menu(e, selected=1)\n',
      'steami_screen.menu(e, selected=choix * 2)\n'],
  },
  {
    // steamicc/interfaces#130: an unpacking is written like ast.unparse.
    name: 'tuple-unpacking-written-like-ast-unparse',
    code: `from steami import Color
c = Color()
rouge, vert, bleu = c.read()
print(rouge + vert + bleu)
`,
    expectTypes: ['variables_set_tuple', 'sensors_steami_getColorRGB'],
    regenMustInclude: ['rouge, vert, bleu = steami_color.read()\n'],
  },
  {
    // steamicc/interfaces#130: the repeat block writes int() around a computed
    // count: `range(int(n))` is that block with n, not with int(n).
    name: 'repeat-count-in-int-is-the-count-of-the-block',
    code: `n = 3
for count in range(int(n)):
    print('x')
`,
    expectTypes: ['controls_repeat'],
    regenMustInclude: ['for count in range(int(n)):\n'],
  },
  {
    // steamicc/interfaces#156: the PWM blocks write a duty cycle in percent
    // through machine.PWM, and their code comes back to the same blocks.
    name: 'pwm-percent-duty-round-trips',
    code: `import machine
import utime

pwm_p10 = machine.PWM(machine.Pin('P10'), freq=100, duty_u16=0)

pwm_p10.freq(int(1000))
pwm_p10.duty_u16(32768)
for niveau in range(0, 101, 10):
    pwm_p10.duty_u16(int(min(max(niveau, 0), 100) * 65535 / 100))
    utime.sleep_ms(30)
pwm_p10.duty_u16(0)
`,
    expectTypes: ['io_setPwm', 'io_writePwm', 'io_stopPwm'],
    regenMustInclude: ["pwm_p10 = machine.PWM(machine.Pin('P10'), freq=100, duty_u16=0)\n",
      'pwm_p10.freq(int(1000))\npwm_p10.duty_u16(32768)\n',
      '    pwm_p10.duty_u16(int(min(max(niveau, 0), 100) * 65535 / 100))\n',
      'pwm_p10.duty_u16(0)\n'],
    regenMustExclude: ['pyb', 'pulse_width'],
  },
  {
    // The servo block has its own machine.PWM at 50 Hz (servo_p10), apart from
    // the 100 Hz one of the PWM blocks: both come back as their blocks.
    name: 'servo-angle-round-trips-next-to-a-pwm-block',
    code: `import machine
import utime

servo_p10 = machine.PWM(machine.Pin('P10'), freq=50, duty_u16=0)

pwm_p7 = machine.PWM(machine.Pin('P7'), freq=100, duty_u16=0)
pwm_p7.freq(int(440))
pwm_p7.duty_u16(32768)
for angle in range(-90, 91, 10):
    servo_p10.duty_u16(int((1550 + min(max(angle, -90), 90) * 950 / 90) * 65535 / 20000))
    utime.sleep(0.3)
servo_p10.duty_u16(int((1550 + min(max(0, -90), 90) * 950 / 90) * 65535 / 20000))
`,
    expectTypes: ['actuators_setServoAngle', 'io_setPwm'],
    countTypes: {actuators_setServoAngle: 2},
    regenMustInclude: ["servo_p10 = machine.PWM(machine.Pin('P10'), freq=50, duty_u16=0)\n",
      "pwm_p7 = machine.PWM(machine.Pin('P7'), freq=100, duty_u16=0)\n",
      '    servo_p10.duty_u16(int((1550 + min(max(angle, -90), 90) * 950 / 90) * 65535 / 20000))\n'],
    regenMustExclude: ['pyb', 'setServoAngle'],
  },
  {
    // The analog input and the PWM output of `machine`, as the examples of the library write them.
    name: 'machine-adc-and-pwm-of-any-name',
    code: `from time import sleep_ms
from machine import ADC, PWM, Pin

potentiometre = ADC(Pin('P3'))
led = PWM(Pin('P10'), freq=1000, duty_u16=0)

try:
    while True:
        valeur = potentiometre.read_u16()
        led.duty_u16(valeur)
        sleep_ms(20)
finally:
    led.duty_u16(0)
`,
    expectTypes: ['io_steami_readAnalog16', 'io_steami_writePwm16'],
    countTypes: {io_steami_readAnalog16: 1, io_steami_writePwm16: 2, untranslatable_block: 0},
    regenMustInclude: ["adc_p3 = ADC(Pin('P3'))\n", "pwm_p10_1000hz = PWM(Pin('P10'), freq=1000, duty_u16=0)\n",
      'valeur = adc_p3.read_u16()\n', 'pwm_p10_1000hz.duty_u16(valeur)\n', 'pwm_p10_1000hz.duty_u16(0)\n'],
    regenMustExclude: ['potentiometre', 'led'],
  },
  {
    // the value is the direct argument of a print
    name: 'machine-adc-printed',
    code: `from machine import ADC, Pin

capteur = ADC(Pin('P3'))
print(capteur.read_u16())
print('valeur', capteur.read_u16())
`,
    expectTypes: ['io_steami_readAnalog16', 'communication_serialWrite', 'print_with_separator'],
    countTypes: {io_steami_readAnalog16: 2},
    allowGeneric: false,
    regenMustInclude: ["adc_p3 = ADC(Pin('P3'))\n", 'print(str(adc_p3.read_u16()))\n', "print('valeur', adc_p3.read_u16())\n"],
  },
  {
    name: 'machine-adc-and-pwm-round-trip',
    code: `from machine import ADC
from machine import PWM
from machine import Pin

adc_p2 = ADC(Pin('P2'))
pwm_p7_440hz = PWM(Pin('P7'), freq=440, duty_u16=0)

pwm_p7_440hz.duty_u16(adc_p2.read_u16() // 2)
`,
    expectTypes: ['io_steami_readAnalog16', 'io_steami_writePwm16'],
    regenMustInclude: ["adc_p2 = ADC(Pin('P2'))\n", "pwm_p7_440hz = PWM(Pin('P7'), freq=440, duty_u16=0)\n", 'pwm_p7_440hz.duty_u16(adc_p2.read_u16() // 2)\n'],
  },
  {
    name: 'machine-adc-beside-a-pin-block-keeps-the-import-once',
    code: `from machine import ADC, Pin
led = Pin('P0', Pin.OUT)
capteur = ADC(Pin('P3'))
if capteur.read_u16() > 30000:
    led.on()
`,
    expectTypes: ['io_steami_readAnalog16', 'io_steami_pin', 'io_steami_pinOnOff'],
    countTypes: {untranslatable_block: 0},
    regenMustInclude: ["led = Pin('P0', Pin.OUT)\n", "adc_p3 = ADC(Pin('P3'))\n", 'if adc_p3.read_u16() > 30000:\n'],
  },
  ...[
    ['a-pin-without-an-analog-input', "x = ADC(Pin('P9'))\nprint(x.read_u16())", 'x.read_u16()'],
    ['another-method', "x = ADC(Pin('P3'))\nprint(x.read_u16())\nprint(x.read_uv())", 'x.read_u16()'],
    ['a-pin-given-by-its-name', "x = ADC('P3')\nprint(x.read_u16())", 'x.read_u16()'],
    ['a-pin-with-a-mode', "x = ADC(Pin('P3', Pin.IN))\nprint(x.read_u16())", 'x.read_u16()'],
    ['a-duty-at-the-start', "x = PWM(Pin('P10'), freq=1000, duty_u16=9)\nx.duty_u16(3)", 'x.duty_u16(3)'],
    ['a-computed-frequency', "f = 100\nx = PWM(Pin('P10'), freq=f, duty_u16=0)\nx.duty_u16(3)", 'x.duty_u16(3)'],
    ['a-frequency-that-changes', "x = PWM(Pin('P10'), freq=1000, duty_u16=0)\nx.duty_u16(3)\nx.freq(50)", 'x.duty_u16(3)'],
    ['a-duty-that-is-read', "x = PWM(Pin('P10'), freq=1000, duty_u16=0)\nx.duty_u16(3)\nprint(x.duty_u16())", 'x.duty_u16(3)'],
  ].map(([name, lines, kept]) => ({
    name: `machine-object-stays-code-with-${name}`,
    code: `from machine import ADC, PWM, Pin\n${lines}\n`,
    expectTypes: [],
    allowGeneric: true,
    countTypes: {io_steami_readAnalog16: 0, io_steami_writePwm16: 0},
    regenMustInclude: ['from machine import ', kept],
  })),
  {
    // The servo module of the Jacdac kit B: one object per output, named by the block.
    name: 'jacdac-servo-angle-round-trips',
    code: `from jacdac import Servo
import utime

jacdac_servo_1 = Servo(output=1)
jacdac_servo_2 = Servo(output=2)

for angle in range(0, 181, 30):
    jacdac_servo_1.set_angle(angle)
    utime.sleep(0.5)
jacdac_servo_2.set_angle(90)
`,
    expectTypes: ['actuators_steami_setJacdacServoAngle'],
    countTypes: {actuators_steami_setJacdacServoAngle: 2},
    regenMustInclude: ['from jacdac import Servo\n', 'jacdac_servo_1 = Servo(output=1)\n', 'jacdac_servo_2 = Servo(output=2)\n',
      '    jacdac_servo_1.set_angle(angle)\n', 'jacdac_servo_2.set_angle(90)\n'],
    regenMustExclude: ['machine.PWM'],
  },
  {
    // The program names its servos as it likes: the block writes its own object for the output.
    name: 'jacdac-servo-of-any-name',
    code: `from time import sleep_ms
from jacdac import Servo

servo = Servo(output=1)
barriere = Servo(output=2)


def aller_a(angle):
    servo.set_angle(angle)
    sleep_ms(300)


aller_a(0)
barriere.set_angle(180 - 30)
`,
    expectTypes: ['actuators_steami_setJacdacServoAngle'],
    countTypes: {actuators_steami_setJacdacServoAngle: 2, untranslatable_block: 0},
    regenMustInclude: ['from jacdac import Servo\n', 'jacdac_servo_1 = Servo(output=1)\n', 'jacdac_servo_2 = Servo(output=2)\n',
      '    jacdac_servo_1.set_angle(angle)\n', 'jacdac_servo_2.set_angle(180 - 30)\n'],
    regenMustExclude: ['barriere', 'servo = '],
  },
  {
    name: 'jacdac-servo-without-output-is-output-1',
    code: `from jacdac import EnvSensor, Servo
air = EnvSensor()
aiguille = Servo()
aiguille.set_angle(int(air.temperature()))
`,
    expectTypes: ['actuators_steami_setJacdacServoAngle'],
    allowGeneric: true,
    regenMustInclude: ['from jacdac import EnvSensor\n', 'from jacdac import Servo\n', 'jacdac_servo_1 = Servo(output=1)\n', 'jacdac_servo_1.set_angle('],
    regenMustExclude: ['aiguille'],
  },
  {
    name: 'jacdac-servo-never-turned-is-kept',
    code: `from jacdac import Servo
servo = Servo(output=1)
repos = Servo(output=2)
servo.set_angle(90)
`,
    expectTypes: ['actuators_steami_setJacdacServoAngle'],
    allowGeneric: true,
    regenMustInclude: ['jacdac_servo_1.set_angle(90)\n', 'repos = Servo(output=2)\n'],
  },
  ...[
    ['a-computed-output', 'servo = Servo(output=n)\nservo.set_angle(90)'],
    ['an-output-without-a-block', 'servo = Servo(output=3)\nservo.set_angle(90)'],
    ['another-module-number', 'servo = Servo(1, output=1)\nservo.set_angle(90)'],
    ['another-method', 'servo = Servo(output=1)\nservo.set_angle(90)\nservo.set_enabled(False)'],
    ['an-object-given-to-a-function', 'servo = Servo(output=1)\nservo.set_angle(90)\ntourner(servo)'],
    ['two-objects-on-an-output', 'servo = Servo(output=1)\nbras = Servo(output=1)\nservo.set_angle(90)\nbras.set_angle(9)'],
    ['a-name-given-twice', 'servo = Servo(output=1)\nservo.set_angle(90)\nservo = Servo(output=2)\nservo.set_angle(9)'],
    ['an-object-of-a-function', 'def f():\n    servo = Servo(output=1)\n    servo.set_angle(90)\nf()'],
  ].map(([name, lines]) => ({
    name: `jacdac-servo-stays-code-with-${name}`,
    code: `from jacdac import Servo\nn = 1\n${lines}\n`,
    expectTypes: ['call_expression'],
    allowGeneric: true,
    countTypes: {actuators_steami_setJacdacServoAngle: 0},
    regenMustInclude: ['from jacdac import Servo\n', 'servo.set_angle(90)\n'],
    regenMustExclude: ['jacdac_servo_'],
  })),
  {
    // steamicc/interfaces#153: value() draws str(x) and x alike unless x is a
    // float out of range ('nan' against '--'): the text conversion of a call
    // stays, as it does for a name.
    name: 'value-keeps-the-text-conversion-of-a-call',
    code: `from steami import Microphone, Screen
s = Screen()
m = Microphone()
db = m.read()
s.value(str(round(db)), unit='dB')
s.value(str(m.read()), unit='dB')
s.value(str(db), unit='dB')
s.value(round(db), unit='dB')
print(str(round(db)))
`,
    expectTypes: ['display_steami_showValue', 'variables_force_type', 'math_round'],
    countTypes: {variables_force_type: 3},
    regenMustInclude: ["steami_screen.value(str(round(db)), unit='dB')\n",
      "steami_screen.value(str(steami_microphone.read()), unit='dB')\n",
      "steami_screen.value(str(db), unit='dB')\n", "steami_screen.value(round(db), unit='dB')\n",
      'print(str(round(db)))\n'],
  },
  {
    // The old pyb form wrote timer ticks: it is not the percent block.
    name: 'pwm-pyb-pulse-width-is-not-the-percent-block',
    code: `import pyb
p10 = pyb.Pin('P10', pyb.Pin.OUT_PP)
tim_p10 = pyb.Timer(16, freq=100)
pwm_p10 = tim_p10.channel(1, pyb.Timer.PWM, pin=p10)
pwm_p10.pulse_width(int(128))
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['io_writePwm'],
    regenMustInclude: ['pulse_width(int(128))'],
  },
  {
    // steamicc/interfaces#157: the board report and the configuration zone.
    name: 'board-report-revision-and-origin-blocks',
    code: `from steami import Steami
Steami.print_info()
r = Steami.revision()
o = Steami.origin()
print(str(r) + ' ' + o)
`,
    expectTypes: ['io_steami_printInfo', 'io_steami_getBoardInfo', 'io_steami_getBoardInfo'],
    regenMustInclude: ['from steami import Steami\n', 'Steami.print_info()\n', 'r = Steami.revision()\n',
      'o = Steami.origin()\n'],
  },
  {
    // The configuration zone: the board name (read, written) and the calibrations it keeps. Each block calls a helper
    // function of FUNCTIONS_STEAMI that is in the program; it comes back with the helpers.
    name: 'board-config-name-and-calibration-blocks',
    code: BOARD_CONFIG_PROGRAM,
    expectTypes: ['io_steami_getBoardInfo', 'io_steami_setBoardName', 'sensors_steami_isCalibrationStored'],
    countTypes: {io_steami_getBoardInfo: 2, io_steami_setBoardName: 1, sensors_steami_isCalibrationStored: 2},
    fieldsMustInclude: ['sensors_steami_isCalibrationStored.SENSOR=magnetometer', 'sensors_steami_isCalibrationStored.SENSOR=microphone'],
    regenMustInclude: ['def steami_board_name():\n', 'def steami_set_board_name(name):\n',
      'def steami_calibration_stored(sensor):\n', "if steami_board_name() == '':\n",
      "    steami_set_board_name('STeaMi-1')\n", "steami_calibration_stored('magnetometer')",
      "steami_calibration_stored('microphone')", 'config.load_strict()\n', 'config.save()\n'],
  },
  {
    // Every calibration of the menu, with the helper functions of the blocks only called: the blocks put them back.
    name: 'calibration-stored-every-sensor',
    code: `from steami import Steami
print(str(steami_calibration_stored('magnetometer')))
print(str(steami_calibration_stored('accelerometer')))
print(str(steami_calibration_stored('microphone')))
print(str(steami_calibration_stored('bme280')))
print(str(steami_calibration_stored('wsen_hids')))
print(str(steami_calibration_stored('wsen_pads')))
`,
    expectTypes: ['sensors_steami_isCalibrationStored'],
    countTypes: {sensors_steami_isCalibrationStored: 6},
    fieldsMustInclude: ['magnetometer', 'accelerometer', 'microphone', 'bme280', 'wsen_hids', 'wsen_pads']
      .map(k => 'sensors_steami_isCalibrationStored.SENSOR=' + k),
    regenMustInclude: ['def steami_calibration_stored(sensor):\n', "bool(config.get_temperature_calibration(sensor))",
      "steami_calibration_stored('wsen_pads')"],
  },
  {
    // The Bluetooth thermometer: the factory runs once before the program, the block updates the value in the loop.
    name: 'ble-thermometer-block',
    code: BLE_THERMOMETER_PROGRAM,
    expectTypes: ['communication_steami_bleSendTemperature', 'sensors_steami_getHumidityData'],
    countTypes: {communication_steami_bleSendTemperature: 1},
    regenMustInclude: ['import bluetooth\n', 'def steami_ble_thermometer():\n',
      'bluetooth.UUID(6170)', 'bluetooth.UUID(10862)', 'steami_ble_publish = steami_ble_thermometer()\n',
      'steami_ble_publish(steami_temperature.read())\n'],
    regenMustExclude: ['aioble', 'asyncio'],
  },
  {
    // The thermometer with a computed value and with its helper only called.
    name: 'ble-thermometer-computed-value',
    code: `import bluetooth
import utime
mesure = 20
while True:
    steami_ble_publish(mesure + 1.5)
    utime.sleep_ms(500)
`,
    expectTypes: ['communication_steami_bleSendTemperature'],
    regenMustInclude: ['steami_ble_publish(mesure + 1.5)\n', 'def steami_ble_thermometer():\n',
      'steami_ble_publish = steami_ble_thermometer()\n'],
  },
  {
    // The 8 radio message blocks, shaped like the micro:bit ones: the helper of the three "if received" blocks and the
    // registrations of their kinds come back with the blocks.
    name: 'radio-message-blocks',
    code: RADIO_MESSAGES_PROGRAM,
    expectTypes: ['communication_steami_radioConfig', 'communication_steami_radioSendString',
      'communication_steami_radioSendNumber', 'communication_steami_radioSendValue',
      'communication_steami_onRadioDataReceived', 'communication_steami_onRadioNumberReceived',
      'communication_steami_onRadioValueReceived', 'communication_steami_radioShowActivity'],
    countTypes: {communication_steami_radioConfig: 1, communication_steami_radioSendString: 2,
      communication_steami_radioSendNumber: 1, communication_steami_radioSendValue: 1,
      communication_steami_onRadioDataReceived: 1, communication_steami_onRadioNumberReceived: 1,
      communication_steami_onRadioValueReceived: 1, communication_steami_radioShowActivity: 1},
    regenMustInclude: ['def steami_radio_take(want):\n', 'steami_radio_asked.append(0)\n', 'steami_radio_asked.append(1)\n',
      'steami_radio_asked.append(2)\n', 'steami_radio.set_group(3)\n', "steami_radio.send('salut')\n",
      'steami_radio.send(str(n))\n', "steami_radio.send_value('', n)\n", "steami_radio.send_value('compteur', n)\n",
      'steami_radio.show_activity(steami_screen)\n', '    stringData = steami_radio_take(0)\n    if stringData != None:\n',
      '    numberData = steami_radio_take(1)\n    if numberData != None:\n',
      '    name, value = steami_radio_take(2)\n    if name != None:\n'],
  },
  {
    // The client of the kit's chapter 4: group 1, button A asks for the balance, the answer is shown.
    name: 'radio-kit-ch04-client',
    code: KIT_CH04_CLIENT_PROGRAM,
    expectTypes: ['communication_steami_radioConfig', 'communication_steami_radioSendValue',
      'communication_steami_onRadioValueReceived', 'io_steami_getButtonState'],
    countTypes: {communication_steami_onRadioValueReceived: 1, communication_steami_radioSendValue: 1},
    regenMustInclude: ['steami_radio.set_group(1)\n', "steami_radio.send_value('demande_solde', 1025)\n",
      'steami_radio_asked.append(2)\n', "if name == 'reponse_solde':\n", 'steami_screen.title(str(value))\n'],
    regenMustExclude: ['steami_radio_asked.append(0)', 'steami_radio_asked.append(1)'],
  },
  {
    // The attacker of the kit's chapter 11: a calculation text that carries a second line, sent to the group 1. The text
    // holds apostrophes and a line break, which the blocks write as a Python text (not as raw code).
    name: 'radio-kit-ch11-attacker',
    code: KIT_CH11_ATTACKER_PROGRAM,
    expectTypes: ['communication_steami_radioConfig', 'communication_steami_radioSendValue', 'variables_set'],
    regenMustInclude: ['steami_radio.set_group(1)\n', "steami_radio.send_value('CALCUL', calcul)\n",
      String.raw`calcul = "1+1\nsteami_screen.face('skull')"` + '\n'],
    fieldsMustInclude: ["text.TEXT=1+1\nsteami_screen.face('skull')"],
  },
  {
    // The chapter 13 of the kit: ciphers in both sockets of the value block and in the text block. They are read by the
    // hand-written translations of the send blocks (a learned translation left the call generic: interfaces#226).
    name: 'radio-kit-ch13-ciphers-in-the-send-blocks',
    code: KIT_CH13_PROGRAM,
    expectTypes: ['communication_steami_radioConfig', 'communication_steami_radioSendValue',
      'communication_steami_radioSendString', 'math_RSA_cipher_message'],
    countTypes: {communication_steami_radioSendValue: 2, communication_steami_radioSendString: 1,
      math_RSA_cipher_message: 4},
    regenMustInclude: ["steami_radio.send_value(math_RSA_cipher_message('MDP_SET', cle_serveur), math_RSA_cipher_message(mdp, cle_serveur))\n",
      'steami_radio.send(math_RSA_cipher_message(mdp, cle_serveur))\n', "steami_radio.send_value('CLE', str(cle_serveur))\n"],
    regenMustExclude: ['untranslatable'],
  },
  {
    // A text in the number block would not fit its socket: a name left empty with a text value stays a value block.
    name: 'radio-send-value-with-an-empty-name-and-a-text',
    code: `from steami import Radio
steami_radio = Radio()
steami_radio.set_group(1)
steami_radio.send_value('', 'abc')
steami_radio.send_value('', 3)
`,
    expectTypes: ['communication_steami_radioSendValue', 'communication_steami_radioSendNumber'],
    countTypes: {communication_steami_radioSendValue: 1, communication_steami_radioSendNumber: 1},
    regenMustInclude: ["steami_radio.send_value('', 'abc')\n", "steami_radio.send_value('', 3)\n"],
  },
  {
    // RSA with 8-bit primes, a message enciphered character by character, deciphered, and a key received as a text.
    name: 'rsa-kit-program',
    code: KIT_RSA_PROGRAM,
    expectTypes: ['math_RSA_generate_keys', 'math_RSA_cipher_message', 'math_RSA_decipher_message',
      'text_steami_getKeyFromText'],
    countTypes: {math_RSA_generate_keys: 1, math_RSA_cipher_message: 2, math_RSA_decipher_message: 2,
      text_steami_getKeyFromText: 1},
    regenMustInclude: ['from steami import key_from_text\n', 'def math_RSA_generate_keys(bits):\n',
      'math_RSA_generate_keys(8)', 'math_RSA_cipher_message(', 'math_RSA_decipher_message(', 'key_from_text('],
    // The modular power helper is written once for the two blocks that use it.
    regenMustMatch: [String.raw`^(?![\s\S]*def math_mod_pow[\s\S]*def math_mod_pow)[\s\S]*def math_mod_pow`],
  },
  {
    // steamicc/interfaces#230: the Caesar blocks come back from their Python, in both modes, whatever the text and shift.
    name: 'caesar-cipher-block-encode',
    code: CAESAR_CIPHER_HELPER + `
print(caesar_cipher('Bonjour', 3, 'ENCODE'))
`,
    expectTypes: ['text_caesar_cipher'],
    countTypes: {text_caesar_cipher: 1},
    regenMustInclude: ["print(caesar_cipher('Bonjour', 3, 'ENCODE'))\n", 'def caesar_cipher(text, shift, mode):\n'],
    regenMustExclude: ['untranslatable'],
    fieldsMustInclude: ['text_caesar_cipher.MODE=ENCODE'],
  },
  {
    name: 'caesar-cipher-block-decode-with-variables',
    code: CAESAR_CIPHER_HELPER + `
message = 'Ere'
decalage = 3
print(caesar_cipher(message, decalage, 'DECODE'))
`,
    expectTypes: ['text_caesar_cipher'],
    countTypes: {text_caesar_cipher: 1},
    regenMustInclude: ["print(caesar_cipher(message, decalage, 'DECODE'))\n"],
    regenMustExclude: ['untranslatable'],
    fieldsMustInclude: ['text_caesar_cipher.MODE=DECODE'],
  },
  {
    // The brute force block calls the cipher: both helpers are written, in the order of the generator.
    name: 'caesar-brute-force-block',
    code: CAESAR_CIPHER_HELPER + `
` + CAESAR_BRUTE_FORCE_HELPER + `
resultats = caesar_cipher_brute_force('Ere')
`,
    expectTypes: ['text_caesar_cipher_brute_force'],
    countTypes: {text_caesar_cipher_brute_force: 1},
    regenMustInclude: ["resultats = caesar_cipher_brute_force('Ere')\n", 'def caesar_cipher_brute_force(text):\n'],
    regenMustExclude: ['untranslatable'],
  },
  {
    // A caesar_cipher function of the program that is not the helper of the block stays the program's own function.
    name: 'caesar-cipher-function-of-the-program-stays-code',
    code: `def caesar_cipher(text, shift, mode):
    return text

print(caesar_cipher('abc', 1, 'ENCODE'))
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['text_caesar_cipher'],
  },
  {
    name: 'caesar-kit-ch06-client',
    code: KIT_CH06_CLIENT_PROGRAM,
    expectTypes: ['text_caesar_cipher', 'communication_steami_radioSendValue'],
    countTypes: {text_caesar_cipher: 4},
    regenMustInclude: ["steami_radio.send_value(caesar_cipher('demande_solde', 3, 'ENCODE'), caesar_cipher(identifiant, 3, 'ENCODE'))\n",
      "if caesar_cipher(name, 3, 'DECODE') == 'reponse_solde':\n"],
    regenMustExclude: ['untranslatable'],
    regenMustMatch: [String.raw`^(?![\s\S]*def caesar_cipher[\s\S]*def caesar_cipher)[\s\S]*def caesar_cipher`],
  },
  {
    name: 'caesar-kit-ch06-server',
    code: KIT_CH06_SERVER_PROGRAM,
    expectTypes: ['text_caesar_cipher', 'communication_steami_radioSendValue'],
    countTypes: {text_caesar_cipher: 6},
    regenMustInclude: ["index_solde = identifiants.index(caesar_cipher(value, 3, 'DECODE'))\n"],
    regenMustExclude: ['untranslatable'],
  },
  {
    // steamicc/interfaces#231: the servo of the safe comes back as its block next to a function of the program and the
    // radio helper (py2vitta used to move the functions above the servo object).
    name: 'servo-kit-ch07-safe',
    code: KIT_CH07_SAFE_PROGRAM,
    expectTypes: ['actuators_setServoAngle', 'communication_steami_onRadioDataReceived', 'procedures_defnoreturn'],
    countTypes: {actuators_setServoAngle: 2},
    regenMustInclude: ["servo_p10 = machine.PWM(machine.Pin('P10'), freq=50, duty_u16=0)\n\ndef steami_radio_take(want):\n"],
    regenMustExclude: ['untranslatable'],
  },
  {
    name: 'servo-kit-ch09-safe',
    code: KIT_CH09_SAFE_PROGRAM,
    expectTypes: ['actuators_setServoAngle', 'communication_steami_onRadioDataReceived'],
    countTypes: {actuators_setServoAngle: 2},
    regenMustExclude: ['untranslatable'],
  },
  {
    name: 'servo-kit-ch09-safe-start',
    code: KIT_CH09_SAFE_START_PROGRAM,
    expectTypes: ['actuators_setServoAngle', 'communication_steami_onRadioDataReceived'],
    countTypes: {actuators_setServoAngle: 2},
    regenMustExclude: ['untranslatable'],
  },
  {
    // steamicc/interfaces#231: ord(c), the code of a character, is a block of the text category.
    name: 'ord-block',
    code: `lettre = 'A'
print(ord(lettre) + ord('b'))
`,
    expectTypes: ['text_steami_getCharacterCode'],
    countTypes: {text_steami_getCharacterCode: 2},
    regenMustInclude: ["print(str(ord(lettre) + ord('b')))\n"],
    regenMustExclude: ['untranslatable'],
  },
  {
    // An ord of the program (a function, or a name given another value) is not the block.
    name: 'ord-function-of-the-program-stays-code',
    code: `def ord(c):
    return 1

print(ord('a'))
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['text_steami_getCharacterCode'],
  },
  {
    name: 'ord-with-two-arguments-stays-code',
    code: `print(ord('a', 'b'))
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['text_steami_getCharacterCode'],
  },
  {
    // steamicc/interfaces#257: a body holding only a comment needs its pass, and a named error stays named.
    name: 'except-keeps-its-pass-and-its-error',
    code: String.raw`import asyncio
n = 0
try:
    n = 1
except OSError:
    pass  # rien
try:
    n = 2
except asyncio.TimeoutError:
    n = 3
if n:
    pass  # rien
try:
    n = 4
except OSError:
    pass
except:
    n = 5
`,
    expectTypes: ['exception_try'],
    allowGeneric: true,
    regenMustInclude: [
      String.raw`except OSError:
    pass  # rien
`,
      String.raw`except asyncio.TimeoutError:`,
      String.raw`if n:
    pass  # rien
`,
      String.raw`except OSError:
    pass
except:
    n = 5
`,
    ],
  },
  {
    name: 'ord-kit-ch09-transmitter',
    code: KIT_CH09_TRANSMITTER_PROGRAM,
    expectTypes: ['text_steami_getCharacterCode', 'procedures_defreturn'],
    countTypes: {text_steami_getCharacterCode: 1},
    regenMustInclude: ["        h = h + ord(c)\n"],
    regenMustExclude: ['untranslatable'],
  },
  {
    // steamicc/interfaces#224: the radio activity block generates the screen init, which the learned translation
    // used to ignore: the screen blocks next to it stayed code.
    name: 'radio-activity-keeps-screen-blocks',
    code: `from steami import Radio
from steami import Screen

steami_screen = Screen()
steami_screen.begin()
steami_radio = Radio()

steami_radio.set_group(1)
steami_screen.clear()
steami_screen.title('Client')
steami_screen.show()
steami_radio.show_activity(steami_screen)
`,
    expectTypes: ['communication_steami_radioShowActivity', 'display_steami_clearOledScreen', 'display_steami_showTitle',
      'display_steami_refreshScreen'],
    forbiddenTypes: ['untranslatable_block', 'call_expression', 'call_expression_editable_return'],
    regenMustInclude: ["steami_screen.title('Client')\n", 'steami_radio.show_activity(steami_screen)\n'],
  },
  {
    // The kit program with its activity icon: the screen blocks stay blocks (steamicc/interfaces#224).
    name: 'radio-activity-kit-ch04-client-full',
    code: KIT_CH04_CLIENT_FULL_PROGRAM,
    expectTypes: ['communication_steami_radioShowActivity', 'display_steami_clearOledScreen', 'display_steami_showTitle',
      'display_steami_refreshScreen'],
    forbiddenTypes: ['untranslatable_block', 'call_expression', 'call_expression_editable_return'],
  },
  {
    // The kit program with its activity icon: the screen blocks stay blocks (steamicc/interfaces#224).
    name: 'radio-activity-kit-ch04-server',
    code: KIT_CH04_SERVER_PROGRAM,
    expectTypes: ['communication_steami_radioShowActivity', 'display_steami_clearOledScreen', 'display_steami_showTitle',
      'display_steami_refreshScreen'],
    forbiddenTypes: ['untranslatable_block', 'call_expression', 'call_expression_editable_return'],
  },
  {
    // The kit program with its activity icon: the screen blocks stay blocks (steamicc/interfaces#224).
    name: 'radio-activity-kit-ch10-client',
    code: KIT_CH10_CLIENT_PROGRAM,
    expectTypes: ['communication_steami_radioShowActivity', 'display_steami_clearOledScreen', 'display_steami_showTitle',
      'display_steami_refreshScreen'],
    forbiddenTypes: ['untranslatable_block', 'call_expression', 'call_expression_editable_return'],
    // One screen and one radio, each created and begun once, as the program wrote them.
    regenMustInclude: ['steami_radio.show_activity(steami_screen)\n'],
    regenMustMatch: [String.raw`^(?![\s\S]*steami_screen = Screen\(\)[\s\S]*steami_screen = Screen\(\))[\s\S]*steami_screen = Screen\(\)`,
      String.raw`^(?![\s\S]*steami_radio = Radio\(\)[\s\S]*steami_radio = Radio\(\))[\s\S]*steami_radio = Radio\(\)`,
      String.raw`^(?![\s\S]*steami_screen\.begin\(\)[\s\S]*steami_screen\.begin\(\))[\s\S]*steami_screen\.begin\(\)`],
  },
  {
    // The kit program with its activity icon: the screen blocks stay blocks (steamicc/interfaces#224).
    name: 'radio-activity-kit-ch10-server',
    code: KIT_CH10_SERVER_PROGRAM,
    expectTypes: ['communication_steami_radioShowActivity', 'display_steami_clearOledScreen', 'display_steami_showTitle',
      'display_steami_refreshScreen'],
    forbiddenTypes: ['untranslatable_block', 'call_expression', 'call_expression_editable_return'],
  },
  {
    // steamicc/interfaces#224: the screen blocks that take values, a text, a shape or a face next to the activity block.
    name: 'radio-activity-next-to-every-screen-block',
    code: `from steami import Radio
from steami import Screen

steami_screen = Screen()
steami_screen.begin()
steami_radio = Radio()
steami_radio.set_group(1)
steami_screen.clear()
steami_screen.value(5, unit='')
steami_screen.text('a', at='CENTER')
steami_screen.circle(steami_screen.u(64), steami_screen.u(64), steami_screen.u(40))
steami_screen.face('happy', compact=False)
steami_screen.show()
steami_radio.show_activity(steami_screen)
`,
    expectTypes: ['communication_steami_radioShowActivity', 'display_steami_clearOledScreen', 'display_steami_showValue',
      'display_steami_addTextAt', 'display_steami_drawCircle', 'display_steami_showFace', 'display_steami_refreshScreen'],
    forbiddenTypes: ['untranslatable_block', 'call_expression', 'call_expression_editable_return'],
    regenMustInclude: ["steami_screen.value(5, unit='')\n", "steami_screen.face('happy', compact=False)\n"],
  },
  {
    // The radio and the screen can have any name (steamicc/interfaces#432).
    name: 'radio-activity-any-name',
    code: `from steami import Radio, Screen, tone
GROUPE = 4
ecran = Screen()
ecran.begin()
radio = Radio()
radio.set_group(GROUPE)
radio.show_activity(ecran)
while True:
    ecran.clear()
    ecran.title('Client')
    ecran.show()
    radio.send('ok')
`,
    expectTypes: ['communication_steami_radioShowActivity', 'communication_steami_radioConfig', 'display_steami_showTitle'],
    regenMustInclude: ['steami_radio.set_group(GROUPE)\n', 'steami_radio.show_activity(steami_screen)\n', "    steami_radio.send('ok')\n"],
    regenMustExclude: ['radio = steami_radio', 'ecran'],
  },
  {
    // steamicc/interfaces#228: Screen.scroll(text) is the « faire défiler le texte » block, a delay or a colour keep the call as code.
    name: 'scroll-text-block',
    code: `from steami import Screen

steami_screen = Screen()
steami_screen.begin()
n = 0
steami_screen.scroll('Bonjour !')
steami_screen.scroll(str(n))
steami_screen.scroll(text='a')
steami_screen.show()
`,
    expectTypes: ['display_steami_scrollText', 'display_steami_refreshScreen'],
    countTypes: {display_steami_scrollText: 3},
    forbiddenTypes: ['untranslatable_block', 'call_expression', 'call_expression_editable_return'],
    regenMustInclude: ["steami_screen.scroll('Bonjour !')\n", 'steami_screen.scroll(str(n))\n', "steami_screen.scroll('a')\n"],
  },
  {
    // A delay given by position has no input (delay_ms= has one).
    name: 'scroll-text-with-a-positional-delay-stays-code',
    code: `from steami import Screen

steami_screen = Screen()
steami_screen.begin()
steami_screen.scroll('a', 40)
`,
    allowGeneric: true,
    expectTypes: [],
    forbiddenTypes: ['display_steami_scrollText'],
    regenMustInclude: ["steami_screen.scroll('a', 40)\n"],
  },
  {
    // The beta block has a delay and a colour input.
    name: 'scroll-text-with-a-delay-and-a-colour-fills-the-inputs',
    code: `from steami import Screen

steami_screen = Screen()
steami_screen.begin()
steami_screen.scroll('b', delay_ms=40, color=(255, 0, 0))
`,
    expectTypes: ['display_steami_scrollText', 'display_steami_getColorRGB'],
    regenMustInclude: ["steami_screen.scroll('b', delay_ms=40, color=(255, 0, 0))"],
  },
  {
    // The radio is used by code that stays raw: its init does not come back as `steami_radio = steami_radio`, nor twice.
    name: 'radio-activity-with-raw-radio-code',
    code: `from steami import Radio
from steami import Screen

steami_screen = Screen()
steami_screen.begin()
steami_radio = Radio()
steami_radio.mystery(1)
steami_screen.title('x')
steami_radio.show_activity(steami_screen)
`,
    allowGeneric: true,
    expectTypes: ['communication_steami_radioShowActivity', 'display_steami_showTitle'],
    regenMustInclude: ['steami_radio = Radio()\n', 'steami_radio.mystery(1)\n'],
    regenMustExclude: ['steami_radio = steami_radio'],
    regenMustMatch: [String.raw`^(?![\s\S]*steami_radio = Radio\(\)[\s\S]*steami_radio = Radio\(\))[\s\S]*steami_radio = Radio\(\)`],
  },
  {
    // Two Radio() constructors: the radio is no valid instance, the name steami_radio still gives the block; the other one stays code.
    name: 'radio-activity-two-radio-constructors',
    code: `from steami import Radio
from steami import Screen

steami_screen = Screen()
steami_screen.begin()
steami_radio = Radio()
steami_radio.set_group(1)
steami_radio2 = Radio()
steami_screen.title('x')
steami_radio.show_activity(steami_screen)
`,
    allowGeneric: true,
    expectTypes: ['communication_steami_radioShowActivity', 'display_steami_showTitle'],
    genericMustInclude: ['untranslatable_block: steami_radio2 = Radio()'],
    regenMustInclude: ['steami_radio2 = Radio()\n', 'steami_radio.show_activity(steami_screen)\n'],
  },
  {
    // steami_radio without any init (a NameError in the program): the block writes its own init.
    name: 'radio-activity-no-radio-init',
    code: `from steami import Radio
from steami import Screen

steami_screen = Screen()
steami_screen.begin()
steami_screen.title('x')
steami_radio.show_activity(steami_screen)
`,
    expectTypes: ['communication_steami_radioShowActivity', 'display_steami_showTitle'],
    regenMustInclude: ['steami_radio = Radio()\n', 'steami_radio.show_activity(steami_screen)\n'],
  },
  {
    // An object that is not a radio: the call is not the activity block.
    name: 'radio-activity-of-another-object',
    code: `from steami import Screen

class Poste:
    def show_activity(self, ecran):
        pass

steami_screen = Screen()
steami_screen.begin()
radio = Poste()
steami_screen.title('x')
radio.show_activity(steami_screen)
`,
    allowGeneric: true,
    expectTypes: [],
    forbiddenTypes: ['communication_steami_radioShowActivity'],
    regenMustInclude: ['radio.show_activity(steami_screen)\n'],
  },
  {
    // An argument that is not the screen: the call stays code.
    name: 'radio-activity-not-a-screen-argument',
    code: `from steami import Radio
from steami import Screen

steami_screen = Screen()
steami_screen.begin()
steami_radio = Radio()
steami_radio.set_group(1)
steami_screen.title('x')
steami_radio.show_activity(5)
`,
    allowGeneric: true,
    expectTypes: [],
    forbiddenTypes: ['communication_steami_radioShowActivity'],
    genericMustInclude: ['call_expression: steami_radio'],
    regenMustInclude: ['steami_radio.show_activity(5)\n'],
  },
  {
    // The state of the block is a literal: a second argument that is not one keeps the call as code.
    name: 'radio-activity-two-arguments',
    code: `from steami import Radio
from steami import Screen

steami_screen = Screen()
steami_screen.begin()
steami_radio = Radio()
steami_radio.set_group(1)
steami_screen.title('x')
steami_radio.show_activity(steami_screen, actif)
`,
    allowGeneric: true,
    expectTypes: [],
    forbiddenTypes: ['communication_steami_radioShowActivity'],
    genericMustInclude: ['call_expression: steami_radio'],
    regenMustInclude: ['steami_radio.show_activity(steami_screen, actif)\n'],
  },
  {
    // The statement form waits for any button: the block that only waits, the import and Buttons() stay.
    name: 'wait-for-press-statement-round-trips',
    code: `from steami import Buttons

steami_buttons = Buttons()
steami_buttons.wait_for_press()
print('x')
`,
    expectTypes: ['io_steami_waitForPress'],
    forbiddenTypes: ['io_steami_waitForButton'],
    regenMustInclude: ['from steami import Buttons\n', 'steami_buttons = Buttons()\n', 'steami_buttons.wait_for_press()\n'],
    regenMustExclude: ['steami_buttons = steami_buttons'],
  },
  {
    // was_pressed() alone on its line: the answer is ignored, only to forget a press (io_steami_forgetPress)
    name: 'was-pressed-alone-forgets-the-press',
    code: `from steami import Buttons
boutons = Buttons()
boutons.was_pressed('A')
while True:
    boutons.was_pressed('MENU')  # oublie
    if boutons.was_pressed('A'):
        print('a')
`,
    expectTypes: ['io_steami_forgetPress', 'io_steami_getButtonState'],
    countTypes: {io_steami_forgetPress: 2, io_steami_getButtonState: 1},
    allowGeneric: false,
    regenMustInclude: ["steami_buttons.was_pressed('A')\n", "    steami_buttons.was_pressed('MENU')  # oublie\n", "if steami_buttons.was_pressed('A'):\n"],
  },
  {
    // The drawings without a colour keep their Python: only a show() that follows is taken over by the block that shows.
    name: 'several-texts-then-one-show-gain-no-show',
    code: `from steami import Screen

steami_screen = Screen()
steami_screen.begin()
steami_screen.text('a', at=(steami_screen.u(10), steami_screen.u(20)))
steami_screen.text('b', at=(steami_screen.u(10), steami_screen.u(40)))
steami_screen.show()
`,
    expectTypes: ['display_steami_addColorText', 'display_steami_addOledText'],
    countTypes: {display_steami_addColorText: 1, display_steami_addOledText: 1},
    regenMustInclude: ["text('a', at=(steami_screen.u(10), steami_screen.u(20)))\nsteami_screen.text('b', at=(steami_screen.u(10), steami_screen.u(40)))\nsteami_screen.show()\n"],
    regenMustMatch: ['^(?![\\s\\S]*show\\(\\)[\\s\\S]*show\\(\\))'],
  },
  {
    // Without a refresh block, the drawing gets the show() of the beta (steamicc/interfaces#307).
    name: 'lone-pixel-keeps-its-python-and-gains-the-show-of-the-beta',
    code: `from steami import Screen

steami_screen = Screen()
steami_screen.begin()
steami_screen.pixel(steami_screen.u(5), steami_screen.u(6))
`,
    expectTypes: ['display_steami_setPixelColor'],
    forbiddenTypes: ['display_steami_setOledPixel'],
    regenMustInclude: ['steami_screen.pixel(steami_screen.u(5), steami_screen.u(6))\nsteami_screen.show()\n'],
    regenMustExclude: ['(255, 255, 255) if'],
    regenMustMatch: ['^(?![\\s\\S]*show\\(\\)[\\s\\S]*show\\(\\))'],
  },
  {
    name: 'line-then-show-is-taken-over-by-the-line-block',
    code: `from steami import Screen

steami_screen = Screen()
steami_screen.begin()
steami_screen.line(steami_screen.u(1), steami_screen.u(2), steami_screen.u(3), steami_screen.u(4))
steami_screen.show()
`,
    expectTypes: ['display_steami_drawOledLine'],
    regenMustInclude: ['steami_screen.line(steami_screen.u(1), steami_screen.u(2), steami_screen.u(3), steami_screen.u(4))\nsteami_screen.show()\n'],
  },
  {
    name: 'lone-line-gains-the-show-of-the-beta',
    code: `from steami import Screen

steami_screen = Screen()
steami_screen.begin()
steami_screen.line(steami_screen.u(1), steami_screen.u(2), steami_screen.u(3), steami_screen.u(4))
`,
    expectTypes: ['display_steami_drawLine'],
    regenMustInclude: ['steami_screen.u(4))\nsteami_screen.show()\n'],
    regenMustMatch: ['^(?![\\s\\S]*show\\(\\)[\\s\\S]*show\\(\\))'],
  },
  {
    // The beta block has a state: False hides the activity, True is what the call does without it.
    name: 'radio-activity-hidden-state',
    code: `from steami import Radio
from steami import Screen

steami_screen = Screen()
steami_screen.begin()
steami_radio = Radio()
steami_radio.set_group(1)
steami_screen.title('x')
steami_radio.show_activity(steami_screen, False)
`,
    expectTypes: ['communication_steami_radioShowActivity'],
    regenMustInclude: ['steami_radio.show_activity(steami_screen, False)\n'],
  },
  {
    // The activity call as a value is not a statement: it stays code.
    name: 'radio-activity-in-an-expression',
    code: `from steami import Radio
from steami import Screen

steami_screen = Screen()
steami_screen.begin()
steami_radio = Radio()
steami_radio.set_group(1)
steami_screen.title('x')
x = steami_radio.show_activity(steami_screen)
`,
    allowGeneric: true,
    expectTypes: [],
    forbiddenTypes: ['communication_steami_radioShowActivity'],
    regenMustInclude: ['x = steami_radio.show_activity(steami_screen)\n'],
  },
  {
    name: 'exec-of-a-text',
    code: `exec("steami_screen.face('skull')")
`,
    expectTypes: ['io_steami_exec'],
    regenMustInclude: [`exec("steami_screen.face('skull')")\n`],
  },
  {
    // The text holds apostrophes, quotation marks, a backslash and a line break: it comes back as the same text.
    name: 'exec-of-a-text-with-quotes-and-a-line-break',
    code: String.raw`exec('print(\'a\\n\')\nprint("b")')` + '\n',
    expectTypes: ['io_steami_exec'],
    fieldsMustInclude: ['text.TEXT=print(\'a\\n\')\nprint("b")'],
    regenMustInclude: [String.raw`exec('print(\'a\\n\')\nprint("b")')` + '\n'],
  },
  {
    name: 'exec-of-a-variable',
    code: `calcul = 'x'
exec(calcul)
`,
    expectTypes: ['io_steami_exec'],
    regenMustInclude: ['exec(calcul)\n'],
  },
  {
    name: 'key-from-text',
    code: `from steami import key_from_text
cle = key_from_text('(3233, 17)')
`,
    expectTypes: ['text_steami_getKeyFromText'],
    regenMustInclude: ['from steami import key_from_text\n', "cle = key_from_text('(3233, 17)')\n"],
  },
  {
    name: 'skull-face',
    code: `from steami import Screen
steami_screen = Screen()
steami_screen.begin()
steami_screen.clear()
steami_screen.face('skull', compact=False)
steami_screen.show()
`,
    expectTypes: ['display_steami_showFace'],
    forbiddenTypes: ['display_steami_showFaceFromValue'],
    fieldsMustInclude: ['display_steami_showFace.FACE=skull'],
    regenMustInclude: ["steami_screen.face('skull', compact=False)\n"],
  },
  {
    // steamicc/interfaces#157: the addresses answering on each I2C bus.
    name: 'i2c-scan-of-both-buses',
    code: `import machine
from steami import Steami
steami_i2c_ext = machine.I2C("I2CEXT", freq=100000)
interne = Steami.i2c().scan()
externe = steami_i2c_ext.scan()
print(str(len(interne)) + ' ' + str(len(externe)))
`,
    expectTypes: ['io_steami_scanI2C'],
    countTypes: {io_steami_scanI2C: 2},
    regenMustInclude: ['interne = Steami.i2c().scan()\n', 'externe = steami_i2c_ext.scan()\n',
      'steami_i2c_ext = machine.I2C("I2CEXT", freq=100000)\n'],
  },
  {
    // The Bluetooth blocks: every Radio method with a block.
    name: 'radio-bluetooth-blocks',
    code: `from steami import Radio
radio = Radio()
print(radio.name())
radio.set_interval(200)
radio.listen()
radio.advertise('STeaMi-A', 12)
radio.scan(1000)
if radio.received('STeaMi-B'):
    print(str(radio.value('STeaMi-B')) + ' ' + str(radio.rssi('STeaMi-B')))
cartes = radio.devices('STeaMi')
radio.stop_advertising()
radio.listen(False)
`,
    expectTypes: ['communication_steami_bleGetName', 'communication_steami_bleSetInterval',
      'communication_steami_bleListen', 'communication_steami_bleAdvertise', 'communication_steami_bleScanFor',
      'communication_steami_bleIsReceived', 'communication_steami_bleGetValue', 'communication_steami_bleGetRssi',
      'communication_steami_bleGetDevices', 'communication_steami_bleStopAdvertising'],
    countTypes: {communication_steami_bleListen: 2},
    regenMustInclude: ['from steami import Radio\n', 'steami_radio = Radio()\n', 'steami_radio.set_interval(200)\n',
      'steami_radio.listen()\n', "steami_radio.advertise('STeaMi-A', 12)\n", 'steami_radio.scan(1000)\n',
      "if steami_radio.received('STeaMi-B'):\n", "steami_radio.value('STeaMi-B')", "steami_radio.rssi('STeaMi-B')",
      "cartes = steami_radio.devices('STeaMi')\n", 'steami_radio.stop_advertising()\n', 'steami_radio.listen(False)\n'],
  },
  {
    // advertise(): no name is the board's name, None is no argument, size=1
    // only with a value; listen(True) and keyword arguments by position.
    name: 'radio-advertise-forms',
    code: `from steami import Radio
radio = Radio()
radio.advertise(value=3)
radio.advertise(None, 'bonjour')
radio.advertise('STeaMi-A')
radio.advertise()
radio.advertise(name='STeaMi-A', value=-5, size=1)
radio.advertise('STeaMi-A', 7, size=2)
radio.listen(on=True)
print(radio.devices())
print(radio.value(name='STeaMi-B'))
`,
    expectTypes: ['communication_steami_bleAdvertise', 'communication_steami_bleListen',
      'communication_steami_bleGetDevices', 'communication_steami_bleGetValue'],
    countTypes: {communication_steami_bleAdvertise: 6},
    regenMustInclude: ['steami_radio.advertise(value=3)\n', "steami_radio.advertise(value='bonjour')\n",
      "steami_radio.advertise('STeaMi-A')\n", 'steami_radio.advertise()\n',
      "steami_radio.advertise('STeaMi-A', -5, size=1)\n", "steami_radio.advertise('STeaMi-A', 7)\n",
      'steami_radio.listen()\n', 'steami_radio.devices()', "steami_radio.value('STeaMi-B')"],
  },
  {
    // value= before name=: the block writes name then value. Reordered only
    // when one of them has no effect; two calls keep their order as code.
    name: 'radio-advertise-keyword-order',
    code: `from steami import Radio
def nom():
    return 'STeaMi-A'
def mesure():
    return 3
radio = Radio()
radio.advertise(value=5, name=nom())
radio.advertise(value=mesure(), name='STeaMi-B')
radio.advertise(value=mesure(), name=nom())
`,
    expectTypes: ['communication_steami_bleAdvertise'],
    countTypes: {communication_steami_bleAdvertise: 2},
    allowGeneric: true,
    regenMustInclude: ['steami_radio.advertise(nom(), 5)\n', "steami_radio.advertise('STeaMi-B', mesure())\n",
      'radio.advertise(value=mesure(), name=nom())'],
  },
  {
    // What a Radio block cannot hold stays code: a computed size, a size
    // without value, a computed listen(), the count of scan().
    name: 'radio-calls-kept-as-code',
    code: `from steami import Radio
radio = Radio()
taille = 1
radio.advertise('STeaMi-A', 3, size=taille)
radio.advertise('STeaMi-A', size=1)
radio.listen(taille == 1)
n = radio.scan(500)
print(n)
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['communication_steami_bleAdvertise', 'communication_steami_bleListen',
      'communication_steami_bleScanFor'],
    regenMustInclude: ["radio.advertise('STeaMi-A', 3, size=taille)", "radio.advertise('STeaMi-A', size=1)",
      'radio.listen(taille == 1)', 'n = radio.scan(500)', 'radio = Radio()'],
  },
  {
    // steamicc/interfaces#157: a buffer of samples filled by the microphone.
    name: 'microphone-samples-into-a-buffer',
    code: `from array import array
from steami import Microphone
micro = Microphone()
tampon = array('h', bytes(2 * 1600))
n = micro.readinto(tampon)
if n == 0:
    print('Pas de microphone')
else:
    print(str(n) + ' ' + str(tampon[0]))
`,
    expectTypes: ['sensors_steami_createSampleBuffer', 'sensors_steami_readSamplesInto'],
    regenMustInclude: ['from array import array\n', "tampon = array('h', bytes(2 * 1600))\n",
      'n = steami_microphone.readinto(tampon)\n'],
  },
  {
    // The program's own array() is not the buffer block.
    name: 'an-array-function-of-the-program-is-not-the-buffer-block',
    code: `def array(kind, data):
    return len(data)

taille = array('h', bytes(2 * 4))
print(str(taille))
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['sensors_steami_createSampleBuffer'],
    regenMustInclude: ["array('h', bytes(2 * 4))"],
    regenMustExclude: ['from array import array'],
  },
  {
    // steamicc/interfaces#157: the threshold of frequency(), 50 dB SPL when empty.
    name: 'microphone-frequency-threshold',
    code: `from steami import Microphone
m = Microphone()
a = m.frequency()
b = m.frequency(60)
c = m.frequency(min_db=55)
print(str(a) + str(b) + str(c))
`,
    expectTypes: ['sensors_steami_getFrequency'],
    countTypes: {sensors_steami_getFrequency: 3},
    regenMustInclude: ['a = steami_microphone.frequency()\n', 'b = steami_microphone.frequency(60)\n',
      'c = steami_microphone.frequency(55)\n'],
  },  {
    // steamicc/interfaces#159: an item read at int(expression) is the list block
    // « obtenir l'élément n° », which writes the same int() back.
    name: 'list-item-read-at-an-int-index',
    code: `l = [1, 2, 3]
s = 'abc'
m = [[1, 2], [3, 4]]
i = 1
a = l[int(i)]
b = l[int(i + 1)]
c = s[int(i)]
d = m[int(i)][0]
e = m[int(i)][int(i)]
f = m[1][-1]
`,
    expectTypes: ['lists_getIndex', 'text_charAt'],
    regenMustInclude: ['a = l[int(i)]\n', 'b = l[int(i + 1)]\n', 'c = s[int(i)]\n', 'd = m[int(i)][0]\n',
      'e = m[int(i)][int(i)]\n', 'f = m[1][-1]\n'],
  },
  {
    // steamicc/interfaces#159: the list blocks write a computed index as int(...):
    // an item read at another index stays code instead of gaining an int().
    name: 'list-item-read-at-another-index-stays-code',
    code: `l = [1, 2, 3]
s = 'abc'
i = lire()
a = l[i]
b = l[i + 1]
c = l[-i]
d = s[i]
e = list(l)[0]
f = l[+1]
g = l[int(2)]
h = l[int(1.5)]
`,
    expectTypes: [],
    allowGeneric: true,
    genericMustInclude: ['untranslatable_expression: l[i]', 'untranslatable_expression: l[i + 1]',
      'untranslatable_expression: l[-i]', 'untranslatable_expression: s[i]', 'untranslatable_expression: list(l)[0]',
      'untranslatable_expression: l[+1]',
      // review of #159: the block would write l[2] and l[1]
      'untranslatable_expression: l[int(2)]', 'untranslatable_expression: l[int(1.5)]'],
    regenMustInclude: ['a = l[i]\n', 'b = l[i + 1]\n', 'c = l[-i]\n', 'd = s[i]\n', 'e = list(l)[0]\n', 'f = l[+1]\n',
      'g = l[int(2)]\n', 'h = l[int(1.5)]\n'],
    regenMustExclude: ['int(i'],
  },
  {
    // steamicc/interfaces#159: an item written at int(expression) keeps its index
    // (it was written l[0] = v).
    name: 'list-item-written-at-an-int-index',
    code: `l = [1, 2, 3]
m = [[1, 2], [3, 4]]
i = 1
l[int(i)] = 5
l[int(i + 1)] = 6
m[int(i)][1] = 7
m[0][int(i)] = 8
l[0] = 9
l[2] = 10
l[-1] = 11
l[-2] = 12
`,
    expectTypes: ['lists_setIndex'],
    countTypes: {lists_setIndex: 8},
    regenMustInclude: ['l[int(i)] = 5\n', 'l[int(i + 1)] = 6\n', 'm[int(i)][1] = 7\n', 'm[0][int(i)] = 8\n',
      'l[0] = 9\n', 'l[2] = 10\n', 'l[-1] = 11\n', 'l[-2] = 12\n'],
  },
  {
    // steamicc/interfaces#159: an item written at another index stays code
    // instead of becoming l[0] = v.
    name: 'list-item-written-at-another-index-stays-code',
    code: `l = [1, 2, 3]
i = lire()
l[i] = 5
l[i + 1] = 6
l[-i] = 7
l[0:1] = [8]
l[+1] = 9
list(l)[0] = 10
l[int(2)] = 11
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['lists_setIndex'],
    genericMustInclude: ['untranslatable_block: l[i] = 5', 'untranslatable_block: l[i + 1] = 6',
      'untranslatable_block: l[-i] = 7', 'untranslatable_block: l[0:1] = [8]', 'untranslatable_block: l[+1] = 9',
      'untranslatable_block: list(l)[0] = 10', 'untranslatable_block: l[int(2)] = 11'],
    regenMustExclude: ['l[0] = ', 'NaN'],
  },
  {
    // steamicc/interfaces#159: pop() as a value removes the item it names (it
    // became l[0], which neither removes nor reads the last item).
    name: 'pop-as-a-value-keeps-its-index',
    code: `l = [1, 2, 3, 4, 5, 6]
i = 1
a = l.pop()
b = l.pop(0)
c = l.pop(2)
d = l.pop(-1)
e = l.pop(-2)
f = l.pop(int(i))
print(l.pop())
`,
    expectTypes: ['lists_getIndex'],
    countTypes: {lists_getIndex: 7},
    regenMustInclude: ['a = l.pop()\n', 'b = l.pop(0)\n', 'c = l.pop(2)\n', 'd = l.pop(-1)\n', 'e = l.pop(-2)\n',
      'f = l.pop(int(i))\n', 'print(str(l.pop()))\n'],
  },
  {
    // steamicc/interfaces#159: pop() at an index the block cannot write stays code.
    name: 'pop-at-another-index-stays-code',
    code: `l = [1, 2, 3]
i = lire()
a = l.pop(i)
b = l.pop(int(2))
l.pop(i)
l.pop(int(i))
l.pop()
l.pop(0)
`,
    expectTypes: ['lists_getIndex'],
    countTypes: {lists_getIndex: 3},
    allowGeneric: true,
    genericMustInclude: ['untranslatable_expression: l.pop(i)', 'untranslatable_block: l.pop(i)',
      'untranslatable_expression: l.pop(int(2))'],
    regenMustInclude: ['a = l.pop(i)\n', 'b = l.pop(int(2))\n', '\nl.pop(i)\n', 'l.pop(int(i))\n', 'l.pop()\n', 'l.pop(0)\n'],
  },
  {
    // steamicc/interfaces#158: the subtitle keeps the str() of a call, as the
    // value block does (#153): a number plugged into its text input broke the
    // conversion (Connection checks failed).
    name: 'subtitle-keeps-the-text-conversion-of-a-call',
    code: `from steami import Humidity, Microphone, Screen
ecran = Screen()
ecran.begin()
micro = Microphone()
humidite = Humidity()
ecran.subtitle(str(micro.read()))
ecran.subtitle(*str(str(round(micro.read()))).split('\\n'))
ecran.subtitle(humidite.chip())
ecran.subtitle(*str(humidite.chip()).split('\\n'))
ecran.subtitle(str((micro.read())))
`,
    expectTypes: ['display_steami_showSubtitle', 'variables_force_type', 'sensors_steami_getSoundLevel'],
    countTypes: {display_steami_showSubtitle: 5, variables_force_type: 3},
    regenMustInclude: ["steami_screen.subtitle(*str(str(steami_microphone.read())).split('\\n'))\n",
      "steami_screen.subtitle(*str(str(round(steami_microphone.read()))).split('\\n'))\n",
      // the block's own str() is not kept twice
      "steami_screen.subtitle(*str(steami_humidity.chip()).split('\\n'))\nsteami_screen.subtitle(*str(steami_humidity.chip()).split('\\n'))\n"],
  },
  {
    // steamicc/interfaces#164: the label drawn above the value is an optional
    // input of the value block; empty, the block writes what it wrote before.
    name: 'value-label',
    code: `from steami import Screen
from steami_screen import BLUE
s = Screen()
s.begin()
s.value(21.5, unit='°C', label='TEMP')
s.value(3, unit='', label='N', color=BLUE)
s.value('ON', unit='')
`,
    expectTypes: ['display_steami_showValue'],
    countTypes: {display_steami_showValue: 3},
    regenMustInclude: ["steami_screen.value(21.5, unit='°C', label='TEMP')\n",
      "steami_screen.value(3, unit='', label='N', color=(85, 85, 255))\n", "steami_screen.value('ON', unit='')\n"],
  },
  {
    // steamicc/interfaces#404: the position of the value is a field of the block; the centre, the default, is not
    // written.
    name: 'value-position',
    code: `from steami import Screen
from steami_screen import BLUE
s = Screen()
s.begin()
t = 3
s.value(t, unit='%', at='W')
s.value(t, unit='%', at='E', label='T', color=BLUE)
s.value(t, 'C', 'N')
s.value(t, at='S')
s.value(t, unit='', at='CENTER')
`,
    expectTypes: ['display_steami_showValue'],
    countTypes: {display_steami_showValue: 5},
    regenMustInclude: ["steami_screen.value(t, unit='%', at='W')\n",
      "steami_screen.value(t, unit='%', at='E', label='T', color=(85, 85, 255))\n",
      "steami_screen.value(t, unit='C', at='N')\n", "steami_screen.value(t, unit='', at='S')\n",
      "steami_screen.value(t, unit='')\n"],
  },
  {
    // A position that the list of the block does not have, or that is not a literal, keeps the call as code.
    name: 'value-position-without-field-stays-raw',
    code: `from steami import Screen
s = Screen()
s.value(3, unit='%', at='NE')
s.value(3, unit='%', at=(10, 20))
s.value(3, unit='%', at=pos)
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['display_steami_showValue'],
    regenMustInclude: ["s.value(3, unit='%', at='NE')", "s.value(3, unit='%', at=(10, 20))", "s.value(3, unit='%', at=pos)"],
  },
  {
    // steamicc/interfaces#164: the heading corrected for the tilt of the board.
    name: 'compass-heading-tilt-compensated',
    code: `from steami import Compass
c = Compass()
a = c.heading()
b = c.heading_tilt_compensated()
print(str(a) + str(b))
`,
    expectTypes: ['sensors_steami_getHeading', 'sensors_steami_getHeading'],
    regenMustInclude: ['a = steami_compass.heading()\n', 'b = steami_compass.heading_tilt_compensated()\n'],
  },
  {
    // steamicc/interfaces#164: a text of line breaks alone between two values is
    // a text block, which the join writes as it is ('\n', not str("\n")).
    name: 'newline-alone-in-a-text-join',
    code: `from steami import Screen
s = Screen()
s.begin()
a = 'x'
b = 'y'
t = str(a) + '\\n' + str(b)
s.subtitle(*str(str(a) + '\\n' + str(b)).split('\\n'))
print(t)
`,
    expectTypes: ['text_join_simple', 'display_steami_showSubtitle'],
    forbiddenTypes: ['text_newline'],
    regenMustInclude: ["t = str(a) + '\\n' + str(b)\n", "steami_screen.subtitle(*str(str(a) + '\\n' + str(b)).split('\\n'))\n"],
  },
  {
    // steamicc/interfaces#137: tone() and is_near() accept only the library's
    // keyword names (frequency, duration_ms, threshold_mm).
    name: 'tone-and-is-near-library-keywords',
    code: `from steami import Proximity, tone

p = Proximity()
print(p.is_near(threshold_mm=80))
tone(frequency=440, duration_ms=200)
`,
    expectTypes: ['sensors_steami_isNear', 'actuators_steami_tone'],
    regenMustInclude: ['steami_proximity.is_near(80)', 'tone(int(440), int(200))'],
  },
  {
    // steamicc/interfaces#137: keyword names the library rejects stay raw code.
    name: 'tone-and-is-near-invalid-keywords-stay-raw',
    code: `from steami import Proximity, tone

p = Proximity()
print(p.is_near(threshold=80))
tone(freq=440, duration=200)
tone(440, duration=200)
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['sensors_steami_isNear', 'actuators_steami_tone'],
    regenMustInclude: ['is_near(threshold=80)', 'tone(freq=440, duration=200)', 'tone(440, duration=200)'],
  },
  {
    // steamicc/interfaces#154: arc() and pixel() convert to 128-grid blocks
    // when their coordinates (and arc width) are in screen.u().
    name: 'arc-and-pixel-in-screen-units',
    code: `from steami import Screen

s = Screen()
s.pixel(s.u(10), s.u(20), ((255, 255, 255) if (1) else (0, 0, 0)))
s.arc(s.u(64), s.u(64), s.u(30), 0, 180, width=s.u(2))
s.show()
`,
    // no show() right after the pixel: the block of the beta, which writes no show(); the state is its colour
    expectTypes: ['display_steami_setPixelColor', 'display_steami_drawArc', 'display_steami_refreshScreen'],
    regenMustInclude: [
      'steami_screen.pixel(steami_screen.u(10), steami_screen.u(20), color=(255, 255, 255) if 1 else (0, 0, 0))',
      'steami_screen.arc(steami_screen.u(64), steami_screen.u(64), steami_screen.u(30), 0, 180, width=steami_screen.u(2))',
    ],
  },
  {
    // Raw pixels, not scaled again; the pixel block has a colour, not a state.
    name: 'arc-and-pixel-in-raw-pixels',
    code: `from steami import Screen

s = Screen()
s.pixel(10, 20)
s.arc(64, 64, 30, 0, 180)
`,
    expectTypes: ['display_steami_setPixelColor', 'display_steami_drawArc'],
    forbiddenTypes: ['display_steami_setOledPixel'],
    regenMustInclude: ['steami_screen.pixel(10, 20)\n', 'steami_screen.arc(64, 64, 30, 0, 180, width=1)\n'],
  },
  {
    // steamicc/interfaces#175: classes imported from another module stay raw.
    name: 'non-steami-radio-and-distance-imports-stay-raw',
    code: `from radiolib import Radio
from mylib import Distance

r = Radio()
r.advertise("HI")
d = Distance()
print(d.read())
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['communication_steami_bleAdvertise', 'sensors_steami_vl53l1x_read'],
    regenMustInclude: [
      'from radiolib import Radio',
      'from mylib import Distance',
      'r = Radio()',
      'r.advertise(',
      'd = Distance()',
      'd.read()',
    ],
    regenMustExclude: ['from steami import', 'steami_radio', 'steami_distance'],
  },
  {
    // steamicc/interfaces#175: user-defined class with a STeaMi name stays raw.
    name: 'user-defined-radio-class-stays-raw',
    code: `class Radio:
    def advertise(self, msg):
        pass

r = Radio()
r.advertise("HI")
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['communication_steami_bleAdvertise'],
    regenMustInclude: ['class Radio:', 'r = Radio()', 'r.advertise('],
    regenMustExclude: ['from steami import', 'steami_radio'],
  },
  {
    // steamicc/interfaces#175: function parameter/local shadowing keeps inner
    // calls raw while module-level calls still convert.
    name: 'function-shadowing-keeps-local-calls-raw',
    code: `from steami import Radio

r = Radio()

def send_other(r):
    r.advertise("LOCAL")

def send_local():
    r = other()
    r.advertise("LOCAL2")

r.listen()
`,
    expectTypes: ['communication_steami_bleListen'],
    allowGeneric: true,
    forbiddenTypes: ['communication_steami_bleAdvertise'],
    regenMustInclude: ['r.advertise(', 'steami_radio.listen()'],
  },
  {
    // steamicc/interfaces#175: a module-level variable reassigned later is not a
    // STeaMi block object.
    name: 'reassigned-steami-var-stays-raw',
    code: `from steami import Radio

r = Radio()
r = other
r.advertise("HI")
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['communication_steami_bleAdvertise'],
    regenMustInclude: ['from steami import Radio', 'r = Radio()', 'r = other', 'r.advertise('],
    regenMustExclude: ['steami_radio'],
  },
  {
    // steamicc/interfaces#175: multiple instances of the same STeaMi class
    // cannot share one block singleton and stay raw.
    name: 'multiple-steami-instances-stay-raw',
    code: `from steami import Radio

a = Radio()
b = Radio()
a.listen()
b.received("X")
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['communication_steami_bleListen', 'communication_steami_bleIsReceived'],
    regenMustInclude: ['from steami import Radio', 'a = Radio()', 'b = Radio()', 'a.listen()', 'b.received('],
    regenMustExclude: ['steami_radio'],
  },
  {
    // steamicc/interfaces#175: two Pad instances on the same pin stay raw,
    // while different pins still convert.
    name: 'duplicate-pad-same-pin-stays-raw',
    code: `from steami import Pad, PAD_P24

p1 = Pad(PAD_P24)
p2 = Pad(PAD_P24)
p1.set_output()
p2.write(1)
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['io_steami_setPadMode', 'io_steami_writePad'],
    regenMustInclude: ['p1 = Pad(PAD_P24)', 'p2 = Pad(PAD_P24)', 'p1.set_output()', 'p2.write(1)'],
    regenMustExclude: ['steami_pad_p24'],
  },
  // steamicc/interfaces#188: same decisions as the normalizer
  // (test_py2vitta_normalize.py, ScopeAgreementTests).
  {
    // A parameter `d` hides the module's Distance, even outside any call.
    name: 'scope-188-distance-meters-on-a-parameter-stays-raw',
    code: `from steami import Distance

d = Distance()

def f(d):
    x = d.cm() / 100
    return d.cm() / 100 + x

print(d.cm())
`,
    expectTypes: ['sensors_steami_vl53l1x_read'],
    allowGeneric: true,
    countTypes: {sensors_steami_vl53l1x_read: 1},
    regenMustInclude: ['x = d.cm() / 100', 'return d.cm() / 100 + x'],
  },
  {
    // The program of the issue: no call around `d.cm() / 100`.
    name: 'scope-188-distance-meters-outside-any-call',
    code: `from steami import Distance
d = Distance()
def f(d):
    x = d.cm() / 100
    return x
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['sensors_steami_vl53l1x_read'],
    regenMustInclude: ['x = d.cm() / 100'],
  },
  {
    name: 'scope-188-distance-meters-returned-outside-any-call',
    code: `from steami import Distance
d = Distance()
def f(d):
    return d.cm() / 100
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['sensors_steami_vl53l1x_read'],
    regenMustInclude: ['return d.cm() / 100'],
  },
  {
    name: 'scope-188-import-in-try-is-a-steami-import',
    code: `try:
    from steami import Radio
except ImportError:
    pass
r = Radio()
r.advertise('A', 200, size=2)
`,
    expectTypes: ['communication_steami_bleAdvertise'],
    allowGeneric: true,
    regenMustInclude: ["steami_radio.advertise('A', 200)"],
    regenMustExclude: ['size=2'],
  },
  {
    // An import in an if stays there, as code (steamicc/interfaces#192): moved to
    // the head, it would run when the condition is false. The radio of a module
    // imported that way stays code too, with its arguments.
    name: 'scope-188-import-steami-in-if-stays-in-place',
    code: `import sys
if sys.platform:
    import steami
r = steami.Radio()
r.advertise('A', 200, size=2)
`,
    expectTypes: [],
    allowGeneric: true,
    genericMustInclude: ['untranslatable_block: import steami'],
    regenMustInclude: ['if sys.platform:\n    import steami\n', 'size=2'],
  },
  {
    // A constructor call under a shadowed class name still counts as a second Radio.
    name: 'scope-188-constructor-under-a-shadowed-name-still-counts',
    code: `from steami import Radio

r = Radio()

def f(Radio):
    x = Radio()
    return x

r.advertise('A', 200, size=2)
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['communication_steami_bleAdvertise'],
    regenMustInclude: ['r = Radio()', 'x = Radio()', "r.advertise('A', 200, size=2)"],
    regenMustExclude: ['steami_radio'],
  },
  {
    name: 'scope-188-local-variable-of-the-same-name',
    code: `from steami import Radio

r = Radio()

def f():
    r = 3
    return r

r.advertise('A', 200, size=2)
print(f())
`,
    expectTypes: ['communication_steami_bleAdvertise'],
    allowGeneric: true,
    regenMustInclude: ['r = 3', "steami_radio.advertise('A', 200)"],
  },
  {
    // A class attribute of the same name is a rebinding: the object stays code.
    name: 'scope-188-class-body-binding-keeps-the-object-raw',
    code: `from steami import Radio

r = Radio()

class K:
    r = other
    r.advertise('A', 200, size=2)

r.advertise('B', 200, size=2)
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['communication_steami_bleAdvertise'],
    regenMustInclude: ['r = Radio()', "r.advertise('A', 200, size=2)", "r.advertise('B', 200, size=2)"],
    regenMustExclude: ['steami_radio'],
  },
  {
    name: 'scope-188-lambda-parameter',
    code: `from steami import Radio

r = Radio()
g = lambda r: r.advertise('A', 200, size=2)
r.advertise('B', 200, size=2)
`,
    expectTypes: ['communication_steami_bleAdvertise'],
    allowGeneric: true,
    countTypes: {communication_steami_bleAdvertise: 1},
    regenMustInclude: ["lambda r: r.advertise('A', 200, size=2)", "steami_radio.advertise('B', 200)"],
  },
  {
    name: 'scope-188-comprehension-variable-keeps-the-object-raw',
    code: `from steami import Distance

d = Distance()
values = [d.cm() for d in range(3)]
print(d.cm())
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['sensors_steami_vl53l1x_read'],
    regenMustInclude: ['d = Distance()', '[d.cm() for d in range(3)]'],
    regenMustExclude: ['steami_distance'],
  },
  {
    name: 'scope-188-global-rebinding-keeps-the-object-raw',
    code: `from steami import Radio

r = Radio()

def f():
    global r
    r = 3

r.advertise('A', 200, size=2)
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['communication_steami_bleAdvertise'],
    regenMustInclude: ['r = Radio()', "r.advertise('A', 200, size=2)"],
    regenMustExclude: ['steami_radio'],
  },
  {
    // steamicc/interfaces#254: the function block has no async.
    name: 'async-functions-stay-async',
    code: String.raw`import asyncio

async def attendre():
    await asyncio.sleep_ms(100)

async def lire(source):
    async with source as s:
        async for x in s:
            print(x)

def simple():
    print('a')

async def main():
    simple()
    await attendre()

asyncio.run(main())
`,
    expectTypes: ['procedures_defnoreturn'],
    allowGeneric: true,
    regenMustInclude: [
      String.raw`async def attendre():
    await asyncio.sleep_ms(100)
`,
      String.raw`async def lire(source):
    async with source as s:
        async for x in s:`,
      String.raw`def simple():
    print('a')
`,
      String.raw`async def main():
`,
      String.raw`asyncio.run(main())`,
    ],
    regenMustExclude: [String.raw`async def simple`],
  },
  {
    name: 'scope-188-global-read',
    code: `from steami import Radio

r = Radio()

def f():
    global r
    r.advertise('A', 200, size=2)

f()
`,
    expectTypes: ['communication_steami_bleAdvertise'],
    allowGeneric: true,
    regenMustInclude: ["steami_radio.advertise('A', 200)"],
    regenMustExclude: ['size=2'],
  },
  {
    name: 'scope-188-del-keeps-the-object-raw',
    code: `from steami import Radio

r = Radio()
r.advertise('A', 200, size=2)
del r
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['communication_steami_bleAdvertise'],
    regenMustInclude: ['r = Radio()', "r.advertise('A', 200, size=2)", 'del r'],
    regenMustExclude: ['steami_radio'],
  },
  {
    // A `global r` in g, under f where r is a parameter: g reads the module's r.
    name: 'scope-188-global-under-a-function-where-the-name-is-local',
    code: `from steami import Radio

r = Radio()

def f(r):
    def g():
        global r
        r.advertise('A', 200, size=2)
    return g

f(0)()
r.advertise('B', 200, size=2)
`,
    expectTypes: ['communication_steami_bleAdvertise'],
    allowGeneric: true,
    countTypes: {communication_steami_bleAdvertise: 1},
    regenMustInclude: ["r.advertise('A', 200, size=2)", "steami_radio.advertise('B', 200)"],
  },
  {
    // A class attribute `d` in a class inside a function.
    name: 'scope-188-class-in-a-function-binding-the-name-keeps-the-object-raw',
    code: `from steami import Distance

d = Distance()

def f():
    class K:
        d = 3
    return K.d

print(f(), d.cm())
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['sensors_steami_vl53l1x_read'],
    regenMustInclude: ['d = 3', 'd = Distance()', 'd.cm()'],
    regenMustExclude: ['steami_distance'],
  },
  {
    name: 'scope-188-match-capture-keeps-the-object-raw',
    code: `from steami import Radio

r = Radio()

def f(x):
    match x:
        case r:
            return r

r.advertise('A', 200, size=2)
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['communication_steami_bleAdvertise'],
    regenMustInclude: ['r = Radio()', "r.advertise('A', 200, size=2)"],
    regenMustExclude: ['steami_radio'],
  },
  {
    name: 'scope-188-meters-block',
    code: `from steami import Distance

d = Distance()
print(d.cm() / 100)
print((d.cm()) / (100))
`,
    expectTypes: ['sensors_steami_vl53l1x_read'],
    countTypes: {sensors_steami_vl53l1x_read: 2, math_arithmetic: 0},
    fieldsMustInclude: ['sensors_steami_vl53l1x_read.UNIT=Meter'],
    fieldsMustExclude: ['sensors_steami_vl53l1x_read.UNIT=Centimeter'],
    regenMustInclude: ['steami_distance.cm() / 100'],
  },
  {
    name: 'scope-188-meters-block-needs-the-integer-100',
    code: `from steami import Distance

d = Distance()
print(d.cm() / 100.0)
`,
    // An arithmetic block, which writes the number back as 100.
    expectTypes: ['sensors_steami_vl53l1x_read', 'math_arithmetic'],
    fieldsMustInclude: ['sensors_steami_vl53l1x_read.UNIT=Centimeter'],
    fieldsMustExclude: ['sensors_steami_vl53l1x_read.UNIT=Meter'],
  },
  {
    name: 'scope-188-meters-block-needs-a-steami-distance',
    code: `foo = make()
print(foo.cm() / 100)
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['sensors_steami_vl53l1x_read'],
    regenMustInclude: ['foo.cm() / 100'],
  },
  {
    name: 'scope-188-meters-block-needs-one-distance',
    code: `from steami import Distance

d = Distance()
e = Distance()
print(d.cm() / 100)
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['sensors_steami_vl53l1x_read'],
    regenMustInclude: ['d.cm() / 100'],
    regenMustExclude: ['steami_distance'],
  },
  {
    // The meters block has no argument: `cm(5)` stays code.
    name: 'scope-188-meters-block-keeps-an-argument',
    code: `from steami import Distance

d = Distance()
print(d.cm(5) / 100)
`,
    expectTypes: [],
    allowGeneric: true,
    fieldsMustExclude: ['sensors_steami_vl53l1x_read.UNIT=Meter'],
    regenMustInclude: ['.cm(5) / 100'],
  },
  // steamicc/interfaces#245: a call keeps every argument.
  {
    name: 'max-min-of-several-values-keep-every-value',
    code: `a = 1
b = 2
c = max(a, b)
c = max(a, b, 1)
c = min(14, int(a * b))
x = max(3 + a, min(125 - a, b))
d = max(min(a, 100), 0)
print(max(a, b) - min(a, b))
def le_plus_grand():
    return max(a, b)
print(le_plus_grand())
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['untranslatable_block', 'untranslatable_expression', 'math_on_list', 'call_expression_editable'],
    regenMustInclude: ['c = max(a, b)\n', 'c = max(a, b, 1)\n', 'c = min(14, int(a * b))\n', 'x = max(3 + a, min(125 - a, b))\n',
      'd = max(min(a, 100), 0)\n', 'max(a, b) - min(a, b)', 'return max(a, b)\n'],
  },
  // steamicc/interfaces#66: no import that nothing uses (machine for the start and forever blocks, math for round)
  {
    name: 'round-and-forever-import-nothing',
    code: `x = round(2.5)
while True:
    print(x)
`,
    expectTypes: [],
    allowGeneric: true,
    regenExact: `x = round(2.5)

while True:
    print(str(x))
`,
  },
  // steamicc/interfaces#70: Blockly compares the names without their case: the conversion failed
  {
    name: 'variables-that-differ-only-by-case',
    code: `HISTORY = 40
history = []
history.append(HISTORY)
`,
    expectTypes: [],
    allowGeneric: true,
    regenExact: `HISTORY = 40
history = []
history.append(HISTORY)
`,
  },
  {
    name: 'parameters-that-differ-only-by-case',
    code: `def f(N, n):
    return N + n
M = 3
for m in range(M):
    print(m)
`,
    expectTypes: [],
    allowGeneric: true,
    regenExact: `def f(N, n):
    return N + n

M = 3
for m in range(M):
    print(m)
`,
  },
  // steamicc/interfaces#97: format(), the quotes of a printed text, the docstring and the imports of several names
  {
    name: 'format-quotes-docstring-and-imports-are-kept',
    code: `"""Doc of the program."""
import machine, os
from micropython import (
    const,
    native,
)
v = 1.234
s = "{:.1f}".format(v)
t = "{} {}".format(f(v), v + 1)
print("{:.1f}".format(v))
u = "a" if v else "{:.1f}".format(v)
j = ('{}' * 2).format(v, s)
print("it's \\"q\\"")
def g():
    print("x{}".format(1))
g()
`,
    expectTypes: [],
    allowGeneric: true,
    regenExact: `"""Doc of the program."""
import machine, os
from micropython import (
    const,
    native,
)

def g():
    print('x' + str(1))

v = 1.234
s = '{:.1f}'.format(v)
t = str(f(v)) + ' ' + str(v + 1)
print('{:.1f}'.format(v))
u = 'a' if v else '{:.1f}'.format(v)
j = ('{}' * 2).format(v, s)
print('it\\'s "q"')
g()
`,
  },
  // steamicc/interfaces#245: the generator of a tuple, the start of a sum, and the parameters of a function
  {
    name: 'tuple-sum-and-max-keep-every-argument',
    code: `a = 1
b = 2
m = max(a, b, 1)
n = min(14, a)
t = tuple(x for x in [1, 2])
l = tuple([1, 2])
s = sum([1, 2], 10)
mm = max([a, b])
`,
    expectTypes: [],
    allowGeneric: true,
    regenExact: `a = 1
b = 2
m = max(a, b, 1)
n = min(14, a)
t = tuple(x for x in [1, 2])
l = tuple([1, 2])
s = sum([1, 2], 10)
mm = max([a, b])
`,
  },
  {
    name: 'star-and-keyword-parameters-are-kept',
    code: `def f(*a, **k):
    print(a)
def g(x, *a, y=2, **k):
    return x
def h(x: int, y: float = 1.5) -> int:
    return x
def i(x, /, y, *, z):
    return x
f(1, 2, b=3)
`,
    expectTypes: [],
    allowGeneric: true,
    regenExact: `def f(*a, **k):
    print(a)

def g(x, *a, y=2, **k):
    return x

def h(x: int, y: float = 1.5) -> int:
    return x

def i(x, /, y, *, z):
    return x

f(1, 2, b=3)
`,
  },
  {
    // steamicc/interfaces#253: the generator renames the names of its reserved list.
    name: 'reserved-names-are-not-renamed-halfway',
    code: String.raw`file = [(1, 2)]
long = 3
while file:
    a, b = file.pop(0)
print([x for x in file])
if __name__ == '__main__':
    print(__name__)
`,
    expectTypes: [],
    allowGeneric: true,
    regenMustInclude: [
      String.raw`file = [(1, 2)]`,
      String.raw`while file:`,
      String.raw`file.pop(0)`,
      String.raw`[x for x in file])`,
      String.raw`if __name__ == '__main__':`,
    ],
    regenMustExclude: [String.raw`file2`, String.raw`long2`, String.raw`__name__2`],
  },
  {
    name: 'max-min-of-several-values-keep-the-sensor-blocks',
    code: `from steami import Distance
capteur = Distance()
d = min(capteur.read(), 2000)
`,
    expectTypes: ['sensors_steami_vl53l1x_read'],
    allowGeneric: true,
    regenMustInclude: ['d = min(steami_distance.read(), 2000)\n'],
    regenMustExclude: ['capteur'],
  },
  {
    name: 'max-min-sum-of-a-list-stay-list-blocks',
    code: `mesures = [1, 2, 3]
print(max(mesures))
print(min(mesures))
print(sum(mesures))
`,
    expectTypes: ['math_on_list'],
    countTypes: {math_on_list: 3},
    regenMustInclude: ['max(mesures)', 'min(mesures)', 'sum(mesures)'],
  },
  {
    name: 'constrain-stays-a-constrain-block',
    code: `v = 5
w = min(max(v, 0), 100)
`,
    expectTypes: ['math_constrain'],
    forbiddenTypes: ['math_on_list'],
    regenMustInclude: ['w = min(max(v, 0), 100)\n'],
  },
  {
    name: 'max-min-sum-forms-without-block-keep-every-argument',
    code: `l = [3, 1]
v = 5
a = min(max(v, 0), 100, 50)
b = max(l, key=abs)
c = max(*l)
d = max(v or 1, 2)
e = min(max(v or 1, 0), 100)
f = sum(l, 10)
g = max(n * 2 for n in l)
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['math_on_list', 'math_constrain'],
    regenMustInclude: ['a = min(max(v, 0), 100, 50)\n', 'b = max(l, key=abs)\n', 'c = max(*l)\n', 'd = max(v or 1, 2)\n',
      'e = min(max(v or 1, 0), 100)\n', 'f = sum(l, 10)\n', 'g = max(n * 2 for n in l)'],
  },
  {
    name: 'max-min-methods-of-an-object-are-not-the-builtins',
    code: `from mesures import stats
a = stats.max(1, 2)
b = stats.min()
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['math_on_list'],
    regenMustInclude: ['stats.max(1, 2)', 'stats.min()'],
  },
  {
    // steamicc/interfaces#255: the "forever" block is written at the end of the program.
    name: 'code-after-a-loop-stays-after-it',
    code: String.raw`n = 0
while True:
    n = n + 1
    if n > 3:
        break
print('fin')
while True:
    n = n - 1
# fin du programme
def f():
    print('f')
`,
    expectTypes: ['forever'],
    regenMustInclude: [
      String.raw`        break
print('fin')
`,
      String.raw`while True:
    n = n - 1
`,
    ],
  },
  {
    name: 'call-with-a-generator-or-an-unpacked-argument-keeps-it',
    code: `from outils import traiter, objet
l = [1, 2]
options = {'a': 1}
t = tuple(n * 2 for n in l)
if tuple(n // 8 for n in l) != t:
    t = tuple(l)
traiter(*l)
u = traiter(1, *l)
traiter(**options)
objet.traiter(*l)
w = objet.traiter(1, lambda: 2)
traiter(l or None)
`,
    expectTypes: [],
    allowGeneric: true,
    regenMustInclude: ['t = tuple(n * 2 for n in l)\n', 'if tuple(n // 8 for n in l) != t:\n', 't = tuple(l)\n', '\ntraiter(*l)\n',
      'u = traiter(1, *l)\n', '\ntraiter(**options)\n', 'objet.traiter(*l)\n', 'w = objet.traiter(1, lambda: 2)\n', 'traiter(l or None)\n'],
  },
  {
    // steamicc/interfaces#62: the value of a keyword argument can be a name.
    name: 'keyword-argument-whose-value-is-a-name',
    code: `from outils import tracer, objet
plein = True
tracer(1, fill=plein)
objet.tracer(fill=plein, size=3)
v = tracer(max=plein)
`,
    expectTypes: ['keyword_argument'],
    allowGeneric: true,
    regenMustInclude: ['tracer(1, fill=plein)', 'objet.tracer(fill=plein, size=3)', 'v = tracer(max=plein)'],
    regenMustExclude: ['=='],
  },
  {
    name: 'screen-face-with-a-colour-keeps-the-colour',
    code: `from steami import Screen
from steami_screen import GREEN
ecran = Screen()
ecran.clear()
ecran.face('happy', color=GREEN)
ecran.show()
`,
    // the face of the beta has a colour input: the colour is kept, as the RGB tuple of the constant
    expectTypes: ['display_steami_showFace', 'colour_picker'],
    regenMustInclude: ["face('happy', compact=False, color=(119, 255, 119))"],
    regenMustExclude: ['import GREEN'],
  },
  {
    // steamicc/interfaces#317: a .format() whose fields are all `{}` is a text join.
    name: 'plain-format-joins-text',
    code: `n = 3
c = 2
etat = 'allumee'
print('Nombre : {}'.format(n))
x = 'Claquement {} : LED {}'.format(c, etat)
y = 'Total {} / {{}}'.format(n)
z = '{}{}'.format(n, c)
`,
    expectTypes: ['text_join_simple'],
    allowGeneric: false,
    forbiddenTypes: ['untranslatable_expression', 'text_join'],
    regenMustInclude: ["'Nombre : ' + str(n)", "'Claquement ' + str(c) + ' : LED ' + str(etat)", "'Total ' + str(n) + ' / {}'", 'str(n) + str(c)'],
    regenMustExclude: ['.format('],
  },
  {
    // Doubled braces are text: the braces stay in the text, none is lost.
    name: 'format-escaped-braces-stays-raw',
    code: `v = 1
a = '{{x}} = {}'.format(v)
`,
    expectTypes: ['text_join_simple'],
    allowGeneric: false,
    regenMustInclude: ["'{x} = ' + str(v)"],
  },
  {
    // An index or a name is not a plain field: the call is kept as code.
    name: 'format-indexed-or-named-stays-raw',
    code: `a = 1
b = '{0} {0}'.format(a)
c = '{nom}'.format(nom=a)
d = '{} {}'.format(a)
e = '{}'.format(*a)
f = '{'.format(a)
`,
    expectTypes: ['untranslatable_expression'],
    allowGeneric: true,
    forbiddenTypes: ['text_join_simple'],
    regenMustInclude: ["'{0} {0}'.format(a)", "'{nom}'.format(nom=a)", "'{} {}'.format(a)", "'{}'.format(*a)", "'{'.format(a)"],
  },
  {
    // A call inside an argument of a plain .format() is an operand of the join: no text is lost.
    name: 'format-with-call-argument',
    code: `a = 1
t = '{} et {}'.format(1, len("ab"))
`,
    expectTypes: ['text_join_simple'],
    allowGeneric: true,
    forbiddenTypes: ['untranslatable_expression'],
    regenMustInclude: ["str(1) + ' et ' + str(len('ab'))"],
    regenMustExclude: ['.format('],
  },
  {
    // A specification the blocks cannot write is kept as code, not approximated.
    name: 'format-unsupported-spec-stays-raw',
    code: `a = 1
b = '{:>6}'.format(a)
c = '{:e}'.format(a)
d = '{!r}'.format(a)
`,
    expectTypes: ['untranslatable_expression'],
    allowGeneric: true,
    forbiddenTypes: ['text_join_simple'],
    regenMustInclude: ["'{:>6}'.format(a)", "'{:e}'.format(a)", "'{!r}'.format(a)"],
  },
  {
    // math.isnan(x) is a block of its own, not a generic call
    name: 'math-isnan',
    code: `import math
cap = float('nan')
if math.isnan(cap):
    print('pas de cap')
`,
    expectTypes: ['math_steami_isNaN'],
    allowGeneric: false,
    regenMustInclude: ['import math', 'math.isnan(cap)'],
    regenMustExclude: ['import math\nimport math'],
  },
  {
    // in the value of a conditional expression, as in boussole/inclinee
    name: 'math-isnan-in-conditional-expression',
    code: `import math

def degres(cap):
    return 'nan' if math.isnan(cap) else str(round(cap) % 360)

print(degres(1.5))
`,
    expectTypes: ['math_steami_isNaN'],
    allowGeneric: false,
    regenMustInclude: ['import math', 'math.isnan(cap)'],
  },
  {
    // a module that is not math, or a reassigned name `math`, is not the block
    name: 'isnan-of-another-module-stays-code',
    code: `import numpy
print(numpy.isnan(1))
`,
    expectTypes: [],
    forbiddenTypes: ['math_steami_isNaN'],
    allowGeneric: true,
    regenMustInclude: ['numpy.isnan(1)'],
    regenMustExclude: ['math.isnan'],
  },
  {
    name: 'isnan-after-from-math-import',
    code: `from math import isnan
cap = float('nan')
print(isnan(cap))
`,
    expectTypes: ['math_steami_isNaN'],
    allowGeneric: true,
    regenMustInclude: ['import math\n', 'math.isnan(cap)'],
  },
  {
    // `math` is not the module here: the call stays code
    name: 'isnan-with-a-reassigned-math-name-stays-code',
    code: `import math
math = Capteur()
print(math.isnan(1))
`,
    expectTypes: [],
    forbiddenTypes: ['math_steami_isNaN'],
    allowGeneric: true,
    regenMustInclude: ['math.isnan(1)'],
  },
  {
    name: 'isnan-rebound-by-walrus-stays-code',
    code: `import math
if (math := Capteur()):
    print(math.isnan(1))
`,
    expectTypes: [],
    forbiddenTypes: ['math_steami_isNaN'],
    allowGeneric: true,
    regenMustInclude: ['math.isnan(1)'],
  },
  {
    name: 'isnan-rebound-by-annotated-stays-code',
    code: `import math
math: object = Capteur()
print(math.isnan(1))
`,
    expectTypes: [],
    forbiddenTypes: ['math_steami_isNaN'],
    allowGeneric: true,
    regenMustInclude: ['math.isnan(1)'],
  },
  {
    name: 'isnan-rebound-by-lambda-parameter-stays-code',
    code: `import math
f = lambda math: math.isnan(1)
print(f(Capteur()))
`,
    expectTypes: [],
    forbiddenTypes: ['math_steami_isNaN'],
    allowGeneric: true,
    regenMustInclude: ['math.isnan(1)'],
  },
  {
    name: 'isnan-rebound-by-del-stays-code',
    code: `import math
del math
print(math.isnan(1))
`,
    expectTypes: [],
    forbiddenTypes: ['math_steami_isNaN'],
    allowGeneric: true,
    regenMustInclude: ['math.isnan(1)'],
  },
  {
    name: 'isnan-rebound-by-parenthesized-tuple-stays-code',
    code: `import math
(a, math) = (1, Capteur())
print(math.isnan(1))
`,
    expectTypes: [],
    forbiddenTypes: ['math_steami_isNaN'],
    allowGeneric: true,
    regenMustInclude: ['math.isnan(1)'],
  },
  {
    name: 'isnan-rebound-by-from-walrus-stays-code',
    code: `from math import isnan
if (isnan := Capteur()):
    print(isnan(1))
`,
    expectTypes: [],
    forbiddenTypes: ['math_steami_isNaN'],
    allowGeneric: true,
    regenMustInclude: ['isnan(1)'],
  },
  {
    name: 'isnan-rebound-by-from-annotated-stays-code',
    code: `from math import isnan
isnan: object = Capteur()
print(isnan(1))
`,
    expectTypes: [],
    forbiddenTypes: ['math_steami_isNaN'],
    allowGeneric: true,
    regenMustInclude: ['isnan(1)'],
  },
  {
    name: 'isnan-rebound-by-from-lambda-parameter-stays-code',
    code: `from math import isnan
f = lambda isnan: isnan(1)
print(f(Capteur()))
`,
    expectTypes: [],
    forbiddenTypes: ['math_steami_isNaN'],
    allowGeneric: true,
    regenMustInclude: ['isnan(1)'],
  },
  {
    name: 'isnan-rebound-by-from-del-stays-code',
    code: `from math import isnan
del isnan
print(isnan(1))
`,
    expectTypes: [],
    forbiddenTypes: ['math_steami_isNaN'],
    allowGeneric: true,
    regenMustInclude: ['isnan(1)'],
  },
  {
    name: 'isnan-rebound-by-from-parenthesized-tuple-stays-code',
    code: `from math import isnan
(a, isnan) = (1, Capteur())
print(isnan(1))
`,
    expectTypes: [],
    forbiddenTypes: ['math_steami_isNaN'],
    allowGeneric: true,
    regenMustInclude: ['isnan(1)'],
  },
  {
    // no import of math at all, or an isnan with another meaning
    name: 'isnan-without-import-stays-code',
    code: `def isnan(x):
    return x != x
print(isnan(1))
print(math.isnan(1))
`,
    expectTypes: [],
    forbiddenTypes: ['math_steami_isNaN'],
    allowGeneric: true,
    regenMustInclude: ['isnan(1)'],
  },
  {
    // steamicc/interfaces#333: `import os, math` imports math too; the import of os stays in the program
    name: 'isnan-after-import-of-several-modules',
    code: `import os, math
cap = float('nan')
print(math.isnan(cap))
`,
    expectTypes: ['math_steami_isNaN'],
    allowGeneric: true,
    regenMustInclude: ['import os, math\n', 'math.isnan(cap)'],
  },
  {
    name: 'isnan-after-import-of-math-among-others-with-a-comment',
    code: `import math, os  # outils
cap = float('nan')
print(math.isnan(cap))
`,
    expectTypes: ['math_steami_isNaN'],
    allowGeneric: true,
    regenMustInclude: ['import math, os', 'math.isnan(cap)'],
  },
  {
    // `import os as math` binds math to os, whatever else the line imports
    name: 'isnan-with-math-bound-by-an-import-as-stays-code',
    code: `import math
import os as math
print(math.isnan(1))
`,
    expectTypes: [],
    forbiddenTypes: ['math_steami_isNaN'],
    allowGeneric: true,
    regenMustInclude: ['import os as math', 'math.isnan(1)'],
  },
  {
    name: 'isnan-with-math-rebound-in-a-multiple-import-stays-code',
    code: `import math, os as math
print(math.isnan(1))
`,
    expectTypes: [],
    forbiddenTypes: ['math_steami_isNaN'],
    allowGeneric: true,
    regenMustInclude: ['import math, os as math', 'math.isnan(1)'],
  },
  {
    // Windows line ends: the editor keeps them, the conversion reads the program with \n
    name: 'isnan-in-a-program-with-crlf-line-ends',
    code: 'import math\r\ncap = float(\'nan\')\r\nprint(math.isnan(cap))\r\n',
    expectTypes: ['math_steami_isNaN'],
    allowGeneric: true,
    regenMustInclude: ['math.isnan(cap)'],
    regenMustExclude: ['\r'],
  },
  {
    name: 'isnan-after-import-of-several-modules-in-a-program-with-crlf-line-ends',
    code: 'import os, math\r\ncap = float(\'nan\')\r\nprint(math.isnan(cap))\r\n',
    expectTypes: ['math_steami_isNaN'],
    allowGeneric: true,
    regenMustInclude: ['import os, math\n', 'math.isnan(cap)'],
  },
  {
    // several names for one value: one block for each name
    name: 'several-names-for-one-value',
    code: `import time
a = b = 0
c = d = e = time.ticks_ms()
f = g = []

def lire(n):
    x = y = -1
    if n:
        i = j = n
    return x + y

print(lire(a))
`,
    expectTypes: ['variables_set'],
    countTypes: {variables_set: 11},
    allowGeneric: false,
    regenMustInclude: ['a = 0\nb = 0\n', 'c = utime.ticks_ms()\nd = c\ne = c\n', 'f = []\ng = f\n', '    x = -1\n    y = -1\n', '        i = n\n        j = i\n'],
  },
  {
    name: 'several-targets-that-stay-code',
    code: `l = [1, 2]
l[0] = m = 3
u, v = w = (1, 2)
o = p = Capteur()
q = q = 4
`,
    expectTypes: [],
    allowGeneric: true,
    regenMustInclude: ['m = 3', 'w = (1, 2)', 'p = Capteur()', 'q = 4'],
  },
  {
    // the axes of a reading (sensors_steami_getAxis)
    name: 'axes-of-a-reading',
    code: `from steami import Accelerometer, Gyroscope

acc = Accelerometer()
gyro = Gyroscope()
while True:
    a = acc.read()
    r = gyro.read()
    print(a.x)
    print('{:+.2f} {:+.0f}'.format(a.y, r.z))
    if a.z < -0.5:
        print('ok')
`,
    expectTypes: ['sensors_steami_getAxis', 'sensors_steami_getAxes'],
    countTypes: {sensors_steami_getAxis: 4, sensors_steami_getAxes: 2},
    allowGeneric: false,
    regenMustInclude: ['a = steami_accelerometer.read()\n', 'print(str(a.x))\n', "'{:+.2f}'.format(a.y) + ' ' + '{:+.0f}'.format(r.z)", 'if a.z < -0.5:\n'],
  },
  {
    name: 'axes-of-something-else-stay-code',
    code: `from steami import Accelerometer
acc = Accelerometer()
a = acc.read()
a = Point()
p = Point()
print(a.x)
print(p.y)
p.x = 3
`,
    expectTypes: [],
    forbiddenTypes: ['sensors_steami_getAxis'],
    allowGeneric: true,
    regenMustInclude: ['a.x', 'p.y', 'p.x = 3'],
  },
  {
    name: 'three-axis-sensor-begin-as-a-condition',
    code: `from steami import Accelerometer
acc = Accelerometer()
if not acc.begin():
    print('absent :', acc.error())
a = acc.read()
print(a.x)
`,
    expectTypes: ['sensors_steami_isAvailable', 'sensors_steami_getAxes', 'sensors_steami_getAxis'],
    allowGeneric: false,
    regenMustInclude: ['if not steami_accelerometer.begin():\n', 'a = steami_accelerometer.read()\n'],
  },
  {
    // nothing follows a break block: the comment of its line goes just before it
    name: 'comment-after-break-and-continue',
    code: `for i in range(5):
    if i == 3:
        break  # fini
    if i == 1:
        continue  # suivant
    print(i)
`,
    expectTypes: ['controls_flow_statements', 'text_comment'],
    countTypes: {controls_flow_statements: 2, text_comment: 2},
    allowGeneric: false,
    regenMustInclude: ['        # fini\n        break\n', '        # suivant\n        continue\n'],
  },
  // Absolute value (math_steami_abs): abs(x), which keeps an integer an integer, unlike math.fabs(x).
  {
    name: 'abs-of-a-number',
    code: `x = -3
y = abs(x)
if abs(x - 1.5) > 2 and abs(y) < 5:
    print(abs(x))
`,
    expectTypes: ['math_steami_abs'],
    countTypes: {math_steami_abs: 4},
    allowGeneric: false,
    regenMustInclude: ['y = abs(x)\n', 'abs(x - 1.5) > 2', 'print(str(abs(x)))'],
    regenMustExclude: ['fabs', 'import math'],
  },
  {
    name: 'fabs-stays-the-shared-block',
    code: `import math
y = math.fabs(-3)
`,
    expectTypes: ['math_single'],
    forbiddenTypes: ['math_steami_abs'],
    allowGeneric: false,
    regenMustInclude: ['y = math.fabs(-3)'],
  },
  {
    name: 'abs-of-the-program-stays-a-function',
    code: `def abs(x):
    return x + 1

print(abs(2))
`,
    expectTypes: [],
    forbiddenTypes: ['math_steami_abs'],
    allowGeneric: true,
    regenMustInclude: ['abs(2)'],
  },
  {
    name: 'abs-with-another-argument-list-stays-code',
    code: `t = (1, 2)
a = abs(*t)
abs(-2)
`,
    expectTypes: [],
    forbiddenTypes: ['math_steami_abs'],
    allowGeneric: true,
    regenMustInclude: ['abs(*t)', 'abs(-2)'],
  },
  // Decimals block (text_steami_formatDecimals): '{:.Nf}'.format(x), N from 0 to 6.
  {
    name: 'decimals-alone',
    code: `db = 21.5
print('{:.1f}'.format(db))
`,
    expectTypes: ['text_steami_formatDecimals'],
    allowGeneric: false,
    forbiddenTypes: ['untranslatable_expression'],
    regenMustInclude: ["'{:.1f}'.format(db)"],
    regenMustExclude: ['str(\'{'],
  },
  {
    // The two fields are two decimals blocks, operands of one join: the program writes the same text.
    name: 'decimals-in-text',
    code: `db = 21.5
m = 30
print('{:.1f} dB SPL (max {:.1f})'.format(db, m))
`,
    expectTypes: ['text_steami_formatDecimals', 'text_join_simple'],
    countTypes: {text_steami_formatDecimals: 2, text_join_simple: 1},
    allowGeneric: false,
    forbiddenTypes: ['untranslatable_expression', 'text_join'],
    regenMustInclude: ["'{:.1f}'.format(db) + ' dB SPL (max ' + '{:.1f}'.format(m) + ')'"],
    regenMustExclude: ['str(\'{', '.format(db, m)'],
  },
  {
    name: 'decimals-zero',
    code: `x = 2.5
y = '{:.0f}'.format(x)
z = '{:.1f}'.format(x * 2)
`,
    expectTypes: ['text_steami_formatDecimals'],
    allowGeneric: false,
    regenMustInclude: ["'{:.0f}'.format(x)", "'{:.1f}'.format(x * 2)"],
  },
  {
    // A width is a specification the block cannot write: the call stays as code, nothing approximated.
    name: 'width-and-decimals-stays-raw',
    code: `x = 2.5
a = '{:6.1f}'.format(x)
b = 'T = {:6.1f} C'.format(x)
c = '{:.7f}'.format(x)
d = '{:+6.1f}'.format(x)
e = '{:.1f} {:e}'.format(x, x)
`,
    expectTypes: ['untranslatable_expression'],
    allowGeneric: true,
    forbiddenTypes: ['text_steami_formatDecimals', 'text_join_simple'],
    regenMustInclude: ["'{:6.1f}'.format(x)", "'T = {:6.1f} C'.format(x)", "'{:.7f}'.format(x)", "'{:+6.1f}'.format(x)", "'{:.1f} {:e}'.format(x, x)"],
  },
  {
    // the sign is an option of the decimals block
    name: 'decimals-with-a-sign',
    code: `x = 0.5
print(f'X:{x:+.2f}g')
print('{:+.0f}'.format(x))
`,
    expectTypes: ['text_steami_formatDecimals', 'text_join_simple'],
    countTypes: {text_steami_formatDecimals: 2},
    allowGeneric: false,
    regenMustInclude: ["print('X:' + '{:+.2f}'.format(x) + 'g')", "print('{:+.0f}'.format(x))"],
  },
  {
    // Integers (text_steami_formatInteger): '{:0Nd}', '{:Nd}', '{:d}' and their sign
    name: 'integers-on-a-number-of-digits',
    code: `s = 65
print(f'{s // 60:02d}:{s % 60:02d}')
a = 'Angle : {:3d}°'.format(s)
b = '{:+d} cents'.format(s)
c = '{:d}'.format(s)
d = f'{s:+04d}'
e = f'{s:+4d}'
`,
    expectTypes: ['text_steami_formatInteger', 'text_join_simple'],
    countTypes: {text_steami_formatInteger: 7},
    allowGeneric: false,
    regenMustInclude: ["print('{:02d}'.format(s // 60) + ':' + '{:02d}'.format(s % 60))\n", "a = 'Angle : ' + '{:3d}'.format(s) + '°'\n",
      "b = '{:+d}'.format(s) + ' cents'\n", "c = '{:d}'.format(s)\n", "d = '{:+04d}'.format(s)\n", "e = '{:+4d}'.format(s)\n"],
  },
  {
    name: 'integers-that-the-block-cannot-write-stay-raw',
    code: `s = 65
a = '{:0d}'.format(s)
b = '{:20d}'.format(s)
c = '{:<3d}'.format(s)
d = '{: d}'.format(s)
e = '{:02x}'.format(s)
f = f'{s:1d}'
`,
    expectTypes: ['untranslatable_expression'],
    forbiddenTypes: ['text_steami_formatInteger', 'text_join_simple'],
    allowGeneric: true,
    regenMustInclude: ["'{:0d}'.format(s)", "'{:20d}'.format(s)", "'{:<3d}'.format(s)", "'{: d}'.format(s)", "'{:02x}'.format(s)", "f'{s:1d}'"],
  },
  // BEGIN pin blocks (steamicc/interfaces#326)
  {
    // The code of io/entree-numerique, with `import time` (the names imported from time are another conversion).
    name: 'pin-input-pull-up',
    code: `import time
from machine import Pin

contact = Pin('P1', Pin.IN, Pin.PULL_UP)

print('Relier P1 à GND, pendant 15 secondes')
dernier = None
debut = time.ticks_ms()
while time.ticks_diff(time.ticks_ms(), debut) < 15000:
    niveau = contact.value()
    if niveau != dernier:
        if niveau == 0:
            print('P1 relié à GND')
        else:
            print("P1 en l'air")
        dernier = niveau
    time.sleep_ms(20)
`,
    expectTypes: ['io_steami_pin', 'io_steami_pinRead'],
    allowGeneric: false,
    forbiddenTypes: ['io_readDigitalPin', 'io_writeDigitalPin'],
    regenMustInclude: ["contact = Pin('P1', Pin.IN, Pin.PULL_UP)", 'contact.value()', 'from machine import Pin\n'],
  },
  {
    // The code of io/sortie-numerique.
    name: 'pin-output',
    code: `from time import sleep_ms

from machine import Pin

led = Pin('P0', Pin.OUT)

try:
    for _ in range(10):
        led.on()
        sleep_ms(250)
        led.off()
        sleep_ms(250)
finally:
    led.off()
`,
    expectTypes: ['io_steami_pin', 'io_steami_pinOnOff'],
    allowGeneric: true,
    forbiddenTypes: ['io_readDigitalPin', 'io_writeDigitalPin', 'display_setGroveSocketLed'],
    regenMustInclude: ["led = Pin('P0', Pin.OUT)", 'led.on()', 'led.off()'],
    fieldsMustInclude: ['io_steami_pinOnOff.STATE=on', 'io_steami_pinOnOff.STATE=off'],
  },
  {
    name: 'pin-modes',
    code: `from machine import Pin
a = Pin('P0', Pin.OUT)
b = Pin('P1', Pin.IN)
c = Pin('P2', Pin.IN, Pin.PULL_UP)
d = Pin('P3', Pin.IN, Pin.PULL_DOWN)
`,
    expectTypes: ['io_steami_pin'],
    allowGeneric: false,
    countTypes: { io_steami_pin: 4 },
    regenMustInclude: ["a = Pin('P0', Pin.OUT)\n", "b = Pin('P1', Pin.IN)\n", "c = Pin('P2', Pin.IN, Pin.PULL_UP)\n", "d = Pin('P3', Pin.IN, Pin.PULL_DOWN)\n"],
    fieldsMustInclude: ['io_steami_pin.MODE=OUT', 'io_steami_pin.MODE=IN', 'io_steami_pin.MODE=IN_PULL_UP', 'io_steami_pin.MODE=IN_PULL_DOWN'],
  },
  {
    name: 'pin-write-value',
    code: `from machine import Pin
led = Pin('P0', Pin.OUT)
led.value(1)
led.value(0)
`,
    expectTypes: ['io_steami_pin', 'io_steami_pinWrite'],
    allowGeneric: false,
    regenMustInclude: ["led = Pin('P0', Pin.OUT)", 'led.value(1)\n', 'led.value(0)\n'],
  },
  {
    // A variable that is not a pin keeps its calls: the same call on a pin of the program is a block.
    name: 'pin-methods-on-other-objects-stay-raw',
    code: `from machine import Pin
import machine
led = Pin('P0', Pin.OUT)
timer = machine.Timer(1)
lampe = timer
led.on()
timer.value()
timer.on()
timer.off()
timer.value(1)
inconnu.value()
inconnu.on()
`,
    expectTypes: ['io_steami_pinOnOff'],
    allowGeneric: true,
    countTypes: { io_steami_pinOnOff: 1 },
    forbiddenTypes: ['io_steami_pinRead', 'io_steami_pinWrite'],
    regenMustInclude: ['timer.value()\n', 'timer.on()\n', 'timer.off()\n', 'timer.value(1)\n', 'inconnu.value()\n', 'inconnu.on()\n'],
  },
  {
    name: 'pin-variable-name-stays-raw',
    code: `from machine import Pin
nom = 'P0'
led = Pin(nom, Pin.OUT)
led.on()
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['io_steami_pin', 'io_steami_pinOnOff', 'io_writeDigitalPin'],
    regenMustInclude: ['Pin(nom, Pin.OUT)', 'led.on()'],
  },
  {
    // The literal name is in the list and the pin is a plain output: the previous conversion is kept (a digital write
    // block on the same pin, which writes `p0 = machine.Pin('P0', machine.Pin.OUT)`), as on the base of the pin blocks.
    name: 'pin-keyword-mode-keeps-previous-conversion',
    code: `from machine import Pin
led = Pin('P0', mode=Pin.OUT)
led.on()
led.off()
`,
    expectTypes: ['io_writeDigitalPin'],
    allowGeneric: true,
    forbiddenTypes: ['io_steami_pin', 'io_steami_pinOnOff'],
    regenMustInclude: ["led = Pin('P0', mode=Pin.OUT)", "p0 = machine.Pin('P0', machine.Pin.OUT)", 'p0.on()', 'p0.off()'],
  },
  {
    name: 'pin-value-argument-keeps-previous-conversion',
    code: `from machine import Pin
led = Pin('P0', Pin.OUT, value=1)
led.on()
led.off()
`,
    expectTypes: ['io_writeDigitalPin'],
    allowGeneric: true,
    forbiddenTypes: ['io_steami_pin', 'io_steami_pinOnOff'],
    regenMustInclude: ["led = Pin('P0', Pin.OUT, value=1)", "p0 = machine.Pin('P0', machine.Pin.OUT)", 'p0.on()', 'p0.off()'],
  },
  {
    // The previous conversion writes another pin or another mode for these: the calls stay code.
    name: 'pin-first-argument-not-in-list-stays-raw',
    code: `from machine import Pin
a = Pin(5, Pin.OUT)
a.on()
b = Pin()
b.on()
c = Pin('p0', Pin.OUT)
c.off()
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['io_writeDigitalPin', 'io_steami_pinOnOff'],
    regenMustInclude: ['a.on()\n', 'b.on()\n', 'c.off()\n'],
    regenMustExclude: ['machine.Pin('],
  },
  {
    name: 'pin-other-mode-or-pull-keeps-calls-raw',
    code: `from machine import Pin
a = Pin('P0', Pin.OPEN_DRAIN)
a.on()
b = Pin('P1')
b.on()
c = Pin('P2', Pin.OUT, Pin.PULL_UP)
c.on()
d = Pin('P3', Pin.IN, value=1)
d.off()
e = Pin('P4', Pin.OUT, drive=1)
e.on()
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['io_writeDigitalPin', 'io_steami_pinOnOff'],
    regenMustInclude: ['a.on()\n', 'b.on()\n', 'c.on()\n', 'd.off()\n', 'e.on()\n'],
    regenMustExclude: ['machine.Pin('],
  },
  {
    // value() has no previous conversion: its calls stay code for a pin the blocks refuse.
    name: 'pin-refused-value-calls-stay-raw',
    code: `from machine import Pin
led = Pin('P0', Pin.OUT, value=1)
led.value(0)
x = led.value()
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['io_steami_pinWrite', 'io_steami_pinRead', 'io_readDigitalPin'],
    regenMustInclude: ['led.value(0)\n', 'x = led.value()\n'],
  },
  {
    name: 'pin-call-with-argument-stays-raw',
    code: `from machine import Pin
led = Pin('P0', Pin.OUT)
led.on(1)
led.off(1)
led.value(1, 2)
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['io_steami_pinOnOff', 'io_steami_pinWrite'],
    regenMustInclude: ['led.on(1)\n', 'led.off(1)\n', 'led.value(1, 2)\n'],
  },
  {
    // A pin of the module used in a function is the same variable: the blocks name it.
    name: 'pin-used-in-function',
    code: `from machine import Pin
led = Pin('P0', Pin.OUT)
def clignoter():
    led.on()
    led.off()
clignoter()
`,
    expectTypes: ['io_steami_pin', 'io_steami_pinOnOff'],
    allowGeneric: false,
    countTypes: { io_steami_pinOnOff: 2 },
    regenMustInclude: ["led = Pin('P0', Pin.OUT)", 'def clignoter():\n    led.on()\n    led.off()\n'],
  },
  {
    // The import stays while raw code uses Pin.
    name: 'pin-import-kept-for-raw-code',
    code: `from machine import Pin
led = Pin('P0', Pin.OUT)
led.on()
autre = Pin('P99', Pin.OUT)
`,
    expectTypes: ['io_steami_pin', 'io_steami_pinOnOff'],
    allowGeneric: true,
    regenMustInclude: ["autre = Pin('P99', Pin.OUT)", "led = Pin('P0', Pin.OUT)", 'from machine import Pin\n'],
  },
  {
    name: 'pin-unknown-name-stays-raw',
    code: `from machine import Pin
led = Pin('P99', Pin.OUT)
led.on()
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['io_steami_pin', 'io_steami_pinOnOff', 'io_writeDigitalPin'],
    regenMustInclude: ["Pin('P99', Pin.OUT)", 'led.on()'],
  },
  {
    // A mode the block has no entry for, or a pull resistor with an output: kept as code, not another pin.
    name: 'pin-unknown-mode-stays-raw',
    code: `from machine import Pin
a = Pin('P0', Pin.OPEN_DRAIN)
b = Pin('P1', Pin.OUT, Pin.PULL_UP)
c = Pin('P2', Pin.IN, Pin.PULL_UP, value=1)
d = Pin('P3')
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['io_steami_pin'],
    regenMustInclude: ["Pin('P0', Pin.OPEN_DRAIN)", "Pin('P1', Pin.OUT, Pin.PULL_UP)", "Pin('P2', Pin.IN, Pin.PULL_UP, value=1)", "Pin('P3')"],
  },
  {
    // A variable that holds a pin only in one place: the other assignments make its calls raw.
    name: 'pin-variable-reassigned-stays-raw',
    code: `from machine import Pin
led = Pin('P0', Pin.OUT)
led = 5
led.on()
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['io_steami_pinOnOff'],
    regenMustInclude: ['led.on()'],
  },
  {
    name: 'pin-with-old-pin-blocks',
    code: `import machine
from machine import Pin
led = Pin('P0', Pin.OUT)
led.on()
p2 = machine.Pin('P2', machine.Pin.IN)
autre = p2.value()
`,
    expectTypes: ['io_steami_pin', 'io_steami_pinOnOff', 'io_readDigitalPin'],
    allowGeneric: false,
    countTypes: { io_steami_pin: 1 },
    regenMustInclude: ["led = Pin('P0', Pin.OUT)\n", 'led.on()\n', "p2 = machine.Pin('P2', machine.Pin.IN)\n", 'autre = p2.value()\n'],
    regenMustMatch: ['^(?![\\s\\S]*from machine import Pin[\\s\\S]*from machine import Pin)'],
  },
  {
    // The import keeps the other names; the pin blocks write their own import of Pin.
    name: 'pin-import-keeps-other-names',
    code: `from machine import Pin, I2C
led = Pin('P0', Pin.OUT)
i2c = I2C(1)
led.on()
`,
    expectTypes: ['io_steami_pin', 'io_steami_pinOnOff'],
    allowGeneric: true,
    regenMustInclude: ['from machine import I2C\n', "led = Pin('P0', Pin.OUT)\n", 'led.on()\n'],
    regenMustMatch: ['^(?![\\s\\S]*from machine import Pin[\\s\\S]*from machine import Pin)'],
  },
  {
    // A parameter, a loop variable or a name that is not imported from machine: the calls stay code.
    name: 'pin-name-bound-elsewhere-stays-raw',
    code: `from machine import Pin
led = Pin('P0', Pin.OUT)
def allumer(led):
    led.on()
    led.value(1)
for led2 in range(2):
    led2.on()
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['io_steami_pinOnOff', 'io_steami_pinWrite', 'io_steami_pinRead'],
    regenMustInclude: ['led.on()\n', 'led.value(1)\n', 'led2.on()\n'],
  },
  {
    // Pin is not imported from machine: no pin block, the previous conversion stays (it writes the same pin and mode).
    name: 'pin-not-imported-from-machine-keeps-previous-conversion',
    code: `import machine
led = Pin('P0', Pin.OUT)
led.on()
`,
    expectTypes: ['io_writeDigitalPin'],
    allowGeneric: true,
    forbiddenTypes: ['io_steami_pin', 'io_steami_pinOnOff'],
    regenMustInclude: ["led = Pin('P0', Pin.OUT)\n", "p0 = machine.Pin('P0', machine.Pin.OUT)", 'p0.on()\n'],
  },
  // A `Pin(...)` that the pin blocks refuse stays at its place, as code (steamicc/interfaces#331): inside a function it
  // was deleted, at the top of the program it was moved before the statements that come first.
  {
    name: 'pin-refused-assignment-in-function-stays',
    code: `from machine import Pin
led = Pin('P0', Pin.OUT)
relais = None
def activer():
    global relais
    relais = Pin('P2', Pin.OUT)
activer()
led.on()
`,
    expectTypes: [],
    allowGeneric: true,
    regenExact: `from machine import Pin

def activer():
    global relais
    relais = Pin('P2', Pin.OUT)

led = Pin('P0', Pin.OUT)
relais = None
activer()
led.on()
`,
  },
  {
    name: 'pin-refused-assignment-with-parameter-name-stays',
    code: `from machine import Pin
def lire(nom):
    entree = Pin(nom, Pin.IN, Pin.PULL_UP)
    return entree.value()
print(lire('P1'))
`,
    expectTypes: [],
    allowGeneric: true,
    regenExact: `from machine import Pin

def lire(nom):
    entree = Pin(nom, Pin.IN, Pin.PULL_UP)
    return entree.value()

print(str(lire('P1')))
`,
  },
  {
    name: 'pin-reassigned-keeps-order',
    code: `from machine import Pin
led = Pin('P0', Pin.OUT)
led.on()
led = Pin('P1', Pin.OUT)
led.on()
`,
    expectTypes: [],
    allowGeneric: true,
    regenOrder: ["led = Pin('P0', Pin.OUT)\n", 'led.on()\n', "led = Pin('P1', Pin.OUT)\n", 'led.on()\n'],
  },
  {
    name: 'pin-reassigned-on-one-line-keeps-order',
    code: `from machine import Pin
led = Pin('P0', Pin.OUT); led.on(); led = Pin('P1', Pin.OUT); led.on()
`,
    expectTypes: [],
    allowGeneric: true,
    regenOrder: ["led = Pin('P0', Pin.OUT)", 'led.on()', "led = Pin('P1', Pin.OUT)", 'led.on()'],
  },
  {
    name: 'pin-from-variable-name-keeps-order',
    code: `from machine import Pin
nom = 'P0'
led = Pin(nom, Pin.OUT)
led.on()
`,
    expectTypes: [],
    allowGeneric: true,
    regenOrder: ["nom = 'P0'\n", 'led = Pin(nom, Pin.OUT)\n', 'led.on()\n'],
  },
  {
    name: 'pin-changed-mode-keeps-order',
    code: `from machine import Pin
fil = Pin('P0', Pin.OUT)
fil.off()
fil = Pin('P0', Pin.IN)
print(fil.value())
`,
    expectTypes: [],
    allowGeneric: true,
    regenOrder: ["fil = Pin('P0', Pin.OUT)\n", 'fil.off()\n', "fil = Pin('P0', Pin.IN)\n", 'fil.value()'],
  },
  {
    name: 'pin-reassigned-in-if-keeps-order',
    code: `from machine import Pin
led = Pin('P0', Pin.OUT)
led.off()
if True:
    led = Pin('P1', Pin.OUT)
    led.on()
`,
    expectTypes: [],
    allowGeneric: true,
    regenOrder: ["led = Pin('P0', Pin.OUT)\n", 'led.off()\n', "led = Pin('P1', Pin.OUT)\n", 'led.on()\n'],
  },
  {
    name: 'pin-reassigned-in-for-keeps-order',
    code: `from machine import Pin
led = Pin('P0', Pin.OUT)
led.off()
for i in range(2):
    led = Pin('P1', Pin.OUT)
    led.on()
`,
    expectTypes: [],
    allowGeneric: true,
    regenOrder: ["led = Pin('P0', Pin.OUT)\n", 'led.off()\n', "led = Pin('P1', Pin.OUT)\n", 'led.on()\n'],
  },
  {
    name: 'pin-reassigned-in-while-keeps-order',
    code: `from machine import Pin
led = Pin('P0', Pin.OUT)
led.off()
while True:
    led = Pin('P1', Pin.OUT)
    led.on()
    break
`,
    expectTypes: [],
    allowGeneric: true,
    regenOrder: ["led = Pin('P0', Pin.OUT)\n", 'led.off()\n', "led = Pin('P1', Pin.OUT)\n", 'led.on()\n'],
  },
  {
    name: 'pin-reassigned-in-try-keeps-order',
    code: `from machine import Pin
led = Pin('P0', Pin.OUT)
led.off()
try:
    led = Pin('P1', Pin.OUT)
    led.on()
except OSError:
    pass
`,
    expectTypes: [],
    allowGeneric: true,
    regenOrder: ["led = Pin('P0', Pin.OUT)\n", 'led.off()\n', "led = Pin('P1', Pin.OUT)\n", 'led.on()\n'],
  },
  {
    name: 'pin-reassigned-in-class-keeps-order',
    code: `from machine import Pin
led = Pin('P0', Pin.OUT)
led.off()
class R:
    def m(self):
        led = Pin('P1', Pin.OUT)
        led.on()
`,
    expectTypes: [],
    allowGeneric: true,
    regenOrder: ["led = Pin('P0', Pin.OUT)\n", 'led.off()\n', "led = Pin('P1', Pin.OUT)\n", 'led.on()\n'],
  },
  // A method that has the name of a function of the program stays the method call: `led.off()` was written `led.` then
  // `off()` (a second call of the function) by the shared conversion.
  {
    name: 'method-named-like-a-function-of-the-program-stays-a-method',
    code: `from machine import Pin
led = Pin('P0', Pin.OUT)
led = Pin('P1', Pin.OUT)
def off():
    led.off()
off()
`,
    expectTypes: [],
    allowGeneric: true,
    regenExact: `from machine import Pin

def off():
    led.off()

led = Pin('P0', Pin.OUT)
led = Pin('P1', Pin.OUT)
off()
`,
  },
  {
    name: 'method-of-a-parameter-named-like-a-function-stays-a-method',
    code: `def off():
    print('x')
def f(led):
    led.off()
f(1)
off()
`,
    expectTypes: [],
    allowGeneric: true,
    regenExact: `def off():
    print('x')

def f(led):
    led.off()

f(1)
off()
`,
  },
  // Another class of assignment that the conversion leaves without a block was deleted below the top level too.
  {
    name: 'dropped-assignment-in-function-stays-machine-pin',
    code: `import machine
x = None
def activer():
    global x
    x = machine.Pin('P2', machine.Pin.OUT)
activer()
`,
    expectTypes: [],
    allowGeneric: true,
    regenExact: `import machine

def activer():
    global x
    x = machine.Pin('P2', machine.Pin.OUT)

x = None
activer()
`,
  },
  {
    name: 'dropped-assignment-in-function-stays-driver-object',
    code: `from ssd1306 import SSD1306_I2C
x = None
def activer():
    global x
    x = SSD1306_I2C(128, 64, None)
activer()
x.fill(0)
`,
    expectTypes: [],
    allowGeneric: true,
    regenExact: `from ssd1306 import SSD1306_I2C

def activer():
    global x
    x = SSD1306_I2C(128, 64, None)

x = None
activer()
x.fill(0)
`,
  },
  {
    // steamicc/interfaces#331: Blockly writes `entrée` as `entr_C3_A9e` in the blocks, not in a call that stays code.
    name: 'pin-name-that-blockly-rewrites-is-not-a-pin-block',
    code: `from machine import Pin
entrée = Pin('P0', Pin.IN, Pin.PULL_UP)
def rappel(p):
    print('x')
entrée.irq(trigger=Pin.IRQ_FALLING, handler=rappel)
print(entrée.value())
`,
    expectTypes: [],
    forbiddenTypes: ['io_steami_pin', 'io_steami_pinRead'],
    allowGeneric: true,
    regenMustExclude: ['entr_C3_A9e'],
    regenOrder: ["entrée = Pin('P0', Pin.IN, Pin.PULL_UP)\n", 'entrée.irq(trigger=Pin.IRQ_FALLING, handler=rappel)\n', 'entrée.value()'],
  },
  {
    name: 'pin-name-reserved-by-the-generator-is-not-a-pin-block',
    code: `from machine import Pin
input = Pin('P1', Pin.IN)
input.irq(handler=None)
print(input.value())
`,
    expectTypes: [],
    forbiddenTypes: ['io_steami_pin', 'io_steami_pinRead'],
    allowGeneric: true,
    regenMustExclude: ['input2'],
    regenOrder: ["input = Pin('P1', Pin.IN)\n", 'input.irq(handler=None)\n', 'input.value()'],
  },
  {
    // a name that the generator keeps is a pin block, with a call that stays code
    name: 'pin-name-kept-by-the-generator-with-raw-call-is-a-pin-block',
    code: `from machine import Pin
entree = Pin('P0', Pin.IN, Pin.PULL_UP)
entree.irq(handler=None)
print(entree.value())
`,
    expectTypes: ['io_steami_pin', 'io_steami_pinRead'],
    allowGeneric: true,
    regenOrder: ["entree = Pin('P0', Pin.IN, Pin.PULL_UP)\n", 'entree.irq(handler=None)\n', 'entree.value()'],
  },
  {
    // steamicc/interfaces#333: a `match` statement that binds no pin name changes nothing for the pin blocks
    name: 'pin-blocks-in-a-program-with-a-match-statement',
    code: `from machine import Pin
led = Pin('P0', Pin.OUT)
led.on()
x = 3
match x:
    case 1:
        print('un')
    case _:
        print('autre')
`,
    expectTypes: ['io_steami_pin', 'io_steami_pinOnOff'],
    allowGeneric: true,
    regenMustInclude: ["led = Pin('P0', Pin.OUT)", 'led.on()', 'match x:'],
  },
  {
    name: 'plain-output-pin-in-a-program-with-a-match-statement',
    code: `from machine import Pin
led = Pin('P0', mode=Pin.OUT)
led.on()
x = 3
match x:
    case 1:
        print('un')
`,
    expectTypes: ['io_writeDigitalPin'],
    allowGeneric: true,
    regenMustInclude: ["led = Pin('P0', mode=Pin.OUT)", 'p0.on()', 'match x:'],
  },
  {
    // a pattern that can bind the name of the pin: the pin is no longer known, its calls stay code
    name: 'pin-name-bound-by-a-match-capture-stays-code',
    code: `from machine import Pin
led = Pin('P0', mode=Pin.OUT)
led.on()
x = 3
match x:
    case led:
        print('un')
`,
    expectTypes: [],
    forbiddenTypes: ['io_writeDigitalPin', 'io_steami_pinOnOff', 'io_steami_pin'],
    allowGeneric: true,
    regenMustInclude: ["led = Pin('P0', mode=Pin.OUT)", 'led.on()'],
    regenMustExclude: ['p0.on()'],
  },
  {
    name: 'pin-name-bound-by-match-patterns-of-every-form-stays-code',
    code: `from machine import Pin
led = Pin('P0', mode=Pin.OUT)
led.on()
x = [3]
match x:
    case [1, *led]:
        print(led)
    case [led]:
        print(led)
    case [1] | [2] as led:
        print(led)
    case {'a': 1, **led}:
        print(led)
    case int(real=led):
        print(led)
`,
    expectTypes: [],
    forbiddenTypes: ['io_writeDigitalPin', 'io_steami_pinOnOff', 'io_steami_pin'],
    allowGeneric: true,
    regenMustInclude: ["led = Pin('P0', mode=Pin.OUT)", 'led.on()'],
    regenMustExclude: ['p0.on()'],
  },
  {
    // steamicc/interfaces#333: the raw import of Pin (kept for the names it imports with it) is the import of the pin block
    name: 'pin-block-and-a-kept-import-of-pin-import-it-once',
    code: `from machine import Pin, I2C
entree = Pin('P0', Pin.IN, Pin.PULL_UP)
print(entree.value(), Pin.IN)
bus = I2C(1)
`,
    expectTypes: ['io_steami_pin', 'io_steami_pinRead'],
    allowGeneric: true,
    regenExact: `from machine import Pin, I2C

entree = Pin('P0', Pin.IN, Pin.PULL_UP)
print(entree.value(), Pin.IN)
bus = I2C(1)
`,
  },
  {
    // an import of Pin under another name, or of the module, is not the import of the block
    name: 'pin-block-keeps-its-import-next-to-another-import-of-machine',
    code: `from machine import Pin as Broche, I2C
from machine import Pin
entree = Pin('P0', Pin.IN)
print(entree.value(), Broche)
bus = I2C(1)
`,
    expectTypes: ['io_steami_pin', 'io_steami_pinRead'],
    allowGeneric: true,
    regenOrder: ['from machine import Pin as Broche, I2C\n', 'from machine import Pin\n', "entree = Pin('P0', Pin.IN)\n"],
  },
  {
    // steamicc/interfaces#333: an unknown pin of `machine.Pin` / `pyb.Pin` never acts on a pin of the list.
    name: 'machine-pin-unknown-name-calls-stay-raw',
    code: `import machine
x = machine.Pin('P99', machine.Pin.OUT)
x.on()
x.off()
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['io_writeDigitalPin'],
    regenMustExclude: ['p0 = machine.Pin', 'p0.on()', 'p0.off()'],
    regenOrder: ["x = machine.Pin('P99', machine.Pin.OUT)\n", 'x.on()\n', 'x.off()\n'],
  },
  {
    name: 'machine-pin-number-calls-stay-raw',
    code: `import machine
y = machine.Pin(5, machine.Pin.OUT)
y.on()
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['io_writeDigitalPin'],
    regenMustExclude: ['p0 = machine.Pin', 'p0.on()'],
    regenOrder: ['y = machine.Pin(5, machine.Pin.OUT)\n', 'y.on()\n'],
  },
  {
    name: 'pyb-pin-unknown-name-calls-stay-raw',
    code: `import pyb
x = pyb.Pin('P99', pyb.Pin.OUT)
x.on()
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['io_writeDigitalPin'],
    regenMustExclude: ['p0 = machine.Pin', 'p0.on()'],
    regenOrder: ["x = pyb.Pin('P99', pyb.Pin.OUT)\n", 'x.on()\n'],
  },
  {
    name: 'machine-pin-listed-name-is-still-a-digital-write',
    code: `import machine
x = machine.Pin('P3', machine.Pin.OUT)
x.on()
`,
    expectTypes: ['io_writeDigitalPin'],
    allowGeneric: true,
    regenMustInclude: ["p3 = machine.Pin('P3', machine.Pin.OUT)", 'p3.on()'],
  },
  // steamicc/interfaces#333: one name for one variable between the blocks and the code that stays raw
  {
    name: 'builtin-as-a-value-stays-code',
    code: `handler = print
handler('a')
x = max
print(x(1, 2))
`,
    expectTypes: [],
    allowGeneric: true,
    regenMustExclude: ['print2', 'max2'],
    regenOrder: ['handler = print\n', "handler('a')\n", 'x = max\n', 'x(1, 2)'],
  },
  {
    name: 'renamed-name-without-raw-code-stays-a-variable',
    code: `entrée = 3
print(entrée)
`,
    expectTypes: ['variables_set', 'variables_get'],
    regenOrder: ['entr_C3_A9e = 3\n', 'print(str(entr_C3_A9e))\n'],
  },
  {
    name: 'renamed-name-used-by-raw-code-is-code-everywhere',
    code: `entrée = 3
print(entrée)
x = [entrée for _ in range(2)]
print(x)
`,
    expectTypes: [],
    allowGeneric: true,
    regenMustExclude: ['entr_C3_A9e'],
    regenOrder: ['entrée = 3\n', 'print(str(entrée))\n', 'x = [entrée for _ in range(2)]\n', 'print(str(x))\n'],
  },
  {
    name: 'renamed-name-used-by-raw-code-in-a-class-is-code-everywhere',
    code: `entrée = 3
class A:
    def m(self):
        return entrée
print(A().m())
`,
    expectTypes: [],
    allowGeneric: true,
    regenMustExclude: ['entr_C3_A9e'],
    regenOrder: ['entrée = 3\n', 'class A:\n', 'return entrée', 'A().m()'],
  },
  {
    name: 'reserved-name-used-by-raw-code-is-code-everywhere',
    code: `def go(input):
    return [input for _ in range(2)]
input = 3
print(input)
for input in range(2):
    print(input)
`,
    expectTypes: [],
    allowGeneric: true,
    regenMustExclude: ['input2'],
    regenOrder: ['def go(input):\n', 'input = 3\n', 'print(str(input))\n', 'for input in range(2):\n    print(input)'],
  },
  {
    name: 'call-of-a-program-function-named-like-a-math-function',
    code: `def sqrt(a):
    return a * 2

print(sqrt(4))
x = math.sqrt(9)
`,
    expectTypes: ['procedures_callreturn'],
    allowGeneric: true,
    regenMustInclude: ['print(str(sqrt(4)))', 'x = math.sqrt(9)'],
    regenMustExclude: ['math.sqrt(4)'],
  },
  {
    // a parameter named utime: the time calls of the program are not the ones of the blocks
    name: 'utime-as-a-parameter-keeps-time-calls-as-code',
    code: `import utime
def f(utime):
    return utime + 1
print(f(2))
utime.sleep_ms(3)
print(utime.ticks_ms())
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['io_pause', 'io_initChronometer_simple'],
    regenOrder: ['import utime\n', 'def f(utime):\n', 'print(str(f(2)))\n', 'utime.sleep_ms(3)\n', 'print(str(utime.ticks_ms()))'],
  },
  {
    name: 'utime-as-a-variable-keeps-time-calls-as-code',
    code: `import utime
utime = 3
print(utime)
utime.sleep_ms(3)
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['io_pause'],
    regenOrder: ['import utime\n', 'utime = 3\n', 'print(str(utime))\n', 'utime.sleep_ms(3)\n'],
  },
  {
    // the blocks write `utime.sleep_ms(3)` and `utime.ticks_ms()`: not what the program calls when utime is a number
    name: 'utime-as-a-variable-keeps-imported-time-calls-as-code',
    code: `from time import sleep_ms, ticks_ms
utime = 5
sleep_ms(3)
print(ticks_ms() + utime)
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['io_pause', 'io_initChronometer_simple'],
    regenMustExclude: ['utime.sleep_ms', 'utime.ticks_ms'],
    regenOrder: ['utime = 5\n', 'sleep_ms(3)\n', 'ticks_ms()'],
  },
  {
    name: 'utime-module-still-gives-time-blocks',
    code: `import utime
def f():
    import utime
    utime.sleep_ms(3)
utime.sleep_ms(3)
print(utime.ticks_ms())
`,
    expectTypes: ['io_pause', 'io_initChronometer_simple'],
    allowGeneric: true,
  },
  {
    // steamicc/interfaces#333: the parentheses that held the two lines are written again, the code parses
    name: 'multi-line-string-format-keeps-its-parentheses',
    code: `a = 1
x = ('a {} '
  'b'.format(a))
def f(a):
    return ('c {} '
      'd'.format(a))
print(x)
print(f(2))
`,
    expectTypes: [],
    allowGeneric: true,
    regenMustInclude: ["x = ('a {} '\n  'b'.format(a))\n", "return ('c {} '\n      'd'.format(a))\n"],
  },
  {
    name: 'multi-line-call-in-brackets-is-not-wrapped',
    code: `import machine
x = machine.foo(1,
  2).bar
print(x)
`,
    expectTypes: [],
    allowGeneric: true,
    regenMustExclude: ['(machine.foo'],
  },
  {
    // Blockly takes `n` and `N` for one variable and refuses them: they stay code, the rest is converted
    name: 'variables-that-differ-by-case-stay-code',
    code: `n = 1
N = 2
print(n)
print(N)
for Count in range(3):
    print(Count)
count = 4
def f(a, A):
    return a + A
print(f(1, 2))
total = 5
print(total)
`,
    expectTypes: ['variables_set', 'variables_get'],
    allowGeneric: true,
    regenOrder: ['def f(a, A):\n', 'n = 1\n', 'N = 2\n', 'print(str(n))\n', 'print(str(N))\n', 'for Count in range(3):\n    print(Count)\n', 'count = 4\n', 'total = 5\n', 'print(str(total))\n'],
  },
  // steamicc/interfaces#333: nested functions and module-level imports
  {
    name: 'nested-function-with-the-import-of-a-rebound-name-keeps-both-imports',
    code: `from time import sleep_ms
sleep_ms = 4
def dehors():
    from time import sleep_ms
    def dedans():
        sleep_ms(3)
    dedans()
dehors()
`,
    expectTypes: [],
    allowGeneric: true,
    regenExact: `from time import sleep_ms

def dehors():
    from time import sleep_ms
    def dedans():
        sleep_ms(3)
    dedans()

sleep_ms = 4
dehors()
`,
  },
  {
    name: 'module-import-kept-when-a-function-has-the-same-import',
    code: `from time import sleep_ms
sleep_ms = 4
def f():
    from time import sleep_ms
    sleep_ms(3)
f()
`,
    expectTypes: [],
    allowGeneric: true,
    regenExact: `from time import sleep_ms

def f():
    from time import sleep_ms
    sleep_ms(3)

sleep_ms = 4
f()
`,
  },
  {
    name: 'nested-function-reads-a-variable-of-the-outer-function',
    code: `def a():
    n = 3
    def b():
        print(n)
    b()
a()
`,
    expectTypes: [],
    allowGeneric: true,
    regenExact: `def a():
    n = 3
    def b():
        print(n)
    b()

a()
`,
  },
  {
    name: 'nested-function-reads-a-parameter-of-the-outer-function',
    code: `def a(p):
    def b():
        print(p)
    b()
a(1)
`,
    expectTypes: [],
    allowGeneric: true,
    regenExact: `def a(p):
    def b():
        print(p)
    b()

a(1)
`,
  },
  {
    name: 'nested-function-with-nonlocal-stays-in-its-function',
    code: `def a():
    n = 3
    def b():
        nonlocal n
        n = 4
    b()
    print(n)
a()
`,
    expectTypes: [],
    allowGeneric: true,
    regenExact: `def a():
    n = 3
    def b():
        nonlocal n
        n = 4
    b()
    print(n)

a()
`,
  },
  {
    name: 'two-nested-functions-of-the-same-name-stay-in-their-functions',
    code: `def a():
    def b():
        print(1)
    b()
def c():
    def b():
        print(2)
    b()
a()
c()
`,
    expectTypes: [],
    allowGeneric: true,
    regenExact: `def a():
    def b():
        print(1)
    b()

def c():
    def b():
        print(2)
    b()

a()
c()
`,
  },
  {
    name: 'self-contained-nested-function-keeps-its-conversion',
    code: `def a():
    def b():
        print(1)
    b()
a()
`,
    expectTypes: [],
    allowGeneric: true,
    regenExact: `def b():
    print(str(1))

def a():
    b()

a()
`,
  },
  // steamicc/interfaces#333, review of the batch
  {
    // `_` bound only by a raw comprehension or lambda is not the variable of the program: the loop stays blocks
    name: 'name-bound-by-a-raw-comprehension-is-not-a-program-variable',
    code: `for _ in range(3):
    print("x")
l = [0 for _ in range(3)]
m = lambda _: 1
`,
    expectTypes: ['controls_repeat'],
    allowGeneric: true,
    regenMustInclude: ['for count in range(3):\n'],
  },
  {
    // an import on several lines is written once, as one block
    name: 'multi-line-import-is-restored-once',
    code: `from math import (
    sqrt,
    floor,
)
print(sqrt(4))
`,
    expectTypes: ['math_single'],
    allowGeneric: true,
    countTypes: { untranslatable_block: 1 },
    regenMustInclude: ['from math import floor\n'],
  },
  {
    // the blocks write `utime.*`: a variable `time` does not matter when the program only uses utime
    name: 'time-variable-does-not-stop-utime-blocks',
    code: `import utime
time = 3
utime.sleep_ms(3)
print(time + utime.ticks_ms())
`,
    expectTypes: ['io_pause', 'io_initChronometer_simple'],
    allowGeneric: true,
  },
  {
    name: 'function-renamed-by-the-generator-stays-code-with-its-calls',
    code: `def input(p):
    return p + 1
x = [input(i) for i in range(3)]
print(input(2))
`,
    expectTypes: [],
    allowGeneric: true,
    regenMustExclude: ['input2'],
    regenOrder: ['def input(p):\n', 'x = [input(i) for i in range(3)]\n', 'print(str(input(2)))\n'],
  },
  {
    name: 'function-with-an-accent-stays-code-with-its-calls',
    code: `def lire_entrée(p):
    return p + 1
x = [lire_entrée(i) for i in range(3)]
print(lire_entrée(2))
`,
    expectTypes: [],
    allowGeneric: true,
    regenMustExclude: ['entr_C3_A9e'],
    regenOrder: ['def lire_entrée(p):\n', 'x = [lire_entrée(i) for i in range(3)]\n', 'print(str(lire_entrée(2)))\n'],
  },
  {
    name: 'functions-that-differ-by-case-stay-code',
    code: `def Foo():
    print(1)
def foo():
    print(2)
Foo()
foo()
`,
    expectTypes: [],
    allowGeneric: true,
    regenExact: `def Foo():
    print(1)

def foo():
    print(2)

Foo()
foo()
`,
  },
  // END pin blocks
  {
    // steamicc/interfaces#333: the function is kept as code because a raw list calls it, and its body then names
    // `entrée`, which must stay code too: the rule is applied until no new name appears
    name: 'renamed-name-found-in-a-function-kept-as-code',
    code: `entrée = 5
def lire_entrée(p):
    return p + entrée
valeurs = [lire_entrée(i) for i in range(2)]
print(valeurs)
`,
    expectTypes: [],
    allowGeneric: true,
    regenExact: `def lire_entrée(p):
    return p + entrée

entrée = 5
valeurs = [lire_entrée(i) for i in range(2)]
print(str(valeurs))
`,
  },
  // steamicc/interfaces#216: the screen is used by blocks and by a line kept as code: begin() is written once
  {
    name: 'screen-of-blocks-and-raw-code-begins-once',
    code: `from steami import Screen

steami_screen = Screen()
steami_screen.begin()

steami_screen.title('A')
steami_screen.show()
sizes = [steami_screen.width for i in range(2)]
`,
    expectTypes: ['untranslatable_expression'],
    allowGeneric: true,
    regenExact: `from steami import Screen

steami_screen = Screen()
steami_screen.begin()

steami_screen.title('A')
steami_screen.show()
sizes = [steami_screen.width for i in range(2)]
`,
  },
  // steamicc/interfaces#343: a method named like a block that takes its name by its last part (`sleep`) was cut after
  // the dot and read as the bare call: the pause block, its argument lost, a load error and the rest of the program lost
  {
    name: 'method-named-sleep-keeps-its-argument-and-the-rest',
    code: `import foo
foo.sleep(1)
print(2)
print(3)
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['io_pause'],
    regenExact: `import foo

foo.sleep(1)
print(str(2))
print(str(3))
`,
  },
  {
    name: 'method-named-sleep_ms-of-a-variable-stays-code',
    code: `moteur = 1
moteur.sleep_ms(1)
print(2)
`,
    expectTypes: ['variables_set'],
    allowGeneric: true,
    forbiddenTypes: ['io_pause'],
    regenOrder: ['moteur = 1\n', 'moteur.sleep_ms(1)\n', 'print(str(2))\n'],
  },
  {
    name: 'alias-of-the-time-module-stays-code',
    code: `import time as t
t.sleep(1)
print(2)
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['io_pause'],
    regenOrder: ['import time as t\n', 't.sleep(1)\n', 'print(str(2))\n'],
  },
  {
    name: 'method-named-sleep-with-sleep-imported-from-time',
    code: `from time import sleep
sleep(1)
foo.sleep(2)
print(3)
`,
    expectTypes: ['io_pause'],
    allowGeneric: true,
    regenOrder: ['sleep(1)\n', 'foo.sleep(2)\n', 'print(str(3))\n'],
  },
  {
    name: 'method-named-print-is-not-the-print-function',
    code: `foo.print(1)
foo.list(2)
print(3)
`,
    expectTypes: [],
    allowGeneric: true,
    regenExact: `foo.print(1)
foo.list(2)
print(str(3))
`,
  },
  // steamicc/interfaces#343: a function that can end without a value gives None, not a text
  {
    name: 'function-with-a-return-only-in-an-if-ends-with-none',
    code: `def f(a):
    if a:
        return 1
x = f(0)
print(x)
`,
    expectTypes: ['procedures_defreturn', 'procedures_callreturn', 'logic_null'],
    allowGeneric: true,
    forbiddenTypes: ['text'],
    regenExact: `def f(a):
    if a:
        return 1
    return None

x = f(0)
print(str(x))
`,
  },
  {
    name: 'function-with-a-return-in-a-loop-ends-with-none',
    code: `def f(a):
    while True:
        if a:
            return 1
print(f(1))
`,
    expectTypes: ['procedures_defreturn'],
    allowGeneric: true,
    regenMustExclude: ["return ''"],
    regenMustInclude: ['    return None\n'],
  },
  // steamicc/interfaces#343: the type block writes `str(type(n))`, a text: only where a text does the same (a print)
  {
    name: 'type-compared-to-a-class-stays-code',
    code: `n = 3
if type(n) == int:
    print(1)
t = type(n)
print(t == int)
`,
    expectTypes: ['controls_if'],
    allowGeneric: true,
    forbiddenTypes: ['variables_type_of'],
    regenMustInclude: ['if type(n) == int:\n', 't = type(n)\n'],
    regenMustExclude: ['str(type('],
  },
  {
    name: 'type-printed-keeps-its-block',
    code: `n = 3
print(type(n))
`,
    expectTypes: ['variables_type_of'],
    regenMustInclude: ['print(str(type(n)))\n'],
  },
  // steamicc/interfaces#343: a name that the program binds (a variable, a parameter, another import) is not the block
  // of the same name: `sqrt` was replaced by `math.sqrt`, `print` by the builtin
  {
    name: 'variable-named-like-a-math-block-stays-a-call-of-the-variable',
    code: `sqrt = lambda a: a * 2
print(sqrt(4))
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['math_single'],
    regenMustInclude: ['sqrt = lambda a: a * 2\n', 'print(str(sqrt(4)))\n'],
    regenMustExclude: ['math.sqrt', 'import math'],
  },
  {
    name: 'parameter-named-like-a-math-block-stays-a-call-of-the-parameter',
    code: `def g(sqrt):
    return sqrt(4)
print(g(abs))
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['math_single'],
    regenMustInclude: ['def g(sqrt):\n    return sqrt(4)\n'],
    regenMustExclude: ['math.sqrt', 'import math'],
  },
  {
    name: 'name-imported-from-another-module-is-not-the-math-block',
    code: `from mymath import sqrt
print(sqrt(4))
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['math_single'],
    regenMustInclude: ['from mymath import sqrt\n', 'print(str(sqrt(4)))\n'],
    regenMustExclude: ['math.sqrt', 'import math'],
  },
  {
    name: 'name-imported-from-math-stays-the-math-block',
    code: `from math import sqrt
print(sqrt(4))
`,
    expectTypes: ['math_single'],
    allowGeneric: true,
    regenMustInclude: ['math.sqrt(4)'],
  },
  {
    name: 'print-rebound-by-the-program-is-not-the-builtin',
    code: `print = 5
x = 2
print(x)
`,
    expectTypes: [],
    allowGeneric: true,
    forbiddenTypes: ['communication_serialWrite'],
    regenOrder: ['print = 5\n', 'x = 2\n', 'print(x)\n'],
    regenMustExclude: ['print2'],
  },
  // steamicc/interfaces#343: the functions keep the order of the program: a decorated function (kept as code) was written
  // before the function that it uses as a decorator
  {
    name: 'decorated-function-stays-after-its-decorator',
    code: `def deco(f):
    return f

@deco
def g():
    print(1)

g()
`,
    expectTypes: ['procedures_defreturn'],
    allowGeneric: true,
    regenOrder: ['def deco(f):\n', '@deco\ndef g():\n', 'g()\n'],
  },
  {
    name: 'functions-around-a-decorated-function-keep-their-order',
    code: `def a():
    print(1)

@deco
def b():
    print(2)

def deco(f):
    return f

def c():
    print(3)
`,
    expectTypes: ['procedures_defnoreturn'],
    allowGeneric: true,
    regenOrder: ['def a():\n', '@deco\ndef b():\n', 'def deco(f):\n', 'def c():\n'],
  },
  // steamicc/interfaces#343: the docstring and `from __future__` are the first statements of a program: the imports
  // that the blocks write at the head went before them
  {
    name: 'docstring-and-future-import-stay-first',
    code: `"""Program."""
from __future__ import print_function
import os
x = 1
print(x)
`,
    expectTypes: [],
    allowGeneric: true,
    regenOrder: ['"""Program."""\n', 'from __future__ import print_function\n', 'import os\n', 'x = 1\n'],
  },
  {
    name: 'docstring-before-the-imports-stays-first',
    code: `"""Program."""
import os
from machine import Pin
print(1)
`,
    expectTypes: [],
    allowGeneric: true,
    regenOrder: ['"""Program."""\n', 'import os\n', 'from machine import Pin\n', 'print(str(1))\n'],
  },
  // steamicc/interfaces#347: `x = 2.0` was written `x = 2`, an integer
  {
    name: 'floats-with-a-whole-value-stay-floats',
    code: `x = 2.0
y = 1e3
z = -3.0
q = 2.5
n = 2
w = f(1.0, k=2.0)
if x == 2.0:
    n = (x + 1.0) / 4.0
`,
    expectTypes: [],
    allowGeneric: true,
    regenExact: `x = 2.0
y = 1e3
z = -3.0
q = 2.5
n = 2
w = f(1.0, k=2.0)
if x == 2.0:
    n = (x + 1.0) / 4.0
`,
  },
  // steamicc/interfaces#347: a comment at the end of a line went to the next line, the one of a header was lost
  {
    name: 'comments-at-the-end-of-a-line-stay-there',
    code: `def f(a):  # eighth
    return a  # ninth

x = 1  # first
if x:  # second
    print(str(x))  # third
elif f(2):  # elif
    pass  # nothing
else:  # fourth
    # own line in a body
    print(str(2))
# own line
while x < 3:  # sixth
    x = x + 1  # seventh
try:  # try
    f(1)
except OSError:  # except
    x = 2  # last
f(1)  # tenth
`,
    expectTypes: [],
    allowGeneric: true,
    regenExact: `def f(a):  # eighth
    return a  # ninth

x = 1  # first
if x:  # second
    print(str(x))  # third
elif f(2):  # elif
    pass  # nothing
else:  # fourth
    # own line in a body
    print(str(2))
# own line
while x < 3:  # sixth
    x = x + 1  # seventh
try:  # try
    f(1)
except OSError:  # except
    x = 2  # last
f(1)  # tenth
`,
  },
  {
    name: 'comments-after-an-import-a-global-and-an-instance',
    code: `from machine import Pin  # the pin

def g(b):  # head
    global a  # glob
    a = b

p = Pin('P0', Pin.OUT)  # led
a = 1

while True:  # loop
    p.on()  # on
`,
    expectTypes: [],
    allowGeneric: true,
    regenExact: `from machine import Pin  # the pin

def g(b):  # head
    global a  # glob
    a = b

p = Pin('P0', Pin.OUT)  # led
a = 1

while True:  # loop
    p.on()  # on
`,
  },
  // steamicc/interfaces#347: the docstring after the coding line was written after the imports
  {
    name: 'docstring-after-the-coding-line-stays-first',
    code: `# -*- coding: utf-8 -*-
"""Doc."""
import os

x = 1
`,
    expectTypes: [],
    allowGeneric: true,
    regenExact: `# -*- coding: utf-8 -*-
"""Doc."""
import os

x = 1
`,
  },
  // steamicc/interfaces#347: a renamed variable read on a raw line that binds this name in a comprehension or a lambda
  {
    name: 'renamed-variable-beside-a-comprehension-of-the-same-name',
    code: `sum = 4
a, b = [sum for sum in range(3)], sum
`,
    expectTypes: [],
    allowGeneric: true,
    regenExact: `sum2 = 4
a, b = [sum for sum in range(3)], sum2
`,
  },
  {
    name: 'renamed-variable-beside-a-lambda-of-the-same-name',
    code: `sum = 4
a, b = (lambda sum: sum + 1), sum
`,
    expectTypes: [],
    allowGeneric: true,
    regenExact: `sum2 = 4
a, b = lambda sum: sum + 1, sum2
`,
  },
  // steamicc/interfaces#343: a comment inside the brackets of an expression: the operand after it was lost
  // (`x = 1 + # inside`), or the comment itself
  {
    name: 'comment-inside-an-arithmetic-in-parentheses-is-kept',
    code: `x = (1 +
     # inside
     2)
print(x)
`,
    expectTypes: [],
    allowGeneric: true,
    regenExact: `x = (1 +
     # inside
     2)
print(str(x))
`,
  },
  {
    name: 'comment-after-an-operator-in-a-sum-of-three-is-kept',
    code: `x = (
    1 +  # a
    2 +
    3
)
print(x)
`,
    expectTypes: [],
    allowGeneric: true,
    regenExact: `x = (
    1 +  # a
    2 +
    3
)
print(str(x))
`,
  },
  {
    name: 'comment-between-the-items-of-a-list-is-kept',
    code: `x = [1,  # one
     2]
print(x)
print(1,  # one
      2)
`,
    expectTypes: [],
    allowGeneric: true,
    regenMustInclude: ['# one'],
    regenOrder: ['x = [1,', 'print(1,'],
  },
  // steamicc/interfaces#343: a comment inside the brackets of the header of a compound statement
  {
    name: 'comment-in-an-elif-condition-keeps-the-statement',
    code: `x = 5
if x > 9:
    print(1)
elif (x > 1 and  # c
      x < 9):
    print(2)
`,
    expectTypes: [],
    allowGeneric: true,
    regenExact: `x = 5
if x > 9:
    print(1)
elif (x > 1 and  # c
      x < 9):
    print(2)
`,
  },
  {
    name: 'comment-in-a-while-condition-keeps-the-statement',
    code: `x = 5
while (x > 1 and  # c
       x < 9):
    x = x + 1
print(x)
`,
    expectTypes: [],
    allowGeneric: true,
    regenExact: `x = 5
while (x > 1 and  # c
       x < 9):
    x = x + 1
print(str(x))
`,
  },
  {
    name: 'comment-in-the-range-of-a-for-keeps-the-statement',
    code: `for i in range(3,  # c
               5):
    print(i)
`,
    expectTypes: [],
    allowGeneric: true,
    regenExact: `for i in range(3,  # c
               5):
    print(i)
`,
  },
  {
    name: 'comment-in-the-parameters-of-a-def-keeps-the-statement',
    code: `def f(a,  # c
      b):
    return a + b

print(f(1, 2))
`,
    expectTypes: [],
    allowGeneric: true,
    regenExact: `def f(a,  # c
      b):
    return a + b

print(str(f(1, 2)))
`,
  },
  // steamicc/interfaces#343: the decorators and the default values of a function are evaluated when it is defined: a
  // function that reads a name of the module code stays at its place, after that code
  {
    name: 'default-value-reading-a-module-variable-keeps-the-function-in-place',
    code: `level = 3

def f(x=level):
    return x

print(f())
`,
    expectTypes: ['variables_set'],
    allowGeneric: true,
    regenOrder: ['level = 3\n', 'def f(x=level):\n', 'print(str(f()))\n'],
  },
  {
    name: 'decorator-reading-a-module-variable-keeps-the-function-in-place',
    code: `def deco(n):
    return lambda f: f

level = 3

@deco(level)
def g():
    print(1)

g()
`,
    expectTypes: ['variables_set'],
    allowGeneric: true,
    regenOrder: ['def deco(n):\n', 'level = 3\n', '@deco(level)\ndef g():\n', 'g()\n'],
  },
  {
    name: 'default-value-reading-an-import-keeps-the-function-with-the-functions',
    code: `import math

def h(x=math.pi):
    return x

print(h())
`,
    expectTypes: [],
    allowGeneric: true,
    regenOrder: ['import math\n', 'def h(x=math.pi):\n', 'print(str(h()))\n'],
  },
];

const tab = await openEditor({mode: 'mixed'});
try {
  let failed = 0;
  for (const tc of CASES) {
    const res = await tab.evaluate((code) => {
      const ws = Blockly.getMainWorkspace();
      // injectBlocks catches a conversion error, logs it and keeps the previous
      // workspace: record the errors so that a crash cannot pass unnoticed.
      let result = {blockTypes: [], untranslated: [], warnings: []};
      try {
        result = SteamiRoundTrip.toBlocks(code);
      } catch (e) {
        result.warnings.push(String(e));
      }
      // The Python of these blocks as they are, without saving and opening the project
      const regen = (() => { try { return Blockly.Python.workspaceToCode(ws); } catch (e) { return 'ERR: ' + e.message; } })();
      const fields = ws.getAllBlocks(false).flatMap(b => b.inputList.flatMap(i => i.fieldRow
        .filter(f => f.name).map(f => b.type + '.' + f.name + '=' + f.getValue())));
      return {errors: result.warnings, blocks: result.blockTypes, generic: result.untranslated, regen,
        classes: window.Python2Blocks._classes, fields};
    }, tc.code);

    const forbidden = (tc.forbiddenTypes || []).filter(t => res.blocks.includes(t));
    const missing = tc.expectTypes.filter(t => !res.blocks.includes(t));
    const regenMissing = (tc.regenMustInclude || []).filter(s => !res.regen.includes(s));
    const regenUnmatched = (tc.regenMustMatch || []).filter(r => !new RegExp(r).test(res.regen));
    const regenUnexpected = (tc.regenMustExclude || []).filter(s => res.regen.includes(s));
    // regenExact: the whole text; regenOrder: the lines in this order, each after the previous one (a moved line fails)
    const regenDifferent = tc.regenExact !== undefined && res.regen !== tc.regenExact;
    const regenMisordered = (() => {
      let from = 0;
      for (const s of tc.regenOrder || []) {
        const at = res.regen.indexOf(s, from);
        if (at < 0) return s;
        from = at + s.length;
      }
      return null;
    })();
    const miscounted = Object.entries(tc.countTypes || {})
      .filter(([t, n]) => res.blocks.filter(b => b === t).length !== n)
      .map(([t, n]) => `${t}: ${res.blocks.filter(b => b === t).length} instead of ${n}`);
    const genericMissing = (tc.genericMustInclude || []).filter(g => !res.generic.includes(g));
    const fieldsMissing = (tc.fieldsMustInclude || []).filter(f => !res.fields.includes(f));
    const fieldsUnexpected = (tc.fieldsMustExclude || []).filter(f => res.fields.includes(f));
    const ok = fieldsMissing.length === 0 && fieldsUnexpected.length === 0 && (tc.allowGeneric || res.generic.length === 0) && missing.length === 0
      && forbidden.length === 0 && regenMissing.length === 0 && regenUnmatched.length === 0
      && regenUnexpected.length === 0 && !regenDifferent && regenMisordered === null && res.errors.length === 0 && miscounted.length === 0
      && genericMissing.length === 0;
    console.log(`${ok ? 'PASS' : 'FAIL'} ${tc.name} (${res.blocks.length} blocks, generic=${res.generic.length}, missing=${missing.length})`);
    if (!ok) {
      failed += 1;
      if (res.generic.length) console.log('  generic:', res.generic);
      if (missing.length) console.log('  missing:', missing);
      if (forbidden.length) console.log('  forbidden:', forbidden);
      if (regenMissing.length) console.log('  regen missing:', regenMissing);
      if (regenUnmatched.length) console.log('  regen unmatched:', regenUnmatched);
      if (regenUnexpected.length) console.log('  regen unexpected:', regenUnexpected);
      if (regenDifferent) console.log('  regen differs from:\n' + tc.regenExact);
      if (regenMisordered !== null) console.log('  regen out of order or missing after the previous line:', JSON.stringify(regenMisordered));
      if (miscounted.length) console.log('  miscounted:', miscounted);
      if (genericMissing.length) console.log('  generic missing:', genericMissing);
      if (fieldsMissing.length) console.log('  fields missing:', fieldsMissing);
      if (fieldsUnexpected.length) console.log('  fields unexpected:', fieldsUnexpected);
      if (res.errors.length) console.log('  errors:', res.errors);
      console.log('  classes:', res.classes);
      console.log('  regen:\n' + res.regen);
    }
  }

  // steamicc/interfaces#343: a method of any object that has the name of a block (the names that the blocks take by
  // their last part: every name of the prototype blocks) is a call that nothing translates: nothing lost, the same text
  {
    const names = await tab.evaluate(`(async () => {
      const u = (await import('/openInterface/interfaces/assets/js/code2blocks/python/utils/utils.js')).default;
      return Object.keys(u.prototypeBlocks).filter(name => /^[A-Za-z_]\\w*$/.test(name));
    })()`);
    const convert = (code) => tab.evaluate(`(async () => {
      const p2b = window.Python2Blocks; const ws = Blockly.getMainWorkspace();
      const errors = []; const consoleError = console.error; console.error = (...args) => { errors.push(args.map(String).join(' ')); };
      ws.clear(); p2b.code = ${JSON.stringify(code)};
      try { p2b.injectBlocks(); } catch (e) { errors.push(String(e)); } finally { console.error = consoleError; }
      const regen = (() => { try { return Blockly.Python.workspaceToCode(ws); } catch (e) { return 'ERR: ' + e.message; } })();
      return {errors, regen};
    })()`);
    // the shapes of a method call: statement, value, argument of print, condition, no argument, chain, in a function
    const shapes = [
      (n) => `import foo\nfoo.${n}(1)\nprint(2)\n`,
      (n) => `import foo\nr = foo.${n}(3)\nprint(r)\n`,
      (n) => `import foo\nprint(foo.${n}(1))\nprint(2)\n`,
      (n) => `import foo\nif foo.${n}(1.5):\n    print(2)\n`,
      (n) => `import foo\nfoo.${n}()\nprint(2)\n`,
      (n) => `import foo\nr = foo.${n}()\nprint(r)\n`,
      (n) => `import foo\na = foo\na.b.${n}(1)\nprint(2)\n`,
      (n) => `import foo\ndef f(x):\n    return foo.${n}(x)\nprint(f(2))\n`,
    ];
    const broken = [];
    for (const shape of shapes) {
      const reference = (await convert(shape('zzz_unknown'))).regen;
      // `title` is a method of text with its own block, which takes no argument: `foo.title(1)` is not a program
      for (const name of names.filter((n) => n !== 'title')) {
        const res = await convert(shape(name));
        if (res.errors.length || res.regen !== reference.replaceAll('zzz_unknown', name)) {
          broken.push(`${name} in ${JSON.stringify(shape('N'))}: ${JSON.stringify(res.regen)} ${res.errors.join(' ')}`);
        }
      }
    }
    // a method called on the module that the program imports under another name stays code too
    const aliased = (await convert('import cmath\nprint(cmath.sqrt(-4))\nr = cmath.round(1.5)\n')).regen;
    if (aliased !== 'import cmath\n\nprint(str(cmath.sqrt(-4)))\nr = cmath.round(1.5)\n') broken.push('cmath: ' + JSON.stringify(aliased));
    const familyOk = names.length > 100 && broken.length === 0;
    console.log(`${familyOk ? 'PASS' : 'FAIL'} method-named-like-a-block-is-kept-as-code (${names.length} names)`);
    if (!familyOk) {
      failed += 1;
      console.log('  names:', names.length, '\n  broken:\n   ' + broken.join('\n   '));
    }
  }

  // steamicc/interfaces#343: when the blocks cannot be created (an error of Blockly that no rule foresaw), the whole
  // program stays as code: the blocks that were created before the error must not stand for the program
  {
    const program = 'import foo\nx = 1\nprint(x)\nprint(2)\n';
    const res = await tab.evaluate(`(async () => {
      const p2b = window.Python2Blocks; const ws = Blockly.getMainWorkspace();
      const errors = []; const consoleError = console.error; console.error = (...args) => { errors.push(args.map(String).join(' ')); };
      const original = Blockly.Xml.domToWorkspace;
      // the error comes after the first blocks were created, as the load error of a block that does not connect
      Blockly.Xml.domToWorkspace = function (xml, workspace) { original.call(this, xml, workspace); throw new Error('simulated'); };
      ws.clear(); p2b.code = ${JSON.stringify(program)};
      try { p2b.injectBlocks(); } catch (e) { errors.push(String(e)); } finally { console.error = consoleError; Blockly.Xml.domToWorkspace = original; }
      return {errors, blocks: ws.getAllBlocks(false).map(b => b.type), regen: Blockly.Python.workspaceToCode(ws)};
    })()`);
    const ok = res.regen === program && res.blocks.join() === 'untranslatable_block' && res.errors.length === 1;
    console.log(`${ok ? 'PASS' : 'FAIL'} a failed injection keeps the whole program as code`);
    if (!ok) {
      failed += 1;
      console.log('  blocks:', res.blocks, '\n  errors:', res.errors, '\n  regen:\n' + res.regen);
    }
  }

  // steamicc/interfaces#343: the block that holds the whole program must survive a save and a reload with another
  // block above it: the interface disables every top block but the first one that it does not know as the program
  {
    const programs = [
      'import foo\nx = 1\nprint(x)\nprint(2)\n',
      'def g(a):\n    return a + 1\n\nprint(g(1))\n',
      '"""Doc."""\nimport os\nfrom machine import Pin\n\nclass A:\n    def f(self):\n        return 1\n\ndef g(a):\n    return a + 1\n\nwhile True:\n    print(g(2))\n',
    ];
    const bad = [];
    for (const program of programs) {
      const res = await tab.evaluate(`(async () => {
        const p2b = window.Python2Blocks; const ws = Blockly.getMainWorkspace();
        const original = Blockly.Xml.domToWorkspace;
        const consoleError = console.error; console.error = () => {};
        Blockly.Xml.domToWorkspace = function (xml, workspace) { original.call(this, xml, workspace); throw new Error('simulated'); };
        ws.clear(); p2b.code = ${JSON.stringify(program)};
        try { p2b.injectBlocks(); } catch (e) {} finally { console.error = consoleError; Blockly.Xml.domToWorkspace = original; }
        const saved = Blockly.Xml.domToText(Blockly.Xml.workspaceToDom(ws));
        ws.clear();
        // another block above the saved one
        const above = '<block type="on_start" x="0" y="0"></block>';
        const xml = Blockly.utils.xml.textToDom(saved.replace(/<xml[^>]*>/, (open) => open + above));
        original.call(Blockly.Xml, xml, ws);
        // the interface disables the blocks when it hears the creation of the blocks
        await new Promise((resolve) => setTimeout(resolve, 600));
        const kept = ws.getAllBlocks(false).filter(b => b.type === 'untranslatable_block');
        return {enabled: kept.map(b => b.isEnabled()), regen: Blockly.Python.workspaceToCode(ws), warning: kept.length > 0 && kept[0].getIcon && Boolean(kept[0].getIcon('warning'))};
      })()`);
      if (res.enabled.length !== 1 || !res.enabled[0] || res.regen !== program) bad.push(JSON.stringify({program, ...res}));
    }
    console.log(`${bad.length === 0 ? 'PASS' : 'FAIL'} the block of a program kept whole as code is not disabled after a reload`);
    if (bad.length) {
      failed += 1;
      console.log('  ' + bad.join('\n  '));
    }
  }

  // steamicc/interfaces#333: a template with an escape gives exactly the same text once the blocks write it back: the
  // program and the regenerated program print the same bytes under CPython.
  const FORMAT_ESCAPE_PROGRAMS = [
    "a = 1\nprint('x\\n{}'.format(a))\n",
    "a = 'v'\nprint('{}\\ty\\t{}'.format(a, a))\n",
    "a = 'v'\nprint('\\\\{}\\\\'.format(a))\n",
    "a = 'v'\nprint('it\\'s {}'.format(a))\n",
    "a = 'v'\nprint(\"say \\\"{}\\\" it's\".format(a))\n",
    "a = 'v'\nprint(r'x\\n{}\\\\'.format(a))\n",
    "a = 'v'\nprint(r'\\'{}'.format(a))\n",
    "a = 'v'\nprint('{{\\n}}{}'.format(a))\n",
    "a = 2.5\nprint('\\tt={:.1f}\\n'.format(a), end='')\n",
    "a = 'v'\nprint('''l1\\nl2 {}\n l3'''.format(a))\n",
    "a = 'v'\nprint('é\\n{}'.format(a))\n",
  ];
  for (const program of FORMAT_ESCAPE_PROGRAMS) {
    const regen = await tab.evaluate(`(() => {
      const p2b = window.Python2Blocks;
      const ws = Blockly.getMainWorkspace();
      ws.clear();
      p2b.code = ${JSON.stringify(program)};
      try {
        p2b.injectBlocks();
        return Blockly.Python.workspaceToCode(ws);
      } catch (e) {
        return 'ERR: ' + e.message;
      }
    })()`);
    const before = spawnSync('python3', ['-I', '-c', program], {encoding: 'utf8', timeout: 20000});
    const after = regen.startsWith('ERR: ') ? null : spawnSync('python3', ['-I', '-c', regen], {encoding: 'utf8', timeout: 20000});
    const ok = after !== null && before.status === 0 && after.status === 0 && before.stdout === after.stdout;
    console.log(`${ok ? 'PASS' : 'FAIL'} the template of a format() writes the same text after the blocks: ${JSON.stringify(program).slice(0, 60)}`);
    if (!ok) {
      failed += 1;
      console.log(JSON.stringify(before.stdout), after ? JSON.stringify(after.stdout + after.stderr) : '', '\n' + regen);
    }
  }

  // steamicc/interfaces#333: the import of Pin written by the pin block depends on the program as it is now: it is written
  // again when the kept import is deleted.
  {
    const imports = await tab.evaluate(`(() => {
      const p2b = window.Python2Blocks;
      const ws = Blockly.getMainWorkspace();
      ws.clear();
      p2b.code = ${JSON.stringify("from machine import Pin, I2C\nentree = Pin('P0', Pin.IN)\nprint(entree.value(), Pin.IN)\nbus = I2C(1)\n")};
      p2b.injectBlocks();
      const count = () => (Blockly.Python.workspaceToCode(ws).match(/^from machine import .*\\bPin\\b.*$/gm) || []);
      const before = count();
      const raw = ws.getAllBlocks(false).find(b => b.type === 'untranslatable_block' && /^from machine import/.test(b.getFieldValue('CODE')));
      raw.dispose(true);
      return {before, after: count()};
    })()`);
    const ok = imports.before.length === 1 && imports.before[0] === 'from machine import Pin, I2C'
      && imports.after.length === 1 && imports.after[0] === 'from machine import Pin';
    console.log(`${ok ? 'PASS' : 'FAIL'} the pin block imports Pin again when the kept import of machine is deleted`);
    if (!ok) {
      failed += 1;
      console.log(JSON.stringify(imports));
    }
  }

  // steamicc/interfaces#333: the decimals of a saved project outside 0..6 are limited by the block, and the block says so
  {
    const results = await tab.evaluate(`(async () => {
      const ws = Blockly.getMainWorkspace();
      const out = {};
      for (const saved of ['9', '-2', '2.5', '3', 'abc']) {
        ws.clear();
        const xml = '<xml><block type="variables_set"><field name="VAR">t</field><value name="VALUE"><block type="text_steami_formatDecimals">'
          + '<field name="DECIMALS">' + saved + '</field><value name="VALUE"><block type="math_number"><field name="NUM">1</field></block></value>'
          + '</block></value></block></xml>';
        Blockly.Xml.domToWorkspace(Blockly.utils.xml.textToDom(xml), ws);
        const block = ws.getAllBlocks(false).find(b => b.type === 'text_steami_formatDecimals');
        const warning = () => (block.getIcon?.(Blockly.icons.IconType.WARNING) || block.warning)?.getText?.() || null;
        const before = warning();
        const code = Blockly.Python.workspaceToCode(ws).trim();
        let after = before;
        if (saved === '9') {
          block.setFieldValue('2', 'DECIMALS');
          await new Promise(resolve => setTimeout(resolve, 100));
          after = warning();
        }
        out[saved] = {before, after, code};
      }
      return out;
    })()`);
    const warned = (saved, kept) => results[saved].before?.includes(saved) && results[saved].before.includes(kept);
    const ok = warned('9', '6') && warned('-2', '0') && warned('2.5', '3') && results.abc.before
      && results['3'].before === null && results['9'].after === null
      && results['9'].code === "t = '{:.6f}'.format(1)" && results['-2'].code === "t = '{:.0f}'.format(1)";
    console.log(`${ok ? 'PASS' : 'FAIL'} the decimals of a saved project outside 0..6 are limited with a warning on the block`);
    if (!ok) {
      failed += 1;
      console.log(JSON.stringify(results, null, 1));
    }
  }

  const stableLoad = await tab.evaluate(`(() => {
    const ws = Blockly.getMainWorkspace();
    const xml = '<xml><block type="on_start" id="start" x="20" y="20"></block>' +
      '<block type="procedures_defreturn" id="procedure" x="200" y="20"></block></xml>';
    const load = Blockly.Xml.domToWorkspace;
    Blockly.Xml.domToWorkspace = function (dom, workspace) {
      const ids = load(dom, workspace);
      // Reproduce a render-time bump moving the start block below the procedure.
      const start = workspace.getBlockById('start');
      const pos = start.getRelativeToSurfaceXY();
      start.moveBy(40 - pos.x, 100 - pos.y);
      return ids;
    };
    try {
      SteamiRoundTrip.openBlocks(xml);
    } finally {
      Blockly.Xml.domToWorkspace = load;
    }
    return ws.getTopBlocks(true).map(b => b.id).join(',') === 'start,procedure';
  })()`);
  console.log(`${stableLoad ? 'PASS' : 'FAIL'} XML reload keeps saved top block order`);
  if (!stableLoad) failed += 1;

  // The log blocks of the beta (communication_log_*) write through steami.UsbFile; the toolbox of the beta lists them
  // next to the USB blocks, saved projects load them too.
  const legacyLog = await tab.evaluate(`(() => {
    const ws = Blockly.getMainWorkspace();
    ws.clear();
    const xml = '<xml><block type="on_start" x="20" y="20"><statement name="DO">' +
      '<block type="communication_log_setLabel"><mutation items="2"></mutation>' +
      '<value name="ADD0"><block type="text"><field name="TEXT">Temp "C"</field></block></value>' +
      '<value name="ADD1"><block type="math_number"><field name="NUM">3</field></block></value>' +
      '<next><block type="communication_log_addData"><mutation items="1"></mutation>' +
      '<value name="ADD0"><block type="math_number"><field name="NUM">21</field></block></value>' +
      '<next><block type="communication_log_deleteLogs"></block></next></block></next>' +
      '</block></statement></block></xml>';
    try {
      SteamiRoundTrip.openBlocks(xml);
      const toolbox = JSON.stringify(TOOLBOX_VITTASCIENCE_CONTENT) + JSON.stringify(TOOLBOX_SCRATCH_CONTENT);
      return {types: ws.getAllBlocks(false).map(b => b.type), code: Blockly.Python.workspaceToCode(ws),
        inToolbox: /communication_log_(setLabel|addData|deleteLogs)/.test(toolbox)};
    } catch (e) {
      return {error: e.message};
    }
  })()`);
  const legacyOk = !legacyLog.error && legacyLog.inToolbox && legacyLog.types.includes('communication_log_deleteLogs') &&
    [
      'from steami import UsbFile',
      "steami_usbfile.set_name('DATA', 'CSV')",
      "steami_usbfile.write_line(str('Temp \"C\"') + ',' + str(3))",
      'steami_usbfile.write_line(str(21))',
      'steami_usbfile.clear()',
    ].every(s => legacyLog.code.includes(s)) &&
    !/DaplinkBridge|machine\.I2C|log_erase/.test(legacyLog.code);
  console.log(`${legacyOk ? 'PASS' : 'FAIL'} legacy log blocks load and write through UsbFile`);
  if (!legacyOk) {
    failed += 1;
    console.log(legacyLog.error ?? legacyLog.code);
  }

  // Block XML for the clear()/show() cases (steamicc/interfaces#101): each
  // helper takes the XML of the blocks that follow it.
  const stmt = (type, inner = '', attrs = '') => next =>
    `<block type="${type}"${attrs}>${inner}${next ? `<next>${next}</next>` : ''}</block>`;
  const seq = (...blocks) => blocks.reduceRight((next, b) => b(next), '');
  const textXml = s => `<block type="text"><field name="TEXT">${s}</field></block>`;
  const cond = name => `<block type="variables_get"><field name="VAR">${name}</field></block>`;
  const clear = stmt('display_steami_clearOledScreen');
  const show = stmt('display_steami_refreshScreen');
  const title = (s, value = textXml(s)) => stmt('display_steami_showTitle', `<value name="TEXT">${value}</value>`);
  const setVar = (name, value) => stmt('variables_set', `<field name="VAR">${name}</field>` +
    `<value name="VALUE"><block type="math_number"><field name="NUM">${value}</field></block></value>`);
  const pause = (attrs = '') => stmt('io_pause', '<field name="UNIT">MILLI</field>' +
    '<value name="TIME"><block type="math_number"><field name="NUM">500</field></block></value>', attrs);
  const flow = kind => stmt('controls_flow_statements', `<field name="FLOW">${kind}</field>`);
  const raw = code => stmt('untranslatable_block', `<field name="CODE">${code}</field>`);
  // if/elif.../else: one condition per branch in `branches`, `otherwise` is the else chain.
  const ifBlock = (branches, otherwise) => stmt('controls_if',
    `<mutation elseif="${branches.length - 1}" else="${otherwise === undefined ? 0 : 1}"></mutation>` +
    branches.map((body, i) => `<value name="IF${i}">${cond('c' + i)}</value><statement name="DO${i}">${body}</statement>`).join('') +
    (otherwise === undefined ? '' : `<statement name="ELSE">${otherwise}</statement>`));
  const loop = (type, body) => stmt(type, type === 'controls_repeat'
    ? `<value name="TIMES"><block type="math_number"><field name="NUM">3</field></block></value><statement name="DO">${body}</statement>`
    : `<field name="MODE">WHILE</field><value name="BOOL">${cond('c')}</value><statement name="DO">${body}</statement>`);
  const numXml = n => `<block type="math_number"><field name="NUM">${n}</field></block>`;
  const print = name => stmt('communication_serialWrite', `<value name="TEXT">${cond(name)}</value>`);
  // « [Radio] si une chaîne / un nombre / une valeur est reçu(e) » around the blocks of `body` (a chain of XML).
  const radioReceive = (kind, variable, body, attrs = '') => {
    const fields = kind === 'onValue'
      ? '<field name="VAR_NAME">name</field><field name="VAR_VALUE">value</field>'
      : `<field name="VAR">${variable}</field>`;
    const chain = typeof body === 'function' ? body(null) : body;
    const type = { onString: 'onRadioDataReceived', onNumber: 'onRadioNumberReceived', onValue: 'onRadioValueReceived' }[kind];
    return stmt(`communication_steami_${type}`, `${fields}<statement name="DO">${chain}</statement>`, attrs);
  };
  // The clear() of the blocks followed by a show(), at any indentation.
  const CLEAR_THEN_SHOW = /steami_screen\.clear\([^)]*\)\n\s*steami_screen\.show\(\)/;

  // `x = name()`, a function of the program, and the program that calls `mesurer` between a clear and a show.
  const callTo = name => stmt('variables_set', '<field name="VAR">x</field>' +
    `<value name="VALUE"><block type="procedures_callreturn"><mutation name="${name}"></mutation></block></value>`);
  const returned = () => stmt('procedures_simple_return', `<value name="VALUE">${numXml(0)}</value>`);
  const defining = (name, body) => `<block type="procedures_defreturn"><field name="NAME">${name}</field>` +
    `<statement name="STACK">${body}</statement><value name="RETURN">${numXml(1)}</value></block>`;
  const callAfterClear = seq(clear, callTo('mesurer'), show);

  // Block programs whose generated code depends on the neighbouring blocks.
  const GENERATED = [
    {
      name: 'claim without chip imports Chip',
      xml: '<block type="io_steami_claimChip"></block>',
      include: ['from steami import Chip', 'Steami.claim(Chip.BME280)'],
    },
    {
      name: 'claim status without chip imports Chip',
      xml: '<block type="variables_set"><field name="VAR">ok</field>' +
        '<value name="VALUE"><block type="io_steami_getClaimStatus"></block></value></block>',
      include: ['from steami import Chip', 'ok = Steami.claim(Chip.BME280)'],
    },
    {
      name: 'clear shows when the only show is in a branch',
      xml: '<block type="display_steami_clearOledScreen"><next><block type="controls_if">' +
        '<value name="IF0"><block type="logic_boolean"><field name="BOOL">FALSE</field></block></value>' +
        '<statement name="DO0"><block type="display_steami_refreshScreen"></block></statement></block></next></block>',
      include: ['steami_screen.clear()\nsteami_screen.show()\nif False:'],
    },
    {
      name: 'clear leaves the show to the drawing that follows',
      xml: '<block type="display_steami_clearOledScreen"><next><block type="display_steami_showTitle">' +
        '<value name="TEXT"><block type="text"><field name="TEXT">T</field></block></value>' +
        '<next><block type="display_steami_refreshScreen"></block></next></block></next></block>',
      include: ["steami_screen.clear()\nsteami_screen.title('T')\nsteami_screen.show()"],
    },
    // clear() needs no show() of its own: every path shows the screen next.
    {
      name: 'clear leaves the show to a show after an if without else',
      xml: seq(clear, ifBlock([title('A')(null)]), show),
      include: ["steami_screen.clear()\nif c0:\n    steami_screen.title('A')\nsteami_screen.show()"],
      exclude: [CLEAR_THEN_SHOW],
    },
    {
      // openInterface/steami/examples/07-temperature-barre-ecran.py
      name: 'clear leaves the show to a show after an if/else that computes and draws',
      xml: seq(clear, title('T'), ifBlock([title('A')(null)], seq(setVar('temp', 21), title('B'),
        stmt('display_steami_showBar', `<value name="VALUE">${cond('temp')}</value>`))), show),
      include: ["steami_screen.clear()\nsteami_screen.title('T')\nif c0:", 'temp = 21', '\nsteami_screen.show()'],
      exclude: [CLEAR_THEN_SHOW],
    },
    {
      name: 'clear leaves the show to every branch of an if/elif/else',
      xml: seq(clear, ifBlock([seq(title('A'), show), seq(title('B'), show)], seq(title('C'), show))),
      include: ["steami_screen.clear()\nif c0:\n    steami_screen.title('A')\n    steami_screen.show()\nelif c1:"],
      exclude: [CLEAR_THEN_SHOW],
    },
    {
      // Without a colour and with the box unticked, the code of the drawings is
      // the one written before the colours (steamicc/interfaces#151).
      name: 'drawings without colour write no color= nor fill=',
      xml: '<block type="display_steami_drawRectangle"><field name="FILL">FALSE</field><next>' +
        '<block type="display_steami_drawCircle"><next><block type="display_steami_showValue"><next>' +
        '<block type="display_steami_showGauge"><next><block type="display_steami_drawOledLine"><next>' +
        '<block type="display_steami_addOledText"></block></next></block></next></block></next></block></next>' +
        '</block></next></block>',
      include: ['steami_screen.rect(steami_screen.u(0), steami_screen.u(0), steami_screen.u(0), steami_screen.u(0))\n',
        'steami_screen.circle(steami_screen.u(0), steami_screen.u(0), steami_screen.u(0))\n',
        "steami_screen.value(0, unit=str(''))\n", 'steami_screen.gauge(0, 0, 100)\n',
        'steami_screen.line(steami_screen.u(0), steami_screen.u(0), steami_screen.u(0), steami_screen.u(0))\n',
        "steami_screen.text(str(''), at=(steami_screen.u(0), steami_screen.u(0)))\n"],
      exclude: ['color=', 'fill=', 'steami_screen import'],
    },
    {
      name: 'colour blocks write an RGB tuple, the colour block of the beta too',
      xml: '<block type="display_steami_drawRectangle"><field name="FILL">FILLED</field>' +
        '<value name="COLOR"><block type="display_steami_getColorRGB">' +
        '<value name="R"><block type="math_number"><field name="NUM">255</field></block></value>' +
        '<value name="G"><block type="math_number"><field name="NUM">165</field></block></value>' +
        '<value name="B"><block type="math_number"><field name="NUM">0</field></block></value></block></value><next>' +
        '<block type="display_steami_addTextAt"><field name="AT">S</field>' +
        '<value name="TEXT"><block type="text"><field name="TEXT">a</field></block></value>' +
        '<value name="COLOR"><block type="colour_picker"><field name="COLOUR">#ffff55</field></block>' +
        '</value></block></next></block>',
      include: ['steami_screen.u(0), color=(255, 165, 0), fill=True)\n',
        "steami_screen.text('a', at='S', color=(255, 255, 85))\n"],
      // One run of drawings: a single show(), after the text.
      exclude: ['from steami_screen import', /fill=True\)\n\s*steami_screen\.show/],
    },
    {
      name: 'clear leaves the show to nested if/else branches',
      xml: seq(clear, ifBlock([seq(ifBlock([show(null)], show(null)))], seq(title('C'), show))),
      include: ['steami_screen.clear()\nif c0:\n    if c0:\n        steami_screen.show()\n    else:\n        steami_screen.show()\nelse:'],
      exclude: [CLEAR_THEN_SHOW],
    },
    {
      name: 'clear leaves the show to a branch that leaves after showing',
      xml: loop('controls_repeat', seq(clear, ifBlock([seq(title('A'), show, flow('CONTINUE'))]), title('B'), show))(null),
      include: ["    steami_screen.clear()\n    if c0:\n        steami_screen.title('A')\n        steami_screen.show()\n        continue"],
      exclude: [CLEAR_THEN_SHOW],
    },
    {
      name: 'clear leaves the show to a block that shows its text',
      xml: seq(clear, stmt('display_steami_addOledText', `<value name="TEXT">${textXml('A')}</value>`)),
      include: ['steami_screen.clear()\nsteami_screen.text('],
      exclude: [CLEAR_THEN_SHOW],
    },
    {
      name: 'clear skips a disabled pause before the show',
      xml: seq(clear, pause(' disabled="true"'), show),
      include: ['steami_screen.clear()\nsteami_screen.show()'],
      exclude: [/sleep/, 'steami_screen.show()\nsteami_screen.show()'],
    },
    {
      name: 'clear leaves the show to a show after a repeat loop that draws',
      xml: seq(clear, loop('controls_repeat', title('A')(null)), show),
      include: ['steami_screen.clear()\nfor ', "  steami_screen.title('A')\nsteami_screen.show()"],
      exclude: [CLEAR_THEN_SHOW],
    },
    {
      name: 'clear at the end of an if branch leaves the show to a show after the if',
      xml: seq(ifBlock([seq(title('A'), clear)]), show),
      include: ['if c0:', '  steami_screen.clear()\nsteami_screen.show()'],
      exclude: [/steami_screen\.clear\(\)\n  steami_screen\.show\(\)/],
    },
    {
      name: 'clear leaves the show to raw drawing code on the screen of the blocks',
      xml: seq(raw('ecran = steami_screen'), clear, raw('ecran.graph([1, 2], min_val=0, max_val=3, color=RED)'), show),
      include: ['steami_screen.clear()\necran.graph('],
      exclude: [CLEAR_THEN_SHOW],
    },
    {
      // wiki_steami docs/software/blocs/carte.md: a print between the clear and the drawing
      name: 'clear leaves the show to a show after a print to the serial port',
      xml: seq(clear, stmt('communication_serialWrite', `<value name="TEXT">${textXml('V1c')}</value>`), title('A'),
        ifBlock([title('B')(null)], title('C')(null)), show),
      include: ["steami_screen.clear()\nprint('V1c')\nsteami_screen.title('A')"],
      exclude: [CLEAR_THEN_SHOW],
    },
    {
      name: 'clear shows before a graph print, which pauses',
      xml: seq(clear, stmt('communication_graphSerialWrite', '<mutation items="0"></mutation>'), show),
      include: ['steami_screen.clear()\nsteami_screen.show()\nprint('],
    },
    {
      name: 'background leaves the show to the drawing that follows',
      xml: seq(stmt('display_steami_setOledBackground', '<field name="BACKGROUND">1</field>'), title('A'), show),
      include: ["steami_screen.clear((255, 255, 255))\nsteami_screen.title('A')\nsteami_screen.show()"],
      exclude: [CLEAR_THEN_SHOW],
    },
    // clear() keeps its show(): some path waits or leaves before any show.
    {
      name: 'clear shows when one branch of an if/else has no show',
      xml: seq(clear, ifBlock([show(null)], title('B')(null))),
      include: ['steami_screen.clear()\nsteami_screen.show()\nif c0:'],
    },
    {
      name: 'clear shows when a branch leaves before the show',
      xml: loop('controls_repeat', seq(clear, ifBlock([flow('BREAK')(null)]), show))(null),
      include: ['    steami_screen.clear()\n    steami_screen.show()\n    if c0:\n        break'],
    },
    {
      name: 'clear shows before a pause',
      xml: seq(clear, pause(), show),
      include: ['steami_screen.clear()\nsteami_screen.show()\nutime.sleep_ms(500)\nsteami_screen.show()'],
    },
    {
      name: 'clear shows when a branch pauses before the show',
      xml: seq(clear, ifBlock([pause()(null)]), show),
      include: ['steami_screen.clear()\nsteami_screen.show()\nif c0:'],
    },
    {
      name: 'clear shows when the only show is in a while loop',
      xml: seq(clear, loop('controls_whileUntil', show(null))),
      include: ['steami_screen.clear()\nsteami_screen.show()\nwhile c:'],
    },
    {
      name: 'clear shows when the only show is in a repeat loop',
      xml: seq(clear, loop('controls_repeat', show(null))),
      include: ['steami_screen.clear()\nsteami_screen.show()\nfor '],
    },
    {
      name: 'clear shows when a drawing waits for a button',
      xml: seq(clear, title('', '<block type="io_steami_getPressedButton"></block>'), show),
      include: ['steami_screen.clear()\nsteami_screen.show()\nsteami_screen.title(steami_buttons.wait_for_press())'],
    },
    {
      name: 'clear shows before unknown raw code',
      xml: seq(clear, raw('sleep(1)'), show),
      include: ['steami_screen.clear()\nsteami_screen.show()\nsleep(1)'],
    },
    {
      name: 'clear shows before raw drawing code on another screen',
      xml: seq(clear, raw('other.title(&quot;A&quot;)'), show),
      include: ['steami_screen.clear()\nsteami_screen.show()\nother.title("A")'],
    },
    {
      name: 'clear shows when the show after the if is in an enclosing loop only',
      xml: seq(loop('controls_repeat', ifBlock([clear(null)])(null)), show),
      include: ['        steami_screen.clear()\n        steami_screen.show()'],
    },
    {
      name: 'clear shows when a condition clears the USB file',
      xml: seq(clear, stmt('controls_if', '<mutation else="1"></mutation>' +
        '<value name="IF0"><block type="communication_steami_usbGetClearResult"></block></value>' +
        `<statement name="DO0">${seq(title('OK'), show)}</statement><statement name="ELSE">${seq(title('KO'), show)}</statement>`)),
      include: ['steami_screen.clear()\nsteami_screen.show()\nif steami_usbfile.clear():'],
    },
    {
      name: 'clear shows before unknown code in a value',
      xml: seq(clear, stmt('variables_set', '<field name="VAR">x</field>' +
        '<value name="VALUE"><block type="untranslatable_expression"><field name="CODE">attendre(5000)</field></block></value>'),
      title('A'), show),
      include: ['steami_screen.clear()\nsteami_screen.show()\nx = attendre(5000)'],
    },
    {
      name: 'clear shows before a function call outside a screen block',
      xml: seq(clear, stmt('variables_set', '<field name="VAR">x</field>' +
        '<value name="VALUE"><block type="procedures_callreturn"><mutation name="mesurer"></mutation></block></value>'), show),
      include: ['steami_screen.clear()\nsteami_screen.show()\nx = mesurer()'],
    },
    {
      name: 'clear leaves the show to a show after a call to a function that only computes',
      xml: callAfterClear,
      defs: defining('mesurer', seq(ifBlock([returned()(null)]), setVar('y', 1))),
      include: ['steami_screen.clear()\nx = mesurer()'],
      exclude: [CLEAR_THEN_SHOW],
    },
    {
      name: 'clear leaves the show to a show after a function that calls a function that only computes',
      xml: callAfterClear,
      defs: defining('mesurer', callTo('aider')(null)) + defining('aider', setVar('y', 1)(null)),
      include: ['steami_screen.clear()\nx = mesurer()'],
      exclude: [CLEAR_THEN_SHOW],
    },
    {
      name: 'clear leaves the show to a show after several variables set at once',
      xml: seq(clear, stmt('variables_set_tuple', ''), show),
      include: ['steami_screen.clear()\n'],
      exclude: [CLEAR_THEN_SHOW],
    },
    {
      name: 'clear shows before a call to a function that pauses',
      xml: callAfterClear,
      defs: defining('mesurer', ifBlock([pause()(null)])(null)),
      include: ['steami_screen.clear()\nsteami_screen.show()\nx = mesurer()'],
    },
    {
      name: 'clear shows before a function that calls a function that pauses',
      xml: callAfterClear,
      defs: defining('mesurer', callTo('aider')(null)) + defining('aider', pause()(null)),
      include: ['steami_screen.clear()\nsteami_screen.show()\nx = mesurer()'],
    },
    {
      name: 'clear shows before a call to a function that waits for a button',
      xml: callAfterClear,
      defs: defining('mesurer', stmt('variables_set', '<field name="VAR">b</field>' +
        '<value name="VALUE"><block type="io_steami_getPressedButton"></block></value>')(null)),
      include: ['steami_screen.clear()\nsteami_screen.show()\nx = mesurer()'],
    },
    {
      name: 'clear shows before a call to a function that may loop with no end',
      xml: callAfterClear,
      defs: defining('mesurer', loop('controls_whileUntil', setVar('y', 1)(null))(null)),
      include: ['steami_screen.clear()\nsteami_screen.show()\nx = mesurer()'],
    },
    {
      name: 'clear leaves the show to a screen block drawing a function call',
      xml: seq(clear, title('', '<block type="procedures_callreturn"><mutation name="mesurer"></mutation></block>'), show),
      include: ['steami_screen.clear()\nsteami_screen.title(str(mesurer()))'],
      exclude: [CLEAR_THEN_SHOW],
    },
    {
      name: 'clear shows when the only show is under a button state',
      xml: seq(clear, stmt('io_steami_onSwitchButtonState', '<field name="SWITCH">A_BUTTON</field>' +
        `<field name="STATE">PRESSED</field><statement name="DO">${seq(title('A'), show)}</statement>`)),
      include: ['steami_screen.clear()\nsteami_screen.show()\nif steami_buttons.is_pressed(\'A\'):'],
    },
    {
      name: 'clear leaves the show to a show after a button state',
      xml: seq(clear, stmt('io_steami_onSwitchButtonState', '<field name="SWITCH">A_BUTTON</field>' +
        `<field name="STATE">PRESSED</field><statement name="DO">${title('A')(null)}</statement>`), show),
      include: ['steami_screen.clear()\nif steami_buttons.is_pressed(\'A\'):'],
      exclude: [CLEAR_THEN_SHOW],
    },
    {
      name: 'nested clears leave the show to the show after the if',
      xml: seq(clear, ifBlock([seq(clear, title('A'))]), show),
      include: ['steami_screen.clear()\nif c0:\n    steami_screen.clear()\n'],
      exclude: [CLEAR_THEN_SHOW],
    },
    {
      // Each clear or background is shown, by its own show() or a later one:
      // the walk over the next blocks does not start again from each of them.
      name: 'a long chain of backgrounds generates in linear time',
      xml: seq(...Array.from({length: 40}, (_, i) =>
        stmt('controls_if', `<value name="IF0">${cond('c' + i)}</value><statement name="DO0">` +
          seq(stmt('display_steami_setOledBackground', '<field name="BACKGROUND">1</field>'), title('A')) + '</statement>')), show),
      include: ['if c39:\n    steami_screen.clear((255, 255, 255))\n'],
      exclude: [CLEAR_THEN_SHOW],
    },
    {
      name: 'background shows when nothing shows after it before a pause',
      xml: seq(stmt('display_steami_setOledBackground', '<field name="BACKGROUND">0</field>'), title('A'), pause(), show),
      include: ['steami_screen.clear((0, 0, 0))\nsteami_screen.show()'],
    },
    {
      name: 'a digital pin read imports machine for its machine.Pin',
      xml: stmt('variables_set', '<field name="VAR">v</field><value name="VALUE"><block type="io_readDigitalPin"></block></value>')(null),
      include: ['import machine', 'machine.Pin('],
    },
    // BEGIN pin blocks (steamicc/interfaces#326)
    {
      name: 'pin blocks write the pin object, its outputs and its level',
      xml: seq(
        stmt('variables_set', '<field name="VAR">led</field><value name="VALUE"><block type="io_steami_pin"><field name="PIN">\'P0\'</field><field name="MODE">OUT</field></block></value>'),
        stmt('variables_set', '<field name="VAR">a</field><value name="VALUE"><block type="io_steami_pin"><field name="PIN">\'P1\'</field><field name="MODE">IN_PULL_UP</field></block></value>'),
        stmt('variables_set', '<field name="VAR">b</field><value name="VALUE"><block type="io_steami_pin"><field name="PIN">\'P2\'</field><field name="MODE">IN_PULL_DOWN</field></block></value>'),
        stmt('variables_set', '<field name="VAR">c</field><value name="VALUE"><block type="io_steami_pin"><field name="PIN">\'P3\'</field><field name="MODE">IN</field></block></value>'),
        stmt('io_steami_pinOnOff', '<field name="STATE">on</field><field name="VAR">led</field>'),
        stmt('io_steami_pinOnOff', '<field name="STATE">off</field><field name="VAR">led</field>'),
        stmt('io_steami_pinWrite', '<field name="VAR">led</field><value name="VALUE"><block type="math_number"><field name="NUM">1</field></block></value>'),
        stmt('variables_set', '<field name="VAR">n</field><value name="VALUE"><block type="io_steami_pinRead"><field name="VAR">a</field></block></value>'),
      ),
      include: ['from machine import Pin\n', "led = Pin('P0', Pin.OUT)\n", "a = Pin('P1', Pin.IN, Pin.PULL_UP)\n",
        "b = Pin('P2', Pin.IN, Pin.PULL_DOWN)\n", "c = Pin('P3', Pin.IN)\n", 'led.on()\nled.off()\nled.value(1)\n', 'n = a.value()\n'],
      exclude: ['import machine'],
    },
    {
      name: 'pin blocks and an old pin block import machine and Pin once each',
      xml: seq(
        stmt('variables_set', '<field name="VAR">led</field><value name="VALUE"><block type="io_steami_pin"><field name="PIN">\'P0\'</field><field name="MODE">OUT</field></block></value>'),
        stmt('variables_set', '<field name="VAR">led2</field><value name="VALUE"><block type="io_steami_pin"><field name="PIN">\'P1\'</field><field name="MODE">OUT</field></block></value>'),
        stmt('variables_set', '<field name="VAR">v</field><value name="VALUE"><block type="io_readDigitalPin"></block></value>'),
      ),
      include: ['import machine\n', 'from machine import Pin\n', "led = Pin('P0', Pin.OUT)\n", "led2 = Pin('P1', Pin.OUT)\n", 'machine.Pin('],
      exclude: ['from machine import Pin\nfrom machine import Pin'],
    },
    {
      // A value that is not an option is refused by the dropdown when the project opens: the block keeps its default,
      // so the generator has no unknown mode to meet.
      name: 'pin block with a mode and a state that are not options keeps the defaults',
      xml: seq(
        stmt('variables_set', '<field name="VAR">led</field><value name="VALUE"><block type="io_steami_pin"><field name="PIN">\'P0\'</field><field name="MODE">BOGUS</field></block></value>'),
        stmt('io_steami_pinOnOff', '<field name="STATE">BOGUS</field><field name="VAR">led</field>'),
      ),
      include: ["led = Pin('P0', Pin.OUT)\n", 'led.on()\n'],
    },
    // END pin blocks
    {
      name: 'a pulse read imports machine for machine.time_pulse_us',
      xml: stmt('variables_set', '<field name="VAR">v</field><value name="VALUE"><block type="io_readPulseIn">' +
        '<value name="STATE"><block type="logic_boolean"><field name="BOOL">TRUE</field></block></value></block></value>')(null),
      include: ['import machine', 'machine.time_pulse_us('],
    },
    {
      name: 'the grove colored button indents its try/except with four spaces',
      xml: stmt('io_setGroveColoredButton', '<value name="STATE"><block type="logic_boolean"><field name="BOOL">TRUE</field></block></value>')(null),
      include: ['import machine', 'try:\n    ', 'except:\n    '],
    },
    {
      name: 'value converts a non-text unit',
      xml: '<block type="display_steami_showValue"><value name="VALUE"><block type="math_number"><field name="NUM">3</field></block></value>' +
        '<value name="UNIT"><block type="variables_get"><field name="VAR">u</field></block></value></block>',
      include: ['steami_screen.value(3, unit=str(u))'],
    },
    {
      name: 'pwm write converts a percent to duty_u16 of machine.PWM',
      xml: stmt('io_writePwm', `<field name="PIN">'P10'</field><value name="VALUE"><block type="math_arithmetic">` +
        '<field name="OP">ADD</field><value name="A">' + cond('a') + '</value><value name="B">' + cond('b') +
        '</value></block></value>')(null),
      include: ['import machine', "pwm_p10 = machine.PWM(machine.Pin('P10'), freq=100, duty_u16=0)",
        'pwm_p10.duty_u16(int(min(max(a + b, 0), 100) * 65535 / 100))'],
      exclude: ['pyb', 'pulse_width'],
    },
    {
      name: 'pwm square signal sets the frequency and half the period',
      xml: stmt('io_setPwm', `<field name="PIN">'P7'</field><value name="FREQUENCY"><block type="math_number">` +
        '<field name="NUM">440</field></block></value>')(null),
      include: ["pwm_p7 = machine.PWM(machine.Pin('P7'), freq=100, duty_u16=0)", 'pwm_p7.freq(int(440))\npwm_p7.duty_u16(32768)'],
      exclude: ['pyb', 'pulse_width'],
    },
    {
      name: 'servo angle writes a clamped pulse of 0.6 to 2.5 ms on its own 50 Hz PWM',
      xml: stmt('actuators_setServoAngle', `<field name="PIN">'P10'</field><value name="ANGLE"><block type="math_number">` +
        '<field name="NUM">45</field></block></value>')(null),
      include: ['import machine', "servo_p10 = machine.PWM(machine.Pin('P10'), freq=50, duty_u16=0)",
        'servo_p10.duty_u16(int((1550 + min(max(45, -90), 90) * 950 / 90) * 65535 / 20000))'],
      exclude: ['pyb', 'pwm_p10', 'ValueError', 'def setServoAngle'],
    },
    {
      name: 'jacdac servo angle writes one object for the chosen output',
      xml: stmt('actuators_steami_setJacdacServoAngle', `<field name="OUTPUT">2</field><value name="ANGLE"><block type="math_number">` +
        '<field name="NUM">45</field></block></value>')(null),
      include: ['from jacdac import Servo', 'jacdac_servo_2 = Servo(output=2)', 'jacdac_servo_2.set_angle(45)'],
      exclude: ['machine', 'jacdac_servo_1'],
    },
    {
      name: 'pwm stop writes a zero duty',
      xml: stmt('io_stopPwm', `<field name="PIN">'P11'</field>`)(null),
      include: ["pwm_p11 = machine.PWM(machine.Pin('P11'), freq=100, duty_u16=0)", 'pwm_p11.duty_u16(0)'],
      exclude: ['pyb', 'pulse_width'],
    },
    {
      name: 'i2c scan of the external bus declares the bus of the Grove blocks',
      xml: stmt('variables_set', '<field name="VAR">a</field><value name="VALUE"><block type="io_steami_scanI2C">' +
        '<field name="BUS">external</field></block></value>')(null),
      include: ['import machine', 'steami_i2c_ext = machine.I2C("I2CEXT", freq=100000)',
        'a = steami_i2c_ext.scan()'],
      exclude: ['Steami'],
    },
    {
      name: 'frequency without a threshold writes frequency()',
      xml: stmt('variables_set', '<field name="VAR">f</field><value name="VALUE">' +
        '<block type="sensors_steami_getFrequency"></block></value>')(null),
      include: ['f = steami_microphone.frequency()\n'],
    },
    // Radio messages (steami.Radio), shaped like the micro:bit radio blocks.
    {
      name: 'radio config sets the group',
      xml: stmt('communication_steami_radioConfig', '<value name="GROUP">' + numXml(7) + '</value>')(null),
      include: ['from steami import Radio', 'steami_radio = Radio()', 'steami_radio.set_group(7)\n'],
    },
    {
      name: 'radio send string writes a text as it is and wraps anything else in str()',
      xml: seq(stmt('communication_steami_radioSendString', `<value name="TEXT">${textXml('salut')}</value>`),
        stmt('communication_steami_radioSendString', `<value name="TEXT">${cond('x')}</value>`)),
      include: ["steami_radio.send('salut')\n", 'steami_radio.send(str(x))\n'],
    },
    {
      name: 'radio send number sends a value without a name',
      xml: stmt('communication_steami_radioSendNumber', '<value name="NUMBER">' + numXml(1025) + '</value>')(null),
      include: ["steami_radio.send_value('', 1025)\n"],
    },
    {
      name: 'radio send value sends a name and its value',
      xml: stmt('communication_steami_radioSendValue', `<value name="NAME">${textXml('demande_solde')}</value>` +
        '<value name="VALUE">' + numXml(1025) + '</value>')(null),
      include: ["steami_radio.send_value('demande_solde', 1025)\n"],
    },
    {
      name: 'radio show activity gives the screen of the blocks to the radio',
      xml: stmt('communication_steami_radioShowActivity')(null),
      include: ['from steami import Screen', 'steami_screen.begin()', 'steami_radio.show_activity(steami_screen)\n'],
    },
    {
      name: 'radio on string received polls the shared helper for the kind 0 and registers it',
      xml: radioReceive('onString', 'stringData', seq(print('stringData')))(null),
      include: ['def steami_radio_take(want):\n', 'steami_radio_asked.append(0)\n',
        'stringData = steami_radio_take(0)\nif stringData != None:\n    print(str(stringData))'],
      exclude: ['steami_radio_asked.append(1)', 'steami_radio_asked.append(2)'],
    },
    {
      name: 'radio on number received polls the shared helper for the kind 1 and registers it',
      xml: radioReceive('onNumber', 'numberData', seq(print('numberData')))(null),
      include: ['steami_radio_asked.append(1)\n', 'numberData = steami_radio_take(1)\nif numberData != None:\n'],
      exclude: ['steami_radio_asked.append(0)', 'steami_radio_asked.append(2)'],
    },
    {
      name: 'radio on value received unpacks the name and the value',
      xml: radioReceive('onValue', null, seq(print('name'), print('value')))(null),
      include: ['steami_radio_asked.append(2)\n',
        'name, value = steami_radio_take(2)\nif name != None:\n    print(str(name))\n    print(str(value))'],
      exclude: ['steami_radio_asked.append(0)', 'steami_radio_asked.append(1)'],
    },
    {
      name: 'radio receive blocks write the helper once and register each block (the helper counts the blocks of a kind)',
      xml: seq(radioReceive('onString', 'stringData', print('stringData')),
        radioReceive('onString', 'stringData', print('stringData')),
        radioReceive('onValue', null, print('value'))),
      include: ['steami_radio_asked.append(0)\n', 'steami_radio_asked.append(2)\n'],
      exclude: ['steami_radio_asked.append(1)', /def steami_radio_take[\s\S]*def steami_radio_take/,
        /steami_radio_asked\.append\(0\)[\s\S]*steami_radio_asked\.append\(0\)[\s\S]*steami_radio_asked\.append\(0\)/],
    },
    {
      name: 'a disabled radio receive block does not register its kind',
      xml: seq(radioReceive('onString', 'stringData', print('stringData')),
        radioReceive('onNumber', 'numberData', print('numberData'), ' disabled="true"')),
      include: ['steami_radio_asked.append(0)\n'],
      exclude: ['steami_radio_asked.append(1)', 'numberData'],
    },
    // The show analysis (display.js): the radio receive blocks run their branch like a button state.
    {
      name: 'clear shows when the only show is under a radio receive block',
      xml: seq(clear, radioReceive('onString', 'stringData', seq(title('A'), show))),
      include: ['steami_screen.clear()\nsteami_screen.show()\nstringData = steami_radio_take(0)'],
    },
    {
      name: 'clear leaves the show to a show after a radio receive block',
      xml: seq(clear, radioReceive('onValue', null, title('A')(null)), show),
      include: ['steami_screen.clear()\nname, value = steami_radio_take(2)'],
      exclude: [CLEAR_THEN_SHOW],
    },
    {
      name: 'clear leaves the show to a radio receive block inside an if before the show',
      xml: seq(clear, ifBlock([radioReceive('onNumber', 'numberData', title('A')(null))(null)]), show),
      include: ['steami_screen.clear()\nif c0:\n    numberData = steami_radio_take(1)'],
      exclude: [CLEAR_THEN_SHOW],
    },
    {
      name: 'clear shows before a radio send, which waits for the air to be quiet',
      xml: seq(clear, stmt('communication_steami_radioSendString', `<value name="TEXT">${textXml('a')}</value>`), show),
      include: ["steami_screen.clear()\nsteami_screen.show()\nsteami_radio.send('a')"],
    },
    // « faire défiler le texte » (display_steami_scrollText): scroll() flushes its own band and waits for the text to pass.
    {
      name: 'scroll writes a text as it is and wraps anything else in str()',
      xml: seq(stmt('display_steami_scrollText', `<value name="TEXT">${textXml('Bonjour !')}</value>`),
        stmt('display_steami_scrollText', `<value name="TEXT">${cond('x')}</value>`)),
      include: ['from steami import Screen', "steami_screen.scroll('Bonjour !')\n", 'steami_screen.scroll(str(x))\n'],
      exclude: ['.show()'],
    },
    {
      name: 'clear shows before a scroll, which only flushes the middle band and takes time',
      xml: seq(clear, stmt('display_steami_scrollText', `<value name="TEXT">${textXml('a')}</value>`), show),
      include: ["steami_screen.clear()\nsteami_screen.show()\nsteami_screen.scroll('a')\nsteami_screen.show()"],
    },
    {
      name: 'with a refresh block, a title before a scroll gets no show of its own and the scroll adds none',
      xml: seq(title('A'), stmt('display_steami_scrollText', `<value name="TEXT">${textXml('a')}</value>`), pause(), show),
      include: ["steami_screen.title('A')\nsteami_screen.scroll('a')\n"],
      exclude: [/title\('A'\)\n\s*steami_screen\.show/, /scroll\('a'\)\n\s*steami_screen\.show/],
    },
    {
      name: 'without a refresh block, a title before a scroll shows the screen and the scroll adds none',
      xml: seq(title('A'), stmt('display_steami_scrollText', `<value name="TEXT">${textXml('a')}</value>`)),
      include: ["steami_screen.title('A')\nsteami_screen.show()\nsteami_screen.scroll('a')\n"],
      exclude: [/scroll\('a'\)\n\s*steami_screen\.show/],
    },
    {
      name: 'a scroll after a clear and a show does not change the show of the clear',
      xml: seq(clear, show, stmt('display_steami_scrollText', `<value name="TEXT">${textXml('a')}</value>`)),
      include: ["steami_screen.clear()\nsteami_screen.show()\nsteami_screen.scroll('a')\n"],
    },
    {
      name: 'clear, title, scroll and text: each drawing outside the band is shown, the scroll adds none',
      xml: seq(clear, title('A'), stmt('display_steami_scrollText', `<value name="TEXT">${textXml('a')}</value>`), title('B')),
      include: ["steami_screen.clear()\nsteami_screen.title('A')\nsteami_screen.show()\nsteami_screen.scroll('a')\nsteami_screen.title('B')\nsteami_screen.show()\n"],
    },
    // « exécuter le code python » (io_steami_exec): the text is written as a Python text, whatever it holds.
    {
      name: 'exec runs a text written as a Python text',
      xml: stmt('io_steami_exec', `<value name="CODE">${textXml('print(1)')}</value>`)(null),
      include: ["exec('print(1)')\n"],
    },
    {
      name: 'exec of a text with an apostrophe is written between quotation marks',
      xml: stmt('io_steami_exec', `<value name="CODE">${textXml("steami_screen.face('skull')")}</value>`)(null),
      include: [`exec("steami_screen.face('skull')")\n`],
    },
    {
      name: 'exec of a text with a line break and both quotes escapes them',
      xml: stmt('io_steami_exec', `<value name="CODE">${textXml(`1+1\nprint('a')\nprint("b")`)}</value>`)(null),
      include: [String.raw`exec('1+1\nprint(\'a\')\nprint("b")')` + '\n'],
    },
    {
      name: 'exec of a variable gives the variable',
      xml: stmt('io_steami_exec', `<value name="CODE">${cond('calcul')}</value>`)(null),
      include: ['exec(calcul)\n'],
    },
    {
      name: 'exec leaves no flag for the next text of the program',
      xml: seq(stmt('io_steami_exec', `<value name="CODE">${cond('calcul')}</value>`),
        stmt('communication_serialWrite', `<value name="TEXT">${textXml("l'ecran")}</value>`)),
      include: ['exec(calcul)\n', `print("l'ecran")\n`],
    },
    {
      name: 'a clear before exec is shown first, as exec can wait',
      xml: seq(clear, stmt('io_steami_exec', `<value name="CODE">${cond('calcul')}</value>`)),
      include: ['steami_screen.clear()\nsteami_screen.show()\nexec(calcul)\n'],
    },
    // send_value: a value that is neither a number, a text nor a boolean (a list, a certificate) goes as text.
    {
      name: 'send_value of a list goes as text',
      xml: stmt('communication_steami_radioSendValue', `<value name="NAME">${textXml('cle')}</value><value name="VALUE">` +
        `<block type="lists_create_with"><mutation items="2"></mutation><value name="ADD0">${numXml(3233)}</value>` +
        `<value name="ADD1">${numXml(17)}</value></block></value>`)(null),
      include: ["steami_radio.send_value('cle', str([3233, 17]))\n"],
    },
    {
      name: 'send_value of a number, a text, a boolean and a variable stays as it is',
      xml: seq(
        stmt('communication_steami_radioSendValue', `<value name="NAME">${textXml('a')}</value><value name="VALUE">${numXml(5)}</value>`),
        stmt('communication_steami_radioSendValue', `<value name="NAME">${textXml('b')}</value><value name="VALUE">${textXml('x')}</value>`),
        stmt('communication_steami_radioSendValue', `<value name="NAME">${textXml('c')}</value><value name="VALUE">` +
          '<block type="logic_boolean"><field name="BOOL">TRUE</field></block></value>'),
        stmt('communication_steami_radioSendValue', `<value name="NAME">${textXml('d')}</value><value name="VALUE">${cond('v')}</value>`)),
      include: ["steami_radio.send_value('a', 5)\n", "steami_radio.send_value('b', 'x')\n",
        "steami_radio.send_value('c', True)\n", "steami_radio.send_value('d', v)\n"],
      exclude: ['str('],
    },
    // The helper of the radio messages and the radio instance are reserved names: a variable of the program is renamed.
    {
      name: 'a variable named like a name of the radio helper is renamed',
      xml: seq(...[['steami_radio_pending', 1], ['steami_radio_take', 2], ['steami_radio_seen', 3]].map(([name, n]) =>
        stmt('variables_set', `<field name="VAR">${name}</field><value name="VALUE">${numXml(n)}</value>`)),
        radioReceive('onString', 'stringData', print('stringData'))),
      include: ['steami_radio_pending2 = 1\n', 'steami_radio_take2 = 2\n', 'steami_radio_seen2 = 3\n', 'steami_radio_pending = []\n'],
    },
    {
      name: 'convert text to key calls key_from_text of the library',
      xml: stmt('variables_set', '<field name="VAR">cle</field><value name="VALUE">' +
        `<block type="text_steami_getKeyFromText"><value name="TEXT">${textXml('(3233, 17)')}</value></block></value>`)(null),
      include: ['from steami import key_from_text\n', "cle = key_from_text('(3233, 17)')\n"],
    },
    {
      name: 'convert text to key with an empty input gives the example key, which the library accepts',
      xml: stmt('variables_set', '<field name="VAR">cle</field><value name="VALUE">' +
        '<block type="text_steami_getKeyFromText"></block></value>')(null),
      include: ["cle = key_from_text('(3233, 17)')\n"],
    },
    {
      name: 'exec with an empty input runs nothing',
      xml: stmt('io_steami_exec')(null),
      include: ["exec('')\n"],
    },
    {
      name: 'convert text to key of a variable',
      xml: stmt('variables_set', '<field name="VAR">cle</field><value name="VALUE">' +
        `<block type="text_steami_getKeyFromText"><value name="TEXT">${cond('recu')}</value></block></value>`)(null),
      include: ['cle = key_from_text(recu)\n'],
    },
    {
      name: 'the skull face',
      xml: stmt('display_steami_showFace', '<field name="FACE">skull</field><field name="COMPACT">False</field>')(null),
      include: ["steami_screen.face('skull', compact=False)\n"],
    },
    {
      name: 'RSA keys of 8 bits from the toolbox default',
      xml: stmt('variables_set', '<field name="VAR">cles</field><value name="VALUE">' +
        `<block type="math_RSA_generate_keys"><value name="PRIME_LENGTH">${numXml(8)}</value></block></value>`)(null),
      include: ['cles = math_RSA_generate_keys(8)\n', 'def math_RSA_generate_keys(bits):\n', 'import random\n', 'import math\n'],
    },
    {
      name: 'samples read into an empty input use a buffer of 1600 samples',
      xml: stmt('variables_set', '<field name="VAR">n</field><value name="VALUE">' +
        '<block type="sensors_steami_readSamplesInto"></block></value>')(null),
      include: ['from array import array', "n = steami_microphone.readinto(array('h', bytes(2 * 1600)))"],
    },
    // A program without the refresh block gets the show() of the beta: after the last drawing of a run
    // (steamicc/interfaces#307).
    {
      name: 'without a refresh block, the last drawing of a run shows the screen',
      xml: seq(clear, title('A'), stmt('display_steami_showGauge', `<value name="VALUE">${numXml(5)}</value>`), pause()),
      include: ["steami_screen.clear()\nsteami_screen.title('A')\nsteami_screen.gauge(5, 0, 100)\nsteami_screen.show()\n"],
      exclude: [CLEAR_THEN_SHOW, /title\('A'\)\n\s*steami_screen\.show/],
    },
    {
      name: 'without a refresh block, comments and disabled blocks do not end a run of drawings',
      xml: seq(title('A'), stmt('text_comment', '<field name="TEXT">c</field>'), pause(' disabled="true"'), title('B')),
      include: ["steami_screen.title('B')\nsteami_screen.show()\n"],
      exclude: [/title\('A'\)\n\s*steami_screen\.show/],
    },
    {
      name: 'without a refresh block, the old text blocks show once after their run',
      xml: seq(stmt('display_steami_addOledText', `<value name="TEXT">${textXml('a')}</value>`),
        stmt('display_steami_addOledText', `<value name="TEXT">${textXml('b')}</value>`), pause()),
      include: ["steami_screen.text('b', at=", ')\nsteami_screen.show()\n'],
      exclude: [/text\('a'[^\n]*\n\s*steami_screen\.show/],
    },
    {
      name: 'without a refresh block, a drawing at the end of an if branch shows the screen there',
      xml: seq(ifBlock([title('A')(null)]), pause()),
      include: ["if c0:\n    steami_screen.title('A')\n    steami_screen.show()\n"],
    },
    {
      name: 'without a refresh block, the face given by a value shows the screen',
      xml: stmt('display_steami_showFaceFromValue', `<value name="EXPRESSION">${textXml('happy')}</value>`)(null),
      include: ["steami_screen.face('happy', compact=False)\nsteami_screen.show()\n"],
    },
    {
      name: 'a disabled refresh block does not stop the show() of the drawings',
      xml: seq(title('A'), stmt('display_steami_refreshScreen', '', ' disabled="true"')),
      include: ["steami_screen.title('A')\nsteami_screen.show()\n"],
    },
    {
      name: 'with a refresh block, the drawings leave the show() to the program',
      xml: seq(title('A'), pause(), show),
      exclude: [/title\('A'\)\n\s*steami_screen\.show/],
      include: ["steami_screen.title('A')\n"],
    },
    // Generic call blocks of a beta project import the module they call: the "on start" block of this editor imports
    // nothing (steamicc/interfaces#309).
    {
      name: 'a generic machine.PWM(machine.Pin(...)) call imports machine',
      xml: stmt('variables_set', '<field name="VAR">pwm_p10</field><value name="VALUE">' +
        '<block type="call_expression_return"><field name="NAME">machine</field><value name="chain">' +
        '<block type="call_expression_editable_return"><mutation items="1"></mutation><field name="NAME">PWM</field>' +
        '<value name="items0"><block type="call_expression_return"><field name="NAME">machine</field><value name="chain">' +
        `<block type="call_expression_editable_return"><mutation items="1"></mutation><field name="NAME">Pin</field><value name="items0">${textXml('P10')}</value></block>` +
        '</value></block></value></block></value></block></value>')(null),
      include: ['import machine\n', "pwm_p10 = machine.PWM(machine.Pin('P10'))\n"],
    },
    {
      name: 'a generic utime.sleep() statement imports utime',
      xml: stmt('call_expression', '<field name="NAME">utime</field><value name="chain">' +
        `<block type="call_expression_editable_return"><mutation items="1"></mutation><field name="NAME">sleep</field><value name="items0">${numXml(1)}</value></block>` +
        '</value>')(null),
      include: ['import utime\n', 'utime.sleep(1)\n'],
    },
    {
      name: 'a generic call on a variable named like a module imports nothing',
      xml: seq(setVar('math', 2), stmt('call_expression', '<field name="NAME">math</field><value name="chain">' +
        '<block type="call_expression_editable_return"><mutation items="0"></mutation><field name="NAME">go</field></block></value>')),
      include: ['math.go()\n'],
      exclude: ['import math'],
    },
    // A variable of the program named like an instance of the blocks keeps its name when it is set, as when it is read
    // (steamicc/interfaces#310: `steami_gesture = Gesture()` of a beta project, read by code kept as is).
    {
      name: 'setting a variable named like an instance of the blocks keeps its name',
      xml: seq(stmt('variables_set', '<field name="VAR">steami_gesture</field><value name="VALUE">' +
        '<block type="call_expression_editable_return"><mutation items="0"></mutation><field name="NAME">Gesture</field></block></value>'),
      stmt('communication_serialWrite', `<value name="TEXT">${cond('steami_gesture')}</value>`)),
      include: ['steami_gesture = Gesture()\n', 'print(str(steami_gesture))'],
      exclude: ['steami_gesture2'],
    },
  ];
  for (const gc of GENERATED) {
    const code = await tab.evaluate(`(() => {
      const ws = Blockly.getMainWorkspace();
      ws.clear();
      try {
        Blockly.Xml.domToWorkspace(Blockly.utils.xml.textToDom(
          '<xml><block type="on_start" x="20" y="20"><statement name="DO">' + ${JSON.stringify(gc.xml)} + '</statement></block>' + ${JSON.stringify(gc.defs || '')} + '</xml>'), ws);
        return Blockly.Python.workspaceToCode(ws);
      } catch (e) {
        return 'ERR: ' + e.message;
      }
    })()`);
    const ok = !code.startsWith('ERR: ') && gc.include.every(s => code.includes(s))
      && !(gc.exclude || []).some(e => (e instanceof RegExp ? e.test(code) : code.includes(e)));
    console.log(`${ok ? 'PASS' : 'FAIL'} generated: ${gc.name}`);
    if (!ok) {
      failed += 1;
      console.log(code);
    }
  }

  // Screen blocks: the settings that keep their usual value are folded behind a « + » button, as in MakeCode.
  const colour = (hex, kind = 'shadow') => `<value name="COLOR"><${kind} type="colour_picker"><field name="COLOUR">${hex}</field></${kind}></value>`;
  const FOLDED = [
    { name: 'title in the colour of the toolbox', type: 'display_steami_showTitle', inner: colour('#ffffff'), hidden: ['COLOR'] },
    { name: 'title in the colour of the library', type: 'display_steami_showTitle', inner: colour('#999999'), hidden: ['COLOR'] },
    { name: 'title without a colour', type: 'display_steami_showTitle', inner: '', hidden: ['COLOR'] },
    { name: 'title in red', type: 'display_steami_showTitle', inner: colour('#ff0000'), hidden: [] },
    { name: 'title in red, a real block', type: 'display_steami_showTitle', inner: colour('#ff0000', 'block'), hidden: [] },
    { name: 'title in a computed colour', type: 'display_steami_showTitle', inner: `<value name="COLOR">${cond('c')}</value>`, hidden: [] },
    { name: 'value with its unit only', type: 'display_steami_showValue',
      inner: '<value name="LABEL"><shadow type="text"><field name="TEXT"></field></shadow></value>' + colour('#ffffff'), hidden: ['LABEL', 'AT', 'COLOR'] },
    { name: 'value with a name', type: 'display_steami_showValue', inner: `<value name="LABEL">${textXml('T')}</value>`, hidden: [] },
    { name: 'value at the top', type: 'display_steami_showValue', inner: '<field name="AT">N</field>', hidden: [] },
    { name: 'bar at its usual height', type: 'display_steami_showBar',
      inner: '<value name="OFFSET"><shadow type="math_number"><field name="NUM">0</field></shadow></value>', hidden: ['OFFSET', 'COLOR'] },
    { name: 'bar lower', type: 'display_steami_showBar', inner: `<value name="OFFSET">${numXml(20)}</value>`, hidden: [] },
    { name: 'circle on the grid', type: 'display_steami_drawCircle', inner: colour('#ff0000'), hidden: ['UNIT'] },
    { name: 'circle in pixels', type: 'display_steami_drawCircle', inner: '<field name="UNIT">PIXELS</field>', hidden: [] },
    { name: 'big text', type: 'display_steami_addTextAt', inner: '<field name="SCALE">2</field>', hidden: [] },
    { name: 'text in the centre', type: 'display_steami_addTextAt', inner: '', hidden: ['AT', 'SCALE', 'COLOR'] },
  ];
  for (const fc of FOLDED) {
    const result = await tab.evaluate(`(() => {
      const ws = Blockly.getMainWorkspace();
      ws.clear();
      try {
        const load = xml => Blockly.Xml.domToWorkspace(Blockly.utils.xml.textToDom(xml), ws).map(id => ws.getBlockById(id))[0];
        const block = load('<xml><block type="${fc.type}" x="20" y="20">' + ${JSON.stringify(fc.inner)} + '</block></xml>');
        const hidden = () => block.inputList.filter(input => !input.isVisible())
          .flatMap(input => [...input.fieldRow.map(field => field.name), input.connection && input.name]).filter(Boolean).sort();
        const button = () => block.getField('MORE');
        const xml = () => Blockly.Xml.domToText(Blockly.Xml.workspaceToDom(ws));
        const python = () => Blockly.Python.workspaceToCode(ws);
        const start = { hidden: hidden(), xml: xml(), python: python(), alt: button().getText() };
        button().showEditor();
        const once = { hidden: hidden(), xml: xml(), python: python(), alt: button().getText() };
        button().showEditor();
        const twice = hidden();
        block.setCollapsed(true);
        block.setCollapsed(false);
        return { start, once, twice, afterCollapse: hidden() };
      } catch (e) {
        return { error: e.message };
      }
    })()`);
    const same = (a, b) => JSON.stringify(a) === JSON.stringify([...b].sort());
    const ok = !result.error && same(result.start.hidden, fc.hidden)
      // The button shows what is folded, or folds what is shown, and changes neither the project nor its Python.
      && (fc.hidden.length ? result.once.hidden.length === 0 : result.once.hidden.length > 0)
      && result.start.alt !== result.once.alt
      && same(result.twice, fc.hidden) && same(result.afterCollapse, fc.hidden)
      && result.start.xml === result.once.xml && result.start.python === result.once.python;
    console.log(`${ok ? 'PASS' : 'FAIL'} folded settings: ${fc.name}`);
    if (!ok) {
      failed += 1;
      console.log(JSON.stringify(result, null, 1).slice(0, 1500));
    }
  }

  // Radio messages shared between the "if received" blocks (Review Focus 1): the generated program runs under CPython
  // with a fake steami.Radio whose receive() gives the queue, one message per call, then None.
  const turns = (count, body) => stmt('controls_repeat',
    `<value name="TIMES">${numXml(count)}</value><statement name="DO">${body}</statement>`);
  const onString = radioReceive('onString', 'stringData', print('stringData'));
  const onNumber = radioReceive('onNumber', 'numberData', print('numberData'));
  const onValue = radioReceive('onValue', null, seq(print('name'), print('value')));
  const queue = (...messages) => messages;
  const string = text => [0, null, text, 'AAAA'];
  const number = n => [Number.isInteger(n) ? 1 : 2, '', n, 'AAAA'];
  const named = (name, value) => [typeof value === 'string' ? 3 : (Number.isInteger(value) ? 1 : 2), name, value, 'AAAA'];
  const RADIO_DISTRIBUTION = [
    {
      name: 'each receive block gets its own kind, whatever the polling order',
      blocks: [onString, onNumber, onValue], count: 3,
      queue: queue(named('n', 5), string('hi'), number(7)),
      printed: ['n', '5', 'hi', '7'],
    },
    {
      name: 'the same queue in the reverse polling order',
      blocks: [onValue, onNumber, onString], count: 3,
      queue: queue(named('n', 5), string('hi'), number(7)),
      printed: ['n', '5', 'hi', '7'],
    },
    {
      name: 'three strings with the string block only arrive in three turns',
      blocks: [onString], count: 3, queue: queue(string('a'), string('b'), string('c')),
      printed: ['a', 'b', 'c'],
    },
    {
      name: 'a number with no number block in the program is dropped and does not block the strings',
      blocks: [onString], count: 4, queue: queue(number(7), string('s1'), string('s2'), string('s3')),
      printed: ['s1', 's2', 's3'],
    },
    {
      name: 'a named value with no value block is dropped too',
      blocks: [onString, onNumber], count: 4, queue: queue(named('n', 5), string('s1'), number(2.5), string('s2')),
      printed: ['s1', '2.5', 's2'],
    },
    {
      name: 'the value is a number for the kinds 1 and 2 and a text for the kind 3',
      blocks: [onValue], count: 3, queue: queue(named('t', 'hello'), named('x', 2.5), named('k', 3)),
      printed: ['t', 'hello', 'x', '2.5', 'k', '3'],
    },
    {
      name: 'a text value without a name has no block and is dropped',
      blocks: [onString, onValue], count: 3, queue: queue(named('', 'z'), string('a'), named('v', 1)),
      printed: ['a', 'v', '1'],
    },
    {
      // The value is asked by a block that is never reached (an if that is never true): the string block sees the value
      // twice, one full turn apart, and drops it, so that the strings behind it are not stalled.
      name: 'a value pending while the value block sits in a never-taken if no longer stalls the strings',
      blocks: [onString, stmt('controls_if', '<value name="IF0"><block type="logic_boolean"><field name="BOOL">FALSE</field>' +
        `</block></value><statement name="DO0">${onValue(null)}</statement>`)],
      count: 4, queue: queue(named('n', 5), string('a'), string('b')),
      printed: ['a', 'b'],
    },
    {
      name: 'two blocks of the same kind share one message: it goes to one of them',
      blocks: [onString, radioReceive('onString', 'stringData', print('stringData'))], count: 2, queue: queue(string('a')),
      printed: ['a'],
    },
    {
      name: 'two blocks of one kind before the block of the message: the message is not dropped within the turn',
      blocks: [onString, radioReceive('onString', 'stringData', print('stringData')), onNumber], count: 1, queue: queue(number(7)),
      printed: ['7'],
    },
    {
      // The value block is never reached: the string block sees the value once, a full turn later it is dropped, and the
      // string behind it arrives.
      name: 'a value dropped after one full turn, then the string arrives',
      blocks: [stmt('controls_if', '<value name="IF0"><block type="logic_boolean"><field name="BOOL">FALSE</field>' +
        `</block></value><statement name="DO0">${onValue(null)}</statement>`), onString],
      count: 3, queue: queue(named('n', 5), string('a')),
      printed: ['a'],
    },
    {
      name: 'a message whose block is reached later in the same turn is not dropped',
      blocks: [onString, onNumber], count: 2, queue: queue(number(7), string('s')),
      printed: ['7', 's'],
    },
    {
      name: 'an empty string is a string',
      blocks: [onString], count: 2, queue: queue(string(''), string('x')),
      printed: ['', 'x'],
    },
  ];
  for (const rd of RADIO_DISTRIBUTION) {
    const xml = turns(rd.count, seq(...rd.blocks))(null);
    const code = await tab.evaluate(`(() => {
      const ws = Blockly.getMainWorkspace();
      ws.clear();
      try {
        Blockly.Xml.domToWorkspace(Blockly.utils.xml.textToDom(
          '<xml><block type="on_start" x="20" y="20"><statement name="DO">' + ${JSON.stringify(xml)} + '</statement></block></xml>'), ws);
        return Blockly.Python.workspaceToCode(ws);
      } catch (e) {
        return 'ERR: ' + e.message;
      }
    })()`);
    const preamble = [
      'import json, sys, types',
      `QUEUE = json.loads(${JSON.stringify(JSON.stringify(rd.queue))})`,
      'class Radio:',
      '    def receive(self):',
      '        return tuple(QUEUE.pop(0)) if QUEUE else None',
      "steami = types.ModuleType('steami')",
      'steami.Radio = Radio',
      "sys.modules['steami'] = steami",
      '',
    ].join('\n');
    const run = code.startsWith('ERR: ') ? null : spawnSync('python3', ['-I', '-c', preamble + code], {encoding: 'utf8', timeout: 20000});
    const printed = run && run.status === 0 ? run.stdout.split('\n').slice(0, -1) : null;
    const ok = printed !== null && JSON.stringify(printed) === JSON.stringify(rd.printed);
    console.log(`${ok ? 'PASS' : 'FAIL'} radio distribution: ${rd.name}`);
    if (!ok) {
      failed += 1;
      console.log(run ? `${run.stdout}${run.stderr}` : code);
      console.log('expected', rd.printed, 'got', printed);
      console.log(code);
    }
  }

  // RSA blocks: the modular power helper is written once whichever blocks use it, and the program runs
  // (the cipher and the decipher blocks both call it).
  const keyOf = (n, e) => `<block type="lists_create_with"><mutation items="2"></mutation>` +
    `<value name="ADD0">${numXml(n)}</value><value name="ADD1">${numXml(e)}</value></block>`;
  const rsaCipher = (message, key) => `<block type="math_RSA_cipher_message"><value name="MESSAGE">${message}</value>` +
    `<value name="KEY">${key}</value></block>`;
  const rsaDecipher = (message, key) => `<block type="math_RSA_decipher_message"><value name="MESSAGE">${message}</value>` +
    `<value name="KEY">${key}</value></block>`;
  const RSA_PROGRAMS = [
    {name: 'the cipher block alone', uses: [rsaCipher(textXml('Hi'), keyOf(3233, 17))], helpers: 1},
    {name: 'the decipher block alone', uses: [rsaDecipher(textXml('1 2'), keyOf(3233, 2753))], helpers: 1},
    {name: 'the cipher and the decipher blocks together',
      uses: [rsaCipher(textXml('Hi'), keyOf(3233, 17)), rsaDecipher(textXml('1 2'), keyOf(3233, 2753))], helpers: 1},
  ];
  for (const rp of RSA_PROGRAMS) {
    const xml = seq(...rp.uses.map(use => stmt('communication_serialWrite', `<value name="TEXT">${use}</value>`)));
    const code = await tab.evaluate(`(() => {
      const ws = Blockly.getMainWorkspace();
      ws.clear();
      try {
        Blockly.Xml.domToWorkspace(Blockly.utils.xml.textToDom(
          '<xml><block type="on_start" x="20" y="20"><statement name="DO">' + ${JSON.stringify(xml)} + '</statement></block></xml>'), ws);
        return Blockly.Python.workspaceToCode(ws);
      } catch (e) {
        return 'ERR: ' + e.message;
      }
    })()`);
    const helpers = (code.match(/^def math_mod_pow\(/gm) || []).length;
    const ok = !code.startsWith('ERR: ') && helpers === rp.helpers;
    console.log(`${ok ? 'PASS' : 'FAIL'} RSA helper: ${rp.name} writes the modular power function ${rp.helpers} time(s)`);
    if (!ok) {
      failed += 1;
      console.log(`found ${helpers}`);
      console.log(code);
    }
  }
  {
    // The enciphered text deciphers back to the message, with the key pair of the textbook example (3233 = 61 * 53).
    const xml = stmt('variables_set', `<field name="VAR">c</field><value name="VALUE">${rsaCipher(textXml('Hi!'), keyOf(3233, 17))}</value>`)(
      stmt('communication_serialWrite', `<value name="TEXT">${rsaDecipher(cond('c'), keyOf(3233, 2753))}</value>`)(null));
    const code = await tab.evaluate(`(() => {
      const ws = Blockly.getMainWorkspace();
      ws.clear();
      try {
        Blockly.Xml.domToWorkspace(Blockly.utils.xml.textToDom(
          '<xml><block type="on_start" x="20" y="20"><statement name="DO">' + ${JSON.stringify(xml)} + '</statement></block></xml>'), ws);
        return Blockly.Python.workspaceToCode(ws);
      } catch (e) {
        return 'ERR: ' + e.message;
      }
    })()`);
    const run = code.startsWith('ERR: ') ? null : spawnSync('python3', ['-I', '-c', code], {encoding: 'utf8', timeout: 20000});
    const ok = run !== null && run.status === 0 && run.stdout === 'Hi!\n';
    console.log(`${ok ? 'PASS' : 'FAIL'} RSA helper: the cipher and decipher blocks run together and give the message back`);
    if (!ok) {
      failed += 1;
      console.log(run ? `${run.stdout}${run.stderr}` : code);
    }
  }

  // Caesar cipher blocks (steamicc/interfaces#230): the helpers are written once, the program runs, and a text
  // enciphered then deciphered comes back. The brute force block lists the shifts and finds the one of the message.
  {
    const caesar = (text, shift, mode) => `<block type="text_caesar_cipher"><field name="MODE">${mode}</field>` +
      `<value name="TEXT">${text}</value><value name="SHIFT">${numXml(shift)}</value></block>`;
    const brute = text => `<block type="text_caesar_cipher_brute_force"><field name="LANG">fr</field>` +
      `<value name="TEXT">${text}</value></block>`;
    const write = value => stmt('communication_serialWrite', `<value name="TEXT">${value}</value>`);
    const CAESAR_PROGRAMS = [
      {
        name: 'a text enciphered by a block and deciphered by another comes back',
        xml: write(caesar(caesar(textXml('Bonjour, ca va ? 123 Zz'), 29, 'ENCODE'), 29, 'DECODE'))(null),
        printed: 'Bonjour, ca va ? 123 Zz\n', helpers: {caesar_cipher: 1, caesar_cipher_brute_force: 0},
      },
      {
        name: 'the shift is read as the common block reads it (3 gives Erqmrxu)',
        xml: write(caesar(textXml('Bonjour'), 3, 'ENCODE'))(null),
        printed: 'Erqmrxu\n', helpers: {caesar_cipher: 1, caesar_cipher_brute_force: 0},
      },
      {
        name: 'the brute force block writes the cipher helper once and finds the shift',
        xml: write(brute(textXml('Ere le fhe')))(null),
        printed: null, helpers: {caesar_cipher: 1, caesar_cipher_brute_force: 1},
      },
      {
        name: 'the cipher and brute force blocks together write each helper once',
        xml: write(caesar(textXml('Bonjour'), 3, 'ENCODE'))(write(brute(textXml('Erqmrxu')))(null)),
        printed: null, helpers: {caesar_cipher: 1, caesar_cipher_brute_force: 1},
      },
    ];
    for (const cp of CAESAR_PROGRAMS) {
      const code = await tab.evaluate(`(() => {
        const ws = Blockly.getMainWorkspace();
        ws.clear();
        try {
          Blockly.Xml.domToWorkspace(Blockly.utils.xml.textToDom(
            '<xml><block type="on_start" x="20" y="20"><statement name="DO">' + ${JSON.stringify(cp.xml)} + '</statement></block></xml>'), ws);
          return Blockly.Python.workspaceToCode(ws);
        } catch (e) {
          return 'ERR: ' + e.message;
        }
      })()`);
      const count = name => (code.match(new RegExp(`^def ${name}\\(`, 'gm')) || []).length;
      const run = code.startsWith('ERR: ') ? null : spawnSync('python3', ['-I', '-c', code], {encoding: 'utf8', timeout: 20000});
      const ok = run !== null && run.status === 0
        && Object.entries(cp.helpers).every(([name, n]) => count(name) === n)
        && (cp.printed === null ? /Clé +\d+ : /.test(run.stdout) : run.stdout === cp.printed);
      console.log(`${ok ? 'PASS' : 'FAIL'} Caesar blocks: ${cp.name}`);
      if (!ok) {
        failed += 1;
        console.log(run ? `${run.stdout}${run.stderr}` : code);
        console.log(code);
      }
    }
  }

  // The block « code of the character » (steamicc/interfaces#231): the program runs and gives the code of the character,
  // a lone block with nothing in its input gives the code of 'a', and every toolbox and message holds the block.
  {
    const ord = text => `<block type="text_steami_getCharacterCode"><value name="TEXT">${text}</value></block>`;
    const write = value => stmt('communication_serialWrite', `<value name="TEXT">${value}</value>`);
    const ORD_PROGRAMS = [
      {name: 'the code of A is 65', xml: write(ord(textXml('A')))(null), printed: '65\n'},
      {name: 'the code of an accented character', xml: write(ord(textXml('é')))(null), printed: '233\n'},
      {name: 'an empty input gives the code of a', xml: write(ord(''))(null), printed: '97\n'},
    ];
    for (const op of ORD_PROGRAMS) {
      const code = await tab.evaluate(`(() => {
        const ws = Blockly.getMainWorkspace();
        ws.clear();
        try {
          Blockly.Xml.domToWorkspace(Blockly.utils.xml.textToDom(
            '<xml><block type="on_start" x="20" y="20"><statement name="DO">' + ${JSON.stringify(op.xml)} + '</statement></block></xml>'), ws);
          return Blockly.Python.workspaceToCode(ws);
        } catch (e) {
          return 'ERR: ' + e.message;
        }
      })()`);
      const run = code.startsWith('ERR: ') ? null : spawnSync('python3', ['-I', '-c', code], {encoding: 'utf8', timeout: 20000});
      const ok = run !== null && run.status === 0 && run.stdout === op.printed;
      console.log(`${ok ? 'PASS' : 'FAIL'} Ord block: ${op.name}`);
      if (!ok) {
        failed += 1;
        console.log(run ? `${run.stdout}${run.stderr}` : code);
        console.log(code);
      }
    }
    const messages = await tab.evaluate(`['TEXT_STEAMI_ORD_TITLE', 'TEXT_STEAMI_ORD_TOOLTIP'].map(k => !!Blockly.Msg[k])`);
    const okMessages = messages.every(Boolean);
    console.log(`${okMessages ? 'PASS' : 'FAIL'} Ord block: its messages are defined`);
    if (!okMessages) failed += 1;
    const inToolboxes = await tab.evaluate(`[JSON.stringify(TOOLBOX_VITTASCIENCE_CONTENT), JSON.stringify(TOOLBOX_SCRATCH_CONTENT)].map(t => t.includes('text_steami_getCharacterCode'))`);
    const okToolboxes = inToolboxes.every(Boolean);
    console.log(`${okToolboxes ? 'PASS' : 'FAIL'} Ord block: it is in the Vittascience and Scratch toolboxes`);
    if (!okToolboxes) failed += 1;
  }

  // The decimals block: the program prints the number with the decimals asked, an empty input gives 0, a field out of
  // 0..6 is brought back into it, and every toolbox and message holds the block.
  {
    const num = value => `<block type="math_number"><field name="NUM">${value}</field></block>`;
    const integer = (width, value, options = '') => `<block type="text_steami_formatInteger"><field name="WIDTH">${width}</field>${options}${value === null ? '' : `<value name="VALUE">${value}</value>`}</block>`;
    const decimals = (count, value, options = '') => `<block type="text_steami_formatDecimals"><field name="DECIMALS">${count}</field>${options}${value === null ? '' : `<value name="VALUE">${value}</value>`}</block>`;
    const write = value => stmt('communication_serialWrite', `<value name="TEXT">${value}</value>`);
    const DECIMALS_PROGRAMS = [
      {name: 'one decimal', xml: write(decimals(1, num('21.456')))(null), printed: '21.5\n'},
      {name: 'no decimal', xml: write(decimals(0, num('21.456')))(null), printed: '21\n'},
      {name: 'six decimals keep the zeros', xml: write(decimals(6, num('2.5')))(null), printed: '2.500000\n'},
      {name: 'an empty input gives 0', xml: write(decimals(2, null))(null), printed: '0.00\n'},
      {name: 'a field above 6 is brought back to 6', xml: write(decimals(9, num('1')))(null), printed: '1.000000\n'},
      {name: 'a negative field is brought back to 0', xml: write(decimals(-3, num('1.6')))(null), printed: '2\n'},
      {name: 'with a sign', xml: write(decimals(1, num('21.456'), '<field name="SIGN">TRUE</field>'))(null), printed: '+21.5\n'},
      {name: 'an integer on two digits', xml: write(integer(2, num('7')))(null), printed: '07\n'},
      {name: 'an integer with spaces', xml: write(integer(4, num('-7'), '<field name="FILL">SPACES</field>'))(null), printed: '  -7\n'},
      {name: 'an integer with zeros and a sign', xml: write(integer(4, num('7'), '<field name="SIGN">TRUE</field>'))(null), printed: '+007\n'},
      {name: 'an integer on one digit', xml: write(integer(1, num('123')))(null), printed: '123\n'},
      {name: 'a number of digits out of 1 to 19', xml: write(integer(0, num('5')))(null), printed: '5\n'},
      {name: 'an integer block without a value', xml: write(integer(2, null))(null), printed: '00\n'},
    ];
    for (const op of DECIMALS_PROGRAMS) {
      const code = await tab.evaluate(`(() => {
        const ws = Blockly.getMainWorkspace();
        ws.clear();
        try {
          Blockly.Xml.domToWorkspace(Blockly.utils.xml.textToDom(
            '<xml><block type="on_start" x="20" y="20"><statement name="DO">' + ${JSON.stringify(op.xml)} + '</statement></block></xml>'), ws);
          return Blockly.Python.workspaceToCode(ws);
        } catch (e) {
          return 'ERR: ' + e.message;
        }
      })()`);
      const run = code.startsWith('ERR: ') ? null : spawnSync('python3', ['-I', '-c', code], {encoding: 'utf8', timeout: 20000});
      const ok = run !== null && run.status === 0 && run.stdout === op.printed;
      console.log(`${ok ? 'PASS' : 'FAIL'} Decimals block: ${op.name}`);
      if (!ok) {
        failed += 1;
        console.log(run ? `${run.stdout}${run.stderr}` : code);
        console.log(code);
      }
    }
    const messages = await tab.evaluate(`['TEXT_STEAMI_FORMATDECIMALS_TITLE', 'TEXT_STEAMI_FORMATDECIMALS_TOOLTIP', 'TEXT_STEAMI_FORMATDECIMALS_OPTIONS',
      'TEXT_STEAMI_FORMATINTEGER_TITLE', 'TEXT_STEAMI_FORMATINTEGER_TOOLTIP', 'TEXT_STEAMI_FORMATINTEGER_OPTIONS'].map(k => !!Blockly.Msg[k])`);
    const okMessages = messages.every(Boolean);
    console.log(`${okMessages ? 'PASS' : 'FAIL'} Decimals block: its messages are defined`);
    if (!okMessages) failed += 1;
    const inToolboxes = await tab.evaluate(`[JSON.stringify(TOOLBOX_VITTASCIENCE_CONTENT), JSON.stringify(TOOLBOX_SCRATCH_CONTENT)].map(t => t.includes('text_steami_formatDecimals') && t.includes('text_steami_formatInteger'))`);
    const okToolboxes = inToolboxes.every(Boolean);
    console.log(`${okToolboxes ? 'PASS' : 'FAIL'} Decimals block: it is in the Vittascience and Scratch toolboxes`);
    if (!okToolboxes) failed += 1;
  }

  // The blocks that run a text (Review Focus 3): the program generated for « exécuter le code python » runs exactly the
  // text of the block, quotes, backslashes and line breaks included. exec is replaced by a recorder, then the injection of
  // the kit's chapter 11 runs for real against a screen that records its faces.
  const generateProgram = async xml => tab.evaluate(`(() => {
    const ws = Blockly.getMainWorkspace();
    ws.clear();
    try {
      Blockly.Xml.domToWorkspace(Blockly.utils.xml.textToDom(
        '<xml><block type="on_start" x="20" y="20"><statement name="DO">' + ${JSON.stringify(xml)} + '</statement></block></xml>'), ws);
      return Blockly.Python.workspaceToCode(ws);
    } catch (e) {
      return 'ERR: ' + e.message;
    }
  })()`);
  const EXEC_TEXTS = [
    "1+1\nsteami_screen.face('skull')",
    `print('a')\nprint("b")\nprint('c\\n')`,
    'x = "it\'s"\ty = \'\'\'q\'\'\'',
    'back\\slash \\\\ \\x41 and a line break\r\nthen a tab\t.',
    "l'écran \u2603 \u0001 end",
    '',
  ];
  for (const text of EXEC_TEXTS) {
    const code = await generateProgram(stmt('io_steami_exec',
      // A carriage return and a control character only reach the field as character references.
      `<value name="CODE">${textXml(text.replace(/&/g, '&amp;').replace(/</g, '&lt;')
        .replace(/[\r\u0001]/g, c => `&#${c.charCodeAt(0)};`))}</value>`)(null));
    // The recorder is installed before the program, which then holds exec(<the text>): what it recorded is the text.
    const preamble = 'import builtins, json, sys\nbuiltins.exec = lambda code: sys.stdout.buffer.write(json.dumps(code, ensure_ascii=False).encode())\n';
    const run = code.startsWith('ERR: ') ? null : spawnSync('python3', ['-I', '-c', preamble + code], {encoding: 'utf8', timeout: 20000});
    const ok = run !== null && run.status === 0 && run.stdout === JSON.stringify(text);
    console.log(`${ok ? 'PASS' : 'FAIL'} exec runs the text of the block exactly: ${JSON.stringify(text).slice(0, 40)}`);
    if (!ok) {
      failed += 1;
      console.log(run ? `${run.stdout}${run.stderr}` : code);
      console.log(code);
    }
  }
  {
    // The injection of the kit's chapter 11, run for real: the second line of the calculation draws the skull.
    const code = await generateProgram(stmt('io_steami_exec',
      `<value name="CODE">${textXml("1+1\nsteami_screen.face('skull')")}</value>`)(null));
    const preamble = [
      'class Screen:',
      '    def face(self, name, compact=False):',
      '        print("face", name)',
      'steami_screen = Screen()',
      '',
    ].join('\n');
    const run = code.startsWith('ERR: ') ? null : spawnSync('python3', ['-I', '-c', preamble + code], {encoding: 'utf8', timeout: 20000});
    const ok = run !== null && run.status === 0 && run.stdout === 'face skull\n';
    console.log(`${ok ? 'PASS' : 'FAIL'} exec of the injection text of the kit draws the skull`);
    if (!ok) {
      failed += 1;
      console.log(run ? `${run.stdout}${run.stderr}` : code);
    }
  }

  // The fixtures of the kit run under CPython with a fake steami module: the attacker sends the injection text with
  // its line break, and the RSA program deciphers what it enciphered, with the key it read back from a text.
  const runWithFakeSteami = (program, extra = '') => spawnSync('python3', ['-I', '-c', [
    'import sys, types',
    'steami = types.ModuleType("steami")',
    'class Radio:',
    '    def set_group(self, group):',
    '        print("group", group)',
    '    def send_value(self, name, value):',
    '        print("send_value", repr(name), repr(value))',
    'steami.Radio = Radio',
    'def key_from_text(text):',
    '    n, e = text.strip("()").split(",")',
    '    return (int(n), int(e))',
    'steami.key_from_text = key_from_text',
    'sys.modules["steami"] = steami',
    extra,
    program,
  ].join('\n')], {encoding: 'utf8', timeout: 30000});
  {
    const run = runWithFakeSteami(KIT_CH11_ATTACKER_PROGRAM);
    const ok = run.status === 0 && run.stdout === 'group 1\n' + "send_value 'CALCUL' \"1+1\\nsteami_screen.face('skull')\"\n";
    console.log(`${ok ? 'PASS' : 'FAIL'} kit fixture: the attacker of the chapter 11 sends the calculation with its second line`);
    if (!ok) {
      failed += 1;
      console.log(run.stdout + run.stderr);
    }
  }
  for (let attempt = 0; attempt < 5; attempt++) {
    const run = runWithFakeSteami(KIT_RSA_PROGRAM);
    const ok = run.status === 0 && run.stdout === 'Bonjour\nSalut\n';
    console.log(`${ok ? 'PASS' : 'FAIL'} kit fixture: the RSA program with keys of 8 bits deciphers what it enciphered (run ${attempt + 1})`);
    if (!ok) {
      failed += 1;
      console.log(run.stdout + run.stderr);
    }
  }

  // Toolboxes: the RSA blocks, « exécuter le code python » and « convertir le texte en clé » are in both, with the same
  // STeaMi blocks in each (the library extractor refuses toolboxes that differ), and the toolbox default for the length
  // of the primes is 16 bits, the default of the beta.
  const toolboxes = await tab.evaluate(`(() => {
    const types = (toolbox) => [...new Set(JSON.stringify(toolbox).match(/(?<=["'])[a-z0-9_]+(?=["'])/gi))];
    const steami = (toolbox) => types(toolbox).filter(t => /^(display|io|sensors|communication)_steami_/.test(t) && Blockly.Blocks[t]).sort();
    const rsa = ['math_RSA_generate_keys', 'math_RSA_cipher_message', 'math_RSA_decipher_message'];
    const mine = ['io_steami_exec', 'text_steami_getKeyFromText', ...rsa];
    return {
      missing: [TOOLBOX_VITTASCIENCE_CONTENT, TOOLBOX_SCRATCH_CONTENT].map(t => mine.filter(b => !types(t).includes(b))),
      differ: JSON.stringify(steami(TOOLBOX_VITTASCIENCE_CONTENT)) !== JSON.stringify(steami(TOOLBOX_SCRATCH_CONTENT)),
      noBlock: mine.filter(b => !Blockly.Blocks[b]),
      rsaCategory: JSON.stringify(TOOLBOX_VITTASCIENCE_SUBCATEGORIES).includes('"toolboxitemid":"text_encryption"'),
      rsaContents: JSON.stringify(TOOLBOX_VITTASCIENCE_CONTENT.text).includes('"subCategoryId":"text_encryption"'),
      radio: (() => {
        const eight = ['radioConfig', 'radioSendString', 'radioSendNumber', 'radioSendValue', 'onRadioDataReceived',
          'onRadioNumberReceived', 'onRadioValueReceived', 'radioShowActivity'].map(b => 'communication_steami_' + b);
        const blocksOf = (list) => (list || []).flatMap(g => g.contents ? g.contents.flatMap(c => c.blocks || []) : (g.blocks || []));
        const vitta = TOOLBOX_VITTASCIENCE_CONTENT.communication.find(g => g.subCategoryId === 'communication_steami_radio');
        const scratch = TOOLBOX_SCRATCH_CONTENT.communication.find(g => g.label === '%{BKY_STEAMI_LABEL_RADIO}');
        const category = TOOLBOX_VITTASCIENCE_SUBCATEGORIES.communication.find(c => c.toolboxitemid === 'communication_steami_radio');
        const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
        const inBlueTooth = [TOOLBOX_VITTASCIENCE_CONTENT, TOOLBOX_SCRATCH_CONTENT].map(t => t.communication
          .filter(g => g.subCategoryId !== 'communication_steami_radio' && g.label !== '%{BKY_STEAMI_LABEL_RADIO}')
          .flatMap(g => g.contents ? g.contents.flatMap(c => c.blocks || []) : g.blocks).filter(b => eight.includes(b)));
        const key = 'text_steami_getKeyFromText';
        const rsaGroupScratch = TOOLBOX_SCRATCH_CONTENT.text.find(g => g.label === '%{BKY_SUBCATEGORY_ENCRYPTION}');
        const rsaGroupVitta = TOOLBOX_VITTASCIENCE_CONTENT.text.find(g => g.subCategoryId === 'text_encryption');
        return {
          vitta: vitta && same(blocksOf([vitta]), eight), scratch: scratch && same(scratch.blocks, eight),
          name: category?.name === '%{BKY_STEAMI_LABEL_RADIO}', duplicated: inBlueTooth.map(l => l.length),
          keyInRsa: [blocksOf([rsaGroupVitta]).includes(key), (rsaGroupScratch?.blocks || []).includes(key)],
          keyInRadio: JSON.stringify(TOOLBOX_VITTASCIENCE_CONTENT.communication).includes(key)
            || JSON.stringify(TOOLBOX_SCRATCH_CONTENT.communication).includes(key),
          rsaLabelScratch: Boolean(rsaGroupScratch) && ['math_RSA_generate_keys', 'math_RSA_cipher_message',
            'math_RSA_decipher_message'].every(b => rsaGroupScratch.blocks.includes(b)),
          group: ToolboxManager.DB_.get()['communication_steami_radioConfig'] || '',
        };
      })(),
      primes: ToolboxManager.DB_.get()['math_RSA_generate_keys'] || '',
      exec: ToolboxManager.DB_.get()['io_steami_exec'] || '',
    };
  })()`);
  const toolboxesOk = toolboxes.missing.every(m => m.length === 0) && !toolboxes.differ && toolboxes.noBlock.length === 0
    && toolboxes.rsaCategory && toolboxes.rsaContents
    && toolboxes.radio.vitta && toolboxes.radio.scratch && toolboxes.radio.name
    && toolboxes.radio.duplicated.every(n => n === 0) && toolboxes.radio.keyInRsa.every(Boolean) && !toolboxes.radio.keyInRadio
    && toolboxes.radio.rsaLabelScratch && /name=.GROUP.[\s\S]*<field name=.NUM.>1</.test(toolboxes.radio.group)
    && /name=.PRIME_LENGTH.[\s\S]*<field name=.NUM.>16</.test(toolboxes.primes) && /CODE/.test(toolboxes.exec);
  console.log(`${toolboxesOk ? 'PASS' : 'FAIL'} toolbox: RSA, exec and key from text in both toolboxes, primes of 16 bits by default`);
  if (!toolboxesOk) {
    failed += 1;
    console.log(JSON.stringify(toolboxes, null, 1));
  }

  // Messages: each block of ours that the beta does not have (and the beta blocks we use for them) has its title and
  // tooltip in English and in French, and the French has no long dash.
  {
    const keys = ['IO_STEAMI_EXEC', 'TEXT_STEAMI_GETKEYFROMTEXT'].flatMap(k => [k + '_TITLE', k + '_TOOLTIP'])
      .concat(['DISPLAY_STEAMI_FACE_SKULL']);
    const expected = {
      en: {IO_STEAMI_EXEC_TITLE: '[STeaMi] run the Python code %1', TEXT_STEAMI_GETKEYFROMTEXT_TITLE: 'convert the text %1 to a key (n, e)',
        DISPLAY_STEAMI_FACE_SKULL: 'skull'},
      fr: {IO_STEAMI_EXEC_TITLE: '[STeaMi] exécuter le code Python %1', TEXT_STEAMI_GETKEYFROMTEXT_TITLE: 'convertir le texte %1 en clé (n, e)',
        DISPLAY_STEAMI_FACE_SKULL: 'tête de mort'},
    };
    for (const lang of ['en', 'fr']) {
      const messages = await readFile(new URL(`../../openInterface/steami/assets/js/blocks/msg/blocks/js/${lang}.js`, import.meta.url), 'utf8');
      const value = key => messages.match(new RegExp(`Blockly\\.Msg\\[["']${key}["']\\] = (["'])(.*)\\1;`))?.[2];
      const missing = keys.filter(k => !value(k));
      const wrong = Object.entries(expected[lang]).filter(([k, v]) => value(k) !== v);
      const longDash = lang === 'fr' && keys.some(k => value(k)?.includes('—'));
      const ok = missing.length === 0 && wrong.length === 0 && !longDash;
      console.log(`${ok ? 'PASS' : 'FAIL'} messages (${lang}): title and tooltip of the exec and key from text blocks, the skull`);
      if (!ok) {
        failed += 1;
        console.log({missing, wrong, longDash});
      }
    }
  }

  // Tooltips of the receive blocks and of the key block, in English and in French, without a long dash. The beta
  // tooltips only say what the block does and that the receive blocks go in the loop.
  for (const lang of ['en', 'fr']) {
    const messages = await readFile(new URL(`../../openInterface/steami/assets/js/blocks/msg/blocks/js/${lang}.js`, import.meta.url), 'utf8');
    const tooltip = key => messages.match(new RegExp(`Blockly\\.Msg\\[["']${key}["']\\] = (["'])(.*)\\1;`))?.[2] || '';
    const receive = lang === 'en' ? /Place it in the loop/ : /À placer dans la boucle/;
    const received = ['ONRADIODATARECEIVED', 'ONRADIONUMBERRECEIVED', 'ONRADIOVALUERECEIVED'].map(k => tooltip(`COMMUNICATION_STEAMI_${k}_TOOLTIP`));
    const key = tooltip('TEXT_STEAMI_GETKEYFROMTEXT_TOOLTIP');
    const ok = received.every(t => receive.test(t) && !t.includes('—')) && key.length > 0 && !key.includes('—');
    console.log(`${ok ? 'PASS' : 'FAIL'} tooltips (${lang}): receive blocks and key from text are explained`);
    if (!ok) {
      failed += 1;
      console.log({received, key});
    }
  }

  // A PWM pin missing from the menu falls back to the first PWM pin: the
  // variable is named after the pin it declares (steamicc/interfaces#156).
  const pwmFallback = await tab.evaluate(`(() => {
    const ws = Blockly.getMainWorkspace();
    ws.clear();
    try {
      const block = ws.newBlock('io_writePwm');
      block.getFieldValue = (name) => (name === 'PIN' ? "'P99'" : null);
      Blockly.Python.init(ws);
      const line = Blockly.Python.io_writePwm(block);
      return line + Blockly.Python.finish('');
    } catch (e) {
      return 'ERR: ' + e.message;
    }
  })()`);
  const fallbackOk = pwmFallback.includes("pwm_p7 = machine.PWM(machine.Pin('P7'), freq=100, duty_u16=0)")
    && pwmFallback.includes('pwm_p7.duty_u16(') && !pwmFallback.includes('P99');
  console.log(`${fallbackOk ? 'PASS' : 'FAIL'} generated: a PWM pin missing from the menu is named after the pin it declares`);
  if (!fallbackOk) {
    failed += 1;
    console.log(pwmFallback);
  }

  // The heading corrected for the tilt is in both toolboxes (steamicc/interfaces#164).
  const tiltInToolboxes = await tab.evaluate(`(() => [TOOLBOX_VITTASCIENCE_CONTENT, TOOLBOX_SCRATCH_CONTENT]
    .every((toolbox) => JSON.stringify(toolbox).includes('"sensors_steami_getHeading"')))()`);
  console.log(`${tiltInToolboxes ? 'PASS' : 'FAIL'} toolbox: the tilt-compensated heading is in both toolboxes`);
  if (!tiltInToolboxes) failed += 1;

  // The conversion writes the names of the beta through the table of the project migration: it must be loaded in the page
  // (the converter throws when it is not, it never falls back to the old names).
  const tableLoaded = await tab.evaluate(`typeof STEAMI_PROJECT_BLOCKS === 'object' && Object.keys(STEAMI_PROJECT_BLOCKS).length > 100
    && typeof STEAMI_PROJECT_BLOCKS.display_steami_title === 'function'`);
  console.log(`${tableLoaded ? 'PASS' : 'FAIL'} the table of the project migration is loaded for the conversion`);
  if (!tableLoaded) failed += 1;

  // The toolbox gives « remplir … » a buffer of 1600 samples (steamicc/interfaces#157).
  const readIntoDefault = await tab.evaluate(`(() => {
    const xml = ToolboxManager.DB_.get()['sensors_steami_readSamplesInto'] || '';
    return /name=.BUFFER.[\\s\\S]*sensors_steami_createSampleBuffer[\\s\\S]*name=.SIZE.[\\s\\S]*1600/.test(xml);
  })()`);
  console.log(`${readIntoDefault ? 'PASS' : 'FAIL'} toolbox: the samples block holds a buffer of 1600 samples`);
  if (!readIntoDefault) failed += 1;

  // The blocks of the comparisons made by the conversion have the colour of the others and speak the language of the page.
  const comparisons = await tab.evaluate(`(() => {
    const ws = Blockly.getMainWorkspace();
    SteamiRoundTrip.toBlocks('x = 1 < 2 < 3\\ny = 1 in [1]\\nz = 1 < 2\\n');
    const [chain] = ws.getBlocksByType('logic_compare_2');
    const [inside, simple] = ws.getBlocksByType('logic_compare');
    return {colour: chain?.getColour(), same: chain?.getColour() === simple?.getColour(), text: inside?.getField('OP').getText()};
  })()`);
  const comparisonsOk = comparisons.same && ['est dans', 'is in'].includes(comparisons.text);
  console.log(`${comparisonsOk ? 'PASS' : 'FAIL'} the comparison blocks of the conversion have their colour and their words`);
  if (!comparisonsOk) {
    console.log(' ', comparisons);
    failed += 1;
  }
  // The pin block is offered in a « set variable » block named like the variable of the other pin blocks, and alone
  // (steamicc/interfaces#333).
  const pinInVariable = await tab.evaluate(`(() => {
    const toolbox = JSON.stringify(TOOLBOX_VITTASCIENCE_CONTENT.io);
    const inToolbox = toolbox.includes('"variables_set-pin"') && toolbox.includes('"io_steami_pin"');
    const ws = new Blockly.Workspace();
    try {
      const block = Blockly.Xml.domToBlock(Blockly.utils.xml.textToDom(ToolboxManager.getXmlByBlockType('variables_set-pin')), ws);
      Blockly.Python.init(ws);
      return {inToolbox, type: block.type, variable: block.getField('VAR').getText(),
        inner: block.getInputTargetBlock('VALUE')?.type, code: Blockly.Python.finish(Blockly.Python.blockToCode(block)),
        pinBlocks: ['pinOnOff', 'pinWrite', 'pinRead'].map(name => ToolboxManager.getXmlByBlockType('io_steami_' + name)),
        other: Blockly.Xml.domToBlock(Blockly.utils.xml.textToDom(ToolboxManager.getXmlByBlockType('io_steami_pinOnOff')), ws)
          .getField('VAR').getText()};
    } catch (e) {
      return {inToolbox, error: String(e)};
    } finally {
      ws.dispose();
    }
  })()`);
  const pinInVariableOk = pinInVariable.inToolbox && pinInVariable.type === 'variables_set' && pinInVariable.variable === 'led'
    && pinInVariable.other === 'led' && pinInVariable.inner === 'io_steami_pin'
    && pinInVariable.code.includes("led = Pin('P0', Pin.OUT)") && pinInVariable.code.includes('from machine import Pin');
  console.log(`${pinInVariableOk ? 'PASS' : 'FAIL'} toolbox: the pin block is offered in a set variable block named led, and alone`);
  if (!pinInVariableOk) {
    failed += 1;
    console.log(JSON.stringify(pinInVariable, null, 1));
  }

  // The built-in block examples: their blocks still generate the Python saved
  // with them (steamicc/interfaces#101: an extra show() after clear() in 07).
  const examplesDir = new URL('../../openInterface/steami/examples/', import.meta.url);
  for (const file of (await readdir(examplesDir)).filter(name => name.endsWith('.py')).sort()) {
    const text = await readFile(new URL(file, examplesDir), 'utf8');
    const xml = text.match(/^Blocks: ([\s\S]*?<\/xml>)/m)?.[1];
    const saved = text.split('"""').slice(2).join('"""').trim();
    const code = xml && await tab.evaluate(`(() => {
      const ws = Blockly.getMainWorkspace();
      ws.clear();
      try {
        Blockly.Xml.domToWorkspace(Blockly.utils.xml.textToDom(${JSON.stringify(xml)}), ws);
        return Blockly.Python.workspaceToCode(ws);
      } catch (e) {
        return 'ERR: ' + e.message;
      }
    })()`);
    const ok = Boolean(code) && code.trim() === saved;
    console.log(`${ok ? 'PASS' : 'FAIL'} example blocks generate their saved code: ${file}`);
    if (!ok) {
      failed += 1;
      console.log(code ?? 'no Blocks XML');
    }
  }

  // Diagnostic pass on real micropython-steami-lib examples if present
  const libRoot = process.argv[2];
  const sampleFiles = libRoot
    ? ['temperature.py', 'distance.py', 'led.py'].map(name => `${libRoot}/lib/steami/examples/${name}`)
    : [];
  console.log('\n--- Diagnostic on real examples (raw, before external preprocessor) ---');
  for (const file of sampleFiles) {
    let raw;
    try {
      raw = await readFile(file, 'utf8');
    } catch {
      continue;
    }
    const res = await tab.evaluate(`(() => {
      const code = ${JSON.stringify(raw)};
      const p2b = window.Python2Blocks;
      const ws = Blockly.getMainWorkspace();
      p2b.code = code;
      p2b.injectBlocks();
      const blocks = ws.getAllBlocks(false).map(b => b.type);
      const generic = blocks.filter(t => /^(call_expression|untranslatable_)/.test(t));
      return {blocks, generic};
    })()`);
    console.log(`${file.split('/').pop()}: ${res.blocks.length} blocks, generic=${res.generic.length} (${res.generic.join(', ')})`);
  }

  // A function kept as code is a block of its own, outside « Au démarrage »: the
  // editor disables the loose blocks after the conversion, and must not take it
  // for one of them, or the function leaves the program.
  const functionsCode = `l = []
def montrer(partition, jouee=None):
    print(partition, jouee)

def tous(*valeurs):
    return sum(valeurs)

class Robot:
    pass

montrer(l)
print(tous(1, 2))
`;
  await tab.evaluate(`(() => {
    const p2b = window.Python2Blocks;
    Blockly.getMainWorkspace().clear();
    p2b.code = ${JSON.stringify(functionsCode)};
    p2b.injectBlocks();
    // a loose statement, which the editor must still disable
    const loose = Blockly.getMainWorkspace().newBlock('untranslatable_block');
    loose.setFieldValue('egaree()', 'CODE');
    loose.initSvg();
    loose.render();
    window.steamiLooseBlock = loose;
  })()`);
  let functionsError = '';
  try {
    await until('the editor disables the loose block', () => tab.evaluate('!window.steamiLooseBlock.isEnabled()'), 5000);
    const regen = await tab.evaluate('Blockly.Python.workspaceToCode(Blockly.getMainWorkspace())');
    const lost = ['def montrer(partition, jouee=None):', 'def tous(*valeurs):', 'class Robot:'].filter(line => !regen.includes(line));
    if (lost.length) functionsError = 'lost: ' + lost.join(', ');
    if (regen.includes('egaree()')) functionsError += ' loose statement written';
  } catch (error) {
    functionsError = error.message;
  }
  console.log(`${functionsError ? 'FAIL' : 'PASS'} functions kept as code stay in the program ${functionsError}`);
  if (functionsError) failed += 1;

  // Review of steamicc/interfaces#159: an override of a Python2Blocks method
  // warns when the instance or the method is missing at load time, instead of
  // leaving the shared translation in place without a word. Last check: the
  // module is evaluated again, and its interceptors are registered twice.
  const missing = await tab.evaluate(`(async () => {
    const saved = window.Python2Blocks;
    const warnings = [];
    const warn = console.warn;
    console.warn = (...args) => { warnings.push(args.map(String).join(' ')); };
    try {
      delete window.Python2Blocks;
      await import('/openInterface/steami/assets/js/blocks/code2Blocks/ast_steami.js?missing-python2blocks');
    } catch (e) {
      warnings.push('ERROR ' + e);
    } finally {
      console.warn = warn;
      window.Python2Blocks = saved;
    }
    return warnings;
  })()`);
  const overridden = ['determineSubscriptExpressionBlockType', 'determineGlobalBlockType',
    'determineStringLiteralBlockType', 'determineIdentifierBlockType', 'determineTupleBlockType',
    'determineCallExpressionBlockType', 'determineKeywordArgumentBlockType',
    'determineUnaryExpressionBlockType', 'determineAugmentedAssignmentBlockType', 'detectForStatementBlockType'];
  const unwarned = overridden.filter(name => !missing.some(w => w.includes(name)));
  console.log(`${unwarned.length === 0 ? 'PASS' : 'FAIL'} a missing Python2Blocks override warns`);
  if (unwarned.length) {
    console.log('  not warned:', unwarned, 'warnings:', missing);
    failed += 1;
  }

  if (failed > 0) process.exitCode = 1;
} finally {
  await tab.close();
}
