const CACHE_VERSION = "mec-v14";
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

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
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
