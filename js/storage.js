// Capa de persistencia local: IndexedDB con cifrado real (AES-GCM, ver
// crypto.js/auth.js), no localStorage sin cifrar. Todo vive en el
// dispositivo: no se envía nada a ningún servidor.
//
// Funcionamiento: tras desbloquear la app (Face ID o contraseña, ver
// auth.js), `hydrate()` descifra todos los registros guardados y los deja
// en `cache` (en memoria, en claro) para que el resto del código los lea de
// forma síncrona, exactamente igual que antes con localStorage. Cada
// cambio (`writeRaw`) actualiza la caché al instante y, en paralelo, cifra
// y persiste el dato en IndexedDB. Al bloquear la app, `clearCache()` borra
// esta copia en claro de la memoria.

const DB_PREFIX = "mec_";
const DB_VERSION = 1;

let cache = {};
let hydrated = false;

const KEYS = {
  profile: "profile",
  checkins: "checkins", // registro diario "Mi día" por fecha (histórico, se conserva)
  symptomTimeline: "symptomTimeline", // registros de estado a lo largo del día, varios por día
  diary: "diary", // entradas detalladas del diario digestivo
  weight: "weight",
  meds: "meds",
  medLog: "medLog",
  appointments: "appointments",
  labs: "labs",
  exerciseLog: "exerciseLog",
  favorites: "favorites",
  tolerances: "tolerances", // valoración personal de alimentos
  weekMenu: "weekMenu",
  shoppingList: "shoppingList",
  tasks: "tasks",
  weeklyPlan: "weeklyPlan", // planificador semanal completo (desayuno/comida/merienda/cena x 7 días)
  sleep: "sleep", // registro manual de sueño
  assistantFavorites: "assistantFavorites", // respuestas del asistente guardadas como favoritas
  settings: "settings",
  consultQuestions: "consultQuestions",
  pantry: "pantry", // nevera / congelador / despensa
  dailyMeals: "dailyMeals", // línea temporal de comidas del día
  mealFeedback: "mealFeedback", // valoración posterior de comidas
  hydration: "hydration", // ml de agua por día
  cycle: "cycle", // calendario menstrual opcional
  scannedProducts: "scannedProducts", // caché de productos consultados (código de barras)
  recipeBook: "recipeBook", // recetario personal derivado de valoraciones
};

function readRaw(key) {
  return Object.prototype.hasOwnProperty.call(cache, key) ? cache[key] : null;
}

function writeRaw(key, value) {
  cache[key] = value;
  emit(key, value);
  persistAsync(key, value);
}

// Cifra y guarda en IndexedDB en segundo plano. No bloquea la interfaz: si
// falla (por ejemplo la app se bloqueó justo en ese instante), se avisa por
// consola y, si existe, con un toast — pero la copia en memoria (`cache`)
// ya tiene el dato, así que la sesión actual no lo pierde.
function persistAsync(key, value) {
  if (!window.Auth || !window.Db) return; // entorno sin los módulos de cifrado cargados (no debería pasar)
  if (!Auth.isUnlocked()) return; // no debería ocurrir: la UI exige desbloqueo antes de permitir cambios
  Auth.encryptRecord(value)
    .then((blob) => Db.put("records", { key: DB_PREFIX + key, iv: blob.iv, data: blob.data }))
    .catch((e) => console.warn("No se pudo cifrar/guardar", key, e));
}

// Descifra todo lo guardado en IndexedDB y rellena la caché en memoria.
// Debe llamarse justo después de desbloquear (Face ID o contraseña).
async function hydrate() {
  cache = {};
  const all = await Db.getAll("records");
  for (const rec of all) {
    const key = rec.key.startsWith(DB_PREFIX) ? rec.key.slice(DB_PREFIX.length) : rec.key;
    try {
      cache[key] = await Auth.decryptRecord(rec.iv, rec.data);
    } catch (e) {
      console.warn("No se pudo descifrar", key, e);
    }
  }
  hydrated = true;
}

function clearCache() {
  cache = {};
  hydrated = false;
}

// --- Desglose real de almacenamiento (no solo la estimación del sistema) ---
// Tamaño aproximado en bytes de un registro cifrado, a partir de la
// longitud de su base64 (AES-GCM añade 16 bytes de "tag" a los datos, el
// resto es prácticamente el tamaño real en claro).
function b64Bytes(s) {
  return s ? Math.floor((s.length * 3) / 4) : 0;
}

const CACHE_KEYS = ["scannedProducts"]; // seguro de borrar: se puede volver a consultar a Open Food Facts
const RECIPE_KEYS = ["recipeBook"];

