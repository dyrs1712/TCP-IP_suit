// Aplicar el tema antes de pintar la página. Se carga también sin un servidor.
try {
  document.documentElement.classList.toggle("dark", localStorage.getItem("atlas:tema") === "oscuro");
} catch { /* La navegación privada puede bloquear el almacenamiento. */ }
