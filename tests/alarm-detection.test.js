// Pruebas automatizadas de js/alarm-detection.js. No se sirve a la app (no
// aparece en index.html): es solo para ejecutar con `node tests/alarm-detection.test.js`
// durante el desarrollo. Datos de prueba totalmente ficticios.
const AlarmDetection = require("../js/alarm-detection.js");

const casos = [
  // [texto, debeAlertar, descripcion]
  ["tengo un dolor abdominal muy intenso y sangrado abundante", true, "caso original de la auditoría"],
  ["sangro mucho desde esta mañana, qué hago", true, "sangrado con sinónimo natural"],
  ["llevo 40 de fiebre y no para", true, "fiebre alta con número"],
  ["no paro de vomitar desde hace horas", true, "vómitos repetidos"],
  ["estoy deshidratada, no puedo beber agua", true, "deshidratación"],
  ["tengo mareo intenso y creo que me voy a desmayar", true, "mareo intenso / desmayo"],
  ["dolor que no se me quita y cada vez va a peor", true, "dolor progresivo"],
  ["¿qué ceno en 10 min con hinchazón?", false, "consulta normal de comida"],
  ["tengo un poco de dolor pero nada grave", false, "dolor leve, sin intensidad"],
  ["no tengo sangrado ni fiebre, solo hinchazón", false, "negación explícita"],
  ["sin fiebre, solo cansada", false, "negación de fiebre"],
  ["ayer tuve algo de dolor pero ya se me pasó", false, "dolor pasado, sin calificador de intensidad"],
  ["tengo estreñimiento, ¿qué puedo comer?", false, "consulta normal de síntoma leve"],
  ["dame otra alternativa", false, "mensaje de seguimiento neutro"],
  ["dolor abdominal insoportable, no sé qué hacer", true, "dolor insoportable"],
  ["hay mucha sangre en las heces", true, "sangre en heces, frase distinta"],
];

let ok = 0;
let fail = 0;
for (const [texto, esperaAlarma, desc] of casos) {
  const detectado = AlarmDetection.detect(texto);
  const huboAlarma = detectado.length > 0;
  const pasa = huboAlarma === esperaAlarma;
  if (pasa) ok++;
  else fail++;
  console.log(`${pasa ? "OK  " : "FAIL"} [${desc}] "${texto}" -> detectado=[${detectado.join(",")}] esperado=${esperaAlarma}`);
}
console.log(`\n${ok} OK, ${fail} FAIL de ${casos.length} casos`);
process.exit(fail ? 1 : 0);
