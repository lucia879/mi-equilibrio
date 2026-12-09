// Detección de señales de alarma médica en texto libre, compartida entre el
// Asistente y cualquier otra vista que la necesite. Existe para que, ante un
// mensaje como "tengo un dolor abdominal muy intenso y sangrado abundante",
// la app priorice SIEMPRE la seguridad médica sobre cualquier sugerencia de
// comida o ejercicio — un fallo real encontrado por una auditoría externa en
// dic. 2026: el Asistente no tenía ninguna detección de alarma y proponía
// recetas ante ese mismo mensaje. El modo "Hoy no me encuentro bien"
// (js/views/rescate.js) ya pedía confirmación explícita con una casilla, así
// que ese no tenía este fallo; ahora ambos comparten exactamente la misma
// lista de alertas (`SAFETY_ALERTS`, en js/data/medicalRefs.js) para no
// quedar descoordinados entre sí si una se actualiza y la otra no.
//
// Deliberadamente más sensible que específico: una falsa alarma ocasional
// (preguntar por algo que luego no era grave) es un coste mucho menor que
// pasar por alto una señal real. Por eso casi todos los patrones solo
// exigen el síntoma con ALGÚN calificador de intensidad/abundancia, no una
// combinación exacta de palabras.
const AlarmDetection = (() => {
  function normalize(s) {
    return String(s || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "");
  }

  // Negaciones inmediatamente antes de la frase de alarma que la invalidan
  // ("no tengo sangrado", "sin fiebre", "nada de dolor"). Ventana corta a
  // propósito: una negación lejana en la misma frase no debe poder anular
  // una señal de alarma real mencionada después.
  const NEGATION_WINDOW = 22;
  const NEGATORS_END = /\b(no|sin|nada de|ningun|ninguna|cero|jamas|nunca)\s*$/;

  function hasNegationBefore(norm, index) {
    const start = Math.max(0, index - NEGATION_WINDOW);
    return NEGATORS_END.test(norm.slice(start, index));
  }

  // id: debe coincidir con un id de SAFETY_ALERTS para poder mostrar su
  // texto completo; si no hay correspondencia exacta se usa igualmente el
  // mensaje genérico de alarma.
  const PATTERNS = [
    {
      id: "sangrado",
      re: /sangr(e|ado|ando)[a-z ]{0,15}(abundante|mucho|bastante|importante|no para|no se detiene)|mucha sangre|sangr(e|ado)[a-z ]{0,10}en[a-z ]{0,5}(las )?(heces|vomito|deposicion)|vomit[a-z]*[a-z ]{0,5}sangre|sangro mucho/,
    },
    {
      id: "dolor_intenso",
      re: /dolor[a-z ]{0,12}(muy intenso|insoportable|muy fuerte|terrible|tremendo|constante|que no (se me quita|aguanto)|que (va )?empeora|cada vez peor|intensisimo)|me duele muchisimo|no aguanto (el |este |mas )?dolor|dolor atroz/,
    },
    {
      id: "fiebre_persistente",
      re: /fiebre[a-z ]{0,10}(muy alta|altisima|que no (baja|cede|remite))|\b(39|39[.,]\d|40|40[.,]\d|41)\s*(º|°|grados)?[a-z ]{0,8}(de fiebre|fiebre)|mucha fiebre/,
    },
    {
      id: "vomitos_repetidos",
      re: /vomit[a-z]*[a-z ]{0,12}(repetid[a-z]*|todo el rato|sin parar|constante[a-z]*|muchas veces)|no paro de vomitar|llevo[a-z ]{0,15}horas? vomitando/,
    },
    {
      id: "deshidratacion",
      re: /no (puedo|consigo|logro) (beber|hidratarme|tomar liquidos|retener (nada|liquidos|agua))|deshidratad[a-z]*|mareo (intenso|muy fuerte)|mareada?[a-z ]{0,8}(mucho|muy fuerte)|a punto de desmayar|me desmayo|me voy a desmayar/,
    },
    {
      id: "obstruccion",
      re: /obstruccion|distension[a-z ]{0,12}(importante|muy fuerte|severa)|no (hago|tengo|echo) (gases ni )?(deposicion|gases)[a-z ,]{0,25}(dolor|vomit)/,
    },
  ];

  // Devuelve la lista de ids de SAFETY_ALERTS detectados en el texto (puede
  // estar vacía). No modifica nada ni decide qué hacer con el resultado:
  // eso es responsabilidad de quien la llama (Asistente, futuras vistas...).
  function detect(rawText) {
    const norm = normalize(rawText);
    const found = [];
    for (const { id, re } of PATTERNS) {
      const m = re.exec(norm);
      if (m && !hasNegationBefore(norm, m.index)) found.push(id);
    }
    return found;
  }

  return { detect, normalize };
})();

if (typeof window !== "undefined") window.AlarmDetection = AlarmDetection;
if (typeof module !== "undefined") module.exports = AlarmDetection;
