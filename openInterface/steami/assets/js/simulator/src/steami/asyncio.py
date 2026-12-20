"""asyncio of MicroPython for the STeaMi browser simulator.

The programs reach it through asyncSyntax.js, which rewrites async and await as calls of _async, _await, _with and _for.
A task is a thread that gives its place only when it awaits (_asyncio_threads.js).
"""

import _asyncio_threads as _threads
from time import ticks_diff, ticks_ms


class CancelledError(BaseException):
    pass


class TimeoutError(Exception):
    pass


_current = None  # the task that runs


class _Coroutine:
    def __init__(self, function, args, kwargs):
        self._function = function
        self._args = args
        self._kwargs = kwargs

    def _run(self):
        function = self._function
        if function is None:
            raise RuntimeError("coroutine already awaited")
        self._function = None
        return function(*self._args, **self._kwargs)

    def close(self):
        self._function = None


def _async(function):
    def make(*args, **kwargs):
        return _Coroutine(function, args, kwargs)
    make.__name__ = function.__name__
    return make


def _await(value):
    if isinstance(value, _Coroutine):
        return value._run()
    if isinstance(value, Task):
        return value._join()
    raise TypeError("'%s' object can't be awaited" % type(value).__name__)


def _finish(value):
    return value._run() if isinstance(value, _Coroutine) else value


class _with:
    def __init__(self, manager):
        self._manager = manager

    def __enter__(self):
        return _finish(self._manager.__aenter__())

    def __exit__(self, kind, value, trace):
        return _finish(self._manager.__aexit__(kind, value, trace))


class _for:
    def __init__(self, iterable):
        self._iterator = iterable.__aiter__()

    def __iter__(self):
        return self

    def __next__(self):
        try:
            return _finish(self._iterator.__anext__())
        except StopAsyncIteration:
            pass
        raise StopIteration


class Task:
    def __init__(self, coro):
        self.coro = coro
        self._done = False
        self._result = None
        self._error = None
        self._cancelled = False  # cancel() was called, the task has not seen it yet
        self._waiting = None  # the task or the event it waits for
        self._waiters = []
        self._retrieved = False

    def done(self):
        return self._done

    def cancel(self):
        if self._done:
            return False
        if self is _current:
            raise RuntimeError("can't cancel self")
        task = self
        while isinstance(task._waiting, Task) and not task._waiting._done:
            task = task._waiting
        task._cancelled = True
        _threads.wake(task)
        return True

    def _body(self):
        global _current
        _current = self
        try:
            if self._cancelled:
                self._cancelled = False
                raise CancelledError
            self._result = self.coro._run()
        except BaseException as error:
            self._error = error
        self._done = True
        for waiter in self._waiters:
            _threads.wake(waiter)
        if self._error is not None and not self._waiters and not isinstance(self._error, CancelledError):
            create_task(_Coroutine(self._report, (), {}))

    def _report(self):
        if not self._retrieved:
            print("Task exception wasn't retrieved")
            print("%s: %s" % (type(self._error).__name__, self._error))

    def _outcome(self):
        self._retrieved = True
        if self._error is not None:
            raise self._error
        return self._result

    def _join(self):
        if self is _current:
            raise RuntimeError("can't wait")
        while not self._done:
            _park(-1, self)
        return self._outcome()


def _park(ms, waiting=None):
    """Let the other tasks run until the delay (none if negative) or a wake up."""
    global _current
    task = _current
    if task is None:
        raise RuntimeError("no running event loop")
    task._waiting = waiting
    if isinstance(waiting, Task) and task not in waiting._waiters:
        waiting._waiters.append(task)
    _threads.park(task, ms)
    task._waiting = None
    _current = task
    if task._cancelled:
        task._cancelled = False
        raise CancelledError


def create_task(coro):
    if not isinstance(coro, _Coroutine):
        raise TypeError("coroutine expected")
    task = Task(coro)
    _threads.start(task._body)
    return task


def _promote(value):
    return value if isinstance(value, Task) else create_task(value)


def current_task():
    if _current is None:
        raise RuntimeError("no running event loop")
    return _current


