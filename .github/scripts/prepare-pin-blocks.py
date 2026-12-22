"""Make the extracted programs of the pin blocks runnable by the blocks validator.

The validator runs the Python of each block alone. `led.on()` acts on a variable, so alone it
fails with a NameError. The extractor also lists one variant for each variable of the editor.
This filter reads the extracted JSON on stdin, keeps one variant for each combination of the
other fields, and creates the pin before the call, as a program does.
"""

import json
import re
import sys

PIN_VARIABLE_BLOCKS = ("io_steami_pinOnOff", "io_steami_pinWrite", "io_steami_pinRead")
SETUP = "from machine import Pin\n\n{name} = Pin('P0', Pin.OUT)\n"


def prepare(variants):
    kept = {}
    for variant in variants:
        fields = {name: value for name, value in variant["fields"].items() if name != "VAR"}
        call = re.search(r"^(?:result = )?(\w+)\.(?:on|off|value)\(", variant["python"], re.M)
        if not call:
            raise SystemExit(f"no call on a pin variable in {variant!r}")
        python = SETUP.format(name=call[1]) + variant["python"]
        kept.setdefault(json.dumps(fields, sort_keys=True), {"fields": fields, "python": python})
    return list(kept.values())


extracts = json.load(sys.stdin)
for block in PIN_VARIABLE_BLOCKS:
    if block not in extracts["extractions"]:
        raise SystemExit(f"{block} is not among the extracted blocks")
    extracts["extractions"][block] = prepare(extracts["extractions"][block])
json.dump(extracts, sys.stdout, ensure_ascii=False, indent=2)
print()
