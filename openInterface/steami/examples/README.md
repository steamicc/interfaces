# Projets d'exemple STeaMi

Ce dossier rassemble **15 projets d'exemple STeaMi** prêts à être importés dans l'interface Vittascience (`Interface: steami`, `Toolbox: vittascience`, `Mode: blocks`).

Tous les exemples proviennent du wiki STeaMi (`wiki_steami`), utilisent la bibliothèque portable `steami` et fonctionnent sur les trois révisions matérielles **V1a, V1b et V1c**. Ils ont été convertis en blocs natifs (sans bloc générique) et vérifiés dans le simulateur STeaMi.

Les cinq anciens identifiants hérités de l'interface `wb55` ont été retirés de `openInterface/steami/assets/js/constants/main/init.js` (`EXAMPLE_PROJECT_LINKS = []`). Une fois ces 15 projets publiés sous l'interface `steami`, leurs identifiants `link` peuvent être ajoutés dans `EXAMPLE_PROJECT_LINKS`.

## Liste des 15 exemples

| # | Fichier | Titre | Usage couvert | Source (`wiki_steami`) |
| --- | --- | --- | --- | --- |
| 1 | `01-ecran-compteur.py` | 1 - Compteur sur écran | Écran (`Screen` : titre, sous-titre et compteur) | `docs/software/micropython/exemples/steami-screen.md#helloworld` (`hello_world.py`) |
| 2 | `02-led-rgb.py` | 2 - LED RGB : couleurs et clignotement | LED RGB (`Led` : 7 couleurs et `toggle`) | `docs/software/micropython/exemples/steami-board.md#led` (`led.py`) |
| 3 | `03-boutons-compteur.py` | 3 - Boutons : compteur d'appuis | Boutons A et flèche UP (`Buttons.get_presses`) | `docs/software/micropython/io.md:108` |
| 4 | `04-distance-jauge-ecran.py` | 4 - Distance et jauge sur écran | Distance VL53L1X + jauge circulaire (`Distance`, `Screen.gauge`) | `docs/software/micropython/ecran.md:253` |
| 5 | `05-distance-graphe-ecran.py` | 5 - Distance et courbe défilante | Distance + graphe glissant (`Distance`, `Screen.graph`) | `docs/software/micropython/ecran.md:278` |
| 6 | `06-proximite.py` | 6 - Détection de proximité | Proximité et seuil proche (`Proximity.read`, `is_near`) | `docs/software/micropython/capteurs/distance.md:37` |
| 7 | `07-temperature-barre-ecran.py` | 7 - Température et barre de confort | Température + barre sur écran (`Temperature`, `Screen.bar`) | `docs/software/micropython/ecran.md:238` (`comfort_bar_demo.py`) |
| 8 | `08-humidite-point-rosee.py` | 8 - Humidité et point de rosée | Humidité et point de rosée (`Humidity.dew_point`) | `docs/software/micropython/capteurs/environnement.md:50` |
| 9 | `09-pression-altitude.py` | 9 - Pression atmosphérique et altitude | Pression en hPa et altitude estimée (`Pressure.read`, `altitude`) | `docs/software/micropython/exemples/steami-board.md#pressure` (`pressure.py`) |
| 10 | `10-microphone-frequence.py` | 10 - Microphone : fréquence dominante | Microphone PDM IMP34DT05 (`Microphone.frequency`) | `docs/software/micropython/capteurs/microphone.md:146` |
| 11 | `11-orientation-chute.py` | 11 - Accéléromètre : orientation et chute | IMU ISM330DLC (`Accelerometer.orientation`, `is_falling`) | `docs/software/micropython/capteurs/mouvement.md:44` |
| 12 | `12-boussole-ecran.py` | 12 - Boussole sur écran | Magnétomètre/boussole + rose des vents (`Compass`, `Screen.compass`) | `docs/software/micropython/ecran.md:332` |
| 13 | `13-batterie-ecran.py` | 13 - Batterie sur écran | Jauge batterie BQ27441 + barre (`Battery`, `Screen.bar`) | `docs/software/micropython/exemples/steami-screen.md#batterydemo` (`battery_demo.py`) |
| 14 | `14-horloge-ecran.py` | 14 - Horloge analogique sur écran | Montre à aiguilles animée (`Screen.watch`, `utime`) | `docs/software/micropython/ecran.md:355` |
| 15 | `15-menu-ecran.py` | 15 - Menu défilant sur écran | Menu graphique et navigation circulaire (`Screen.menu`) | `docs/software/micropython/ecran.md:307` |
