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

  async function hydrate(root) {
    if (!root || !root.querySelectorAll) return;
    const els = Array.from(root.querySelectorAll("[data-photo-id]"));
    await Promise.all(
      els.map(async (el) => {
        const id = el.dataset.photoId;
        const url = await getUrl(id);
        if (!url) return;
        if (el.tagName === "IMG") el.src = url;
        else el.style.backgroundImage = `url("${url}")`;
      })
    );
  }

  function clearCache() {
    urlCache.clear();
  }

  return { getUrl, hydrate, clearCache };
})();

window.Photos = Photos;
