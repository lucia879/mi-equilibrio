// OCR local de documentos de analíticas (foto o PDF), 100% en el dispositivo:
// ningún documento ni texto reconocido sale nunca de aquí. Usa Tesseract.js
// (motor Tesseract compilado a WebAssembly) con el paquete de idioma español
// "fast" (más ligero que el "best", igual de válido para texto impreso de
// una analítica). Solo intenta EXTRAER sugerencias (parámetro, valor, unidad,
// fecha) mediante expresiones regulares sobre el texto ya reconocido: nunca
// inventa un valor que no esté literalmente en el texto, y todo lo propuesto
// se muestra como sugerencia editable, nunca se guarda solo.
//
// Igual que el reconocimiento de alimentos (js/ai-food.js): el motor
// (Tesseract.js + núcleo WASM, js/vendor/tesseract/) se vendoriza localmente
// y se carga bajo demanda la primera vez que se usa el OCR (nunca en el
// arranque de la app); el paquete de idioma español (~2.2MB) se descarga
// explícitamente, cifrado y con verificación de integridad igual que el
// modelo de alimentos, y puede borrarse para recuperar espacio sin perder
// ningún documento ya guardado (solo se pierde la posibilidad de volver a
// reconocer texto hasta descargarlo otra vez).
const Ocr = (() => {
  const LANGDATA_ID = "ocr-tessdata-spa";
  const LANGDATA_URL = "models/spa.traineddata";
  // SHA-256 calculado sobre la copia de este archivo que lleva este
  // repositorio, cotejado contra el repositorio oficial
  // tesseract-ocr/tessdata_fast (rama main): mismo tamaño exacto en bytes
  // (2.294.433) y mismo git blob SHA-1 publicado por GitHub para ese
  // archivo en el momento de esta comprobación (9-dic-2026). No ha sido
  // posible descargar el archivo original en este entorno para comparar
  // byte a byte el SHA-256 (ver INFORME_SEGURIDAD_AMPLIADO); el tamaño y
  // el blob SHA-1 coincidentes son una verificación independiente fuerte,
  // aunque no absoluta. Como en el modelo de alimentos, esto protege sobre
  // todo frente a una alteración posterior del archivo YA en este
  // repositorio/GitHub Pages, no solo frente a corrupción accidental.
  const EXPECTED_SHA256 = "6f2e04d02774a18f01bed44b1111f2cd7f3ba7ac9dc4373cd3f898a40ea6b464";
  const TESSERACT_JS_URL = "./vendor/tesseract/tesseract.esm.min.js"; // relativo a este archivo (js/ocr.js), vía import()
  // Tesseract.js crea su Worker con estas rutas resueltas contra la página (document.baseURI),
  // no contra este archivo, así que aquí sí hace falta el prefijo "js/" completo.
  const WORKER_URL = "js/vendor/tesseract/worker.min.js";
  const CORE_URL = "js/vendor/tesseract/tesseract-core-simd-lstm.js";

  let tesseractModule = null;
  let cachedWorker = null;
  let workerReadyPromise = null;
  let activeLangBlobUrl = null;

  async function ensureTesseract() {
    if (tesseractModule) return tesseractModule;
    const mod = await import(TESSERACT_JS_URL);
    tesseractModule = mod.default || mod; // el bundle ESM solo expone "default" (createWorker, etc. van dentro)
    return tesseractModule;
  }

  async function isAvailable() {
    const rec = await Db.get("models", LANGDATA_ID);
    return !!rec;
  }

  // Descarga el paquete de idioma español (bajo demanda, nunca automática).
  async function downloadModel(onProgress) {
    if (!navigator.onLine) throw new Error("Necesitas conexión a internet para activar esto la primera vez (solo esta vez; luego funciona sin conexión).");
    const res = await fetch(LANGDATA_URL);
    if (!res.ok) throw new Error("No se pudo descargar el paquete de idioma (inténtalo con mejor conexión).");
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
    const bytes = new Uint8Array(received);
    let offset = 0;
    for (const c of chunks) { bytes.set(c, offset); offset += c.byteLength; }
    const hash = await CryptoEngine.sha256Hex(bytes.buffer);
    if (hash !== EXPECTED_SHA256) {
      throw new Error("El archivo descargado no coincide con el paquete verificado (hash distinto). Por seguridad, no se ha instalado. Prueba de nuevo más tarde o avisa de esto.");
    }
    const enc = await Auth.encryptBytesRaw(bytes.buffer);
    await Db.put("models", {
      id: LANGDATA_ID,
      label: "Reconocimiento de texto en español (OCR, local)",
      sizeBytes: bytes.byteLength,
      hash,
      downloadedAt: Date.now(),
      iv: enc.iv,
      data: enc.data,
    });
  }

  async function deleteModel() {
    await Db.delete("models", LANGDATA_ID);
    await resetWorker();
  }

  async function getLangBlobUrl() {
    const rec = await Db.get("models", LANGDATA_ID);
    if (!rec) throw new Error("El reconocimiento de texto no está activado todavía.");
    const buf = await Auth.decryptBytesRaw(rec.iv, rec.data);
    const hash = await CryptoEngine.sha256Hex(buf);
    if (hash !== rec.hash) throw new Error("El paquete de idioma guardado parece dañado; desactívalo y actívalo de nuevo.");
    const blob = new Blob([buf], { type: "application/octet-stream" });
    return URL.createObjectURL(blob);
  }

  async function ensureWorker() {
    if (cachedWorker) return cachedWorker;
    if (!workerReadyPromise) {
      workerReadyPromise = (async () => {
        const mod = await ensureTesseract();
        const langBlobUrl = await getLangBlobUrl();
        const worker = await mod.createWorker("spa", 1, {
          workerPath: WORKER_URL,
          corePath: CORE_URL,
          langPath: langBlobUrl,
          workerBlobURL: false, // evita el patrón Worker(Blob) y así no hace falta tocar la CSP
          cacheMethod: "none", // esta app ya gestiona su propio almacenamiento cifrado; que Tesseract no cree el suyo
          logger: () => {},
        });
        // Antes se revocaba el blob URL justo aquí, nada más crear el
        // worker. Fallo real (auditoría externa, dic. 2026, "TypeError:
        // Failed to fetch"): Tesseract.js carga el paquete de idioma desde
        // su propio hilo de Worker, y esa carga puede no haber terminado
        // de verdad en el instante exacto en que esta promesa se resuelve
        // (o puede reintentarse/recargarse más adelante); revocar el blob
        // demasiado pronto lo deja inválido para esa carga. Ahora se
        // conserva en `activeLangBlobUrl` mientras el worker esté vivo, y
        // solo se revoca al borrar el modelo o reemplazar el worker (ver
        // deleteModel), nunca mientras pueda seguir haciendo falta.
        activeLangBlobUrl = langBlobUrl;
        cachedWorker = worker;
        return worker;
      })();
    }
    return workerReadyPromise;
  }

  // --- Carga de la imagen de entrada: foto directa, o primera página de un PDF ---

  function isPdf(file) {
    return file && (file.type === "application/pdf" || /\.pdf$/i.test(file.name || ""));
  }

  // Devuelve un dataURL de imagen a partir de una foto o de la primera
  // página de un PDF (renderizada con pdf.js, nunca con un visor externo).
  async function fileToImageDataUrl(file) {
    if (!isPdf(file)) {
      return await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
    }
    const { dataUrl } = await PdfReader.renderFirstPageToDataUrl(file);
    return dataUrl;
  }

  // --- Reconocimiento + extracción de sugerencias (nunca inventa nada) ---
  // La extracción de parámetro/valor/unidad vive en js/lab-extractor.js
  // (sin dependencias de Tesseract/Worker), para poder probarse con
  // pruebas automatizadas simples; ver tests/lab-extractor.test.js.

  function withTimeout(promise, ms) {
    return Promise.race([
      promise,
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms)),
    ]);
  }

  // Descarta el worker actual (si lo hay) para que la próxima llamada cree
  // uno nuevo desde cero. Se usa tras un fallo de reconocimiento: un
  // worker de Tesseract que ha fallado una vez (por ejemplo, por quedarse
  // sin memoria WASM a mitad de un reconocimiento) no es de fiar para los
  // siguientes intentos.
  async function resetWorker() {
    if (cachedWorker) {
      try { await cachedWorker.terminate(); } catch (e) { /* ya podía estar roto */ }
    }
    cachedWorker = null;
    workerReadyPromise = null;
    if (activeLangBlobUrl) { try { URL.revokeObjectURL(activeLangBlobUrl); } catch (e) { /* no crítico */ } activeLangBlobUrl = null; }
  }

  // file: objeto File (de un <input type="file">), foto o PDF.
  // Devuelve { text, candidates, dateGuess } o lanza un error legible.
  // Un único reintento automático con un worker NUEVO si el primer intento
  // falla (timeout o error del worker): cubre el caso típico de un worker
  // que ha quedado en mal estado tras un fallo puntual, sin reintentar
  // indefinidamente ni ocultar un fallo persistente real.
  async function recognize(file, { timeoutMs = 60000 } = {}) {
    const imageDataUrl = await fileToImageDataUrl(file);
    let lastError;
    for (let intento = 1; intento <= 2; intento++) {
      try {
        const worker = await withTimeout(ensureWorker(), timeoutMs);
        const { data } = await withTimeout(worker.recognize(imageDataUrl), timeoutMs);
        const { candidates, dateGuess } = LabExtractor.extractCandidates(data.text || "");
        return { text: data.text || "", candidates, dateGuess };
      } catch (e) {
        lastError = e;
        await resetWorker();
      }
    }
    throw new Error(
      (lastError && lastError.message === "timeout"
        ? "El reconocimiento de texto ha tardado demasiado."
        : "No se ha podido reconocer el texto de esta imagen/documento.") +
        " Puedes rellenar los valores a mano."
    );
  }

  return { isAvailable, downloadModel, deleteModel, recognize, isPdf };
})();

window.Ocr = Ocr;
