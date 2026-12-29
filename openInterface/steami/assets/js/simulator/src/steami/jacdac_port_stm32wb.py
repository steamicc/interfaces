"""The Jacdac port of the simulator: a connector where no module is plugged in.

It takes the place of the port of the board, whose file writes the registers of the UART. Contract:
docs/superpowers/specs/2026-12-26-jacdac-port-design.md of micropython-steami-lib.
"""

from machine import Timer, unique_id
from micropython import schedule


def crc16(buf, start, end):
    c = 0xFFFF
    for i in range(start, end):
        c ^= buf[i] << 8
        for _ in range(8):
            c = ((c << 1) ^ 0x1021) & 0xFFFF if c & 0x8000 else (c << 1) & 0xFFFF
    return c


class Port:
    def start(self):
        pass

    def busy(self):
        return False

    def poll(self, buf):
        return 0

    def device_id(self):
        return unique_id()[:8]

    def send(self, frame, background=False, force=False):
        return True  # sent: nobody answers

    def background(self, callback, period_ms):
        def tick(_):
            try:
                schedule(lambda _: callback(), None)
            except RuntimeError:  # schedule queue full: the next tick polls
                pass

        self._timer = Timer(-1, mode=Timer.PERIODIC, period=period_ms, callback=tick)
        return True