async function getStorageBreakdown() {
  const records = await Db.getAll("records");
  const photos = await Db.getAll("photos");
  const models = await Db.getAll("models");
  const labDocs = await Db.getAll("labDocs");

  let registrosBytes = 0, recetasBytes = 0, cacheBytes = 0;
  for (const r of records) {
    const size = b64Bytes(r.iv) + b64Bytes(r.data);
    const key = r.key.startsWith(DB_PREFIX) ? r.key.slice(DB_PREFIX.length) : r.key;
    if (CACHE_KEYS.includes(key)) cacheBytes += size;
    else if (RECIPE_KEYS.includes(key)) recetasBytes += size;
    else registrosBytes += size;
  }

  let fotosBytes = 0, fotosOriginalesBytes = 0;
  for (const p of photos) {
    fotosBytes += CryptoEngine.binaryByteLength(p.thumbIv) + CryptoEngine.binaryByteLength(p.thumbData);
    if (p.originalData) fotosOriginalesBytes += CryptoEngine.binaryByteLength(p.originalIv) + CryptoEngine.binaryByteLength(p.originalData);
  }

  let modelosBytes = 0;
  for (const m of models) modelosBytes += m.sizeBytes || 0;

  let documentosBytes = 0;
  for (const d of labDocs) documentosBytes += CryptoEngine.binaryByteLength(d.iv) + CryptoEngine.binaryByteLength(d.data);

  const estimate = await Db.estimateUsage();
  const medidoTotal = registrosBytes + recetasBytes + cacheBytes + fotosBytes + fotosOriginalesBytes + modelosBytes + documentosBytes;

  return {
    registros: { bytes: registrosBytes },
    recetas: { bytes: recetasBytes },
    cache: { bytes: cacheBytes },
    fotos: { bytes: fotosBytes + fotosOriginalesBytes, count: photos.length, soloMiniaturas: fotosOriginalesBytes === 0 },
    modelosIA: { bytes: modelosBytes, count: models.length },
    documentos: { bytes: documentosBytes, count: labDocs.length },
    medidoTotalBytes: medidoTotal,
    estimadoSistema: estimate, // { usage, quota } según navigator.storage.estimate(), incluye además la app/caché del Service Worker
  };
}

// --- Fotos de comidas: miniatura cifrada (AES-GCM, clave en memoria tras
// desbloquear), guardada en su propio almacén IndexedDB "photos", NO dentro
// de los registros normales. Los registros (comida del día, entrada del
// diario) solo guardan el `fotoId` como referencia; la imagen en sí se
// descifra bajo demanda (ver js/photos.js) y nunca se envía a ningún sitio.
async function savePhoto(dataUrl, { dateISO: fecha = todayISO(), nombre = "" } = {}) {
  if (!dataUrl) return null;
  const { mime, buf } = CryptoEngine.dataUrlToBytes(dataUrl);
  const enc = await Auth.encryptBytesRaw(buf);
  const id = uid();
  const sizeBytes = CryptoEngine.binaryByteLength(enc.iv) + CryptoEngine.binaryByteLength(enc.data);
  await Db.put("photos", {
    id,
    dateISO: fecha,
    nombre,
    mime,
    thumbIv: enc.iv,
    thumbData: enc.data,
    sizeBytes,
    createdAt: Date.now(),
  });
  return id;
}

async function getPhotoDataUrl(id) {
  if (!id) return null;
  const rec = await Db.get("photos", id);
  if (!rec) return null;
  const buf = await Auth.decryptBytesRaw(rec.thumbIv, rec.thumbData);
  return CryptoEngine.bytesToDataUrl(buf, rec.mime || "image/jpeg");
}

async function deletePhoto(id) {
  if (!id) return;
  await Db.delete("photos", id);
}

// Cambia solo los metadatos de una foto (nombre, fecha), sin tocar la
// imagen cifrada en sí. Usado al editar un registro pasado.
async function updatePhotoMeta(id, patch) {
  const rec = await Db.get("photos", id);
  if (!rec) return;
  await Db.put("photos", { ...rec, ...patch });
}

// Recomprime en el sitio las fotos guardadas por encima del tamaño objetivo
// actual (por ejemplo, de una versión anterior de la app). Conserva el
// mismo id, fecha y nombre; solo sustituye los bytes de la imagen.
const DEFAULT_PHOTO_TARGET_BYTES = 30 * 1024;

// Recomprime UNA foto ya guardada (mismo id, fecha y nombre; solo cambian
// los bytes de la imagen). Se usa tanto desde la galería (una a una) como
// desde recompressOldPhotos (en bloque).
async function recompressPhoto(id, { targetMaxBytes = DEFAULT_PHOTO_TARGET_BYTES } = {}) {
  const p = await Db.get("photos", id);
  if (!p) return { ahorradoBytes: 0 };
  const buf = await Auth.decryptBytesRaw(p.thumbIv, p.thumbData);
  const dataUrl = CryptoEngine.bytesToDataUrl(buf, p.mime || "image/jpeg");
  const recomprimido = await UI.dataUrlToThumbnail(dataUrl, { targetMaxBytes });
  const { buf: newBuf } = CryptoEngine.dataUrlToBytes(recomprimido);
  const enc = await Auth.encryptBytesRaw(newBuf);
  const nuevoTamano = CryptoEngine.binaryByteLength(enc.iv) + CryptoEngine.binaryByteLength(enc.data);
  const ahorradoBytes = (p.sizeBytes || 0) - nuevoTamano;
  await Db.put("photos", { ...p, thumbIv: enc.iv, thumbData: enc.data, sizeBytes: nuevoTamano });
  return { ahorradoBytes: Math.max(0, ahorradoBytes) };
}

