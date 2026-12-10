// "Tu equilibrio de hoy" → informe completo (punto 6): hoy / semana / mes,
// a partir siempre de datos ya guardados en el dispositivo (nutrición
// estimada al registrar cada comida, hidratación, diario, valoraciones).
// Todo "análisis automático" aquí se distingue siempre de "tu valoración
// personal" (⭐ "¿Cómo te ha sentado?"), y ningún número es una cifra
// médica: es una orientación calculada localmente, revisable y corregible.
const ViewInformes = (() => {
  let tab = "hoy";

  function render(container) {
    container.innerHTML = `
      <button class="btn ghost small" id="backHome" style="margin-bottom:8px;">← Volver a Inicio</button>
      <h2 style="margin:0 0 4px;">🌿 Tu equilibrio</h2>
      <p class="text-sm text-muted">Análisis automático a partir de tus propios registros. No es una valoración médica ni nutricional individualizada.</p>
      <div class="tabs" id="informeTabs">
        ${[["hoy", "Hoy"], ["semana", "Semana"], ["mes", "Mes"]].map(([k, l]) => `<span class="pill small ${tab === k ? "selected" : ""}" data-v="${k}">${l}</span>`).join("")}
      </div>
      <div id="informeBody"></div>
    `;
    document.getElementById("backHome").onclick = () => Router.navigate("dia");
    document.querySelectorAll("#informeTabs .pill").forEach((p) => (p.onclick = () => { tab = p.dataset.v; render(container); }));
    const body = document.getElementById("informeBody");
    if (tab === "hoy") renderHoy(body);
    else renderRango(body, tab === "semana" ? 7 : 30);
  }

  function macroRow(label, value, unit = "g") {
    return `<div class="row between text-sm"><span>${label}</span><span class="text-muted">${value} ${unit}</span></div>`;
  }

  // ---------------- HOY ----------------
  function renderHoy(body) {
    const today = Store.todayISO();
    const s = DailyAnalysis.buildTodaySummary(today);
    const meals = DailyAnalysis.resolveMealsForDay(today).filter((m) => m.estado === "registrada");

    body.innerHTML = `
      <div class="card">
        <h3 style="margin-top:0;">Resumen automático de hoy</h3>
        <p class="text-sm">${s.resumen.map((t) => UI.escapeHtml(t)).join(" ")}</p>
        ${s.hasData ? `
          <p class="text-center" style="font-size:30px; font-weight:800; margin:6px 0;">${s.totals.kcal} kcal</p>
          ${macroRow("Proteína", s.totals.prot)}${macroRow("Grasa", s.totals.grasa)}${macroRow("Hidratos", s.totals.cho)}${macroRow("Fibra", s.totals.fibra)}
        ` : ""}
      </div>

      <div class="section-title"><h2>Comidas registradas hoy</h2></div>
      ${meals.length ? meals.map((m) => mealCard(m, s.foodKey)).join("") : `<p class="text-sm text-muted">Todavía no has registrado ninguna comida hoy.</p>`}

      <div class="section-title"><h2>Coincidencias alimento ↔ malestar</h2></div>
      ${patternsHtml()}

      <p class="text-sm text-muted" style="margin-top:14px;">Tu valoración personal (⭐ "¿Cómo te ha sentado una comida?") es un dato aparte, más fiable que cualquier cálculo automático: consúltala en el Diario.</p>
    `;
    body.querySelectorAll("[data-detalle]").forEach((b) => (b.onclick = () => {
      const id = b.dataset.detalle;
      const entry = (Store.getDiaryEntries() || []).find((e) => e.mealId === id);
      const actual = entry ? entry.comidas.replace(/^[^.]*\.\s*/, "") : "";
      ViewRegistrar.openAddDetailsForMeal(id, today, actual);
    }));
  }

  function mealCard(m, foodKey) {
    const est = m.nutritionEstimate;
    if (!est || !est.items.length) {
      return `<div class="card flat"><h4 style="margin:0;">${UI.escapeHtml(m.nombre || m.label)}</h4><p class="text-sm text-muted">Todavía no se ha podido estimar la nutrición de esta comida.</p><button class="btn ghost small" data-detalle="${m.id}" style="margin-top:4px;">✏️ Completar ingredientes</button></div>`;
    }
    const notes = Nutrition.digestiveNotes(est, foodKey);
    const fuente = est.source === "receta" ? "según receta planificada" : est.source === "texto" ? "estimado de tus ingredientes" : "";
    return `<div class="card flat">
      <div class="row between"><h4 style="margin:0;">${UI.escapeHtml(m.nombre || m.label)}</h4><span class="text-sm text-muted">${est.totals.kcal} kcal</span></div>
      <p class="text-sm text-muted" style="margin:4px 0;">P ${est.totals.prot} g · G ${est.totals.grasa} g · HC ${est.totals.cho} g · Fibra ${est.totals.fibra} g${fuente ? ` · ${fuente}` : ""}${est.unmatched.length ? ` · sin datos: ${est.unmatched.map((u) => UI.escapeHtml(u)).join(", ")}` : ""}</p>
      ${notes.mejoras.length ? `<p class="text-sm" style="margin:2px 0;">💡 ${UI.escapeHtml(notes.mejoras[0])}</p>` : ""}
      <button class="btn ghost small" data-detalle="${m.id}" style="margin-top:4px;">✏️ Completar ingredientes</button>
    </div>`;
  }

  function patternsHtml() {
    const candidates = DailyAnalysis.learnedPatterns();
    if (!candidates.length) return `<p class="text-sm text-muted">Todavía no hay suficientes datos (diario + valoraciones de comidas) para sugerir ninguna coincidencia.</p>`;
    return `<div class="card flat">
      <p class="text-sm text-muted" style="margin-top:0;">Esto NO es una intolerancia confirmada: solo una coincidencia a vigilar (correlación, no causa). Coméntalo con tu especialista si se repite.</p>
      <ul>${candidates.map((c) => `<li class="text-sm">${UI.escapeHtml(c.nombre)}: ${c.bad}/${c.total} veces junto con malestar</li>`).join("")}</ul>
    </div>`;
  }

  // ---------------- SEMANA / MES ----------------
  function renderRango(body, days) {
    const series = DailyAnalysis.dailySeries(days);
    const diaryEntries = Store.getDiaryEntries();
    const byDay = {};
    diaryEntries.forEach((e) => {
      if (!byDay[e.fecha]) byDay[e.fecha] = { dolor: [], hinchazon: [] };
      if (e.dolor != null) byDay[e.fecha].dolor.push(Number(e.dolor));
      if (e.hinchazon != null) byDay[e.fecha].hinchazon.push(Number(e.hinchazon));
    });
    const avg = (arr) => (arr && arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
    const diasConDatos = series.filter((d) => d.hasData).length;

    const kcalData = series.map((d) => ({ label: UI.formatDateShort(d.dateISO), value: d.totals.kcal }));
    const protData = series.map((d) => ({ label: UI.formatDateShort(d.dateISO), value: d.totals.prot }));
    const fibraData = series.map((d) => ({ label: UI.formatDateShort(d.dateISO), value: d.totals.fibra }));
    const dolorData = series.map((d) => ({ label: UI.formatDateShort(d.dateISO), value: avg((byDay[d.dateISO] || {}).dolor) }));

    body.innerHTML = `
      <div class="card">
        <h3 style="margin-top:0;">Calorías estimadas por día</h3>
        ${diasConDatos ? Charts.barChart({ data: kcalData, color: "var(--accent-2)" }) : `<p class="text-sm text-muted">Todavía no hay comidas registradas con nutrición estimada en este periodo.</p>`}
      </div>
      <div class="card">
        <h3 style="margin-top:0;">Proteína (g/día)</h3>
        ${diasConDatos ? Charts.barChart({ data: protData, color: "var(--sage-dark)" }) : `<p class="text-sm text-muted">Sin datos suficientes.</p>`}
      </div>
      <div class="card">
        <h3 style="margin-top:0;">Fibra (g/día)</h3>
        ${diasConDatos ? Charts.barChart({ data: fibraData, color: "var(--sage)" }) : `<p class="text-sm text-muted">Sin datos suficientes.</p>`}
      </div>
      <div class="card">
        <h3 style="margin-top:0;">Dolor abdominal (0-10, diario digestivo)</h3>
        ${Charts.lineChart({ data: dolorData, min: 0, max: 10, color: "var(--danger)" })}
      </div>

      <div class="section-title"><h2>Coincidencias alimento ↔ malestar</h2></div>
      ${patternsHtml()}
    `;
  }

  return { render };
})();

window.ViewInformes = ViewInformes;
