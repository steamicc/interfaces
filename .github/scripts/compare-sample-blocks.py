#!/usr/bin/env python3
"""Compare the programs of micropython-steami-sample with the Python that their blocks write (steamicc/interfaces#260).

Each program is opened in the editor as a user would, without any preparation, then the Python of its blocks is read.
Both versions run with stand-ins for the board modules (trace-program.py), and the calls that reach them are compared.
The calls miss the parts that do not run, so the texts are compared too: functions, undefined names, constants and
keywords that disappear.

Run: python3 .github/scripts/compare-sample-blocks.py PATH_OF_MICROPYTHON_STEAMI_SAMPLE [--keep DIRECTORY]

The program is main-vittascience.py when the example has one, else main.py: the one that the site opens.
Exit codes: 0 nothing to report, 1 at least one program differs, 2 the comparison could not run.
"""
import argparse
import ast
import builtins
import collections
import concurrent.futures
import io
import json
import subprocess
import sys
import tempfile
import tokenize
from pathlib import Path

SCRIPTS = Path(__file__).resolve().parent
TRACE_LIMIT = 1500
# Two draws of the values given by the stand-ins: another path in the program.
SEEDS = ('', 'b')

# {program: (difference, reason)}. Another difference in the same program is reported.
ACCEPTED = {
    'boussole/inclinee': (
        "call 3: ['steami.Compass.calibrate', ['12']] became ['steami.Compass.calibrate', ['12', 'False']]",
        'the block writes save=False, the default value'),
    'bq27441/tamagotchi': (
        "call 0: ['steami.Steami.i2c', []] became ['micropython.native', ['<object>']]",
        'the functions are written before the rest of the program, here with their decorator'),
    'communication/spi2': (
        "call 0: ['machine.Pin', ['1', '85', 'P16']] became ['machine.Pin', ['85', 'P16']]",
        'the blocks create the pin too; the line of the program that sets it to 1 is kept as code and runs next'),
    'ecran/humidite': (
        "call 4: ['steami.Screen.bar', ['11']] became ['steami.Screen.bar', ['100', '11']]",
        'the block writes the maximum of the bar, 100 by default'),
    'io/sortie-numerique': (
        "call 1: ['machine.Pin.on', []] became ['machine.Pin', ['85', 'P0']]",
        'the blocks create the pin too; the line of the program is kept as code'),
    'lis2mdl/compass-display': (
        "call 6: ['steami.Screen.text', ['Calibration...']] became ['steami.Screen.text', ['CENTER', 'Calibration...']]",
        'the block writes the position, CENTER by default'),
}

KEYWORDS = {
    'and', 'or', 'not', 'in', 'is', 'lambda', 'if', 'else', 'elif', 'for', 'while', 'return', 'break', 'continue',
    'try', 'except', 'finally', 'raise', 'with', 'await', 'async', 'yield', 'global', 'nonlocal', 'None', 'True',
    'False', 'del', 'assert',
}
# Not +=: the blocks write it in full.
OPERATORS = {'%', '//', '**', '<<', '>>', '&', '|', '^', '~', '==', '!=', '<', '>', '<=', '>=', ':='}


def programs(sample):
    """{page/example: program} for every example."""
    found = {}
    for main in sorted((sample / 'examples').glob('*/*/main.py')):
        variant = main.with_name('main-vittascience.py')
        found[main.parent.relative_to(sample / 'examples').as_posix()] = variant if variant.exists() else main
    return found


def regenerate(paths, work):
    """The Python of the blocks of each program."""
    listing, output = work / 'programs.json', work / 'blocks.json'
    listing.write_text(json.dumps({name: str(path) for name, path in paths.items()}), encoding='utf-8')
    subprocess.run(
        ['bash', SCRIPTS / 'with-steami-browser.sh', SCRIPTS.parents[1],
         'node', SCRIPTS / 'regenerate-from-blocks.mjs', listing, output], check=True)
    return json.loads(output.read_text(encoding='utf-8'))


def trace(path, seed):
    try:
        result = subprocess.run([sys.executable, '-I', SCRIPTS / 'trace-program.py', path, seed],
                                capture_output=True, text=True, timeout=40, cwd=path.parent)
    except subprocess.TimeoutExpired:
        return {'calls': [], 'error': 'no end after 40 s'}
    if result.returncode:
        raise RuntimeError(f'{path}: {result.stderr[-500:]}')
    return json.loads(result.stdout)


def undefined_names(tree):
    defined, used = set(dir(builtins)) | {'__name__', '__file__', 'const'}, set()
    for node in ast.walk(tree):
        if isinstance(node, ast.Name):
            (used if isinstance(node.ctx, ast.Load) else defined).add(node.id)
        elif isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            defined.add(node.name)
        elif isinstance(node, ast.arg):
            defined.add(node.arg)
        elif isinstance(node, ast.alias):
            defined.add((node.asname or node.name).split('.')[0])
        elif isinstance(node, ast.ExceptHandler) and node.name:
            defined.add(node.name)
    return used - defined


