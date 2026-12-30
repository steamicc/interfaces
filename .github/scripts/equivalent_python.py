"""Compare two MicroPython STeaMi programs by what they do, not by how they are written.

The blocks write some Python their own way: `print(str(n))`, `tone(int(880), int(500))`, `range(0, n, 1)`, a
`return None` at the end of a function, a default value in full. equivalent(before, after) is true when nothing else
differs (steamicc/interfaces#418).

Each program is turned into a canonical syntax tree, then the trees are compared. A rewriting is only done when it is
certain that it changes nothing: `int(x)` becomes `x` when every value that x can hold is an integer. The types come
from the program and from the catalogue of the library (steami_api.js). In doubt, the programs differ.
"""

from __future__ import annotations

import ast
import re
import string
import tokenize
from io import StringIO
from pathlib import Path

API = Path(__file__).resolve().parents[2] / "openInterface/steami/assets/js/constants/steami_api.js"

# Types: None (no value seen yet), "?" (unknown), "int", "float", "str", "bool", "none", ("list", item),
# ("tuple", items), ("object", class of steami), ("function", id of its definition).
UNKNOWN = "?"
NUMBERS = {"int", "float"}

# The same module under two names on MicroPython.
MODULES = {"utime": "time", "urandom": "random", "ujson": "json", "uos": "os", "usys": "sys", "ure": "re"}
# Modules that do nothing visible when they are imported: an import that is not used can go.
SILENT_MODULES = {"time", "random", "math", "json", "os", "sys", "re", "gc", "machine", "steami", "steami_screen", "jacdac"}

# The colours of steami_screen, as the RGB tuples that the blocks write.
COLOURS = {
    "WHITE": (255, 255, 255),
    "LIGHT": (187, 187, 187),
    "GRAY": (153, 153, 153),
    "DARK": (102, 102, 102),
    "BLACK": (0, 0, 0),
    "GRID_DARK": (51, 51, 51),
    "RED": (255, 85, 85),
    "GREEN": (119, 255, 119),
    "BLUE": (85, 85, 255),
    "YELLOW": (255, 255, 85),
}

# The catalogue gives them the type of their usual value, but they can also give None.
CAN_BE_NONE = {("Radio", "rssi"), ("Buttons", "wait_for_press"), ("Radio", "receive"), ("Radio", "receive_frame")}

MODULE_FUNCTIONS = {
    "time.ticks_ms": "int", "time.ticks_us": "int", "time.ticks_diff": "int", "time.ticks_add": "int",
    "random.randint": "int", "random.random": "float", "random.uniform": "float", "random.randrange": "int",
    "math.floor": "int", "math.ceil": "int", "math.isnan": "bool",
    **{f"math.{name}": "float" for name in ("sqrt", "sin", "cos", "tan", "atan2", "log", "exp", "fabs", "radians", "degrees")},
}
TEXT_METHODS = {"upper", "lower", "strip", "lstrip", "rstrip", "replace", "format", "join", "center"}
# Calls that read their arguments and keep nothing of them.
READING_BUILTINS = {
    "len", "print", "str", "int", "float", "bool", "abs", "round", "min", "max", "sum", "sorted", "range", "enumerate",
    "reversed", "zip", "list", "tuple", "ord", "chr", "any", "all", "isinstance", "type",
}
LIST_WRITERS = {"append": 0, "insert": 1}

FUNCTIONS = (ast.FunctionDef, ast.AsyncFunctionDef, ast.Lambda)
COMPREHENSIONS = (ast.ListComp, ast.SetComp, ast.DictComp, ast.GeneratorExp)


def _load_catalogue() -> dict[str, dict[str, tuple[list[tuple[str, str | None]], str]]]:
    """{class: {method: ([(parameter, default value or None)], type of the result)}} from steami_api.js."""
    text = API.read_text(encoding="utf-8")
    text = text[text.index("classes: {") : text.index("// Classes of constants")]
    handle = re.search(r"handle: \{(.*?)\}", API.read_text(encoding="utf-8"), re.DOTALL).group(1)

    def methods(part: str) -> dict:
        found = {}
        for match in re.finditer(r'"(\w+)\(((?:\\.|[^"\\])*)\)": (?:"([^"]+)"|null)', part):
            name, signature, result = match.groups()
            arguments = ast.parse(f"def f({signature}): pass".replace('\\"', '"')).body[0].args
            if arguments.vararg:
                continue
            defaults = [None] * (len(arguments.args) - len(arguments.defaults)) + list(arguments.defaults)
            names = [argument.arg for argument in arguments.args]
            result = result if result in {"int", "float", "str", "bool"} else UNKNOWN
            found[name] = ([(n, d and ast.unparse(d)) for n, d in zip(names, defaults)], result)
        return found

    classes = {}
    starts = list(re.finditer(r"^ {8}(\w+): \{", text, re.MULTILINE))
    for start, following in zip(starts, [*starts[1:], None]):
        part = text[start.start() : following.start() if following else None]
        classes[start.group(1)] = {**(methods(handle) if "handle: true" in part else {}), **methods(part)}
        for name in classes[start.group(1)]:
            if (start.group(1), name) in CAN_BE_NONE:
                classes[start.group(1)][name] = (classes[start.group(1)][name][0], UNKNOWN)
    return classes


CATALOGUE = _load_catalogue()


def _dump(node: ast.AST) -> str:
    return ast.dump(node)


def _qualified(node: ast.AST) -> str | None:
    """`math.isnan` for a name that _resolve_imports has linked to its module."""
    return node.id[1:] if isinstance(node, ast.Name) and node.id.startswith("@") else None


def _module_name(name: str) -> str:
    return MODULES.get(name, name)


# --- Imports -------------------------------------------------------------------------------------------------------


