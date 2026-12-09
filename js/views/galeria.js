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
      <div class="row" style="gap:8px;">
        <button class="btn secondary" id="editMealBtn">✏️ Editar registro</button>
        <button class="btn secondary" id="compressPhotoBtn">🗜️ Comprimir esta foto</button>
      </div>
      <button class="btn danger" id="delPhotoBtn" style="margin-top:8px;">🗑️ Borrar esta foto</button>
      <p class="text-sm text-muted" id="photoActionMsg" style="margin-top:6px;"></p>
    `);
    document.getElementById("closeModalBtn").onclick = UI.closeModal;
    document.getElementById("editMealBtn").onclick = () => openEditMeal(meta);
    document.getElementById("compressPhotoBtn").onclick = async () => {
      const msg = document.getElementById("photoActionMsg");
      msg.textContent = "Comprimiendo…";
      try {
        const { ahorradoBytes } = await Store.recompressPhoto(meta.id);
        msg.textContent = ahorradoBytes > 0 ? `Listo: se han liberado ${(ahorradoBytes / 1024).toFixed(0)} KB.` : "Ya estaba al tamaño objetivo: nada que reducir.";
        if (window.Photos) {
          Photos.clearCache();
          Photos.hydrate(document.getElementById("modalOverlay"));
        }
        loadGallery();
      } catch (e) {
        msg.textContent = "No se ha podido comprimir: " + e.message;
      }
    };
    document.getElementById("delPhotoBtn").onclick = async () => {
      if (!confirm("¿Borrar esta foto? Las comidas que la usaban dejarán de mostrarla.")) return;
      await Store.deletePhoto(meta.id);
      if (window.Photos) Photos.clearCache();
      UI.closeModal();
      UI.showToast("Foto borrada");
      loadGallery();
    };
  }

  function findLinkedRecords(meta) {
    const meals = Store.getDailyMeals(meta.dateISO);
    const meal = meals.find((m) => m.fotoId === meta.id) || null;
    const diaryEntry = Store.getDiaryEntries().find((e) => e.fotoId === meta.id) || null;
    return { meal, diaryEntry };
  }

  function openEditMeal(meta) {
    const { meal, diaryEntry } = findLinkedRecords(meta);
    const nombreActual = meta.nombre || (meal && meal.nombre) || "";
    const comidasTexto = diaryEntry ? diaryEntry.comidas || "" : "";
    UI.openModal(`
      <button class="icon-btn modal-close" id="closeModalBtn">✕</button>
      <h2>✏️ Editar registro</h2>
      <div class="field"><label>Fecha</label><input type="date" id="eFecha" value="${meta.dateISO || Store.todayISO()}" max="${Store.todayISO()}" /></div>
      <div class="field"><label>Nombre del plato</label><input type="text" id="eNombre" value="${UI.escapeHtml(nombreActual)}" /></div>
      <div class="field"><label>Ingredientes, cantidades, cocción...</label><textarea id="eComidas">${UI.escapeHtml(comidasTexto)}</textarea></div>
      <p class="text-sm text-muted">La foto no se puede sustituir desde aquí: bórrala y registra la comida de nuevo con la foto correcta si lo necesitas.</p>
      <button class="btn" id="saveEditBtn" style="margin-top:8px;">Guardar cambios</button>
    `);
    document.getElementById("closeModalBtn").onclick = UI.closeModal;
    document.getElementById("saveEditBtn").onclick = () => {
      const nuevaFecha = document.getElementById("eFecha").value || meta.dateISO;
      const nuevoNombre = document.getElementById("eNombre").value || nombreActual;
      const nuevasComidas = document.getElementById("eComidas").value;
      Store.updatePhotoMeta(meta.id, { nombre: nuevoNombre, dateISO: nuevaFecha });
      if (meal) Store.moveDailyMeal(meal.id, meta.dateISO, nuevaFecha, { nombre: nuevoNombre });
      if (diaryEntry) Store.updateDiaryEntry(diaryEntry.id, { comidas: nuevasComidas, fecha: nuevaFecha });
      UI.closeModal();
      UI.showToast("Registro actualizado");
      loadGallery();
    };
  }

  return { render };
})();

window.ViewGaleria = ViewGaleria;
