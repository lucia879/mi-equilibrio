// Reconocimiento de alimentos por foto, 100% en el dispositivo: ningún
// servidor propio ni de terceros recibe la foto ni el resultado. Solo
// sugiere una etiqueta (p. ej. "Paella") para rellenar más rápido el campo
// "Nombre del plato" de "Fotografiar mi comida"; nunca cantidad ni
// calorías, y siempre editable a mano.
//
// Modelo: "aiy/vision/classifier/food_V1" de Google (TensorFlow Lite,
// cuantizado uint8, MobileNet V1, entrada 192x192, ~2.023 platos de
// comida + una clase de fondo), licencia Apache 2.0. Redistribuido sin
// modificar (ver models/LICENSE-aiy-food-v1.txt y
// models/NOTICE-aiy-food-v1.txt, con el hash de integridad). Comparado en
// esta revisión contra el modelo anterior (MobileNet genérico de
// ImageNet, sin clases de comida específicas): en platos caseros reales
// de prueba, el anterior devolvía con frecuencia objetos sin relación
// ("escudo", "reloj de pared") mientras este reconoce el plato correcto o
// al menos otro plato de la misma familia. Limitación documentada por el
// propio autor: el dataset está sesgado hacia comida norteamericana y
// asume una foto con el plato bien encuadrado; 22 de las 2023 etiquetas
// no tienen nombre resuelto en el archivo original y se muestran como
// "Plato no identificado".
//
// La DESCARGA del modelo (~31 MB: ~20 MB el modelo + ~11 MB el motor de
// inferencia LiteRT.js) es bajo demanda: nunca automática, solo cuando el
// usuario pulsa "Activar" de forma explícita. Una vez descargada, se
// cifra (mismo esquema AES-GCM que el resto de la app) y se guarda en el
// almacén IndexedDB "models"; en usos posteriores se carga desde ahí, sin
// red. El motor LiteRT.js (js/vendor/litert/), las etiquetas en inglés
// (js/vendor/food-v2-labels.js) y su traducción al español mediante
// diccionario local (js/vendor/food-v2-labels-es.js, sin API externa)
// están vendorizados localmente (no se cargan desde ningún CDN): se
// inyectan bajo demanda la primera vez que hace falta, para no afectar a
// quien no use esta función opcional.
const AiFood = (() => {
  const MODEL_ID = "food-reco-v2-aiy";
  const OLD_MODEL_IDS = ["food-reco-v1"]; // modelo anterior (MobileNet genérico): se borra si quedaba descargado
  const MODEL_URL = "models/aiy-food-v1.tflite";
  // SHA-256 obtenido en su día de una copia pública independiente del
  // modelo original de Google (ver models/NOTICE-aiy-food-v1.txt,
  // "Provenance of this copy"), NO calculado sobre este propio archivo
  // servido por GitHub Pages. Al descargar, se compara contra ESTE valor
  // fijo (no solo se guarda el hash del fichero recién bajado): así, si
  // alguna vez el archivo de este repositorio quedara alterado (cuenta de
  // GitHub comprometida, error de publicación...), la descarga se
  // rechazaría en vez de instalar silenciosamente un modelo distinto al
  // verificado. Limitación honesta: sigue siendo una verificación "a
  // ciegas" frente a quien controle AMBOS extremos (este código fuente Y
  // el archivo servido); no protege si el atacante cambia también esta
  // constante. Ver INFORME_SEGURIDAD_AMPLIADO para el detalle completo.
  const EXPECTED_SHA256 = "03dd6d9129501f97be00775d9e17b5d9ad13be730149352adb8f4ca953b7a650";
  const LITERT_JS_URL = "./vendor/litert/litertjs-core.js"; // relativo a este propio archivo (js/ai-food.js), no a la página
  const LITERT_WASM_URL = "js/vendor/litert/litert_wasm_internal.js";
  const INPUT_SIZE = 192;
  // Parámetros de cuantización fijos de este modelo exacto (ver NOTICE-aiy-food-v1.txt):
  // entrada uint8 con escala 0.0078125 y punto cero 128 (mapea a app. [-1,1]);
  // salida (softmax) uint8 con escala 0.00390625 y punto cero 0 (mapea a [0,1]).
  const OUTPUT_SCALE = 0.00390625;

  let litertModule = null;
  let litertReadyPromise = null;
  let cachedCompiledModel = null;
  let labelsLoadPromise = null;

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error("No se pudieron cargar las etiquetas del modelo."));
      document.head.appendChild(s);
    });
  }

  // Las etiquetas en español (js/vendor/food-v2-labels-es.js) son una
  // traducción local mediante diccionario fijo (ver dentro del propio
  // archivo); si una etiqueta no tiene traducción confiable queda como
  // cadena vacía y se usa el nombre original en inglés, nunca inventado.
  function ensureLabels() {
    if (window.FOOD_V2_LABELS) return Promise.resolve();
    if (!labelsLoadPromise) {
      labelsLoadPromise = Promise.all([
        loadScript("js/vendor/food-v2-labels.js"),
        loadScript("js/vendor/food-v2-labels-es.js"),
      ]);
    }
    return labelsLoadPromise;
  }

  async function ensureLiteRt() {
    if (litertModule) return litertModule;
    if (!litertReadyPromise) {
      litertReadyPromise = (async () => {
        const mod = await import(LITERT_JS_URL);
        await mod.loadLiteRt(LITERT_WASM_URL);
        litertModule = mod;
        return mod;
      })();
    }
    return litertReadyPromise;
  }

  async function isModelDownloaded() {
    await migrateOldModel();
    const rec = await Db.get("models", MODEL_ID);
    return !!rec;
  }

  async function migrateOldModel() {
    for (const id of OLD_MODEL_IDS) {
      const old = await Db.get("models", id);
      if (old) await Db.delete("models", id);
    }
  }

  // Descarga el modelo (bajo demanda, nunca automática: la confirmación
  // con el usuario la hace quien llama a esta función), calcula su huella
  // de integridad y lo guarda cifrado. onProgress(0..1) es opcional.
  async function downloadModel(onProgress) {
    if (!navigator.onLine) throw new Error("Necesitas conexión a internet para activar esto la primera vez (solo esta vez; luego funciona sin conexión).");
    await migrateOldModel();
    const res = await fetch(MODEL_URL);
    if (!res.ok) throw new Error("No se pudo descargar el modelo (inténtalo con mejor conexión).");
    const total = Number(res.headers.get("Content-Length")) || 0;
    const reader = res.body.getReader();
    const chunks = [];
    let received = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.byteLength;
      if (onProgress && total) onProgress(received / total);
    }
    const modelBytes = concatChunks(chunks, received);
    const hash = await CryptoEngine.sha256Hex(modelBytes.buffer);
    if (hash !== EXPECTED_SHA256) {
      throw new Error("El archivo descargado no coincide con el modelo verificado (hash distinto). Por seguridad, no se ha instalado. Prueba de nuevo más tarde o avisa de esto.");
    }
    const enc = await Auth.encryptBytesRaw(modelBytes.buffer);
    await Db.put("models", {
      id: MODEL_ID,
      label: "Clasificador de platos de comida (Google AIY, local)",
      sizeBytes: modelBytes.byteLength,
      hash,
      downloadedAt: Date.now(),
      iv: enc.iv,
      data: enc.data,
    });
    cachedCompiledModel = null;
  }

  function concatChunks(chunks, total) {
    const out = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) {
      out.set(c, offset);
      offset += c.byteLength;
    }
    return out;
  }

  async function loadModel() {
    if (cachedCompiledModel) return cachedCompiledModel;
    const rec = await Db.get("models", MODEL_ID);
    if (!rec) throw new Error("El reconocimiento de alimentos no está activado todavía.");
    const buf = await Auth.decryptBytesRaw(rec.iv, rec.data);
    const bytes = new Uint8Array(buf);
    const hash = await CryptoEngine.sha256Hex(buf);
    if (hash !== rec.hash) throw new Error("El modelo guardado parece dañado; desactívalo y actívalo de nuevo.");
    await ensureLabels();
    const mod = await ensureLiteRt();
    cachedCompiledModel = await mod.loadAndCompile(bytes, { accelerator: "wasm" });
    return cachedCompiledModel;
  }

  function imageToInputTensor(mod, imgEl, rect) {
    const canvas = document.createElement("canvas");
    canvas.width = INPUT_SIZE;
    canvas.height = INPUT_SIZE;
    const ctx = canvas.getContext("2d");
    if (rect) ctx.drawImage(imgEl, rect.x, rect.y, rect.w, rect.h, 0, 0, INPUT_SIZE, INPUT_SIZE);
    else ctx.drawImage(imgEl, 0, 0, INPUT_SIZE, INPUT_SIZE);
    const { data } = ctx.getImageData(0, 0, INPUT_SIZE, INPUT_SIZE); // RGBA
    const rgb = new Uint8Array(INPUT_SIZE * INPUT_SIZE * 3);
    for (let i = 0, j = 0; i < data.length; i += 4, j += 3) {
      rgb[j] = data[i];
      rgb[j + 1] = data[i + 1];
      rgb[j + 2] = data[i + 2];
    }
    return new mod.Tensor(rgb, [1, INPUT_SIZE, INPUT_SIZE, 3], "uint8");
  }

  async function runInference(mod, model, imgEl, rect) {
    const input = imageToInputTensor(mod, imgEl, rect);
    let outputs;
    try {
      outputs = await model.run(input);
    } finally {
      input.delete();
    }
    const output = Array.isArray(outputs) ? outputs[0] : outputs;
    const raw = await output.data();
    output.delete();
    const labels = window.FOOD_V2_LABELS || [];
    const labelsEs = window.FOOD_V2_LABELS_ES || [];
    const scored = Array.from(raw, (v, i) => ({ i, score: v * OUTPUT_SCALE }));
    scored.sort((a, b) => b.score - a.score);
    return scored
      .filter((s) => s.i !== 0) // clase 0 = fondo/sin plato, no es una sugerencia útil
      .slice(0, 3)
      .map(({ i, score }) => {
        const original = labels[i] || `plato ${i}`;
        const es = labelsEs[i];
        const label = es || original;
        return es && es !== original
          ? { label, score, labelOriginal: original }
          : { label, score };
      });
  }

  function withTimeout(promise, ms) {
    return Promise.race([
      promise,
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms)),
    ]);
  }

  // Devuelve hasta 3 sugerencias {label, score} o null si algo falla/tarda
  // demasiado (sin romper el formulario manual, que sigue funcionando
  // igual). imgEl debe ser un <img> ya cargado (naturalWidth/Height > 0).
  async function predict(imgEl, { timeoutMs = 10000 } = {}) {
    try {
      const model = await withTimeout(loadModel(), timeoutMs);
      const mod = await ensureLiteRt();
      return await withTimeout(runInference(mod, model, imgEl), timeoutMs);
    } catch (e) {
      console.warn("Reconocimiento de alimentos no disponible:", e.message);
      return null;
    }
  }

  async function deleteModel() {
    await Db.delete("models", MODEL_ID);
    await migrateOldModel();
    cachedCompiledModel = null;
  }

  // Aproximación real a "reconocer varios alimentos en una fotografía"
  // (punto 1 de la revisión de dic. 2026): el modelo sigue siendo un
  // clasificador de una sola etiqueta por imagen (MobileNet V1, no hay
  // detección de objetos), así que no puede delimitar cada alimento por
  // separado. Como aproximación honesta (ventana deslizante clásica, sin
  // descargar ningún modelo nuevo), se clasifica también la imagen
  // completa y 4 cuadrantes solapados del 60% del ancho/alto, y se
  // combinan las etiquetas distintas que aparezcan (quedándose con la
  // puntuación más alta de cada una). En un plato con, p. ej., arroz,
  // pollo y ensalada, esto puede sugerir más de un plato/ingrediente en
  // vez de solo el que domina visualmente; sigue sin ser una detección de
  // objetos real y puede fallar o repetir el mismo plato en varias
  // regiones. Limitación documentada en el informe de cierre.
  async function predictRegions(imgEl, { timeoutMs = 10000 } = {}) {
    try {
      const model = await withTimeout(loadModel(), timeoutMs);
      const mod = await ensureLiteRt();
      const w = imgEl.naturalWidth || imgEl.width;
      const h = imgEl.naturalHeight || imgEl.height;
      const rw = w * 0.6;
      const rh = h * 0.6;
      const regions = [
        null,
        { x: 0, y: 0, w: rw, h: rh },
        { x: w - rw, y: 0, w: rw, h: rh },
        { x: 0, y: h - rh, w: rw, h: rh },
        { x: w - rw, y: h - rh, w: rw, h: rh },
      ];
      const best = new Map(); // etiqueta -> mejor sugerencia encontrada
      for (const rect of regions) {
        const top = await withTimeout(runInference(mod, model, imgEl, rect), timeoutMs);
        for (const t of top) {
          const prev = best.get(t.label);
          if (!prev || t.score > prev.score) best.set(t.label, t);
        }
      }
      return Array.from(best.values()).sort((a, b) => b.score - a.score).slice(0, 5);
    } catch (e) {
      console.warn("Reconocimiento de alimentos (regiones) no disponible:", e.message);
      return null;
    }
  }

  return { isModelDownloaded, downloadModel, predict, predictRegions, deleteModel };
})();

window.AiFood = AiFood;
