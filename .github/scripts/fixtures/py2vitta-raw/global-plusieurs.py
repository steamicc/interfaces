from steami import Battery, Screen, tone, no_tone
from time import sleep_ms

ecran = Screen()
ecran.begin()
batterie = Battery()

compteur = 0
son_actif = False


def attendre(pas):
    """Attend pas fois 100 ms en alternant le son."""
    global compteur, son_actif
    for pause in range(int(pas)):
        son = compteur % 2 == 0
        if son != son_actif:
            son_actif = son
            if son:
                tone(440, 100)
            else:
                no_tone()
        sleep_ms(100)
        compteur = compteur + 1


while True:
    attendre(5)
    ecran.clear()
    ecran.title('Conso')
    ecran.subtitle('Courant', str(round(batterie.current(), 1)) + ' mA')
    ecran.show()
