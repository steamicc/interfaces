"""aioble for the STeaMi browser simulator: the radio works, and no other device is there.

A scan hears nothing until its end, an advertisement gets no connection, and a characteristic is never written from
outside. The waits last as long as on the board.
"""

from asyncio import TimeoutError, _async, sleep_ms, wait_for_ms, Event

ADDR_PUBLIC = 0
ADDR_RANDOM = 1


class GattError(Exception):
    pass


class DeviceDisconnectedError(Exception):
    pass


_settings = {}


def config(*args, **kwargs):
    if args:
        return _settings.get(args[0])
    _settings.update(kwargs)


def stop():
    pass


@_async
def _nothing(timeout_ms=None):
    """Wait for something that never comes."""
    wait_for_ms(Event().wait(), timeout_ms)._run()


class scan:
    def __init__(self, duration_ms, interval_us=None, window_us=None, active=False):
        self._duration = duration_ms
        self._cancelled = None

    @_async
    def __aenter__(self):
        self._cancelled = Event()
        return self

    @_async
    def __aexit__(self, kind, value, trace):
        self._cancelled.set()

    def __aiter__(self):
        return self

    @_async
    def __anext__(self):
        if not self._cancelled.is_set():
            try:
                wait_for_ms(self._cancelled.wait(), self._duration or None)._run()
            except TimeoutError:
                self._cancelled.set()
        raise StopAsyncIteration

    @_async
    def cancel(self):
        self._cancelled.set()


def advertise(interval_us, adv_data=None, resp_data=None, connectable=True, limited_disc=False, br_edr=False, name=None,
              services=None, appearance=0, manufacturer=None, timeout_ms=None):
    return _nothing(timeout_ms)


class Device:
    def __init__(self, addr_type, addr):
        self.addr_type = addr_type
        self.addr = bytes.fromhex(addr.replace(":", "")) if isinstance(addr, str) else addr

    def addr_hex(self):
        return ":".join(["%02x" % byte for byte in self.addr])

    def connect(self, timeout_ms=10000, **options):
        return _nothing(timeout_ms)


class Service:
    def __init__(self, uuid):
        self.uuid = uuid
        self.characteristics = []


class Characteristic:
    def __init__(self, service, uuid, read=False, write=False, write_no_response=False, notify=False, indicate=False,
                 initial=None, capture=False):
        self.uuid = uuid
        self._value = initial
        service.characteristics.append(self)

    def read(self):
        return self._value if self._value is not None else b""

    def write(self, data, send_update=False):
        self._value = data

    def notify(self, connection, data=None):
        pass

    def written(self, timeout_ms=None):
        return _nothing(timeout_ms)


class BufferedCharacteristic(Characteristic):
    def __init__(self, service, uuid, max_len=20, append=False, **options):
        Characteristic.__init__(self, service, uuid, **options)


def register_services(*services):
    pass
