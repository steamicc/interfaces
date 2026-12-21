from steami import Battery, Screen
from time import sleep

ecran = Screen()
ecran.begin()
batterie = Battery()

while True:
    ecran.clear()
    ecran.title('Conso')
    ecran.text('Mesure', at=(ecran.u(12), ecran.u(60)))
    ecran.show()
    sleep(2)
    ecran.clear((255, 255, 255))
    ecran.show()
    courant = batterie.current()
    ecran.clear()
    ecran.subtitle('Courant', str(round(courant, 1)) + ' mA')
    ecran.show()
    sleep(15)
