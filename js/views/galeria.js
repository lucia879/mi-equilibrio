// Vista "Galería de comidas": historial visual de las fotos registradas en
// "Fotografiar mi comida", agrupadas por mes. Las miniaturas se descifran
// bajo demanda (ver js/photos.js); aquí solo se pintan los marcadores.
const ViewGaleria = (() => {
  const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

  function monthLabel(dateISO) {
    const [y, m] = (dateISO || "").split("-");
    if (!y || !m) return "Sin fecha";
    return `${MESES[Number(m) - 1]} ${y}`;
  }

  function render(container) {
    container.innerHTML = `
      <button class="btn ghost small" id="backToPerfil" style="margin-bottom:10px;">← Volver a mi perfil</button>
      <div class="section-title"><h2>Galería de comidas</h2></div>
      <p class="text-sm text-muted">Fotos que has guardado al registrar comidas. Se descifran solo en este dispositivo.</p>
      <div id="galeriaBox"><p class="text-sm text-muted">Cargando…</p></div>
    `;
    document.getElementById("backToPerfil").onclick = () => Router.navigate("perfil");
    loadGallery();
  }

  async function loadGallery() {
    const box = document.getElementById("galeriaBox");
    if (!box) return;
    const photos = await Store.getPhotoGallery();
    if (!photos.length) {
      box.innerHTML = `<div class="empty-state"><div class="big">📷</div><p>Todavía no hay fotos de comidas guardadas.</p></div>`;
      return;
    }
    // Agrupa en orden (photos ya viene ordenado de más reciente a más antiguo)
    const groups = [];
    for (const p of photos) {
      const month = monthLabel(p.dateISO);
      let group = groups[groups.length - 1];
      if (!group || group.month !== month) {
        group = { month, items: [] };
        groups.push(group);
      }
      group.items.push(p);
    }
    box.innerHTML = groups
      .map(
        (g) => `<div class="photo-tile-month">${UI.escapeHtml(g.month)}</div>
          <div class="grid-3">${g.items.map((p) => `<img class="photo-tile" data-photo-id="${p.id}" data-photo-meta="${p.id}" />`).join("")}</div>`
      )
      .join("");
    if (window.Photos) Photos.hydrate(box);
    box.querySelectorAll("[data-photo-meta]").forEach((img) => {
      const meta = photos.find((p) => p.id === img.dataset.photoMeta);
      img.onclick = () => openViewer(meta);
    });
  }

  function openViewer(meta) {
    UI.openModal(`
      <button class="icon-btn modal-close" id="closeModalBtn">✕</button>
      <h2>${UI.escapeHtml(meta.nombre || "Comida")}</h2>
      <p class="text-sm text-muted">${UI.escapeHtml(meta.dateISO || "")}</p>
      <img data-photo-id="${meta.id}" style="width:100%; border-radius:14px; margin:10px 0;" />
      <button class="btn danger" id="delPhotoBtn">🗑️ Borrar esta foto</button>
    `);
    document.getElementById("closeModalBtn").onclick = UI.closeModal;
    document.getElementById("delPhotoBtn").onclick = async () => {
      if (!confirm("¿Borrar esta foto? Las comidas que la usaban dejarán de mostrarla.")) return;
      await Store.deletePhoto(meta.id);
      if (window.Photos) Photos.clearCache();
      UI.closeModal();
      UI.showToast("Foto borrada");
      loadGallery();
    };
  }

  return { render };
})();

window.ViewGaleria = ViewGaleria;
