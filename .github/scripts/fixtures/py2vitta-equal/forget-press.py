"""Forget the presses made before the program is ready."""

from steami import Buttons

steami_buttons = Buttons()

steami_buttons.was_pressed('A')
while True:
    if steami_buttons.was_pressed('A'):
        print('pressed')
