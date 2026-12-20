const test = require('node:test');
const assert = require('node:assert');
const { SteamiAsyncSyntax } = require('./asyncSyntax.js');

const rewrite = (...lines) => SteamiAsyncSyntax.rewrite(lines.join('\n')).split('\n');

test('a program without async is not changed', () => {
	const code = 'print("a")\r\nx = [1,\n  2]\n';
	assert.strictEqual(SteamiAsyncSyntax.rewrite(code), code);
});

test('the names async and await in texts and comments are not changed', () => {
	const code = [
		'"""await here', '', 'async def no():', '"""', "a = 'async with'  # await x", 'b = r"\\"', "c = f'await {a}'", 'asyncio = await_ = 1', '',
	].join('\n');
	assert.strictEqual(SteamiAsyncSyntax.rewrite(code), code);
});

test('a decorator takes the place of the blank line before the function', () => {
	assert.deepStrictEqual(
		rewrite('import asyncio', '', '', 'async def f(a, b=(1, 2)):', '    pass', '', 'class C:', '    x = 1', '', '    async def g(self):', '        pass'),
		['import asyncio', '', '@_sim_async', 'def f(a, b=(1, 2)):', '    pass', '', 'class C:', '    x = 1', '    @_sim_async', '    def g(self):', '        pass'],
	);
});

test('a decorator takes the place of a comment, or a line of its own', () => {
	assert.deepStrictEqual(rewrite('x = 1', '# note', 'async def f():', '    pass'), ['x = 1', '@_sim_async', 'def f():', '    pass']);
	assert.deepStrictEqual(rewrite('class C:', '    async def f(self):', '        pass'),
		['class C:', '    @_sim_async', '    def f(self):', '        pass']);
	assert.deepStrictEqual(rewrite('async def f():', '    pass'), ['@_sim_async', 'def f():', '    pass']);
});

test('a blank line inside a text is not a place for a decorator', () => {
	assert.deepStrictEqual(rewrite('x = """', '', '"""', 'async def f(): pass'), ['x = """', '', '"""', '@_sim_async', 'def f(): pass']);
});

test('await takes the whole operand and nothing after it', () => {
	for (const [source, expected] of [
		['await f()', '_sim_await(f())'],
		['x = await a.b(1)[2].c(d) + 1', 'x = _sim_await(a.b(1)[2].c(d)) + 1'],
		['if await f() and not await g():', 'if _sim_await(f()) and not _sim_await(g()):'],
		['return (await f(await g()), 2)', 'return (_sim_await(f(_sim_await(g()))), 2)'],
		['await (a or b)', '_sim_await((a or b))'],
		['await MENUS[i]()  # go', '_sim_await(MENUS[i]())  # go'],
		['a, b = await c.written(timeout_ms=T)', 'a, b = _sim_await(c.written(timeout_ms=T))'],
		['await asyncio.sleep(0.5)', '_sim_await(asyncio.sleep(0.5))'],
		['x = [await f() for _ in r]', 'x = [_sim_await(f()) for _ in r]'],
	]) assert.deepStrictEqual(rewrite(source), [expected]);
});

test('await keeps the lines of its operand', () => {
	assert.deepStrictEqual(rewrite('await asyncio.gather(', '    a(),  # one', '    await b(),', ')', 'c()'),
		['_sim_await(asyncio.gather(', '    a(),  # one', '    _sim_await(b()),', '))', 'c()']);
});

test('async with and async for', () => {
	for (const [source, expected] of [
		['async with aioble.scan(1, active=True) as s:', 'with _sim_with(aioble.scan(1, active=True)) as s:'],
		['async with lock:', 'with _sim_with(lock):'],
		['async with a as (b, c), d:', 'with _sim_with(a) as (b, c), _sim_with(d):'],
		['async with await f(x) as c:', 'with _sim_with(_sim_await(f(x))) as c:'],
		['async for a, b in s.items(d[1:2]):', 'for a, b in _sim_for(s.items(d[1:2])):'],
		['y = [r async for r in s if r]', 'y = [r for r in _sim_for(s) if r]'],
	]) assert.deepStrictEqual(rewrite(source), [expected]);
	assert.deepStrictEqual(rewrite('async with f(', '    1,', ') as x:', '    pass'), ['with _sim_with(f(', '    1,', ')) as x:', '    pass']);
});
