// Vista "Medicación, vitaminas y seguimiento".
const ViewMedicacion = (() => {
  function render(container) {
    container.innerHTML = `
      <button class="btn ghost small" id="backToPerfil" style="margin-bottom:10px;">← Volver a mi perfil</button>
      <div class="card">
        <p class="text-sm text-muted">Aquí puedes registrar tu medicación y suplementos habituales para llevar el control desde "Mi día". Esta app no modifica tratamientos ni recomienda dosis: cualquier cambio debe indicarlo tu equipo médico.</p>
      </div>
      <div class="card">
        <div class="row between"><h3 style="margin:0;">Mis medicamentos y suplementos</h3><button class="btn secondary small" id="addMedBtn">+ Añadir</button></div>
        <div id="medList" class="col"></div>
      </div>
      <div class="card">
        <h3>Recordatorios</h3>
        <p class="text-sm text-muted">Si tu dispositivo y navegador lo permiten, puedes activar notificaciones locales a la hora indicada de cada medicamento mientras tengas la app abierta o instalada.</p>
        <button class="btn secondary" id="enableNotifs">🔔 Activar notificaciones</button>
      </div>
      <div class="card">
        <h3>Historial de toma (últimos 14 días)</h3>
        <div id="medHistory"></div>
      </div>
    `;
    document.getElementById("backToPerfil").onclick = () => Router.navigate("perfil");
    document.getElementById("addMedBtn").onclick = () => openMedForm();
    document.getElementById("enableNotifs").onclick = requestNotifs;
    renderList();
    renderHistory();
  }

  function renderList() {
    const meds = Store.getMeds();
    const box = document.getElementById("medList");
    box.innerHTML = meds.length
      ? meds
          .map(
            (m) => `<div class="list-item">
          <div><strong>${UI.escapeHtml(m.nombre)}</strong>
          <div class="text-sm text-muted">${UI.escapeHtml(m.tipo === "suplemento" ? "Suplemento" : "Medicación")} ${m.dosis ? "· " + UI.escapeHtml(m.dosis) : ""} ${m.hora ? "· " + UI.escapeHtml(m.hora) : ""}</div></div>
          <div class="row">
            <button class="icon-btn" data-edit="${m.id}">✏️</button>
            <button class="icon-btn" data-del="${m.id}">🗑️</button>
          </div>
        </div>`
          )
          .join("")
      : `<p class="text-muted text-sm">Todavía no has añadido medicación ni suplementos.</p>`;
    box.querySelectorAll("[data-edit]").forEach((b) => (b.onclick = () => openMedForm(meds.find((m) => m.id === b.dataset.edit))));
    box.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => {
      if (confirm("¿Eliminar este medicamento/suplemento?")) {
        Store.saveMeds(meds.filter((m) => m.id !== b.dataset.del));
        renderList();
      }
    }));
  }

  function openMedForm(existing) {
    const m = existing || {};
    UI.openModal(`
      <button class="icon-btn modal-close" id="closeModalBtn">✕</button>
      <h2>${existing ? "Editar" : "Nuevo"} medicamento / suplemento</h2>
      <div class="field"><label>Nombre</label><input type="text" id="fNombre" value="${UI.escapeHtml(m.nombre || "")}" placeholder="Nombre del medicamento o suplemento" /></div>
      <div class="field"><label>Tipo</label>
        <select id="fTipo">
          <option value="medicacion" ${m.tipo !== "suplemento" ? "selected" : ""}>Medicación</option>
          <option value="suplemento" ${m.tipo === "suplemento" ? "selected" : ""}>Suplemento / vitamina</option>
        </select>
      </div>
      <div class="grid-2">
        <div class="field"><label>Dosis</label><input type="text" id="fDosis" value="${UI.escapeHtml(m.dosis || "")}" placeholder="Ej. 500 mg" /></div>
        <div class="field"><label>Hora habitual</label><input type="time" id="fHora" value="${m.hora || ""}" /></div>
      </div>
      <div class="field"><label>Frecuencia</label><input type="text" id="fFrecuencia" value="${UI.escapeHtml(m.frecuencia || "")}" placeholder="Ej. 2 veces al día" /></div>
      <div class="field"><label>Notas (indicadas por tu médico)</label><textarea id="fNotas">${UI.escapeHtml(m.notas || "")}</textarea></div>
      <button class="btn" id="saveMedBtn">Guardar</button>
    `);
    document.getElementById("closeModalBtn").onclick = UI.closeModal;
    document.getElementById("saveMedBtn").onclick = () => {
      const nombre = document.getElementById("fNombre").value.trim();
      if (!nombre) return UI.showToast("Indica un nombre");
      const data = {
        id: m.id || Store.uid(),
        nombre,
        tipo: document.getElementById("fTipo").value,
        dosis: document.getElementById("fDosis").value,
        hora: document.getElementById("fHora").value,
        frecuencia: document.getElementById("fFrecuencia").value,
        notas: document.getElementById("fNotas").value,
      };
      const meds = Store.getMeds();
      const idx = meds.findIndex((x) => x.id === data.id);
      if (idx >= 0) meds[idx] = data;
      else meds.push(data);
      Store.saveMeds(meds);
      UI.closeModal();
      renderList();
      scheduleReminder(data);
    };
  }

  function renderHistory() {
    const log = Store.getMedLog();
    const meds = Store.getMeds();
    const days = [...Array(14)].map((_, i) => Store.todayISO(new Date(Date.now() - i * 86400000))).reverse();
    const box = document.getElementById("medHistory");
    if (!meds.length) {
      box.innerHTML = `<p class="text-muted text-sm">Añade medicación para ver tu historial de toma.</p>`;
      return;
    }
    box.innerHTML = `<div class="chart-wrap"><table style="width:100%; font-size:11px; border-collapse:collapse;">
      <tr><td></td>${days.map((d) => `<td style="text-align:center;">${UI.formatDateShort(d)}</td>`).join("")}</tr>
      ${meds
        .map(
          (m) => `<tr><td>${UI.escapeHtml(m.nombre)}</td>${days
            .map((d) => `<td style="text-align:center;">${log.some((l) => l.key === `${m.id}_${d}`) ? "✅" : "—"}</td>`)
            .join("")}</tr>`
        )
        .join("")}
    </table></div>`;
  }

  function requestNotifs() {
    if (!("Notification" in window)) {
      UI.showToast("Las notificaciones no están disponibles en este navegador.");
      return;
    }
    Notification.requestPermission().then((perm) => {
      if (perm === "granted") {
        UI.showToast("Notificaciones activadas");
        Store.getMeds().forEach(scheduleReminder);
      } else {
        UI.showToast("Permiso de notificaciones no concedido");
      }
    });
  }

  function scheduleReminder(med) {
    if (!med.hora || !("Notification" in window) || Notification.permission !== "granted") return;
    const [h, m] = med.hora.split(":").map(Number);
    const now = new Date();
    const target = new Date();
    target.setHours(h, m, 0, 0);
    if (target < now) target.setDate(target.getDate() + 1);
    const ms = target - now;
    setTimeout(() => {
      try {
        new Notification("Recordatorio de medicación", { body: `Es hora de: ${med.nombre} ${med.dosis || ""}` });
      } catch (e) { /* no disponible */ }
      scheduleReminder(med); // reprograma para el día siguiente mientras la app esté abierta
    }, ms);
  }

  return { render };
})();

window.ViewMedicacion = ViewMedicacion;
