// Reconocimiento de alimentos por foto, 100% en el dispositivo: ningún
// servidor propio ni de terceros recibe la foto ni el resultado. Solo
// sugiere una etiqueta genérica (p. ej. "pizza") para rellenar más rápido
// el campo "Nombre del plato" de "Fotografiar mi comida"; nunca cantidad ni
// calorías, y siempre editable a mano.
//
// Modelo: MobileNet v1 (alpha 0.25, 224x224), publicado por Google/
// TensorFlow (licencia Apache 2.0), entrenado sobre ImageNet-1000 (NO es un
// modelo específico de platos cocinados tipo Food-101: reconoce objetos y
// alimentos genéricos, así que para comida casera elaborada puede fallar o
// dar una etiqueta aproximada — es una sugerencia, no un hecho).
//
// La DESCARGA del modelo (~2 MB) es bajo demanda: nunca automática, solo
// cuando el usuario pulsa "Activar" de forma explícita. Una vez descargado,
// se cifra (mismo esquema AES-GCM que el resto de la app) y se guarda en el
// almacén IndexedDB "models"; en usos posteriores se carga desde ahí, sin
// red. El motor TensorFlow.js (js/vendor/tfjs.min.js) y la lista de
// etiquetas (js/vendor/mobilenet-labels.js) están vendorizados localmente
// (no se cargan desde ningún CDN): se inyectan bajo demanda la primera vez
// que hace falta, para no afectar a quien no use esta función opcional.
const AiFood = (() => {
  const MODEL_ID = "food-reco-v1";
  const MODEL_BASE_URL = "https://storage.googleapis.com/tfjs-models/tfjs/mobilenet_v1_0.25_224/";
  const MODEL_JSON_URL = MODEL_BASE_URL + "model.json";

  let cachedModel = null;
  let tfjsLoadPromise = null;
  let labelsLoadPromise = null;

  function loadScriptOnce(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error(`No se pudo cargar ${src}.`));
      document.head.appendChild(s);
    });
  }

  function ensureTfjs() {
    if (window.tf) return Promise.resolve();
    if (!tfjsLoadPromise) tfjsLoadPromise = loadScriptOnce("js/vendor/tfjs.min.js");
    return tfjsLoadPromise;
  }

  function ensureLabels() {
    if (window.MOBILENET_LABELS) return Promise.resolve();
    if (!labelsLoadPromise) labelsLoadPromise = loadScriptOnce("js/vendor/mobilenet-labels.js");
    return labelsLoadPromise;
  }

  function concatBuffers(buffers) {
    const total = buffers.reduce((n, b) => n + b.byteLength, 0);
    const out = new Uint8Array(total);
    let offset = 0;
    for (const b of buffers) {
      out.set(new Uint8Array(b), offset);
      offset += b.byteLength;
    }
    return out.buffer;
  }

  async function isModelDownloaded() {
    const rec = await Db.get("models", MODEL_ID);
    return !!rec;
  }

  // Descarga el modelo público (bajo demanda, nunca automática: la
  // confirmación con el usuario la hace quien llama a esta función),
  // calcula su huella de integridad y lo guarda cifrado. onProgress(0..1)
  // es opcional, para mostrar una barra de progreso.
  async function downloadModel(onProgress) {
    if (!navigator.onLine) throw new Error("Necesitas conexión a internet para activar esto la primera vez (solo esta vez; luego funciona sin conexión).");
    const res = await fetch(MODEL_JSON_URL);
    if (!res.ok) throw new Error("No se pudo descargar el modelo (inténtalo con mejor conexión).");
    const modelJson = await res.json();
    const manifest = modelJson.weightsManifest || [];
    const totalSteps = manifest.reduce((n, g) => n + g.paths.length, 0) + 1;
    let done = 1;
    if (onProgress) onProgress(done / totalSteps);

    let weightSpecs = [];
    const buffers = [];
    for (const group of manifest) {
      weightSpecs = weightSpecs.concat(group.weights);
      for (const path of group.paths) {
        const shardRes = await fetch(MODEL_BASE_URL + path);
        if (!shardRes.ok) throw new Error("Descarga incompleta del modelo; inténtalo de nuevo.");
        buffers.push(await shardRes.arrayBuffer());
        done++;
        if (onProgress) onProgress(done / totalSteps);
      }
    }
    const weightData = concatBuffers(buffers);
    const hash = await CryptoEngine.sha256Hex(weightData);
    const payload = {
      modelTopology: modelJson.modelTopology,
      weightSpecs,
      weightDataB64: CryptoEngine.bufToB64(weightData),
    };
    const enc = await Auth.encryptRecord(payload);
    await Db.put("models", {
      id: MODEL_ID,
      label: "Clasificador genérico de alimentos (MobileNet, local)",
      sizeBytes: weightData.byteLength,
      hash,
      downloadedAt: Date.now(),
      iv: enc.iv,
      data: enc.data,
    });
    cachedModel = null;
  }

  async function loadModel() {
    if (cachedModel) return cachedModel;
    const rec = await Db.get("models", MODEL_ID);
    if (!rec) throw new Error("El reconocimiento de alimentos no está activado todavía.");
    const payload = await Auth.decryptRecord(rec.iv, rec.data);
    const weightData = CryptoEngine.b64ToBuf(payload.weightDataB64);
    const hash = await CryptoEngine.sha256Hex(weightData);
    if (hash !== rec.hash) throw new Error("El modelo guardado parece dañado; desactívalo y actívalo de nuevo.");
    await ensureTfjs();
    await ensureLabels();
    cachedModel = await tf.loadLayersModel(tf.io.fromMemory(payload.modelTopology, payload.weightSpecs, weightData));
    return cachedModel;
  }

  function runInference(model, imgEl) {
    return tf.tidy(() => {
      const input = tf.browser
        .fromPixels(imgEl)
        .resizeBilinear([224, 224])
        .toFloat()
        .sub(127.5)
        .div(127.5)
        .expandDims(0);
      const output = model.predict(input);
      const scores = Array.from(output.dataSync());
      return scores
        .map((score, i) => ({ score, i }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 3)
        .map(({ score, i }) => ({ label: (window.MOBILENET_LABELS && MOBILENET_LABELS[i]) || `clase ${i}`, score }));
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
  async function predict(imgEl, { timeoutMs = 6000 } = {}) {
    try {
      const model = await withTimeout(loadModel(), timeoutMs);
      return await withTimeout(Promise.resolve(runInference(model, imgEl)), timeoutMs);
    } catch (e) {
      console.warn("Reconocimiento de alimentos no disponible:", e.message);
      return null;
    }
  }

  async function deleteModel() {
    await Db.delete("models", MODEL_ID);
    cachedModel = null;
  }

  return { isModelDownloaded, downloadModel, predict, deleteModel };
})();

window.AiFood = AiFood;