def definitions(tree):
    return {node.name for node in ast.walk(tree)
            if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef))}


def lost_constants(before, after):
    """Numbers and texts that are gone. The blocks write 1.0 as 1, join the lines of a text and indent it."""
    def values(tree):
        found = [node.value for node in ast.walk(tree) if isinstance(node, ast.Constant)]
        return ({value for value in found if isinstance(value, (int, float)) and not isinstance(value, bool)},
                {type(value)().join(value.split()) for value in found if isinstance(value, (str, bytes))})

    (numbers, texts), (new_numbers, new_texts) = values(before), values(after)
    lost_texts = {text for text in texts if not any(type(new) is type(text) and text in new for new in new_texts)}
    return {repr(value) for value in (numbers - new_numbers) | lost_texts}


def symbols(source):
    """How many times each keyword and operator is written."""
    found = collections.Counter()
    for token in tokenize.generate_tokens(io.StringIO(source).readline):
        if (token.type == tokenize.NAME and token.string in KEYWORDS
                or token.type == tokenize.OP and token.string in OPERATORS):
            found[token.string] += 1
    return found


def compare_calls(program, generated):
    """(first difference or None, error that stopped both programs or None)."""
    stopped = None
    for seed in SEEDS:
        before, after = trace(program, seed), trace(generated, seed)
        for index, (expected, actual) in enumerate(zip(before['calls'], after['calls'])):
            if expected != actual:
                return f'call {index}: {expected} became {actual}', None
        if before['error'] != after['error']:
            return f'error: {before["error"]} became {after["error"]}', None
        if len(before['calls']) != len(after['calls']):
            return f'{len(before["calls"])} calls became {len(after["calls"])}', None
        if before['error']:
            stopped = f'stopped after {len(before["calls"])} calls by {before["error"]}'
    return None, stopped


def compare(program, generated, result):
    """(status, details) of one program."""
    if 'error' in result:
        return 'different', [f'conversion: {result["error"]}']
    generated.write_text(result['code'], encoding='utf-8')
    source = program.read_text(encoding='utf-8')
    try:
        compile(result['code'], program.name, 'exec')  # sees more than ast.parse, as await outside a function
        before, after = ast.parse(source), ast.parse(result['code'])
    except SyntaxError as error:
        return 'different', [f'syntax: {error}']
    details = []
    for title, values in (
        ('lost functions', definitions(before) - definitions(after)),
        ('undefined names', undefined_names(after) - undefined_names(before)),
        ('lost constants', lost_constants(before, after)),
        ('lost keywords or operators', symbols(source) - symbols(result['code'])),
    ):
        if values:
            details.append(f'{title}: {", ".join(sorted(values))}')
    difference, stopped = compare_calls(program, generated)
    if difference:
        details.insert(0, difference)
    if details:
        return 'different', details
    return ('partial', [stopped]) if stopped else ('equivalent', [])


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n', 1)[0])
    parser.add_argument('sample', type=Path, help='checkout of micropython-steami-sample')
    parser.add_argument('--keep', type=Path, help='directory that receives the Python of the blocks')
    options = parser.parse_args()
    paths = programs(options.sample.resolve())
    if not paths:
        print(f'No examples/<page>/<example>/main.py in {options.sample}', file=sys.stderr)
        return 2
    with tempfile.TemporaryDirectory() as temporary:
        work = Path(temporary)
        blocks = (options.keep or work / 'blocks').resolve()
        blocks.mkdir(parents=True, exist_ok=True)
        try:
            regenerated = regenerate(paths, work)
        except subprocess.CalledProcessError as error:
            print(error, file=sys.stderr)
            return 2

        def check(name):
            return compare(paths[name], blocks / (name.replace('/', '__') + '.py'), regenerated[name])

        with concurrent.futures.ThreadPoolExecutor(4) as executor:
            results = dict(zip(paths, executor.map(check, paths)))

    groups = collections.defaultdict(list)
    for name, (status, details) in results.items():
        if status == 'different' and name in ACCEPTED and ACCEPTED[name][0] == '; '.join(details):
            status, details = 'accepted', [ACCEPTED[name][1]]
        groups[status].append((name, details))
    print(f'{len(results)} programs: ' + ', '.join(
        f'{len(groups[status])} {status}' for status in ('equivalent', 'partial', 'accepted', 'different')))
    for status, title in (
        ('different', 'Different'),
        ('partial', 'Compared only up to the error that stops both versions on the stand-ins'),
        ('accepted', 'Accepted differences'),
    ):
        if groups[status]:
            print(f'\n{title}')
        for name, details in groups[status]:
            print(f'- {name}: ' + '; '.join(details))
    for name in sorted(set(ACCEPTED) - {name for name, _ in groups['accepted']}):
        print(f'\nThe accepted difference of {name} is gone or has changed: update ACCEPTED.')
    return 1 if groups['different'] else 0


if __name__ == '__main__':
    sys.exit(main())