async function recompressOldPhotos(onProgress, { targetMaxBytes = DEFAULT_PHOTO_TARGET_BYTES } = {}) {
  const UMBRAL_BYTES = Math.round(targetMaxBytes * 1.3); // margen: no recomprime fotos que ya están cerca del objetivo
  const all = await Db.getAll("photos");
  const candidatos = all.filter((p) => (p.sizeBytes || 0) > UMBRAL_BYTES);
  let ahorradoBytes = 0;
  for (let i = 0; i < candidatos.length; i++) {
    const { ahorradoBytes: ahorro } = await recompressPhoto(candidatos[i].id, { targetMaxBytes });
    ahorradoBytes += ahorro;
    if (onProgress) onProgress((i + 1) / candidatos.length);
  }
  return { procesadas: candidatos.length, ahorradoBytes: Math.max(0, ahorradoBytes) };
}

// Borra solo la IMAGEN de las fotos anteriores a `beforeDateISO` (exclusive
// del lado del llamador: decide él el filtro), conservando siempre el
// registro de comida/diario y sus datos nutricionales/digestivos — nunca
// borra nada automáticamente; se llama solo a petición explícita del
// usuario, tras su propia confirmación en la pantalla.
async function deleteOldPhotosKeepingData(beforeDateISO) {
  const all = await Db.getAll("photos");
  const candidatos = all.filter((p) => p.dateISO && p.dateISO < beforeDateISO);
  for (const p of candidatos) await Db.delete("photos", p.id);
  return { borradas: candidatos.length };
}

// Agrupa fotos casi idénticas (hash perceptivo, sin enviar nada fuera del
// dispositivo) para que puedas revisarlas y borrar la que sobre tú misma;
// nunca borra nada automáticamente.
async function findDuplicatePhotos(onProgress) {
  const all = await Db.getAll("photos");
  const withHash = [];
  for (let i = 0; i < all.length; i++) {
    const p = all[i];
    try {
      const buf = await Auth.decryptBytesRaw(p.thumbIv, p.thumbData);
      const dataUrl = CryptoEngine.bytesToDataUrl(buf, p.mime || "image/jpeg");
      const { hash, avgColor } = await UI.computeDHash(dataUrl);
      withHash.push({ id: p.id, dateISO: p.dateISO, nombre: p.nombre, hash, avgColor });
    } catch (e) {
      // foto ilegible/corrupta: se ignora en la detección, no bloquea el resto
    }
    if (onProgress) onProgress((i + 1) / all.length);
  }
  const used = new Set();
  const grupos = [];
  for (let i = 0; i < withHash.length; i++) {
    if (used.has(withHash[i].id)) continue;
    const grupo = [withHash[i]];
    for (let j = i + 1; j < withHash.length; j++) {
      if (used.has(withHash[j].id)) continue;
      const parecidas = UI.hammingDistance(withHash[i].hash, withHash[j].hash) <= 4 && UI.colorDistance(withHash[i].avgColor, withHash[j].avgColor) <= 25;
      if (parecidas) {
        grupo.push(withHash[j]);
        used.add(withHash[j].id);
      }
    }
    if (grupo.length > 1) { grupos.push(grupo); used.add(withHash[i].id); }
  }
  return grupos;
}

