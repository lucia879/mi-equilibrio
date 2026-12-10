// Base de datos nutricional local, 100% estática y embebida en la app: no
// se consulta ningún servidor (ni propio ni de terceros) para estimar
// calorías o macronutrientes. Valores por 100 g de alimento, redondeados,
// tomados de tablas de composición de alimentos de referencia pública de
// uso habitual (USDA FoodData Central / BEDCA): son cifras generales de
// alimentos genéricos, NO una medición del producto exacto que se consuma.
//
// "porcionG": peso aproximado en gramos de una ración/unidad habitual de
// ESTE alimento tal como se nombra (p. ej. "1 huevo" ~50 g); se usa solo
// cuando el texto introducido no da una cantidad explícita en gramos/ml.
// Es una estimación orientativa de ración media, no la cantidad real de lo
// que la persona haya comido.
//
// "tags": rasgos relevantes para una valoración digestiva orientativa
// (nunca una prescripción): lactosa, gluten, cafeina, fritura, picante,
// fibra_alta, graso, alcohol, gas.
//
// IMPORTANTE (punto 7, "no inventar valores nutricionales"): si un
// ingrediente no aparece aquí ni en sus alias, NO se estima su aporte: se
// marca como "sin datos" y se excluye de la suma (ver js/nutrition.js).
// Ampliar esta lista con más alimentos es la forma correcta de mejorar la
// cobertura, nunca inventar un valor para un alimento no incluido.
const NUTRITION_DB = [
  // ---------- CEREALES, PAN Y PASTA ----------
  { id: "pan_blanco", n: "pan blanco", aliases: ["pan blanco", "pan de barra", "pan", "rebanada de pan", "pan de molde"], kcal: 265, prot: 9, grasa: 3.2, cho: 49, fibra: 2.7, porcionG: 30, tags: ["gluten"], group: "pan" },
  { id: "pan_integral", n: "pan integral", aliases: ["pan integral", "pan de avena", "pan de centeno"], kcal: 247, prot: 9.5, grasa: 3.5, cho: 41, fibra: 7, porcionG: 30, tags: ["gluten", "fibra_alta"], group: "pan" },
  { id: "tostada", n: "tostada", aliases: ["tostada", "tostadas", "biscote", "pan tostado"], kcal: 285, prot: 9, grasa: 3.5, cho: 55, fibra: 3.5, porcionG: 25, tags: ["gluten"], group: "pan" },
  { id: "tortita_maiz", n: "tortita de maíz", aliases: ["tortita de maiz", "tortita de maíz", "tortitas de maiz", "tortitas de maíz", "galleta de maiz hinchado"], kcal: 387, prot: 8, grasa: 3, cho: 80, fibra: 4, porcionG: 9, tags: [] },
  { id: "pan_maiz", n: "pan de maíz", aliases: ["pan de maiz", "pan de maíz"], kcal: 260, prot: 6, grasa: 4, cho: 50, fibra: 3, porcionG: 30, tags: [], group: "pan" },
  { id: "arroz_blanco_cocido", n: "arroz blanco cocido", aliases: ["arroz blanco cocido", "arroz blanco", "arroz cocido", "arroz hervido", "arroz"], kcal: 130, prot: 2.4, grasa: 0.3, cho: 28, fibra: 0.4, porcionG: 180, tags: [] },
  { id: "arroz_integral_cocido", n: "arroz integral cocido", aliases: ["arroz integral cocido", "arroz integral"], kcal: 123, prot: 2.6, grasa: 1, cho: 26, fibra: 1.8, porcionG: 180, tags: ["fibra_alta"] },
  { id: "pasta_cocida", n: "pasta cocida", aliases: ["pasta cocida", "pasta", "macarrones", "espaguetis", "espagueti", "fideos de trigo"], kcal: 158, prot: 5.8, grasa: 0.9, cho: 31, fibra: 1.8, porcionG: 200, tags: ["gluten"] },
  { id: "pasta_sin_gluten_cocida", n: "pasta sin gluten cocida", aliases: ["pasta sin gluten", "macarrones sin gluten"], kcal: 155, prot: 3, grasa: 0.8, cho: 34, fibra: 1.5, porcionG: 200, tags: [] },
  { id: "avena_copos", n: "copos de avena", aliases: ["copos de avena", "avena", "porridge seco", "harina de avena"], kcal: 379, prot: 13, grasa: 7, cho: 62, fibra: 10, porcionG: 40, tags: ["gluten", "fibra_alta"] },
  { id: "crema_arroz", n: "crema de arroz", aliases: ["crema de arroz", "harina de arroz"], kcal: 366, prot: 6, grasa: 0.5, cho: 80, fibra: 1.4, porcionG: 30, tags: [] },
  { id: "quinoa_cocida", n: "quinoa cocida", aliases: ["quinoa cocida", "quinoa"], kcal: 120, prot: 4.4, grasa: 1.9, cho: 21, fibra: 2.8, porcionG: 180, tags: [] },
  { id: "patata_cocida", n: "patata cocida", aliases: ["patata cocida", "patata hervida", "patata", "patatas"], kcal: 87, prot: 1.9, grasa: 0.1, cho: 20, fibra: 1.8, porcionG: 150, tags: [] },
  { id: "pure_patata", n: "puré de patata", aliases: ["pure de patata", "puré de patata"], kcal: 100, prot: 2, grasa: 2.5, cho: 17, fibra: 1.5, porcionG: 200, tags: [] },
  { id: "boniato_cocido", n: "boniato cocido", aliases: ["boniato cocido", "boniato", "batata"], kcal: 90, prot: 2, grasa: 0.1, cho: 21, fibra: 3, porcionG: 150, tags: [] },
  { id: "maiz_cocido", n: "maíz cocido", aliases: ["maiz cocido", "maíz cocido", "maiz dulce", "maíz dulce", "elote"], kcal: 96, prot: 3.4, grasa: 1.5, cho: 19, fibra: 2.7, porcionG: 80, tags: [] },

  // ---------- LEGUMBRES ----------
  { id: "lentejas_cocidas", n: "lentejas cocidas", aliases: ["lentejas cocidas", "lentejas"], kcal: 116, prot: 9, grasa: 0.4, cho: 20, fibra: 7.9, porcionG: 180, tags: ["fibra_alta", "gas"] },
  { id: "garbanzos_cocidos", n: "garbanzos cocidos", aliases: ["garbanzos cocidos", "garbanzos"], kcal: 164, prot: 8.9, grasa: 2.6, cho: 27, fibra: 7.6, porcionG: 180, tags: ["fibra_alta", "gas"] },
  { id: "alubias_cocidas", n: "alubias cocidas", aliases: ["alubias cocidas", "alubias", "judias blancas", "judías blancas", "frijoles"], kcal: 127, prot: 8.7, grasa: 0.5, cho: 23, fibra: 6.4, porcionG: 180, tags: ["fibra_alta", "gas"] },
  { id: "tofu", n: "tofu", aliases: ["tofu"], kcal: 76, prot: 8, grasa: 4.8, cho: 1.9, fibra: 0.3, porcionG: 100, tags: [] },

  // ---------- PROTEÍNA ANIMAL ----------
  { id: "pollo_pechuga", n: "pechuga de pollo", aliases: ["pechuga de pollo", "pollo a la plancha", "filete de pollo", "muslo de pollo", "contramuslo de pollo", "pollo al horno", "pollo asado", "pollo"], kcal: 165, prot: 31, grasa: 3.6, cho: 0, fibra: 0, porcionG: 150, tags: [], group: "carne" },
  { id: "pavo_pechuga", n: "pechuga de pavo", aliases: ["pechuga de pavo", "pavo cocido", "pavo a la plancha", "pavo"], kcal: 135, prot: 29, grasa: 1.7, cho: 0, fibra: 0, porcionG: 150, tags: [], group: "carne" },
  { id: "ternera_magra", n: "ternera magra", aliases: ["ternera magra", "ternera", "filete de ternera", "solomillo de ternera"], kcal: 172, prot: 26, grasa: 7, cho: 0, fibra: 0, porcionG: 150, tags: ["graso"], group: "carne" },
  { id: "cerdo_lomo", n: "lomo de cerdo", aliases: ["lomo de cerdo", "solomillo de cerdo", "cerdo"], kcal: 160, prot: 27, grasa: 6, cho: 0, fibra: 0, porcionG: 150, tags: [], group: "carne" },
  { id: "merluza", n: "merluza", aliases: ["merluza", "pescado blanco", "lenguado", "gallo"], kcal: 90, prot: 18, grasa: 1.3, cho: 0, fibra: 0, porcionG: 150, tags: [], group: "pescado" },
  { id: "bacalao", n: "bacalao", aliases: ["bacalao"], kcal: 82, prot: 18, grasa: 0.7, cho: 0, fibra: 0, porcionG: 150, tags: [], group: "pescado" },
  { id: "salmon", n: "salmón", aliases: ["salmon", "salmón"], kcal: 208, prot: 20, grasa: 13, cho: 0, fibra: 0, porcionG: 130, tags: ["graso"], group: "pescado" },
  { id: "atun_natural", n: "atún al natural", aliases: ["atun al natural", "atún al natural", "atun natural", "atún natural"], kcal: 116, prot: 26, grasa: 1, cho: 0, fibra: 0, porcionG: 80, tags: [], group: "pescado" },
  { id: "gamba_marisco", n: "gambas", aliases: ["gambas", "marisco", "langostinos"], kcal: 85, prot: 18, grasa: 1, cho: 1, fibra: 0, porcionG: 100, tags: [] },
  { id: "huevo", n: "huevo", aliases: ["huevo", "huevos", "huevo revuelto", "huevos revueltos", "tortilla francesa", "huevo cocido", "huevo frito"], kcal: 155, prot: 13, grasa: 11, cho: 1.1, fibra: 0, porcionG: 50, tags: [] },
  { id: "jamon_serrano", n: "jamón serrano", aliases: ["jamon serrano", "jamón serrano", "jamon iberico", "jamón ibérico"], kcal: 195, prot: 31, grasa: 8, cho: 0, fibra: 0, porcionG: 30, tags: ["graso"] },
  { id: "jamon_cocido_pavo", n: "jamón cocido / fiambre de pavo", aliases: ["jamon cocido", "jamón cocido", "fiambre de pavo", "pechuga de pavo fiambre", "york"], kcal: 110, prot: 18, grasa: 3.5, cho: 1, fibra: 0, porcionG: 30, tags: [] },
  { id: "embutido_graso", n: "embutido (chorizo/salchichón)", aliases: ["chorizo", "salchichon", "salchichón", "salami", "embutido", "fuet"], kcal: 400, prot: 22, grasa: 34, cho: 1, fibra: 0, porcionG: 30, tags: ["graso", "picante"] },
  { id: "salchicha", n: "salchicha", aliases: ["salchicha", "salchichas"], kcal: 260, prot: 12, grasa: 22, cho: 3, fibra: 0, porcionG: 50, tags: ["graso"] },

  // ---------- LÁCTEOS Y SUSTITUTOS ----------
  { id: "leche_entera", n: "leche entera", aliases: ["leche entera", "leche de vaca", "leche"], kcal: 61, prot: 3.2, grasa: 3.3, cho: 4.8, fibra: 0, porcionG: 200, tags: ["lactosa"] },
  { id: "leche_desnatada", n: "leche desnatada", aliases: ["leche desnatada", "leche semidesnatada"], kcal: 35, prot: 3.4, grasa: 0.5, cho: 5, fibra: 0, porcionG: 200, tags: ["lactosa"] },
  { id: "leche_sin_lactosa", n: "leche sin lactosa", aliases: ["leche sin lactosa"], kcal: 45, prot: 3.3, grasa: 1.5, cho: 4.8, fibra: 0, porcionG: 200, tags: [] },
  { id: "bebida_almendra", n: "bebida de almendras", aliases: ["bebida de almendras", "leche de almendras"], kcal: 24, prot: 0.5, grasa: 1.5, cho: 2.5, fibra: 0.3, porcionG: 200, tags: [] },
  { id: "bebida_avena", n: "bebida de avena", aliases: ["bebida de avena", "leche de avena"], kcal: 46, prot: 1, grasa: 1.5, cho: 7, fibra: 0.8, porcionG: 200, tags: ["gluten"] },
  { id: "yogur_natural", n: "yogur natural", aliases: ["yogur natural", "yogur", "yogures"], kcal: 61, prot: 3.5, grasa: 3.3, cho: 4.7, fibra: 0, porcionG: 125, tags: ["lactosa"] },
  { id: "yogur_coco", n: "yogur de coco", aliases: ["yogur de coco"], kcal: 90, prot: 1, grasa: 7, cho: 6, fibra: 1, porcionG: 125, tags: [] },
  { id: "yogur_griego", n: "yogur griego", aliases: ["yogur griego"], kcal: 97, prot: 4.5, grasa: 7, cho: 4.5, fibra: 0, porcionG: 125, tags: ["lactosa"] },
  { id: "queso_fresco", n: "queso fresco", aliases: ["queso fresco", "requeson", "requesón", "queso batido"], kcal: 98, prot: 11, grasa: 4.3, cho: 3.4, fibra: 0, porcionG: 80, tags: ["lactosa"] },
  { id: "queso_curado", n: "queso curado", aliases: ["queso curado", "queso manchego", "queso semicurado", "queso"], kcal: 380, prot: 25, grasa: 31, cho: 1.3, fibra: 0, porcionG: 30, tags: ["lactosa", "graso"] },
  { id: "mantequilla", n: "mantequilla", aliases: ["mantequilla"], kcal: 717, prot: 0.9, grasa: 81, cho: 0.1, fibra: 0, porcionG: 10, tags: ["lactosa", "graso"] },

  // ---------- GRASAS Y FRUTOS SECOS ----------
  { id: "aceite_oliva", n: "aceite de oliva", aliases: ["aceite de oliva", "aceite", "aove"], kcal: 884, prot: 0, grasa: 100, cho: 0, fibra: 0, porcionG: 10, tags: ["graso"] },
  { id: "aguacate", n: "aguacate", aliases: ["aguacate", "palta"], kcal: 160, prot: 2, grasa: 15, cho: 9, fibra: 7, porcionG: 100, tags: ["fibra_alta", "graso"] },
  { id: "almendras", n: "almendras", aliases: ["almendras", "frutos secos"], kcal: 579, prot: 21, grasa: 50, cho: 22, fibra: 12.5, porcionG: 20, tags: ["fibra_alta", "graso"] },
  { id: "nueces", n: "nueces", aliases: ["nueces"], kcal: 654, prot: 15, grasa: 65, cho: 14, fibra: 6.7, porcionG: 20, tags: ["graso"] },
  { id: "semillas_chia", n: "semillas de chía", aliases: ["semillas de chia", "semillas de chía", "chia", "chía"], kcal: 486, prot: 17, grasa: 31, cho: 42, fibra: 34, porcionG: 15, tags: ["fibra_alta"] },

  // ---------- FRUTAS ----------
  { id: "manzana", n: "manzana", aliases: ["manzana", "manzanas"], kcal: 52, prot: 0.3, grasa: 0.2, cho: 14, fibra: 2.4, porcionG: 150, tags: [], group: "fruta" },
  { id: "manzana_compota", n: "compota de manzana", aliases: ["compota de manzana", "manzana asada", "manzana cocida"], kcal: 70, prot: 0.2, grasa: 0.1, cho: 17, fibra: 1.6, porcionG: 100, tags: [] },
  { id: "platano", n: "plátano", aliases: ["platano", "plátano", "banana"], kcal: 89, prot: 1.1, grasa: 0.3, cho: 23, fibra: 2.6, porcionG: 120, tags: [], group: "fruta" },
  { id: "pera", n: "pera", aliases: ["pera", "peras"], kcal: 57, prot: 0.4, grasa: 0.1, cho: 15, fibra: 2.6, porcionG: 150, tags: [], group: "fruta" },
  { id: "fresas", n: "fresas", aliases: ["fresas", "fresa"], kcal: 32, prot: 0.7, grasa: 0.3, cho: 7.7, fibra: 2, porcionG: 100, tags: [], group: "fruta" },
  { id: "naranja", n: "naranja", aliases: ["naranja", "naranjas"], kcal: 47, prot: 0.9, grasa: 0.1, cho: 12, fibra: 2.4, porcionG: 150, tags: [], group: "fruta" },
  { id: "kiwi", n: "kiwi", aliases: ["kiwi"], kcal: 61, prot: 1.1, grasa: 0.5, cho: 15, fibra: 3, porcionG: 80, tags: ["fibra_alta"], group: "fruta" },
  { id: "uva", n: "uva", aliases: ["uva", "uvas"], kcal: 69, prot: 0.7, grasa: 0.2, cho: 18, fibra: 0.9, porcionG: 100, tags: [], group: "fruta" },
  { id: "melon", n: "melón", aliases: ["melon", "melón"], kcal: 34, prot: 0.8, grasa: 0.2, cho: 8, fibra: 0.9, porcionG: 150, tags: [], group: "fruta" },
  { id: "sandia", n: "sandía", aliases: ["sandia", "sandía"], kcal: 30, prot: 0.6, grasa: 0.2, cho: 7.6, fibra: 0.4, porcionG: 150, tags: [], group: "fruta" },
  { id: "pina", n: "piña", aliases: ["piña", "pina", "ananás", "ananas"], kcal: 50, prot: 0.5, grasa: 0.1, cho: 13, fibra: 1.4, porcionG: 120, tags: [], group: "fruta" },
  { id: "papaya", n: "papaya", aliases: ["papaya"], kcal: 43, prot: 0.5, grasa: 0.3, cho: 11, fibra: 1.7, porcionG: 150, tags: [], group: "fruta" },
  { id: "mango", n: "mango", aliases: ["mango"], kcal: 60, prot: 0.8, grasa: 0.4, cho: 15, fibra: 1.6, porcionG: 150, tags: [], group: "fruta" },
  { id: "caqui", n: "caqui", aliases: ["caqui", "kaki", "persimon", "persimón"], kcal: 70, prot: 0.6, grasa: 0.2, cho: 18, fibra: 3.6, porcionG: 150, tags: [], group: "fruta" },
  { id: "granada", n: "granada", aliases: ["granada"], kcal: 83, prot: 1.7, grasa: 1.2, cho: 19, fibra: 4, porcionG: 100, tags: [], group: "fruta" },
  { id: "arandanos", n: "arándanos", aliases: ["arandanos", "arándanos", "blueberries"], kcal: 57, prot: 0.7, grasa: 0.3, cho: 14, fibra: 2.4, porcionG: 80, tags: [], group: "fruta" },
  { id: "frambuesas", n: "frambuesas", aliases: ["frambuesas", "frambuesa"], kcal: 52, prot: 1.2, grasa: 0.7, cho: 12, fibra: 6.5, porcionG: 80, tags: ["fibra_alta"], group: "fruta" },
  { id: "higos", n: "higos", aliases: ["higos", "higo"], kcal: 74, prot: 0.8, grasa: 0.3, cho: 19, fibra: 2.9, porcionG: 100, tags: [], group: "fruta" },
  { id: "ciruela", n: "ciruela", aliases: ["ciruela", "ciruelas"], kcal: 46, prot: 0.7, grasa: 0.3, cho: 11, fibra: 1.4, porcionG: 100, tags: [], group: "fruta" },
  { id: "datiles", n: "dátiles", aliases: ["datiles", "dátiles", "datil", "dátil"], kcal: 282, prot: 2.5, grasa: 0.4, cho: 75, fibra: 8, porcionG: 25, tags: ["fibra_alta"] },
  { id: "pasas", n: "pasas", aliases: ["pasas", "uvas pasas"], kcal: 299, prot: 3.1, grasa: 0.5, cho: 79, fibra: 3.7, porcionG: 20, tags: [] },
  { id: "zumo_fruta", n: "zumo de fruta natural", aliases: ["zumo de naranja", "zumo de fruta", "zumo natural", "jugo de fruta", "zumo de manzana", "zumo de piña"], kcal: 45, prot: 0.5, grasa: 0.1, cho: 10.5, fibra: 0.2, porcionG: 200, tags: [] },

  // ---------- VERDURAS ----------
  { id: "calabacin", n: "calabacín", aliases: ["calabacin", "calabacín"], kcal: 17, prot: 1.2, grasa: 0.3, cho: 3.1, fibra: 1, porcionG: 150, tags: [], group: "verdura" },
  { id: "calabaza", n: "calabaza", aliases: ["calabaza"], kcal: 26, prot: 1, grasa: 0.1, cho: 6.5, fibra: 0.5, porcionG: 150, tags: [], group: "verdura" },
  { id: "zanahoria", n: "zanahoria", aliases: ["zanahoria", "zanahorias"], kcal: 41, prot: 0.9, grasa: 0.2, cho: 10, fibra: 2.8, porcionG: 100, tags: [], group: "verdura" },
  { id: "lechuga", n: "lechuga", aliases: ["lechuga", "ensalada verde"], kcal: 15, prot: 1.4, grasa: 0.2, cho: 2.9, fibra: 1.3, porcionG: 80, tags: [], group: "verdura" },
  { id: "tomate", n: "tomate", aliases: ["tomate", "tomates"], kcal: 18, prot: 0.9, grasa: 0.2, cho: 3.9, fibra: 1.2, porcionG: 120, tags: [], group: "verdura" },
  { id: "pepino", n: "pepino", aliases: ["pepino"], kcal: 15, prot: 0.7, grasa: 0.1, cho: 3.6, fibra: 0.5, porcionG: 100, tags: [], group: "verdura" },
  { id: "pimiento", n: "pimiento", aliases: ["pimiento", "pimientos"], kcal: 31, prot: 1, grasa: 0.3, cho: 6, fibra: 2.1, porcionG: 100, tags: ["picante"], group: "verdura" },
  { id: "cebolla", n: "cebolla", aliases: ["cebolla", "cebollas"], kcal: 40, prot: 1.1, grasa: 0.1, cho: 9.3, fibra: 1.7, porcionG: 60, tags: ["gas"], group: "verdura" },
  { id: "ajo", n: "ajo", aliases: ["ajo"], kcal: 149, prot: 6.4, grasa: 0.5, cho: 33, fibra: 2.1, porcionG: 5, tags: ["gas"] },
  { id: "brocoli", n: "brócoli", aliases: ["brocoli", "brócoli"], kcal: 34, prot: 2.8, grasa: 0.4, cho: 6.6, fibra: 2.6, porcionG: 100, tags: ["gas", "fibra_alta"], group: "verdura" },
  { id: "coliflor", n: "coliflor", aliases: ["coliflor"], kcal: 25, prot: 1.9, grasa: 0.3, cho: 5, fibra: 2, porcionG: 100, tags: ["gas"], group: "verdura" },
  { id: "col", n: "col / repollo", aliases: ["col", "repollo", "berza"], kcal: 25, prot: 1.3, grasa: 0.1, cho: 5.8, fibra: 2.5, porcionG: 100, tags: ["gas"], group: "verdura" },
  { id: "espinacas", n: "espinacas", aliases: ["espinacas", "espinaca"], kcal: 23, prot: 2.9, grasa: 0.4, cho: 3.6, fibra: 2.2, porcionG: 80, tags: [], group: "verdura" },
  { id: "champinon", n: "champiñón", aliases: ["champinon", "champiñón", "champiñones", "setas"], kcal: 22, prot: 3.1, grasa: 0.3, cho: 3.3, fibra: 1, porcionG: 80, tags: [] },
  { id: "judias_verdes", n: "judías verdes", aliases: ["judias verdes", "judías verdes"], kcal: 31, prot: 1.8, grasa: 0.1, cho: 7, fibra: 2.7, porcionG: 120, tags: [], group: "verdura" },

  // ---------- CAFÉ, INFUSIONES Y BEBIDAS ----------
  { id: "cafe_solo", n: "café solo", aliases: ["cafe solo", "café solo", "cafe", "café", "cafe americano", "café americano", "expreso", "espresso"], kcal: 2, prot: 0.1, grasa: 0, cho: 0.3, fibra: 0, porcionG: 150, tags: ["cafeina"] },
  { id: "cafe_con_leche", n: "café con leche", aliases: ["cafe con leche", "café con leche"], kcal: 35, prot: 1.8, grasa: 1.8, cho: 2.8, fibra: 0, porcionG: 200, tags: ["cafeina", "lactosa"] },
  { id: "infusion", n: "infusión", aliases: ["infusion", "infusión", "te", "té", "manzanilla", "tila", "poleo"], kcal: 1, prot: 0, grasa: 0, cho: 0.2, fibra: 0, porcionG: 200, tags: [] },
  { id: "agua", n: "agua", aliases: ["agua", "agua mineral"], kcal: 0, prot: 0, grasa: 0, cho: 0, fibra: 0, porcionG: 200, tags: [] },
  { id: "refresco_normal", n: "refresco con azúcar", aliases: ["refresco", "cola", "coca cola", "bebida con gas"], kcal: 42, prot: 0, grasa: 0, cho: 10.6, fibra: 0, porcionG: 330, tags: ["gas"] },
  { id: "cerveza", n: "cerveza", aliases: ["cerveza"], kcal: 43, prot: 0.5, grasa: 0, cho: 3.6, fibra: 0, porcionG: 330, tags: ["alcohol", "gas"] },
  { id: "vino", n: "vino", aliases: ["vino", "copa de vino"], kcal: 83, prot: 0.1, grasa: 0, cho: 2.6, fibra: 0, porcionG: 120, tags: ["alcohol"] },

  // ---------- DULCES Y SNACKS ----------
  { id: "miel", n: "miel", aliases: ["miel"], kcal: 304, prot: 0.3, grasa: 0, cho: 82, fibra: 0.2, porcionG: 15, tags: [] },
  { id: "azucar", n: "azúcar", aliases: ["azucar", "azúcar"], kcal: 387, prot: 0, grasa: 0, cho: 100, fibra: 0, porcionG: 10, tags: [] },
  { id: "mermelada", n: "mermelada", aliases: ["mermelada", "membrillo"], kcal: 250, prot: 0.3, grasa: 0, cho: 62, fibra: 1, porcionG: 20, tags: [] },
  { id: "chocolate_negro", n: "chocolate negro", aliases: ["chocolate negro", "chocolate"], kcal: 546, prot: 5, grasa: 31, cho: 61, fibra: 7, porcionG: 20, tags: ["cafeina", "graso"] },
  { id: "galletas", n: "galletas", aliases: ["galletas", "galleta"], kcal: 440, prot: 6.5, grasa: 16, cho: 68, fibra: 2.5, porcionG: 25, tags: ["gluten"] },
  { id: "patatas_fritas_bolsa", n: "patatas fritas de bolsa", aliases: ["patatas fritas de bolsa", "chips"], kcal: 536, prot: 6.6, grasa: 35, cho: 49, fibra: 4.5, porcionG: 40, tags: ["fritura", "graso"] },
  { id: "fritos_general", n: "fritos / rebozados", aliases: ["frito", "fritos", "rebozado", "rebozados", "empanado", "empanados", "croquetas"], kcal: 290, prot: 8, grasa: 18, cho: 24, fibra: 1.5, porcionG: 100, tags: ["fritura", "graso"] },
  { id: "pizza", n: "pizza", aliases: ["pizza"], kcal: 266, prot: 11, grasa: 10, cho: 33, fibra: 2.3, porcionG: 150, tags: ["gluten", "lactosa", "graso"] },
  { id: "picante_general", n: "salsa/comida picante", aliases: ["picante", "guindilla", "tabasco", "salsa picante"], kcal: 40, prot: 1, grasa: 1, cho: 8, fibra: 1.5, porcionG: 20, tags: ["picante"] },
  { id: "aceitunas", n: "aceitunas", aliases: ["aceitunas", "olivas"], kcal: 115, prot: 0.8, grasa: 11, cho: 6, fibra: 3.2, porcionG: 20, tags: ["graso"] },
  { id: "mayonesa", n: "mayonesa", aliases: ["mayonesa", "alioli"], kcal: 680, prot: 1, grasa: 75, cho: 1, fibra: 0, porcionG: 15, tags: ["graso"] },
  { id: "hummus", n: "hummus", aliases: ["hummus", "humus"], kcal: 166, prot: 7.9, grasa: 9.6, cho: 14, fibra: 6, porcionG: 50, tags: ["fibra_alta", "gas"] },
  { id: "nata", n: "nata para cocinar", aliases: ["nata", "nata liquida", "nata líquida", "crema de leche"], kcal: 292, prot: 2.1, grasa: 30, cho: 3, fibra: 0, porcionG: 50, tags: ["lactosa", "graso"] },
  { id: "flan", n: "flan / natillas", aliases: ["flan", "natillas", "crema catalana"], kcal: 150, prot: 3.5, grasa: 5, cho: 22, fibra: 0, porcionG: 100, tags: ["lactosa"] },
  { id: "gelatina", n: "gelatina", aliases: ["gelatina"], kcal: 62, prot: 1.5, grasa: 0, cho: 14, fibra: 0, porcionG: 100, tags: [] },
  { id: "cereales_desayuno", n: "cereales de desayuno", aliases: ["cereales de desayuno", "cereales", "corn flakes", "copos de maiz", "copos de maíz"], kcal: 378, prot: 7, grasa: 1, cho: 84, fibra: 3, porcionG: 40, tags: ["gluten"] },
  { id: "muesli", n: "muesli", aliases: ["muesli", "granola"], kcal: 389, prot: 10, grasa: 12, cho: 61, fibra: 7, porcionG: 40, tags: ["gluten", "fibra_alta"] },
  { id: "barrita_cereales", n: "barrita de cereales", aliases: ["barrita de cereales", "barrita energetica", "barrita energética"], kcal: 400, prot: 6, grasa: 14, cho: 65, fibra: 4, porcionG: 25, tags: ["gluten"] },
  { id: "tortilla_patatas", n: "tortilla de patatas", aliases: ["tortilla de patatas", "tortilla de patata", "tortilla española", "tortilla espanola"], kcal: 190, prot: 7, grasa: 13, cho: 10, fibra: 1, porcionG: 180, tags: ["graso"] },
  { id: "gazpacho", n: "gazpacho / salmorejo", aliases: ["gazpacho", "salmorejo"], kcal: 45, prot: 1, grasa: 2.5, cho: 4, fibra: 1, porcionG: 250, tags: [] },
  { id: "pure_verduras", n: "puré / crema de verduras", aliases: ["pure de verduras", "puré de verduras", "crema de verduras", "crema de calabacin", "crema de calabacín", "crema de calabaza"], kcal: 45, prot: 1.5, grasa: 2, cho: 6, fibra: 2, porcionG: 300, tags: [] },
  { id: "caldo", n: "caldo / consomé", aliases: ["caldo", "consome", "consomé", "sopa de pollo", "sopa de verduras"], kcal: 10, prot: 1, grasa: 0.3, cho: 0.8, fibra: 0, porcionG: 250, tags: [] },
  { id: "lasana", n: "lasaña / canelones", aliases: ["lasana", "lasaña", "canelones"], kcal: 165, prot: 9, grasa: 8, cho: 15, fibra: 1.5, porcionG: 250, tags: ["gluten", "lactosa", "graso"] },
  { id: "bocadillo_mixto", n: "bocadillo / sándwich", aliases: ["bocadillo", "sandwich", "sándwich", "sandwich mixto"], kcal: 290, prot: 12, grasa: 10, cho: 38, fibra: 2, porcionG: 180, tags: ["gluten"] },
  { id: "tortitas_dulces", n: "tortitas dulces (pancakes)", aliases: ["tortitas dulces", "pancakes", "panqueques"], kcal: 230, prot: 6, grasa: 7, cho: 36, fibra: 1.5, porcionG: 120, tags: ["gluten"] },
  { id: "crepe", n: "crep / creps", aliases: ["crep", "creps", "crepe", "crepes"], kcal: 230, prot: 7, grasa: 9, cho: 30, fibra: 1, porcionG: 70, tags: ["gluten"] },
  { id: "turron", n: "turrón", aliases: ["turron", "turrón"], kcal: 480, prot: 10, grasa: 28, cho: 45, fibra: 3, porcionG: 30, tags: ["graso"] },
  { id: "crema_cacahuete", n: "crema de cacahuete / mantequilla de cacahuete", aliases: ["crema de cacahuete", "mantequilla de cacahuete", "crema de frutos secos"], kcal: 588, prot: 25, grasa: 50, cho: 20, fibra: 6, porcionG: 15, tags: ["graso", "fibra_alta"] },
  { id: "pipas", n: "pipas / semillas", aliases: ["pipas", "semillas de girasol", "pipas de girasol"], kcal: 584, prot: 21, grasa: 51, cho: 20, fibra: 8.6, porcionG: 20, tags: ["graso", "fibra_alta"] },
  { id: "anacardos", n: "anacardos", aliases: ["anacardos", "pistachos"], kcal: 553, prot: 18, grasa: 44, cho: 30, fibra: 3.3, porcionG: 20, tags: ["graso"] },
  { id: "croqueta_jamon", n: "croquetas", aliases: ["croqueta de jamon", "croqueta de jamón"], kcal: 290, prot: 8, grasa: 18, cho: 24, fibra: 1.5, porcionG: 100, tags: ["fritura", "graso", "gluten", "lactosa"] },
  { id: "tomate_frito", n: "tomate frito / salsa de tomate", aliases: ["tomate frito", "salsa de tomate", "tomate triturado"], kcal: 70, prot: 1.5, grasa: 3, cho: 9, fibra: 1.5, porcionG: 60, tags: [] },

  // ---------- ENTRADAS GENÉRICAS (fallback, solo si no hay un alimento más
  // concreto en el texto) ----------
  // Promedios de categoría (p. ej. "fruta" sin especificar cuál), marcados
  // con "generic:true" para que la app los distinga visualmente como una
  // estimación más aproximada todavía, y para que un alimento concreto
  // (p. ej. "manzana") tenga siempre prioridad de coincidencia sobre ellos.
  { id: "generic_fruta", n: "fruta (sin especificar)", aliases: ["fruta", "frutas", "pieza de fruta"], kcal: 57, prot: 0.7, grasa: 0.3, cho: 14, fibra: 2.4, porcionG: 150, tags: [], generic: true, group: "fruta" },
  { id: "generic_verdura", n: "verdura/ensalada (sin especificar)", aliases: ["verdura", "verduras", "ensalada", "hortalizas"], kcal: 25, prot: 1.5, grasa: 0.3, cho: 4, fibra: 2, porcionG: 120, tags: [], generic: true, group: "verdura" },
  { id: "generic_carne", n: "carne (sin especificar)", aliases: ["carne"], kcal: 170, prot: 25, grasa: 7, cho: 0, fibra: 0, porcionG: 150, tags: [], generic: true, group: "carne" },
  { id: "generic_pescado", n: "pescado (sin especificar)", aliases: ["pescado"], kcal: 95, prot: 19, grasa: 2, cho: 0, fibra: 0, porcionG: 150, tags: [], generic: true, group: "pescado" },
];

