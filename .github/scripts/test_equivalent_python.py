#!/usr/bin/env python3
"""Unit tests of the comparison of two programs by what they do.

Run: python3 .github/scripts/test_equivalent_python.py
"""

import unittest

from equivalent_python import equivalent


class EquivalentCase(unittest.TestCase):
    def same(self, before, after):
        self.assertTrue(equivalent(before, after), f"should be equivalent:\n{before}\n---\n{after}")

    def different(self, before, after):
        self.assertFalse(equivalent(before, after), f"should differ:\n{before}\n---\n{after}")


class WritingTests(EquivalentCase):
    def test_same_text(self):
        self.same("x = 1\n", "x = 1\n")

    def test_other_value(self):
        self.different("x = 1\n", "x = 2\n")
        self.different("x = 1\n", "x = 1.0\n")
        self.different("x = 1\n", "x = True\n")

    def test_parentheses_that_change_nothing(self):
        self.same("y = 2 * a % b\n", "y = (2 * a) % b\n")

    def test_parentheses_that_change_the_result(self):
        self.different("y = 2 * a % b\n", "y = 2 * (a % b)\n")

    def test_invalid_python(self):
        self.different("x = 1\n", "x = = 1\n")

    def test_a_lost_comment_is_a_difference(self):
        self.different("# compteur\nx = 1\n", "x = 1\n")
        self.same("# compteur\nx = 1\n", "x = 1\n# compteur\n")


class StrTests(EquivalentCase):
    def test_print_of_one_value(self):
        self.same("print(f())\n", "print(str(f()))\n")
        self.same("print(a(), b())\n", "print(str(a()), b())\n")

    def test_print_with_a_splat(self):
        self.different("print(*f())\n", "print(*str(f()))\n")

    def test_str_of_a_text(self):
        self.same("s.title('A')\n", "s.title(str('A'))\n")
        self.same("s.title('n = ' + str(g()))\n", "s.title(str('n = ' + str(g())))\n")
        self.same("s.title('{:.1f}'.format(g()))\n", "s.title(str('{:.1f}'.format(g())))\n")
        self.same("s.title(f'{g()} mm')\n", "s.title(str(f'{g()} mm'))\n")

    def test_str_of_a_variable_that_is_always_a_text(self):
        self.same("m = 'A'\ns.title(m)\n", "m = 'A'\ns.title(str(m))\n")

    def test_str_of_a_variable_that_can_be_a_number(self):
        self.different("m = 'A'\nif f():\n    m = 1\ns.title(m)\n", "m = 'A'\nif f():\n    m = 1\ns.title(str(m))\n")

    def test_str_of_an_unknown_value(self):
        self.different("s.title(f())\n", "s.title(str(f()))\n")

    def test_the_program_defines_str(self):
        self.different("def str(x):\n    return 'a'\nprint(b)\n", "def str(x):\n    return 'a'\nprint(str(b))\n")

    def test_the_program_defines_print(self):
        self.different("print = send\nprint(b)\n", "print = send\nprint(str(b))\n")


