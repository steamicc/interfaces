from steami import Radio

steami_radio = Radio()

def math_mod_pow(base, exp, mod):
    base %= mod
    result = 1
    while exp > 0:
        if exp & 1:
            result = result * base % mod
        exp >>= 1
        base = base * base % mod
    return result

def math_RSA_cipher_message(message, key):
    n, exp = key
    cipher_numbers = []
    for ch in message:
        m = ord(ch)
        if m >= n:
            raise ValueError('Character code too large for key size.')
        c = math_mod_pow(m, exp, n)
        cipher_numbers.append(str(c))
    return ' '.join(cipher_numbers)

cle = [3233, 17]
steami_radio.set_group(1)
steami_radio.send(math_RSA_cipher_message('SRV', cle))
