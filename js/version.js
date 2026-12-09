// Version e historial de cambios de la app, mostrados en Mi perfil >
// Ajustes. Actualizar APP_VERSION/APP_RELEASE_DATE y anadir una entrada al
// principio de APP_CHANGELOG en cada publicacion relevante.
window.APP_VERSION = "2026.12.09d";
window.APP_RELEASE_DATE = "9 de diciembre de 2026";
window.APP_CHANGELOG = [
  {
    version: "2026.12.09d",
    notas: [
      "Corregido definitivamente el solapamiento del boton flotante del asistente: ahora es un boton mas en la cabecera, que nunca se superpone al contenido (antes podia tapar texto o botones al hacer scroll).",
      "El contador de Almacenamiento se actualiza solo cada vez que entras en esa pantalla, sin necesidad de pulsar 'Recalcular' tras guardar, editar, comprimir o borrar una foto u otro archivo.",
      "La estimacion de crecimiento futuro ahora usa la calidad de foto que tengas configurada (no un valor fijo de 35KB); si ya tienes 10 fotos o mas, tambien se muestra una segunda prevision basada en el tamano medio real de tus fotos.",
    ],
  },
  {
    version: "2026.12.09c",
    notas: [
      "Seguridad: PBKDF2 subido a 600.000 iteraciones (antes 210.000), con migracion automatica y silenciosa al desbloquear; sin riesgo para datos ya guardados.",
      "Indicador visual de fortaleza al escribir cualquier contrasena (configuracion inicial, cambio de contrasena, copia de seguridad).",
      "El modelo de reconocimiento de alimentos y el paquete de OCR se verifican ahora tambien contra un hash fijo de origen independiente al descargarlos, no solo contra si mismos.",
      "Fotos nuevas mas ligeras por defecto (~30KB, antes ~50KB) y calidad configurable (20/30/35KB) en Almacenamiento; el reconocimiento de alimentos analiza la foto antes de comprimirla.",
      "Almacenamiento: tres avisos de tamano configurables (250/500/1000MB), proyeccion a 10 anos, borrado de fotos antiguas conservando los datos de las comidas, y el apartado de documentos ya mide su tamano real.",
      "Aviso en pantalla si un PDF de analitica tiene varias paginas: el reconocimiento automatico solo lee la primera.",
      "Corregido un fallo que impedia adjuntar correctamente un PDF de analitica.",
      "Almacenamiento mas eficiente de fotos, documentos y modelos (sin conversion innecesaria a texto Base64); compatible con todo lo ya guardado.",
    ],
  },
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