class JoinedTextTests(EquivalentCase):
    def test_f_string_and_join(self):
        self.same("x = g()\ns.title(f'a {x} b')\n", "x = g()\ns.title('a ' + str(x) + ' b')\n")
        self.same("s.title(f'{g()}')\n", "s.title(str(g()))\n")
        self.same("s.title(f'{g()!s} b')\n", "s.title(str(g()) + ' b')\n")
        self.same("a = f'plain'\nf(a)\n", "a = 'plain'\nf(a)\n")
        self.same("a = f'{{{g()}}}'\n", "a = '{' + str(g()) + '}'\n")

    def test_f_string_and_format(self):
        self.same("a = f'{g():.1f} C'\n", "a = '{:.1f} C'.format(g())\n")
        self.same("a = f'{g():.1f} C'\n", "a = '{:.1f}'.format(g()) + ' C'\n")
        self.same("a = '{} {}'.format(g(), h())\n", "a = str(g()) + ' ' + str(h())\n")

    def test_print_of_one_field(self):
        self.same("print(f'{g()}')\n", "print(str(g()))\n")
        self.same("print(f'{g()}')\n", "print(g())\n")

    def test_joins_in_another_order(self):
        self.same("a = 'x' + ('y' + str(g()))\n", "a = 'x' + 'y' + str(g())\n")
        self.same("a = 'x' + str('y' + str(g()))\n", "a = f'xy{g()}'\n")

    def test_a_text_added_to_a_text(self):
        self.same("m = 'a'\nm += 'b' + str(g())\n", "m = 'a'\nm = m + f'b{g()}'\n")

    def test_another_text(self):
        self.different("a = f'a{g()}'\n", "a = 'b' + str(g())\n")
        self.different("a = f'{g()}{h()}'\n", "a = str(h()) + str(g())\n")
        self.different("a = f'{g():.1f}'\n", "a = f'{g():.2f}'\n")
        self.different("a = f'{g():.1f}'\n", "a = str(g())\n")
        self.different("a = f'{g()!r}'\n", "a = str(g())\n")
        self.different("a = f'{g()}'\n", "a = g()\n")

    def test_a_join_of_a_value_that_may_not_be_a_text(self):
        self.different("a = 'x' + g()\n", "a = 'x' + str(g())\n")
        self.different("a = g() + h()\n", "a = str(g()) + str(h())\n")

    def test_numbered_fields(self):
        self.different("a = '{1}{0}'.format(g(), h())\n", "a = '{}{}'.format(g(), h())\n")

    def test_the_program_defines_str(self):
        self.different("def str(x):\n    return 'a'\na = f'{g()}b'\n", "def str(x):\n    return 'a'\na = str(g()) + 'b'\n")


class ParameterTests(EquivalentCase):
    def test_parameter_that_always_gets_a_text(self):
        program = "def show(t):\n    s.title({})\nshow('a')\nshow('b')\n"
        self.same(program.format("t"), program.format("str(t)"))

    def test_parameter_that_gets_a_number_once(self):
        program = "def show(t):\n    s.title({})\nshow('a')\nshow(2)\n"
        self.different(program.format("t"), program.format("str(t)"))

    def test_parameter_of_a_function_given_as_a_value(self):
        program = "def show(t):\n    s.title({})\nshow('a')\non_receive(show)\n"
        self.different(program.format("t"), program.format("str(t)"))

    def test_parameter_changed_in_the_function(self):
        program = "def show(t):\n    t = f(t)\n    s.title({})\nshow('a')\n"
        self.different(program.format("t"), program.format("str(t)"))

    def test_default_value_of_a_parameter(self):
        program = "def show(t, n=1.5):\n    s.put({})\nshow('a')\n"
        self.different(program.format("n"), program.format("int(n)"))

    def test_keyword_argument(self):
        program = "def show(n):\n    s.put({})\nshow(n=3)\n"
        self.same(program.format("n"), program.format("int(n)"))

    def test_splat_argument(self):
        program = "def show(n):\n    s.put({})\nshow(*args)\n"
        self.different(program.format("n"), program.format("int(n)"))

    def test_local_variable_hides_the_one_of_the_program(self):
        program = "n = 1\ndef show():\n    n = f()\n    s.put({})\nshow()\n"
        self.different(program.format("n"), program.format("int(n)"))

    def test_global_variable_changed_by_a_function(self):
        program = "n = 1\ndef change():\n    global n\n    n = f()\nchange()\ns.put({})\n"
        self.different(program.format("n"), program.format("int(n)"))

    def test_result_of_a_function(self):
        program = "def double(n):\n    return int(n) * 2\ns.put({})\n"
        self.same(program.format("double(f())"), program.format("int(double(f()))"))

    def test_result_of_a_function_that_the_comparison_rewrites(self):
        # the local n is a decimal, the one of the program an integer
        program = "n = 1\ndef f():\n    n = 1.5\n    return n\nf()\ns.put({})\n"
        self.different(program.format("f()"), program.format("int(f())"))

    def test_function_that_can_return_nothing(self):
        program = "def half(n):\n    if n:\n        return 2\ns.put({})\n"
        self.different(program.format("half(3)"), program.format("int(half(3))"))

    def test_variable_of_a_nested_function(self):
        program = "n = 1\ndef a():\n    n = 'x'\n    def b():\n        s.put({})\n    b()\na()\n"
        self.different(program.format("n"), program.format("int(n)"))


