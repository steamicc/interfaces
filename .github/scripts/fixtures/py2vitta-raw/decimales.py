from steami import Microphone
from time import sleep

micro = Microphone()
le_plus_fort = 0.0

while True:
    db = micro.read()
    if db > le_plus_fort:
        le_plus_fort = db
    print('{:.1f}'.format(db))
    print('{:.1f} dB SPL (max {:.1f})'.format(db, le_plus_fort))
    print('{:.0f} %'.format(db))
    sleep(1)
