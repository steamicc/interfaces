"""One axis of a reading of the accelerometer."""

from steami import Accelerometer

steami_accelerometer = Accelerometer()

while True:
    a = steami_accelerometer.read()
    print(str(a.x))
    if a.z < -0.5:
        print('flat')
