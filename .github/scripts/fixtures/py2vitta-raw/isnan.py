import math

from steami import Compass


def degres(cap):
    return 'pas de cap' if math.isnan(cap) else str(round(cap) % 360)


boussole = Compass()
boussole.begin()
cap = boussole.heading()
if math.isnan(cap):
    print('pas de cap')
else:
    print('cap :', degres(cap))
