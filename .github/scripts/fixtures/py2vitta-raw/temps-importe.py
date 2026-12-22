from time import sleep_ms, ticks_diff, ticks_ms

print('Mesure pendant 15 secondes')
dernier = None
debut = ticks_ms()
while ticks_diff(ticks_ms(), debut) < 15000:
    maintenant = ticks_diff(ticks_ms(), debut)
    if maintenant != dernier:
        print(maintenant)
        dernier = maintenant
    sleep_ms(20)
