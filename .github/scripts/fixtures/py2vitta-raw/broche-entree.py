import time
from machine import Pin

contact = Pin('P1', Pin.IN, Pin.PULL_UP)

print('Relier P1 à GND, pendant 15 secondes')
dernier = None
debut = time.ticks_ms()
while time.ticks_diff(time.ticks_ms(), debut) < 15000:
    niveau = contact.value()
    if niveau != dernier:
        if niveau == 0:
            print('P1 relié à GND')
        else:
            print("P1 en l'air")
        dernier = niveau
    time.sleep_ms(20)
