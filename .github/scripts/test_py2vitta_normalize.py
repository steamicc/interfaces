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

    def test_supported_mixed_import_is_qualified(self):
        src = ("from time import sleep_ms, ticks_diff, ticks_ms\n"
               "start = ticks_ms()\nsleep_ms(1)\n"
               "print(ticks_diff(ticks_ms(), start))\n")
        self.assertEqual(normalize(src), "import utime\nstart = utime.ticks_ms()\n"
                         "utime.sleep_ms(1)\nprint(utime.ticks_diff(utime.ticks_ms(), start))\n")

    def test_mixed_import_with_shadowed_tick_stays_bound(self):
        src = ("from time import sleep_ms, ticks_ms\n"
               "def run(ticks_ms):\n    return ticks_ms()\n"
               "start = ticks_ms()\n")
        self.assertIn("from time import sleep_ms, ticks_ms", normalize(src))

    def test_ticks_import_is_preserved_when_utime_is_rebound(self):
        src = "from time import ticks_ms\nutime = 5\nstart = ticks_ms()\n"
        self.assertEqual(normalize(src), src)


class ExceptionTests(unittest.TestCase):
    def test_keyboard_interrupt_wrapper_with_cleanup_is_preserved(self):
        src = ("try:\n    run()\nexcept KeyboardInterrupt:\n    pass\n"
               "finally:\n    cleanup()\n")
        self.assertEqual(normalize(src), src)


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


class StringConcatTests(unittest.TestCase):
    # code2blocks recognizes a concatenation only when every operand is a
    # string literal or str(...): a parenthesized sub-concatenation on the
    # right becomes math_arithmetic(ADD) with a text operand.
    def test_augassign_format_is_flattened(self):
        src = 'line = "a"\nname = "b"\nr = 3\nline += "{}={}dBm".format(name, r)\n'
        out = normalize(src)
        self.assertIn("line = str(line) + str(name) + '=' + str(r) + 'dBm'", out)
        self.assertNotIn("+ (", out)

    def test_nested_concat_flattened(self):
        out = normalize('a = "x"\nb = 1\nprint(a + ("=" + str(b)))\n')
        self.assertIn("str(a) + '=' + str(b)", out)

    def test_numeric_parentheses_untouched(self):
        out = normalize("a = 1\nb = 2\nc = 3\nprint(a + (b + c))\n")
        self.assertIn("a + (b + c)", out)


class DocstringTests(unittest.TestCase):
    # A function docstring ends up in the Blockly XML; its triple quotes then
    # close the project header early (truncated XML on reload).
    def test_function_docstring_removed(self):
        src = 'def f():\n    """Doc."""\n    return 1\n'
        out = normalize(src)
        self.assertNotIn('"""', out)
        self.assertNotIn("Doc.", out)
        self.assertIn("return 1", out)

    def test_docstring_only_function_keeps_pass(self):
        out = normalize('def f():\n    """Doc."""\n')
        self.assertIn("pass", out)

    def test_class_and_bare_string_statements_removed(self):
        src = 'class A:\n    """Doc."""\n    x = 1\n"""Commentaire."""\nprint(1)\n'
        out = normalize(src)
        self.assertNotIn("Doc.", out)
        self.assertNotIn("Commentaire.", out)

    def test_module_docstring_still_used_as_description(self):
        normalizer = SteamiNormalizer()
        normalizer.normalize('"""Titre du projet.\n\nDétails."""\nprint(1)\n')
        self.assertEqual(normalizer.description, "Titre du projet.")


class ListCountTests(unittest.TestCase):
    # code2blocks maps every `.count(...)` to text_count (count in a text):
    # on a list it fails Blockly's type checks.
    def test_list_count_uses_helper(self):
        out = normalize("seen = [False] * 3\nprint(seen.count(True))\n")
        self.assertIn("count_in_list(seen, True)", out)
        self.assertIn("def count_in_list(items, value):", out)
        self.assertNotIn(".count(", out)

    def test_list_literal_and_comprehension(self):
        out = normalize("a = [1, 2, 1]\nb = [x for x in a]\nprint(a.count(1), b.count(2))\n")
        self.assertIn("count_in_list(a, 1)", out)
        self.assertIn("count_in_list(b, 2)", out)

    def test_string_count_untouched(self):
        out = normalize('s = "banana"\nprint(s.count("a"))\n')
        self.assertIn("s.count('a')", out)
        self.assertNotIn("count_in_list", out)

    def test_unknown_receiver_untouched(self):
        out = normalize("def f(items):\n    return items.count(1)\n")
        self.assertIn("items.count(1)", out)
        self.assertNotIn("def count_in_list", out)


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

    def test_zip_over_indexable_sequences_rewrites_with_min_len(self):
        src = (
            "notes = (262, 294)\n"
            "beats = (1, 2)\n"
            "for note, beat in zip(notes, beats):\n"
            "    print(note, beat)\n"
        )
        out = normalize(src)
        self.assertNotIn("zip(", out)
        self.assertIn("for i in range(min([len(notes), len(beats)])):", out)
        self.assertIn("note = notes[i]", out)
        self.assertIn("beat = beats[i]", out)

    def test_zip_avoids_existing_index_name(self):
        src = (
            "i = 99\n"
            "a = [1, 2]\n"
            "b = [3, 4]\n"
            "for x, y in zip(a, b):\n"
            "    print(i, x, y)\n"
        )
        out = normalize(src)
        self.assertNotIn("for i in range(", out)
        self.assertIn("for j in range(min([len(a), len(b)])):", out)

    def test_zip_leaves_non_indexable_or_shadowed_zip_unchanged(self):
        src_unknown = "def f(xs, ys):\n    for a, b in zip(xs, ys):\n        print(a, b)\n"
        self.assertIn("zip(xs, ys)", normalize(src_unknown))
        src_shadowed = (
            "def zip(a, b):\n    return []\n"
            "xs = [1]\nys = [2]\n"
            "for a, b in zip(xs, ys):\n    print(a, b)\n"
        )
        self.assertIn("zip(xs, ys)", normalize(src_shadowed))

    def test_zip_leaves_target_shadowing_sequence_unchanged(self):
        src = "xs = [1, 2]\nys = [3, 4]\nfor xs, y in zip(xs, ys):\n    print(xs, y)\n"
        self.assertIn("zip(xs, ys)", normalize(src))

    def test_list_subscript_augassign_rewrites_to_assign(self):
        src = "totals = [0] * 3\nk = 0\npresses = 2\ntotals[k] += presses\n"
        out = normalize(src)
        self.assertIn("totals[k] = totals[k] + presses", out)
        self.assertNotIn("+=", out)

    def test_subscript_augassign_with_call_index_untouched(self):
        src = "totals = [0] * 3\ntotals[next_idx()] += 1\n"
        out = normalize(src)
        self.assertIn("totals[next_idx()] += 1", out)


if __name__ == "__main__":
    unittest.main()
