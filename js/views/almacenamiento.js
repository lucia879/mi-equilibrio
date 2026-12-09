// Vista "Almacenamiento": desglose real de cuánto ocupa la app por tipo de
// dato, no solo la estimación global del navegador. Mientras el pipeline de
// fotos y el modelo de IA on-device no estén integrados, sus apartados
// aparecen a 0 (ver LIMITACIONES.md), pero la estructura ya está lista.
const ViewAlmacenamiento = (() => {
  const LIMITE_KEY = "limiteAlmacenamientoMb";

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
        <h3>Límite de almacenamiento</h3>
        <p class="text-sm text-muted">Un aviso (no un borrado automático) cuando el total medido supere este límite.</p>
        <div class="field"><label>Límite (MB), 0 = sin límite</label><input type="number" id="limiteMb" min="0" /></div>
        <div id="limiteMsg" class="text-sm"></div>
      </div>
      <div class="card">
        <h3>Reconocimiento de alimentos (IA local)</h3>
        <p class="text-sm text-muted">Sugiere un nombre aproximado al fotografiar una comida. Corre siempre en tu dispositivo: ninguna foto sale de él. No es específico de platos cocinados (modelo genérico MobileNet): trátalo como una sugerencia a revisar, nunca como un hecho.</p>
        <div id="aiModelBox">Comprobando...</div>
      </div>
      <div class="card">
        <h3>Liberar espacio</h3>
        <div class="col">
          <button class="btn secondary" id="clearCacheBtn">🧹 Vaciar caché de productos escaneados (código de barras)</button>
          <p class="text-sm text-muted" style="margin:0;">Seguro: solo borra la copia local de consultas a Open Food Facts; se puede volver a consultar cuando haga falta.</p>
        </div>
        <div class="col" style="margin-top:10px;">
          <button class="btn secondary" disabled>🖼️ Comprimir fotos antiguas (próximamente, requiere el pipeline de fotos)</button>
          <button class="btn secondary" disabled>🔍 Detectar fotos duplicadas (próximamente)</button>
        </div>
      </div>
    `;
    document.getElementById("backToPerfil").onclick = () => Router.navigate("perfil");
    renderBreakdown();
    renderAiModelBox();
    wireLimit();
    document.getElementById("fotosDia").oninput = () => renderBreakdown(); // recalcula proyección sin repetir la medición
    document.getElementById("clearCacheBtn").onclick = () => {
      Store.clearScannedProductsCache();
      UI.showToast("Caché de productos escaneados vaciada");
      lastBreakdown = null;
      renderBreakdown();
    };
  }

  async function renderAiModelBox() {
    const box = document.getElementById("aiModelBox");
    if (!box) return;
    const activado = await AiFood.isModelDownloaded();
    if (!activado) {
      box.innerHTML = `<button class="btn secondary" id="aiActivarBtn">🔎 Activar (descarga ~2MB, una sola vez)</button>`;
      document.getElementById("aiActivarBtn").onclick = async () => {
        if (!confirm("¿Descargar el modelo de reconocimiento de alimentos (~2MB)? Necesitas conexión a internet solo ahora; no se envía ninguna foto a ningún sitio.")) return;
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
      ["📄 Documentos (analíticas, informes)", b.documentos.bytes, b.documentos.nota],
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
    `;
    document.getElementById("refreshBreakdown").onclick = async () => { lastBreakdown = null; await renderBreakdown(); };
    renderGrowth(b);
    checkLimit(b);
  }

  function renderGrowth(b) {
    const fotosDia = Number(document.getElementById("fotosDia").value) || 0;
    const avgPhotoBytes = b.fotos.count ? b.fotos.bytes / b.fotos.count : 35 * 1024; // 35KB si todavía no hay fotos reales con las que calcular la media
    const perMes = fotosDia * 30 * avgPhotoBytes;
    const perAnio = fotosDia * 365 * avgPhotoBytes;
    const box = document.getElementById("growthBox");
    box.innerHTML = `Con ${fotosDia} foto(s)/día (miniaturas de ~${(avgPhotoBytes / 1024).toFixed(0)} KB cada una, ${b.fotos.count ? "calculado sobre tus fotos reales" : "estimación: aún no tienes fotos guardadas"}):<br>
      → aprox. <strong>${fmtMb(perMes)} MB/mes</strong>, <strong>${fmtMb(perAnio)} MB/año</strong> (solo miniaturas; no incluye originales si decides conservar alguno).`;
  }

  function wireLimit() {
    const settings = Store.getSettings();
    document.getElementById("limiteMb").value = settings[LIMITE_KEY] || 0;
    document.getElementById("limiteMb").onchange = (e) => {
      Store.saveSettings({ [LIMITE_KEY]: Number(e.target.value) || 0 });
      if (lastBreakdown) checkLimit(lastBreakdown);
    };
  }

  function checkLimit(b) {
    const settings = Store.getSettings();
    const limitMb = settings[LIMITE_KEY] || 0;
    const msg = document.getElementById("limiteMsg");
    if (!msg) return;
    if (!limitMb) { msg.textContent = ""; return; }
    const usedMb = b.medidoTotalBytes / (1024 * 1024);
    if (usedMb > limitMb) {
      msg.innerHTML = `<span style="color: var(--danger); font-weight:700;">⚠️ Has superado tu límite de ${limitMb} MB (llevas ${usedMb.toFixed(1)} MB). Nada se borra automáticamente; valora liberar espacio.</span>`;
    } else {
      msg.textContent = `Dentro de tu límite: ${usedMb.toFixed(1)} de ${limitMb} MB.`;
    }
  }

  return { render };
})();

window.ViewAlmacenamiento = ViewAlmacenamiento;
