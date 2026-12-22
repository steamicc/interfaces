from steami import Screen
from time import sleep

ecran = Screen()
ecran.begin()
compteur = 0

while True:
    compteur = compteur + 1
    print('Nombre : {}'.format(compteur))
    ecran.clear()
    ecran.title('Compteur')
    ecran.subtitle('Claquement {} sur {}'.format(compteur, 10))
    ecran.show()
    sleep(1)
