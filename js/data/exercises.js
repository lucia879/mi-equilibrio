// Rutinas de ejercicio adaptadas. "nivel" orienta sobre cuándo es razonable
// hacerlas: bien (sin molestias), leve (hinchazón/molestias leves) o brote.
// Estas rutinas no sustituyen la valoración de tu equipo médico o de
// fisioterapia: si algo duele o empeora, para y consulta.
// Los iconos son ilustraciones simplificadas (pictogramas), no fotografías.

const EXERCISES = [
  { id: "e1", n: "Movilidad matinal suave", tipo: "movilidad", nivel: "leve", duracion: 5, intensidad: "baja", icon: "🌅",
    ejercicios: [
      { nombre: "Círculos de cuello", dur: "30 s cada lado", desc: "sin descanso" },
      { nombre: "Círculos de hombros", dur: "30 s", desc: "sin descanso" },
      { nombre: "Rotación suave de cadera", dur: "30 s cada lado", desc: "sin descanso" },
      { nombre: "Balanceo de brazos", dur: "30 s", desc: "sin descanso" },
      { nombre: "Respiración profunda de pie", dur: "1 min", desc: "para terminar" },
    ],
    alternativas: ["Si hay dolor abdominal, hacerlo sentada."],
    cuandoEvitar: "No forzar ningún movimiento que provoque dolor abdominal." },

  { id: "e2", n: "Respiración diafragmática y relajación", tipo: "respiracion", nivel: "brote", duracion: 5, intensidad: "baja", icon: "🫁",
    ejercicios: [
      { nombre: "Tumbada, mano en el abdomen, inhalar 4 s hinchando el abdomen", dur: "5 repeticiones", desc: "descanso libre" },
      { nombre: "Exhalar lento por la boca 6 s", dur: "5 repeticiones", desc: "" },
      { nombre: "Respiración 4-7-8 (inhalar 4, mantener 7, exhalar 8)", dur: "4 ciclos", desc: "" },
      { nombre: "Relajación guiada de todo el cuerpo", dur: "2 min", desc: "" },
    ],
    alternativas: ["Se puede hacer sentada o tumbada, lo que resulte más cómodo."],
    cuandoEvitar: "Ninguna contraindicación; es la opción recomendada en brote activo." },

  { id: "e3", n: "Estiramientos suaves de cuerpo completo", tipo: "estiramientos", nivel: "leve", duracion: 10, intensidad: "baja", icon: "🧘",
    ejercicios: [
      { nombre: "Estiramiento de cuello", dur: "30 s cada lado", desc: "" },
      { nombre: "Estiramiento de brazos y espalda alta", dur: "30 s cada lado", desc: "" },
      { nombre: "Estiramiento suave de isquiotibiales sentada", dur: "30 s cada pierna", desc: "" },
      { nombre: "Estiramiento de gemelos", dur: "30 s cada pierna", desc: "" },
      { nombre: "Postura del niño (sin presionar el abdomen si molesta)", dur: "1 min", desc: "" },
      { nombre: "Respiración final", dur: "1 min", desc: "" },
    ],
    alternativas: ["Evitar flexiones profundas de tronco si hay dolor abdominal."],
    cuandoEvitar: "Parar si algún estiramiento genera dolor en vez de alivio." },

  { id: "e4", n: "Caminata suave de recuperación", tipo: "caminata", nivel: "leve", duracion: 10, intensidad: "baja", icon: "🚶",
    ejercicios: [
      { nombre: "Caminar a ritmo cómodo", dur: "8 min", desc: "sin pausas" },
      { nombre: "Estiramiento final de piernas", dur: "2 min", desc: "" },
    ],
    alternativas: ["Si hace calor o hay riesgo de deshidratación, hacerla en interior o acortar la duración."],
    cuandoEvitar: "Evitar si hay mareo, fiebre o deshidratación; priorizar reposo." },

  { id: "e5", n: "Pilates suave", tipo: "pilates", nivel: "bien", duracion: 15, intensidad: "media", icon: "🤸",
    ejercicios: [
      { nombre: "Respiración de activación del core", dur: "1 min", desc: "" },
      { nombre: "Puente de glúteos", dur: "10 repeticiones", desc: "30 s descanso" },
      { nombre: "The Hundred suave", dur: "30 s", desc: "30 s descanso" },
      { nombre: "Elevación de piernas tumbada", dur: "10 por lado", desc: "30 s descanso" },
      { nombre: "Estiramiento de cierre", dur: "3 min", desc: "" },
    ],
    alternativas: ["Reducir repeticiones si hay hinchazón abdominal notable."],
    cuandoEvitar: "Evitar ejercicios de abdomen intensos si hay dolor activo." },

  { id: "e6", n: "Movilidad articular completa", tipo: "movilidad", nivel: "leve", duracion: 15, intensidad: "baja", icon: "🔄",
    ejercicios: [
      { nombre: "Movilidad de tobillos y rodillas", dur: "2 min", desc: "" },
      { nombre: "Movilidad de cadera", dur: "2 min", desc: "" },
      { nombre: "Movilidad de columna (gato-camello)", dur: "2 min", desc: "" },
      { nombre: "Movilidad de hombros y muñecas", dur: "2 min", desc: "" },
      { nombre: "Caminar suave en el sitio", dur: "3 min", desc: "" },
      { nombre: "Respiración final", dur: "2 min", desc: "" },
    ],
    alternativas: [],
    cuandoEvitar: "Reducir el rango de movimiento si aparece dolor." },

  { id: "e7", n: "Caminata a paso ligero", tipo: "caminata", nivel: "bien", duracion: 20, intensidad: "media", icon: "🚶‍♀️",
    ejercicios: [
      { nombre: "Calentamiento a paso suave", dur: "3 min", desc: "" },
      { nombre: "Paso ligero sostenido", dur: "14 min", desc: "" },
      { nombre: "Vuelta a la calma", dur: "3 min", desc: "" },
    ],
    alternativas: ["Se puede dividir en dos caminatas de 10 min si cuesta sostener el ritmo."],
    cuandoEvitar: "" },

  { id: "e8", n: "Cinta de andar con intervalos suaves", tipo: "cinta", nivel: "bien", duracion: 20, intensidad: "media", icon: "🏃",
    ejercicios: [
      { nombre: "Calentamiento a 4 km/h", dur: "3 min", desc: "" },
      { nombre: "Intervalos: 2 min a 5,5 km/h / 1 min a 4 km/h", dur: "x4 (12 min)", desc: "" },
      { nombre: "Enfriamiento a 3,5 km/h", dur: "5 min", desc: "" },
    ],
    alternativas: ["Mantener ritmo constante sin intervalos si se prefiere algo más suave."],
    cuandoEvitar: "" },

  { id: "e9", n: "HIIT de bajo impacto", tipo: "hiit", nivel: "bien", duracion: 15, intensidad: "media", icon: "⚡",
    ejercicios: [
      { nombre: "Calentamiento articular", dur: "2 min", desc: "" },
      { nombre: "Sentadilla + marcha en el sitio", dur: "30 s", desc: "30 s descanso, x4" },
      { nombre: "Zancada alterna sin salto", dur: "30 s", desc: "30 s descanso, x4" },
      { nombre: "Plancha con rodillas", dur: "20 s", desc: "30 s descanso, x3" },
      { nombre: "Vuelta a la calma y respiración", dur: "2 min", desc: "" },
    ],
    alternativas: ["Sustituir por movilidad si hay cansancio intenso ese día."],
    cuandoEvitar: "No realizar si hay dolor abdominal o sospecha de brote." },

  { id: "e10", n: "HIIT clásico", tipo: "hiit", nivel: "bien", duracion: 20, intensidad: "alta", icon: "🔥",
    ejercicios: [
      { nombre: "Calentamiento dinámico", dur: "3 min", desc: "" },
      { nombre: "Jumping jacks", dur: "40 s", desc: "20 s descanso, x4" },
      { nombre: "Sentadilla con salto (o sin salto si molesta)", dur: "40 s", desc: "20 s descanso, x4" },
      { nombre: "Escaladores (mountain climbers)", dur: "40 s", desc: "20 s descanso, x4" },
      { nombre: "Vuelta a la calma", dur: "3 min", desc: "" },
    ],
    alternativas: ["Versión sin impacto: sustituir saltos por elevación de rodillas."],
    cuandoEvitar: "Según capacidad y tolerancia del día: evitar según indicaciones médicas si hay anemia, mucho cansancio o molestias activas." },

  { id: "e11", n: "Fuerza full body con peso corporal", tipo: "fuerza", nivel: "bien", duracion: 20, intensidad: "media", icon: "💪",
    ejercicios: [
      { nombre: "Sentadilla", dur: "12 repeticiones", desc: "30 s descanso, x3" },
      { nombre: "Flexión de rodillas (push-up asistido)", dur: "10 repeticiones", desc: "30 s descanso, x3" },
      { nombre: "Remo con banda elástica o botellas de agua", dur: "12 repeticiones", desc: "30 s descanso, x3" },
      { nombre: "Plancha", dur: "20-30 s", desc: "30 s descanso, x3" },
    ],
    alternativas: ["Usar silla de apoyo para las sentadillas si hace falta."],
    cuandoEvitar: "" },

  { id: "e12", n: "Fuerza de glúteos y piernas", tipo: "gluteos", nivel: "bien", duracion: 20, intensidad: "media", icon: "🍑",
    ejercicios: [
      { nombre: "Puente de glúteos", dur: "15 repeticiones", desc: "30 s descanso, x3" },
      { nombre: "Zancada estática", dur: "12 por pierna", desc: "30 s descanso, x3" },
      { nombre: "Patada de glúteo a cuatro patas", dur: "15 por pierna", desc: "30 s descanso, x3" },
      { nombre: "Sentadilla sumo", dur: "12 repeticiones", desc: "30 s descanso, x3" },
    ],
    alternativas: [],
    cuandoEvitar: "" },

  { id: "e13", n: "Cardio suave", tipo: "cardio", nivel: "leve", duracion: 10, intensidad: "baja", icon: "❤️",
    ejercicios: [
      { nombre: "Marcha en el sitio", dur: "3 min", desc: "" },
      { nombre: "Step lateral suave", dur: "3 min", desc: "" },
      { nombre: "Balanceo de brazos con paso", dur: "2 min", desc: "" },
      { nombre: "Respiración de cierre", dur: "2 min", desc: "" },
    ],
    alternativas: ["Sustituir por una caminata suave de 10 min."],
    cuandoEvitar: "Evitar si hay mareo o mucho cansancio; priorizar reposo." },

  { id: "e14", n: "Pilates completo", tipo: "pilates", nivel: "bien", duracion: 30, intensidad: "media", icon: "🤸‍♀️",
    ejercicios: [
      { nombre: "Calentamiento y respiración", dur: "3 min", desc: "" },
      { nombre: "The Hundred", dur: "1 min", desc: "30 s descanso" },
      { nombre: "Puente de glúteos con variaciones", dur: "12 repeticiones", desc: "30 s descanso, x3" },
      { nombre: "Elevación de piernas en side-lying", dur: "12 por lado", desc: "30 s descanso, x2" },
      { nombre: "Estiramiento de columna (saw)", dur: "8 repeticiones", desc: "" },
      { nombre: "Relajación final", dur: "5 min", desc: "" },
    ],
    alternativas: ["Reducir repeticiones de ejercicios de core en días de hinchazón."],
    cuandoEvitar: "" },

  { id: "e15", n: "Full body completo", tipo: "full_body", nivel: "bien", duracion: 30, intensidad: "media", icon: "🏋️",
    ejercicios: [
      { nombre: "Calentamiento dinámico", dur: "4 min", desc: "" },
      { nombre: "Sentadilla con peso ligero", dur: "12 repeticiones", desc: "40 s descanso, x3" },
      { nombre: "Flexiones (de rodillas si es necesario)", dur: "10 repeticiones", desc: "40 s descanso, x3" },
      { nombre: "Remo con banda elástica", dur: "12 repeticiones", desc: "40 s descanso, x3" },
      { nombre: "Zancadas alternas", dur: "10 por pierna", desc: "40 s descanso, x3" },
      { nombre: "Plancha", dur: "30 s", desc: "40 s descanso, x3" },
      { nombre: "Vuelta a la calma y estiramientos", dur: "4 min", desc: "" },
    ],
    alternativas: [],
    cuandoEvitar: "" },

  { id: "e16", n: "Entrenamiento de glúteos avanzado", tipo: "gluteos", nivel: "bien", duracion: 30, intensidad: "alta", icon: "🍑",
    ejercicios: [
      { nombre: "Calentamiento de cadera", dur: "3 min", desc: "" },
      { nombre: "Peso muerto rumano con mancuernas ligeras", dur: "12 repeticiones", desc: "40 s descanso, x3" },
      { nombre: "Sentadilla búlgara", dur: "10 por pierna", desc: "40 s descanso, x3" },
      { nombre: "Puente de glúteos a una pierna", dur: "12 por pierna", desc: "40 s descanso, x3" },
      { nombre: "Patada de glúteo con banda elástica", dur: "15 por pierna", desc: "40 s descanso, x2" },
      { nombre: "Estiramiento final", dur: "4 min", desc: "" },
    ],
    alternativas: ["Reducir carga o repeticiones según energía disponible ese día."],
    cuandoEvitar: "" },

  { id: "e17", n: "Caminata larga / cinta de andar", tipo: "caminata", nivel: "bien", duracion: 45, intensidad: "media", icon: "🚶‍♀️",
    ejercicios: [
      { nombre: "Calentamiento a paso suave", dur: "5 min", desc: "" },
      { nombre: "Paso ligero-moderado sostenido", dur: "35 min", desc: "" },
      { nombre: "Vuelta a la calma y estiramientos", dur: "5 min", desc: "" },
    ],
    alternativas: ["Dividir en dos tramos de 20-25 min si resulta más llevadero."],
    cuandoEvitar: "" },

  { id: "e18", n: "Rutina combinada fuerza + cardio", tipo: "full_body", nivel: "bien", duracion: 45, intensidad: "alta", icon: "🔥",
    ejercicios: [
      { nombre: "Calentamiento dinámico", dur: "5 min", desc: "" },
      { nombre: "Circuito de fuerza (sentadilla, flexión, remo, zancada)", dur: "20 min", desc: "3-4 series" },
      { nombre: "Cardio continuo suave-moderado (cinta o caminata)", dur: "15 min", desc: "" },
      { nombre: "Estiramientos finales", dur: "5 min", desc: "" },
    ],
    alternativas: ["Separar en dos sesiones de 20-25 min en distintos momentos del día."],
    cuandoEvitar: "" },

  { id: "e19", n: "Movilidad y estiramientos profundos", tipo: "estiramientos", nivel: "leve", duracion: 15, intensidad: "baja", icon: "🧘‍♀️",
    ejercicios: [
      { nombre: "Movilidad de columna y cadera", dur: "4 min", desc: "" },
      { nombre: "Estiramiento de cadena posterior", dur: "3 min", desc: "" },
      { nombre: "Estiramiento de psoas y cuádriceps", dur: "3 min", desc: "" },
      { nombre: "Postura de relajación en el suelo", dur: "3 min", desc: "" },
      { nombre: "Respiración final", dur: "2 min", desc: "" },
    ],
    alternativas: [],
    cuandoEvitar: "Evitar posturas que compriman el abdomen si hay dolor." },

  { id: "e20", n: "Descanso activo (solo si los síntomas y tu equipo médico lo permiten)", tipo: "descanso", nivel: "brote", duracion: 5, intensidad: "baja", icon: "🛌",
    ejercicios: [
      { nombre: "Respiración diafragmática tumbada", dur: "3 min", desc: "" },
      { nombre: "Movilidad mínima de tobillos y muñecas", dur: "1 min", desc: "" },
      { nombre: "Relajación y escaneo corporal", dur: "1 min", desc: "" },
    ],
    alternativas: ["Si incluso esto resulta molesto, prioriza el descanso completo."],
    cuandoEvitar: "No realizar ningún ejercicio con dolor abdominal intenso, fiebre, sangrado o mareo: prioriza el reposo y contacta con tu equipo médico si no mejora." },

  // ---------- BIBLIOTECA DE RELAJACIÓN Y DESCANSO (tipo "relajacion") ----------
  { id: "r1", n: "Respiración 4-7-8 para bajar la activación", tipo: "relajacion", nivel: "brote", duracion: 5, intensidad: "baja", icon: "🌬️",
    ejercicios: [
      { nombre: "Siéntate o túmbate cómoda", dur: "30 s", desc: "" },
      { nombre: "Inhala por la nariz contando 4", dur: "4 s", desc: "repetir" },
      { nombre: "Mantén el aire contando 7", dur: "7 s", desc: "repetir" },
      { nombre: "Exhala despacio por la boca contando 8", dur: "8 s", desc: "repetir 6-8 veces" },
    ],
    alternativas: ["Si contar 7 se hace incómodo, reduce a 4-5-6."],
    cuandoEvitar: "Ninguna; es apta incluso en brote." },
  { id: "r2", n: "Escaneo corporal guiado para dormir mejor", tipo: "relajacion", nivel: "bien", duracion: 10, intensidad: "baja", icon: "🛏️",
    ejercicios: [
      { nombre: "Túmbate boca arriba, ojos cerrados", dur: "30 s", desc: "" },
      { nombre: "Lleva la atención a los pies y suéltalos", dur: "1 min", desc: "" },
      { nombre: "Sube la atención por piernas y abdomen, soltando tensión", dur: "3 min", desc: "" },
      { nombre: "Continúa por pecho, brazos, hombros y cara", dur: "3 min", desc: "" },
      { nombre: "Respiración libre y suave para terminar", dur: "2 min", desc: "" },
    ],
    alternativas: [], cuandoEvitar: "" },
  { id: "r3", n: "Relajación muscular progresiva (manos a hombros)", tipo: "relajacion", nivel: "leve", duracion: 8, intensidad: "baja", icon: "💆",
    ejercicios: [
      { nombre: "Cierra los puños con fuerza 5 s y suelta", dur: "30 s", desc: "repetir 2 veces" },
      { nombre: "Tensa antebrazos 5 s y suelta", dur: "30 s", desc: "repetir 2 veces" },
      { nombre: "Encoge los hombros hacia las orejas 5 s y suelta", dur: "1 min", desc: "repetir 2 veces" },
      { nombre: "Respiración libre notando la diferencia", dur: "2 min", desc: "" },
    ],
    alternativas: [], cuandoEvitar: "" },
  { id: "r4", n: "Mini meditación de 5 minutos para el trabajo", tipo: "relajacion", nivel: "leve", duracion: 5, intensidad: "baja", icon: "🧠",
    ejercicios: [
      { nombre: "Siéntate con la espalda apoyada, cierra los ojos si puedes", dur: "20 s", desc: "" },
      { nombre: "Cuenta 10 respiraciones sin forzarlas", dur: "2 min", desc: "" },
      { nombre: "Nombra mentalmente 3 cosas que puedas oír ahora", dur: "1 min", desc: "" },
      { nombre: "Vuelve a tu respiración antes de abrir los ojos", dur: "1 min", desc: "" },
    ],
    alternativas: ["Se puede hacer sentada en el trabajo, incluso con los ojos abiertos."],
    cuandoEvitar: "" },
  { id: "r5", n: "Respiración en caja (4-4-4-4) antes de dormir", tipo: "relajacion", nivel: "bien", duracion: 6, intensidad: "baja", icon: "🔲",
    ejercicios: [
      { nombre: "Inhala contando 4", dur: "4 s", desc: "repetir" },
      { nombre: "Mantén contando 4", dur: "4 s", desc: "repetir" },
      { nombre: "Exhala contando 4", dur: "4 s", desc: "repetir" },
      { nombre: "Pausa sin aire contando 4", dur: "4 s", desc: "repetir 8-10 ciclos" },
    ],
    alternativas: [], cuandoEvitar: "" },
];

window.EXERCISES = EXERCISES;
