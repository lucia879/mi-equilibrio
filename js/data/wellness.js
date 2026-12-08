// Contenido de bienestar, pautas rápidas y guía de alimentación por síntoma.
// Es contenido educativo general, no un diagnóstico ni una prescripción.
// Antes de cambios importantes de dieta, ejercicio o medicación, consulta
// siempre con tu equipo médico.

const DAILY_TIPS = [
  "Mastica despacio y sin prisa: facilita la digestión y reduce la cantidad de aire que tragas (menos gases).",
  "Repartir la comida en 4-5 tomas más pequeñas suele sentar mejor que 2-3 muy abundantes.",
  "El estrés influye en cómo se siente el intestino. Unos minutos de respiración consciente al día pueden ayudar.",
  "Hidratarte de forma constante durante el día es mejor que beber mucha cantidad de golpe.",
  "Dormir un horario regular, aunque sean pocas horas, ayuda más que dormir muy irregular.",
  "Cocinar con texturas suaves (vapor, horno, puré) no es 'quitarte nada': es adaptar la forma de cocinar.",
  "Un paseo corto después de comer puede ayudar a la digestión si no hay dolor.",
  "Llevar un registro breve, aunque sea de 3 palabras al día, ayuda mucho más de lo que parece a medio plazo.",
  "El frío intenso en bebidas y comidas puede ser menos agradable para el intestino en días sensibles; probar templado.",
  "Si un alimento te generó dudas, anótalo en el diario en vez de eliminarlo para siempre sin comprobarlo con calma.",
  "El cansancio del Crohn no siempre se arregla con más cafeína: el descanso real y la ferritina adecuada pesan más.",
  "Preparar el tupper la noche antes reduce el estrés de la mañana y ayuda a comer mejor entre semana.",
  "Las grasas en exceso y los fritos pueden sentar más pesados en días delicados; no es necesario eliminarlos siempre.",
  "Un vaso de agua al levantarte ayuda a empezar el día hidratada, sobre todo si desayunas pronto.",
  "Moverse con suavidad en un brote no es \"hacer deporte\": es ayudar a la circulación sin exigir al cuerpo.",
];

const WELLNESS_CATEGORIES = {
  descanso: { titulo: "Descanso", icon: "🛋️", consejo: "Prioriza 15-20 minutos de descanso real tras las comidas principales si puedes, sobre todo en días de más síntomas." },
  sueno: { titulo: "Sueño", icon: "😴", consejo: "Mantener un horario de sueño regular ayuda a regular el estrés y, en consecuencia, los síntomas digestivos." },
  estres: { titulo: "Estrés", icon: "🌬️", consejo: "El eje intestino-cerebro es real: técnicas de respiración y pausas conscientes pueden reducir la percepción de síntomas." },
  hidratacion: { titulo: "Hidratación", icon: "💧", consejo: "Reparte el agua a lo largo del día; en diarrea o calor, las sales de rehidratación oral pueden ser útiles (consulta con tu equipo)." },
  digestiones: { titulo: "Digestiones", icon: "🍽️", consejo: "Comer sin prisa, sentada y sin pantallas puede mejorar la sensación tras las comidas." },
  habitos: { titulo: "Hábitos intestinales", icon: "🚽", consejo: "Ir al baño siempre que lo necesites sin aplazarlo, y anotar cambios relevantes en el diario." },
  organizacion: { titulo: "Organización de comidas", icon: "🗒️", consejo: "Planificar el menú semanal reduce decisiones de última hora y las opciones menos adecuadas por prisa." },
  respiracion: { titulo: "Respiración y relajación", icon: "🧘", consejo: "3-5 minutos de respiración diafragmática al día pueden ayudar a bajar la activación general del cuerpo." },
  recuperacion: { titulo: "Recuperación física", icon: "🌱", consejo: "Después de un brote, recupera la actividad de forma progresiva: no hace falta volver al nivel previo de golpe." },
  cansancio: { titulo: "Gestión del cansancio", icon: "🔋", consejo: "El cansancio puede persistir incluso en remisión; escucha al cuerpo y ajusta el ritmo del día sin culpa." },
};

