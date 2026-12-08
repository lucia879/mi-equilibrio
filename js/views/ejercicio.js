// Vista "Ejercicio": rutinas filtrables y temporizador guiado.
const ViewEjercicio = (() => {
  let activeGrupo = "mover";
  let filterNivel = "todas";
  let filterDuracion = "todas";

  const NIVEL_LABELS = { bien: "😊 Cuando estoy bien", leve: "🎈 Molestias leves", brote: "🛌 Brote / reposo" };

  function render(container) {
    container.innerHTML = `
      <div class="tabs">
        <span class="pill ${activeGrupo === "mover" ? "selected" : ""}" data-grupo="mover">🧘 Mover el cuerpo</span>
        <span class="pill ${activeGrupo === "relajacion" ? "selected" : ""}" data-grupo="relajacion">😮‍💨 Relajación y descanso</span>
        <span class="pill ${activeGrupo === "sueno" ? "selected" : ""}" data-grupo="sueno">😴 Sueño</span>
      </div>
      <div id="ejercicioGrupoBox"></div>
    `;
    document.querySelectorAll("[data-grupo]").forEach((p) => (p.onclick = () => { activeGrupo = p.dataset.grupo; render(container); }));
    const box = document.getElementById("ejercicioGrupoBox");
    if (activeGrupo === "sueno") return renderSueno(box);

    box.innerHTML = `
      <div class="card">
        <h3>¿Cómo te encuentras para moverte hoy?</h3>
        <div class="tabs" id="nivelFilters">
          <span class="pill small ${filterNivel === "todas" ? "selected" : ""}" data-v="todas">Todas</span>
          ${Object.entries(NIVEL_LABELS).map(([k, v]) => `<span class="pill small ${filterNivel === k ? "selected" : ""}" data-v="${k}">${v}</span>`).join("")}
        </div>
        <div class="tabs" id="durFilters">
          <span class="pill small ${filterDuracion === "todas" ? "selected" : ""}" data-v="todas">Cualquier duración</span>
          ${[5, 10, 15, 20, 30, 45].map((d) => `<span class="pill small ${filterDuracion === String(d) ? "selected" : ""}" data-v="${d}">${d} min</span>`).join("")}
        </div>
      </div>
      <div id="exList" class="col"></div>
    `;
    document.querySelectorAll("#nivelFilters .pill").forEach((p) => (p.onclick = () => { filterNivel = p.dataset.v; render(container); }));
    document.querySelectorAll("#durFilters .pill").forEach((p) => (p.onclick = () => { filterDuracion = p.dataset.v; render(container); }));
    renderList();
  }

  function renderList() {
    const log = Store.getExerciseLog();
    const today = Store.todayISO();
    let list = EXERCISES.filter((e) => {
      if (activeGrupo === "relajacion" && e.tipo !== "relajacion") return false;
      if (activeGrupo === "mover" && e.tipo === "relajacion") return false;
      if (filterNivel !== "todas" && e.nivel !== filterNivel) return false;
      if (filterDuracion !== "todas" && String(e.duracion) !== filterDuracion) return false;
      return true;
    });
    const box = document.getElementById("exList");
    if (!list.length) {
      box.innerHTML = `<div class="empty-state"><div class="big">🧘</div><p>No hay rutinas con estos filtros.</p></div>`;
      return;
    }
    box.innerHTML = list
      .map((e) => {
        const doneToday = log.some((l) => l.rutinaId === e.id && l.fecha === today);
        return `<div class="card flat recipe-card" style="cursor:pointer;" data-id="${e.id}">
          <div class="recipe-thumb">${e.icon}</div>
          <div class="recipe-info">
            <h4>${UI.escapeHtml(e.n)}</h4>
            <div class="recipe-meta">⏱ ${e.duracion} min · Intensidad ${e.intensidad} ${doneToday ? "· ✅ hecha hoy" : ""}</div>
          </div>
        </div>`;
      })
      .join("");
    box.querySelectorAll(".recipe-card").forEach((card) => (card.onclick = () => openRoutine(card.dataset.id)));
  }

  // ---------------- SUEÑO (registro manual) ----------------
  function renderSueno(box) {
    const log = Store.getSleepLog().slice(-14);
    box.innerHTML = `
      <div class="banner orange">⚠️ Esta app es una página web (PWA) y no puede leer datos de Apple Salud, Google Fit ni de un reloj/pulsera automáticamente: solo puede guardar lo que registres tú misma a mano aquí.</div>
      <div class="card">
        <h3>Registrar sueño de hoy</h3>
        <div class="grid-2">
          <div class="field"><label>Horas dormidas</label><input type="number" min="0" max="14" step="0.5" id="fHoras" /></div>
          <div class="field"><label>Calidad</label><select id="fCalidad"><option value="buena">Buena</option><option value="regular">Regular</option><option value="mala">Mala</option></select></div>
        </div>
        <div class="field"><label>Notas (opcional)</label><input type="text" id="fNotasSueno" placeholder="Ej. me he despertado varias veces" /></div>
        <button class="btn" id="saveSuenoBtn">Guardar</button>
      </div>
      <div class="card">
        <h3>Últimos 14 días</h3>
        <div id="chartSueno"></div>
      </div>
    `;
    document.getElementById("saveSuenoBtn").onclick = () => {
      const horas = Number(document.getElementById("fHoras").value);
      if (!horas) return UI.showToast("Indica las horas dormidas");
      Store.addSleepEntry({ horas, calidad: document.getElementById("fCalidad").value, notas: document.getElementById("fNotasSueno").value });
      UI.showToast("Sueño registrado");
      renderSueno(box);
    };
    const chartBox = document.getElementById("chartSueno");
    chartBox.innerHTML = log.length
      ? Charts.barChart({ data: log.map((s) => ({ label: UI.formatDateShort(s.fecha), value: s.horas })), color: "var(--accent-2)" })
      : `<p class="text-muted text-sm">Sin registros todavía.</p>`;
  }

  function parseSeconds(str) {
    if (!str) return null;
    const minMatch = str.match(/([\d.,]+)\s*min/);
    if (minMatch) return Math.round(parseFloat(minMatch[1].replace(",", ".")) * 60);
    const secMatch = str.match(/([\d.,]+)\s*s/);
    if (secMatch) return Math.round(parseFloat(secMatch[1].replace(",", ".")));
    return null;
  }

  let timerState = null;

  document.addEventListener("fullscreenchange", () => {
    const sheet = document.getElementById("modalSheet");
    if (sheet && !document.fullscreenElement) sheet.classList.remove("fullscreen-training");
  });

  function openRoutine(id) {
    const ex = EXERCISES.find((x) => x.id === id);
    if (!ex) return;
    const fav = Store.getFavorites();
    UI.openModal(`
      <button class="icon-btn modal-close" id="closeModalBtn">✕</button>
      <div style="font-size:52px; text-align:center;">${ex.icon}</div>
      <h2 class="text-center">${UI.escapeHtml(ex.n)}</h2>
      <div class="row wrap" style="justify-content:center; margin-bottom:10px;">
        <span class="pill small tag">⏱ ${ex.duracion} min</span>
        <span class="pill small tag">Intensidad ${ex.intensidad}</span>
        <span class="pill small tag">${NIVEL_LABELS[ex.nivel]}</span>
      </div>
      <div class="row" style="justify-content:center; margin-bottom:14px;">
        <button class="btn secondary small" id="favBtn">${fav.rutinas.includes(ex.id) ? "⭐ En favoritas" : "☆ Añadir a favoritas"}</button>
        <button class="btn secondary small" id="fullscreenBtn">⛶ Pantalla completa</button>
      </div>

      ${ex.cuandoEvitar ? `<div class="banner orange">⚠️ ${UI.escapeHtml(ex.cuandoEvitar)}</div>` : ""}

      <div class="card flat" id="timerCard"></div>

      <h3>Ejercicios de la rutina</h3>
      <div class="col">
        ${ex.ejercicios.map((e, i) => `<div class="list-item" id="exRow${i}"><div><strong>${i + 1}. ${UI.escapeHtml(e.nombre)}</strong><div class="text-sm text-muted">${UI.escapeHtml(e.dur)} ${e.desc ? "· " + UI.escapeHtml(e.desc) : ""}</div></div></div>`).join("")}
      </div>

      ${ex.alternativas && ex.alternativas.length ? `<h3>Alternativas</h3><ul>${ex.alternativas.map((a) => `<li>${UI.escapeHtml(a)}</li>`).join("")}</ul>` : ""}

      <button class="btn" id="completeBtn" style="margin-top:14px;">✅ Marcar como completada hoy</button>
    `, { onClose: stopTimer });

    renderTimer(ex, 0);

    document.getElementById("closeModalBtn").onclick = UI.closeModal;
    document.getElementById("favBtn").onclick = (e) => {
      const isFav = Store.toggleFavorite("rutinas", ex.id);
      e.target.textContent = isFav ? "⭐ En favoritas" : "☆ Añadir a favoritas";
    };
    document.getElementById("fullscreenBtn").onclick = async () => {
      const sheet = document.getElementById("modalSheet");
      try {
        if (!document.fullscreenElement) {
          await sheet.requestFullscreen();
          sheet.classList.add("fullscreen-training");
        } else {
          await document.exitFullscreen();
        }
      } catch (e) {
        UI.showToast("Tu navegador no permite pantalla completa aquí; prueba a girar el móvil o acercar la pantalla.");
      }
    };
    document.getElementById("completeBtn").onclick = () => {
      Store.logExerciseCompleted(ex.id);
      UI.showToast("¡Rutina marcada como completada! 💪");
      UI.closeModal();
    };
  }

  function stopTimer() {
    if (timerState && timerState.interval) clearInterval(timerState.interval);
    timerState = null;
  }

  function renderTimer(ex, stepIndex) {
    stopTimer();
    const step = ex.ejercicios[stepIndex];
    const seconds = parseSeconds(step.dur);
    const card = document.getElementById("timerCard");
    if (!card) return;
    document.querySelectorAll(".list-item").forEach((r) => r.style.background = "");
    const activeRow = document.getElementById(`exRow${stepIndex}`);
    if (activeRow) activeRow.style.background = "var(--surface-2)";

    timerState = { remaining: seconds || 0, running: false, interval: null, stepIndex };

    card.innerHTML = `
      <div class="row between"><strong>Paso ${stepIndex + 1} de ${ex.ejercicios.length}</strong><span class="text-sm text-muted">${UI.escapeHtml(step.nombre)}</span></div>
      <div class="text-center" style="font-size:40px; font-weight:800; margin:10px 0;">${seconds ? formatTime(seconds) : step.dur}</div>
      <div class="row">
        ${seconds ? `<button class="btn secondary small" id="playPauseBtn">▶️ Iniciar</button>` : `<span class="text-sm text-muted">Ejercicio por repeticiones: márcalo cuando lo termines.</span>`}
        <button class="btn secondary small" id="prevStepBtn" ${stepIndex === 0 ? "disabled" : ""}>⏮ Anterior</button>
        <button class="btn small" id="nextStepBtn">${stepIndex === ex.ejercicios.length - 1 ? "Terminar ✓" : "Siguiente ⏭"}</button>
      </div>
    `;
    if (seconds) {
      document.getElementById("playPauseBtn").onclick = () => togglePlay(ex, stepIndex);
    }
    document.getElementById("prevStepBtn").onclick = () => renderTimer(ex, stepIndex - 1);
    document.getElementById("nextStepBtn").onclick = () => {
      if (stepIndex < ex.ejercicios.length - 1) renderTimer(ex, stepIndex + 1);
      else {
        stopTimer();
        UI.showToast("¡Rutina terminada! No olvides marcarla como completada.");
      }
    };
  }

  function togglePlay(ex, stepIndex) {
    const btn = document.getElementById("playPauseBtn");
    if (!timerState) return;
    if (timerState.running) {
      clearInterval(timerState.interval);
      timerState.running = false;
      btn.textContent = "▶️ Continuar";
      return;
    }
    timerState.running = true;
    btn.textContent = "⏸ Pausar";
    timerState.interval = setInterval(() => {
      timerState.remaining -= 1;
      const display = document.querySelector("#timerCard div[style*='font-size:40px']");
      if (display) display.textContent = formatTime(Math.max(timerState.remaining, 0));
      if (timerState.remaining <= 0) {
        clearInterval(timerState.interval);
        timerState.running = false;
        playBeep();
        if (stepIndex < ex.ejercicios.length - 1) renderTimer(ex, stepIndex + 1);
        else UI.showToast("¡Rutina terminada! No olvides marcarla como completada.");
      }
    }, 1000);
  }

  function formatTime(s) {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${String(m).padStart(1, "0")}:${String(sec).padStart(2, "0")}`;
  }

  function playBeep() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = 880;
      osc.connect(gain);
      gain.connect(ctx.destination);
      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      osc.start();
      osc.stop(ctx.currentTime + 0.3);
    } catch (e) { /* audio no disponible */ }
  }

  return { render, openRoutine };
})();

window.ViewEjercicio = ViewEjercicio;
