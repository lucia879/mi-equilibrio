// Vista "Diario": diario digestivo inteligente, gráficos y exportación.
const ViewDiario = (() => {
  const SINTOMAS_OPCIONES = ["hinchazón", "gases", "dolor", "diarrea", "estreñimiento", "náuseas", "sangre", "ninguno"];
  const FOOD_KEYWORDS = ["leche", "lácteos", "queso", "pan", "trigo", "gluten", "legumbres", "lentejas", "garbanzos",
    "picante", "fritos", "alcohol", "café", "cebolla", "col", "brócoli", "coliflor", "huevo", "azúcar", "embutido",
    "pasta", "arroz", "pescado", "pollo", "fruta cruda", "verdura cruda", "bebidas con gas", "chocolate"];

  let rangeDays = 30;

  function render(container) {
    container.innerHTML = `
      <div class="row between" style="margin-bottom:10px;">
        <h2 style="margin:0;">Diario digestivo</h2>
        <button class="btn small" id="newEntryBtn">+ Nueva entrada</button>
      </div>

      <div class="tabs" id="rangeTabs">
        ${[7, 30, 90].map((d) => `<span class="pill small ${rangeDays === d ? "selected" : ""}" data-v="${d}">${d} días</span>`).join("")}
      </div>

      <div class="card">
        <h3>Dolor e hinchazón (0-10)</h3>
        <div id="chartSymptoms"></div>
      </div>
      <div class="card">
        <h3>Escala de Bristol (frecuencia por tipo)</h3>
        <div id="chartBristol"></div>
      </div>
      <div class="card">
        <h3>Evolución del peso</h3>
        <div id="chartWeight"></div>
      </div>

      <div class="card">
        <div class="row between"><h3 style="margin:0;">Posibles patrones observados</h3></div>
        <p class="text-sm text-muted">Esto NO son intolerancias confirmadas ni relaciones de causa-efecto: son coincidencias a vigilar y comentar con tu especialista.</p>
        <div id="patterns"></div>
      </div>

      <div class="card">
        <h3>Mis alimentos</h3>
        <div id="toleranceList"></div>
      </div>

      <div class="card">
        <div class="row between"><h3 style="margin:0;">Exportar informe</h3></div>
        <p class="text-sm text-muted">Genera un PDF (usando la función de impresión de tu navegador) con tus registros para compartir con tu especialista.</p>
        <button class="btn secondary" id="exportPdfBtn">📄 Exportar informe PDF</button>
      </div>

      <div class="card">
        <div class="row between"><h3 style="margin:0;">Entradas recientes</h3></div>
        <div id="entryList" class="col"></div>
      </div>
    `;

    document.querySelectorAll("#rangeTabs .pill").forEach((p) => (p.onclick = () => { rangeDays = Number(p.dataset.v); render(container); }));
    document.getElementById("newEntryBtn").onclick = () => openEntryForm();
    document.getElementById("exportPdfBtn").onclick = doExport;

    renderCharts();
    renderPatterns();
    renderToleranceList();
    renderEntryList();
  }

  function entriesInRange() {
    const since = new Date();
    since.setDate(since.getDate() - rangeDays);
    const sinceISO = Store.todayISO(since);
    return Store.getDiaryEntries().filter((e) => e.fecha >= sinceISO);
  }

  function renderCharts() {
    const entries = entriesInRange().slice().reverse();
    const byDay = {};
    entries.forEach((e) => {
      const d = byDay[e.fecha] || { dolor: [], hinchazon: [] };
      if (e.dolor !== undefined && e.dolor !== null) d.dolor.push(Number(e.dolor));
      if (e.hinchazon !== undefined && e.hinchazon !== null) d.hinchazon.push(Number(e.hinchazon));
      byDay[e.fecha] = d;
    });
    const days = Object.keys(byDay).sort();
    const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);

    document.getElementById("chartSymptoms").innerHTML =
      Charts.lineChart({ data: days.map((d) => ({ label: UI.formatDateShort(d), value: avg(byDay[d].dolor) })), min: 0, max: 10, color: "var(--danger)" }) +
      `<div class="text-sm text-muted">🔴 Dolor</div>` +
      Charts.lineChart({ data: days.map((d) => ({ label: UI.formatDateShort(d), value: avg(byDay[d].hinchazon) })), min: 0, max: 10, color: "var(--sage)" }) +
      `<div class="text-sm text-muted">🟢 Hinchazón</div>`;

    const bristolCounts = [1, 2, 3, 4, 5, 6, 7].map((n) => ({ label: "T" + n, value: entries.filter((e) => Number(e.bristol) === n).length }));
    document.getElementById("chartBristol").innerHTML = Charts.barChart({ data: bristolCounts, color: "var(--accent-2)" });

    const weight = Store.getWeightLog().filter((w) => w.fecha >= Store.todayISO(new Date(Date.now() - rangeDays * 86400000)));
    document.getElementById("chartWeight").innerHTML = weight.length
      ? Charts.lineChart({ data: weight.map((w) => ({ label: UI.formatDateShort(w.fecha), value: w.kg })), min: Math.min(...weight.map((w) => w.kg)) - 2, max: Math.max(...weight.map((w) => w.kg)) + 2, color: "var(--sage-dark)" })
      : `<div class="empty-state text-sm">Sin registros de peso. Añádelos desde "Mi perfil" o al crear una entrada del diario.</div>`;
  }

  function renderPatterns() {
    const entries = entriesInRange();
    const tally = {};
    FOOD_KEYWORDS.forEach((k) => (tally[k] = { bad: 0, total: 0 }));
    entries.forEach((e) => {
      const text = (e.comidas || "").toLowerCase();
      const malestar = (Number(e.dolor) || 0) >= 6 || (Number(e.hinchazon) || 0) >= 6 || (e.sintomas || []).includes("diarrea");
      FOOD_KEYWORDS.forEach((k) => {
        if (text.includes(k)) {
          tally[k].total++;
          if (malestar) tally[k].bad++;
        }
      });
    });
    const candidates = Object.entries(tally).filter(([, v]) => v.total >= 2 && v.bad / v.total >= 0.5);
    const box = document.getElementById("patterns");
    if (!candidates.length) {
      box.innerHTML = `<p class="text-muted text-sm">Todavía no hay suficientes datos para observar patrones en este periodo. Sigue registrando tus comidas y síntomas.</p>`;
      return;
    }
    const tier = (v) => (v.total < 3 ? "coincidencia" : v.bad / v.total >= 0.75 ? "asociación a vigilar" : "hipótesis débil");
    const tierIcon = { "coincidencia": "🔎", "hipótesis débil": "🤔", "asociación a vigilar": "⚠️" };
    const sorted = candidates.sort((a, b) => b[1].bad / b[1].total - a[1].bad / a[1].total);
    box.innerHTML = `<div class="row wrap">${sorted
      .map(([k, v]) => `<span class="pill small tag">${tierIcon[tier(v)]} ${UI.escapeHtml(k)} — ${tier(v)} (${v.bad}/${v.total})</span>`)
      .join("")}</div>
      <p class="text-muted text-sm" style="margin-top:8px;">"Coincidencia": menos de 3 veces registradas. "Hipótesis débil" o "asociación a vigilar": se repite más veces, pero sigue sin ser una intolerancia confirmada; coméntalo con tu equipo médico antes de eliminar nada de forma prolongada.</p>`;
  }

  function renderToleranceList() {
    const tol = Store.getTolerances();
    const groups = { bien: [], variable: [], mal: [], sin_valorar: [] };
    Object.entries(tol).forEach(([id, v]) => {
      const r = RECIPES.find((x) => x.id === id);
      const name = r ? r.n : id;
      (groups[v.manual || "sin_valorar"] || groups.sin_valorar).push(name);
    });
    const box = document.getElementById("toleranceList");
    const labels = { bien: "😊 Bien tolerados", variable: "😐 Tolerancia variable", mal: "😣 Posiblemente mal tolerados", sin_valorar: "❔ Pendientes de valorar" };
    const any = Object.values(groups).some((g) => g.length);
    if (!any) {
      box.innerHTML = `<p class="text-muted text-sm">Valora recetas desde "Alimentación" para construir tu lista personal de alimentos.</p>`;
      return;
    }
    box.innerHTML = Object.entries(groups)
      .filter(([, list]) => list.length)
      .map(([k, list]) => `<h4>${labels[k]}</h4><div class="row wrap">${list.map((n) => `<span class="pill small tag">${UI.escapeHtml(n)}</span>`).join("")}</div>`)
      .join("");
  }

  function renderEntryList() {
    const entries = entriesInRange();
    const box = document.getElementById("entryList");
    if (!entries.length) {
      box.innerHTML = `<div class="empty-state"><div class="big">📒</div><p>Todavía no hay entradas en este periodo.</p></div>`;
      return;
    }
    box.innerHTML = entries
      .map((e) => {
        const fotoHtml = e.fotoId
          ? `<img data-photo-id="${e.fotoId}" style="width:64px;height:64px;object-fit:cover;border-radius:10px;float:right;margin-left:8px;" />`
          : e.fotoDataUrl
          ? `<img src="${e.fotoDataUrl}" style="width:64px;height:64px;object-fit:cover;border-radius:10px;float:right;margin-left:8px;" />`
          : "";
        return `<div class="card flat">
          ${fotoHtml}
          <div class="row between">
            <strong>${UI.escapeHtml(e.fecha)} ${UI.escapeHtml(e.hora || "")}</strong>
            <div class="row">
              <button class="icon-btn" data-edit="${e.id}">✏️</button>
              <button class="icon-btn" data-del="${e.id}">🗑️</button>
            </div>
          </div>
          <div class="row wrap" style="margin-top:6px;">
            ${(e.sintomas || []).map((s) => `<span class="pill small tag">${UI.escapeHtml(s)}</span>`).join("")}
            ${e.bristol ? `<span class="pill small tag">Bristol ${e.bristol}</span>` : ""}
          </div>
          ${e.comidas ? `<p class="text-sm" style="margin-top:6px;">🍽️ ${UI.escapeHtml(e.comidas)}</p>` : ""}
          ${e.notas ? `<p class="text-sm text-muted">${UI.escapeHtml(e.notas)}</p>` : ""}
        </div>`;
      })
      .join("");
    if (window.Photos) Photos.hydrate(box);
    box.querySelectorAll("[data-edit]").forEach((b) => (b.onclick = () => openEntryForm(entries.find((e) => e.id === b.dataset.edit))));
    box.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => {
      if (confirm("¿Eliminar esta entrada del diario?")) {
        Store.deleteDiaryEntry(b.dataset.del);
        render(document.getElementById("view"));
      }
    }));
  }

  function openEntryForm(existing) {
    const e = existing || {};
    UI.openModal(`
      <button class="icon-btn modal-close" id="closeModalBtn">✕</button>
      <h2>${existing ? "Editar entrada" : "Nueva entrada del diario"}</h2>
      <div class="field"><label>Comidas y bebidas</label><textarea id="fComidas" placeholder="¿Qué has comido/bebido?">${UI.escapeHtml(e.comidas || "")}</textarea></div>
      <div class="field"><label>Síntomas</label>
        <div class="row wrap" id="fSintomas">${SINTOMAS_OPCIONES.map((s) => `<span class="pill small ${(e.sintomas || []).includes(s) ? "selected" : ""}" data-v="${s}">${s}</span>`).join("")}</div>
      </div>
      <div class="grid-2">
        <div class="field"><label>Dolor (0-10): <span id="vd">${e.dolor ?? 0}</span></label><input type="range" min="0" max="10" id="fDolor" value="${e.dolor ?? 0}" /></div>
        <div class="field"><label>Hinchazón (0-10): <span id="vh">${e.hinchazon ?? 0}</span></label><input type="range" min="0" max="10" id="fHinchazon" value="${e.hinchazon ?? 0}" /></div>
        <div class="field"><label>Energía (0-10): <span id="ve">${e.energia ?? 5}</span></label><input type="range" min="0" max="10" id="fEnergia" value="${e.energia ?? 5}" /></div>
        <div class="field"><label>Estrés (0-10): <span id="ves">${e.estres ?? 3}</span></label><input type="range" min="0" max="10" id="fEstres" value="${e.estres ?? 3}" /></div>
      </div>
      <div class="field"><label>Escala de Bristol</label>
        <select id="fBristol"><option value="">Sin registrar</option>${[1,2,3,4,5,6,7].map((n) => `<option value="${n}" ${String(e.bristol) === String(n) ? "selected" : ""}>Tipo ${n}</option>`).join("")}</select>
      </div>
      <div class="field"><label>Horas de sueño</label><input type="number" min="0" max="14" id="fSueno" value="${e.horasSueno ?? ""}" /></div>
      <div class="field"><label>Ejercicio realizado</label><input type="text" id="fEjercicio" value="${UI.escapeHtml(e.ejercicio || "")}" placeholder="Opcional" /></div>
      <div class="checkbox-row"><input type="checkbox" id="fMedicacion" ${e.medicacionTomada ? "checked" : ""} /><span class="label">Medicación tomada hoy</span></div>
      <div class="field"><label>Ciclo menstrual (opcional)</label>
        <select id="fCiclo"><option value="">Sin registrar</option>${["menstruación", "premenstrual", "ovulación", "otro"].map((o) => `<option ${e.ciclo === o ? "selected" : ""}>${o}</option>`).join("")}</select>
      </div>
      <div class="field"><label>Peso (kg, opcional)</label><input type="number" step="0.1" id="fPeso" value="${e.peso ?? ""}" /></div>
      <div class="field"><label>Notas</label><textarea id="fNotas">${UI.escapeHtml(e.notas || "")}</textarea></div>
      <button class="btn" id="saveEntryBtn" style="margin-top:8px;">Guardar entrada</button>
    `);
    document.getElementById("closeModalBtn").onclick = UI.closeModal;
    [["fDolor", "vd"], ["fHinchazon", "vh"], ["fEnergia", "ve"], ["fEstres", "ves"]].forEach(([inputId, labelId]) => {
      document.getElementById(inputId).oninput = (ev) => {
        document.getElementById(labelId).textContent = ev.target.value;
      };
    });
    let sintomas = new Set(e.sintomas || []);
    document.querySelectorAll("#fSintomas .pill").forEach((p) => {
      p.onclick = () => {
        p.classList.toggle("selected");
        if (sintomas.has(p.dataset.v)) sintomas.delete(p.dataset.v);
        else sintomas.add(p.dataset.v);
      };
    });
    document.getElementById("saveEntryBtn").onclick = () => {
      const data = {
        comidas: document.getElementById("fComidas").value,
        sintomas: Array.from(sintomas),
        dolor: Number(document.getElementById("fDolor").value),
        hinchazon: Number(document.getElementById("fHinchazon").value),
        energia: Number(document.getElementById("fEnergia").value),
        estres: Number(document.getElementById("fEstres").value),
        bristol: document.getElementById("fBristol").value || null,
        horasSueno: document.getElementById("fSueno").value || null,
        ejercicio: document.getElementById("fEjercicio").value,
        medicacionTomada: document.getElementById("fMedicacion").checked,
        ciclo: document.getElementById("fCiclo").value,
        peso: document.getElementById("fPeso").value || null,
        notas: document.getElementById("fNotas").value,
      };
      if (existing) Store.updateDiaryEntry(existing.id, data);
      else Store.addDiaryEntry(data);
      if (data.peso) Store.addWeight(Number(data.peso));
      UI.closeModal();
      UI.showToast("Entrada guardada");
      render(document.getElementById("view"));
    };
  }

  function doExport() {
    const profile = Store.getProfile();
    PdfExport.exportReport({
      profile,
      rangoLabel: `últimos ${rangeDays} días`,
      checkins: Store.getAllCheckins(),
      diaryEntries: entriesInRange(),
      weight: Store.getWeightLog(),
      labs: Store.getLabs(),
      appointments: Store.getAppointments(),
    });
  }

  return { render };
})();

window.ViewDiario = ViewDiario;