// "Pautas rápidas": qué hacer ante una situación concreta.
const QUICK_GUIDES = {
  levantarse_hinchada: {
    titulo: "Si me levanto hinchada",
    autocuidado: [
      "Desayuno suave: evita legumbres, fritos y bebidas con gas por la mañana.",
      "Camina 10 minutos suaves o haz movilidad ligera.",
      "Prueba una infusión templada de manzanilla o jengibre.",
      "Revisa si ayer comiste algo que suele hincharte y anótalo en el diario.",
    ],
    cuandoConsultar: ["Si la hinchazón es muy intensa, dolorosa o no mejora en 24-48 h.", "Si se acompaña de fiebre o vómitos."],
  },
  dolor_abdominal: {
    titulo: "Si tengo dolor abdominal",
    autocuidado: [
      "Aplica calor suave local (manta eléctrica o bolsa de agua tibia) si te alivia.",
      "Opta por comidas blandas y de fácil digestión (ver sección '¿Qué puedo comer hoy?').",
      "Evita tumbarte justo después de comer.",
      "Practica respiración diafragmática 5 minutos.",
    ],
    cuandoConsultar: ["Dolor intenso, progresivo o que no mejora.", "Dolor con fiebre, vómitos repetidos o incapacidad para retener líquidos.", "Si tienes dudas, contacta con tu equipo de Digestivo; ante signos de alarma, acude a urgencias o llama al 112."],
  },
  diarrea: {
    titulo: "Si tengo diarrea",
    autocuidado: [
      "Hidrátate con frecuencia en pequeñas cantidades (agua, caldos colados, sales de rehidratación si las tienes indicadas).",
      "Elige alimentos astringentes y suaves: arroz blanco, manzana/pera cocida, pollo o pescado hervido.",
      "Evita lácteos, fritos, cafeína y fibra insoluble mientras dure el episodio.",
      "Registra frecuencia, consistencia (escala de Bristol) y si hay sangre.",
    ],
    cuandoConsultar: ["Diarrea muy frecuente o con sangre.", "Signos de deshidratación (mareo, boca muy seca, orina muy escasa u oscura).", "Fiebre asociada o si se prolonga varios días."],
  },
  muy_cansada: {
    titulo: "Si estoy muy cansada",
    autocuidado: [
      "Permítete reducir la intensidad del ejercicio ese día (movilidad o descanso en vez de HIIT).",
      "Revisa si has comido suficiente y con regularidad.",
      "Si tomas hierro o vitaminas pautadas, confirma que estás al día en el registro de medicación.",
      "Prioriza una siesta corta (15-20 min) si es posible en vez de cafeína extra.",
    ],
    cuandoConsultar: ["Cansancio muy intenso y persistente, especialmente si coincide con palidez, mareo o falta de aire: puede relacionarse con anemia y conviene valorarlo con tu equipo médico."],
  },
  dormido_mal: {
    titulo: "Si he dormido mal",
    autocuidado: [
      "Ajusta la intensidad del ejercicio del día a la baja.",
      "Evita cafeína a partir de media tarde.",
      "Prioriza comidas ligeras y una buena hidratación.",
      "Si puedes, adelanta la hora de dormir esta noche en vez de compensar con siestas largas.",
    ],
    cuandoConsultar: ["Si el insomnio es frecuente o te preocupa, puede valer la pena comentarlo en tu próxima consulta."],
  },
  molestias_trabajo: {
    titulo: "Si tengo molestias durante la jornada laboral",
    autocuidado: [
      "Ten siempre a mano agua y algún snack suave (ver sección de snacks) por si necesitas comer algo ligero.",
      "Haz pausas breves para estirar o respirar, sobre todo si pasas mucho tiempo sentada.",
      "Si notas urgencia intestinal, no te la aguantes: localiza el baño más cercano sin agobiarte.",
      "Lleva contigo tu medicación de rescate si tu equipo médico te la ha indicado.",
    ],
    cuandoConsultar: ["Si las molestias en el trabajo son frecuentes, puede ser útil hablarlo con tu equipo médico para ajustar el plan."],
  },
};

