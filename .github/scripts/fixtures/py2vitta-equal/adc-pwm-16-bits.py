"""Un potentiometre sur P3 regle la lumiere d une LED sur P10."""

from machine import ADC
from machine import PWM
from machine import Pin
import utime

adc_p3 = ADC(Pin('P3'))
pwm_p10_1000hz = PWM(Pin('P10'), freq=1000, duty_u16=0)

while True:
    valeur = adc_p3.read_u16()
    pwm_p10_1000hz.duty_u16(valeur)
    utime.sleep_ms(20)
