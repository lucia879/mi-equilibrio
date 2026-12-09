// Version e historial de cambios de la app, mostrados en Mi perfil >
// Ajustes. Actualizar APP_VERSION/APP_RELEASE_DATE y anadir una entrada al
// principio de APP_CHANGELOG en cada publicacion relevante.
window.APP_VERSION = "2026.12.09b";
window.APP_RELEASE_DATE = "9 de diciembre de 2026";
window.APP_CHANGELOG = [
  {
    version: "2026.12.09b",
    notas: [
      "OCR local de analiticas (Tesseract.js): reconoce foto o PDF de un informe y propone parametros, valores y fecha para revisar antes de guardar; nunca inventa datos ni sustituye lo ya escrito a mano.",
      "Reconocimiento de productos de despensa por foto, reutilizando el mismo modelo de alimentos (sin modelos nuevos que ocupen espacio).",
      "Traduccion al espanol de las sugerencias del reconocimiento de alimentos, con el nombre original como referencia cuando la traduccion es dudosa.",
      "Icono definitivo de la app (ramita verde salvia con corazon blanco) para pantalla de inicio y tienda.",
      "Centro de almacenamiento: nueva tarjeta para activar o desactivar el paquete de OCR en espanol de forma independiente.",
      "Informe de seguridad ampliado con el detalle de cifrado, copias de seguridad y origen de cada recurso descargado.",
    ],
  },
  {
    version: "2026.12.09",
    notas: [
      "Asistente personal reescrito: ahora combina sintomas, tipo de comida, tiempo disponible y despensa a la vez, y recuerda la conversacion.",
      "Reconocimiento de alimentos on-device mejorado: modelo especializado en platos de comida (Google AIY, ~2.000 platos), bajo demanda y 100% local.",
      "La copia de seguridad cifrada incluye ahora tambien los documentos de analiticas.",
      "Centro de almacenamiento: comprimir fotos antiguas y detectar duplicadas.",
      "Nuevo modo de privacidad estricta para el escaner de codigo de barras.",
      "Camara y galeria de 'Fotografiar mi comida' separadas en dos botones, con fecha editable y edicion de registros pasados.",
      "Comprobacion de actualizaciones en Mi perfil > Ajustes.",
      "Analiticas: borrar resultados, rangos orientativos, graficas de evolucion, parametros propios y documento del informe cifrado.",
      "Generador de recetas de despensa: prioriza lo que caduca pronto, sugiere sustituciones y anade lo que falte a la lista de la compra.",
      "Boton flotante del asistente reubicado para no tapar otros botones.",
    ],
  },
  {
    version: "2026.12.08",
    notas: ["Cifrado real (AES-GCM), Face ID/Touch ID, pipeline de fotos cifradas y Centro de almacenamiento."],
  },
];
