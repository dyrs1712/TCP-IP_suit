from zlib import adler32

datos = b"Forouzan"
r, acumulado = 0, 0
for byte in datos:
    r = (r + byte) % 256
    acumulado = (acumulado + r) % 256

print(f"{acumulado * 256 + r:04X}")
print(f"{adler32(datos):08X}")
