// Motor de estimación nutricional, 100% local y basado en reglas: busca en
// el texto del nombre/ingredientes de una comida los alimentos de
// js/data/nutritionDB.js, calcula una cantidad aproximada (gramos
// explícitos si se mencionan, o la ración habitual del alimento si no) y
// suma sus macronutrientes. NUNCA inventa un valor para un alimento que no
// esté en la base de datos: lo deja fuera de la suma y lo señala como "sin
// datos" (ver completeness). No es un sustituto del etiquetado real ni de
// una valoración de un/a dietista-nutricionista: es una ORIENTACIÓN.
const Nutrition = (() => {
  function stripAccents(s) {
    return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "");
  }
  function normalize(s) {
    return stripAccents(s).toLowerCase();
  }
  function escapeRegExp(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  let INDEX = null;
  function buildIndex() {
    if (INDEX) return INDEX;
    const rows = [];
    (window.NUTRITION_DB || []).forEach((item) => {
      (item.aliases || []).forEach((a) => {
        const aliasNorm = normalize(a);
        if (aliasNorm) rows.push({ item, aliasNorm });
      });
    });
    // Alias más largos (más específicos) primero: "cafe con leche" debe
    // intentarse antes que "cafe" para no perder la distinción nutricional.
    rows.sort((a, b) => b.aliasNorm.length - a.aliasNorm.length);
    INDEX = rows;
    return rows;
  }

  const WORD_NUMBERS = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, media: 0.5, medio: 0.5, par: 2 };
  let UNIT_WORDS_RE = null;
  function unitWordsPattern() {
    if (!UNIT_WORDS_RE) UNIT_WORDS_RE = Object.keys(window.QUANTITY_UNITS || {}).join("|");
    return UNIT_WORDS_RE;
  }

  // Busca justo antes de un alias encontrado un patrón de cantidad ("40 g
  // de", "2 cucharadas de", "1/2 ", "una", "2 "...). Si no reconoce
  // ninguna cantidad, devuelve null (se asumirá 1 ración habitual).
  function extractGramsBefore(text, matchIndex, item) {
    const before = text.slice(Math.max(0, matchIndex - 30), matchIndex);
    let m = before.match(/(\d+(?:[.,]\d+)?)\s*(g|gr|gramos|ml|mililitros)\s*(?:de\s+)?$/);
    if (m) return Number(m[1].replace(",", "."));
    const unitRe = new RegExp(`(\\d+(?:[.,]\\d+)?)\\s*(${unitWordsPattern()})\\s*(?:de\\s+)?$`);
    m = before.match(unitRe);
    if (m) {
      const n = Number(m[1].replace(",", "."));
      const gramsPerUnit = (window.QUANTITY_UNITS || {})[m[2]];
      return gramsPerUnit == null ? n * item.porcionG : n * gramsPerUnit;
    }
    m = before.match(/(\d+)\s*\/\s*(\d+)\s*$/);
    if (m) return (Number(m[1]) / Number(m[2])) * item.porcionG;
    m = before.match(/(\d+(?:[.,]\d+)?)\s*$/);
    if (m) return Number(m[1].replace(",", ".")) * item.porcionG;
    const words = before.trim().split(/\s+/);
    const last = words[words.length - 1];
    if (last && WORD_NUMBERS[last] != null) return WORD_NUMBERS[last] * item.porcionG;
    return null;
  }

  const CONNECTORS = new Set([
    "con", "de", "del", "las", "los", "la", "el", "una", "un", "unos", "unas", "para", "poco", "pocos", "algo",
    "cucharada", "cucharadas", "cucharadita", "cucharaditas", "gramos", "gr", "g", "ml",
    "plancha", "horno", "vapor", "crudo", "cruda", "al", "a", "y", "en", "sin", "con", "mas", "más", "the",
    // Palabras descriptivas/de cocción habituales: no son alimentos en sí
    // mismas (el alimento ya se reconoce aparte), así que no deben aparecer
    // como "sin datos" solo por acompañar al nombre del ingrediente.
    "cocido", "cocida", "cocidos", "cocidas", "asado", "asada", "asados", "asadas",
    "hervido", "hervida", "hervidos", "hervidas", "trozo", "trozos", "trocitos", "mitad", "mitades",
    "fresco", "fresca", "frescos", "frescas", "maduro", "madura", "maduros", "maduras",
    "natural", "naturales", "suave", "suaves", "entero", "entera", "enteros", "enteras",
    "grande", "grandes", "pequeño", "pequeña", "pequeños", "pequeñas", "mediano", "mediana", "medianos", "medianas",
    "aproximadamente", "aprox", "unidad", "unidades", "pieza", "piezas", "tipo", "casero", "casera",
    "caseros", "caseras", "sobre", "encima", "lado", "acompañado", "acompañada", "acompanado", "acompanada",
    "rebanada", "rebanadas", "loncha", "lonchas", "rodaja", "rodajas", "puñado", "puñados", "cuenco", "cuencos",
    "bol", "boles", "taza", "tazas", "vaso", "vasos", "plato", "platos", "filete", "filetes",
    "muslo", "muslos", "contramuslo", "contramuslos", "diente", "dientes", "pizca", "pizcas",
    "chorrito", "chorritos", "chorro", "chorros", "sopera", "soperas", "rasa", "rasas",
  ]);

  // Analiza un texto libre (nombre del plato + ingredientes + cocción) y
  // devuelve los alimentos reconocidos con su cantidad estimada, el total
  // de macros y qué palabras no se han podido reconocer (nunca se
  // inventan valores para estas últimas).
  function estimateFromText(rawText) {
    const original = normalize(rawText);
    let masked = original;
    const index = buildIndex();
    const found = [];
    for (const { item, aliasNorm } of index) {
      const re = new RegExp(`\\b${escapeRegExp(aliasNorm)}\\b`, "g");
      let m;
      while ((m = re.exec(masked))) {
        const grams = extractGramsBefore(masked, m.index, item);
        found.push({ item, pos: m.index, aliasLen: aliasNorm.length, grams: grams != null && grams > 0 ? grams : item.porcionG });
        masked = masked.slice(0, m.index) + " ".repeat(m[0].length) + masked.slice(m.index + m[0].length);
        re.lastIndex = m.index + m[0].length;
      }
    }
    // 1) Si aparece algún alimento CONCRETO de un grupo (p. ej. "lechuga"),
    // se descarta la entrada genérica de ese mismo grupo ("verdura/ensalada
    // sin especificar") en todo el texto, sin importar la distancia: no
    // tiene sentido sumar una verdura genérica ADEMÁS de la verdura real ya
    // identificada.
    const specificGroups = new Set(found.filter((f) => f.item.group && !f.item.generic).map((f) => f.item.group));
    let working = found.filter((f) => !(f.item.generic && specificGroups.has(f.item.group)));

    // 2) Evita contar dos veces el mismo alimento cuando el texto lo nombra
    // de dos formas distintas muy cerca ("tostada de pan integral": ambas
    // palabras describen el mismo trozo de pan). Se queda solo con la
    // coincidencia más específica (alias más largo). Restringido a
    // PROXIMITY_GROUPS a propósito: en grupos como "fruta"/"verdura"/
    // "carne"/"pescado" SÍ es normal que coexistan varios alimentos
    // concretos distintos del mismo grupo a la vez (p. ej. "lechuga y
    // tomate"), así que ahí NO se fusionan solo por estar cerca.
    const PROXIMITY = 30;
    const PROXIMITY_GROUPS = new Set(["pan"]);
    working.sort((a, b) => a.pos - b.pos);
    const deduped = [];
    working.forEach((f) => {
      if (!PROXIMITY_GROUPS.has(f.item.group)) { deduped.push(f); return; }
      const idx = deduped.findIndex((d) => d.item.group === f.item.group && Math.abs(d.pos - f.pos) <= PROXIMITY);
      if (idx === -1) { deduped.push(f); return; }
      if (f.aliasLen > deduped[idx].aliasLen) deduped[idx] = f; // se queda la más específica
    });

    const totals = { kcal: 0, prot: 0, grasa: 0, cho: 0, fibra: 0 };
    const items = deduped.map(({ item, grams }) => {
      const factor = grams / 100;
      const row = {
        id: item.id, n: item.n, grams: Math.round(grams), generic: !!item.generic, tags: item.tags || [],
        kcal: item.kcal * factor, prot: item.prot * factor, grasa: item.grasa * factor, cho: item.cho * factor, fibra: item.fibra * factor,
      };
      totals.kcal += row.kcal; totals.prot += row.prot; totals.grasa += row.grasa; totals.cho += row.cho; totals.fibra += row.fibra;
      return row;
    });
    Object.keys(totals).forEach((k) => (totals[k] = Math.round(totals[k] * 10) / 10));
    totals.kcal = Math.round(totals.kcal);

    const leftover = masked.split(/[^a-z0-9ñ]+/).map((t) => t.trim()).filter((t) => t.length >= 4 && !CONNECTORS.has(t));
    const unmatched = Array.from(new Set(leftover));
    const completeness = !items.length ? "sin_datos" : unmatched.length ? "parcial" : "completa";
    return { items, totals, unmatched, completeness, source: "texto" };
  }

  // Estimación a partir de una receta de la propia app (js/data/recipes.js),
  // para las comidas que se registran tocando "Registrar" sobre una comida
  // ya planificada (sin volver a escribir los ingredientes). A diferencia
  // de estimateFromText, aquí los totales de kcal/macros NO se recalculan
  // sumando los alimentos reconocidos uno a uno: se usan directamente los
  // valores de la receta (curados por la propia app, más fiables que
  // volver a sumar), y el texto de ingredientes solo se usa para detectar
  // "tags" (gluten, lactosa, fritura...) de cara a las notas digestivas y
  // para mostrar qué se reconoce. Por eso aquí nunca hay "sin datos": una
  // receta de la app siempre tiene una valoración conocida, aunque el
  // reconocimiento de texto no etiquete cada ingrediente uno a uno (ver
  // punto "no confundir falta de cantidades con falta de reconocimiento").
  function estimateFromRecipe(recipe) {
    if (!recipe) return null;
    const textEstimate = estimateFromText((recipe.ing || []).join(". "));
    const items = textEstimate.items.length
      ? textEstimate.items
      : [{ id: recipe.id, n: recipe.n, grams: null, generic: false, tags: [], kcal: recipe.kcal || 0, prot: recipe.prot || 0, grasa: recipe.grasa || 0, cho: recipe.cho || 0, fibra: recipe.fibra || 0 }];
    return {
      items,
      totals: { kcal: recipe.kcal || 0, prot: recipe.prot || 0, grasa: recipe.grasa || 0, cho: recipe.cho || 0, fibra: recipe.fibra || 0 },
      unmatched: [],
      completeness: "completa",
      source: "receta",
      recetaId: recipe.id,
    };
  }

  // Igual que estimateFromText, pero pensada para una comida completa de
  // la app. Deliberadamente NO usa "nombre" (p. ej. "Desayuno completo",
  // "Ensalada de pollo"): es un título libre, no una lista de alimentos, y
  // mezclarlo producía ruido real (palabras del título como "desayuno" o
  // "completo" aparecían como "ingrediente sin datos"). Solo ingredientes
  // + cocción describen de verdad lo que se ha comido.
  function estimateMeal({ ingredientes = "", coccion = "" } = {}) {
    return estimateFromText([ingredientes, coccion].filter(Boolean).join(". "));
  }

  // Compara los alimentos reconocidos con la guía "¿qué puedo comer hoy?"
  // (js/data/wellness.js, SYMPTOM_FOOD_GUIDE) del síntoma predominante
  // actual, y con rasgos conocidos (tags) del propio alimento. Siempre en
  // tono de orientación general, nunca de diagnóstico ni prescripción.
  function digestiveNotes(estimate, foodKey) {
    const guide = (window.SYMPTOM_FOOD_GUIDE || {})[foodKey] || (window.SYMPTOM_FOOD_GUIDE || {}).mantenimiento;
    const positivos = [];
    const mejoras = [];
    if (!estimate.items.length || !guide) {
      return { positivos, mejoras, disclaimer: "Orientación general, no una valoración médica ni nutricional individualizada." };
    }
    const matchedNames = estimate.items.map((i) => normalize(i.n));
    const nameHits = (list) => (list || []).filter((t) => matchedNames.some((n) => normalize(t).includes(n) || n.includes(normalize(t))));
    const tolerarHits = nameHits(guide.tolerar);
    const limitarHits = nameHits(guide.limitar);
    if (tolerarHits.length) positivos.push(`Incluye alimentos que suelen tolerarse bien con "${guide.titulo}": ${tolerarHits.slice(0, 3).join(", ")}.`);
    if (limitarHits.length) mejoras.push(`Incluye algo de lo que conviene limitar con "${guide.titulo}": ${limitarHits.slice(0, 3).join(", ")}. No pasa nada puntualmente; si lo notas repetidamente, coméntalo con tu equipo médico.`);

    const tagSet = new Set(estimate.items.flatMap((i) => i.tags || []));
    if (tagSet.has("fritura")) mejoras.push("Incluye fritura o rebozado: en Crohn, las grasas muy cocinadas sientan pesadas a algunas personas.");
    if (tagSet.has("picante")) mejoras.push("Incluye algo picante: vigila si te sienta peor que una versión suave.");
    if (tagSet.has("lactosa") && ["diarrea", "brote", "dolor"].includes(foodKey)) mejoras.push("Incluye lácteos con lactosa, que suelen limitarse con diarrea o en brote.");
    if (tagSet.has("cafeina") && ["diarrea", "brote"].includes(foodKey)) mejoras.push("Incluye cafeína, que puede estimular el tránsito intestinal.");
    if (tagSet.has("gas") && ["hinchazon", "gases"].includes(foodKey)) mejoras.push("Incluye alimentos que suelen producir gases (cebolla, col, legumbres...).");
    if (tagSet.has("fibra_alta") && ["brote", "dolor"].includes(foodKey)) mejoras.push("Aporta bastante fibra insoluble; en brote o dolor agudo a veces sienta mejor reducirla un poco (y, si tienes antecedentes de estenosis, coméntalo con tu equipo antes de cambiar nada).");
    if (tagSet.has("alcohol")) mejoras.push("Incluye alcohol, que puede irritar la mucosa digestiva.");
    if (estimate.totals.prot >= 15) positivos.push(`Buen aporte de proteína (~${Math.round(estimate.totals.prot)} g).`);
    if (estimate.totals.fibra >= 5 && !["brote", "dolor"].includes(foodKey)) positivos.push(`Aporte de fibra razonable (~${Math.round(estimate.totals.fibra)} g).`);
    if (!positivos.length && !mejoras.length) positivos.push("No se detectan aspectos destacables a partir de los ingredientes reconocidos.");
    return { positivos, mejoras, disclaimer: "Orientación general a partir de tus propios datos, no una valoración médica ni nutricional individualizada; tu tolerancia personal (ver tus valoraciones ⭐) es lo que más importa." };
  }

  // Lista de ids de alimentos reconocidos en un texto (para el aprendizaje
  // de patrones alimento↔síntoma, ver js/daily-analysis.js), sin calcular
  // macros: más barato de llamar muchas veces sobre el diario histórico.
  function foodIdsInText(rawText) {
    return estimateFromText(rawText).items.map((i) => i.id);
  }

  return { normalize, estimateFromText, estimateMeal, estimateFromRecipe, digestiveNotes, foodIdsInText };
})();

window.Nutrition = Nutrition;