class IntTests(EquivalentCase):
    def test_int_of_an_integer(self):
        self.same("s.put(3 // 2)\n", "s.put(int(3 // 2))\n")
        self.same("n = 0\nwhile True:\n    n += 1\n    s.put(n)\n", "n = 0\nwhile True:\n    n += 1\n    s.put(int(n))\n")
        self.same("for i in range(3):\n    s.put(i)\n", "for i in range(3):\n    s.put(int(i))\n")
        self.same("s.put(max(1, min(5, 3)))\n", "s.put(int(max(1, min(5, 3))))\n")

    def test_int_of_a_decimal(self):
        self.different("s.put(3 / 2)\n", "s.put(int(3 / 2))\n")
        self.different("f = 440.5\ns.put(f)\n", "f = 440.5\ns.put(int(f))\n")

    def test_a_negative_power_is_a_decimal(self):
        self.different("n = f2(-1)\ns.put(2 ** -1)\n", "n = f2(-1)\ns.put(int(2 ** -1))\n")

    def test_int_of_a_boolean(self):
        self.different("s.put(a > b)\n", "s.put(int(a > b))\n")

    def test_the_pairs_of_a_list(self):
        program = "notes = [(262, 200), (294, 400)]\nfor f, d in notes:\n    s.put({})\n"
        self.same(program.format("f"), program.format("int(f)"))

    def test_a_pair_with_a_decimal(self):
        program = "notes = [(262, 200), (293.7, 400)]\nfor f, d in notes:\n    s.put({})\n"
        self.different(program.format("f"), program.format("int(f)"))
        self.same(program.format("d"), program.format("int(d)"))

    def test_a_value_added_to_a_list(self):
        program = "notes = [1, 2]\nnotes.append(g())\ns.put({})\n"
        self.different(program.format("notes[0]"), program.format("int(notes[0])"))

    def test_a_value_written_in_a_list_under_another_name(self):
        program = "notes = [1, 2]\nn = notes\nn[0] = 1.5\ns.put({})\n"
        self.different(program.format("notes[0]"), program.format("int(notes[0])"))

    def test_a_list_changed_by_unknown_code(self):
        program = "notes = [1, 2]\nfill(notes)\ns.put({})\n"
        self.different(program.format("notes[0]"), program.format("int(notes[0])"))

    def test_an_unknown_integer_index(self):
        self.different("s.put(d[k()])\n", "s.put(d[int(k())])\n")
        self.same("n = [1, 2]\nfor i in range(2):\n    s.put(n[i])\n", "n = [1, 2]\nfor i in range(2):\n    s.put(n[int(i)])\n")

    def test_a_sensor_of_the_library(self):
        program = "from steami import {}\nx = {}()\ns.put({})\n"
        self.same(program.format("Distance", "Distance", "x.read()"), program.format("Distance", "Distance", "int(x.read())"))
        self.different(program.format("Temperature", "Temperature", "x.read()"),
                       program.format("Temperature", "Temperature", "int(x.read())"))


    def test_a_repeated_list(self):
        program = "n = [0] * 3\ns.put({})\n"
        self.same(program.format("n[0]"), program.format("int(n[0])"))


class AddTests(EquivalentCase):
    def test_a_number_added_in_place(self):
        self.same("n = 0\nn += 2\nf(n)\n", "n = 0\nn = n + 2\nf(n)\n")

    def test_a_list_changed_in_place(self):
        self.different("a = []\nb = a\na += [1]\nf(b)\n", "a = []\nb = a\na = a + [1]\nf(b)\n")


class ToneTests(EquivalentCase):
    HEAD = "from steami import tone\n"

    def test_the_duration_is_an_integer_for_tone(self):
        self.same(self.HEAD + "tone(440, d())\n", self.HEAD + "tone(int(440), int(d()))\n")

    def test_the_default_duration(self):
        self.same(self.HEAD + "tone(440)\n", self.HEAD + "tone(int(440), int(0))\n")
        self.different(self.HEAD + "tone(440)\n", self.HEAD + "tone(int(440), int(1))\n")

    def test_a_decimal_frequency_changes_the_note(self):
        self.different(self.HEAD + "tone(f())\n", self.HEAD + "tone(int(f()), int(0))\n")

    def test_another_function_named_tone(self):
        self.different("def tone(f, d):\n    pass\ntone(1, d())\n", "def tone(f, d):\n    pass\ntone(1, int(d()))\n")


