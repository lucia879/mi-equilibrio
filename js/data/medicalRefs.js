// Contenido de seguridad médica y referencias. Esta app es una herramienta
// de acompañamiento: no diagnostica, no sustituye el tratamiento médico y
// no debe usarse para tomar decisiones clínicas por sí sola.

const SAFETY_ALERTS = [
  {
    id: "dolor_intenso",
    titulo: "Dolor abdominal intenso o que va empeorando",
    nivel: "urgente",
    accion: "Contacta con tu equipo de Digestivo. Si el dolor es muy intenso, continuo o se acompaña de rigidez abdominal, acude a urgencias o llama al 112.",
  },
  {
    id: "sangrado",
    titulo: "Sangrado importante (en heces o vómito)",
    nivel: "urgente",
    accion: "Contacta con tu equipo médico cuanto antes. Si el sangrado es abundante, hay mareo intenso o pérdida de conciencia, llama al 112.",
  },
  {
    id: "fiebre_persistente",
    titulo: "Fiebre persistente",
    nivel: "atencion",
    accion: "Fiebre mantenida más de 24-48 h, o fiebre alta (>38,5-39ºC) con mal estado general: contacta con tu equipo médico. Si hay fiebre muy alta con confusión o dificultad para respirar, llama al 112.",
  },
  {
    id: "vomitos_repetidos",
    titulo: "Vómitos repetidos",
    nivel: "atencion",
    accion: "Si no puedes retener líquidos durante varias horas, contacta con tu equipo médico. Si hay signos de deshidratación grave o sospecha de obstrucción, acude a urgencias.",
  },
  {
    id: "deshidratacion",
    titulo: "Incapacidad para hidratarte / signos de deshidratación",
    nivel: "urgente",
    accion: "Mareo intenso, boca muy seca, orina muy escasa u oscura, debilidad marcada: contacta con tu equipo médico o acude a urgencias si es intenso.",
  },
  {
    id: "obstruccion",
    titulo: "Posibles síntomas de obstrucción intestinal",
    nivel: "urgente",
    accion: "Dolor abdominal intenso tipo cólico, distensión importante, ausencia de gases/deposiciones y vómitos: acude a urgencias o llama al 112. No tomes laxantes ni fuerces la ingesta.",
  },
];

const SAFETY_DISCLAIMER =
  "No todos los síntomas digestivos tienen por qué deberse al Crohn: otras causas (infecciones, efectos de la medicación, otras enfermedades) también son posibles. Ante cualquier duda importante, consulta con tu equipo médico. Esta app no diagnostica ni trata; en caso de emergencia, llama al 112.";

// Referencias generales en las que se apoya el contenido educativo de la app.
// Son organizaciones de referencia en EII (enfermedad inflamatoria intestinal);
// el contenido es una simplificación educativa y no una cita literal de sus
// guías. Revisa siempre la información con tu equipo médico.
const MEDICAL_REFERENCES = [
  { org: "ECCO — European Crohn's and Colitis Organisation", uso: "Guías clínicas de referencia en el manejo de la enfermedad de Crohn y la colitis ulcerosa." },
  { org: "ESPEN — European Society for Clinical Nutrition and Metabolism", uso: "Recomendaciones de nutrición clínica en enfermedad inflamatoria intestinal." },
  { org: "GETECCU — Grupo Español de Trabajo en EII", uso: "Referencia en lengua española para pacientes y profesionales sobre EII." },
  { org: "Equipo de Digestivo / Nutrición personal", uso: "La fuente más importante: cualquier pauta de esta app debe ajustarse a lo que indique tu propio equipo médico." },
];

const CONTENT_REVIEW_DATE = "2026-01-01"; // Fecha de referencia de la última revisión de contenido educativo.

// Preguntas sugeridas de partida para preparar la consulta (editable/ampliable).
const SUGGESTED_CONSULT_QUESTIONS = [
  "¿Mis últimos valores de calprotectina/PCR indican algo que deba vigilar?",
  "¿Es un buen momento para revisar hierro y vitamina D?",
  "¿Debería ajustar algo de mi alimentación o ejercicio según mi situación actual?",
  "¿Qué señales deberían hacerme contactar antes de la próxima revisión?",
];

window.SAFETY_ALERTS = SAFETY_ALERTS;
window.SAFETY_DISCLAIMER = SAFETY_DISCLAIMER;
window.MEDICAL_REFERENCES = MEDICAL_REFERENCES;
window.CONTENT_REVIEW_DATE = CONTENT_REVIEW_DATE;
window.SUGGESTED_CONSULT_QUESTIONS = SUGGESTED_CONSULT_QUESTIONS;
