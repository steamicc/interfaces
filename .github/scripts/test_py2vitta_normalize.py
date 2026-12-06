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


class PercentFormatTests(unittest.TestCase):
    # `"..." % x` would otherwise become a math_modulo block with a text
    # operand (Blockly type check failure when regenerating the code).
    def test_single_s(self):
        out = normalize('d = 5\nprint("range: %s mm " % d)\n')
        self.assertNotIn("%", out)
        self.assertIn("'range: ' + str(d) + ' mm '", out)

    def test_tuple_d(self):
        out = normalize('a = 1\nb = 2\nprint("Results: %d passed, %d failed" % (a, b))\n')
        self.assertNotIn("%", out)
        self.assertIn("'Results: ' + str(int(a)) + ' passed, ' + str(int(b)) + ' failed'", out)

    def test_precision_f_and_literal_percent(self):
        out = normalize('t = 21.456\nprint("T=%.1f C, 100%%" % t)\n')
        self.assertIn("'T=' + str(round(t, 1)) + ' C, 100%'", out)

    def test_unsupported_spec_left_unchanged(self):
        out = normalize('x = 3\nprint("%05d" % x)\n')
        self.assertIn("'%05d' % x", out)

    def test_arity_mismatch_left_unchanged(self):
        out = normalize('x = 3\nprint("%d %d" % x)\n')
        self.assertIn("'%d %d' % x", out)

    def test_numeric_modulo_untouched(self):
        out = normalize('x = 7\nprint(x % 3)\n')
        self.assertIn("x % 3", out)


class ForLoopRewriteTests(unittest.TestCase):
    def test_enumerate_with_deleted_else_statement(self):
        # visit() can return None (deleted diagnostic) or a list (expanded
        # statement); orelse must be filtered/flattened like body, else
        # ast.unparse crashes on a None entry.
        src = (
            "from steami import Steami\n"
            "for i, x in enumerate([1, 2]):\n"
            "    print(x)\n"
            "else:\n"
            "    Steami.print_info()\n"
        )
        out = normalize(src)  # must not raise
        self.assertIn("range(len(", out)
        self.assertNotIn("print_info", out)

    def test_throwaway_target_avoids_existing_name(self):
        # `for _ in range(3)` renamed to `i` must not shadow an existing `i`.
        src = "i = 5\nfor _ in range(3):\n    print(i)\n"
        out = normalize(src)
        self.assertNotIn("for i in range(3)", out)
        self.assertIn("print(i)", out)

    def test_throwaway_target_avoids_name_used_after_loop(self):
        src = "i = 5\nfor _ in range(3):\n    pass\nprint(i)\n"
        out = normalize(src)
        self.assertNotIn("for i in range(3)", out)

    def test_throwaway_target_uses_i_when_free(self):
        src = "for _ in range(3):\n    print(1)\n"
        out = normalize(src)
        self.assertIn("for i in range(3)", out)


if __name__ == "__main__":
    unittest.main()
