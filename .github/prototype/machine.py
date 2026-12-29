"""Prototype (steamicc/interfaces#143): the internal I2C bus, with the registers of a WSEN-HIDS fed by the sliders."""
from time import ticks_diff, ticks_ms

from _steami_sliders import slider


class Pin:
    OUT = 1

    def __init__(self, *args):
        pass


class _WsenHids:
    def __init__(self):
        self.regs = {0x0F: 0xBC, 0x20: 0, 0x21: 0, 0x10: 0,
                     # 0 % at 0, 100 % at 10000; 0 degC at 0, 100 degC at 10000
                     0x30: 0, 0x31: 200, 0x32: 0, 0x33: 800 & 0xFF, 0x35: (800 >> 8) << 2,
                     0x36: 0, 0x37: 0, 0x3A: 10000 & 0xFF, 0x3B: 10000 >> 8,
                     0x3C: 0, 0x3D: 0, 0x3E: 10000 & 0xFF, 0x3F: 10000 >> 8}

    def read(self, reg):
        if reg == 0x27:
            # A sample every 80 ms at 12.5 Hz, as the chip
            return 3 if self.regs[0x20] & 0x80 and ticks_diff(ticks_ms(), self.started) >= 80 else 0
        if 0x28 <= reg <= 0x2B:
            raw = round(slider("hts221-hum", 50) * 100) if reg < 0x2A else round(slider("hts221-temp", 20) * 100)
            return (raw >> 8) & 0xFF if reg & 1 else raw & 0xFF
        return self.regs[reg]

    def write(self, reg, value):
        self.regs[reg] = value
        if reg == 0x20:
            self.started = ticks_ms()


class I2C:
    transfers = 0
    chips = {0x5F: _WsenHids()}

    def __init__(self, *args, **kwargs):
        pass

    def _chip(self, address):
        I2C.transfers += 1
        if address not in self.chips:
            raise OSError(19)
        return self.chips[address]

    def readfrom_mem(self, address, reg, length):
        chip = self._chip(address)
        return bytes([chip.read((reg & 0x7F) + i) for i in range(length)])

    def readfrom_mem_into(self, address, reg, buf):
        for i, value in enumerate(self.readfrom_mem(address, reg, len(buf))):
            buf[i] = value

    def writeto_mem(self, address, reg, buf):
        chip = self._chip(address)
        for i, value in enumerate(buf):
            chip.write((reg & 0x7F) + i, value)