def _bound_names(tree: ast.AST) -> list[str]:
    """Every name that the program gives a value to, in any scope, once for each time."""
    names = []
    for node in ast.walk(tree):
        if isinstance(node, ast.Name) and not isinstance(node.ctx, ast.Load):
            names.append(node.id)
        elif isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            names.append(node.name)
        elif isinstance(node, ast.arg):
            names.append(node.arg)
        elif isinstance(node, ast.alias):
            names.append((node.asname or node.name).split(".")[0])
        elif isinstance(node, ast.ExceptHandler) and node.name:
            names.append(node.name)
    return names


def _loaded_names(node: ast.AST) -> set[str]:
    """The names read when the statement runs: the body of a function runs later."""
    found = set()
    todo = [node]
    while todo:
        current = todo.pop()
        if isinstance(current, ast.Name) and isinstance(current.ctx, ast.Load):
            found.add(current.id)
        if isinstance(current, (ast.FunctionDef, ast.AsyncFunctionDef)):
            todo += [*current.decorator_list, *current.args.defaults, *filter(None, current.args.kw_defaults)]
        else:
            todo += ast.iter_child_nodes(current)
    return found


class _ImportedNames(ast.NodeTransformer):
    def __init__(self, names: dict[str, str]):
        self.names = names

    def visit_Name(self, node: ast.Name) -> ast.AST:
        return ast.Name("@" + self.names[node.id], node.ctx) if node.id in self.names else node

    def visit_Attribute(self, node: ast.Attribute) -> ast.AST:
        self.generic_visit(node)
        module = _qualified(node.value)
        if module and "." not in module and isinstance(node.ctx, ast.Load):
            return ast.Name(f"@{module}.{node.attr}", node.ctx)
        return node


def _resolve_imports(tree: ast.Module) -> None:
    """Write `isnan` and `math.isnan` the same, and drop the imports that this replaces."""
    bound = _bound_names(tree)
    names: dict[str, str] = {}
    read_before: set[str] = set()
    body = []
    for statement in tree.body:
        if isinstance(statement, ast.Import) or (isinstance(statement, ast.ImportFrom) and not statement.level):
            source = _module_name(statement.module) if isinstance(statement, ast.ImportFrom) else None
            kept = []
            for alias in statement.names:
                name = alias.asname or alias.name
                full = f"{source}.{alias.name}" if source else _module_name(alias.name)
                again = names.get(name) == full
                once = bound.count(name) == 1 or again or all(
                    # the same import written twice
                    f"{source}.{a.name}" == full if source else _module_name(a.name) == full
                    for s in tree.body
                    if isinstance(s, type(statement)) and (not source or _module_name(s.module or "") == source)
                    for a in s.names
                    if (a.asname or a.name) == name
                ) and bound.count(name) == sum(
                    (a.asname or a.name) == name for s in tree.body if isinstance(s, type(statement)) for a in s.names
                )
                silent = (source or full) in SILENT_MODULES
                if silent and once and "*" not in name and "." not in alias.name and name not in read_before:
                    names[name] = full
                else:
                    kept.append(alias)
            for alias in kept:
                body.append(ast.ImportFrom(statement.module, [alias], 0) if source else ast.Import([alias]))
        else:
            read_before |= _loaded_names(statement)
            body.append(statement)
    tree.body = body
    _ImportedNames(names).visit(tree)


# --- Types ---------------------------------------------------------------------------------------------------------


def _join(a, b):
    if a is None or a == b:
        return b
    if b is None:
        return a
    if isinstance(a, tuple) and isinstance(b, tuple) and a[0] == b[0]:
        if a[0] == "list":
            return ("list", _join(a[1], b[1]))
        if a[0] == "tuple" and len(a[1]) == len(b[1]):
            return ("tuple", tuple(map(_join, a[1], b[1])))
    return UNKNOWN


def _join_all(types):
    result = None
    for one in types:
        result = _join(result, one)
    return result


class _Scope:
    def __init__(self, node: ast.AST, parent: _Scope | None):
        self.node, self.parent = node, parent
        self.names: set[str] = set()
        self.outer: set[str] = set()  # global and nonlocal


