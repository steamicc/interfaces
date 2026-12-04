#!/usr/bin/env python3
"""Unit tests for the pure-Python normalization step of py2vitta.

Run: python3 .github/scripts/test_py2vitta_normalize.py
"""

import unittest

from py2vitta import SteamiNormalizer


def normalize(source: str) -> str:
    return SteamiNormalizer().normalize(source)


class TimeImportTests(unittest.TestCase):
    def test_sleep_only_replaces_time_with_utime(self):
        out = normalize("import time\ntime.sleep(1)\n")
        self.assertNotIn("import time", out)
        self.assertIn("import utime", out)
        self.assertIn("utime.sleep(1)", out)

    def test_ticks_keep_time_import(self):
        # time.ticks_ms/ticks_diff are not rewritten to utime: dropping
        # `import time` would leave the converted project with a NameError.
        src = (
            "import time\n"
            "t0 = time.ticks_ms()\n"
            "time.sleep(1)\n"
            "print(time.ticks_diff(time.ticks_ms(), t0))\n"
        )
        out = normalize(src)
        self.assertIn("import time", out)
        self.assertIn("import utime", out)
        self.assertIn("time.ticks_ms()", out)
        self.assertIn("utime.sleep(1)", out)

    def test_from_time_import_sleep(self):
        out = normalize("from time import sleep\nsleep(1)\n")
        self.assertIn("import utime", out)
        self.assertIn("utime.sleep(1)", out)

    def test_mixed_from_import_kept(self):
        src = "from time import sleep, ticks_ms\nsleep(1)\nprint(ticks_ms())\n"
        out = normalize(src)
        self.assertIn("from time import sleep, ticks_ms", out)


if __name__ == "__main__":
    unittest.main()
