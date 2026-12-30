"""Deux servomoteurs sur le module Servo du kit Jacdac B : une fonction les tourne en sens contraire."""

from jacdac import Servo
import utime

jacdac_servo_1 = Servo(output=1)
jacdac_servo_2 = Servo(output=2)

def tourner(angle):
    jacdac_servo_1.set_angle(angle)
    jacdac_servo_2.set_angle(180 - angle)

for angle in range(0, 181, 30):
    tourner(angle)
    utime.sleep(0.5)
jacdac_servo_1.set_angle(90)
