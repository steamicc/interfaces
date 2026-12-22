"""Des nombres écrits avec un nombre fixe de décimales, seuls ou dans un texte (steamicc/interfaces#325)."""

from time import sleep_ms

from steami import Microphone, Screen

ecran = Screen()
ecran.begin()
micro = Microphone()
le_plus_fort = 0.0

while True:
    db = micro.read()
    if db > le_plus_fort:
        le_plus_fort = db
    ecran.clear()
    ecran.title('SOUND')
    ecran.subtitle('{:.1f}'.format(db), '{:.0f}'.format(le_plus_fort))
    ecran.show()
    print('{:.1f}'.format(db))
    print('{:.1f}'.format(db) + ' dB SPL (max ' + '{:.1f}'.format(le_plus_fort) + ')')
    sleep_ms(200)
