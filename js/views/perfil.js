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
  // Rangos de referencia orientativos de adulto (valores generales conocidos,
  // no son el rango personal de nadie). outOfRange marca, como mucho, un tono
  // sutil de aviso en el texto; nunca un icono ni un color de alarma.
  const LAB_PARAMS = [
    { key: "calprotectina", label: "Calprotectina fecal", unidad: " µg/g", rango: "<50 normal · 50-150 dudoso · >150 sugiere inflamación", outOfRange: (v) => v > 150 },
    { key: "pcr", label: "PCR", unidad: " mg/L", rango: "<5", outOfRange: (v) => v >= 5 },
    { key: "hierro", label: "Hierro", unidad: " µg/dL", rango: "60-170", outOfRange: (v) => v < 60 || v > 170 },
    { key: "ferritina", label: "Ferritina", unidad: " ng/mL", rango: "20-250", outOfRange: (v) => v < 20 || v > 250 },
    { key: "b12", label: "Vitamina B12", unidad: " pg/mL", rango: "200-900", outOfRange: (v) => v < 200 || v > 900 },
    { key: "vitaminaD", label: "Vitamina D", unidad: " ng/mL", rango: "30-100", outOfRange: (v) => v < 30 || v > 100 },
    { key: "hemoglobina", label: "Hemoglobina", unidad: " g/dL", rango: "12-17.5", outOfRange: (v) => v < 12 || v > 17.5 },
  ];

  function renderCitas(container) {
    container.innerHTML = backBtn() + `
      <div class="card">
        <div class="row between"><h3 style="margin:0;">Próximas citas</h3><button class="btn secondary small" id="addAppt">+ Añadir</button></div>
        <div id="apptList" class="col"></div>
      </div>
      <div class="card">
        <div class="row between"><h3 style="margin:0;">Analíticas</h3><button class="btn secondary small" id="addLab">+ Añadir</button></div>
        <p class="text-sm text-muted">Rangos orientativos generales, no son tu rango personal: coméntalos con tu equipo médico.</p>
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
      ? list.map((l) => renderLabItem(l)).join("") + renderLabEvolution()
      : `<p class="text-muted text-sm">Sin analíticas registradas.</p>`;
    box.querySelectorAll("[data-del-lab]").forEach((b) => (b.onclick = async () => {
      await Store.deleteLabResult(b.dataset.delLab);
      renderLabList();
    }));
    box.querySelectorAll("[data-view-doc]").forEach((b) => (b.onclick = async () => {
      const lab = list.find((l) => l.id === b.dataset.viewDoc);
      if (!lab || !lab.documentoId) return;
      const dataUrl = await Store.getLabDocumentDataUrl(lab.documentoId);
      const original = await Store.getLabDocumentOriginal(lab.documentoId);
      UI.openModal(`
        <button class="icon-btn modal-close" id="closeModalBtn">✕</button>
        <h2>Documento de analítica</h2>
        ${dataUrl ? `<img src="${dataUrl}" style="width:100%; border-radius:12px;" />` : `<p class="text-sm text-muted">No se pudo cargar el documento.</p>`}
        ${original
          ? `<button type="button" class="btn secondary small" id="descargarPdfOriginalBtn" style="margin-top:8px;">📄 Descargar el PDF completo (todas las páginas)</button>`
          : `<p class="text-sm text-muted" style="margin-top:8px;">Esto es solo la primera página, para vista rápida. Si el original era un PDF guardado antes de esta actualización, no se conservó completo; los PDF que adjuntes a partir de ahora se guardan íntegros y cifrados, y podrás descargarlos desde aquí.</p>`}
      `);
      document.getElementById("closeModalBtn").onclick = UI.closeModal;
      const dlBtn = document.getElementById("descargarPdfOriginalBtn");
      if (dlBtn && original) {
        dlBtn.onclick = () => {
          const url = URL.createObjectURL(original.blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = original.nombre || "analitica.pdf";
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 2000);
        };
      }
    }));
  }

  function renderLabItem(l) {
    const valores = LAB_PARAMS.filter((p) => l[p.key] !== null && l[p.key] !== undefined && l[p.key] !== "")
      .map((p) => {
        const v = Number(l[p.key]);
        const out = p.outOfRange(v);
        return `<div class="text-sm"${out ? ' style="color: var(--warn);"' : ""}>${p.label}: <strong>${v}${p.unidad}</strong> <span class="text-muted">(rango orientativo ${p.rango})</span></div>`;
      }).join("");
    const extras = (l.extra || [])
      .filter((e) => e && e.nombre)
      .map((e) => `<div class="text-sm">${UI.escapeHtml(e.nombre)}: <strong>${UI.escapeHtml(String(e.valor))}${e.unidad ? " " + UI.escapeHtml(e.unidad) : ""}</strong></div>`)
      .join("");
    const docBtn = l.documentoId ? `<button class="btn ghost small" data-view-doc="${l.id}" style="margin-top:4px;">📄 Ver documento</button>` : "";
    return `<div class="list-item" style="align-items:flex-start;">
        <div style="flex:1;">
          <strong>${UI.escapeHtml(UI.formatDateLong(l.fecha))}</strong>
          ${valores}
          ${extras}
          ${docBtn}
        </div>
        <button class="icon-btn" data-del-lab="${l.id}">🗑️</button>
      </div>`;
  }

  // Mini-gráficas de evolución por parámetro (solo si hay 2+ valores
  // históricos para ese parámetro; si no, simplemente no se muestra).
  function renderLabEvolution() {
    const all = Store.getLabs(); // ya viene ordenado por fecha ascendente
    const charts = LAB_PARAMS.map((p) => {
      const points = all
        .filter((l) => l[p.key] !== null && l[p.key] !== undefined && l[p.key] !== "")
        .map((l) => ({ label: UI.formatDateShort(l.fecha), value: Number(l[p.key]) }));
      if (points.length < 2) return "";
      const values = points.map((d) => d.value);
      const min = Math.min(...values);
      const max = Math.max(...values);
      const pad = (max - min) * 0.15 || Math.abs(max) * 0.1 || 1;
      return `<div style="margin-bottom:10px;">
        <div class="text-sm" style="margin-bottom:4px;"><strong>${p.label}</strong></div>
        ${Charts.lineChart({ data: points, min: min - pad, max: max + pad, color: "var(--sage-dark)" })}
      </div>`;
    }).join("");
    if (!charts) return "";
    return `<div class="card flat" style="margin-top:10px;">
      <h4 style="margin:0 0 6px;">Evolución</h4>
      ${charts}
    </div>`;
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
      <h4 style="margin:12px 0 4px;">Otros parámetros (opcional, hasta 3)</h4>
      <div class="col">
        ${[0, 1, 2].map((i) => `
          <div class="grid-2">
            <div class="field"><label>Nombre ${i + 1}</label><input type="text" id="fExtraNombre${i}" placeholder="Ej. Albúmina" /></div>
            <div class="field"><label>Valor y unidad</label>
              <div class="row" style="gap:6px;">
                <input type="number" step="any" id="fExtraValor${i}" style="flex:1;" />
                <input type="text" id="fExtraUnidad${i}" placeholder="unidad" style="flex:1;" />
              </div>
            </div>
          </div>
        `).join("")}
      </div>
      <div class="field"><label>Adjuntar foto o PDF del informe (opcional)</label>
        <input type="file" id="fLabDoc" accept="image/*,application/pdf" />
        <p class="text-sm text-muted" style="margin:4px 0 0;">El reconocimiento automático de texto (OCR) es opcional, corre en tu propio dispositivo y solo propone sugerencias editables; nunca inventa valores ni interpreta el resultado.</p>
        <div id="labDocPreview"></div>
      </div>
      <button class="btn" id="saveLabBtn" style="margin-top:8px;">Guardar</button>
    `);
    document.getElementById("closeModalBtn").onclick = UI.closeModal;
    let labDocDataUrl = null;
    let lastAttachedFile = null;
    document.getElementById("fLabDoc").onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) {
        labDocDataUrl = null;
        lastAttachedFile = null;
        document.getElementById("labDocPreview").innerHTML = "";
        return;
      }
      lastAttachedFile = file;
      document.getElementById("labDocPreview").innerHTML = `<p class="text-sm text-muted">Comprimiendo…</p>`;
      let multiPageAviso = "";
      try {
        if (Ocr.isPdf(file)) {
          const { dataUrl: pageDataUrl, numPages } = await PdfReader.renderFirstPageToDataUrl(file);
          labDocDataUrl = await UI.dataUrlToThumbnail(pageDataUrl, { targetMaxBytes: 220 * 1024, startDim: 1080, minDim: 480 });
          if (numPages > 1) {
            multiPageAviso = `<div class="banner yellow" style="margin-top:6px;"><div class="text-sm">⚠️ Este PDF tiene ${numPages} páginas. El reconocimiento automático (OCR) SOLO lee la primera: si el valor que buscas está en otra página, revisa y rellénalo a mano.</div></div>`;
          }
        } else {
          labDocDataUrl = await UI.fileToThumbnail(file, { targetMaxBytes: 220 * 1024, startDim: 1080, minDim: 480 });
        }
      } catch (err) {
        document.getElementById("labDocPreview").innerHTML = `<p class="text-sm text-muted">No se ha podido procesar el archivo (${(err && err.message) || "error desconocido"}). Prueba con otra foto o PDF.</p>`;
        labDocDataUrl = null;
        return;
      }
      document.getElementById("labDocPreview").innerHTML = `
        <img src="${labDocDataUrl}" style="width:100%; border-radius:12px; margin-top:6px;" />
        ${multiPageAviso}
        <button type="button" class="btn secondary small" id="ocrBtn" style="margin-top:8px;">🔍 Reconocer automáticamente</button>
        <div id="ocrStatus" class="text-sm text-muted" style="margin-top:4px;"></div>
      `;
      wireOcrButton();
    };

    function wireOcrButton() {
      const btn = document.getElementById("ocrBtn");
      const status = document.getElementById("ocrStatus");
      if (!btn) return;
      btn.onclick = async () => {
        btn.disabled = true;
        try {
          if (!(await Ocr.isAvailable())) {
            if (!confirm("¿Descargar el paquete de reconocimiento de texto en español (~2,2MB)? Se hace una sola vez; necesitas conexión a internet solo ahora. No se envía ningún documento a ningún sitio: todo el reconocimiento ocurre en tu dispositivo.")) {
              btn.disabled = false;
              return;
            }
            await Ocr.downloadModel((frac) => { status.textContent = `Descargando paquete de idioma… ${Math.round(frac * 100)}%`; });
          }
          status.textContent = "Reconociendo texto, puede tardar unos segundos…";
          const { candidates, dateGuess } = await Ocr.recognize(lastAttachedFile, { timeoutMs: 60000 });
          applyOcrSuggestions(candidates, dateGuess);
          status.textContent = candidates.length
            ? `Se han propuesto ${candidates.length} valor(es) resaltado(s); revísalos antes de guardar.`
            : "No se ha reconocido ningún valor con claridad; puedes rellenar los campos a mano.";
        } catch (e) {
          status.textContent = (e && e.message) || "No se pudo reconocer el texto.";
        } finally {
          btn.disabled = false;
        }
      };
    }

    function normalizeDateGuess(raw) {
      const m = raw.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);
      if (!m) return null;
      let [, d, mo, y] = m;
      if (y.length === 2) y = `20${y}`;
      d = d.padStart(2, "0");
      mo = mo.padStart(2, "0");
      if (+mo < 1 || +mo > 12 || +d < 1 || +d > 31) return null;
      return `${y}-${mo}-${d}`;
    }

    function markSuggested(fieldId) {
      const input = document.getElementById(fieldId);
      if (!input) return;
      input.style.outline = "2px solid var(--accent)";
      input.title = "Sugerencia del OCR: revisa que sea correcta antes de guardar";
    }

    function applyOcrSuggestions(candidates, dateGuess) {
      const FIELD_BY_KEY = { calprotectina: "fCalp", pcr: "fPcr", hierro: "fHierro", ferritina: "fFerritina", b12: "fB12", vitaminaD: "fVitD", hemoglobina: "fHb" };
      if (dateGuess) {
        const norm = normalizeDateGuess(dateGuess);
        if (norm) {
          document.getElementById("fFecha").value = norm;
          markSuggested("fFecha");
        }
      }
      for (const c of candidates) {
        const fieldId = FIELD_BY_KEY[c.key];
        const input = fieldId && document.getElementById(fieldId);
        if (!input || input.value) continue; // no pisa un valor que la usuaria ya haya escrito a mano
        input.value = c.value;
        markSuggested(fieldId);
      }
    }
    document.getElementById("saveLabBtn").onclick = async (ev) => {
      ev.target.disabled = true;
      const extra = [0, 1, 2]
        .map((i) => ({
          nombre: document.getElementById(`fExtraNombre${i}`).value.trim(),
          valor: document.getElementById(`fExtraValor${i}`).value,
          unidad: document.getElementById(`fExtraUnidad${i}`).value.trim(),
        }))
        .filter((e) => e.nombre && e.valor !== "");
      const originalParaGuardar = lastAttachedFile && Ocr.isPdf(lastAttachedFile) ? lastAttachedFile : null;
      const documentoId = labDocDataUrl ? await Store.saveLabDocument(labDocDataUrl, originalParaGuardar) : null;
      const entry = {
        fecha: document.getElementById("fFecha").value,
        calprotectina: document.getElementById("fCalp").value || null,
        pcr: document.getElementById("fPcr").value || null,
        hierro: document.getElementById("fHierro").value || null,
        ferritina: document.getElementById("fFerritina").value || null,
        b12: document.getElementById("fB12").value || null,
        vitaminaD: document.getElementById("fVitD").value || null,
        hemoglobina: document.getElementById("fHb").value || null,
      };
      if (extra.length) entry.extra = extra.map((e) => ({ nombre: e.nombre, valor: Number(e.valor), unidad: e.unidad }));
      if (documentoId) entry.documentoId = documentoId;
      Store.addLabResult(entry);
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
