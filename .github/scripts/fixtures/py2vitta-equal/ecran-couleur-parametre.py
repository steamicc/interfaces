"""Une couleur de l'écran donnée en argument à une fonction du programme (steamicc/interfaces#292)."""

from steami import Screen
from steami_screen import GREEN, RED

steami_screen = Screen()
steami_screen.begin()


def dessiner_case(x, y, couleur):
    steami_screen.rect(
        steami_screen.u(x),
        steami_screen.u(y),
        steami_screen.u(10),
        steami_screen.u(10),
        color=couleur,
        fill=True,
    )


dessiner_case(10, 10, RED)
dessiner_case(30, 10, GREEN)
steami_screen.show()
