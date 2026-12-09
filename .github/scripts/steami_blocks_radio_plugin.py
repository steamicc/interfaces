"""pytest plugin: a BLE radio for the Vittascience blocks test of micropython-steami-lib.

tests/test_vittascience_blocks_mock.py of the library (v0.64.0) runs the
program of every STeaMi block of the toolboxes over the chip mocks, but
installs no bluetooth module: the programs of the Bluetooth blocks
(steami.Radio) would stop at their import. While that test runs, this plugin
gives them the library's own FakeBLE (tests/fake_machine/bluetooth.py) and
the MicroPython time functions Radio imports. It changes nothing for the
other tests, and nothing once the library test installs the radio itself.
Temporary: steamicc/micropython-steami-lib#711 installs it in the library test,
then this plugin and its line in check-steami.yml go.

Usage, from the library checkout:
    PYTHONPATH=<interfaces>/.github/scripts python3 -m pytest -p steami_blocks_radio_plugin ...
"""

import sys
import time

import pytest

_TEST = "test_mock_vittascience_steami_blocks"
_TIME = {
    "ticks_ms": lambda: int(time.monotonic() * 1000),
    "ticks_add": lambda a, b: a + b,
    "ticks_diff": lambda a, b: a - b,
    "sleep_ms": lambda ms: time.sleep(ms / 1000),
}


@pytest.hookimpl(hookwrapper=True)
def pytest_runtest_call(item):
    # After the fixtures: they replace sys.modules entries of their own.
    if getattr(item, "originalname", None) != _TEST or "bluetooth" in sys.modules:
        yield
        return
    from tests.fake_machine import bluetooth as fake_bluetooth

    sys.modules["bluetooth"] = fake_bluetooth.module(fake_bluetooth.FakeBLE())
    added = [name for name in _TIME if not hasattr(time, name)]
    for name in added:
        setattr(time, name, _TIME[name])
    try:
        yield
    finally:
        for name in added:
            delattr(time, name)
        del sys.modules["bluetooth"]
