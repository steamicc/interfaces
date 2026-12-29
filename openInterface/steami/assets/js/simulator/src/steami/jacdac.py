"""The jacdac library of the board, on a simulated Jacdac connector where no module is plugged in.

The files of the library are the ones of the bundled firmware (assets/lib/jacdac): _jacdac is its jacdac.py. Their only
changes are for the Python of the simulator, see for_simulator() in .github/scripts/bundle-steami-libraries.py. The
connector is behind jacdac_port_stm32wb.py, which the simulator replaces by its own.
"""

from _jacdac import *
from _jacdac import _say

# Nobody hears a broadcast, whose int.to_bytes() the Python of the simulator does not have.
Bus.broadcast = lambda self, service_class, command, payload=b"": None

# The library loads these names on first use, with a module __getattr__ that for_simulator() takes away.
from jacdac_devices import devices
from jacdac_accelerometer import Accelerometer
from jacdac_envsensor import EnvSensor
from jacdac_haptic import Haptic
from jacdac_keycapbutton import KeycapButton
from jacdac_lightsensor import LightSensor
from jacdac_linesensor import LineSensor
from jacdac_magnetsensor import MagnetSensor
from jacdac_moisturesensor import MoistureSensor
from jacdac_phsensor import PhSensor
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
