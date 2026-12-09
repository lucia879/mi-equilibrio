// Extrae sugerencias (parámetro, valor, unidad) del texto ya reconocido por
// OCR (js/ocr.js) de una analítica. Vive en su propio módulo, sin ninguna
// dependencia de Tesseract/Worker/fetch, para poder probarse con pruebas
// automatizadas simples (ver tests/lab-extractor.test.js) exactamente igual
// que js/alarm-detection.js. Nunca inventa un valor que no esté literalmente
// en el texto; todo lo propuesto se muestra como sugerencia editable, nunca
// se guarda solo.
//
// Fallo real corregido (auditoría externa, dic. 2026): con "Vitamina B12:
// 450 pg/mL" se proponía "12" en vez de "450", porque el número se buscaba
// desde el PRINCIPIO de la coincidencia del nombre del parámetro — y el
// propio nombre ("B12") ya contiene cifras. Ahora el número (y la unidad) se
// buscan SOLO en el texto que viene DESPUÉS del nombre del parámetro, nunca
// dentro de él. También se ha añadido la unidad habitual de la
// calprotectina fecal (µg/g, mg/g), que antes no estaba en la lista y por
// eso no se reconocía aunque el valor sí se detectara.
//
// Límite honesto que sigue sin resolverse del todo: si en la misma línea
// aparece primero el resultado y luego un rango de referencia entre
// paréntesis (p. ej. "450 pg/mL (190-900)"), se toma el PRIMER número tras
// el nombre, que en el formato habitual de los laboratorios españoles sí es
// el resultado — pero si un informe concreto invirtiera ese orden, esta
// heurística se equivocaría. Por eso el valor propuesto siempre se muestra
// como editable y nunca se guarda sin revisión manual.
const LabExtractor = (() => {
  const UNIT_PATTERN =
    "(?:mg\\/dl|mg\\/dL|mg\\/l|mg\\/L|mg\\/kg|mg\\/g|µg\\/dl|µg\\/dL|mcg\\/dl|mcg\\/dL|µg\\/l|µg\\/L|µg\\/g|ug\\/g|mcg\\/g|ng\\/ml|ng\\/mL|pg\\/ml|pg\\/mL|g\\/dl|g\\/dL|%|UI\\/l|UI\\/L|U\\/l|U\\/L|mmol\\/l|mmol\\/L)";
  const NUM_PATTERN = "(\\d{1,5}(?:[.,]\\d{1,3})?)";
  const DATE_PATTERN = "(\\d{1,2}[\\/\\-.]\\d{1,2}[\\/\\-.]\\d{2,4})";
  // Cuántos caracteres después del nombre del parámetro se consideran para
  // buscar el valor/unidad (suficiente para "Vitamina B12 .......: 450
  // pg/mL", sin llegar a colarse en el siguiente parámetro de la línea).
  const WINDOW_AFTER_NAME = 40;

  // Sinónimos habituales en informes españoles para cada parámetro ya
  // conocido por la app (ver LAB_PARAMS en js/views/perfil.js); se repiten
  // aquí a propósito (en vez de importarlos) para no acoplar este módulo
  // genérico de OCR a la pantalla de analíticas. `nameRe` reconoce SOLO el
  // nombre/alias, nunca el valor que le sigue.
  const KNOWN_PARAM_PATTERNS = [
    { key: "calprotectina", nameRe: /calprotectina/i },
    { key: "pcr", nameRe: /prote[ií]na c reactiva|\bpcr\b/i },
    { key: "hierro", nameRe: /\bhierro\b/i },
    { key: "ferritina", nameRe: /ferritina/i },
    { key: "b12", nameRe: /vitamina b12|vit\.?\s*b12|cobalamina/i },
    { key: "vitaminaD", nameRe: /vitamina d/i },
    { key: "hemoglobina", nameRe: /hemoglobina/i },
  ];

  function extractCandidates(text) {
    const candidates = [];
    const lines = String(text || "").split(/\r?\n/);
    for (const { key, nameRe } of KNOWN_PARAM_PATTERNS) {
      for (const line of lines) {
        const m = line.match(nameRe);
        if (!m) continue;
        const afterNameStart = m.index + m[0].length;
        const afterName = line.slice(afterNameStart, afterNameStart + WINDOW_AFTER_NAME);
        const numMatch = afterName.match(new RegExp(NUM_PATTERN));
        const unitMatch = afterName.match(new RegExp(UNIT_PATTERN, "i"));
        if (!numMatch) continue; // sin un número literal tras el nombre, no hay nada que sugerir
        candidates.push({
          key,
          value: numMatch[1].replace(",", "."),
          unit: unitMatch ? unitMatch[0] : "",
          rawLine: line.trim(),
        });
        break; // una coincidencia por parámetro es suficiente
      }
    }
    const dateMatch = String(text || "").match(new RegExp(DATE_PATTERN));
    return { candidates, dateGuess: dateMatch ? dateMatch[1] : null };
  }

  return { extractCandidates };
})();

if (typeof window !== "undefined") window.LabExtractor = LabExtractor;
if (typeof module !== "undefined") module.exports = LabExtractor;
