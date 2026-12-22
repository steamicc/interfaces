import time
from machine import Pin

led = Pin('P0', Pin.OUT)

try:
    for _ in range(10):
        led.on()
        time.sleep_ms(250)
        led.off()
        time.sleep_ms(250)
finally:
    led.off()
