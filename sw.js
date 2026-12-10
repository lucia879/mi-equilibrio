const CACHE_VERSION = "mec-v18";
const PRECACHE_URLS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/styles.css",
  "./js/version.js",
  "./js/db.js",
  "./js/crypto.js",
  "./js/auth.js",
  "./js/storage.js",
  "./js/photos.js",
  "./js/ai-food.js",
  "./js/ui.js",
  "./js/router.js",
  "./js/views/lock.js",
  "./js/views/privacidad.js",
  "./js/views/almacenamiento.js",
  "./js/views/galeria.js",
  "./js/app.js",
  "./js/data/recipes.js",
  "./js/data/exercises.js",
  "./js/data/wellness.js",
  "./js/data/medicalRefs.js",
  "./js/data/nutritionDB.js",
  "./js/nutrition.js",
  "./js/daily-analysis.js",
  "./js/views/miDia.js",
  "./js/views/alimentacion.js",
  "./js/views/ejercicio.js",
  "./js/views/diario.js",
  "./js/views/perfil.js",
  "./js/views/asistente.js",
  "./js/views/medicacion.js",
  "./js/views/seguridad.js",
  "./js/views/rescate.js",
  "./js/views/pantry.js",
  "./js/views/planificador.js",
  "./js/views/registrar.js",
  "./js/views/informes.js",
  "./js/charts.js",
  "./js/pdf.js",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png",
  "./icons/icon-maskable-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) =>
      Promise.all(
        PRECACHE_URLS.map((url) =>
          fetch(url, { cache: "reload" })
            .then((res) => cache.put(url, res))
            .catch(() => {
              /* ignore missing optional files during early development */
            })
        )
      )
    )
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((key) => key !== CACHE_VERSION).map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

// Las descargas de "models/..." (modelo de reconocimiento de alimentos,
// paquete de idioma de OCR) son grandes (hasta ~31MB) y la app ya las
// guarda cifradas por su cuenta en IndexedDB tras descargarlas una vez; no
// se vuelven a pedir por red después. Cachearlas aquí también, sin cifrar,
// sería una copia duplicada e innecesaria en Cache Storage. Se excluyen de
// este cacheo genérico (si alguna vez hiciera falta volver a descargarlas,
// simplemente iría a la red, como la primera vez).
function isModelAsset(req) {
  return new URL(req.url).pathname.includes("/models/");
}

// --- Paquete de idioma de OCR, servido sin URL blob: ---
// Tesseract.js construye la URL de descarga como "<langPath>/<idioma>.traineddata",
// algo incompatible con una URL blob: (no se le puede añadir una ruta por
// detrás: es un identificador opaco, no una ruta real) — causa real,
// confirmada leyendo el propio código de Tesseract.js, de que el OCR no
// podía cargar nunca el paquete de idioma (ver LIMITACIONES.md). La app ya
// descarga y descifra ese paquete por su cuenta (IndexedDB, cifrado); en
// vez de dárselo a Tesseract como blob, se lo manda a ESTE Service Worker
// (los bytes ya descifrados, nunca el paquete sin usar) y este responde a
// una URL REAL de este mismo origen con esos bytes directamente — sin
// tocar la red ni ningún servicio externo, cumpliendo "recursos locales
// compatibles, sin servicios externos". Los bytes solo viven en memoria de
// este Service Worker (nunca en Cache Storage ni en disco) y se pierden en
// cuanto el Service Worker se reinicia, algo normal: si pasa a mitad de un
// reconocimiento, la app ya reintenta una vez con un worker nuevo (ver
// js/ocr.js → resetWorker/recognize), que vuelve a mandar los bytes.
const OCR_LANG_SCOPE_PATH = "__ocr_lang__";
const ocrLangData = new Map();

function isOcrLangRequest(url) {
  return url.pathname.includes("/" + OCR_LANG_SCOPE_PATH + "/");
}

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data) return;
  if (data.type === "mieq-clear-ocr-lang") {
    ocrLangData.clear(); // borrado integral (Mi perfil → Privacidad → Borrar todo): nada propio debe quedar, aunque esto no sea un dato personal
    return;
  }
  if (data.type !== "mieq-ocr-lang-data") return;
  const port = event.ports && event.ports[0];
  try {
    ocrLangData.set(data.lang, data.buffer);
    if (port) port.postMessage({ ok: true });
  } catch (e) {
    if (port) port.postMessage({ ok: false, error: String(e) });
  }
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (isOcrLangRequest(url)) {
    const lang = url.pathname.split("/" + OCR_LANG_SCOPE_PATH + "/")[1].replace(/\.traineddata(\.gz)?$/, "");
    const buf = ocrLangData.get(lang);
    event.respondWith(
      buf
        ? new Response(buf, { headers: { "Content-Type": "application/octet-stream", "Content-Length": String(buf.byteLength) } })
        : new Response("No cargado todavía", { status: 404 })
    );
    return;
  }
  if (isModelAsset(req)) return; // sin interceptar: va directo a la red, sin pasar por caches.match/put

  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res && res.status === 200 && res.type === "basic") {
            const copy = res.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
