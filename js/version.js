// Version e historial de cambios de la app, mostrados en Mi perfil >
// Ajustes. Actualizar APP_VERSION/APP_RELEASE_DATE y anadir una entrada al
// principio de APP_CHANGELOG en cada publicacion relevante.
window.APP_VERSION = "2026.12.09";
window.APP_RELEASE_DATE = "9 de diciembre de 2026";
window.APP_CHANGELOG = [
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
