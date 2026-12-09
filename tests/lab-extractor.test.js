// Pruebas automatizadas simples (sin dependencias) para
// js/lab-extractor.js. Ejecutar con: node tests/lab-extractor.test.js
//
// Cubre, sobre todo, el fallo real confirmado por una auditoría externa
// (dic. 2026): "Vitamina B12: 450 pg/mL" se extraía como "12 pg/mL" (el
// "12" del propio nombre "B12" se tomaba como si fuera el valor).
const LabExtractor = require("../js/lab-extractor.js");

const casos = [
  {
    nombre: "Vitamina B12 con el valor justo después del nombre (fallo real corregido)",
    texto: "Vitamina B12: 450 pg/mL",
    esperado: { key: "b12", value: "450", unit: "pg/mL" },
  },
  {
    nombre: "Vitamina B12 con alias 'Vit. B12'",
    texto: "Vit. B12 ..... 620 pg/mL (Valores de referencia: 190-900)",
    esperado: { key: "b12", value: "620", unit: "pg/mL" },
  },
  {
    nombre: "Cobalamina (otro alias de B12) con decimales",
    texto: "Cobalamina: 305,5 pg/mL",
    esperado: { key: "b12", value: "305.5", unit: "pg/mL" },
  },
  {
    nombre: "PCR (sin cifras en el nombre) sigue funcionando",
    texto: "Proteina C reactiva: 2.3 mg/L",
    esperado: { key: "pcr", value: "2.3", unit: "mg/L" },
  },
  {
    nombre: "Vitamina D (sin cifras en el nombre) sigue funcionando",
    texto: "Vitamina D: 28 ng/mL",
    esperado: { key: "vitaminaD", value: "28", unit: "ng/mL" },
  },
  {
    nombre: "Calprotectina con unidad µg/g (antes no se reconocía la unidad)",
    texto: "Calprotectina fecal: 85 µg/g",
    esperado: { key: "calprotectina", value: "85", unit: "µg/g" },
  },
  {
    nombre: "Calprotectina con unidad mg/g",
    texto: "Calprotectina: 150 mg/g",
    esperado: { key: "calprotectina", value: "150", unit: "mg/g" },
  },
  {
    nombre: "Hierro con unidad µg/dL",
    texto: "Hierro: 95 µg/dL",
    esperado: { key: "hierro", value: "95", unit: "µg/dL" },
  },
  {
    nombre: "Ferritina sin unidad reconocida: valor igualmente extraído",
    texto: "Ferritina 45",
    esperado: { key: "ferritina", value: "45", unit: "" },
  },
  {
    nombre: "Hemoglobina con %",
    texto: "Hemoglobina: 13.2 g/dL",
    esperado: { key: "hemoglobina", value: "13.2", unit: "g/dL" },
  },
  {
    nombre: "Parámetro sin número tras el nombre: no se propone nada",
    texto: "Vitamina B12: pendiente de resultado",
    esperado: null,
  },
];

let ok = 0, fail = 0;
for (const caso of casos) {
  const { candidates } = LabExtractor.extractCandidates(caso.texto);
  const encontrado = candidates.find((c) => c.key === (caso.esperado && caso.esperado.key));
  let pass;
  if (caso.esperado === null) {
    pass = candidates.length === 0;
  } else {
    pass = !!encontrado && encontrado.value === caso.esperado.value && encontrado.unit === caso.esperado.unit;
  }
  if (pass) {
    ok++;
  } else {
    fail++;
    console.log(`FALLO: ${caso.nombre}`);
    console.log(`  texto: ${JSON.stringify(caso.texto)}`);
    console.log(`  esperado: ${JSON.stringify(caso.esperado)}`);
    console.log(`  obtenido: ${JSON.stringify(encontrado || candidates)}`);
  }
}

// Fecha de la analítica (dd/mm/aaaa u otros separadores habituales).
{
  const { dateGuess } = LabExtractor.extractCandidates("Fecha de extracción: 09/12/2026\nVitamina D: 28 ng/mL");
  if (dateGuess === "09/12/2026") ok++;
  else { fail++; console.log(`FALLO: fecha esperada 09/12/2026, obtenida ${dateGuess}`); }
}

console.log(`\n${ok} OK, ${fail} FALLO(S) de ${ok + fail} pruebas.`);
if (fail > 0) process.exit(1);
