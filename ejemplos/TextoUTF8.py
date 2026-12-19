texto = "Perú"
carga = texto.encode("utf-8")
print(len(texto), len(carga))
print(carga.hex(" "))
print(carga.decode("utf-8"))
