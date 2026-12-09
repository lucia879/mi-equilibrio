// Modo Rescate Digestivo: plan orientativo rápido ante malestar, accesible
// desde cualquier pantalla. No diagnostica; prioriza la seguridad médica.
const ViewRescate = (() => {
  const OPCIONES = [
    { v: "hinchazon", label: "Hinchazón abdominal", icon: "🎈" },
    { v: "gases", label: "Gases", icon: "💨" },
    { v: "dolor", label: "Dolor", icon: "😣" },
    { v: "diarrea", label: "Diarrea", icon: "💧" },
    { v: "estrenimiento", label: "Estreñimiento", icon: "🐌" },
    { v: "nauseas", label: "Náuseas", icon: "🤢" },
    { v: "cansancio", label: "Cansancio", icon: "🥱" },
    { v: "posible_brote", label: "Posible brote", icon: "⚠️" },
    { v: "brote_confirmado", label: "Brote confirmado", icon: "🚨" },
    { v: "mal_descanso", label: "Mal descanso", icon: "😴" },
  ];

  function open() {
    let selected = new Set();
    let alarma = false;
    const overlay = UI.openModal(`
      <button class="icon-btn modal-close" id="closeRescate">✕</button>
      <h2>🆘 Hoy no me encuentro bien</h2>
      <p class="text-sm text-muted">Selecciona lo que notas ahora mismo. Esto es orientativo y no sustituye a tu equipo médico.</p>
      <div class="row wrap" id="rescateOptions">
        ${OPCIONES.map((o) => `<span class="pill small" data-v="${o.v}">${o.icon} ${o.label}</span>`).join("")}
      </div>
      <div class="checkbox-row" style="margin-top:10px;">
        <input type="checkbox" id="rescateAlarma" />
        <span class="label">Tengo signos de alarma (dolor intenso/progresivo, sangrado, fiebre, vómitos repetidos, no puedo hidratarme)</span>
      </div>
      <button class="btn" id="rescateGenerar" style="margin-top:12px;">Generar mi plan orientativo</button>
      <div id="rescatePlan"></div>
    `);
    document.getElementById("closeRescate").onclick = UI.closeModal;
    overlay.querySelectorAll("#rescateOptions .pill").forEach((p) => {
      p.onclick = () => {
        p.classList.toggle("selected");
        if (selected.has(p.dataset.v)) selected.delete(p.dataset.v);
        else selected.add(p.dataset.v);
      };
    });
    document.getElementById("rescateAlarma").onchange = (e) => (alarma = e.target.checked);
    document.getElementById("rescateGenerar").onclick = () => renderPlan(Array.from(selected), alarma);
  }

  function renderPlan(symptoms, alarma) {
    const box = document.getElementById("rescatePlan");
    if (!symptoms.length && !alarma) {
      box.innerHTML = `<p class="text-muted text-sm">Selecciona al menos un síntoma.</p>`;
      return;
    }
    if (alarma) {
      // Mismo contenido que usa "Seguridad médica" y el Asistente
      // (SAFETY_ALERTS, en js/data/medicalRefs.js): una sola definición de
      // "qué es una alarma", no tres copias del mismo texto que puedan
      // quedar descoordinadas entre sí si se actualiza una y no las otras.
      const detalle = (window.SAFETY_ALERTS || [])
        .filter((a) => a.nivel === "urgente")
        .map((a) => `<div class="banner red" style="margin-top:6px;">🚨 <div><strong>${UI.escapeHtml(a.titulo)}</strong><br>${UI.escapeHtml(a.accion)}</div></div>`)
        .join("");
      box.innerHTML = `
        <div class="banner red">🚨 <div><strong>Prioriza tu seguridad</strong><br>
          Con signos de alarma, contacta cuanto antes con tu equipo de Digestivo. Si es grave, acude a urgencias o llama al <a href="tel:112" style="font-weight:800;">112</a>.</div>
        </div>
        ${detalle}
        <p class="text-sm text-muted">El resto de recomendaciones de alimentación y ejercicio quedan en segundo plano hasta que tengas una valoración médica.</p>
      `;
      return;
    }

    const profile = Store.getProfile();
    const primary = symptoms.includes("brote_confirmado") ? "brote"
      : symptoms.includes("posible_brote") ? "brote"
      : symptoms.find((s) => SYMPTOM_FOOD_GUIDE[s]) || "mantenimiento";
    const guide = SYMPTOM_FOOD_GUIDE[primary] || SYMPTOM_FOOD_GUIDE.mantenimiento;
    const exLevel = primary === "brote" ? "brote" : "leve";
    const exPicks = EXERCISES.filter((e) => e.nivel === exLevel).slice(0, 2);
    const recipes = RECIPES.filter((r) => r.estados.includes(primary)).slice(0, 3);

    const quickKeyMap = { dolor: "dolor_abdominal", hinchazon: "levantarse_hinchada", diarrea: "diarrea", cansancio: "muy_cansada", mal_descanso: "dormido_mal" };
    const quickKey = symptoms.map((s) => quickKeyMap[s]).find(Boolean);
    const quick = quickKey ? QUICK_GUIDES[quickKey] : null;

    const jornada = profile.horarioLaboral || {};
    box.innerHTML = `
      <div class="card flat">
        <h3>Qué podrías comer / beber ahora</h3>
        <div class="row wrap">${guide.tolerar.map((t) => `<span class="pill small tag">✅ ${UI.escapeHtml(t)}</span>`).join("")}</div>
        <p class="text-sm" style="margin-top:8px;">💧 ${UI.escapeHtml(guide.hidratacion)}</p>
      </div>
      <div class="card flat">
        <h3>Ingredientes a limitar ahora</h3>
        <div class="row wrap">${guide.limitar.map((t) => `<span class="pill small tag">🚫 ${UI.escapeHtml(t)}</span>`).join("")}</div>
      </div>
      <div class="card flat">
        <h3>Ideas para tu siguiente comida</h3>
        ${recipes.map((r) => `<div class="recipe-card" style="cursor:pointer;" data-open-recipe="${r.id}"><div class="recipe-thumb">${r.icon}</div><div class="recipe-info"><h4 style="font-size:13.5px;">${UI.escapeHtml(r.n)}</h4><div class="recipe-meta">⏱ ${r.t} min</div></div></div>`).join("")}
      </div>
      <div class="card flat">
        <h3>Actividad física / descanso</h3>
        ${exLevel === "brote" ? `<p class="text-sm">Prioriza el descanso. Solo movimiento muy suave si tus síntomas y tu equipo médico lo permiten.</p>` : ""}
        ${exPicks.map((e) => `<div class="recipe-card" style="cursor:pointer;" data-open-routine="${e.id}"><div class="recipe-thumb">${e.icon}</div><div class="recipe-info"><h4 style="font-size:13.5px;">${UI.escapeHtml(e.n)}</h4><div class="recipe-meta">⏱ ${e.duracion} min</div></div></div>`).join("")}
      </div>
      ${jornada.inicio ? `<div class="card flat">
        <h3>Cómo adaptar tu jornada laboral</h3>
        <p class="text-sm">Tu jornada habitual es de ${UI.escapeHtml(jornada.inicio)} a ${UI.escapeHtml(jornada.fin || "")}. Si lo necesitas: haz pausas breves para estirar o respirar, ten agua y un snack suave a mano, y no te aguantes la urgencia intestinal. Si las molestias son intensas, valora avisar en el trabajo y descansar.</p>
      </div>` : ""}
      ${quick ? `<div class="card flat">
        <h3>${UI.escapeHtml(quick.titulo)}</h3>
        <ul>${quick.autocuidado.map((a) => `<li>${UI.escapeHtml(a)}</li>`).join("")}</ul>
        <h4>Cuándo consultar</h4>
        <ul>${quick.cuandoConsultar.map((a) => `<li>${UI.escapeHtml(a)}</li>`).join("")}</ul>
      </div>` : ""}
      <div class="banner orange">⚠️ Este plan es orientativo. Si los síntomas son intensos, progresivos o no mejoran, contacta con tu equipo de Digestivo; ante signos de alarma, acude a urgencias o llama al 112.</div>
    `;
    box.querySelectorAll("[data-open-recipe]").forEach((el) => {
      el.onclick = () => { UI.closeModal(); ViewAlimentacion.openRecipe(el.dataset.openRecipe); };
    });
    box.querySelectorAll("[data-open-routine]").forEach((el) => {
      el.onclick = () => { UI.closeModal(); ViewEjercicio.openRoutine(el.dataset.openRoutine); };
    });
  }

  return { open };
})();

window.ViewRescate = ViewRescate;
