// Menú "Registrar" (botón central): accesos rápidos a los registros más
// frecuentes, para poder anotar algo en pocos segundos desde cualquier sitio.
const ViewRegistrar = (() => {
  function open() {
    UI.openModal(`
      <button class="icon-btn modal-close" id="closeModalBtn">✕</button>
      <h2>Registrar</h2>
      <div class="col">
        <div class="card flat reg-opt" data-v="foto">📷 <strong>Fotografiar mi comida</strong></div>
        <div class="card flat reg-opt" data-v="sintomas">🌡️ <strong>Actualizar mis síntomas</strong></div>
        <div class="card flat reg-opt" data-v="deposicion">🚽 <strong>Registrar una deposición</strong></div>
        <div class="card flat reg-opt" data-v="hidratacion">💧 <strong>Registrar hidratación</strong></div>
        <div class="card flat reg-opt" data-v="ejercicio">🧘 <strong>Registrar ejercicio</strong></div>
        <div class="card flat reg-opt" data-v="valoracion">🩺 <strong>¿Cómo me ha sentado una comida?</strong></div>
        <div class="card flat reg-opt" data-v="asistente">💬 <strong>Consultar al asistente</strong></div>
      </div>
    `);
    document.getElementById("closeModalBtn").onclick = UI.closeModal;
    document.querySelectorAll(".reg-opt").forEach((el) => {
      el.style.cursor = "pointer";
      el.onclick = () => {
        const v = el.dataset.v;
        UI.closeModal();
        if (v === "foto") openMealPhotoEntry();
        else if (v === "sintomas") ViewMiDia.openStateSheet();
        else if (v === "deposicion") openDeposicionRapida();
        else if (v === "hidratacion") openHidratacionRapida();
        else if (v === "ejercicio") Router.navigate("ejercicio");
        else if (v === "valoracion") openValoracionComida();
        else if (v === "asistente") ViewAsistente.open();
      };
    });
  }

  function openMealPhotoEntry() {
    UI.openModal(`
      <button class="icon-btn modal-close" id="closeModalBtn">✕</button>
      <h2>Fotografiar mi comida</h2>
      <p class="text-sm text-muted">Registro manual con foto. El reconocimiento de alimentos es opcional, corre en tu propio dispositivo (nunca se envía la foto a ningún sitio) y solo sugiere un nombre aproximado: revísalo y corrígelo siempre.</p>
      <div class="field"><label>Foto</label>
        <div class="row" style="gap:8px;">
          <button type="button" class="btn secondary small" id="takePhotoBtn">📷 Tomar foto</button>
          <button type="button" class="btn secondary small" id="pickGalleryBtn">🖼️ Elegir de la galería</button>
        </div>
        <input type="file" id="fFotoCamera" accept="image/*" capture="environment" style="display:none;" />
        <input type="file" id="fFotoGallery" accept="image/*" style="display:none;" />
        <label class="row" style="align-items:center; gap:6px; margin-top:6px;">
          <input type="checkbox" id="fCalidadAlta" />
          <span class="text-sm text-muted">Guardar en mayor calidad (ocupa más espacio; por defecto se guarda una miniatura ligera)</span>
        </label>
      </div>
      <div id="fotoPreview"></div>
      <div id="aiBox"></div>
      <div class="field"><label>Fecha de esta comida</label><input type="date" id="fFecha" value="${Store.todayISO()}" max="${Store.todayISO()}" /></div>
      <div class="field"><label>¿Qué comida es?</label>
        <select id="fSlot">
          <option value="desayuno">Desayuno</option><option value="media_manana">Media mañana</option>
          <option value="comida">Comida</option><option value="merienda">Merienda</option>
          <option value="cena">Cena</option><option value="snack">Snack</option><option value="tupper">Tupper</option>
        </select>
      </div>
      <div class="field"><label>Nombre del plato</label><input type="text" id="fNombre" placeholder="Ej. Ensalada de pollo" /></div>
      <div class="field"><label>Ingredientes y cantidades</label><textarea id="fIngredientes" placeholder="Describe lo que lleva..."></textarea></div>
      <div class="field"><label>Salsas, aceites o cocción</label><input type="text" id="fCoccion" placeholder="Ej. a la plancha, con una cucharada de aceite" /></div>
      <button class="btn" id="saveMealBtn" style="margin-top:8px;">Guardar en mi diario</button>
    `);
    document.getElementById("closeModalBtn").onclick = UI.closeModal;
    let fotoDataUrl = null;
    document.getElementById("takePhotoBtn").onclick = () => document.getElementById("fFotoCamera").click();
    document.getElementById("pickGalleryBtn").onclick = () => document.getElementById("fFotoGallery").click();
    let fotoFile = null;
    async function handleFotoFile(file) {
      if (!file) return;
      fotoFile = file;
      document.getElementById("fotoPreview").innerHTML = `<p class="text-sm text-muted">Comprimiendo foto…</p>`;
      document.getElementById("aiBox").innerHTML = "";
      // El reconocimiento analiza la foto ORIGINAL (antes de comprimir, con
      // más detalle disponible); se lanza en paralelo, no espera a la
      // compresión, que es solo para lo que se guarda y se previsualiza.
      renderAiBox(file);
      await regenerarFoto();
    }
    async function regenerarFoto() {
      if (!fotoFile) return;
      const altaCalidad = document.getElementById("fCalidadAlta").checked;
      fotoDataUrl = altaCalidad
        ? await UI.fileToThumbnail(fotoFile, { targetMaxBytes: 220 * 1024, startDim: 1080, minDim: 480 })
        : await UI.fileToThumbnail(fotoFile, { targetMaxBytes: (Store.getSettings().calidadFotoKB || 30) * 1024 });
      renderPreview();
    }
    document.getElementById("fCalidadAlta").onchange = async () => {
      if (!fotoFile) return;
      document.getElementById("fotoPreview").innerHTML = `<p class="text-sm text-muted">Reprocesando foto…</p>`;
      await regenerarFoto();
    };
    function renderPreview() {
      document.getElementById("fotoPreview").innerHTML = fotoDataUrl
        ? `<img src="${fotoDataUrl}" style="width:100%; border-radius:12px; margin:8px 0;" />
           <button type="button" class="btn ghost small" id="quitarFotoBtn">✕ Quitar foto</button>`
        : "";
      const quitarBtn = document.getElementById("quitarFotoBtn");
      if (quitarBtn) quitarBtn.onclick = () => {
        fotoDataUrl = null;
        fotoFile = null;
        document.getElementById("fFotoCamera").value = "";
        document.getElementById("fFotoGallery").value = "";
        document.getElementById("aiBox").innerHTML = "";
        renderPreview();
      };
    }
    document.getElementById("fFotoCamera").onchange = (e) => handleFotoFile(e.target.files[0]);
    document.getElementById("fFotoGallery").onchange = (e) => handleFotoFile(e.target.files[0]);
    document.getElementById("saveMealBtn").onclick = async (ev) => {
      const nombre = document.getElementById("fNombre").value || "Comida sin nombre";
      const ingredientes = document.getElementById("fIngredientes").value;
      const coccion = document.getElementById("fCoccion").value;
      const slot = document.getElementById("fSlot").value;
      const fecha = document.getElementById("fFecha").value || Store.todayISO();
      ev.target.disabled = true;
      const fotoId = fotoDataUrl ? await Store.savePhoto(fotoDataUrl, { nombre, dateISO: fecha }) : null;
      // Estimación nutricional local (punto 2): se calcula UNA vez, al
      // guardar, y se adjunta tanto a la comida como a la entrada del
      // diario, para que el resto de la app (informe diario/semanal,
      // "Tu equilibrio de hoy", el asistente) lea siempre el mismo valor
      // en vez de recalcularlo de formas distintas en cada sitio.
      const nutritionEstimate = window.Nutrition ? Nutrition.estimateMeal({ nombre, ingredientes, coccion }) : null;
      const meal = Store.addDailyMeal({ slot, nombre, estado: "registrada", fotoId, hora: new Date().toTimeString().slice(0, 5), nutritionEstimate }, fecha);
      Store.addDiaryEntry({ fecha, comidas: `${nombre}. ${ingredientes} ${coccion ? "(" + coccion + ")" : ""}`.trim(), fotoId, mealId: meal.id, nutritionEstimate });
      if (Router.getCurrentTab() === "dia") Router.render();
      showMealResultPanel(nombre, nutritionEstimate, fecha);
    };
  }

  // Valoración mostrada INMEDIATAMENTE después de registrar una comida
  // (punto 2): nutrición estimada + aspectos positivos/mejoras +
  // consideraciones digestivas según el estado actual, todo calculado en
  // el dispositivo a partir de js/nutrition.js. Si no se reconoce ningún
  // ingrediente, lo dice honestamente en vez de inventar una cifra.
  function showMealResultPanel(nombre, estimate, fecha) {
    if (!estimate) { UI.showToast("Comida registrada"); return; }
    const foodKey = window.DailyAnalysis ? DailyAnalysis.foodKeyFor(fecha) : "mantenimiento";
    const notes = window.Nutrition ? Nutrition.digestiveNotes(estimate, foodKey) : { positivos: [], mejoras: [], disclaimer: "" };
    const macroRow = (label, value) => `<div class="row between text-sm"><span>${label}</span><span class="text-muted">${value} g</span></div>`;
    UI.openModal(`
      <button class="icon-btn modal-close" id="closeResultBtn">✕</button>
      <h2>Comida registrada</h2>
      <p class="text-sm text-muted">${UI.escapeHtml(nombre)}</p>
      ${estimate.items.length ? `
        <div class="card flat">
          <h3 style="margin-top:0;">Valoración nutricional estimada</h3>
          <p class="text-center" style="font-size:28px; font-weight:800; margin:4px 0;">${estimate.totals.kcal} kcal</p>
          ${macroRow("Proteína", estimate.totals.prot)}
          ${macroRow("Grasa", estimate.totals.grasa)}
          ${macroRow("Hidratos", estimate.totals.cho)}
          ${macroRow("Fibra", estimate.totals.fibra)}
          <p class="text-sm text-muted" style="margin-top:8px;">Reconocido: ${estimate.items.map((i) => UI.escapeHtml(i.n) + (i.generic ? " (aprox.)" : "")).join(", ")}.${estimate.unmatched.length ? ` Sin datos nutricionales para: ${estimate.unmatched.map((u) => UI.escapeHtml(u)).join(", ")} (no se incluye en la suma).` : ""}</p>
        </div>
        ${notes.positivos.length ? `<div class="card flat"><h3 style="margin-top:0;">👍 Aspectos positivos</h3><ul>${notes.positivos.map((p) => `<li>${UI.escapeHtml(p)}</li>`).join("")}</ul></div>` : ""}
        ${notes.mejoras.length ? `<div class="card flat"><h3 style="margin-top:0;">💡 Posibles mejoras / consideraciones digestivas</h3><ul>${notes.mejoras.map((p) => `<li>${UI.escapeHtml(p)}</li>`).join("")}</ul></div>` : ""}
        <p class="text-sm text-muted">${UI.escapeHtml(notes.disclaimer)}</p>
      ` : `<p class="text-sm text-muted">No se ha podido estimar la nutrición de esta comida (ningún ingrediente de la lista se ha reconocido). Describir los ingredientes con algo más de detalle la próxima vez ayuda a que esto funcione.</p>`}
      <button class="btn" id="closeResultBtn2" style="margin-top:8px;">Entendido</button>
    `);
    document.getElementById("closeResultBtn").onclick = UI.closeModal;
    document.getElementById("closeResultBtn2").onclick = UI.closeModal;
  }

  async function renderAiBox(file) {
    const box = document.getElementById("aiBox");
    if (!box) return;
    const activado = await AiFood.isModelDownloaded();
    if (!activado) {
      box.innerHTML = `
        <p class="text-sm text-muted" style="margin:4px 0;">
          <a href="#" id="activarAiLink">🔎 Activar reconocimiento de alimentos</a>
          (opcional, reconoce ~2.000 platos, descarga única de ~31MB, luego funciona sin conexión)
        </p>`;
      document.getElementById("activarAiLink").onclick = async (e) => {
        e.preventDefault();
        if (!confirm("¿Descargar el modelo de reconocimiento de alimentos (~31MB, modelo de Google especializado en platos de comida)? Se hace una sola vez; necesitas conexión a internet solo ahora. El modelo no envía ninguna foto a ningún sitio: todo el reconocimiento ocurre en tu dispositivo.")) return;
        box.innerHTML = `<p class="text-sm text-muted">Descargando modelo… 0%</p>`;
        try {
          await AiFood.downloadModel((frac) => {
            box.innerHTML = `<p class="text-sm text-muted">Descargando modelo… ${Math.round(frac * 100)}%</p>`;
          });
          UI.showToast("Reconocimiento de alimentos activado");
          renderAiBox(file);
        } catch (err) {
          box.innerHTML = `<p class="text-sm text-muted">No se pudo activar (${err.message}).</p>`;
        }
      };
      return;
    }
    box.innerHTML = `<p class="text-sm text-muted">Analizando foto…</p>`;
    try {
      // Se analiza la foto ORIGINAL (sin comprimir todavía) para que el
      // reconocimiento tenga el máximo detalle disponible. predictRegions
      // combina la imagen completa con varios cuadrantes para aproximar el
      // reconocimiento de más de un alimento en la misma foto (ver
      // js/ai-food.js); si por lo que sea no da nada, se prueba con el
      // análisis simple de toda la imagen como respaldo.
      const img = await UI.fileToImage(file);
      let top = await AiFood.predictRegions(img);
      if (!top || !top.length) top = await AiFood.predict(img);
      if (!top || !top.length) {
        box.innerHTML = "";
        return;
      }
      box.innerHTML = `
        <p class="text-sm text-muted" style="margin:4px 0 2px;">¿Es esto? Toca para usar como nombre del plato, o "+" para añadirlo a los ingredientes (revisa y corrige siempre):</p>
        <div class="col" style="flex-direction:row; flex-wrap:wrap; gap:6px;">
          ${top.map((t, i) => `<span class="row" style="gap:2px;">
            <button type="button" class="btn ghost small ai-sugg" data-i="${i}"${t.labelOriginal ? ` title="Nombre original: ${t.labelOriginal}"` : ""}>${t.label.split(",")[0]}${t.labelOriginal ? ` <span class="text-muted" style="font-size:0.85em;">(${t.labelOriginal})</span>` : ""}</button>
            <button type="button" class="btn ghost small ai-sugg-add" data-i="${i}" title="Añadir a ingredientes">+</button>
          </span>`).join("")}
        </div>`;
      box.querySelectorAll(".ai-sugg").forEach((btn) => {
        btn.onclick = () => {
          document.getElementById("fNombre").value = top[Number(btn.dataset.i)].label.split(",")[0];
        };
      });
      box.querySelectorAll(".ai-sugg-add").forEach((btn) => {
        btn.onclick = () => {
          const ta = document.getElementById("fIngredientes");
          const label = top[Number(btn.dataset.i)].label.split(",")[0];
          ta.value = ta.value ? `${ta.value}, ${label}` : label;
        };
      });
    } catch (e) {
      box.innerHTML = "";
    }
  }

  function openDeposicionRapida() {
    UI.openModal(`
      <button class="icon-btn modal-close" id="closeModalBtn">✕</button>
      <h2>Registrar una deposición</h2>
      <div class="field"><label>Escala de Bristol</label>
        <select id="fBristol">${[1,2,3,4,5,6,7].map((n) => `<option value="${n}">Tipo ${n}</option>`).join("")}</select>
      </div>
      <div class="checkbox-row"><input type="checkbox" id="fSangre" /><span class="label">Presencia de sangre</span></div>
      <div class="checkbox-row"><input type="checkbox" id="fUrgencia" /><span class="label">Urgencia intestinal</span></div>
      <div class="field"><label>Notas (opcional)</label><textarea id="fNotas"></textarea></div>
      <button class="btn" id="saveDepoBtn" style="margin-top:8px;">Guardar</button>
    `);
    document.getElementById("closeModalBtn").onclick = UI.closeModal;
    document.getElementById("saveDepoBtn").onclick = () => {
      const sangre = document.getElementById("fSangre").checked;
      Store.addDiaryEntry({
        sintomas: [sangre ? "sangre" : null, document.getElementById("fUrgencia").checked ? "urgencia" : null].filter(Boolean),
        bristol: document.getElementById("fBristol").value,
        sangre,
        notas: document.getElementById("fNotas").value,
      });
      if (sangre) {
        UI.closeModal();
        alert("Has registrado presencia de sangre. " + SAFETY_DISCLAIMER + "\n\nSi es abundante o te preocupa, contacta con tu equipo médico o llama al 112.");
      } else {
        UI.closeModal();
        UI.showToast("Deposición registrada");
      }
    };
  }

  function openHidratacionRapida() {
    const today = Store.todayISO();
    const profile = Store.getProfile();
    UI.openModal(`
      <button class="icon-btn modal-close" id="closeModalBtn">✕</button>
      <h2>Hidratación de hoy</h2>
      <div id="hydStatus" class="text-center" style="font-size:32px; font-weight:800; margin:14px 0;"></div>
      <div class="row wrap" style="justify-content:center;">
        <button class="btn secondary small" data-ml="100">+100 ml</button>
        <button class="btn secondary small" data-ml="250">+250 ml</button>
        <button class="btn secondary small" data-ml="500">+500 ml</button>
      </div>
    `);
    document.getElementById("closeModalBtn").onclick = UI.closeModal;
    const updateStatus = () => {
      document.getElementById("hydStatus").textContent = `${Store.getHydration(today)} / ${profile.objetivoHidratacionMl} ml`;
    };
    updateStatus();
    document.querySelectorAll("[data-ml]").forEach((b) => (b.onclick = () => { Store.addHydration(Number(b.dataset.ml), today); updateStatus(); }));
  }

  function mealDisplayName(m) {
    if (m.nombre) return m.nombre;
    const r = m.recetaId ? RECIPES.find((x) => x.id === m.recetaId) : null;
    return r ? r.n : m.label || "Comida";
  }

  function openValoracionComida() {
    const meals = Store.getDailyMeals().filter((m) => m.estado === "registrada");
    UI.openModal(`
      <button class="icon-btn modal-close" id="closeModalBtn">✕</button>
      <h2>¿Cómo te ha sentado una comida?</h2>
      ${meals.length ? `<div class="field"><label>Comida</label><select id="fMeal">${meals.map((m) => `<option value="${m.id}">${UI.escapeHtml(mealDisplayName(m))} (${m.hora || ""})</option>`).join("")}</select></div>`
        : `<p class="text-sm text-muted">No tienes comidas registradas hoy todavía; aun así puedes valorar cómo te sientes en general.</p>`}
      <div class="field"><label>¿Cómo te ha sentado en general?</label>
        <div class="row wrap" id="generalPills">
          ${["bien", "hinchazon", "gases", "dolor", "pesadez", "diarrea"].map((s) => `<span class="pill small" data-v="${s}">${s}</span>`).join("")}
        </div>
      </div>
      <div class="grid-2">
        <div class="field"><label>Energía (0-10)</label><input type="range" min="0" max="10" id="fEnergia" value="5" /></div>
        <div class="field"><label>¿Saciante?</label><select id="fSaciante"><option value="si">Sí</option><option value="parcial">Un poco</option><option value="no">No</option></select></div>
      </div>
      <button class="btn" id="saveFeedbackBtn" style="margin-top:8px;">Guardar valoración</button>
    `);
    document.getElementById("closeModalBtn").onclick = UI.closeModal;
    let sintomas = new Set();
    document.querySelectorAll("#generalPills .pill").forEach((p) => {
      p.onclick = () => {
        p.classList.toggle("selected");
        if (sintomas.has(p.dataset.v)) sintomas.delete(p.dataset.v);
        else sintomas.add(p.dataset.v);
      };
    });
    document.getElementById("saveFeedbackBtn").onclick = () => {
      const mealSelect = document.getElementById("fMeal");
      Store.addMealFeedback({
        mealId: mealSelect ? mealSelect.value : null,
        sintomas: Array.from(sintomas),
        energia: Number(document.getElementById("fEnergia").value),
        saciante: document.getElementById("fSaciante").value,
      });
      UI.closeModal();
      UI.showToast("Valoración guardada. Recuerda: no es una intolerancia confirmada por una sola coincidencia.");
    };
  }

  // Añadir/completar ingredientes de una comida YA registrada, sin tener
  // que volver a registrarla entera (punto 9, dic. 2026): recalcula y
  // guarda la estimación nutricional con el texto nuevo, igual que si se
  // hubiera escrito al registrar. Pensado sobre todo para comidas
  // registradas desde una receta planificada (ver js/views/miDia.js), que
  // a veces se comen con cambios respecto a la receta original.
  function openAddDetailsForMeal(mealId, dateISO, currentText) {
    UI.openModal(`
      <button class="icon-btn modal-close" id="closeModalBtn">✕</button>
      <h2>Completar ingredientes</h2>
      <p class="text-sm text-muted">Añade o corrige lo que realmente comiste (cantidades si las sabes); no hace falta volver a registrar la comida entera.</p>
      <div class="field"><label>Ingredientes y cantidades</label><textarea id="fDetalleIng" rows="4">${UI.escapeHtml(currentText || "")}</textarea></div>
      <button class="btn" id="saveDetalleBtn" style="margin-top:8px;">Guardar</button>
    `);
    document.getElementById("closeModalBtn").onclick = UI.closeModal;
    document.getElementById("saveDetalleBtn").onclick = () => {
      const texto = document.getElementById("fDetalleIng").value;
      const est = window.Nutrition ? Nutrition.estimateFromText(texto) : null;
      Store.updateDailyMeal(mealId, { nutritionEstimate: est }, dateISO);
      const entry = (Store.getDiaryEntries() || []).find((e) => e.mealId === mealId);
      if (entry) Store.updateDiaryEntry(entry.id, { comidas: texto, nutritionEstimate: est });
      else Store.addDiaryEntry({ fecha: dateISO, comidas: texto, mealId, nutritionEstimate: est });
      UI.closeModal();
      UI.showToast("Ingredientes actualizados");
      if (Router.getCurrentTab() === "dia") Router.render();
      if (Router.getCurrentTab() === "informe") Router.render();
    };
  }

  return { open, openMealPhotoEntry, openDeposicionRapida, openHidratacionRapida, openValoracionComida, showMealResultPanel, openAddDetailsForMeal };
})();

window.ViewRegistrar = ViewRegistrar;