class DefaultTests(EquivalentCase):
    HEAD = "from steami import Screen\ns = Screen()\n"

    def test_defaults_of_the_screen(self):
        for short, full in (
            ("s.face('happy')", "s.face('happy', compact=False)"),
            ("s.text('a')", "s.text('a', at='CENTER')"),
            ("s.circle(1, 2, 3)", "s.circle(1, 2, 3, color=(255, 255, 255), fill=False)"),
            ("s.value(3)", "s.value(3, at='CENTER')"),
            ("s.bar(3)", "s.bar(3, 100)"),
        ):
            self.same(self.HEAD + short + "\n", self.HEAD + full + "\n")

    def test_the_colours_of_the_library(self):
        head = "from steami_screen import RED\n" + self.HEAD
        self.same(head + "s.text('a', color=RED)\n", head + "s.text('a', color=(255, 85, 85))\n")
        self.different(head + "s.text('a', color=RED)\n", head + "s.text('a', color=(255, 0, 0))\n")

    def test_another_value_than_the_default(self):
        self.different(self.HEAD + "s.face('happy')\n", self.HEAD + "s.face('happy', compact=True)\n")
        self.different(self.HEAD + "s.text('a')\n", self.HEAD + "s.text('a', at='N')\n")

    def test_position_or_keyword(self):
        self.same(self.HEAD + "s.text('a', 'N')\n", self.HEAD + "s.text('a', at='N')\n")

    def test_the_method_of_another_object(self):
        self.different("s = Other()\ns.face('happy')\n", "s = Other()\ns.face('happy', compact=False)\n")

    def test_range(self):
        self.same("for i in range(n):\n    f(i)\n", "for i in range(0, n, 1):\n    f(i)\n")
        self.same("for i in range(1, n):\n    f(i)\n", "for i in range(1, n, 1):\n    f(i)\n")
        self.different("for i in range(n):\n    f(i)\n", "for i in range(1, n, 1):\n    f(i)\n")


class ReturnTests(EquivalentCase):
    def test_return_none_at_the_end(self):
        self.same("def f():\n    g()\n", "def f():\n    g()\n    return None\n")
        self.same("def f():\n    if a:\n        return\n    g()\n", "def f():\n    if a:\n        return None\n    g()\n")

    def test_return_none_before_the_end(self):
        self.different("def f():\n    if a:\n        h()\n    g()\n", "def f():\n    if a:\n        h()\n        return None\n    g()\n")


class ImportTests(EquivalentCase):
    def test_order(self):
        self.same("import a\nimport b\nx = 1\n", "import b\nimport a\nx = 1\n")

    def test_name_or_module(self):
        self.same("from math import isnan\nf(isnan(x))\n", "import math\nf(math.isnan(x))\n")
        self.same("import time as t\nt.sleep(1)\n", "import utime\nutime.sleep(1)\n")

    def test_missing_import(self):
        self.different("import math\nf(math.pi)\n", "f(math.pi)\n")

    def test_an_import_that_is_not_used(self):
        self.same("import math\nx = 1\n", "x = 1\n")

    def test_a_module_that_acts_when_it_is_imported(self):
        self.different("import jeu\n", "x = 1\n")

    def test_a_name_imported_then_changed(self):
        self.different("from math import pi\npi = 3\nf(pi)\n", "import math\npi = 3\nf(math.pi)\n")


