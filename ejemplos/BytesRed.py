from ipaddress import IPv6Address, IPv6Network
from zlib import adler32

texto = "Año 2026"
datos = texto.encode("utf-8")
udp = 8 + len(datos)
print("Puntos y bytes", len(texto), len(datos))
print("Hex", datos.hex(" "))
print("UDP e IPv6", udp, 40 + udp)
print("Adler-32", format(adler32(datos), "08X"))

red = IPv6Network("2001:db8:1200:12ab::45/60", strict=False)
subredes = list(red.subnets(new_prefix=64))
print("Red", red)
print("Primera y última", subredes[0], subredes[-1])

objetivo = IPv6Address("2001:db8:1200:20::ab:cd12")
grupo = IPv6Address(int(IPv6Address("ff02::1:ff00:0"))
                    + (int(objetivo) & 0xffffff))
mac = bytes([0x33, 0x33]) + grupo.packed[-4:]
print("Grupo y MAC", grupo, mac.hex(":"))