// Lista de metadatos (sin descifrar la imagen) para pintar la galería;
// js/photos.js descifra cada miniatura bajo demanda tras el render.
async function getPhotoGallery() {
  const photos = await Db.getAll("photos");
  return photos
    .map((p) => ({ id: p.id, dateISO: p.dateISO, nombre: p.nombre, createdAt: p.createdAt }))
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

// Migración única desde la versión anterior (localStorage sin cifrar) a la
// base cifrada en IndexedDB. Se llama justo después de crear la
// contraseña de respaldo por primera vez, con la caché ya hidratada
// (vacía, porque es la primera vez). Si hay datos antiguos en
// localStorage, se vuelcan cifrados a IndexedDB y se borran del
// localStorage sin cifrar.
function migrateLegacyLocalStorage() {
  let migrated = 0;
  Object.values(KEYS).forEach((k) => {
    const raw = localStorage.getItem(DB_PREFIX + k);
    if (raw === null) return;
    try {
      set(k, JSON.parse(raw));
      migrated++;
    } catch (e) {
      console.warn("No se pudo migrar", k, e);
    }
    localStorage.removeItem(DB_PREFIX + k);
  });
  return migrated;
}

function isHydrated() {
  return hydrated;
}

// --- pub/sub muy simple para refrescar vistas al cambiar datos ---
const listeners = {};
function on(key, cb) {
  (listeners[key] = listeners[key] || []).push(cb);
  return () => {
    listeners[key] = (listeners[key] || []).filter((f) => f !== cb);
  };
}
function emit(key, value) {
  (listeners[key] || []).forEach((cb) => {
    try {
      cb(value);
    } catch (e) {
      console.error(e);
    }
  });
}

function get(key, fallback) {
  const v = readRaw(key);
  return v === null || v === undefined ? fallback : v;
}

function set(key, value) {
  writeRaw(key, value);
}

function update(key, fallback, fn) {
  const current = get(key, fallback);
  const next = fn(current);
  set(key, next);
  return next;
}

function todayISO(date = new Date()) {
  const d = new Date(date);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// --- Perfil por defecto (editable desde "Mi perfil") ---
// IMPORTANTE: este objeto se publica junto con el resto del código (p. ej. en
// un hosting público para HTTPS). NUNCA debe contener nombre, edad,
// diagnóstico, medicación ni ningún otro dato real de una persona concreta:
// solo valores neutros de app nueva. Los datos reales de cada usuaria viven
// únicamente en su propio dispositivo (Store) y se recuperan importando su
// copia de seguridad, nunca desde este archivo.
const DEFAULT_PROFILE = {
  nombre: "",
  edad: null,
  sexo: "",
  altura: null,
  pesoActual: null,
  pesoObjetivo: null,
  diagnostico: "",
  estadoHabitual: "remision",
  tratamiento: [],
  suplementos: [],
  horarioLaboral: { inicio: "", fin: "", diasPresencial: [] },
  horaDesayuno: "",
  tiempoCocina: "poco",
  equipamiento: [],
  actividadHabitual: [],
  preferencias: {
    bebidaVegetal: "",
    avena: "según tolerancia",
    manzanaAsada: false,
    pescados: [],
    dulcesSin: [],
    harinas: [],
    evitarEnFrio: [],
  },
  objetivoHidratacionMl: 2000,
  onboardingCompleto: false,
  alergiasConfirmadas: [],
  intoleranciasConfirmadas: [],
  antecedentesMedicos: "",
  estenosisConocida: false,
  recomendacionesEspecialista: "",
  tema: "sage",
  tamanoTexto: "normal",
};

function getProfile() {
  const p = get(KEYS.profile, null);
  if (!p) {
    set(KEYS.profile, DEFAULT_PROFILE);
    return { ...DEFAULT_PROFILE };
  }
  return { ...DEFAULT_PROFILE, ...p };
}

function saveProfile(partial) {
  const next = { ...getProfile(), ...partial };
  set(KEYS.profile, next);
  return next;
}

// --- Checkin diario "Mi día" ---
function getCheckin(dateISO = todayISO()) {
  const all = get(KEYS.checkins, {});
  return all[dateISO] || null;
}

function saveCheckin(data, dateISO = todayISO()) {
  const all = get(KEYS.checkins, {});
  all[dateISO] = { ...(all[dateISO] || {}), ...data, fecha: dateISO, actualizado: Date.now() };
  set(KEYS.checkins, all);
  return all[dateISO];
}

function getAllCheckins() {
  return get(KEYS.checkins, {});
}

// --- Estado digestivo dinámico: varios registros por día ---
const SINTOMA_KEYS = ["bien", "hinchazon", "gases", "dolor", "pesadez", "diarrea", "estrenimiento", "nauseas", "urgencia", "cansancio", "estres", "falta_energia", "falta_apetito", "posible_brote", "brote_confirmado"];

function getSymptomTimeline(dateISO = todayISO()) {
  const all = get(KEYS.symptomTimeline, {});
  return all[dateISO] || [];
}

function addSymptomEntry(entry, dateISO = todayISO()) {
  const all = get(KEYS.symptomTimeline, {});
  const list = all[dateISO] || [];
  const prev = list[list.length - 1] || null;
  const item = {
    id: uid(),
    hora: new Date().toTimeString().slice(0, 5),
    timestamp: Date.now(),
    sintomas: entry.sintomas || [],
    intensidad: entry.intensidad ?? 0,
    duracion: entry.duracion || "",
    notas: entry.notas || "",
  };
  if (prev) {
    item.evolucion = item.intensidad > prev.intensidad ? "empeora" : item.intensidad < prev.intensidad ? "mejora" : "igual";
  } else {
    item.evolucion = null;
  }
  list.push(item);
  all[dateISO] = list;
  set(KEYS.symptomTimeline, all);
  return item;
}

function getCurrentState(dateISO = todayISO()) {
  const list = getSymptomTimeline(dateISO);
  return list.length ? list[list.length - 1] : null;
}

function getAllSymptomTimeline() {
  return get(KEYS.symptomTimeline, {});
}

function markSymptomEntryApplied(id, aplicado, dateISO = todayISO()) {
  const all = get(KEYS.symptomTimeline, {});
  const list = all[dateISO] || [];
  const idx = list.findIndex((e) => e.id === id);
  if (idx >= 0) {
    list[idx] = { ...list[idx], aplicado };
    all[dateISO] = list;
    set(KEYS.symptomTimeline, all);
  }
}

// --- Hidratación por día ---
function getHydration(dateISO = todayISO()) {
  const all = get(KEYS.hydration, {});
  return all[dateISO] || 0;
}
function addHydration(ml, dateISO = todayISO()) {
  const all = get(KEYS.hydration, {});
  all[dateISO] = (all[dateISO] || 0) + ml;
  set(KEYS.hydration, all);
  return all[dateISO];
}

// --- Línea temporal de comidas del día ---
function getDailyMeals(dateISO = todayISO()) {
  const all = get(KEYS.dailyMeals, {});
  return all[dateISO] || [];
}
function saveDailyMeals(list, dateISO = todayISO()) {
  const all = get(KEYS.dailyMeals, {});
  all[dateISO] = list;
  set(KEYS.dailyMeals, all);
  return list;
}
function updateDailyMeal(id, patch, dateISO = todayISO()) {
  const list = getDailyMeals(dateISO).map((m) => (m.id === id ? { ...m, ...patch } : m));
  saveDailyMeals(list, dateISO);
  return list;
}
// Mueve una comida de un día a otro (al editar la fecha de un registro
// pasado), aplicando además cualquier otro cambio a la vez.
function moveDailyMeal(id, fromDateISO, toDateISO, patch = {}) {
  if (fromDateISO === toDateISO) return updateDailyMeal(id, patch, fromDateISO);
  const fromList = getDailyMeals(fromDateISO);
  const item = fromList.find((m) => m.id === id);
  if (!item) return;
  saveDailyMeals(fromList.filter((m) => m.id !== id), fromDateISO);
  const toList = getDailyMeals(toDateISO);
  toList.push({ ...item, ...patch });
  saveDailyMeals(toList, toDateISO);
}
function addDailyMeal(meal, dateISO = todayISO()) {
  const list = getDailyMeals(dateISO);
  const item = { id: uid(), estado: "pendiente", ...meal };
  list.push(item);
  saveDailyMeals(list, dateISO);
  return item;
}

// --- Valoración posterior de comidas ---
function getMealFeedback() {
  return get(KEYS.mealFeedback, []);
}
function addMealFeedback(data) {
  const list = getMealFeedback();
  const item = { id: uid(), fecha: todayISO(), hora: new Date().toTimeString().slice(0, 5), timestamp: Date.now(), ...data };
  list.unshift(item);
  set(KEYS.mealFeedback, list);
  return item;
}

// --- Nevera, congelador y despensa ---
function getPantry() {
  return get(KEYS.pantry, []);
}
function addPantryItem(item) {
  const list = getPantry();
  const entry = { id: uid(), fechaAnadido: todayISO(), cantidad: 1, ...item };
  list.push(entry);
  set(KEYS.pantry, list);
  return entry;
}
function updatePantryItem(id, patch) {
  const list = getPantry().map((p) => (p.id === id ? { ...p, ...patch } : p));
  set(KEYS.pantry, list);
}
function deletePantryItem(id) {
  set(KEYS.pantry, getPantry().filter((p) => p.id !== id));
}
function consumePantryItems(ids) {
  const list = getPantry().filter((p) => !ids.includes(p.id));
  set(KEYS.pantry, list);
}

// --- Calendario menstrual (opcional) ---
function getCycleEntries() {
  return get(KEYS.cycle, []);
}
function addCycleEntry(entry) {
  const list = getCycleEntries();
  list.push({ id: uid(), fecha: todayISO(), ...entry });
  list.sort((a, b) => a.fecha.localeCompare(b.fecha));
  set(KEYS.cycle, list);
}

// --- Productos escaneados (código de barras / Open Food Facts) ---
function getScannedProducts() {
  return get(KEYS.scannedProducts, {});
}
function saveScannedProduct(barcode, product) {
  const all = getScannedProducts();
  all[barcode] = { ...product, consultadoEl: Date.now() };
  set(KEYS.scannedProducts, all);
}
function clearScannedProductsCache() {
  set(KEYS.scannedProducts, {});
}

// --- Diario digestivo detallado (varias entradas por día posibles) ---
function getDiaryEntries() {
  return get(KEYS.diary, []);
}

function addDiaryEntry(entry) {
  const list = getDiaryEntries();
  const item = { id: uid(), fecha: todayISO(), hora: new Date().toTimeString().slice(0, 5), ...entry };
  list.unshift(item);
  set(KEYS.diary, list);
  return item;
}

function updateDiaryEntry(id, patch) {
  const list = getDiaryEntries().map((e) => (e.id === id ? { ...e, ...patch } : e));
  set(KEYS.diary, list);
}

function deleteDiaryEntry(id) {
  set(KEYS.diary, getDiaryEntries().filter((e) => e.id !== id));
}

// --- Peso ---
function getWeightLog() {
  return get(KEYS.weight, []);
}
function addWeight(kg, dateISO = todayISO()) {
  const list = getWeightLog().filter((w) => w.fecha !== dateISO);
  list.push({ fecha: dateISO, kg });
  list.sort((a, b) => a.fecha.localeCompare(b.fecha));
  set(KEYS.weight, list);
}

// --- Medicación ---
function getMeds() {
  return get(KEYS.meds, []);
}
function saveMeds(list) {
  set(KEYS.meds, list);
}
function getMedLog() {
  return get(KEYS.medLog, []);
}
function logMedTaken(medId, dateISO = todayISO()) {
  const log = getMedLog();
  const key = `${medId}_${dateISO}`;
  if (log.find((l) => l.key === key)) return;
  log.push({ key, medId, fecha: dateISO, hora: new Date().toTimeString().slice(0, 5) });
  set(KEYS.medLog, log);
}
function unlogMedTaken(medId, dateISO = todayISO()) {
  const key = `${medId}_${dateISO}`;
  set(KEYS.medLog, getMedLog().filter((l) => l.key !== key));
}

// --- Citas y analíticas ---
function getAppointments() {
  return get(KEYS.appointments, []).sort((a, b) => a.fecha.localeCompare(b.fecha));
}
function saveAppointment(item) {
  const list = getAppointments();
  if (item.id) {
    const idx = list.findIndex((a) => a.id === item.id);
    if (idx >= 0) list[idx] = item;
    else list.push(item);
  } else {
    item.id = uid();
    list.push(item);
  }
  set(KEYS.appointments, list);
  return item;
}
function deleteAppointment(id) {
  set(KEYS.appointments, getAppointments().filter((a) => a.id !== id));
}

function getLabs() {
  return get(KEYS.labs, []);
}
function addLabResult(entry) {
  const list = getLabs();
  list.push({ id: uid(), fecha: todayISO(), ...entry });
  list.sort((a, b) => a.fecha.localeCompare(b.fecha));
  set(KEYS.labs, list);
}
async function deleteLabResult(id) {
  const list = getLabs();
  const item = list.find((l) => l.id === id);
  set(KEYS.labs, list.filter((l) => l.id !== id));
  if (item && item.documentoId) await deleteLabDocument(item.documentoId);
}

// --- Documentos de analíticas: foto/imagen del informe, cifrada, en su
// propio almacén IndexedDB "labDocs" (NO el "photos" de fotos de comida,
// que usa la Galería). Mismo patrón que savePhoto/getPhotoDataUrl/deletePhoto. ---
async function saveLabDocument(dataUrl) {
  if (!dataUrl) return null;
  const { mime, buf } = CryptoEngine.dataUrlToBytes(dataUrl);
  const enc = await Auth.encryptBytesRaw(buf);
  const id = uid();
  await Db.put("labDocs", {
    id,
    mime,
    iv: enc.iv,
    data: enc.data,
    createdAt: Date.now(),
  });
  return id;
}

async function getLabDocumentDataUrl(id) {
  if (!id) return null;
  const rec = await Db.get("labDocs", id);
  if (!rec) return null;
  const buf = await Auth.decryptBytesRaw(rec.iv, rec.data);
  return CryptoEngine.bytesToDataUrl(buf, rec.mime || "image/jpeg");
}

async function deleteLabDocument(id) {
  if (!id) return;
  await Db.delete("labDocs", id);
}

// --- Ejercicio ---
function getExerciseLog() {
  return get(KEYS.exerciseLog, []);
}
function logExerciseCompleted(rutinaId, dateISO = todayISO()) {
  const log = getExerciseLog();
  log.push({ id: uid(), rutinaId, fecha: dateISO, hora: new Date().toTimeString().slice(0, 5) });
  set(KEYS.exerciseLog, log);
}

// --- Favoritos (recetas/rutinas) ---
function getFavorites() {
  return get(KEYS.favorites, { recetas: [], rutinas: [] });
}
function toggleFavorite(type, id) {
  const fav = getFavorites();
  const list = fav[type] || (fav[type] = []);
  const idx = list.indexOf(id);
  if (idx >= 0) list.splice(idx, 1);
  else list.push(id);
  set(KEYS.favorites, fav);
  return list.includes(id);
}

// --- Tolerancias de alimentos (se recalculan, pero se pueden ajustar a mano) ---
function getTolerances() {
  return get(KEYS.tolerances, {});
}
function setToleranceOverride(alimento, valor) {
  const t = getTolerances();
  t[alimento] = { ...(t[alimento] || {}), manual: valor };
  set(KEYS.tolerances, t);
}

// --- Menú semanal / lista de la compra ---
function getWeekMenu() {
  return get(KEYS.weekMenu, null);
}
function saveWeekMenu(menu) {
  set(KEYS.weekMenu, menu);
}
function getShoppingList() {
  return get(KEYS.shoppingList, null);
}
function saveShoppingList(list) {
  set(KEYS.shoppingList, list);
}

// --- Planificador semanal completo (desayuno/comida/merienda/cena x 7 días) ---
function getWeeklyPlan() {
  return get(KEYS.weeklyPlan, {});
}
function saveWeeklyPlan(plan) {
  set(KEYS.weeklyPlan, plan);
}

// --- Sueño (registro manual; no hay acceso a Apple Health/Google Fit desde una PWA web) ---
function getSleepLog() {
  return get(KEYS.sleep, []);
}
function addSleepEntry(entry, dateISO = todayISO()) {
  const list = getSleepLog().filter((s) => s.fecha !== dateISO);
  list.push({ fecha: dateISO, ...entry });
  list.sort((a, b) => a.fecha.localeCompare(b.fecha));
  set(KEYS.sleep, list);
}

// --- Recetario personal (adaptaciones y valoraciones guardadas como receta propia) ---
function getRecipeBook() {
  return get(KEYS.recipeBook, []);
}
function addPersonalRecipe(entry) {
  const list = getRecipeBook();
  const item = { id: uid(), fecha: todayISO(), ...entry };
  list.unshift(item);
  set(KEYS.recipeBook, list);
  return item;
}
function deletePersonalRecipe(id) {
  set(KEYS.recipeBook, getRecipeBook().filter((r) => r.id !== id));
}

// --- Respuestas del asistente guardadas como favoritas ---
function getAssistantFavorites() {
  return get(KEYS.assistantFavorites, []);
}
function addAssistantFavorite(entry) {
  const list = getAssistantFavorites();
  list.unshift({ id: uid(), fecha: todayISO(), ...entry });
  set(KEYS.assistantFavorites, list);
}
function deleteAssistantFavorite(id) {
  set(KEYS.assistantFavorites, getAssistantFavorites().filter((f) => f.id !== id));
}

// --- Tareas saludables del día ---
function getTasks(dateISO = todayISO()) {
  const all = get(KEYS.tasks, {});
  return all[dateISO] || [];
}
function saveTasks(tasks, dateISO = todayISO()) {
  const all = get(KEYS.tasks, {});
  all[dateISO] = tasks;
  set(KEYS.tasks, all);
}

// --- Preguntas para la próxima consulta ---
function getConsultQuestions() {
  return get(KEYS.consultQuestions, []);
}
function saveConsultQuestions(list) {
  set(KEYS.consultQuestions, list);
}

// --- Ajustes (tema, recordatorios, etc.) ---
function getSettings() {
  return { tema: "auto", recordatorios: true, paleta: "sage", tamanoTexto: "normal", limiteAlmacenamientoMb: 500, privacidadEstrictaOFF: true, ...get(KEYS.settings, {}) };
}
function saveSettings(partial) {
  const next = { ...getSettings(), ...partial };
  set(KEYS.settings, next);
  return next;
}

// --- Copia de seguridad: exportar / importar todo ---
// Incluye también las fotos (descifradas de su almacén propio y vueltas a
// cifrar, junto con el resto, bajo la contraseña de la copia de seguridad),
// para que restaurar en otro dispositivo no deje "huecos" sin imagen.
async function exportBackup() {
  const data = {};
  Object.values(KEYS).forEach((k) => (data[k] = get(k, null)));
  const photoRecords = await Db.getAll("photos");
  const photos = await Promise.all(
    photoRecords.map(async (p) => ({
      id: p.id,
      dateISO: p.dateISO,
      nombre: p.nombre,
      createdAt: p.createdAt,
      dataUrl: await getPhotoDataUrl(p.id),
    }))
  );
  const labDocRecords = await Db.getAll("labDocs");
  const labDocs = await Promise.all(
    labDocRecords.map(async (d) => ({
      id: d.id,
      createdAt: d.createdAt,
      dataUrl: await getLabDocumentDataUrl(d.id),
    }))
  );
  return {
    app: "Mi Equilibrio Crohn",
    version: DB_VERSION,
    exportadoEl: new Date().toISOString(),
    data,
    photos,
    labDocs,
  };
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// Copia de seguridad CIFRADA con una contraseña propia (independiente de la
// de desbloqueo de la app y de Face ID): quien no tenga esta contraseña no
// puede leer el archivo, ni aunque acceda a él. Usa los mismos primitivos
// que el resto de la app (PBKDF2 + AES-GCM), nunca en texto plano.
async function downloadEncryptedBackup(password) {
  if (!password || password.length < 6) throw new Error("Usa una contraseña de al menos 6 caracteres para la copia de seguridad.");
  const payload = await exportBackup();
  const salt = CryptoEngine.randomBytes(16);
  // Mínimo OWASP (2023) para PBKDF2-HMAC-SHA256. Una copia de seguridad ya
  // descargada con menos iteraciones sigue restaurándose sin problema: su
  // propio número de iteraciones viaja guardado en el propio archivo
  // (`kdf.iterations`, leído en importEncryptedBackup).
  const iterations = 600000;
  const kek = await CryptoEngine.pbkdf2DeriveKey(password, salt, iterations);
  const enc = await CryptoEngine.encryptJSON(kek, payload);
  const fileObj = {
    app: "Mi Equilibrio Crohn",
    version: DB_VERSION,
    encrypted: true,
    exportadoEl: new Date().toISOString(),
    kdf: { algoritmo: "PBKDF2-SHA256", salt: CryptoEngine.bufToB64(salt), iterations },
    iv: enc.iv,
    data: enc.data,
  };
  const blob = new Blob([JSON.stringify(fileObj)], { type: "application/json" });
  triggerDownload(blob, `mi-equilibrio-backup-cifrado-${todayISO()}.json`);
  saveSettings({ ultimaCopiaSeguridad: new Date().toISOString() });
}

async function importEncryptedBackup(fileObj, password, { merge = false } = {}) {
  if (!fileObj || !fileObj.encrypted) throw new Error("Este archivo no es una copia de seguridad cifrada de Mi Equilibrio.");
  const salt = new Uint8Array(CryptoEngine.b64ToBuf(fileObj.kdf.salt));
  const kek = await CryptoEngine.pbkdf2DeriveKey(password, salt, fileObj.kdf.iterations || 210000);
  let payload;
  try {
    payload = await CryptoEngine.decryptJSON(kek, fileObj.iv, fileObj.data);
  } catch (e) {
    throw new Error("Contraseña incorrecta, o archivo dañado: no se ha podido descifrar la copia de seguridad.");
  }
  await importBackup(payload, { merge });
  return payload;
}

async function importBackup(payload, { merge = false } = {}) {
  if (!payload || !payload.data) throw new Error("Archivo de copia de seguridad no válido");
  Object.entries(payload.data).forEach(([key, value]) => {
    if (value === null || value === undefined) return;
    if (merge && Array.isArray(value)) {
      const current = get(key, []);
      set(key, [...current, ...value]);
    } else if (merge && typeof value === "object" && !Array.isArray(value)) {
      set(key, { ...get(key, {}), ...value });
    } else {
      set(key, value);
    }
  });
  // Restaura las fotos con el mismo id que tenían, para que las referencias
  // (fotoId) guardadas en comidas/diario sigan apuntando a la imagen correcta.
  for (const p of payload.photos || []) {
    if (!p || !p.dataUrl) continue;
    try {
      const { mime, buf } = CryptoEngine.dataUrlToBytes(p.dataUrl);
      const enc = await Auth.encryptBytesRaw(buf);
      await Db.put("photos", {
        id: p.id,
        dateISO: p.dateISO,
        nombre: p.nombre,
        mime,
        thumbIv: enc.iv,
        thumbData: enc.data,
        sizeBytes: CryptoEngine.binaryByteLength(enc.iv) + CryptoEngine.binaryByteLength(enc.data),
        createdAt: p.createdAt || Date.now(),
      });
    } catch (e) {
      console.warn("No se pudo restaurar una foto de la copia de seguridad", e);
    }
  }
  // Restaura los documentos de analíticas con el mismo id, por la misma razón
  // que las fotos (las entradas de "Citas → Analíticas" guardan ese id).
  for (const d of payload.labDocs || []) {
    if (!d || !d.dataUrl) continue;
    try {
      const { mime, buf } = CryptoEngine.dataUrlToBytes(d.dataUrl);
      const enc = await Auth.encryptBytesRaw(buf);
      await Db.put("labDocs", { id: d.id, mime, iv: enc.iv, data: enc.data, createdAt: d.createdAt || Date.now() });
    } catch (e) {
      console.warn("No se pudo restaurar un documento de analítica de la copia de seguridad", e);
    }
  }
}

async function wipeAllData() {
  await Auth.wipeEverything(); // borra claves, registros y fotos de IndexedDB, y limpia la caché
}

window.Store = {
  KEYS,
  on,
  todayISO,
  uid,
  hydrate,
  clearCache,
  isHydrated,
  migrateLegacyLocalStorage,
  getStorageBreakdown,
  getProfile,
  saveProfile,
  getCheckin,
  saveCheckin,
  getAllCheckins,
  SINTOMA_KEYS,
  getSymptomTimeline,
  addSymptomEntry,
  getCurrentState,
  getAllSymptomTimeline,
  markSymptomEntryApplied,
  getHydration,
  addHydration,
  getDailyMeals,
  saveDailyMeals,
  updateDailyMeal,
  moveDailyMeal,
  addDailyMeal,
  getMealFeedback,
  addMealFeedback,
  getPantry,
  addPantryItem,
  updatePantryItem,
  deletePantryItem,
  consumePantryItems,
  getCycleEntries,
  addCycleEntry,
  getScannedProducts,
  saveScannedProduct,
  clearScannedProductsCache,
  getDiaryEntries,
  addDiaryEntry,
  updateDiaryEntry,
  deleteDiaryEntry,
  getWeightLog,
  addWeight,
  getMeds,
  saveMeds,
  getMedLog,
  logMedTaken,
  unlogMedTaken,
  getAppointments,
  saveAppointment,
  deleteAppointment,
  getLabs,
  addLabResult,
  deleteLabResult,
  saveLabDocument,
  getLabDocumentDataUrl,
  deleteLabDocument,
  getExerciseLog,
  logExerciseCompleted,
  getFavorites,
  toggleFavorite,
  getTolerances,
  setToleranceOverride,
  getWeekMenu,
  saveWeekMenu,
  getShoppingList,
  saveShoppingList,
  getTasks,
  saveTasks,
  getWeeklyPlan,
  saveWeeklyPlan,
  getSleepLog,
  addSleepEntry,
  getRecipeBook,
  addPersonalRecipe,
  deletePersonalRecipe,
  getAssistantFavorites,
  addAssistantFavorite,
  deleteAssistantFavorite,
  getConsultQuestions,
  saveConsultQuestions,
  getSettings,
  saveSettings,
  savePhoto,
  getPhotoDataUrl,
  deletePhoto,
  updatePhotoMeta,
  getPhotoGallery,
  recompressOldPhotos,
  recompressPhoto,
  deleteOldPhotosKeepingData,
  findDuplicatePhotos,
  exportBackup,
  downloadEncryptedBackup,
  importBackup,
  importEncryptedBackup,
  wipeAllData,
};