// Palabras de cantidad habituales en español -> gramos/mililitros
// aproximados por unidad, para estimar cuando el texto no da gramos
// explícitos (p. ej. "2 cucharadas de aceite", "una loncha de jamón").
// Son equivalencias genéricas de cocina, no una medición real.
const QUANTITY_UNITS = {
  cucharada: 10, cucharadas: 10, cucharadita: 5, cucharaditas: 5,
  cucharaditas_rasas: 5, cucharada_sopera: 10, cucharadas_soperas: 10, cucharada_rasa: 8, cucharadas_rasas: 8,
  taza: 200, tazas: 200, vaso: 200, vasos: 200,
  loncha: 20, lonchas: 20, rebanada: 30, rebanadas: 30,
  rodaja: 15, rodajas: 15, puñado: 20, puñados: 20,
  cuenco: 250, cuencos: 250, bol: 250, boles: 250, plato: 300, platos: 300,
  filete: null, filetes: null, muslo: null, muslos: null, contramuslo: null, contramuslos: null,
  diente: 5, dientes: 5, pizca: 1, pizcas: 1, chorrito: 5, chorro: 5,
  unidad: null, unidades: null, // null = usa porcionG del propio alimento
  pieza: null, piezas: null,
};

window.NUTRITION_DB = NUTRITION_DB;
window.QUANTITY_UNITS = QUANTITY_UNITS;
