"""The jacdac library of the board, on a simulated Jacdac connector where no module is plugged in.

The files of the library are the ones of the bundled firmware (assets/lib/jacdac): _jacdac is its jacdac.py. Their only
change is for the Python of the simulator, which has no nonlocal: see .github/scripts/bundle-steami-libraries.py.
"""

import _jacdac
from _jacdac import *
from _jacdac import _say, _start_background


class _Line:
    """The UART and the pins of the connector: what is sent gets no answer."""

    def init(self, *args, **kwargs):
        pass

    def value(self, state=None):
        return 1

    def sendbreak(self):
        pass

    def write(self, frame):
        return len(frame)

    def any(self):
        return 0


def get_bus():
    if _jacdac._bus is None:
        line = _Line()
        _jacdac._bus = Bus(line, line)
        _jacdac._bus.start()
        _start_background(_jacdac._bus)
    return _jacdac._bus


_jacdac.get_bus = get_bus
# On the board, these two write the registers of the UART and of its pin.
_jacdac.pause = lambda us, flip: None
_jacdac.send_bytes = lambda uart, frame, n: uart.write(frame)
# Nobody hears a broadcast, whose int.to_bytes() the Python of the simulator does not have.
Bus.broadcast = lambda self, service_class, command, payload=b"": None

# The library loads these names on first use, with a module __getattr__ that the Python of the simulator does not have.
from jacdac_devices import devices
from jacdac_accelerometer import Accelerometer
from jacdac_envsensor import EnvSensor
from jacdac_haptic import Haptic
from jacdac_keycapbutton import KeycapButton
from jacdac_lightsensor import LightSensor
from jacdac_linesensor import LineSensor
from jacdac_magnetsensor import MagnetSensor
from jacdac_moisturesensor import MoistureSensor
from jacdac_powermodule import PowerModule
from jacdac_relay import Relay
from jacdac_rgbring import RgbRing
from jacdac_rgbstrip import RgbStrip
from jacdac_rotarybutton import RotaryButton
from jacdac_servo import Servo
from jacdac_slider import Slider
from jacdac_solarsensor import SolarSensor
from jacdac_sonarsensor import SonarSensor
from jacdac_ultrasonicsensor import UltrasonicSensor
