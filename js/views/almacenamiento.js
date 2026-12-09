// Vista "Almacenamiento": desglose real de cuánto ocupa la app por tipo de
// dato, no solo la estimación global del navegador. Mientras el pipeline de
// fotos y el modelo de IA on-device no estén integrados, sus apartados
// aparecen a 0 (ver LIMITACIONES.md), pero la estructura ya está lista.
const ViewAlmacenamiento = (() => {
  const UMBRALES = [
    { key: "avisoMb250", defaultMb: 250 },
    { key: "avisoMb500", defaultMb: 500 },
    { key: "avisoMb1000", defaultMb: 1000 },
  ];
  const CALIDAD_OPCIONES = [20, 30, 35];

  function fmtMb(bytes) {
    return (bytes / (1024 * 1024)).toFixed(2);
  }

  function render(container) {
    container.innerHTML = `
      <button class="btn ghost small" id="backToPerfil" style="margin-bottom:10px;">← Volver a mi perfil</button>
      <div class="card">
        <h3>Almacenamiento</h3>
        <p class="text-sm text-muted">Desglose medido directamente de lo que hay guardado en este dispositivo (no una estimación). "Según el navegador" es, en cambio, una cifra aproximada que da el propio sistema operativo.</p>
        <div id="breakdownBox">Calculando...</div>
      </div>
      <div class="card">
        <h3>Crecimiento estimado</h3>
        <div class="field"><label>Fotos nuevas al día (aprox.)</label><input type="number" id="fotosDia" min="0" value="3" /></div>
        <div id="growthBox" class="text-sm text-muted"></div>
      </div>
      <div class="card">
        <h3>Calidad de las fotos nuevas</h3>
        <p class="text-sm text-muted">Tamaño objetivo de la miniatura que se guarda al fotografiar una comida (no afecta a las fotos ya guardadas). Puedes elegir "alta calidad" al guardar una foto concreta sin cambiar esto.</p>
        <div class="field"><label>Calidad por defecto</label>
          <select id="calidadFotoSel">${CALIDAD_OPCIONES.map((kb) => `<option value="${kb}">~${kb} KB</option>`).join("")}</select>
        </div>
      </div>
      <div class="card">
        <h3>Avisos de almacenamiento</h3>
        <p class="text-sm text-muted">Un aviso (no un borrado automático) cuando el total medido supere cada uno de estos límites.</p>
        ${UMBRALES.map((u) => `<div class="field"><label>Aviso a partir de (MB), 0 = desactivado</label><input type="number" id="${u.key}" min="0" /></div>`).join("")}
        <div id="limiteMsg" class="text-sm"></div>
      </div>
      <div class="card">
        <h3>Reconocimiento de alimentos (IA local)</h3>
        <p class="text-sm text-muted">Sugiere un nombre aproximado al fotografiar una comida o un producto de despensa (modelo especializado en ~2.000 platos, Google). Corre siempre en tu dispositivo: ninguna foto sale de él. Trátalo como una sugerencia a revisar, nunca como un hecho.</p>
        <div id="aiModelBox">Comprobando...</div>
      </div>
      <div class="card">
        <h3>Reconocimiento de texto (OCR local)</h3>
        <p class="text-sm text-muted">Propone valores al adjuntar una foto o PDF de una analítica, en "Mi perfil → Citas → Analíticas". Corre siempre en tu dispositivo: ningún documento sale de él. Nunca inventa un valor ni sustituye lo que ya hayas escrito a mano.</p>
        <div id="ocrModelBox">Comprobando...</div>
      </div>
      <div class="card">
        <h3>Liberar espacio</h3>
        <div class="col">
          <button class="btn secondary" id="clearCacheBtn">🧹 Vaciar caché de productos escaneados (código de barras)</button>
          <p class="text-sm text-muted" style="margin:0;">Seguro: solo borra la copia local de consultas a Open Food Facts; se puede volver a consultar cuando haga falta.</p>
        </div>
        <div class="col" style="margin-top:10px;">
          <button class="btn secondary" id="compressOldBtn">🖼️ Comprimir fotos antiguas (todas de golpe)</button>
          <button class="btn secondary" id="findDupBtn">🔍 Detectar fotos duplicadas</button>
          <div id="photoToolsMsg" class="text-sm text-muted"></div>
        </div>
        <div class="col" style="margin-top:14px;">
          <p class="text-sm" style="margin:0;"><strong>Borrar solo las fotos, conservando los datos</strong></p>
          <p class="text-sm text-muted" style="margin:0 0 6px;">Borra la imagen de las fotos anteriores a la fecha elegida. El registro de la comida, lo que comiste y cómo te sentó se conservan siempre: solo desaparece la fotografía. Nada se borra sin tu confirmación explícita aquí.</p>
          <div class="field"><label>Borrar fotos anteriores a</label><input type="date" id="borrarAntesFecha" max="${Store.todayISO()}" /></div>
          <button class="btn danger" id="deleteOldKeepDataBtn">🗑️ Borrar esas fotos (conservando los datos)</button>
        </div>
      </div>
    `;
    document.getElementById("backToPerfil").onclick = () => Router.navigate("perfil");
    // Se fuerza a recalcular (no se reutiliza lastBreakdown de una visita
    // anterior) porque entre una visita y otra se puede haber guardado,
    // editado, comprimido o borrado algo desde OTRA vista (Registrar,
    // Galería, Analíticas...), y aquí no nos enteramos de eso en el momento;
    // así el dato siempre es el real al entrar a esta pantalla.
    lastBreakdown = null;
    renderBreakdown();
    renderAiModelBox();
    renderOcrModelBox();
    wireLimit();
    wireCalidad();
    document.getElementById("fotosDia").oninput = () => renderBreakdown(); // recalcula proyección sin repetir la medición
    document.getElementById("clearCacheBtn").onclick = () => {
      Store.clearScannedProductsCache();
      UI.showToast("Caché de productos escaneados vaciada");
      lastBreakdown = null;
      renderBreakdown();
    };
    document.getElementById("compressOldBtn").onclick = compressOldPhotos;
    document.getElementById("findDupBtn").onclick = findDuplicates;
    document.getElementById("deleteOldKeepDataBtn").onclick = deleteOldPhotosKeepingData;
  }

  function wireCalidad() {
    const sel = document.getElementById("calidadFotoSel");
    const settings = Store.getSettings();
    sel.value = String(CALIDAD_OPCIONES.includes(settings.calidadFotoKB) ? settings.calidadFotoKB : 30);
    sel.onchange = () => {
      Store.saveSettings({ calidadFotoKB: Number(sel.value) });
      UI.showToast("Calidad de fotos nuevas actualizada");
      if (lastBreakdown) renderGrowth(lastBreakdown);
    };
  }

  async function compressOldPhotos() {
    const msg = document.getElementById("photoToolsMsg");
    if (!confirm("¿Recomprimir todas las fotos guardadas que superen el tamaño objetivo actual? El registro de cada comida no cambia, solo la imagen pesará menos. Puede tardar unos segundos si tienes muchas fotos.")) return;
    msg.textContent = "Revisando fotos guardadas…";
    try {
      const { procesadas, ahorradoBytes } = await Store.recompressOldPhotos((frac) => {
        msg.textContent = `Comprimiendo… ${Math.round(frac * 100)}%`;
      });
      msg.textContent = procesadas
        ? `Listo: ${procesadas} foto(s) recomprimida(s), ${fmtMb(ahorradoBytes)} MB liberados. Tus registros y la foto siguen igual, solo pesa menos.`
        : "No he encontrado fotos por encima del tamaño objetivo actual: ya están todas comprimidas.";
      lastBreakdown = null;
      renderBreakdown();
      Photos.clearCache();
    } catch (e) {
      msg.textContent = "No se ha podido completar la compresión: " + e.message;
    }
  }

  async function deleteOldPhotosKeepingData() {
    const msg = document.getElementById("photoToolsMsg");
    const fecha = document.getElementById("borrarAntesFecha").value;
    if (!fecha) { msg.textContent = "Elige antes una fecha."; return; }
    if (!confirm(`¿Borrar la IMAGEN de todas las fotos anteriores al ${fecha}? Los registros de esas comidas (nombre, ingredientes, cómo te sentaron) se conservan; solo se borra la fotografía. Esto no se puede deshacer.`)) return;
    try {
      const { borradas } = await Store.deleteOldPhotosKeepingData(fecha);
      msg.textContent = borradas
        ? `Listo: ${borradas} foto(s) borrada(s). Los datos de esas comidas siguen intactos.`
        : "No había fotos anteriores a esa fecha.";
      lastBreakdown = null;
      renderBreakdown();
      Photos.clearCache();
    } catch (e) {
      msg.textContent = "No se ha podido completar el borrado: " + e.message;
    }
  }

  async function findDuplicates() {
    const msg = document.getElementById("photoToolsMsg");
    msg.textContent = "Comparando fotos…";
    try {
      const grupos = await Store.findDuplicatePhotos((frac) => {
        msg.textContent = `Comparando… ${Math.round(frac * 100)}%`;
      });
      msg.textContent = "";
      showDuplicatesModal(grupos);
    } catch (e) {
      msg.textContent = "No se ha podido completar la comparación: " + e.message;
    }
  }

  function showDuplicatesModal(grupos) {
    UI.openModal(`
      <button class="icon-btn modal-close" id="closeModalBtn">✕</button>
      <h2>🔍 Posibles fotos duplicadas</h2>
      <p class="text-sm text-muted">Comparación por parecido visual, hecha en tu dispositivo. Nada se borra solo: revisa cada grupo y borra tú la que sobre, si quieres.</p>
      ${grupos.length ? grupos.map((g, gi) => `
        <div class="card flat">
          <p class="text-sm" style="margin-top:0;">Grupo ${gi + 1} (${g.length} fotos parecidas)</p>
          <div class="row wrap" style="gap:8px;">
            ${g.map((p) => `<div style="text-align:center;">
              <img data-photo-id="${p.id}" style="width:64px;height:64px;object-fit:cover;border-radius:8px;" />
              <div class="text-sm text-muted">${p.dateISO || ""}</div>
              <button class="btn ghost small" data-del-photo="${p.id}">🗑️ Borrar esta</button>
            </div>`).join("")}
          </div>
        </div>`).join("") : `<p class="text-muted text-sm">No he encontrado fotos que se parezcan lo suficiente como para ser duplicadas.</p>`}
    `);
    document.getElementById("closeModalBtn").onclick = UI.closeModal;
    document.querySelectorAll("[data-del-photo]").forEach((btn) => {
      btn.onclick = async () => {
        if (!confirm("¿Borrar esta foto? El registro de la comida se conserva, solo se borra la imagen.")) return;
        await Store.deletePhoto(btn.dataset.delPhoto);
        btn.closest("div").remove();
        UI.showToast("Foto borrada");
        lastBreakdown = null;
      };
    });
  }

  async function renderAiModelBox() {
    const box = document.getElementById("aiModelBox");
    if (!box) return;
    const activado = await AiFood.isModelDownloaded();
    if (!activado) {
      box.innerHTML = `<button class="btn secondary" id="aiActivarBtn">🔎 Activar (reconoce ~2.000 platos, descarga ~31MB, una sola vez)</button>`;
      document.getElementById("aiActivarBtn").onclick = async () => {
        if (!confirm("¿Descargar el modelo de reconocimiento de alimentos (~31MB, modelo de Google especializado en platos de comida)? Necesitas conexión a internet solo ahora; no se envía ninguna foto a ningún sitio.")) return;
        box.innerHTML = `<p class="text-sm text-muted">Descargando… 0%</p>`;
        try {
          await AiFood.downloadModel((frac) => { box.innerHTML = `<p class="text-sm text-muted">Descargando… ${Math.round(frac * 100)}%</p>`; });
          UI.showToast("Reconocimiento de alimentos activado");
          lastBreakdown = null;
          renderAiModelBox();
          renderBreakdown();
        } catch (err) {
          box.innerHTML = `<p class="text-sm text-muted">No se pudo activar (${err.message}).</p>`;
        }
      };
      return;
    }
    box.innerHTML = `
      <p class="text-sm" style="color: var(--success, #2e8b57);">✓ Activado</p>
      <button class="btn ghost small" id="aiBorrarBtn">Desactivar y borrar el modelo</button>`;
    document.getElementById("aiBorrarBtn").onclick = async () => {
      if (!confirm("¿Borrar el modelo de reconocimiento de alimentos? Podrás volver a activarlo cuando quieras.")) return;
      await AiFood.deleteModel();
      UI.showToast("Modelo de IA borrado");
      lastBreakdown = null;
      renderAiModelBox();
      renderBreakdown();
    };
  }

  async function renderOcrModelBox() {
    const box = document.getElementById("ocrModelBox");
    if (!box) return;
    const activado = await Ocr.isAvailable();
    if (!activado) {
      box.innerHTML = `<button class="btn secondary" id="ocrActivarBtn">🔎 Activar (reconoce texto en español, descarga ~2,2MB, una sola vez)</button>`;
      document.getElementById("ocrActivarBtn").onclick = async () => {
        if (!confirm("¿Descargar el paquete de reconocimiento de texto en español (~2,2MB)? Necesitas conexión a internet solo ahora; no se envía ningún documento a ningún sitio.")) return;
        box.innerHTML = `<p class="text-sm text-muted">Descargando… 0%</p>`;
        try {
          await Ocr.downloadModel((frac) => { box.innerHTML = `<p class="text-sm text-muted">Descargando… ${Math.round(frac * 100)}%</p>`; });
          UI.showToast("Reconocimiento de texto activado");
          lastBreakdown = null;
          renderOcrModelBox();
          renderBreakdown();
        } catch (err) {
          box.innerHTML = `<p class="text-sm text-muted">No se pudo activar (${err.message}).</p>`;
        }
      };
      return;
    }
    box.innerHTML = `
      <p class="text-sm" style="color: var(--success, #2e8b57);">✓ Activado</p>
      <button class="btn ghost small" id="ocrBorrarBtn">Desactivar y borrar el paquete</button>`;
    document.getElementById("ocrBorrarBtn").onclick = async () => {
      if (!confirm("¿Borrar el paquete de reconocimiento de texto? Tus analíticas ya guardadas no se ven afectadas; podrás volver a activarlo cuando quieras.")) return;
      await Ocr.deleteModel();
      UI.showToast("Paquete de OCR borrado");
      lastBreakdown = null;
      renderOcrModelBox();
      renderBreakdown();
    };
  }

  let lastBreakdown = null;

  async function renderBreakdown() {
    const box = document.getElementById("breakdownBox");
    if (!lastBreakdown) {
      lastBreakdown = await Store.getStorageBreakdown();
    }
    const b = lastBreakdown;
    const rows = [
      ["📒 Registros (perfil, comidas, diario, medicación, citas...)", b.registros.bytes],
      ["🍲 Recetario personal", b.recetas.bytes],
      ["🖼️ Fotos", b.fotos.bytes, `${b.fotos.count} foto(s)`],
      ["📄 Documentos (analíticas, informes)", b.documentos.bytes, `${b.documentos.count} documento(s)`],
      ["🤖 Modelos de IA on-device", b.modelosIA.bytes, b.modelosIA.count ? `${b.modelosIA.count} modelo(s)` : "ninguno instalado"],
      ["🗑️ Caché (productos escaneados)", b.cache.bytes],
    ];
    const sistemaTxt = b.estimadoSistema && b.estimadoSistema.usage != null
      ? `${fmtMb(b.estimadoSistema.usage)} MB de ${b.estimadoSistema.quota ? fmtMb(b.estimadoSistema.quota) : "?"} MB disponibles (incluye también el código de la app cacheado para uso sin conexión)`
      : "no disponible en este navegador";
    box.innerHTML = `
      <table style="width:100%; font-size:13px; border-collapse:collapse;">
        ${rows.map(([label, bytes, note]) => `
          <tr style="border-bottom:1px solid var(--border);">
            <td style="padding:6px 0;">${label}${note ? `<div class="text-sm text-muted">${note}</div>` : ""}</td>
            <td style="padding:6px 0; text-align:right; white-space:nowrap;">${fmtMb(bytes)} MB</td>
          </tr>`).join("")}
        <tr><td style="padding:8px 0 0;"><strong>Total medido</strong></td><td style="padding:8px 0 0; text-align:right;"><strong>${fmtMb(b.medidoTotalBytes)} MB</strong></td></tr>
      </table>
      <p class="text-sm text-muted" style="margin-top:10px;">Según el navegador (estimación del sistema): ${sistemaTxt}.</p>
      <button class="btn ghost small" id="refreshBreakdown">↻ Recalcular</button>
      <div id="persistBox" style="margin-top:14px;"></div>
    `;
    document.getElementById("refreshBreakdown").onclick = async () => { lastBreakdown = null; await renderBreakdown(); };
    renderGrowth(b);
    checkLimit(b);
    renderPersistBox();
  }

  // Estado de "almacenamiento persistente" (ver js/db.js): un límite
  // honesto, no una garantía — por eso se muestra tal cual, con el aviso de
  // que conviene seguir haciendo copias de seguridad externas en cualquier
  // caso (ningún navegador promete retención indefinida solo por esto).
  async function renderPersistBox() {
    const box = document.getElementById("persistBox");
    if (!box) return;
    const persistido = await Db.isStoragePersisted();
    if (persistido === null) {
      box.innerHTML = `<p class="text-sm text-muted">Este navegador no informa si el almacenamiento es "persistente". Haz copias de seguridad periódicas de todos modos.</p>`;
      return;
    }
    if (persistido) {
      box.innerHTML = `<p class="text-sm" style="color:var(--accent);">✓ Almacenamiento persistente concedido por el navegador: menos probable que borre estos datos por falta de espacio. Aun así, haz copias de seguridad periódicas: esto no es una garantía absoluta.</p>`;
    } else {
      box.innerHTML = `
        <p class="text-sm text-muted">⚠️ El navegador todavía no ha concedido almacenamiento "persistente" (puede borrar estos datos bajo presión de espacio, sobre todo si no usas la app a menudo).</p>
        <button class="btn ghost small" id="requestPersistBtn">Solicitar almacenamiento persistente</button>
      `;
      const btn = document.getElementById("requestPersistBtn");
      if (btn) btn.onclick = async () => {
        const r = await Db.requestPersistentStorage();
        UI.showToast(r.concedido ? "Concedido" : "El navegador no lo ha concedido todavía (sigue haciendo copias de seguridad)");
        renderPersistBox();
      };
    }
  }

  const FOTOS_SUFICIENTES_PARA_MEDIA = 10;

  function proyeccionHTML(titulo, nota, avgPhotoBytes, fotosDia, medidoTotalBytes) {
    const perAnio = fotosDia * 365 * avgPhotoBytes;
    return `<strong>${titulo}</strong> (miniaturas de ~${(avgPhotoBytes / 1024).toFixed(0)} KB cada una, ${nota}):<br>
      → aprox. ${fmtMb(fotosDia * 30 * avgPhotoBytes)} MB/mes<br>
      → a <strong>1 año</strong>: ${fmtMb(medidoTotalBytes + perAnio)} MB en total (${fmtMb(perAnio)} MB nuevos)<br>
      → a <strong>3 años</strong>: ${fmtMb(medidoTotalBytes + perAnio * 3)} MB en total<br>
      → a <strong>5 años</strong>: ${fmtMb(medidoTotalBytes + perAnio * 5)} MB en total<br>
      → a <strong>10 años</strong>: ${fmtMb(medidoTotalBytes + perAnio * 10)} MB en total`;
  }

  function renderGrowth(b) {
    const fotosDia = Number(document.getElementById("fotosDia").value) || 0;
    const settings = Store.getSettings();
    // Estimación principal: ligada a la calidad configurada para las fotos
    // NUEVAS (lo que de verdad determina cuánto pesará lo que se guarde a
    // partir de ahora), no a la media de las ya guardadas, que puede
    // incluir fotos antiguas de una calidad distinta (p. ej. de antes de
    // dic. 2026, antes de que la calidad fuera configurable) y así dar una
    // cifra que no corresponde a lo que realmente se va a guardar en
    // adelante.
    const calidadKB = CALIDAD_OPCIONES.includes(settings.calidadFotoKB) ? settings.calidadFotoKB : 30;
    const avgPhotoBytes = calidadKB * 1024;
    const box = document.getElementById("growthBox");
    let html = proyeccionHTML("Según la calidad configurada", "la que se aplicará a las fotos nuevas", avgPhotoBytes, fotosDia, b.medidoTotalBytes);
    if (b.fotos.count >= FOTOS_SUFICIENTES_PARA_MEDIA) {
      const realAvgBytes = b.fotos.bytes / b.fotos.count;
      html += `<br><br>` + proyeccionHTML("Según el tamaño medio real de tus fotos guardadas", `calculado sobre tus ${b.fotos.count} fotos actuales`, realAvgBytes, fotosDia, b.medidoTotalBytes);
    }
    html += `<br><br><span class="text-sm">(solo fotos nuevas; el resto de datos —registros, diario— pesa muy poco en comparación. No incluye originales si decides conservar alguno en mayor calidad.)</span>`;
    box.innerHTML = html;
  }

  function wireLimit() {
    const settings = Store.getSettings();
    UMBRALES.forEach((u) => {
      const input = document.getElementById(u.key);
      input.value = settings[u.key] != null ? settings[u.key] : u.defaultMb;
      input.onchange = (e) => {
        Store.saveSettings({ [u.key]: Number(e.target.value) || 0 });
        if (lastBreakdown) checkLimit(lastBreakdown);
      };
    });
  }

  function checkLimit(b) {
    const settings = Store.getSettings();
    const msg = document.getElementById("limiteMsg");
    if (!msg) return;
    const usedMb = b.medidoTotalBytes / (1024 * 1024);
    const superados = UMBRALES
      .map((u) => (settings[u.key] != null ? settings[u.key] : u.defaultMb))
      .filter((mb) => mb > 0 && usedMb > mb);
    if (superados.length) {
      const mayor = Math.max(...superados);
      msg.innerHTML = `<span style="color: var(--danger); font-weight:700;">⚠️ Has superado tu aviso de ${mayor} MB (llevas ${usedMb.toFixed(1)} MB). Nada se borra automáticamente; valora liberar espacio.</span>`;
    } else {
      msg.textContent = `Llevas ${usedMb.toFixed(1)} MB usados.`;
    }
  }

  return { render };
})();

window.ViewAlmacenamiento = ViewAlmacenamiento;
