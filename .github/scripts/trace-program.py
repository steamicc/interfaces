#!/usr/bin/env python3
"""Run a board program with stand-ins for every board module, and print the calls that reach them.

Used by compare-sample-blocks.py, in a process of its own: the program runs with its own modules and clock.
A stand-in returns a number, the same for the same call, so that two equivalent programs take the same path.
Names of variables and optional arguments equal to their default value do not count.

Run: python3 -I trace-program.py PROGRAM [SEED]
Prints a JSON object: the calls, and the error that stopped the program if any.
"""
import array
import asyncio
import binascii
import collections
import errno
import gc
import hashlib
import importlib.abc
import importlib.machinery
import io
import json
import math
import os
import random
import re
import struct
import sys
import types

LIMIT = 1500  # calls: most programs never end
PALETTE = {
    'WHITE': (255, 255, 255), 'BLACK': (0, 0, 0), 'RED': (255, 0, 0), 'GREEN': (0, 255, 0), 'BLUE': (0, 0, 255),
    'YELLOW': (255, 255, 0), 'LIGHT': (200, 200, 200), 'GRAY': (128, 128, 128), 'DARK': (64, 64, 64),
}

calls = []
counts = collections.Counter()
clock = 0
seed = sys.argv[2] if len(sys.argv) > 2 else ''


class LimitReached(BaseException):
    pass


def flatten(args, kwargs):
    """The values given to a call, without their order nor their grouping: the blocks may name an argument."""
    values = []

    def add(value):
        if isinstance(value, (list, tuple)):
            for item in value:
                add(item)
        elif isinstance(value, (bool, str, bytes)):
            if value != '':
                values.append(str(value))
        elif isinstance(value, (int, float)):
            values.append(format(float(value), 'g'))
        elif value is not None:
            values.append('<object>')

    add(args)
    add(tuple(kwargs.values()))
    return sorted(values)


def record(name, args=(), kwargs=None):
    last = name.split('.')[-1]
    # The blocks create and start the objects themselves, and at another place.
    if last[:1].isupper() and not args and not kwargs:
        return
    if last in ('begin', 'show', 'error', 'chip'):
        return
    kwargs = {key: value for key, value in (kwargs or {}).items()
              if not (key in ('unit', 'compact') and value in ('', False))}
    if last == 'tone' and len(args) == 2 and args[1] == 0:
        args = args[:1]
    calls.append([name, flatten(args, kwargs)])
    if len(calls) >= LIMIT:
        raise LimitReached


def number_of(text):
    return sum(ord(char) * (index + 1) for index, char in enumerate(text))


class StandIn(int):
    """A module attribute, an object or a result: it accepts every use, and counts as a number."""

    def __new__(cls, name, value):
        self = int.__new__(cls, value)
        self.__dict__['_name'] = name
        return self

    def __getattr__(self, name):
        if name.startswith('__'):
            raise AttributeError(name)
        return StandIn(self._name + '.' + name, number_of(self._name + name) % 100)

    def __call__(self, *args, **kwargs):
        name = self._name
        record(name, args, kwargs)
        index = counts[name]
        counts[name] += 1
        last = name.split('.')[-1]
        if last[:1].isupper():
            return StandIn(name, 0)
        if last == 'begin':
            return True
        draw = random.Random(number_of(f'{seed}{name}.{index}') * 7919 + index)
        if last.startswith(('is_', 'was_', 'has_')):
            return draw.random() < 0.4
        return StandIn(name + '()', draw.randrange(100))

    def __radd__(self, other):
        return other + (str(int(self)) if isinstance(other, str) else int(self))

    def __enter__(self):
        return self

    def __exit__(self, *_):
        return False

    async def __aenter__(self):
        return self

    async def __aexit__(self, *_):
        return False

    def __await__(self):
        return self
        yield

    def __iter__(self):
        return iter([1, 2, 3])

    async def __aiter__(self):
        for value in range(1, 4):
            yield StandIn(self._name + '[]', value)

    def __getitem__(self, index):
        return [1, 2] if isinstance(index, slice) else StandIn(self._name + '[]', 1)

    def __setitem__(self, index, value):
        record(self._name + '[]=', (index, value))

    def __len__(self):
        return 3

    def split(self, *_):
        return ['1', '2']

    def decode(self, *_):
        return 'abc'

    def strip(self, *_):
        return 'abc'


