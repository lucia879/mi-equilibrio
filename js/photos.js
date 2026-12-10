// Ayuda de UI para mostrar fotos cifradas sin bloquear el renderizado: las
// vistas pintan un marcador `data-photo-id="<id>"` y este módulo, llamado
// después de cada render (ver router.js y ui.js openModal), descifra cada
// foto en segundo plano y la coloca. Las URL descifradas se guardan en
// memoria solo mientras la app está desbloqueada; se olvidan al bloquear.
const Photos = (() => {
  const urlCache = new Map(); // id -> data URL (sesión actual, en memoria)

  async function getUrl(id) {
    if (!id) return null;
    if (urlCache.has(id)) return urlCache.get(id);
    try {
      const url = await Store.getPhotoDataUrl(id);
      if (url) urlCache.set(id, url);
      return url;
    } catch (e) {
      console.warn("No se pudo descifrar la foto", id, e);
      return null;
    }
  }

  async function loadOne(el) {
    const id = el.dataset.photoId;
    const url = await getUrl(id);
    if (!url) return;
    if (el.tagName === "IMG") el.src = url;
    else el.style.backgroundImage = `url("${url}")`;
  }

  // Hallazgo real de rendimiento (auditoría externa, dic. 2026): a pesar
  // del nombre y el comentario de este archivo, hydrate() descifraba SIEMPRE
  // todas las fotos marcadas de golpe (Promise.all sobre TODOS los
  // elementos), nunca solo las visibles — con una Galería de varios años
  // (miles de fotos) esto descifraba miles de imágenes completas a la vez
  // al abrir la pantalla, con el consiguiente uso de memoria y espera.
  // Corregido: con pocos marcadores (el caso normal — una tarjeta del
  // panel, un modal con una foto, el diario de un día) se sigue cargando
  // todo de inmediato, sin ningún cambio de comportamiento. Con muchos
  // (la Galería completa), se usa IntersectionObserver para descifrar solo
  // las que entran en pantalla (con margen de antelación para que no se
  // note al hacer scroll), y se deja de observar cada una en cuanto se
  // carga una vez.
  const LAZY_THRESHOLD = 40;
  async function hydrate(root) {
    if (!root || !root.querySelectorAll) return;
    const els = Array.from(root.querySelectorAll("[data-photo-id]"));
    if (els.length <= LAZY_THRESHOLD || !("IntersectionObserver" in window)) {
      await Promise.all(els.map(loadOne));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          observer.unobserve(entry.target);
          loadOne(entry.target);
        }
      },
      { rootMargin: "600px 0px", threshold: 0.01 }
    );
    els.forEach((el) => observer.observe(el));
  }

  function clearCache() {
    urlCache.clear();
  }

  return { getUrl, hydrate, clearCache };
})();

window.Photos = Photos;