// Guía rápida "¿Qué puedo comer hoy?" según síntoma predominante.
const SYMPTOM_FOOD_GUIDE = {
  hinchazon: {
    titulo: "Hinchazón abdominal",
    tolerar: ["Arroz blanco", "Calabacín y calabaza sin piel", "Pollo o pescado blanco cocinado suave", "Infusiones de manzanilla o jengibre", "Zanahoria cocida"],
    limitar: ["Legumbres enteras", "Bebidas con gas", "Col, coliflor, cebolla cruda", "Chicles y edulcorantes tipo sorbitol"],
    coccion: ["Vapor", "Horno", "Cocido/hervido", "Microondas"],
    texturas: ["Puré", "Triturado", "Blando"],
    ejemplos: { desayuno: "Porridge de avena y manzana asada (d1)", comida: "Merluza al horno con puré de calabaza (c1)", cena: "Crema de calabacín suave (cl1)" },
    sinGanasCocinar: ["Yogur con copos de avena", "Compota de manzana envasada sin azúcar añadido", "Caldo colado calentado"],
    hidratacion: "Agua a sorbos, infusiones templadas; evitar bebidas con gas.",
    avisos: ["Si la hinchazón es muy dolorosa, progresiva o se acompaña de vómitos, podría sugerir algo más que una simple hinchazón digestiva: consulta con tu equipo médico."],
  },
  gases: {
    titulo: "Gases",
    tolerar: ["Calabacín, calabaza y zanahoria cocidos", "Arroz y pasta sin gluten", "Infusión de hinojo o anís verde", "Pescado blanco"],
    limitar: ["Col, coliflor, brócoli, legumbres en gran cantidad", "Bebidas carbonatadas", "Comer muy rápido o hablar mientras se come"],
    coccion: ["Vapor", "Hervido", "Horno suave"],
    texturas: ["Blanda", "Sin piel ni semillas"],
    ejemplos: { desayuno: "Crema de arroz con canela (d9)", comida: "Pollo a la plancha con puré de patata (c3)", cena: "Caldo de pollo con fideos de arroz (cl3)" },
    sinGanasCocinar: ["Caldo envasado de calidad colado", "Pan tostado con queso fresco"],
    hidratacion: "Agua y infusiones; evitar pajitas y bebidas con gas.",
    avisos: [],
  },
  dolor: {
    titulo: "Dolor abdominal",
    tolerar: ["Caldo colado", "Arroz blanco", "Pescado blanco al vapor", "Compota de manzana o pera"],
    limitar: ["Fritos", "Picantes", "Alcohol", "Comidas muy copiosas"],
    coccion: ["Vapor", "Hervido", "Papillote"],
    texturas: ["Líquida o muy blanda mientras dure el dolor intenso"],
    ejemplos: { desayuno: "Crema de arroz (d9)", comida: "Arroz caldoso de pollo y zanahoria (c13)", cena: "Caldo casero colado (so1)" },
    sinGanasCocinar: ["Caldo envasado de calidad colado y calentado", "Compota de manzana en bote"],
    hidratacion: "Agua a sorbos frecuentes; evitar bebidas muy frías.",
    avisos: ["Dolor intenso, progresivo, con fiebre, vómitos repetidos o incapacidad de hidratarte: contacta con tu equipo médico o acude a urgencias / llama al 112 si es grave."],
  },
  diarrea: {
    titulo: "Diarrea",
    tolerar: ["Arroz blanco", "Manzana y pera cocidas o en compota", "Pollo o pescado hervido", "Zanahoria cocida", "Caldo colado"],
    limitar: ["Lácteos", "Fritos", "Café y bebidas con cafeína", "Fibra insoluble (piel de frutas, frutos secos enteros)", "Alcohol"],
    coccion: ["Hervido", "Vapor"],
    texturas: ["Blanda", "Sin piel ni semillas"],
    ejemplos: { desayuno: "Compota de manzana y pera (m2)", comida: "Crema de lentejas pasadas con arroz (c7)", cena: "Sopa de arroz y zanahoria (cl6)" },
    sinGanasCocinar: ["Compota de manzana envasada sin azúcar añadido", "Caldo colado envasado"],
    hidratacion: "Clave: hidratación frecuente en pequeñas cantidades, agua y, si procede, sales de rehidratación oral.",
    avisos: ["Diarrea con sangre, muy frecuente, con fiebre o signos de deshidratación: contacta con tu equipo médico; si es grave, acude a urgencias o llama al 112."],
  },
  estrenimiento: {
    titulo: "Estreñimiento",
    tolerar: ["Fruta madura con piel si se tolera (pera, manzana)", "Verdura cocida con piel si se tolera", "Agua abundante", "Avena"],
    limitar: ["Exceso de arroz blanco y plátano verde de forma mantenida", "Poca ingesta de líquidos"],
    coccion: ["Cocciones que mantengan algo de fibra (al vapor ligero)"],
    texturas: ["Variadas, sin necesidad de triturar todo"],
    ejemplos: { desayuno: "Pudin de chía con fresas (d2)", comida: "Bacalao al vapor con puré de chirivía (c4)", cena: "Crema de calabaza y manzana (cl8)" },
    sinGanasCocinar: ["Ciruelas pasas remojadas", "Kiwi"],
    hidratacion: "Aumentar el agua total del día suele ayudar más que cualquier alimento concreto.",
    avisos: ["Si hay antecedentes de estenosis (estrechamiento intestinal), aumentar la fibra sin indicación médica puede no ser adecuado: consulta primero con tu equipo."],
  },
  brote: {
    titulo: "Brote o sospecha de brote",
    tolerar: ["Caldo colado", "Arroz blanco", "Puré de patata o calabaza sin piel", "Pollo o pescado blanco muy cocinado", "Compota de manzana"],
    limitar: ["Fibra insoluble", "Legumbres enteras", "Lácteos", "Fritos y grasas abundantes", "Alcohol y cafeína"],
    coccion: ["Hervido", "Vapor", "Puré"],
    texturas: ["Líquida y blanda"],
    ejemplos: { desayuno: "Crema de arroz (d9)", comida: "Arroz caldoso de pollo (c13)", cena: "Caldo casero colado (so1)" },
    sinGanasCocinar: ["Caldo envasado colado", "Compota de manzana en bote sin azúcar añadido"],
    hidratacion: "Prioridad absoluta: hidratación frecuente y en pequeñas cantidades.",
    avisos: ["Esta app no diagnostica un brote. Si sospechas uno, contacta con tu equipo de Digestivo cuanto antes y sigue sus indicaciones.", "No se recomienda ayunar ni hacer dietas restrictivas prolongadas como tratamiento del brote sin supervisión médica."],
  },
  cansancio: {
    titulo: "Cansancio",
    tolerar: ["Alimentos ricos en hierro de fácil digestión (carne magra, pescado)", "Comidas regulares cada 3-4 h", "Buena hidratación"],
    limitar: ["Saltarse comidas", "Exceso de cafeína como sustituto del descanso"],
    coccion: ["Cualquiera que se tolere bien"],
    texturas: ["Variadas según tolerancia general"],
    ejemplos: { desayuno: "Tostada de maíz con aguacate y salmón (d10)", comida: "Solomillo con puré de patata (c9)", cena: "Pollo al horno con calabacín y boniato (cc2)" },
    sinGanasCocinar: ["Barritas caseras de avena y dátil (m4)", "Yogur con fruta"],
    hidratacion: "Agua regular; revisar si la causa puede ser un déficit de hierro, B12 o vitamina D (hablarlo con tu equipo).",
    avisos: [],
  },
  mantenimiento: {
    titulo: "Alimentación equilibrada / mantenimiento",
    tolerar: ["Variedad de verduras, frutas, proteína y cereales según tu tolerancia habitual"],
    limitar: ["Ultraprocesados y azúcares añadidos de forma habitual"],
    coccion: ["Todas, según preferencia"],
    texturas: ["Normales"],
    ejemplos: { desayuno: "Tostada de avena con requesón y membrillo (d3)", comida: "Quinoa con calabacín y pollo (c6)", cena: "Salmón a la plancha con puré de calabaza (cc5)" },
    sinGanasCocinar: ["Cualquier receta marcada como 'tupper' o de menos de 20 minutos"],
    hidratacion: "Objetivo general de hidratación diaria (ver perfil).",
    avisos: [],
  },
};

window.DAILY_TIPS = DAILY_TIPS;
window.WELLNESS_CATEGORIES = WELLNESS_CATEGORIES;
window.QUICK_GUIDES = QUICK_GUIDES;
window.SYMPTOM_FOOD_GUIDE = SYMPTOM_FOOD_GUIDE;
