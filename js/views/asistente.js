// Asistente personal: basado en reglas y palabras clave sobre tus propios
// datos (perfil, recetas, rutinas y diario). NO es un modelo de lenguaje ni
// se conecta a ningún servicio externo: todo ocurre en tu dispositivo.
// No sustituye el consejo de tu equipo médico ni garantiza mejoría.
const ViewAsistente = (() => {
  let messages = [];
  let opened = false;

  const SYMPTOM_SYNONYMS = {
    hinchazon: ["hinchada", "hinchado", "hinchazón", "hinchazon", "inflamada", "inflamado"],
    gases: ["gases", "flatulencia"],
    dolor: ["dolor", "duele", "me duele"],
    diarrea: ["diarrea", "suelta"],
    estrenimiento: ["estreñida", "estreñido", "estrenimiento", "estreñimiento"],
    cansancio: ["cansada", "cansado", "cansancio", "agotada", "agotado", "sin energia", "sin energía"],
    brote: ["brote"],
    mantenimiento: ["bien", "normal"],
  };
  const MEAL_SYNONYMS = {
    desayuno: ["desayuno", "desayunar"],
    media_manana: ["media mañana", "almuerzo"],
    comida: ["comida", "comer", "almorzar", "mediodía", "mediodia"],
    merienda: ["merienda", "merendar"],
    cena_ligera: ["cena", "cenar"],
    cena_caliente: ["cena", "cenar"],
  };
  const STOPWORDS = new Set(["tengo", "estos", "ingredientes", "puedo", "preparar", "para", "con", "qué", "que", "hoy", "cocinar", "algo", "unos", "unas", "tengo", "casa", "minutos", "rapido", "rápido", "esta", "este"]);

  function normalize(s) {
    return s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "");
  }

  function open() {
    const overlay = UI.openModal(`
      <button class="icon-btn modal-close" id="closeModalBtn">✕</button>
      <h2>🤖 Asistente de Mi Equilibrio</h2>
      <p class="text-sm text-muted">Basado en reglas sobre tus propios datos (sin conexión a internet ni IA externa). No sustituye a tu equipo médico.</p>
      <div id="chatBox" class="col" style="max-height:48vh; overflow-y:auto; margin-bottom:10px;"></div>
      <div class="row">
        <input type="text" id="chatInput" placeholder="Escribe tu pregunta..." />
        <button class="btn small" id="chatSendBtn">➤</button>
      </div>
      <div class="row wrap" style="margin-top:8px;">
        ${["Estoy hinchada, ¿qué ceno?", "Estoy en brote, ¿qué ejercicio hago?", "¿Qué tupper llevo mañana?", "¿Qué preparo para toda la semana?", "Tengo estreñimiento, ¿qué puedo comer?", "¿Cuánta agua debería beber hoy?"].map((s) => `<span class="pill small tag quick-q">${s}</span>`).join("")}
      </div>
      <div class="row between" style="margin-top:10px;">
        <button class="btn ghost small" id="saveLastBtn">⭐ Guardar última respuesta</button>
        <button class="btn ghost small" id="viewFavBtn">📌 Ver guardadas</button>
      </div>
    `);
    document.getElementById("closeModalBtn").onclick = UI.closeModal;
    document.getElementById("chatSendBtn").onclick = send;
    document.getElementById("chatInput").addEventListener("keydown", (e) => { if (e.key === "Enter") send(); });
    overlay.querySelectorAll(".quick-q").forEach((q) => (q.onclick = () => { document.getElementById("chatInput").value = q.textContent; send(); }));
    document.getElementById("saveLastBtn").onclick = saveLast;
    document.getElementById("viewFavBtn").onclick = openFavorites;

    if (!opened) {
      messages.push({ from: "bot", text: "¡Hola! Puedo ayudarte con ideas de comidas, tuppers, ejercicio o tu diario. ¿Qué necesitas?" });
      opened = true;
    }
    renderMessages();
  }

  function renderMessages() {
    const box = document.getElementById("chatBox");
    if (!box) return;
    box.innerHTML = messages
      .map(
        (m) => `<div style="align-self:${m.from === "bot" ? "flex-start" : "flex-end"}; max-width:85%; background:${m.from === "bot" ? "var(--surface-2)" : "var(--accent)"}; color:${m.from === "bot" ? "var(--text)" : "#fff"}; padding:10px 13px; border-radius:14px; font-size:13.5px;">${m.html || UI.escapeHtml(m.text)}</div>`
      )
      .join("");
    box.scrollTop = box.scrollHeight;
  }

  function send() {
    const input = document.getElementById("chatInput");
    const text = input.value.trim();
    if (!text) return;
    messages.push({ from: "user", text });
    const { reply, html } = respond(text);
    messages.push({ from: "bot", text: reply, html });
    input.value = "";
    renderMessages();
  }

  function detectSymptom(norm) {
    for (const [key, words] of Object.entries(SYMPTOM_SYNONYMS)) {
      if (words.some((w) => norm.includes(normalize(w)))) return key;
    }
    return null;
  }
  function detectMeal(norm) {
    for (const [key, words] of Object.entries(MEAL_SYNONYMS)) {
      if (words.some((w) => norm.includes(normalize(w)))) return key;
    }
    return null;
  }

  function miniCardsHtml(items, type) {
    return items
      .map((it) => {
        const name = type === "recipe" ? it.n : it.n;
        const meta = type === "recipe" ? `⏱ ${it.t} min · ${it.kcal} kcal` : `⏱ ${it.duracion} min`;
        const action = type === "recipe" ? `ViewAlimentacion.openRecipe('${it.id}')` : `ViewEjercicio.openRoutine('${it.id}')`;
        return `<div class="recipe-card" style="cursor:pointer; margin-top:6px;" onclick="UI.closeModal(); ${action}">
          <div class="recipe-thumb">${it.icon}</div>
          <div class="recipe-info"><h4 style="font-size:13.5px;">${UI.escapeHtml(name)}</h4><div class="recipe-meta">${meta}</div></div>
        </div>`;
      })
      .join("");
  }

  function respond(rawText) {
    const norm = normalize(rawText);

    // 1) Patrones del diario
    if (norm.includes("patron") || (norm.includes("diario") && norm.includes("aparec"))) {
      return respondPatterns();
    }

    // 2) Menú para toda la semana / tupper de oficina
    if (norm.includes("semana") || norm.includes("tupper") || norm.includes("oficina")) {
      const pool = RECIPES.filter((r) => r.tupper);
      const picks = [pool[0], pool[Math.floor(pool.length / 3)], pool[Math.floor((pool.length * 2) / 3)]];
      return {
        reply: "Aquí tienes algunas opciones de tupper. Puedes ver y ajustar el menú completo en Alimentación → Tuppers y menú.",
        html: `<div>Aquí tienes algunas opciones de tupper:</div>${miniCardsHtml(picks, "recipe")}`,
      };
    }

    // 3) Brote + ejercicio
    if (norm.includes("brote") && (norm.includes("ejercicio") || norm.includes("mover") || norm.includes("actividad"))) {
      const picks = EXERCISES.filter((e) => e.nivel === "brote");
      return {
        reply: "En brote, prioriza el descanso y, si tu equipo médico lo permite, solo movimiento muy suave:",
        html: `<div>En brote, prioriza el descanso y, si tus síntomas y tu equipo médico lo permiten, solo movimiento muy suave:</div>${miniCardsHtml(picks, "exercise")}`,
      };
    }

    // 4) Horas de sueño
    const sleepMatch = norm.match(/(\d+)\s*horas?/);
    if (sleepMatch && (norm.includes("dormido") || norm.includes("sueno") || norm.includes("dormir"))) {
      const h = Number(sleepMatch[1]);
      const consejo = h < 6
        ? "Has dormido pocas horas: hoy puede ser buen día para bajar la intensidad del ejercicio y priorizar comidas sencillas."
        : "Parece un descanso razonable. Aun así, escucha a tu cuerpo durante el día.";
      return { reply: `${consejo} ${WELLNESS_CATEGORIES.sueno.consejo}` };
    }

    // 4b) Hidratación (antes del matching genérico de ingredientes, que "agua" dispararía igualmente)
    if (norm.includes("agua") || norm.includes("hidrat")) {
      const profile = Store.getProfile();
      const today = Store.getHydration();
      return { reply: `Tu objetivo son ${profile.objetivoHidratacionMl} ml al día; hoy llevas ${today} ml registrados. Repartir el agua en varias tomas pequeñas suele sentar mejor que beber mucho de golpe.` };
    }

    // 5) Ingrediente + tiempo (p. ej. "bacalao" + "10 minutos")
    const timeMatch = norm.match(/(\d+)\s*min/);
    const tokens = norm.split(/[^a-zñ]+/).filter((t) => t.length >= 4 && !STOPWORDS.has(t));
    if (tokens.length) {
      const scored = RECIPES.map((r) => {
        const ingText = normalize(r.ing.join(" ") + " " + r.n);
        const score = tokens.filter((t) => ingText.includes(t)).length;
        return { r, score };
      }).filter((x) => x.score > 0);
      scored.sort((a, b) => b.score - a.score);
      let candidates = scored.map((x) => x.r);
      if (timeMatch) candidates = candidates.filter((r) => r.t <= Number(timeMatch[1]) + 5);
      if (candidates.length) {
        return {
          reply: "Con eso que mencionas, estas recetas podrían encajar:",
          html: `<div>Con eso que mencionas, estas recetas podrían encajar:</div>${miniCardsHtml(candidates.slice(0, 3), "recipe")}`,
        };
      }
    }

    // 6) Síntoma + comida
    const symptom = detectSymptom(norm);
    const meal = detectMeal(norm);
    if (symptom || meal) {
      const foodKey = symptom && SYMPTOM_FOOD_GUIDE[symptom] ? symptom : "mantenimiento";
      let pool = RECIPES.filter((r) => r.estados.includes(foodKey));
      if (meal) pool = pool.filter((r) => r.cat.includes(meal));
      if (!pool.length) pool = RECIPES.filter((r) => r.estados.includes(foodKey));
      const picks = pool.slice(0, 3);
      const guideNote = symptom && SYMPTOM_FOOD_GUIDE[symptom] ? ` Cocciones recomendadas: ${SYMPTOM_FOOD_GUIDE[symptom].coccion.join(", ")}.` : "";
      return {
        reply: `Te propongo estas opciones.${guideNote}`,
        html: `<div>Te propongo estas opciones.${guideNote ? " " + UI.escapeHtml(guideNote) : ""}</div>${miniCardsHtml(picks, "recipe")}`,
      };
    }

    // 7) Fallback
    return {
      reply: "Puedo ayudarte con ideas de comidas según cómo te encuentres, tuppers para la semana, rutinas de ejercicio o patrones de tu diario. ¿Puedes contarme un poco más (por ejemplo, cómo te sientes o qué ingredientes tienes)?",
    };
  }

  function respondPatterns() {
    const entries = Store.getDiaryEntries();
    const FOOD_KEYWORDS = ["leche", "lácteos", "queso", "pan", "trigo", "gluten", "legumbres", "picante", "fritos",
      "alcohol", "café", "cebolla", "col", "brócoli", "huevo", "azúcar", "embutido"];
    const tally = {};
    FOOD_KEYWORDS.forEach((k) => (tally[k] = { bad: 0, total: 0 }));
    entries.forEach((e) => {
      const text = (e.comidas || "").toLowerCase();
      const malestar = (Number(e.dolor) || 0) >= 6 || (Number(e.hinchazon) || 0) >= 6;
      FOOD_KEYWORDS.forEach((k) => {
        if (text.includes(k)) {
          tally[k].total++;
          if (malestar) tally[k].bad++;
        }
      });
    });
    const candidates = Object.entries(tally).filter(([, v]) => v.total >= 2 && v.bad / v.total >= 0.6);
    if (!candidates.length) {
      return { reply: "Todavía no veo suficientes datos en tu diario para sugerir patrones. Sigue registrando comidas y síntomas y vuelve a preguntarme." };
    }
    const txt = candidates.map(([k, v]) => `${k} (${v.bad}/${v.total} veces con molestias)`).join(", ");
    return { reply: `Esto NO es una intolerancia confirmada, solo una coincidencia a vigilar: ${txt}. Coméntalo con tu especialista si se repite.` };
  }

  function saveLast() {
    const lastUser = [...messages].reverse().find((m) => m.from === "user");
    const lastBot = [...messages].reverse().find((m) => m.from === "bot");
    if (!lastBot) return UI.showToast("Todavía no hay ninguna respuesta que guardar");
    Store.addAssistantFavorite({ pregunta: lastUser ? lastUser.text : "", respuesta: lastBot.text || "" });
    UI.showToast("Respuesta guardada en 📌 Ver guardadas");
  }

  function openFavorites() {
    const list = Store.getAssistantFavorites();
    UI.openModal(`
      <button class="icon-btn modal-close" id="closeModalBtn">✕</button>
      <h2>📌 Respuestas guardadas</h2>
      ${list.length ? list.map((f) => `<div class="card flat">
          <div class="row between"><strong class="text-sm">${UI.escapeHtml(f.pregunta || "")}</strong><button class="icon-btn" data-del="${f.id}">🗑️</button></div>
          <p class="text-sm text-muted">${UI.escapeHtml(f.respuesta)}</p>
        </div>`).join("") : `<p class="text-muted text-sm">Todavía no has guardado ninguna respuesta.</p>`}
    `);
    document.getElementById("closeModalBtn").onclick = UI.closeModal;
    document.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => { Store.deleteAssistantFavorite(b.dataset.del); openFavorites(); }));
  }

  return { open };
})();

window.ViewAsistente = ViewAsistente;
