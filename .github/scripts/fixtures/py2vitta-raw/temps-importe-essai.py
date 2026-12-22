try:
    from utime import sleep_ms, ticks_diff, ticks_ms
except ImportError:
    from time import sleep_ms, ticks_diff, ticks_ms

debut = ticks_ms()
sleep_ms(10)
print(ticks_diff(ticks_ms(), debut))
