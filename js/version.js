// Version e historial de cambios de la app, mostrados en Mi perfil >
// Ajustes. Actualizar APP_VERSION/APP_RELEASE_DATE y anadir una entrada al
// principio de APP_CHANGELOG en cada publicacion relevante.
window.APP_VERSION = "2026.12.10c";
window.APP_RELEASE_DATE = "10 de diciembre de 2026";
window.APP_CHANGELOG = [
  {
    version: "2026.12.10c",
    notas: [
      "Corregido el fallo real detectado en uso real en iPhone: el boton 'Registrar' de 'Tus comidas de hoy' (la forma habitual de registrar una comida planificada) nunca habia calculado ni guardado una valoracion nutricional; por eso 'Tu equilibrio' mostraba 'ningun ingrediente reconocido' incluso con alimentos tan comunes como pan, pavo, mantequilla o mermelada. Ahora ese boton calcula la valoracion al instante a partir de los datos nutricionales propios de cada receta.",
      "Las comidas que ya tenias registradas antes de este arreglo (sin valoracion guardada) se recalculan en el momento en que las consultas -en 'Tu equilibrio', en Informes o al preguntarle al asistente- sin que tengas que volver a introducir nada; el resultado se guarda para no recalcularlo cada vez.",
      "Nuevo boton 'Completar ingredientes' (en Inicio e Informes) para anadir o corregir lo que realmente comiste en una comida ya registrada -por ejemplo, anadir la papaya o la cantidad de pan- sin tener que volver a registrar la comida entera.",
      "Base de datos nutricional ampliada con mas de 35 alimentos nuevos (papaya, mango, caqui, granada, arandanos, higos, aceitunas, hummus, flan, cereales de desayuno, gazpacho, bocadillo, croquetas y otros platos combinados habituales) y mas sinonimos y cantidades caseras (rebanada, loncha, cuenco, bol, filete, muslo, diente, pizca, cucharada rasa/sopera).",
      "El asistente ya interpreta preguntas que combinan varias cosas a la vez -por ejemplo '¿que tal he desayunado y que me recomiendas comer?'- y responde a cada parte, en vez de contestar solo a la primera que reconoce.",
      "Las recomendaciones de recetas del asistente ahora se justifican con datos reales de tu dia (por ejemplo 'suma proteina, llevas X g hoy' o 'aporta fibra, llevas X g hoy'), ademas de con tus sintomas, el tiempo disponible y tu despensa; ya no se quedan en la frase generica 'encaja con lo que has pedido'.",
      "Cuando una comida registrada no tiene valoracion nutricional porque el texto guardado no se pudo interpretar, la app ya no lo confunde con 'no se ha reconocido nada': lo distingue de cuando faltan cantidades exactas (que se marca como calculo parcial, con el detalle de que falta por reconocer).",
    ],
  },
  {
    version: "2026.12.10b",
    notas: [
      "Al registrar una comida, ahora se muestra al instante una valoracion nutricional estimada (calorias, proteinas, grasas, hidratos, fibra), que alimentos se han reconocido y cuales no, aspectos positivos y consideraciones digestivas adaptadas a como te encuentras ese dia. Nunca se inventan cantidades ni valores: lo que no se reconoce se marca como 'sin datos' y queda fuera del total.",
      "Nueva seccion destacada 'Tu equilibrio de hoy' en la pantalla principal, con un resumen automatico de lo comido en el dia y una sugerencia de que comer a continuacion (priorizando lo que caduca pronto en tu nevera/despensa).",
      "Nueva pantalla de Informes (Hoy / Semana / Mes) con graficos de calorias, macronutrientes y dolor medio, y los patrones que la app haya podido identificar entre alimentos y malestar (siempre como correlacion, nunca como causa demostrada).",
      "El asistente ya responde a preguntas en lenguaje natural como ¿como ha ido mi desayuno? o ¿que tal mi dia?, usando tus propios registros ya guardados.",
      "El reconocimiento de alimentos por foto ahora analiza tambien 4 recortes de la imagen ademas de la foto completa, para proponer varios alimentos distintos cuando los haya (por ejemplo fruta y tostadas en el mismo plato); cada sugerencia se puede anadir con un toque a los ingredientes, revisando y corrigiendo siempre antes de guardar.",
      "Revisado de nuevo si un modelo de inteligencia artificial local mas avanzado es viable en el iPhone: se confirma que Safari en iOS sigue sin soportarlo de forma fiable (se agota la memoria y la pagina se recarga); se mantiene el sistema de reglas, ahora mas completo.",
    ],
  },
  {
    version: "2026.12.10",
    notas: [
      "OCR de analiticas resuelto de verdad: el paquete de idioma ya no se pasa a Tesseract.js como URL 'blob:' (incompatible con como construye internamente la URL de descarga); ahora el propio Service Worker de la app lo sirve como una URL normal, sin salir nunca del dispositivo. Probado de extremo a extremo con datos ficticios.",
      "Corregido un fallo real que impedia que el Service Worker se registrara en la practica (se intentaba demasiado tarde, tras desbloquear la app): ya se registra correctamente, mejorando el uso sin conexion y el propio arreglo del OCR.",
      "El documento PDF completo de una analitica (no solo la primera pagina) se guarda ahora cifrado en el dispositivo y se puede descargar entero desde 'Ver documento'; compatible con analiticas ya guardadas, que no tenian esta copia.",
      "'Borrar todos tus datos' ahora limpia tambien la cache del navegador y restos antiguos de almacenamiento local, ademas de las bases de datos cifradas de siempre.",
      "Galeria de fotos: ya no se descifran todas las fotos de golpe al abrirla (podia tardar y usar mucha memoria con miles de fotos); ahora solo se descifran las que se ven en pantalla, cargando el resto al hacer scroll. Con pocas fotos (lo habitual) no cambia nada.",
      "Ajustes de diseño en iPhone: los botones redondos de la cabecera cumplen ya el tamaño tactil minimo recomendado (44x44), y las filas de pestañas/filtros que se desplazan lateralmente muestran un desvanecido en el borde para que se note que hay mas opciones.",
      "El asistente ya recuerda la conversacion aunque la app se recargue en segundo plano (frecuente en iPhone); nuevo boton para empezar una conversacion nueva cuando quieras. Tambien prioriza, igual que ya hacia 'Que como hoy', los ingredientes de tu nevera que caducan pronto.",
      "Revisadas dependencias de terceros (Tesseract.js, pdf.js, modelo de IA de alimentos) sin vulnerabilidades conocidas aplicables a las versiones usadas; confirmado por codigo y por trafico real que la app no envia ningun dato personal a ningun servidor salvo el codigo de barras al escanear productos (y solo si esta activado).",
    ],
  },
  {
    version: "2026.12.09e",
    notas: [
      "Seguridad: la contrasena debe confirmarse antes de cambiarla, y tras varios intentos fallidos al desbloquear se introduce una espera creciente (nunca bloqueo permanente); minimo de contrasena subido de 6 a 8 caracteres.",
      "Las fotos y documentos de analiticas ahora cifran tambien su nombre y fecha (antes solo la imagen); compatible con todo lo ya guardado.",
      "Restaurar una copia de seguridad ya no dice 'restaurado' sin comprobarlo: ahora confirma cuantos registros, fotos y documentos se restauraron de verdad, y avisa si alguno fallo.",
      "Nuevo aviso en el Centro de almacenamiento para solicitar almacenamiento persistente al dispositivo (evita que iOS borre datos por falta de espacio).",
      "Corregido un fallo real en el lector de analiticas: 'Vitamina B12: 450 pg/mL' se leia como '12' en vez de '450'; anadida tambien la unidad de la calprotectina (ug/g, mg/g).",
      "Corregido el generador de tuppers y la sugerencia diaria del panel: ya no proponen una galleta, una bolita energetica o un postre como comida principal de oficina.",
      "Unificada la deteccion de sintomas de alarma (sangrado, fiebre alta, dolor muy intenso, deshidratacion) entre el asistente y la pantalla de Rescate/SOS.",
    ],
  },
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