class OrderTests(EquivalentCase):
    def test_objects_created_before_the_constants(self):
        self.same("from steami import Led\nN = 3\nled = Led()\nled.on(Led.RED)\n",
                  "from steami import Led\nled = Led()\nN = 3\nled.on(Led.RED)\n")

    def test_functions_before_the_constants(self):
        self.same("N = 3\ndef f():\n    g(N)\nf()\n", "def f():\n    g(N)\nN = 3\nf()\n")

    def test_a_constant_used_before_its_value(self):
        self.different("a = 1\nb = a\nf(b)\n", "b = a\na = 1\nf(b)\n")

    def test_actions_keep_their_order(self):
        self.different("f()\ng()\n", "g()\nf()\n")

    def test_an_object_is_not_created_before_an_action(self):
        self.different("from steami import Screen\nf()\ns = Screen()\n", "from steami import Screen\ns = Screen()\nf()\n")

    def test_a_variable_with_two_values(self):
        self.different("a = 1\na = 2\nf(a)\n", "a = 2\na = 1\nf(a)\n")

    def test_a_constant_computed_from_constants(self):
        # The blocks create the objects of the library first.
        self.same("import math\nfrom steami import Led\nLN2 = math.log(2)\nled = Led()\nled.on(LN2)\n",
                  "import math\nfrom steami import Led\nled = Led()\nLN2 = math.log(2)\nled.on(LN2)\n")
        self.same("from steami import Led\nA4 = float(440)\nled = Led()\nled.on(A4)\n",
                  "from steami import Led\nled = Led()\nA4 = float(440)\nled.on(A4)\n")
        self.same("L = [1, 2]\nN = len(L)\ndef f():\n    g(N)\nf()\n", "def f():\n    g(N)\nL = [1, 2]\nN = len(L)\nf()\n")

    def test_a_value_that_is_not_constant_keeps_its_place(self):
        src = "from steami import Led\n%s\nled = Led()\nled.on(x)\n"
        moved = "from steami import Led\nled = Led()\n%s\nled.on(x)\n"
        for value in ("x = input()", "x = len(input())", "def len(a):\n    print(a)\nx = len('a')"):
            self.different(src % value, moved % value)


class SeveralNamesTests(EquivalentCase):
    def test_a_constant(self):
        self.same("a = b = 0\nf(a, b)\n", "a = 0\nb = 0\nf(a, b)\n")
        self.same("def g():\n    a = b = -1\n    f(a, b)\n", "def g():\n    a = -1\n    b = -1\n    f(a, b)\n")

    def test_a_value_computed_once(self):
        self.same("a = b = c = f()\ng(a, b, c)\n", "a = f()\nb = a\nc = a\ng(a, b, c)\n")
        self.different("a = b = f()\ng(a, b)\n", "a = f()\nb = f()\ng(a, b)\n")
        self.different("a = b = []\ng(a, b)\n", "a = []\nb = []\ng(a, b)\n")

    def test_other_targets(self):
        self.different("l[0] = b = f()\ng(b)\n", "l[0] = f()\nb = l[0]\ng(b)\n")


class SliceTests(EquivalentCase):
    def test_from_the_first_item(self):
        self.same("f(x[0:3])\n", "f(x[:3])\n")
        self.same("f(x[0:3:2])\n", "f(x[:3:2])\n")

    def test_other_slices(self):
        self.different("f(x[1:3])\n", "f(x[:3])\n")
        self.different("f(x[0:3:-1])\n", "f(x[:3:-1])\n")
        self.different("f(x[0:3:n])\n", "f(x[:3:n])\n")
        self.different("f(x[0:])\n", "f(x[1:])\n")


class ReadOnlyListTests(EquivalentCase):
    LISTS = "from steami import Screen\ns = Screen()\nvalues = []\nvalues.append(1.5)\ng(values)\nPAGES = ['a', 'b']\n"

    def test_a_text_of_a_list_that_is_only_read(self):
        # Another list holds numbers: it says nothing about this one.
        self.same(self.LISTS + "s.title(PAGES[i])\nf(len(PAGES))\n", self.LISTS + "s.title(str(PAGES[i]))\nf(len(PAGES))\n")

    def test_a_list_that_the_program_can_change(self):
        for change in ("PAGES[0] = 1", "PAGES.append(1)", "g(PAGES)", "p = PAGES", "PAGES += [1]", "PAGES = [1]", "del PAGES[0]"):
            with self.subTest(change):
                src = self.LISTS + change + "\ns.title(%s)\n"
                self.different(src % "PAGES[i]", src % "str(PAGES[i])")


if __name__ == "__main__":
    unittest.main()
