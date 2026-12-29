#!/usr/bin/env python3
"""The STeaMi copies of the RSA helpers give what the common helpers give (steamicc/interfaces#216).

The copies (steami/assets/js/constants/generators/functions.js) are written in the form the Python to blocks
translation recognizes: this runs both versions with the same random seeds, and compares the results and the errors.

Run: python3 .github/scripts/test_rsa_helpers.py
"""

import math
import random
import re
from pathlib import Path

OPEN_INTERFACE = Path(__file__).resolve().parents[2] / "openInterface"
# name of the STeaMi copy: (name of the common helper, name of the function)
HELPERS = {
    "RSA_GCD": ("DEF_MATH_GCD", "math_gcd"),
    "RSA_GCDE": ("DEF_MATH_GCDE", "math_gcde"),
    "RSA_IS_PRIME": ("DEF_MATH_IS_PRIME", "math_isPrime"),
    "RSA_GENERATE_PRIME": ("DEF_MATH_GENERATE_PRIME", "math_generate_prime"),
    "RSA_GENERATE_KEYS": ("DEF_MATH_RSA_GENERATE_KEYS", "math_RSA_generate_keys"),
    "RSA_MOD_POW": ("DEF_MATH_MOD_POW", "math_mod_pow"),
    "RSA_CIPHER": ("DEF_MATH_RSA_CIPHER_MESSAGE", "math_RSA_cipher_message"),
    "RSA_DECIPHER": ("DEF_MATH_RSA_DECIPHER_MESSAGE", "math_RSA_decipher_message"),
}


def load(interface: str, names: list[str]) -> dict:
    source = (OPEN_INTERFACE / interface / "assets/js/constants/generators/functions.js").read_text(encoding="utf-8")
    scope = {"math": math, "random": random}
    for name in names:
        code = re.search(rf"\b{name}:\s*`(.*?)`", source, re.S)
        assert code, f"{name} not found in {interface}"
        exec(code.group(1).replace("\\\\", "\\"), scope)
    return scope


common = load("interfaces", [name for name, _ in HELPERS.values()])
steami = load("steami", list(HELPERS))
cases = 0


def same(function: str, *args, seed: int = 0) -> object:
    """Call both versions with the same seed: same result, or same error."""
    global cases
    results = []
    for scope in (common, steami):
        random.seed(seed)
        try:
            results.append(("value", scope[function](*args)))
        except Exception as error:
            results.append((type(error).__name__, str(error)))
    assert results[0] == results[1], (function, args, seed, results)
    cases += 1
    return results[0][1]


numbers = [0, 1, 2, 3, 6, 9, 17, 25, 35, 49, 97, 3120, 3233, 65537, 2**31 - 1]
for a in numbers:
    for b in numbers:
        same("math_gcd", a, b)
        same("math_gcd", -a, b)
        same("math_gcde", a, b)
        same("math_mod_pow", a, b, 3233)
for n in [*range(-3, 500), 7919, 65537, 65535, 2.0, 2.5, 9.0, "7", "8", "a", None]:
    same("math_isPrime", n)
for bits in (7, 8, 9, 12, 16, 33):
    for seed in range(20):
        same("math_generate_prime", bits, seed=seed)
        keys = same("math_RSA_generate_keys", bits, seed=seed)
        if isinstance(keys, str):  # the text of the error
            continue
        public, private = keys
        for text in ("", "Bonjour", "été 123", "漢字"):
            coded = same("math_RSA_cipher_message", text, public)
            if "too large" not in coded:
                assert same("math_RSA_decipher_message", coded, private) == text
same("math_RSA_decipher_message", " 2790  2235\n", (3233, 2753))
same("math_RSA_decipher_message", "x", (3233, 2753))
# the key of the lessons: p = 61, q = 53
assert same("math_RSA_cipher_message", "A", (3233, 17)) == "2790"

assert cases > 1500, cases
print("RSA helpers: identical on", cases, "cases")
