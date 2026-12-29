// Prototype (steamicc/interfaces#143): what Skulpt needs to run the library unchanged. Called in the page.
export default function patches() {
  // keyword gives a list to a constructor that takes an array: collections cannot be imported
  const stdlib = Sk.builtinFiles.files;
  stdlib['src/lib/keyword.js'] = stdlib['src/lib/keyword.js'].replace('new e(o)', 'new e(o.v)').replace('new e(a)', 'new e(a.v)');
  // __import__() of a program passes Python objects to a function that takes JavaScript ones
  const importModule = Sk.builtin.__import__;
  const js = (value, absent) => (value === undefined || value === Sk.builtin.none.none$ ? absent : Sk.ffi.remapToJs(value));
  const callable = (name, globals, locals, fromlist, level) => importModule(js(name), {}, {}, js(fromlist, []), js(level, 0));
  callable.co_varnames = ['name', 'globals', 'locals', 'fromlist', 'level'];
  callable.$defaults = [Sk.builtin.none.none$, Sk.builtin.none.none$, Sk.builtin.none.none$, new Sk.builtin.int_(0)];
  Sk.builtins.__import__ = new Sk.builtin.func(callable);
}
