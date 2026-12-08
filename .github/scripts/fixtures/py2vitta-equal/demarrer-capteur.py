from steami import Gesture, Microphone, Screen

micro = Microphone()
micro.begin()
gestes = Gesture()
ecran = Screen()
ecran.begin()

if micro.error() != '':
    print('Pas de microphone :', micro.error())
a_des_gestes = gestes.begin()
while True:
    ecran.clear()
    if a_des_gestes:
        ecran.title('gestes')
    ecran.value(round(micro.read()), unit='dB')
    ecran.show()
