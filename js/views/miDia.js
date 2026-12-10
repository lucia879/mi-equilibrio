// Vista "Inicio": estado digestivo dinámico, línea temporal de comidas y
// accesos rápidos. No diagnostica brotes automáticamente.
const ViewMiDia = (() => {
  const STATE_LABELS = {
    bien: { label: "Bien", icon: "😊" },
    hinchazon: { label: "Hinchazón", icon: "🎈" },
    gases: { label: "Gases", icon: "💨" },
    dolor: { label: "Dolor abdominal", icon: "😣" },
    pesadez: { label: "Pesadez digestiva", icon: "🍽️" },
    diarrea: { label: "Diarrea", icon: "💧" },
    estrenimiento: { label: "Estreñimiento", icon: "🐌" },
    nauseas: { label: "Náuseas", icon: "🤢" },
    urgencia: { label: "Urgencia intestinal", icon: "🏃" },
    cansancio: { label: "Cansancio", icon: "🥱" },
    estres: { label: "Estrés", icon: "😤" },
    falta_energia: { label: "Falta de energía", icon: "🔋" },
    falta_apetito: { label: "Falta de apetito", icon: "🍽️" },
    posible_brote: { label: "Posible brote", icon: "⚠️" },
    brote_confirmado: { label: "Brote confirmado", icon: "🚨" },
  };
  const FOOD_KEY_MAP = {
    bien: "mantenimiento", hinchazon: "hinchazon", gases: "gases", dolor: "dolor", pesadez: "dolor",
    diarrea: "diarrea", estrenimiento: "estrenimiento", cansancio: "cansancio",
    posible_brote: "brote", brote_confirmado: "brote",
  };
  const SLOTS = [
    { v: "desayuno", label: "Desayuno", icon: "🍳" },
    { v: "media_manana", label: "Media mañana", icon: "🍎" },
    { v: "comida", label: "Comida", icon: "🍽️" },
    { v: "merienda", label: "Merienda", icon: "🫖" },
    { v: "cena_ligera", label: "Cena", icon: "🌙" },
  ];

  function dayHash(dateISO, salt = "") {
    let h = 0;
    const s = dateISO + salt;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return h;
  }

  function primaryFoodKey(sintomas) {
    if (!sintomas || !sintomas.length) return "mantenimiento";
    if (sintomas.includes("brote_confirmado") || sintomas.includes("posible_brote")) return "brote";
    for (const s of sintomas) if (FOOD_KEY_MAP[s]) return FOOD_KEY_MAP[s];
    return "mantenimiento";
  }
  function exerciseLevel(sintomas) {
    const fk = primaryFoodKey(sintomas);
    if (fk === "brote") return "brote";
    if (sintomas && sintomas.some((s) => ["hinchazon", "gases", "dolor", "diarrea", "cansancio", "estres"].includes(s))) return "leve";
    return "bien";
  }

  function render(container) {
    const today = Store.todayISO();
    const profile = Store.getProfile();
    const current = Store.getCurrentState(today);

    container.innerHTML = `
      <div class="row between" style="margin-bottom:4px;">
        <div>
          <h2 style="margin-bottom:2px;">Hola, ${UI.escapeHtml(profile.nombre || "")} 🌿</h2>
          <div class="text-muted text-sm">${UI.escapeHtml(UI.formatDateLong(today))}</div>
          <div class="text-sm" style="margin-top:4px;">Hoy también es un buen día para cuidarte.</div>
        </div>
      </div>

      ${backupReminderBanner()}

      <button class="rescue-btn" id="rescueBtn">🆘 Hoy no me encuentro bien</button>

      <div class="state-card" id="stateCard">
        <h3>¿Cómo te encuentras ahora?</h3>
        ${current
          ? `<div class="row wrap">${current.sintomas.map((s) => `<span class="pill small" style="background:rgba(255,255,255,0.55);">${STATE_LABELS[s]?.icon || ""} ${STATE_LABELS[s]?.label || s}</span>`).join("")}</div>
             <div class="text-sm" style="margin-top:6px;">Intensidad ${current.intensidad}/10 · actualizado a las ${current.hora}${current.evolucion ? " · " + ({ mejora: "mejorando 📈", empeora: "empeorando 📉", igual: "estable" }[current.evolucion]) : ""}</div>`
          : `<p class="text-sm">Todavía no has registrado cómo te encuentras hoy. Toca aquí para empezar.</p>`}
      </div>

      <div id="equilibrioCard"></div>

      <div class="section-title"><h2>Tus comidas de hoy</h2></div>
      <div class="card">
        <div class="meal-timeline" id="mealTimeline"></div>
      </div>

      <div id="dashboardCards"></div>

      <div class="section-title"><h2>Accesos rápidos</h2></div>
      <div class="quick-grid" id="quickGrid">
        ${quickTile("comida", "🍽️", "Mi comida")}
        ${quickTile("sintomas", "🌡️", "Mis síntomas")}
        ${quickTile("tupper", "🧺", "Mi tupper")}
        ${quickTile("snack", "🍪", "Un snack")}
        ${quickTile("cena", "🌙", "Mi cena")}
        ${quickTile("nevera", "🧊", "Mi nevera")}
        ${quickTile("ejercicio", "🧘", "Ejercicio")}
        ${quickTile("descansar", "🛋️", "Descansar")}
        ${quickTile("preguntar", "💬", "Preguntar")}
      </div>
    `;

    document.getElementById("rescueBtn").onclick = () => ViewRescate.open();
    document.getElementById("stateCard").onclick = () => openStateSheet();
    const goBackupBtn = document.getElementById("goBackupBtn");
    if (goBackupBtn) goBackupBtn.onclick = () => Router.navigate("perfil", "privacidad");
    document.querySelectorAll(".quick-tile").forEach((t) => (t.onclick = () => handleQuickTile(t.dataset.v, today, current)));

    ensureDailyMealsSeeded(today, current);
    renderMealTimeline(today);
    renderDashboardCards(today, current, profile);
    renderEquilibrioCard(today);
  }

  // ---------------- "TU EQUILIBRIO DE HOY" (punto 6) ----------------
  // Análisis automático (nutrición + hidratación + síntomas) diferenciado
  // de la valoración personal (⭐ "¿Cómo te ha sentado?"): aquí solo se
  // muestran cifras calculadas a partir de tus propios registros.
  function renderEquilibrioCard(today) {
    const box = document.getElementById("equilibrioCard");
    if (!box || !window.DailyAnalysis) return;
    const s = DailyAnalysis.buildTodaySummary(today);
    const macroBar = (label, value, max, color) => `
      <div class="row between text-sm" style="margin:4px 0 0;"><span>${label}</span><span class="text-muted">${value} g</span></div>
      <div style="background:var(--border); border-radius:6px; height:7px; overflow:hidden;">
        <div style="background:${color}; height:100%; width:${UI.clamp((value / max) * 100, 0, 100)}%;"></div>
      </div>`;
    const siguienteHtml = s.siguiente
      ? s.siguiente.receta
        ? `<div class="text-sm" style="margin-top:8px;">🍽️ <strong>Para ${(s.siguiente.meal.label || s.siguiente.meal.slot).toLowerCase()}:</strong> ${UI.escapeHtml(s.siguiente.receta.n)}${s.siguiente.usaDespensaUrgente ? " (usa algo de tu despensa que caduca pronto)" : ""} <a href="#" id="verSiguienteBtn">ver</a></div>`
        : `<div class="text-sm text-muted" style="margin-top:8px;">Todavía te queda ${(s.siguiente.meal.label || s.siguiente.meal.slot).toLowerCase()} por registrar.</div>`
      : `<div class="text-sm text-muted" style="margin-top:8px;">Todas las comidas de hoy están registradas.</div>`;
    box.innerHTML = `
      <div class="card" id="equilibrioInner" style="cursor:pointer;">
        <div class="row between" style="align-items:center;"><h3 style="margin:0;">🌿 Tu equilibrio de hoy</h3><span class="text-sm text-muted">Análisis automático ›</span></div>
        <p class="text-sm" style="margin:4px 0 0;">${s.resumen.map((t) => UI.escapeHtml(t)).join(" ")}</p>
        ${s.hasData ? `
          <div class="grid-2" style="margin-top:8px; gap:10px;">
            ${macroBar("Proteína", s.totals.prot, 80, "var(--accent-2)")}
            ${macroBar("Fibra", s.totals.fibra, 30, "var(--sage)")}
          </div>` : ""}
        ${siguienteHtml}
      </div>`;
    const inner = document.getElementById("equilibrioInner");
    if (inner) inner.onclick = (ev) => { if (ev.target.id !== "verSiguienteBtn") Router.navigate("informe"); };
    const verBtn = document.getElementById("verSiguienteBtn");
    if (verBtn) verBtn.onclick = (ev) => { ev.preventDefault(); ev.stopPropagation(); ViewAlimentacion.openRecipe(s.siguiente.receta.id); };
  }

  function quickTile(v, icon, label) {
    return `<div class="quick-tile" data-v="${v}"><span class="q-icon">${icon}</span><span class="q-label">${label}</span></div>`;
  }

  function handleQuickTile(v, today, current) {
    const foodKey = primaryFoodKey(current && current.sintomas);
    const findBySlot = (slot) => {
      const meals = Store.getDailyMeals(today);
      const m = meals.find((x) => x.slot === slot);
      return m && m.recetaId ? RECIPES.find((r) => r.id === m.recetaId) : null;
    };
    if (v === "comida") { const r = findBySlot("comida"); r ? ViewAlimentacion.openRecipe(r.id) : Router.navigate("alimentacion"); }
    else if (v === "sintomas") openStateSheet();
    else if (v === "tupper") Router.navigate("alimentacion", "tuppers");
    else if (v === "snack") { const pool = RECIPES.filter((r) => r.cat.includes("snack_dulce") || r.cat.includes("media_manana")); ViewAlimentacion.openRecipe(pool[dayHash(today, "snack") % pool.length].id); }
    else if (v === "cena") { const r = findBySlot("cena_ligera"); r ? ViewAlimentacion.openRecipe(r.id) : Router.navigate("alimentacion"); }
    else if (v === "nevera") Router.navigate("pantry");
    else if (v === "ejercicio") Router.navigate("ejercicio");
    else if (v === "descansar") openDescansoGuide();
    else if (v === "preguntar") ViewAsistente.open();
  }

  function openDescansoGuide() {
    const g = QUICK_GUIDES.muy_cansada;
    UI.openModal(`
      <button class="icon-btn modal-close" id="closeModalBtn">✕</button>
      <h2>🛋️ Un momento para descansar</h2>
      <p class="text-sm">${UI.escapeHtml(WELLNESS_CATEGORIES.descanso.consejo)}</p>
      <h3>${UI.escapeHtml(g.titulo)}</h3>
      <ul>${g.autocuidado.map((a) => `<li>${UI.escapeHtml(a)}</li>`).join("")}</ul>
      <button class="btn secondary" id="goRelax">Ver una sesión guiada de respiración (5 min)</button>
    `);
    document.getElementById("closeModalBtn").onclick = UI.closeModal;
    document.getElementById("goRelax").onclick = () => { UI.closeModal(); ViewEjercicio.openRoutine("e2"); };
  }

  // ---------------- ESTADO DIGESTIVO DINÁMICO ----------------
  function openStateSheet() {
    const today = Store.todayISO();
    const prev = Store.getCurrentState(today);
    let selected = new Set(prev ? prev.sintomas : []);
    UI.openModal(`
      <button class="icon-btn modal-close" id="closeModalBtn">✕</button>
      <h2>¿Cómo te encuentras ahora?</h2>
      <p class="text-sm text-muted">Puedes marcar varios a la vez. Esto no sustituye una valoración médica ni diagnostica un brote.</p>
      <div class="row wrap" id="statePills">
        ${Object.entries(STATE_LABELS).map(([k, v]) => `<span class="pill small ${selected.has(k) ? "selected" : ""}" data-v="${k}">${v.icon} ${v.label}</span>`).join("")}
      </div>
      <div class="field" style="margin-top:12px;"><label>Intensidad: <span id="vInt">${prev ? prev.intensidad : 0}</span>/10</label>
        <input type="range" min="0" max="10" id="fIntensidad" value="${prev ? prev.intensidad : 0}" />
      </div>
      <div class="field"><label>Duración aproximada</label>
        <select id="fDuracion">
          ${["unos minutos", "menos de 1 hora", "1-2 horas", "varias horas", "todo el día"].map((d) => `<option ${prev && prev.duracion === d ? "selected" : ""}>${d}</option>`).join("")}
        </select>
      </div>
      <div class="field"><label>Observaciones (opcional)</label><textarea id="fNotas"></textarea></div>
      <button class="btn" id="saveStateBtn" style="margin-top:8px;">Guardar</button>
    `);
    document.getElementById("closeModalBtn").onclick = UI.closeModal;
    document.querySelectorAll("#statePills .pill").forEach((p) => {
      p.onclick = () => {
        p.classList.toggle("selected");
        if (selected.has(p.dataset.v)) selected.delete(p.dataset.v);
        else selected.add(p.dataset.v);
      };
    });
    document.getElementById("fIntensidad").oninput = (e) => {
      document.getElementById("vInt").textContent = e.target.value;
    };
    document.getElementById("saveStateBtn").onclick = () => {
      if (!selected.size) return UI.showToast("Selecciona al menos un síntoma");
      const entry = Store.addSymptomEntry({
        sintomas: Array.from(selected),
        intensidad: Number(document.getElementById("fIntensidad").value),
        duracion: document.getElementById("fDuracion").value,
        notas: document.getElementById("fNotas").value,
      }, today);
      UI.closeModal();
      showSuggestionPanel(entry, today);
    };
  }

  function showSuggestionPanel(entry, today) {
    const foodKey = primaryFoodKey(entry.sintomas);
    const exLevel = exerciseLevel(entry.sintomas);
    const guide = SYMPTOM_FOOD_GUIDE[foodKey] || SYMPTOM_FOOD_GUIDE.mantenimiento;
    UI.openModal(`
      <button class="icon-btn modal-close" id="closeModalBtn">✕</button>
      <h2>He revisado tus recomendaciones</h2>
      <p class="text-sm text-muted">Según lo que acabas de registrar, estos son los motivos y los cambios sugeridos para el resto del día:</p>
      <div class="card flat">
        <p class="text-sm">🍽️ Cocciones recomendadas ahora: ${UI.escapeHtml(guide.coccion.join(", "))}</p>
        <p class="text-sm">🧘 Nivel de ejercicio sugerido: ${exLevel === "brote" ? "descanso / movimiento muy suave" : exLevel === "leve" ? "bajo impacto" : "según tu capacidad habitual"}</p>
      </div>
      <div class="row">
        <button class="btn" id="acceptBtn">Aplicar estos cambios</button>
        <button class="btn secondary" id="rejectBtn">Mantener lo de antes</button>
      </div>
    `);
    document.getElementById("closeModalBtn").onclick = () => { UI.closeModal(); Router.render(); };
    document.getElementById("acceptBtn").onclick = () => { UI.closeModal(); Router.render(); };
    document.getElementById("rejectBtn").onclick = () => {
      Store.markSymptomEntryApplied(entry.id, false, today);
      UI.closeModal();
      Router.render();
    };
  }

  function activeStateForRecommendations(today) {
    const list = Store.getSymptomTimeline(today);
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i].aplicado !== false) return list[i];
    }
    return null;
  }

  // ---------------- LÍNEA TEMPORAL DE COMIDAS ----------------
  function ensureDailyMealsSeeded(today, current) {
    if (Store.getDailyMeals(today).length) return;
    const foodKey = primaryFoodKey(current && current.sintomas);
    const seed = dayHash(today);
    const profile = Store.getProfile();
    const meals = SLOTS.map((slot, i) => {
      const pool = RECIPES.filter((r) => r.estados.includes(foodKey) && r.cat.includes(slot.v === "cena_ligera" ? "cena_ligera" : slot.v));
      const fallback = RECIPES.filter((r) => r.cat.includes(slot.v === "cena_ligera" ? "cena_ligera" : slot.v));
      const list = pool.length ? pool : fallback;
      const r = list.length ? list[(seed + i * 11) % list.length] : null;
      return {
        id: Store.uid(), slot: slot.v, label: slot.label, icon: slot.icon,
        hora: slot.v === "desayuno" ? profile.horaDesayuno : "",
        recetaId: r ? r.id : null, estado: "pendiente",
      };
    });
    Store.saveDailyMeals(meals, today);
  }

  function renderMealTimeline(today) {
    const box = document.getElementById("mealTimeline");
    const meals = Store.getDailyMeals(today);
    if (!meals.length) { box.innerHTML = `<p class="text-muted text-sm">Sin comidas planificadas.</p>`; return; }
    box.innerHTML = meals
      .map((m) => {
        const r = m.recetaId ? RECIPES.find((x) => x.id === m.recetaId) : null;
        const fotoHtml = m.fotoId
          ? `<img data-photo-id="${m.fotoId}" style="width:100%;height:100%;object-fit:cover;border-radius:12px;" />`
          : m.fotoDataUrl
          ? `<img src="${m.fotoDataUrl}" style="width:100%;height:100%;object-fit:cover;border-radius:12px;" />`
          : r ? r.icon : m.icon || "🍽️";
        return `<div class="meal-row">
          <div class="meal-hora">${m.hora || ""}</div>
          <div class="meal-photo">${fotoHtml}</div>
          <div class="meal-info">
            <h4>${UI.escapeHtml(m.nombre || (r ? r.n : m.label))}</h4>
            <span class="meal-badge ${m.estado}">${m.estado === "registrada" ? "Registrada" : "Pendiente"}</span>
          </div>
          <div class="col" style="gap:4px;">
            ${m.estado === "pendiente" ? `<button class="btn secondary small" data-change="${m.id}">Cambiar</button><button class="btn small" data-done="${m.id}">Registrar</button>`
              : `<button class="btn ghost small" data-detalle="${m.id}">✏️ Completar</button><button class="btn ghost small" data-rate="${m.id}">Valorar</button>`}
          </div>
        </div>`;
      })
      .join("");
    if (window.Photos) Photos.hydrate(box);
    box.querySelectorAll("[data-change]").forEach((b) => (b.onclick = () => changeMeal(b.dataset.change, today)));
    box.querySelectorAll("[data-done]").forEach((b) => (b.onclick = () => {
      const mealId = b.dataset.done;
      const meal = meals.find((m) => m.id === mealId);
      const receta = meal && meal.recetaId ? RECIPES.find((x) => x.id === meal.recetaId) : null;
      const nutritionEstimate = receta && window.Nutrition ? Nutrition.estimateFromRecipe(receta) : null;
      Store.updateDailyMeal(mealId, { estado: "registrada", hora: new Date().toTimeString().slice(0, 5), nutritionEstimate }, today);
      if (receta) {
        Store.addDiaryEntry({ fecha: today, comidas: `${receta.n}. ${receta.ing.join(", ")}`, mealId, nutritionEstimate });
      }
      renderMealTimeline(today);
      UI.showToast("Comida registrada");
      if (window.ViewRegistrar) ViewRegistrar.showMealResultPanel(receta ? receta.n : (meal && meal.nombre) || "Comida", nutritionEstimate, today);
    }));
    box.querySelectorAll("[data-rate]").forEach((b) => (b.onclick = () => ViewRegistrar.openValoracionComida()));
    box.querySelectorAll("[data-detalle]").forEach((b) => (b.onclick = () => {
      const id = b.dataset.detalle;
      const entry = (Store.getDiaryEntries() || []).find((e) => e.mealId === id);
      const actual = entry ? entry.comidas.replace(/^[^.]*\.\s*/, "") : "";
      ViewRegistrar.openAddDetailsForMeal(id, today, actual);
    }));
  }

  function changeMeal(id, today) {
    const meals = Store.getDailyMeals(today);
    const meal = meals.find((m) => m.id === id);
    const slotCat = meal.slot === "cena_ligera" ? "cena_ligera" : meal.slot;
    const pool = RECIPES.filter((r) => r.cat.includes(slotCat) && r.id !== meal.recetaId);
    if (!pool.length) return UI.showToast("No hay más alternativas para esta comida");
    const next = pool[Math.floor(Math.random() * pool.length)];
    Store.updateDailyMeal(id, { recetaId: next.id }, today);
    renderMealTimeline(today);
  }

  // ---------------- TARJETAS DEL PANEL ----------------
  function renderDashboardCards(today, current, profile) {
    const area = document.getElementById("dashboardCards");
    const modoSencillo = Store.getSettings().modoSencillo;
    const active = activeStateForRecommendations(today) || current;
    const foodKey = primaryFoodKey(active && active.sintomas);
    const exLevel = exerciseLevel(active && active.sintomas);
    const seed = dayHash(today);
    const tupperReceta = pickTupper(foodKey, seed);
    const rutina = pickExercise(exLevel, seed);
    const hidratacionMl = Store.getHydration(today);
    const objetivo = profile.objetivoHidratacionMl || 2000;
    const dayOfYear = Math.floor((new Date(today) - new Date(today.slice(0, 4) + "-01-01")) / 86400000);
    const consejo = DAILY_TIPS[dayOfYear % DAILY_TIPS.length];
    const safety = checkSafety(active);

    area.innerHTML = `
      ${safety ? `<div class="banner ${safety.nivel === "urgente" ? "red" : "orange"}">⚠️ <div><strong>${UI.escapeHtml(safety.titulo)}</strong><br>${UI.escapeHtml(safety.accion)}</div></div>` : ""}

      ${tupperReceta ? `<div class="card"><h3>Tupper de tu próximo día de oficina</h3>${recipeMiniRow(tupperReceta)}</div>` : ""}

      <div class="card"><h3>Ejercicio recomendado</h3>${rutina ? exerciseMiniRow(rutina) : `<p class="text-muted text-sm">Hoy prioriza el descanso.</p>`}</div>

      <div class="card">
        <h3>Hidratación</h3>
        <div class="row between"><span>${hidratacionMl} ml / ${objetivo} ml</span><span>${Math.round((hidratacionMl / objetivo) * 100)}%</span></div>
        <div style="background:var(--border); border-radius:8px; height:10px; overflow:hidden; margin:8px 0;">
          <div style="background:var(--accent); height:100%; width:${UI.clamp((hidratacionMl / objetivo) * 100, 0, 100)}%;"></div>
        </div>
        <div class="row">
          <button class="btn secondary small" id="addWater250">+250 ml</button>
          <button class="btn secondary small" id="addWater100">+100 ml</button>
        </div>
      </div>

      <div class="card"><h3>Medicación de hoy</h3><div id="medsToday"></div></div>
      ${modoSencillo ? "" : `
      <div class="card"><h3>Pauta de bienestar</h3><p>${UI.escapeHtml(WELLNESS_CATEGORIES[pickWellnessCategory(active)].consejo)}</p></div>
      <div class="card"><h3>Consejo del día</h3><p>💡 ${UI.escapeHtml(consejo)}</p></div>
      <div class="card"><h3>Tareas saludables pendientes</h3><div id="tasksList"></div></div>`}
    `;
    renderMedsToday(today);
    if (!modoSencillo) renderTasks(getTodayTasks(today), today);
    document.getElementById("addWater250").onclick = () => { Store.addHydration(250, today); renderDashboardCards(today, current, profile); };
    document.getElementById("addWater100").onclick = () => { Store.addHydration(100, today); renderDashboardCards(today, current, profile); };
    area.querySelectorAll("[data-open-recipe]").forEach((el) => { el.onclick = () => ViewAlimentacion.openRecipe(el.dataset.openRecipe); });
    area.querySelectorAll("[data-open-routine]").forEach((el) => { el.onclick = () => ViewEjercicio.openRoutine(el.dataset.openRoutine); });
  }

  function backupReminderBanner() {
    const settings = Store.getSettings();
    if (settings.recordatorios === false) return "";
    const last = settings.ultimaCopiaSeguridad;
    const dias = last ? Math.floor((Date.now() - new Date(last).getTime()) / 86400000) : null;
    if (dias !== null && dias < 30) return "";
    const texto = dias === null
      ? "Todavía no has hecho ninguna copia de seguridad de tus datos."
      : `Tu última copia de seguridad es de hace ${dias} días.`;
    return `<div class="banner orange" style="margin-bottom:10px;">⏰ <div>${texto} <button class="btn ghost small" id="goBackupBtn" style="margin-top:6px;">Hacer copia ahora</button></div></div>`;
  }
  function pickWellnessCategory(state) {
    if (!state) return "digestiones";
    const map = { bien: "recuperacion", hinchazon: "digestiones", dolor: "respiracion", diarrea: "hidratacion", cansancio: "cansancio", estres: "respiracion", posible_brote: "descanso", brote_confirmado: "descanso" };
    return (state.sintomas || []).map((s) => map[s]).find(Boolean) || "digestiones";
  }
  // Esta tarjeta sugiere la COMIDA del tupper de hoy, no un snack: exigir
  // también "comida" (plato principal) además de "tupper: true" evita que
  // se sugiera una galleta o una bolita energética como comida del
  // mediodía (mismo fallo real, y mismo criterio, que en
  // js/views/alimentacion.js → esComidaPrincipalParaTupper).
  function pickTupper(foodKey, seed) {
    const esComidaTupper = (r) => r.tupper && Array.isArray(r.cat) && r.cat.includes("comida");
    const pool = RECIPES.filter((r) => esComidaTupper(r) && (r.estados.includes(foodKey) || foodKey === "mantenimiento"));
    const list = pool.length ? pool : RECIPES.filter(esComidaTupper);
    return list.length ? list[seed % list.length] : null;
  }
  function pickExercise(nivel, seed) {
    const pool = EXERCISES.filter((e) => e.nivel === nivel);
    return pool.length ? pool[seed % pool.length] : null;
  }
  function recipeMiniRow(r) {
    return `<div class="recipe-card" style="cursor:pointer;" data-open-recipe="${r.id}">
      <div class="recipe-thumb">${r.icon}</div>
      <div class="recipe-info"><h4>${UI.escapeHtml(r.n)}</h4><div class="recipe-meta">⏱ ${r.t} min · ${r.kcal} kcal</div></div>
    </div>`;
  }
  function exerciseMiniRow(ex) {
    return `<div class="recipe-card" style="cursor:pointer;" data-open-routine="${ex.id}">
      <div class="recipe-thumb">${ex.icon}</div>
      <div class="recipe-info"><h4>${UI.escapeHtml(ex.n)}</h4><div class="recipe-meta">⏱ ${ex.duracion} min · Intensidad ${ex.intensidad}</div></div>
    </div>`;
  }
  function renderMedsToday(today) {
    const box = document.getElementById("medsToday");
    const meds = Store.getMeds();
    const log = Store.getMedLog();
    if (!meds.length) { box.innerHTML = `<p class="text-muted text-sm">No tienes medicación registrada. Añádela en <a href="#perfil/medicacion">Medicación</a>.</p>`; return; }
    box.innerHTML = meds.map((m) => {
      const taken = log.some((l) => l.key === `${m.id}_${today}`);
      return `<div class="checkbox-row ${taken ? "done" : ""}"><input type="checkbox" data-med="${m.id}" ${taken ? "checked" : ""} /><span class="label">${UI.escapeHtml(m.nombre)} ${m.dosis ? "· " + UI.escapeHtml(m.dosis) : ""} ${m.hora ? "· " + UI.escapeHtml(m.hora) : ""}</span></div>`;
    }).join("");
    box.querySelectorAll("input[data-med]").forEach((input) => {
      input.onchange = () => {
        if (input.checked) Store.logMedTaken(input.dataset.med, today);
        else Store.unlogMedTaken(input.dataset.med, today);
        input.closest(".checkbox-row").classList.toggle("done", input.checked);
      };
    });
  }
  function getTodayTasks(today) {
    let tasks = Store.getTasks(today);
    if (!tasks.length) {
      tasks = [
        { id: "t2", label: "Beber agua suficiente", done: false },
        { id: "t3", label: "Tomar la medicación pautada", done: false },
        { id: "t4", label: "Hacer el ejercicio recomendado", done: false },
        { id: "t5", label: "Anotar algo en el diario digestivo", done: false },
      ];
      Store.saveTasks(tasks, today);
    }
    return tasks;
  }
  function renderTasks(tasks, today) {
    const box = document.getElementById("tasksList");
    box.innerHTML = tasks.map((t) => `<div class="checkbox-row ${t.done ? "done" : ""}"><input type="checkbox" data-task="${t.id}" ${t.done ? "checked" : ""} /><span class="label">${UI.escapeHtml(t.label)}</span></div>`).join("")
      + `<button class="btn ghost small" id="addTaskBtn" style="margin-top:8px;">+ Añadir tarea</button>`;
    box.querySelectorAll("input[data-task]").forEach((input) => {
      input.onchange = () => {
        const updated = tasks.map((t) => (t.id === input.dataset.task ? { ...t, done: input.checked } : t));
        Store.saveTasks(updated, today);
        input.closest(".checkbox-row").classList.toggle("done", input.checked);
      };
    });
    document.getElementById("addTaskBtn").onclick = () => {
      const label = prompt("Nueva tarea saludable:");
      if (!label) return;
      const updated = [...tasks, { id: Store.uid(), label, done: false }];
      Store.saveTasks(updated, today);
      renderTasks(updated, today);
    };
  }
  function checkSafety(state) {
    if (!state) return null;
    if (state.sintomas && state.sintomas.includes("brote_confirmado")) return { titulo: "Brote confirmado", nivel: "atencion", accion: "Sigue las indicaciones de tu equipo médico. Ante signos de alarma, contacta cuanto antes o llama al 112." };
    if (state.intensidad >= 8) return { titulo: "Intensidad muy alta registrada", nivel: "urgente", accion: "Si el malestar es muy intenso o progresivo, contacta con tu equipo médico; si es grave, acude a urgencias o llama al 112." };
    return null;
  }

  return { render, openStateSheet, primaryFoodKey, exerciseLevel };
})();

window.ViewMiDia = ViewMiDia;