class StandInModule(types.ModuleType):
    def __getattr__(self, name):
        if name.startswith('__'):
            raise AttributeError(name)
        if self.__name__ == 'steami_screen' and name in PALETTE:
            return PALETTE[name]
        return StandIn(self.__name__ + '.' + name, number_of(name) % 100)


class StandInFinder(importlib.abc.MetaPathFinder, importlib.abc.Loader):
    def find_spec(self, name, path, target=None):
        return importlib.machinery.ModuleSpec(name, self, is_package=True)

    def create_module(self, spec):
        return StandInModule(spec.name)

    def exec_module(self, module):
        pass


class StandInFile:
    def __init__(self, *args):
        record('open', args)

    def __enter__(self):
        return self

    def __exit__(self, *_):
        return False

    def __iter__(self):
        return iter(['1;2\n'])

    def write(self, data):
        record('write', (data,))
        return len(data)

    def read(self, *_):
        return 'abc'

    def readline(self):
        return ''

    def close(self):
        record('close')


def sleep_ms(duration):
    global clock
    clock += int(duration)
    record('sleep', (int(duration),))


def ticks_ms():
    global clock
    clock += 1
    return clock


async def async_sleep_ms(duration):
    sleep_ms(duration)
    await real_sleep(0)


async def async_sleep(duration):
    await async_sleep_ms(float(duration) * 1000)


async def wait_for_ms(awaitable, duration):
    return await awaitable


class ThreadSafeFlag(asyncio.Event):
    async def wait(self):
        await async_sleep_ms(1)
        self.clear()


real_sleep = asyncio.sleep
asyncio.sleep = async_sleep
asyncio.sleep_ms = async_sleep_ms
asyncio.wait_for_ms = wait_for_ms
asyncio.ThreadSafeFlag = ThreadSafeFlag
gc.mem_free = gc.mem_alloc = lambda: 1000

time = types.ModuleType('time')
time.__dict__.update(
    sleep=lambda duration: sleep_ms(float(duration) * 1000),
    sleep_ms=sleep_ms,
    sleep_us=lambda duration: record('sleep_us', (int(duration),)),
    ticks_ms=ticks_ms,
    ticks_us=lambda: ticks_ms() * 1000,
    ticks_diff=lambda end, start: end - start,
    ticks_add=lambda start, duration: start + duration,
    time=lambda: clock // 1000,
    localtime=lambda *_: (2026, 1, 1, 0, 0, 0, 0, 1),
    mktime=lambda _: 0,
)

with open(sys.argv[1], encoding='utf-8') as file:
    program = compile(file.read(), sys.argv[1], 'exec')
output = sys.stdout
error = None
try:
    asyncio.run(real_sleep(0))  # loads what asyncio needs before the modules are replaced
    sys.modules.update(
        time=time, utime=time, uasyncio=asyncio, urandom=random, ustruct=struct, ujson=json, ucollections=collections,
        ubinascii=binascii, uhashlib=hashlib, ure=re, umath=math,
    )
    sys.meta_path.insert(0, StandInFinder())
    random.seed(1)
    sys.stdout = io.StringIO()
    exec(program, {
        '__name__': '__main__',
        'print': lambda *args, **_: record('print', (' '.join(map(str, args)),)),
        'open': StandInFile,
        'input': lambda *_: '1',
        'const': lambda value: value,
    })
except LimitReached:
    pass
except BaseException as exception:
    error = re.sub(r' at 0x[0-9a-f]+', '', repr(exception))[:160]
json.dump({'calls': calls, 'error': error}, output)
output.flush()
os._exit(0)  # tasks left by the program must not delay the end
