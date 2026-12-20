"""The jacdac library of the board, on a simulated Jacdac connector where no module is plugged in.

The files of the library are the ones of the bundled firmware, unchanged (assets/lib/jacdac): _jacdac is its jacdac.py.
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
        _jacdac._bus = Bus(line, line, lambda: True)
        _jacdac._bus.start()
        _start_background(_jacdac._bus)
    return _jacdac._bus


_jacdac.get_bus = get_bus

# The library loads these names on first use, with a module __getattr__ that the Python of the simulator does not have.
from jacdac_devices import devices
from jacdac_keycapbutton import KeycapButton
from jacdac_lightsensor import LightSensor
from jacdac_magnetsensor import MagnetSensor
from jacdac_rgbring import RgbRing
from jacdac_rotarybutton import RotaryButton
from jacdac_slider import Slider
