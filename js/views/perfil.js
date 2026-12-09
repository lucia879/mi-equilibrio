// Vista "Mi perfil": datos personales, accesos a medicación/citas/seguridad y ajustes.
const ViewPerfil = (() => {
  function render(container, params) {
    const sub = params && params[0];
    if (sub === "medicacion") return ViewMedicacion.render(container);
    if (sub === "citas") return renderCitas(container);
    if (sub === "seguridad") return ViewSeguridad.render(container);
    if (sub === "consulta") return renderConsulta(container);
    if (sub === "ajustes") return renderAjustes(container);
    if (sub === "privacidad") return ViewPrivacidad.render(container);
    if (sub === "almacenamiento") return ViewAlmacenamiento.render(container);
    if (sub === "galeria") return ViewGaleria.render(container);
    renderMain(container);
  }

  function backBtn() {
    return `<button class="btn ghost small" id="backToPerfil" style="margin-bottom:10px;">← Volver a mi perfil</button>`;
  }

  function renderMain(container) {
    const p = Store.getProfile();
    container.innerHTML = `
      <div class="card">
        <h3>Datos personales</h3>
        <div class="field"><label>Nombre (opcional)</label><input id="fNombre" value="${UI.escapeHtml(p.nombre)}" /></div>
        <div class="grid-2">
          <div class="field"><label>Edad</label><input type="number" id="fEdad" value="${p.edad ?? ""}" /></div>
          <div class="field"><label>Altura (cm)</label><input type="number" id="fAltura" value="${p.altura ?? ""}" /></div>
          <div class="field"><label>Peso actual (kg)</label><input type="number" step="0.1" id="fPesoActual" value="${p.pesoActual ?? ""}" /></div>
          <div class="field"><label>Peso de referencia (kg)</label><input type="number" step="0.1" id="fPesoObjetivo" value="${p.pesoObjetivo ?? ""}" /></div>
        </div>
        <div class="field"><label>Diagnóstico</label><input id="fDiagnostico" value="${UI.escapeHtml(p.diagnostico)}" /></div>
        <div class="field"><label>Tratamiento habitual (una línea por fármaco)</label><textarea id="fTratamiento">${UI.escapeHtml((p.tratamiento || []).join("\n"))}</textarea></div>
        <div class="field"><label>Suplementos (una línea por suplemento)</label><textarea id="fSuplementos">${UI.escapeHtml((p.suplementos || []).join("\n"))}</textarea></div>
        <div class="grid-2">
          <div class="field"><label>Hora de desayuno</label><input type="time" id="fHoraDesayuno" value="${p.horaDesayuno || ""}" /></div>
          <div class="field"><label>Objetivo hidratación (ml/día)</label><input type="number" id="fHidratacion" value="${p.objetivoHidratacionMl || 2000}" /></div>
        </div>
        <div class="grid-2">
          <div class="field"><label>Jornada: inicio</label><input type="time" id="fJornadaInicio" value="${p.horarioLaboral?.inicio || ""}" /></div>
          <div class="field"><label>Jornada: fin</label><input type="time" id="fJornadaFin" value="${p.horarioLaboral?.fin || ""}" /></div>
        </div>
        <div class="field"><label>Tiempo para cocinar</label>
          <select id="fTiempoCocina">
            ${["poco", "moderado", "amplio"].map((t) => `<option value="${t}" ${p.tiempoCocina === t ? "selected" : ""}>${t}</option>`).join("")}
          </select>
        </div>
        <button class="btn" id="saveProfileBtn" style="margin-top:8px;">Guardar datos</button>
      </div>

      <div class="card">
        <h3>Evolución del peso</h3>
        <div id="weightMini"></div>
        <div class="row" style="margin-top:8px;">
          <input type="number" step="0.1" id="quickWeight" placeholder="Peso hoy (kg)" />
          <button class="btn secondary small" id="addWeightBtn">Guardar</button>
        </div>
      </div>

      <div class="section-title"><h2>Accesos</h2></div>
      ${navCard("medicacion", "💊", "Medicación, vitaminas y seguimiento", "Fármacos, suplementos, recordatorios y registros de analíticas.")}
      ${navCard("citas", "📅", "Citas médicas y analíticas", "Próximas citas y resultados (calprotectina, PCR, hierro, B12, vitamina D...).")}
      ${navCard("consulta", "📝", "Preguntas para la consulta", "Prepara lo que quieres comentar con tu equipo médico.")}
      ${navCard("seguridad", "🚨", "Seguridad médica", "Señales de alarma y cuándo contactar con tu equipo o con urgencias.")}
      ${navCard("privacidad", "🔒", "Bloqueo, Face ID y copias de seguridad", "Face ID, contraseña de respaldo y copias cifradas.")}
      ${navCard("almacenamiento", "📊", "Almacenamiento", "Cuánto ocupa cada tipo de dato, crecimiento estimado y liberar espacio.")}
      ${navCard("galeria", "📷", "Galería de comidas", "Historial visual de tus fotos de comidas registradas.")}
      ${navCard("ajustes", "⚙️", "Ajustes", "Tema, paleta de colores, tamaño de texto.")}
    `;

    document.getElementById("saveProfileBtn").onclick = () => {
      Store.saveProfile({
        nombre: document.getElementById("fNombre").value,
        edad: Number(document.getElementById("fEdad").value) || null,
        altura: Number(document.getElementById("fAltura").value) || null,
        pesoActual: Number(document.getElementById("fPesoActual").value) || null,
        pesoObjetivo: Number(document.getElementById("fPesoObjetivo").value) || null,
        diagnostico: document.getElementById("fDiagnostico").value,
        tratamiento: document.getElementById("fTratamiento").value.split("\n").filter(Boolean),
        suplementos: document.getElementById("fSuplementos").value.split("\n").filter(Boolean),
        horaDesayuno: document.getElementById("fHoraDesayuno").value,
        objetivoHidratacionMl: Number(document.getElementById("fHidratacion").value) || 2000,
        horarioLaboral: { ...p.horarioLaboral, inicio: document.getElementById("fJornadaInicio").value, fin: document.getElementById("fJornadaFin").value },
        tiempoCocina: document.getElementById("fTiempoCocina").value,
      });
      UI.showToast("Perfil guardado");
    };

    document.getElementById("addWeightBtn").onclick = () => {
      const v = Number(document.getElementById("quickWeight").value);
      if (!v) return;
      Store.addWeight(v);
      UI.showToast("Peso guardado");
      renderMain(container);
    };

    renderWeightMini();
    container.querySelectorAll("[data-nav]").forEach((c) => (c.onclick = () => Router.navigate("perfil", c.dataset.nav)));
  }

  function renderWeightMini() {
    const box = document.getElementById("weightMini");
    const log = Store.getWeightLog().slice(-14);
    box.innerHTML = log.length
      ? Charts.lineChart({ data: log.map((w) => ({ label: UI.formatDateShort(w.fecha), value: w.kg })), min: Math.min(...log.map((w) => w.kg)) - 2, max: Math.max(...log.map((w) => w.kg)) + 2, color: "var(--sage-dark)" })
      : `<p class="text-muted text-sm">Sin registros todavía.</p>`;
  }

  function navCard(id, icon, title, desc) {
    return `<div class="card flat" data-nav="${id}" style="cursor:pointer;">
      <div class="row">
        <div style="font-size:26px;">${icon}</div>
        <div><h4 style="margin:0;">${title}</h4><div class="text-sm text-muted">${desc}</div></div>
      </div>
    </div>`;
  }

  // ---------------- CITAS Y ANALÍTICAS ----------------
  function renderCitas(container) {
    container.innerHTML = backBtn() + `
      <div class="card">
        <div class="row between"><h3 style="margin:0;">Próximas citas</h3><button class="btn secondary small" id="addAppt">+ Añadir</button></div>
        <div id="apptList" class="col"></div>
      </div>
      <div class="card">
        <div class="row between"><h3 style="margin:0;">Analíticas</h3><button class="btn secondary small" id="addLab">+ Añadir</button></div>
        <div id="labList" class="col"></div>
      </div>
    `;
    document.getElementById("backToPerfil").onclick = () => Router.navigate("perfil");
    document.getElementById("addAppt").onclick = () => openApptForm();
    document.getElementById("addLab").onclick = () => openLabForm();
    renderApptList();
    renderLabList();
  }

  function renderApptList() {
    const list = Store.getAppointments();
    const box = document.getElementById("apptList");
    box.innerHTML = list.length
      ? list.map((a) => `<div class="list-item"><div><strong>${UI.escapeHtml(UI.formatDateLong(a.fecha))}</strong><div class="text-sm text-muted">${UI.escapeHtml(a.motivo || "")}</div></div><button class="icon-btn" data-del="${a.id}">🗑️</button></div>`).join("")
      : `<p class="text-muted text-sm">Sin citas registradas.</p>`;
    box.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => { Store.deleteAppointment(b.dataset.del); renderApptList(); }));
  }

  function openApptForm() {
    UI.openModal(`
      <button class="icon-btn modal-close" id="closeModalBtn">✕</button>
      <h2>Nueva cita</h2>
      <div class="field"><label>Fecha</label><input type="date" id="fFecha" /></div>
      <div class="field"><label>Motivo</label><input type="text" id="fMotivo" placeholder="Revisión Digestivo, analítica..." /></div>
      <button class="btn" id="saveApptBtn">Guardar</button>
    `);
    document.getElementById("closeModalBtn").onclick = UI.closeModal;
    document.getElementById("saveApptBtn").onclick = () => {
      const fecha = document.getElementById("fFecha").value;
      if (!fecha) return UI.showToast("Indica una fecha");
      Store.saveAppointment({ fecha, motivo: document.getElementById("fMotivo").value });
      UI.closeModal();
      renderApptList();
    };
  }

  function renderLabList() {
    const list = Store.getLabs().slice().reverse();
    const box = document.getElementById("labList");
    box.innerHTML = list.length
      ? list.map((l) => `<div class="list-item"><div><strong>${UI.escapeHtml(l.fecha)}</strong>
          <div class="text-sm text-muted">${["calprotectina","pcr","hierro","ferritina","b12","vitaminaD","hemoglobina"].filter((k) => l[k]).map((k) => `${k}: ${l[k]}`).join(" · ")}</div>
        </div></div>`).join("")
      : `<p class="text-muted text-sm">Sin analíticas registradas.</p>`;
  }

  function openLabForm() {
    UI.openModal(`
      <button class="icon-btn modal-close" id="closeModalBtn">✕</button>
      <h2>Nuevo resultado de analítica</h2>
      <p class="text-sm text-muted">Registra solo los valores que quieras guardar. Esta app no interpreta los resultados.</p>
      <div class="field"><label>Fecha</label><input type="date" id="fFecha" value="${Store.todayISO()}" /></div>
      <div class="grid-2">
        <div class="field"><label>Calprotectina (µg/g)</label><input type="number" id="fCalp" /></div>
        <div class="field"><label>PCR (mg/L)</label><input type="number" id="fPcr" /></div>
        <div class="field"><label>Hierro (µg/dL)</label><input type="number" id="fHierro" /></div>
        <div class="field"><label>Ferritina (ng/mL)</label><input type="number" id="fFerritina" /></div>
        <div class="field"><label>Vitamina B12 (pg/mL)</label><input type="number" id="fB12" /></div>
        <div class="field"><label>Vitamina D (ng/mL)</label><input type="number" id="fVitD" /></div>
        <div class="field"><label>Hemoglobina (g/dL)</label><input type="number" step="0.1" id="fHb" /></div>
      </div>
      <button class="btn" id="saveLabBtn">Guardar</button>
    `);
    document.getElementById("closeModalBtn").onclick = UI.closeModal;
    document.getElementById("saveLabBtn").onclick = () => {
      Store.addLabResult({
        fecha: document.getElementById("fFecha").value,
        calprotectina: document.getElementById("fCalp").value || null,
        pcr: document.getElementById("fPcr").value || null,
        hierro: document.getElementById("fHierro").value || null,
        ferritina: document.getElementById("fFerritina").value || null,
        b12: document.getElementById("fB12").value || null,
        vitaminaD: document.getElementById("fVitD").value || null,
        hemoglobina: document.getElementById("fHb").value || null,
      });
      UI.closeModal();
      renderLabList();
    };
  }

  // ---------------- PREGUNTAS PARA LA CONSULTA ----------------
  function renderConsulta(container) {
    let list = Store.getConsultQuestions();
    if (!list.length) {
      list = SUGGESTED_CONSULT_QUESTIONS.map((q) => ({ id: Store.uid(), texto: q, hecha: false }));
      Store.saveConsultQuestions(list);
    }
    container.innerHTML = backBtn() + `
      <div class="card">
        <h3>Preguntas para mi próxima consulta</h3>
        <div id="qList" class="col"></div>
        <button class="btn ghost small" id="addQ" style="margin-top:8px;">+ Añadir pregunta</button>
      </div>
    `;
    document.getElementById("backToPerfil").onclick = () => Router.navigate("perfil");
    renderQList();
    document.getElementById("addQ").onclick = () => {
      const texto = prompt("Nueva pregunta:");
      if (!texto) return;
      list = [...Store.getConsultQuestions(), { id: Store.uid(), texto, hecha: false }];
      Store.saveConsultQuestions(list);
      renderQList();
    };

    function renderQList() {
      const box = document.getElementById("qList");
      box.innerHTML = list
        .map((q) => `<div class="checkbox-row ${q.hecha ? "done" : ""}">
          <input type="checkbox" data-id="${q.id}" ${q.hecha ? "checked" : ""} />
          <span class="label">${UI.escapeHtml(q.texto)}</span>
          <button class="icon-btn" data-del="${q.id}" style="margin-left:auto;">🗑️</button>
        </div>`)
        .join("");
      box.querySelectorAll("input[data-id]").forEach((input) => {
        input.onchange = () => {
          list = list.map((q) => (q.id === input.dataset.id ? { ...q, hecha: input.checked } : q));
          Store.saveConsultQuestions(list);
          input.closest(".checkbox-row").classList.toggle("done", input.checked);
        };
      });
      box.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => {
        list = list.filter((q) => q.id !== b.dataset.del);
        Store.saveConsultQuestions(list);
        renderQList();
      }));
    }
  }

  // ---------------- AJUSTES ----------------
  function renderAjustes(container) {
    const settings = Store.getSettings();
    container.innerHTML = backBtn() + `
      <div class="card">
        <h3>Apariencia</h3>
        <div class="field"><label>Tema</label>
          <select id="fTema">
            <option value="auto" ${settings.tema === "auto" ? "selected" : ""}>Automático (según el dispositivo)</option>
            <option value="light" ${settings.tema === "light" ? "selected" : ""}>Claro</option>
            <option value="dark" ${settings.tema === "dark" ? "selected" : ""}>Oscuro</option>
          </select>
        </div>
        <div class="field"><label>Paleta de color</label>
          <select id="fPaleta">
            ${[["sage", "🌿 Sage (por defecto)"], ["rosa", "🌸 Rosa"], ["lavanda", "💜 Lavanda"], ["beige", "🟤 Beige"]].map(([v, l]) => `<option value="${v}" ${settings.paleta === v ? "selected" : ""}>${l}</option>`).join("")}
          </select>
        </div>
        <div class="field"><label>Tamaño del texto</label>
          <select id="fTextSize">
            <option value="normal" ${settings.tamanoTexto === "normal" ? "selected" : ""}>Normal</option>
            <option value="grande" ${settings.tamanoTexto === "grande" ? "selected" : ""}>Grande</option>
          </select>
        </div>
        <div class="field"><label>Modo sencillo (menos tarjetas, letra más grande en días de brote/cansancio)</label>
          <select id="fModoSencillo">
            <option value="no" ${!settings.modoSencillo ? "selected" : ""}>Desactivado</option>
            <option value="si" ${settings.modoSencillo ? "selected" : ""}>Activado</option>
          </select>
        </div>
      </div>
      <div class="card">
        <p class="text-sm text-muted">Face ID, contraseña de respaldo, copias de seguridad cifradas y borrado de datos están ahora en "Mi perfil" → <strong>Bloqueo, Face ID y copias de seguridad</strong>.</p>
      </div>
      <div class="card">
        <h3>Actualizaciones</h3>
        <p class="text-sm">Versión instalada: <strong>${window.APP_VERSION || "?"}</strong> (${window.APP_RELEASE_DATE || ""})</p>
        <button class="btn secondary" id="checkUpdateBtn">🔄 Buscar actualizaciones</button>
        <div id="updateMsg" class="text-sm text-muted" style="margin-top:6px;"></div>
        <button class="btn ghost small" id="toggleChangelogBtn" style="margin-top:10px;">Ver novedades de versiones anteriores</button>
        <div id="changelogBox" style="display:none; margin-top:8px;"></div>
      </div>
    `;
    document.getElementById("backToPerfil").onclick = () => Router.navigate("perfil");
    wireUpdates();
    document.getElementById("fTema").onchange = (e) => {
      Store.saveSettings({ tema: e.target.value });
      applyTheme();
    };
    document.getElementById("fPaleta").onchange = (e) => {
      Store.saveSettings({ paleta: e.target.value });
      applyTheme();
    };
    document.getElementById("fTextSize").onchange = (e) => {
      Store.saveSettings({ tamanoTexto: e.target.value });
      applyTheme();
    };
    document.getElementById("fModoSencillo").onchange = (e) => {
      Store.saveSettings({ modoSencillo: e.target.value === "si" });
      UI.showToast("Se aplicará la próxima vez que entres en Inicio");
    };
  }

  function wireUpdates() {
    document.getElementById("toggleChangelogBtn").onclick = () => {
      const box = document.getElementById("changelogBox");
      const visible = box.style.display !== "none";
      box.style.display = visible ? "none" : "block";
      if (!visible) {
        const changelog = window.APP_CHANGELOG || [];
        box.innerHTML = changelog
          .map((c) => `<div class="card flat"><p class="text-sm" style="margin:0 0 4px;"><strong>${UI.escapeHtml(c.version)}</strong></p>
            <ul class="text-sm text-muted" style="margin:0; padding-left:18px;">${c.notas.map((n) => `<li>${UI.escapeHtml(n)}</li>`).join("")}</ul></div>`)
          .join("");
      }
    };
    document.getElementById("checkUpdateBtn").onclick = async () => {
      const msg = document.getElementById("updateMsg");
      if (!("serviceWorker" in navigator)) {
        msg.textContent = "Este navegador no admite actualizaciones automáticas en segundo plano.";
        return;
      }
      if (!navigator.onLine) {
        msg.textContent = "Sin conexión a internet ahora mismo: no se puede comprobar si hay una versión nueva.";
        return;
      }
      msg.textContent = "Buscando actualizaciones…";
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        if (!reg) {
          msg.textContent = "No se pudo comprobar (la app no tiene un service worker activo todavía).";
          return;
        }
        let foundUpdate = false;
        const onUpdateFound = () => { foundUpdate = true; };
        reg.addEventListener("updatefound", onUpdateFound);
        await reg.update();
        await new Promise((r) => setTimeout(r, 1200));
        reg.removeEventListener("updatefound", onUpdateFound);
        msg.textContent = foundUpdate
          ? "Hay una versión nueva descargándose: se aplicará sola en unos segundos y verás un aviso para recargar."
          : "Ya tienes la última versión disponible.";
      } catch (e) {
        msg.textContent = "No se pudo comprobar si hay actualizaciones (" + e.message + ").";
      }
    };
  }

  return { render };
})();

window.ViewPerfil = ViewPerfil;