def run(coro):
    """Run the coroutine in the place of the program: the tasks it leaves stop with it."""
    global _current
    if not isinstance(coro, _Coroutine):
        raise TypeError("coroutine expected")
    task = Task(coro)
    _current = task
    try:
        return coro._run()
    finally:
        task._done = True
        _current = None


@_async
def sleep_ms(duration):
    if duration <= 0:
        _park(0)
        return
    start = ticks_ms()
    remaining = duration
    while remaining > 0:
        _park(remaining)
        remaining = duration - ticks_diff(ticks_ms(), start)


def sleep(duration):
    return sleep_ms(int(duration * 1000))


@_async
def wait_for_ms(value, timeout):
    task = _promote(value)
    if timeout is None:
        return task._join()
    start = ticks_ms()
    try:
        while not task._done:
            remaining = timeout - ticks_diff(ticks_ms(), start)
            if remaining <= 0:
                break
            if _current not in task._waiters:
                task._waiters.append(_current)
            _park(remaining)
    except CancelledError:
        task.cancel()
        raise
    if task._done:
        return task._outcome()
    task.cancel()
    try:
        task._join()
    except CancelledError:
        pass
    raise TimeoutError


def wait_for(value, timeout):
    return wait_for_ms(value, None if timeout is None else int(timeout * 1000))


@_async
def gather(*values, **options):
    return_exceptions = options.get("return_exceptions", False)
    tasks = [_promote(value) for value in values]
    try:
        for_error = None
        while for_error is None:
            waiting = [task for task in tasks if not task._done]
            if not return_exceptions:
                for task in tasks:
                    if task._done and task._error is not None:
                        for_error = task
                        break
            if for_error is not None or not waiting:
                break
            for task in waiting:
                if _current not in task._waiters:
                    task._waiters.append(_current)
            _park(-1)
    except CancelledError:
        for task in tasks:
            task.cancel()
        raise
    if for_error is not None:
        return for_error._outcome()
    results = []
    for task in tasks:
        task._retrieved = True
        results.append(task._result if task._error is None else task._error)
    return results


class Event:
    def __init__(self):
        self._state = False
        self._waiters = []

    def is_set(self):
        return self._state

    def set(self):
        self._state = True
        waiters = self._waiters
        self._waiters = []
        for waiter in waiters:
            waiter[1] = True
            _threads.wake(waiter[0])

    def clear(self):
        self._state = False

    @_async
    def wait(self):
        if not self._state:
            waiter = [_current, False]
            self._waiters.append(waiter)
            while not waiter[1]:
                _park(-1)
        return True


class ThreadSafeFlag:
    def __init__(self):
        self._state = False
        self._waiter = None

    def set(self):
        self._state = True
        if self._waiter is not None:
            _threads.wake(self._waiter)

    def clear(self):
        self._state = False

    @_async
    def wait(self):
        self._waiter = _current
        try:
            while not self._state:
                _park(-1)
        finally:
            self._waiter = None
        self._state = False


class Lock:
    def __init__(self):
        self._locked = False
        self._waiters = []

    def locked(self):
        return self._locked

    def release(self):
        if not self._locked:
            raise RuntimeError("Lock not acquired")
        self._locked = False
        if self._waiters:
            _threads.wake(self._waiters[0])

    @_async
    def acquire(self):
        task = _current
        self._waiters.append(task)
        try:
            while self._locked or self._waiters[0] is not task:
                _park(-1)
            self._locked = True
        finally:
            self._waiters.remove(task)
        return True

    @_async
    def __aenter__(self):
        self.acquire()._run()

    @_async
    def __aexit__(self, kind, value, trace):
        self.release()


class Loop:
    """The loop object: one only, its methods are the functions of the module."""

    def create_task(self, coro):
        return create_task(coro)

    def run_until_complete(self, value):
        return run(value if isinstance(value, _Coroutine) else _Coroutine(_await, (value,), {}))

    def run_forever(self):
        run(_forever())

    def stop(self):
        pass

    def close(self):
        pass


@_async
def _forever():
    while True:
        _park(-1)


_the_loop = Loop()


def get_event_loop(runq_len=0, waitq_len=0):
    return _the_loop


def new_event_loop():
    _threads.abandon()
    return _the_loop
