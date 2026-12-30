"""Numbers written with a sign, or on a number of digits."""

secondes = 65
x = 0.5
print('{:02d}'.format(secondes // 60) + ':' + '{:02d}'.format(secondes % 60))
print('Angle : ' + '{:3d}'.format(secondes))
print('{:+.2f}'.format(x) + ' g')
print('{:+d}'.format(secondes))
