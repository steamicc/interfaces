"""Le geste lu par le capteur, écrit en titre sur l'écran (steamicc/interfaces#292)."""

from steami import Screen
from steami import Gesture

steami_screen = Screen()
steami_screen.begin()
steami_gesture = Gesture()

while True:
    steami_screen.clear()
    steami_screen.title(steami_gesture.read())
    steami_screen.show()