class _Types:
    """The type of each variable, from every value that the program gives it."""

    def __init__(self, tree: ast.Module):
        self.scopes: dict[int, _Scope] = {}
        self.scope_of: dict[int, _Scope] = {}
        self.functions: dict[int, ast.AST] = {}
        self.facts: list[tuple[tuple[int, str], object]] = []
        self.values: dict[tuple[int, str], object] = {}
        self.results: dict[int, object] | None = None
        self.written = None  # the type of what is written in any list
        self.lists_escape = False
        self.module = _Scope(tree, None)
        self.scopes[id(tree)] = self.module
        self._find_scopes(tree, self.module)
        self._find_facts(tree)
        self.read_only = self._read_only_names(tree)
        for _ in range(60):
            if not self._propagate(tree):
                break
        else:  # no stable answer: nothing is known
            self.values = dict.fromkeys(self.values, UNKNOWN)
            self.lists_escape = True
        # The canonical form changes the tree while it reads the types: the results are kept before that.
        self.results = {key: self._result(node) for key, node in self.functions.items()}

    # Scopes

    def _find_scopes(self, node: ast.AST, scope: _Scope) -> None:
        for child in ast.iter_child_nodes(node):
            inner = scope
            if isinstance(child, (*FUNCTIONS, ast.ClassDef, *COMPREHENSIONS)):
                if isinstance(child, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
                    scope.names.add(child.name)
                inner = self.scopes[id(child)] = _Scope(child, scope)
            self.scope_of[id(child)] = scope
            if isinstance(child, ast.Name) and not isinstance(child.ctx, ast.Load):
                scope.names.add(child.id)
            elif isinstance(child, ast.arg):
                scope.names.add(child.arg)
            elif isinstance(child, ast.alias):
                scope.names.add((child.asname or child.name).split(".")[0])
            elif isinstance(child, ast.ExceptHandler) and child.name:
                scope.names.add(child.name)
            elif isinstance(child, (ast.Global, ast.Nonlocal)):
                scope.outer.update(child.names)
            self._find_scopes(child, inner)

    def key(self, name: str, scope: _Scope) -> tuple[int, str] | None:
        """The variable that `name` is in this scope, None for a name of Python or a name that is never given a value."""
        first = True
        while scope:
            if name in scope.outer:
                scope = self.module if not (scope.parent and scope.parent.parent) else scope.parent
                first = False
                continue
            if name in scope.names and (first or not isinstance(scope.node, ast.ClassDef)):
                return id(scope.node), name
            scope, first = scope.parent, False
        return None

    def is_builtin(self, node: ast.AST, name: str) -> bool:
        return isinstance(node, ast.Name) and node.id == name and self.key(name, self._scope(node)) is None

    def _scope(self, node: ast.AST) -> _Scope:
        return self.scope_of.get(id(node), self.module)

    # What each variable receives

    def _bind(self, target: ast.AST, value) -> None:
        """value: a function that gives the type of the value."""
        if isinstance(target, ast.Name):
            key = self.key(target.id, self._scope(target))
            if key:
                self.facts.append((key, value))
        elif isinstance(target, (ast.Tuple, ast.List)):
            starred = any(isinstance(item, ast.Starred) for item in target.elts)
            for index, item in enumerate(target.elts):
                inner = item.value if isinstance(item, ast.Starred) else item
                self._bind(inner, (lambda: UNKNOWN) if starred else lambda i=index, v=value: self._item(v(), i))

    def _item(self, kind, index: int | None = None):
        """The type of one item, of any item when the index is not known."""
        if kind is None or kind == "str":
            return kind
        if isinstance(kind, tuple) and kind[0] == "list":
            return UNKNOWN if self.lists_escape else _join(kind[1], self.written)
        if isinstance(kind, tuple) and kind[0] == "tuple":
            if index is None:
                return _join_all(kind[1])
            return kind[1][index] if -len(kind[1]) <= index < len(kind[1]) else UNKNOWN
        return UNKNOWN

    def _find_facts(self, tree: ast.Module) -> None:
        unknown = lambda: UNKNOWN
        for node in ast.walk(tree):
            if isinstance(node, ast.Assign):
                for target in node.targets:
                    self._bind(target, lambda n=node: self.of(n.value))
            elif isinstance(node, (ast.AnnAssign, ast.NamedExpr)) and node.value:
                self._bind(node.target, lambda n=node: self.of(n.value))
            elif isinstance(node, ast.AugAssign):
                self._bind(node.target, lambda n=node: self._operation(n.op, self.of(n.target), self.of(n.value), n.value))
            elif isinstance(node, (ast.For, ast.comprehension)):
                self._bind(node.target, lambda n=node: self._iterated(n.iter))
            elif isinstance(node, ast.withitem) and node.optional_vars:
                self._bind(node.optional_vars, unknown)
            elif isinstance(node, (ast.AsyncFor, ast.AsyncWith)):
                for name in ast.walk(node):
                    if isinstance(name, ast.Name) and isinstance(name.ctx, ast.Store):
                        self._bind(name, unknown)
            elif isinstance(node, ast.Delete):
                for target in node.targets:
                    self._bind(target, unknown)
            elif isinstance(node, (ast.ExceptHandler, ast.alias)):
                name = node.name if isinstance(node, ast.ExceptHandler) else (node.asname or node.name).split(".")[0]
                key = name and self.key(name, self._scope(node))
                if key:
                    self.facts.append((key, unknown))
            elif isinstance(node, ast.ClassDef):
                self.facts.append(((id(self._scope(node).node), node.name), unknown))
            elif isinstance(node, FUNCTIONS):
                self._function_facts(tree, node)
        for scope in self.scopes.values():
            if isinstance(scope.node, ast.ClassDef):  # an attribute can be changed through any object
                self.facts += [((id(scope.node), name), unknown) for name in scope.names]

    def _read_only_names(self, tree: ast.Module) -> set[tuple[int, str]]:
        """The variables with one value, that the program only reads one item at a time: `NAMES[i]`, `len(NAMES)`,
        `for name in NAMES`. If the value is a list, nothing changes it."""
        given = [key for key, _ in self.facts]
        reading = {
            id(node.value) for node in ast.walk(tree)
            if isinstance(node, ast.Subscript) and isinstance(node.ctx, ast.Load) and not isinstance(node.slice, ast.Slice)
        }
        reading |= {id(node.iter) for node in ast.walk(tree) if isinstance(node, ast.For)}
        reading |= {
            id(node.args[0]) for node in ast.walk(tree)
            if isinstance(node, ast.Call) and self.is_builtin(node.func, "len") and len(node.args) == 1
        }
        other = {
            self.key(node.id, self._scope(node)) for node in ast.walk(tree)
            if isinstance(node, ast.Name) and isinstance(node.ctx, ast.Load) and id(node) not in reading
        }
        return {key for key in given if given.count(key) == 1} - other

    def _function_facts(self, tree: ast.Module, node: ast.AST) -> None:
        arguments = node.args
        every = [*arguments.posonlyargs, *arguments.args, *arguments.kwonlyargs, *filter(None, (arguments.vararg, arguments.kwarg))]
        own = id(node)
        calls = None
        if isinstance(node, ast.FunctionDef):
            key = self.key(node.name, self._scope(node))
            self.functions[own] = node
            plain = not node.decorator_list and not arguments.vararg and not arguments.kwarg and not isinstance(self._scope(node).node, ast.ClassDef)
            self.facts.append((key, (lambda: ("function", own)) if plain else lambda: UNKNOWN))
            if plain and _bound_names(tree).count(node.name) == 1:
                uses = [n for n in ast.walk(tree) if isinstance(n, ast.Name) and n.id == node.name and isinstance(n.ctx, ast.Load)]
                calls = [n for n in ast.walk(tree) if isinstance(n, ast.Call) and any(n.func is use for use in uses)]
                if len(calls) != len(uses) or any(isinstance(a, ast.Starred) for c in calls for a in c.args) or any(k.arg is None for c in calls for k in c.keywords):
                    calls = None
        if calls is None:
            self.facts += [((own, a.arg), lambda: UNKNOWN) for a in every]
            return
        positional = [*arguments.posonlyargs, *arguments.args]
        defaults = dict(zip([a.arg for a in positional][len(positional) - len(arguments.defaults) :], arguments.defaults))
        defaults |= {a.arg: d for a, d in zip(arguments.kwonlyargs, arguments.kw_defaults) if d}
        for name, default in defaults.items():
            self.facts.append(((own, name), lambda d=default: self.of(d)))
        for call in calls:
            for argument, value in zip(positional, call.args):
                self.facts.append(((own, argument.arg), lambda v=value: self.of(v)))
            for keyword in call.keywords:
                self.facts.append(((own, keyword.arg), lambda v=keyword.value: self.of(v)))

    def _propagate(self, tree: ast.Module) -> bool:
        changed = False
        for key, value in self.facts:
            new = _join(self.values.get(key), value())
            if new != self.values.get(key):
                self.values[key] = new
                changed = True
        written, escape = self.written, self.lists_escape
        for node in ast.walk(tree):
            if isinstance(node, (ast.Assign, ast.AugAssign)):
                targets = node.targets if isinstance(node, ast.Assign) else [node.target]
                for target in targets:
                    for part in ast.walk(target):
                        if isinstance(part, ast.Subscript) and isinstance(part.ctx, ast.Store):
                            simple = part is target and isinstance(node, ast.Assign) and not isinstance(part.slice, ast.Slice)
                            written = _join(written, self.of(node.value) if simple else UNKNOWN)
                        elif isinstance(part, ast.Attribute) and isinstance(part.ctx, ast.Store) and self._holds_list(self.of(node.value)):
                            escape = True
                if isinstance(node, ast.AugAssign) and self._holds_list(self.of(node.target)):
                    written = _join(written, self._item(self.of(node.value)))
            elif isinstance(node, ast.Call):
                method = node.func.attr if isinstance(node.func, ast.Attribute) else None
                if method in LIST_WRITERS and len(node.args) == LIST_WRITERS[method] + 1:
                    written = _join(written, self.of(node.args[-1]))
                elif method == "extend" and len(node.args) == 1:
                    written = _join(written, self._iterated(node.args[0]))
                elif not self._only_reads(node):
                    values = [*node.args, *(k.value for k in node.keywords)]
                    if any(self._holds_list(self.of(v)) for v in values):
                        escape = True
        if (written, escape) != (self.written, self.lists_escape):
            self.written, self.lists_escape = written, escape
            changed = True
        return changed

    def _holds_list(self, kind) -> bool:
        return isinstance(kind, tuple) and (kind[0] == "list" or (kind[0] == "tuple" and any(map(self._holds_list, kind[1]))))

    def _only_reads(self, call: ast.Call) -> bool:
        """The call does not write in the lists that it receives, or the analysis sees it do so."""
        function = call.func
        if any(self.is_builtin(function, name) for name in READING_BUILTINS):
            return True
        if (_qualified(function) or "").split(".")[0] in {"random", "math", "steami"} and _qualified(function) != "random.shuffle":
            return True
        if isinstance(function, ast.Attribute):
            owner = self.of(function.value)
            return owner == "str" or (isinstance(owner, tuple) and owner[0] in {"object", "list", "tuple"})
        kind = self.of(function)
        return isinstance(kind, tuple) and kind[0] == "function"

    # The type of an expression

    def _iterated(self, node: ast.AST):
        if isinstance(node, ast.Call) and node.args:
            if self.is_builtin(node.func, "range"):
                return "int"
            if self.is_builtin(node.func, "enumerate"):
                return ("tuple", ("int", self._iterated(node.args[0])))
            if self.is_builtin(node.func, "reversed"):
                return self._iterated(node.args[0])
            if self.is_builtin(node.func, "zip"):
                return ("tuple", tuple(self._iterated(a) for a in node.args))
        return self._item(self.of(node))

    def _operation(self, op: ast.operator, left, right, right_node: ast.AST):
        if left is None or right is None:
            return None
        if left == "str" and isinstance(op, ast.Mod):
            return "str"
        if isinstance(op, ast.Add):
            if left == right == "str":
                return "str"
            if isinstance(left, tuple) and isinstance(right, tuple) and left[0] == right[0]:
                if left[0] == "list":
                    return ("list", _join(left[1], right[1]))
                if left[0] == "tuple":
                    return ("tuple", left[1] + right[1])
        if isinstance(op, ast.Mult):
            for one, other in ((left, right), (right, left)):
                if other in {"int", "bool"} and (one == "str" or (isinstance(one, tuple) and one[0] == "list")):
                    return one
        left, right = ("int" if kind == "bool" else kind for kind in (left, right))
        if left not in NUMBERS or right not in NUMBERS:
            return UNKNOWN
        if isinstance(op, ast.Div):
            return "float"
        if isinstance(op, ast.Pow):
            positive = isinstance(right_node, ast.Constant) and right == "int"
            return left if positive else UNKNOWN
        if isinstance(op, (ast.Add, ast.Sub, ast.Mult, ast.FloorDiv, ast.Mod)):
            return "int" if left == right == "int" else "float"
        return "int" if left == right == "int" else UNKNOWN

    def of(self, node: ast.AST):
        if isinstance(node, ast.Constant):
            return {int: "int", float: "float", str: "str", bool: "bool", type(None): "none"}.get(type(node.value), UNKNOWN)
        if isinstance(node, ast.Name):
            name = _qualified(node)
            if name:
                return ("tuple", ("int",) * 3) if name.startswith("steami_screen.") and name[14:] in COLOURS else UNKNOWN
            key = self.key(node.id, self._scope(node))
            return self.values.get(key) if key else UNKNOWN
        if isinstance(node, ast.JoinedStr):
            return "str"
        if isinstance(node, ast.List):
            return UNKNOWN if any(isinstance(e, ast.Starred) for e in node.elts) else ("list", _join_all(map(self.of, node.elts)))
        if isinstance(node, ast.Tuple):
            return UNKNOWN if any(isinstance(e, ast.Starred) for e in node.elts) else ("tuple", tuple(map(self.of, node.elts)))
        if isinstance(node, ast.ListComp):
            return ("list", self.of(node.elt))
        if isinstance(node, ast.BinOp):
            return self._operation(node.op, self.of(node.left), self.of(node.right), node.right)
        if isinstance(node, ast.UnaryOp):
            kind = self.of(node.operand)
            if isinstance(node.op, ast.Not):
                return "bool"
            return "int" if kind in {"int", "bool"} else kind if kind in {None, "float"} else UNKNOWN
        if isinstance(node, ast.Compare):
            return "bool"
        if isinstance(node, ast.BoolOp):
            return _join_all(map(self.of, node.values))
        if isinstance(node, ast.IfExp):
            return _join(self.of(node.body), self.of(node.orelse))
        if isinstance(node, ast.NamedExpr):
            return self.of(node.value)
        if isinstance(node, ast.Subscript):
            kind = self.of(node.value)
            if isinstance(node.slice, ast.Slice):
                return kind if kind is None or kind == "str" or (isinstance(kind, tuple) and kind[0] == "list") else UNKNOWN
            read_only = isinstance(node.value, ast.Name) and self.key(node.value.id, self._scope(node.value)) in self.read_only
            if read_only and isinstance(kind, tuple) and kind[0] == "list" and kind[1] in {*NUMBERS, "str", "bool"}:
                return kind[1]  # what the program writes in its other lists is not in this one
            return self._item(kind, _literal_int(node.slice))
        if isinstance(node, ast.Attribute):
            return self._attribute(node)
        if isinstance(node, ast.Call):
            return self._call(node)
        return UNKNOWN

    def _attribute(self, node: ast.Attribute):
        owner = self.of(node.value)
        if owner is None:
            return None
        if owner == ("object", "Screen") and node.attr in {"width", "height", "radius", "max_chars"}:
            return "int"
        if owner == ("object", "Screen") and node.attr == "center":
            return ("tuple", ("int", "int"))
        return UNKNOWN

    def _call(self, node: ast.Call):
        function = node.func
        name = _qualified(function)
        if name:
            module, _, last = name.partition(".")
            if module in {"steami", "steami_screen"} and last in CATALOGUE:
                return ("object", last)
            if name == "random.choice" and len(node.args) == 1:
                return self._iterated(node.args[0])
            return MODULE_FUNCTIONS.get(name, UNKNOWN)
        if isinstance(function, ast.Attribute):
            if isinstance(function.value, ast.Constant) and isinstance(function.value.value, str) and function.attr in TEXT_METHODS:
                return "str"
            owner = self.of(function.value)
            if owner is None:
                return None
            if owner == "str":
                if function.attr == "split":
                    return ("list", "str")
                return "str" if function.attr in TEXT_METHODS else UNKNOWN
            if isinstance(owner, tuple) and owner[0] == "object" and function.attr in CATALOGUE[owner[1]]:
                return CATALOGUE[owner[1]][function.attr][1]
            if isinstance(owner, tuple) and owner[0] == "list" and function.attr == "pop":
                return self._item(owner)
            return UNKNOWN
        if not isinstance(function, ast.Name):
            return UNKNOWN
        kind = self.of(function)
        if kind is None:
            return None
        if isinstance(kind, tuple) and kind[0] == "function":
            return self.results[kind[1]] if self.results is not None else self._result(self.functions[kind[1]])
        if self.key(function.id, self._scope(function)) is not None or any(isinstance(a, ast.Starred) for a in node.args):
            return UNKNOWN
        arguments = [self.of(a) for a in node.args]
        if function.id in {"str", "chr"}:
            return "str"
        if function.id in {"int", "len", "ord"}:
            return "int"
        if function.id == "float":
            return "float"
        if function.id == "bool":
            return "bool"
        if function.id == "range":
            return ("tuple", ()) if not arguments else UNKNOWN
        if function.id == "abs" and len(arguments) == 1:
            return arguments[0] if arguments[0] in {None, "int", "float"} else UNKNOWN
        if function.id == "round" and arguments:
            if arguments[0] is None:
                return None
            if len(arguments) == 1:
                return "int" if arguments[0] in NUMBERS else UNKNOWN
            return arguments[0] if arguments[0] in NUMBERS else UNKNOWN
        if function.id in {"min", "max"} and not node.keywords and arguments:
            return _join_all(arguments) if len(arguments) > 1 else self._iterated(node.args[0])
        if function.id == "sum" and len(arguments) == 1:
            kind = self._iterated(node.args[0])
            return kind if kind in {None, "int"} else UNKNOWN
        if function.id in {"sorted", "list"} and len(arguments) == 1:
            return ("list", self._iterated(node.args[0]))
        return UNKNOWN

    def _result(self, function: ast.FunctionDef):
        returned = []
        todo = list(function.body)
        while todo:
            node = todo.pop()
            if isinstance(node, (ast.Yield, ast.YieldFrom)):
                return UNKNOWN
            if isinstance(node, ast.Return):
                returned.append(self.of(node.value) if node.value else "none")
            if not isinstance(node, (*FUNCTIONS, ast.ClassDef)):
                todo += ast.iter_child_nodes(node)
        return _join_all([*returned, None if _always_returns(function.body) else "none"])


def _literal_int(node: ast.AST) -> int | None:
    sign = 1
    if isinstance(node, ast.UnaryOp) and isinstance(node.op, ast.USub):
        sign, node = -1, node.operand
    return sign * node.value if isinstance(node, ast.Constant) and type(node.value) is int else None


def _always_returns(body: list[ast.stmt]) -> bool:
    last = body[-1]
    if isinstance(last, (ast.Return, ast.Raise)):
        return True
    return isinstance(last, ast.If) and bool(last.orelse) and _always_returns(last.body) and _always_returns(last.orelse)


# --- Canonical form ------------------------------------------------------------------------------------------------


def _has_call(node: ast.AST) -> bool:
    return any(isinstance(n, (ast.Call, ast.NamedExpr, ast.Await, ast.Yield, ast.YieldFrom)) for n in ast.walk(node))


class _Canonical(ast.NodeTransformer):
    """Remove what the blocks add without changing the program. The types are those of the tree before any change:
    the nodes are read before their children are replaced."""

    def __init__(self, types: _Types):
        self.types = types

    def _strip(self, node: ast.AST, function: str, wanted: str | None) -> ast.AST:
        """x for `str(x)` or `int(x)`: always (wanted None), or when x is certainly of this type."""
        while (
            isinstance(node, ast.Call)
            and self.types.is_builtin(node.func, function)
            and len(node.args) == 1
            and not node.keywords
            and not isinstance(node.args[0], ast.Starred)
            and (wanted is None or self.types.of(node.args[0]) == wanted)
        ):
            node = node.args[0]
        return node

    def visit(self, node: ast.AST) -> ast.AST:
        stripped = self._strip(self._strip(node, "str", "str"), "int", "int")
        pieces = self._pieces(stripped)
        return super().visit(stripped) if pieces is None else self._joined(pieces)

    def _pieces(self, node: ast.AST) -> list[ast.expr] | None:
        """The parts of a text written as an f-string, a format(), a str() or a join of texts: they are one text,
        whatever the way it is written. None for any other expression."""
        if isinstance(node, ast.JoinedStr):
            pieces = []
            for value in node.values:
                if isinstance(value, ast.Constant):
                    pieces.append(value)
                else:
                    pieces += self._field(value.value, value.conversion, value.format_spec)
            return pieces
        if isinstance(node, ast.BinOp) and isinstance(node.op, ast.Add):
            return self._text(node.left) + self._text(node.right) if self.types.of(node.left) == self.types.of(node.right) == "str" else None
        if not isinstance(node, ast.Call) or node.keywords or any(isinstance(a, ast.Starred) for a in node.args):
            return None
        if self.types.is_builtin(node.func, "str") and len(node.args) == 1:
            return self._field(node.args[0], -1, None)
        if not (isinstance(node.func, ast.Attribute) and node.func.attr == "format"):
            return None
        template = node.func.value
        if not (isinstance(template, ast.Constant) and isinstance(template.value, str)):
            return None
        try:
            parts = list(string.Formatter().parse(template.value))
        except ValueError:
            return None
        fields = [part for part in parts if part[1] is not None]
        if len(fields) != len(node.args) or any(name or "{" in spec for _, name, spec, _ in fields):
            return None
        pieces, values = [], iter(node.args)
        for text, name, spec, conversion in parts:
            pieces.append(ast.Constant(text))
            if name is not None:
                pieces += self._field(next(values), ord(conversion) if conversion else -1, ast.JoinedStr([ast.Constant(spec)]) if spec else None)
        return pieces

    def _text(self, node: ast.AST) -> list[ast.expr]:
        """The parts of an expression that is certainly a text."""
        if isinstance(node, ast.Constant):
            return [node]
        pieces = self._pieces(node)
        return self._field(node, -1, None) if pieces is None else pieces

    def _field(self, value: ast.expr, conversion: int, spec: ast.expr | None) -> list[ast.expr]:
        if spec is None and conversion in (-1, ord("s")):
            value = self._strip(value, "str", None)
            pieces = [value] if isinstance(value, ast.Constant) and isinstance(value.value, str) else self._pieces(value)
            if pieces is not None:
                return pieces
            conversion = -1
        return [ast.FormattedValue(self.visit(value), conversion, spec and self.generic_visit(spec))]

    @staticmethod
    def _joined(pieces: list[ast.expr]) -> ast.expr:
        parts: list[ast.expr] = []
        for piece in pieces:
            if isinstance(piece, ast.Constant) and parts and isinstance(parts[-1], ast.Constant):
                parts[-1] = ast.Constant(parts[-1].value + piece.value)
            elif not isinstance(piece, ast.Constant) or piece.value:
                parts.append(piece)
        if all(isinstance(part, ast.Constant) for part in parts):
            return parts[0] if parts else ast.Constant("")
        return ast.JoinedStr(parts)

    def visit_Name(self, node: ast.Name) -> ast.AST:
        name = _qualified(node) or ""
        if name.startswith("steami_screen.") and name[14:] in COLOURS:
            return ast.Tuple([ast.Constant(part) for part in COLOURS[name[14:]]], ast.Load())
        return ast.Name(name and "@" + name or node.id, node.ctx)

    def visit_Call(self, node: ast.Call) -> ast.AST:
        types = self.types
        if types.is_builtin(node.func, "print"):
            node = ast.Call(node.func, [self._printed(a) for a in node.args], node.keywords)
        elif types.is_builtin(node.func, "range") and not node.keywords:
            node = ast.Call(node.func, self._range(node.args), [])
        elif _qualified(node.func) == "steami.tone":
            node = self._tone(node)
        elif isinstance(node.func, ast.Attribute):
            owner = types.of(node.func.value)
            if isinstance(owner, tuple) and owner[0] == "object" and node.func.attr in CATALOGUE[owner[1]]:
                node = self._library_call(node, CATALOGUE[owner[1]][node.func.attr][0])
        return self.generic_visit(ast.Call(node.func, list(node.args), list(node.keywords)))

    def _printed(self, node: ast.expr) -> ast.expr:
        """print() writes str(x) as it writes x: x for `str(x)`, `f'{x}'` and `'{}'.format(x)`."""
        while True:
            inner = self._strip(node, "str", None)
            if isinstance(inner, ast.JoinedStr) and len(inner.values) == 1 and isinstance(inner.values[0], ast.FormattedValue):
                field = inner.values[0]
                if field.format_spec is None and field.conversion in (-1, ord("s")):
                    inner = field.value
            elif (isinstance(inner, ast.Call) and isinstance(inner.func, ast.Attribute) and inner.func.attr == "format"
                    and isinstance(inner.func.value, ast.Constant) and inner.func.value.value == "{}"
                    and len(inner.args) == 1 and not inner.keywords and not isinstance(inner.args[0], ast.Starred)):
                inner = inner.args[0]
            if inner is node:
                return node
            node = inner

    @staticmethod
    def _range(arguments: list[ast.expr]) -> list[ast.expr]:
        if len(arguments) == 3 and _literal_int(arguments[2]) == 1:
            arguments = arguments[:2]
        if len(arguments) == 2 and _literal_int(arguments[0]) == 0:
            arguments = arguments[1:]
        return arguments

    def _tone(self, node: ast.Call) -> ast.Call:
        """tone() takes the integer part of the duration itself; 0 is the default."""
        arguments = list(node.args)
        if len(arguments) == 1 and len(node.keywords) == 1 and node.keywords[0].arg == "duration_ms":
            arguments.append(node.keywords[0].value)
        elif node.keywords:
            return node
        if len(arguments) != 2 or any(isinstance(a, ast.Starred) for a in arguments):
            return node
        duration = self._strip(arguments[1], "int", None)
        return ast.Call(node.func, arguments[:1] if _literal_int(duration) == 0 else [arguments[0], duration], [])

    @staticmethod
    def _library_call(node: ast.Call, parameters: list[tuple[str, str | None]]) -> ast.Call:
        """Every argument by its name, in the order of the signature, without the default values."""
        names = [name for name, _ in parameters]
        if any(isinstance(a, ast.Starred) for a in node.args) or any(k.arg not in names for k in node.keywords):
            return node
        if len(node.args) > len(names):
            return node
        given = [*zip(names, node.args), *((k.arg, k.value) for k in node.keywords)]
        order = [names.index(name) for name, _ in given]
        if len(set(order)) != len(order) or (order != sorted(order) and any(_has_call(value) for _, value in given)):
            return node
        defaults = {name: _default(value) for name, value in parameters if value}
        kept = sorted((names.index(name), name, value) for name, value in given if _colour(value) != defaults.get(name))
        return ast.Call(node.func, [], [ast.keyword(name, value) for _, name, value in kept])

    def _body(self, node: ast.AST) -> ast.AST:
        self.generic_visit(node)
        while len(node.body) > 1 and isinstance(node.body[-1], ast.Return) and _is_none(node.body[-1].value):
            node.body.pop()
        return node

    visit_FunctionDef = visit_AsyncFunctionDef = _body

    def visit_Subscript(self, node: ast.Subscript) -> ast.AST:
        """`x[0:3]` is `x[:3]`, unless the step can be negative."""
        part = node.slice
        forward = isinstance(part, ast.Slice) and (part.step is None or (_literal_int(part.step) or 0) > 0)
        if forward and part.lower is not None and _literal_int(part.lower) == 0:
            part.lower = None
        return self.generic_visit(node)

    def visit_Return(self, node: ast.Return) -> ast.AST:
        return ast.Return(None) if _is_none(node.value) else self.generic_visit(node)

    def visit_Assign(self, node: ast.Assign) -> ast.AST | list[ast.stmt]:
        """`a = b = 0` is `a = 0` then `b = 0`, and `a = b = f()` is `a = f()` then `b = a`."""
        self.generic_visit(node)
        names = [target.id for target in node.targets if isinstance(target, ast.Name)]
        if len(node.targets) == 1 or len(set(names)) != len(node.targets):
            return node
        constant = isinstance(node.value.operand if isinstance(node.value, ast.UnaryOp) else node.value, ast.Constant)
        later = node.value if constant else ast.Name(id=names[0], ctx=ast.Load())
        return [ast.Assign(targets=[target], value=later if i else node.value) for i, target in enumerate(node.targets)]

    def visit_AugAssign(self, node: ast.AugAssign) -> ast.AST:
        # on a number or a text only: `+=` changes a list in place
        kind = self.types.of(node.target)
        if isinstance(node.target, ast.Name) and kind in {"int", "float", "str"}:
            name = node.target.id
            if kind == "str" and isinstance(node.op, ast.Add) and self.types.of(node.value) == "str":
                text = [ast.FormattedValue(ast.Name(name, ast.Load()), -1, None), *self._text(node.value)]
                return ast.Assign([ast.Name(name, ast.Store())], self._joined(text))
            return ast.Assign([ast.Name(name, ast.Store())], ast.BinOp(ast.Name(name, ast.Load()), node.op, self.visit(node.value)))
        return self.generic_visit(node)


def _is_none(node: ast.AST | None) -> bool:
    return node is None or (isinstance(node, ast.Constant) and node.value is None)


def _colour(node: ast.AST) -> str:
    """The text of an argument, a colour of steami_screen being its RGB tuple."""
    name = _qualified(node) or ""
    if name.startswith("steami_screen.") and name[14:] in COLOURS:
        return repr(COLOURS[name[14:]])
    return ast.unparse(node)


def _default(value: str) -> str:
    return repr(COLOURS[value]) if value in COLOURS else ast.unparse(ast.parse(value, mode="eval"))


# --- Order of the statements that only prepare the program -------------------------------------------------------


def _is_constant(node: ast.AST) -> bool:
    """A value that depends on nothing but the names that it reads."""
    allowed = (
        ast.Constant, ast.Name, ast.Tuple, ast.List, ast.Dict, ast.BinOp, ast.UnaryOp, ast.operator, ast.unaryop, ast.expr_context,
    )
    return all(isinstance(n, allowed) for n in ast.walk(node))


def _is_computed_constant(value: ast.AST, bound: set[str]) -> bool:
    """`len(NAMES)`, `float(440)` or `math.log(2)`: a call that only computes, from constants."""
    if not isinstance(value, ast.Call) or value.keywords or not value.args or not all(map(_is_constant, value.args)):
        return False
    if isinstance(value.func, ast.Name) and value.func.id in {"len", "float", "int"}:
        return value.func.id not in bound
    return (_qualified(value.func) or "").startswith("math.")


def _prepares(statement: ast.stmt, bound: set[str]) -> bool:
    """An import, a function, a constant or an object of the library: it acts on nothing by itself.
    bound: the names that the program gives a value."""
    if isinstance(statement, (ast.Import, ast.ImportFrom)):
        return True
    if isinstance(statement, ast.FunctionDef):
        return not statement.decorator_list
    if isinstance(statement, ast.Assign) and len(statement.targets) == 1 and isinstance(statement.targets[0], ast.Name):
        value = statement.value
        if isinstance(value, ast.Call) and not value.args and not value.keywords:
            module, _, name = (_qualified(value.func) or "").partition(".")
            return module in {"steami", "steami_screen"} and name in CATALOGUE
        return _is_constant(value) or _is_computed_constant(value, bound)
    return False


def _is_screen_begin(statement: ast.stmt, screens: set[str]) -> bool:
    call = statement.value if isinstance(statement, ast.Expr) else None
    return (
        isinstance(call, ast.Call) and not call.args and not call.keywords
        and isinstance(call.func, ast.Attribute) and call.func.attr == "begin"
        and isinstance(call.func.value, ast.Name) and call.func.value.id in screens
    )


def _names_given(statement: ast.stmt) -> list[str]:
    if isinstance(statement, ast.FunctionDef):
        return [statement.name]
    if isinstance(statement, (ast.Import, ast.ImportFrom)):
        return [(a.asname or a.name).split(".")[0] for a in statement.names]
    return [statement.targets[0].id] if isinstance(statement, ast.Assign) else []


def _sorted_run(run: list[ast.stmt]) -> list[ast.stmt]:
    """The same statements in an order that does not depend on the one of the program."""
    given = [name for statement in run for name in _names_given(statement)]
    if len(set(given)) != len(given):
        return run
    seen: set[str] = set()
    for statement in run:
        if (_loaded_names(statement) & set(given)) - seen:  # read before its value: an error, or an older value
            return run
        seen.update(_names_given(statement))
    begins = [s for s in run if isinstance(s, ast.Expr)]
    left, done, result = list(run), set(), []
    while left:
        ready = [
            s for s in left
            if not (_loaded_names(s) & set(given)) - done and (s not in begins or s is begins[0])
        ]
        chosen = min(ready, key=_dump)
        left.remove(chosen)
        if chosen in begins:
            begins.remove(chosen)
        done.update(_names_given(chosen))
        result.append(chosen)
    return result


def _sort_preparation(tree: ast.Module) -> None:
    bound = set(_bound_names(tree))
    screens = {
        s.targets[0].id for s in tree.body
        if isinstance(s, ast.Assign) and _prepares(s, bound) and isinstance(s.value, ast.Call) and (_qualified(s.value.func) or "").endswith(".Screen")
    }
    body, run = [], []
    for statement in tree.body:
        if _prepares(statement, bound) or _is_screen_begin(statement, screens):
            run.append(statement)
        else:
            body += [*_sorted_run(run), statement]
            run = []
    tree.body = body + _sorted_run(run)


def _comments(source: str) -> list[str]:
    tokens = tokenize.generate_tokens(StringIO(source).readline)
    return sorted(token.string.strip() for token in tokens if token.type == tokenize.COMMENT)


def _form(source: str) -> tuple[list[str], str]:
    tree = ast.parse(source)
    _resolve_imports(tree)
    tree = _Canonical(_Types(tree)).visit(tree)
    _sort_preparation(tree)
    return _comments(source), _dump(tree)


def equivalent(before: str, after: str) -> bool:
    """Whether both programs do the same thing, as far as this module can tell."""
    try:
        return _form(before) == _form(after)
    except (SyntaxError, tokenize.TokenError, ValueError, RecursionError):
        return False
