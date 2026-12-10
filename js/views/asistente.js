// Asistente personal: motor de reglas determinista sobre tus propios datos
// (perfil, nevera/despensa, recetas, rutinas y diario). NO es un modelo de
// lenguaje ni se conecta a ningún servicio externo: todo ocurre en tu
// dispositivo. Mantiene el contexto de la conversación (síntomas, tipo de
// comida, tiempo disponible, ingredientes, preferencias) para poder
// responder a preguntas sucesivas como "no tengo pescado" o "dame otra
// alternativa". No sustituye el consejo de tu equipo médico ni garantiza
// mejoría, y reconoce explícitamente cuándo no tiene información suficiente
// en vez de inventar una respuesta.
//
// Nota de diseño (2026-12, revisión integral; reconfirmado en la revisión
// posterior "foco en IA"): se investigó un LLM local (WebLLM/
// transformers.js) para esto; se descartó por fragilidad real en
// Safari/iOS (cuelgues y recargas documentados con modelos incluso
// pequeños) — ver SPEC.md. Al revisar de nuevo esta decisión, los informes
// públicos de WebKit de 2026 siguen describiendo el mismo problema (Safari
// iOS impone un límite de memoria de página mucho más estricto que
// Android/escritorio —no es un límite físico del dispositivo— y recarga
// la pestaña durante la inferencia incluso con modelos pequeños); la
// investigación más reciente que promete reducir ese consumo de memoria
// sigue siendo un prototipo académico, no una librería lista para usar en
// una app de salud donde la estabilidad es prioritaria. Este motor de
// reglas con contexto conjunto, ampliado en esta revisión (nutrición,
// análisis diario, patrones), es la alternativa elegida mientras eso no
// cambie.
const ViewAsistente = (() => {
  const DEFAULT_CONTEXT = { sintomas: null, comida: null, tiempoMax: null, metodo: null, caliente: null, soloTupper: null, excluir: [], incluir: [], mostrados: [], ultimaLista: [] };
  // Cuántos mensajes como máximo se guardan entre sesiones: suficiente para
  // que la conversación tenga continuidad real, sin dejar crecer el
  // registro sin límite si se usa el asistente durante meses.
  const MAX_SAVED_MESSAGES = 60;
  let messages = [];
  let opened = false;
  // Contexto de la conversación en curso: se combina (no se sustituye) con
  // cada mensaje nuevo, para poder responder a preguntas sucesivas.
  let context = { ...DEFAULT_CONTEXT };

  // Mejora (auditoría dic. 2026, punto 9 "continuidad conversacional"):
  // antes "messages"/"context" vivían solo en memoria de la pestaña, así
  // que una recarga de página (iOS puede recargar una PWA en segundo plano
  // para liberar memoria) borraba sin avisar toda la conversación. Ahora se
  // guardan cifrados (Store.saveAssistantState) y se restauran al abrir.
  function persistState() {
    try {
      Store.saveAssistantState({ messages: messages.slice(-MAX_SAVED_MESSAGES), context });
    } catch (e) {
      console.warn("No se pudo guardar el estado del asistente", e);
    }
  }

  function restoreState() {
    let saved = null;
    try {
      saved = Store.getAssistantState();
    } catch (e) {
      console.warn("No se pudo recuperar el estado del asistente", e);
    }
    if (saved && Array.isArray(saved.messages) && saved.messages.length) {
      messages = saved.messages;
      context = { ...DEFAULT_CONTEXT, ...(saved.context || {}) };
      return true;
    }
    return false;
  }

  function resetConversation() {
    messages = [];
    context = { ...DEFAULT_CONTEXT };
    Store.clearAssistantState();
    messages.push({ from: "bot", text: "¡Hola! Cuéntame cómo te encuentras, qué tipo de comida necesitas y cuánto tiempo tienes, y te propongo opciones. Puedes seguir preguntando después (\"no tengo pescado\", \"dame otra\", \"prefiero algo caliente\")." });
    renderMessages();
  }

  const SYMPTOM_SYNONYMS = {
    hinchazon: ["hinchada", "hinchado", "hinchazón", "hinchazon", "inflamada", "inflamado"],
    gases: ["gases", "flatulencia", "flatulencias"],
    dolor: ["dolor", "duele", "me duele", "molestias"],
    diarrea: ["diarrea", "suelta", "sueltas"],
    estrenimiento: ["estreñida", "estreñido", "estrenimiento", "estreñimiento"],
    cansancio: ["cansada", "cansado", "cansancio", "agotada", "agotado", "sin energia", "sin energía"],
    nauseas: ["nausea", "náusea", "nauseas", "náuseas", "ganas de vomitar", "mareada", "mareado", "mareo"],
    brote: ["brote"],
    mantenimiento: ["bien", "normal"],
  };
  const MEAL_SYNONYMS = {
    desayuno: ["desayuno", "desayunar"],
    media_manana: ["media mañana", "media manana", "almuerzo"],
    comida: ["comida", "comer", "almorzar", "mediodía", "mediodia"],
    merienda: ["merienda", "merendar"],
    cena: ["cena", "cenar"],
    snack_dulce: ["snack", "picoteo", "algo dulce"],
  };
  const STOPWORDS = new Set(["tengo", "estos", "ingredientes", "puedo", "preparar", "para", "con", "que", "hoy", "cocinar", "algo", "unos", "unas", "casa", "minutos", "rapido", "rápido", "esta", "este", "quiero", "necesito", "dame", "algo"]);
  // Palabras de parada para la extracción de ingredientes a excluir/incluir:
  // evita que "no tengo tiempo" se interprete como "excluir tiempo".
  const NOT_AN_INGREDIENT = new Set(["tiempo", "ganas", "hambre", "prisa", "ni idea", "nada"]);

  function normalize(s) {
    return s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "");
  }

  const MEAL_SLOT_STEMS = [
    ["desayun", "desayuno"], ["almuerz", "comida"], ["mediodia", "comida"], ["comid", "comida"],
    ["merend", "merienda"], ["cenad", "cena_ligera"], ["cenar", "cena_ligera"], ["cena", "cena_ligera"],
    ["tupper", "tupper"], ["snack", "snack"],
  ];
  function mealSlotStemFound(norm) {
    const hit = MEAL_SLOT_STEMS.find(([stem]) => norm.includes(stem));
    return hit ? hit[1] : null;
  }

  function combineReplies(partes) {
    const reply = partes.map((p) => p.reply).filter(Boolean).join(" ");
    const html = partes.map((p) => p.html || (p.reply ? `<div>${UI.escapeHtml(p.reply)}</div>` : "")).join("");
    return { reply, html };
  }

  function open() {
    const overlay = UI.openModal(`
      <button class="icon-btn modal-close" id="closeModalBtn">✕</button>
      <div class="row between" style="align-items:center;">
        <h2 style="margin:0;">🤖 Asistente de Mi Equilibrio</h2>
        <div class="row" style="gap:4px;">
          <button class="icon-btn" id="resetChatBtn" title="Empezar una conversación nueva">🗑️</button>
          <button class="icon-btn" id="prefsBtn" title="Mis preferencias de alimentación">⚙️</button>
        </div>
      </div>
      <p class="text-sm text-muted">Basado en reglas sobre tus propios datos (sin conexión a internet ni IA externa). No sustituye a tu equipo médico.</p>
      <div id="chatBox" class="col" style="max-height:48vh; overflow-y:auto; margin-bottom:10px;"></div>
      <div class="row">
        <input type="text" id="chatInput" placeholder="Escribe tu pregunta..." />
        <button class="btn small" id="chatSendBtn">➤</button>
      </div>
      <div class="row wrap" style="margin-top:8px;">
        ${["¿Qué ceno en 10 min con hinchazón?", "No tengo pescado", "Dame otra alternativa", "¿Qué tupper llevo mañana?", "¿Qué preparo con lo que tengo en la nevera?", "Tengo estreñimiento, ¿qué puedo comer?"].map((s) => `<span class="pill small tag quick-q">${s}</span>`).join("")}
      </div>
      <div class="row between" style="margin-top:10px;">
        <button class="btn ghost small" id="saveLastBtn">⭐ Guardar última respuesta</button>
        <button class="btn ghost small" id="viewFavBtn">📌 Ver guardadas</button>
      </div>
    `);
    document.getElementById("closeModalBtn").onclick = UI.closeModal;
    document.getElementById("chatSendBtn").onclick = send;
    document.getElementById("prefsBtn").onclick = openPreferences;
    document.getElementById("chatInput").addEventListener("keydown", (e) => { if (e.key === "Enter") send(); });
    document.getElementById("chatInput").addEventListener("focus", () => {
      // En iOS el teclado puede tapar la caja de texto: la desplazamos a la
      // vista al enfocarla (el teclado no redimensiona el viewport fiable).
      setTimeout(() => document.getElementById("chatInput").scrollIntoView({ block: "center", behavior: "smooth" }), 300);
    });
    overlay.querySelectorAll(".quick-q").forEach((q) => (q.onclick = () => { document.getElementById("chatInput").value = q.textContent; send(); }));
    document.getElementById("saveLastBtn").onclick = saveLast;
    document.getElementById("viewFavBtn").onclick = openFavorites;
    document.getElementById("resetChatBtn").onclick = () => {
      if (confirm("¿Empezar una conversación nueva? Se olvidará lo hablado hasta ahora (no afecta a tus respuestas guardadas en 📌).")) resetConversation();
    };

    if (!opened) {
      if (!restoreState()) {
        messages.push({ from: "bot", text: "¡Hola! Cuéntame cómo te encuentras, qué tipo de comida necesitas y cuánto tiempo tienes, y te propongo opciones. Puedes seguir preguntando después (\"no tengo pescado\", \"dame otra\", \"prefiero algo caliente\")." });
      }
      opened = true;
    }
    renderMessages();
  }

  function openPreferences() {
    const profile = Store.getProfile();
    const excluir = (profile.preferencias && profile.preferencias.excluirSiempre) || [];
    UI.openModal(`
      <button class="icon-btn modal-close" id="closeModalBtn">✕</button>
      <h2>⚙️ Mis preferencias de alimentación</h2>
      <p class="text-sm text-muted">El asistente y los generadores de recetas evitarán siempre estos ingredientes. Esto es una preferencia tuya, no una restricción médica universal: tú decides qué evitar según tu propia tolerancia.</p>
      <div class="field"><label>Evitar siempre (separado por comas)</label>
        <textarea id="fExcluir" placeholder="Ej. huevo, azúcar añadido, harina de trigo, plátano">${UI.escapeHtml(excluir.join(", "))}</textarea>
      </div>
      <button class="btn" id="savePrefsBtn" style="margin-top:8px;">Guardar</button>
    `);
    document.getElementById("closeModalBtn").onclick = UI.closeModal;
    document.getElementById("savePrefsBtn").onclick = () => {
      const list = document.getElementById("fExcluir").value.split(",").map((s) => normalize(s.trim())).filter(Boolean);
      Store.saveProfile({ preferencias: { ...profile.preferencias, excluirSiempre: list } });
      UI.closeModal();
      UI.showToast("Preferencias guardadas");
    };
  }

  function renderMessages() {
    const box = document.getElementById("chatBox");
    if (!box) return;
    box.innerHTML = messages
      .map(
        (m) => `<div style="align-self:${m.from === "bot" ? "flex-start" : "flex-end"}; max-width:85%; background:${m.from === "bot" ? "var(--surface-2)" : "var(--accent)"}; color:${m.from === "bot" ? "var(--text)" : "#fff"}; padding:10px 13px; border-radius:14px; font-size:13.5px; word-wrap:break-word;">${m.html || UI.escapeHtml(m.text)}</div>`
      )
      .join("");
    box.scrollTop = box.scrollHeight;
    wireRecipeActions(box);
  }

  function wireRecipeActions(box) {
    box.querySelectorAll("[data-fav]").forEach((btn) => {
      btn.onclick = () => { Store.toggleFavorite("recetas", btn.dataset.fav); UI.showToast("Guardada en tus recetas favoritas"); };
    });
    box.querySelectorAll("[data-menu]").forEach((btn) => {
      btn.onclick = () => { addRecipeToTodayMenu(btn.dataset.menu); };
    });
    box.querySelectorAll("[data-shop]").forEach((btn) => {
      btn.onclick = () => { addRecipeToShoppingList(btn.dataset.shop); };
    });
    box.querySelectorAll("[data-open]").forEach((btn) => {
      btn.onclick = () => { UI.closeModal(); ViewAlimentacion.openRecipe(btn.dataset.open); };
    });
    box.querySelectorAll("[data-open-routine]").forEach((btn) => {
      btn.onclick = () => { UI.closeModal(); ViewEjercicio.openRoutine(btn.dataset.openRoutine); };
    });
  }

  const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  function addRecipeToTodayMenu(recId) {
    const r = RECIPES.find((x) => x.id === recId);
    if (!r) return;
    const dia = DIAS[new Date().getDay()];
    const slot = r.cat.includes("desayuno") ? "desayuno" : r.cat.includes("comida") ? "comida" : r.cat.includes("merienda") ? "merienda" : "cena_ligera";
    const plan = Store.getWeeklyPlan();
    plan[`${dia}_${slot}`] = recId;
    Store.saveWeeklyPlan(plan);
    UI.showToast(`Añadida al menú de hoy (${slot.replace("_", " ")})`);
  }
  function addRecipeToShoppingList(recId) {
    const r = RECIPES.find((x) => x.id === recId);
    if (!r) return;
    const current = Store.getShoppingList() || {};
    const next = { ...current };
    r.ing.forEach((i) => { next[i] = (next[i] || 0) + 1; });
    Store.saveShoppingList(next);
    UI.showToast("Ingredientes añadidos a la lista de la compra");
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
    persistState();
  }

  // --- Extracción conjunta de restricciones: analiza el mensaje completo
  // de una vez (no en ramas excluyentes) y combina lo detectado con el
  // contexto ya acumulado en la conversación. ---
  function extractConstraints(norm) {
    const patch = {};

    const sintomas = Object.entries(SYMPTOM_SYNONYMS).filter(([, words]) => words.some((w) => norm.includes(normalize(w)))).map(([k]) => k);
    if (sintomas.length) patch.sintomas = sintomas;

    for (const [key, words] of Object.entries(MEAL_SYNONYMS)) {
      if (words.some((w) => norm.includes(normalize(w)))) { patch.comida = key; break; }
    }
    if (patch.comida === "cena") {
      if (/calient|caliente/.test(norm)) patch.caliente = true;
      else if (/\bfri[ao]\b|fresquit/.test(norm)) patch.caliente = false;
    }
    if (/tupper|fiambrera|para llevar/.test(norm)) { patch.soloTupper = true; delete patch.comida; }

    const timeMatch = norm.match(/(\d+)\s*min/);
    if (timeMatch) patch.tiempoMax = Number(timeMatch[1]);
    else if (/\brapid|\bexpress|en un momento|enseguida/.test(norm)) patch.tiempoMax = context.tiempoMax || 15;

    if (/microondas/.test(norm)) patch.metodo = "microondas";
    else if (/freidora|air ?fryer/.test(norm)) patch.metodo = "freidora";
    else if (/sin cocinar|en crudo|no cocinar/.test(norm)) patch.metodo = "sin_cocinar";

    if (/\bcaliente\b/.test(norm) && !patch.caliente) patch.caliente = true;
    if (/\bfri[ao]\b/.test(norm) && patch.caliente === undefined) patch.caliente = false;

    if (/\botra\b|otra alternativa|otra opcion|otra opción|algo distinto|algo diferente|siguiente/.test(norm)) patch._otra = true;

    // Exclusiones puntuales: "no tengo X", "sin X", "no quiero X", "odio X", "no me gusta X", "quita X"
    const exclRe = /(?:no tengo|sin|no quiero|odio|no me gusta|quita(?:r)?|evita(?:r)?|no puedo comer) ([a-zñ]{3,25})/g;
    let m;
    const excl = [];
    while ((m = exclRe.exec(norm))) { if (!NOT_AN_INGREDIENT.has(m[1])) excl.push(m[1]); }
    if (excl.length) patch._excluirAdd = excl;

    // Ingredientes que menciona tener ("tengo bacalao y calabacín")
    const haveMatch = norm.match(/tengo ([a-zñ ]{3,60})/);
    if (haveMatch) {
      const words = haveMatch[1].split(/[,]| y /).map((w) => w.trim()).filter((w) => w.length >= 3 && !STOPWORDS.has(w) && !NOT_AN_INGREDIENT.has(w));
      if (words.length) patch._incluirAdd = words;
    }
    if (/con lo que (tengo|hay)|lo que haya en la nevera|lo que tengo en casa/.test(norm)) patch._usarDespensa = true;

    return patch;
  }

  function mergeContext(patch) {
    if (patch._otra) {
      context.mostrados = context.mostrados.concat(context.ultimaLista || []);
    } else {
      context.mostrados = [];
    }
    if (patch.sintomas) context.sintomas = patch.sintomas;
    if (patch.comida) { context.comida = patch.comida; context.soloTupper = false; }
    if (patch.soloTupper) { context.soloTupper = true; context.comida = null; }
    if (patch.tiempoMax != null) context.tiempoMax = patch.tiempoMax;
    if (patch.metodo) context.metodo = patch.metodo;
    if (patch.caliente != null) context.caliente = patch.caliente;
    if (patch._excluirAdd) context.excluir = Array.from(new Set(context.excluir.concat(patch._excluirAdd)));
    if (patch._incluirAdd) context.incluir = Array.from(new Set(context.incluir.concat(patch._incluirAdd)));
    if (patch._usarDespensa) context.usarDespensa = true;
    return patch;
  }

  function baselineExclusions() {
    const profile = Store.getProfile();
    const prefs = (profile.preferencias && profile.preferencias.excluirSiempre) || [];
    const alergias = (profile.alergiasConfirmadas || []).map(normalize);
    const intolerancias = (profile.intoleranciasConfirmadas || []).map(normalize);
    return Array.from(new Set([...prefs, ...alergias, ...intolerancias, ...context.excluir]));
  }

  function miniCardsHtml(items, { withActions = true, withReason = true } = {}) {
    return items
      .map(({ r, reason }) => {
        const meta = `⏱ ${r.t} min · ${r.kcal} kcal`;
        return `<div style="margin-top:8px;">
          <div class="recipe-card" style="cursor:pointer;" data-open="${r.id}">
            <div class="recipe-thumb">${r.icon}</div>
            <div class="recipe-info"><h4 style="font-size:13.5px;">${UI.escapeHtml(r.n)}</h4><div class="recipe-meta">${meta}</div></div>
          </div>
          ${withReason && reason ? `<div class="text-sm text-muted" style="margin:3px 0 0 4px;">${UI.escapeHtml(reason)}</div>` : ""}
          ${withActions ? `<div class="row" style="gap:6px; margin:4px 0 0 4px;">
            <button class="btn ghost small" data-fav="${r.id}">⭐ Guardar</button>
            <button class="btn ghost small" data-menu="${r.id}">+ Al menú de hoy</button>
            <button class="btn ghost small" data-shop="${r.id}">🛒 A la compra</button>
          </div>` : ""}
        </div>`;
      })
      .join("");
  }

  // Mismo cálculo que usa la pantalla "¿Qué como hoy?" (js/views/pantry.js,
  // diasHastaCaducidad): días que faltan hasta la fecha de caducidad de un
  // producto de la despensa (negativo si ya caducó, null si no tiene fecha).
  function diasHastaCaducidad(fechaISO) {
    if (!fechaISO) return null;
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    const fecha = new Date(fechaISO + "T00:00:00");
    if (isNaN(fecha.getTime())) return null;
    return Math.round((fecha - hoy) / 86400000);
  }

  // Heurística simple caliente/frío: no hay un campo explícito en los
  // datos, así que se infiere de los pasos de preparación.
  function pareceCaliente(r) {
    const txt = normalize(r.pasos.join(" "));
    if (/cuece|cuez|hornea|horno|sartén|sarten|plancha|saltea|hervir|hervido|microondas|vapor|caliente|sopa|crema/.test(txt)) return true;
    if (/bate|batido|nevera|frío|frio|sin cocinar|ensalada/.test(txt)) return false;
    return null; // no se puede determinar con certeza
  }

  function buildCandidates() {
    const baseline = baselineExclusions();
    let pool = RECIPES.slice();

    if (context.soloTupper) pool = pool.filter((r) => r.tupper);
    if (context.comida) pool = pool.filter((r) => r.cat.includes(context.comida) || (context.comida === "cena" && (r.cat.includes("cena_ligera") || r.cat.includes("cena_caliente"))));

    if (context.sintomas && context.sintomas.length) {
      const matched = pool.filter((r) => context.sintomas.some((s) => r.estados.includes(s)));
      if (matched.length) pool = matched;
      // si ningún síntoma tiene recetas propias, se mantiene el pool general (mantenimiento ya incluido en la mayoría)
    }

    if (context.metodo === "microondas") pool = pool.filter((r) => normalize(r.pasos.join(" ")).includes("microondas"));
    else if (context.metodo === "freidora") pool = pool.filter((r) => /freidora/.test(normalize(r.pasos.join(" "))));
    else if (context.metodo === "sin_cocinar") pool = pool.filter((r) => r.t <= 10 && !/horno|cuece|cocina|hervir|sartén|sarten/.test(normalize(r.pasos.join(" "))));

    if (context.caliente === true) pool = pool.filter((r) => pareceCaliente(r) !== false);
    if (context.caliente === false) pool = pool.filter((r) => pareceCaliente(r) !== true);

    // Exclusiones (preferencias permanentes + lo dicho en la conversación)
    if (baseline.length) {
      pool = pool.filter((r) => {
        const ingText = normalize(r.ing.join(" ") + " " + r.n);
        return !baseline.some((ex) => ingText.includes(ex));
      });
    }

    // Ingredientes mencionados como disponibles (incluir) o despensa real
    let pantryNote = "";
    const urgentIds = new Set();
    const pantryRelevance = new Map(); // id -> { matched, usaUrgente }, para el orden final
    if (context.usarDespensa || context.incluir.length) {
      const pantryItems = Store.getPantry();
      const pantryNames = pantryItems.map((p) => normalize(p.nombre));
      const wanted = Array.from(new Set([...context.incluir, ...(context.usarDespensa ? pantryNames : [])]));
      // Mejora (auditoría dic. 2026, punto 9 "integración con la despensa"):
      // la pantalla "¿Qué como hoy?" (js/views/pantry.js) ya prioriza lo que
      // caduca pronto; el asistente conversacional no lo hacía al usar "con
      // lo que tengo en la nevera". Mismo criterio aquí (≤3 días) para que
      // ambos caminos sean consistentes y no se desperdicie comida.
      const urgentNames = context.usarDespensa
        ? pantryItems.filter((p) => { const d = diasHastaCaducidad(p.caducidad); return d !== null && d <= 3; }).map((p) => normalize(p.nombre))
        : [];
      if (wanted.length) {
        const scored = pool.map((r) => {
          const ingText = normalize(r.ing.join(" | "));
          const matched = wanted.filter((n) => ingText.includes(n));
          const usaUrgente = urgentNames.some((n) => ingText.includes(n));
          return { r, matched: matched.length, usaUrgente };
        }).filter((x) => x.matched > 0);
        if (scored.length) {
          scored.sort((a, b) => (Number(b.usaUrgente) - Number(a.usaUrgente)) || (b.matched - a.matched));
          pool = scored.map((x) => x.r);
          scored.forEach((x) => {
            pantryRelevance.set(x.r.id, { matched: x.matched, usaUrgente: x.usaUrgente });
            if (x.usaUrgente) urgentIds.add(x.r.id);
          });
          pantryNote = context.usarDespensa ? " usando ingredientes de tu nevera/despensa" : "";
        }
      }
    }

    // Tiempo: filtro estricto; nunca se presenta algo fuera de tiempo como si
    // encajara. Si nada encaja ni ampliando 10 min, se devuelve vacío (con las
    // más rápidas disponibles aparte) en lugar de ignorar el límite en silencio.
    let tiempoRelajado = false;
    let fueraDeTiempo = null;
    if (context.tiempoMax != null) {
      const estricto = pool.filter((r) => r.t <= context.tiempoMax);
      if (estricto.length) pool = estricto;
      else {
        const relajado = pool.filter((r) => r.t <= context.tiempoMax + 10);
        if (relajado.length) { pool = relajado; tiempoRelajado = true; }
        else { fueraDeTiempo = pool.slice().sort((a, b) => a.t - b.t).slice(0, 3); pool = []; }
      }
    }

    // No repetir lo ya mostrado (solo en "dame otra")
    if (context.mostrados.length) pool = pool.filter((r) => !context.mostrados.includes(r.id));

    // Hallazgo real (auditoría dic. 2026, punto 9 "integración con la
    // despensa"): este sort por tiempo, al ser el último, borraba en
    // silencio el orden de relevancia que ya se había calculado más arriba
    // (cuántos ingredientes de la despensa usa cada receta, y si usa algo
    // que caduca pronto) — "con lo que tengo en la nevera" acababa
    // mostrando solo las 3 recetas MÁS RÁPIDAS entre las que coincidían,
    // sin tener en cuenta cuál aprovechaba mejor la despensa. Se mantiene
    // el tiempo como criterio único cuando no hay relevancia de despensa
    // que preservar (comportamiento previo intacto en ese caso).
    if (pantryRelevance.size) {
      pool.sort((a, b) => {
        const ra = pantryRelevance.get(a.id) || { matched: 0, usaUrgente: false };
        const rb = pantryRelevance.get(b.id) || { matched: 0, usaUrgente: false };
        return (Number(rb.usaUrgente) - Number(ra.usaUrgente)) || (rb.matched - ra.matched) || (a.t - b.t);
      });
    } else {
      pool.sort((a, b) => a.t - b.t);
    }

    return { pool, pantryNote, tiempoRelajado, fueraDeTiempo, urgentIds };
  }

  function explainPick(r, urgentIds) {
    const motivos = [];
    if (urgentIds && urgentIds.has(r.id)) motivos.push("usa algo de tu despensa que caduca pronto");
    if (context.sintomas && context.sintomas.length && r.estados.some((e) => context.sintomas.includes(e))) {
      motivos.push(`es una opción razonable con ${context.sintomas.join("/")}`);
    }
    if (context.tiempoMax != null) motivos.push(`se prepara en ${r.t} min`);
    if (context.metodo) motivos.push(`se hace en ${context.metodo.replace("_", " ")}`);
    if (window.DailyAnalysis) {
      const agg = DailyAnalysis.aggregateDay(Store.todayISO());
      if (agg.hasData) {
        if (agg.totals.prot < 50 && r.prot >= 15) motivos.push(`suma proteína (llevas ~${agg.totals.prot} g hoy)`);
        if (agg.totals.fibra < 15 && r.fibra >= 5) motivos.push(`aporta fibra (llevas ~${agg.totals.fibra} g hoy)`);
        if (agg.totals.fibra >= 25 && r.fibra < 3) motivos.push(`es más suave en fibra (ya llevas ~${agg.totals.fibra} g hoy)`);
      }
    }
    if (!motivos.length) motivos.push("encaja con lo que has pedido");
    return "Te la propongo porque " + motivos.join(" y ") + ".";
  }

  function respondRecipeQuery() {
    const { pool, pantryNote, tiempoRelajado, fueraDeTiempo, urgentIds } = buildCandidates();
    if (!pool.length) {
      // Reconoce que no tiene información/opciones suficientes en vez de inventar.
      const partes = [];
      if (context.comida) partes.push(context.comida);
      if (context.tiempoMax != null) partes.push(`${context.tiempoMax} min`);
      if (context.sintomas) partes.push(context.sintomas.join("/"));
      if (fueraDeTiempo && fueraDeTiempo.length) {
        const masRapida = fueraDeTiempo[0];
        const intro = `No tengo ninguna opción que cumpla todo lo que pides en ${context.tiempoMax} min. La más rápida que encaja con el resto (${partes.filter((p) => p !== `${context.tiempoMax} min`).join(", ") || "tus filtros"}) tarda ${masRapida.t} min, más de lo que me pediste:`;
        const cards = fueraDeTiempo.map((r) => ({ r, reason: `tarda ${r.t} min, por encima de los ${context.tiempoMax} min que pediste` }));
        return { reply: intro, html: `<div>${UI.escapeHtml(intro)}</div>${miniCardsHtml(cards)}` };
      }
      return {
        reply: `No encuentro ninguna receta que encaje con todo lo que pides ahora mismo (${partes.join(", ") || "esos filtros"}). Prueba a relajar algún requisito (más tiempo, otro tipo de comida) o dime si quieres que ignore alguno.`,
      };
    }
    const picks = pool.slice(0, 3);
    context.ultimaLista = picks.map((r) => r.id);
    const cards = picks.map((r) => ({ r, reason: explainPick(r, urgentIds) }));
    let intro = "Te propongo estas opciones" + pantryNote + ":";
    if (tiempoRelajado) intro = `No tengo nada en ${context.tiempoMax} min exactos, así que amplío un poco el tiempo:`;
    return {
      reply: intro,
      html: `<div>${UI.escapeHtml(intro)}</div>${miniCardsHtml(cards)}`,
    };
  }

  function miniCardsHtmlExercise(items) {
    return items
      .map((it) => `<div class="recipe-card" style="cursor:pointer; margin-top:6px;" data-open-routine="${it.id}">
          <div class="recipe-thumb">${it.icon}</div>
          <div class="recipe-info"><h4 style="font-size:13.5px;">${UI.escapeHtml(it.n)}</h4><div class="recipe-meta">⏱ ${it.duracion} min</div></div>
        </div>`)
      .join("");
  }

  // Mismo contenido que usa la vista "Seguridad médica" y el banner de
  // alarma del modo "Hoy no me encuentro bien" (SAFETY_ALERTS, en
  // js/data/medicalRefs.js): así no hay dos definiciones de "qué es una
  // alarma" que puedan desincronizarse entre sí.
  function respondAlarma(ids) {
    const alertas = ids.map((id) => (window.SAFETY_ALERTS || []).find((a) => a.id === id)).filter(Boolean);
    const detalle = alertas
      .map((a) => `<div class="banner red" style="margin-top:6px;">🚨 <div><strong>${UI.escapeHtml(a.titulo)}</strong><br>${UI.escapeHtml(a.accion)}</div></div>`)
      .join("");
    const intro = "Lo que describes suena a una posible señal de alarma médica. Antes que nada, prioriza tu seguridad.";
    return {
      reply: intro + " Si es grave, acude a urgencias o llama al 112.",
      html: `<div class="banner red">🚨 <div><strong>Prioriza tu seguridad</strong><br>${UI.escapeHtml(intro)}</div></div>${detalle}<p class="text-sm text-muted" style="margin-top:6px;">No te propongo recetas ni ejercicio con esto sin valorar antes: contacta con tu equipo de Digestivo cuanto antes. Puedes abrir también "🆘 Hoy no me encuentro bien" para un plan orientativo completo.</p>`,
    };
  }

  function respond(rawText) {
    // Se comprueba ANTES que cualquier otra cosa, sobre el texto tal cual lo
    // escribe la persona (no sobre el contexto acumulado de la conversación):
    // ninguna combinación de síntoma/comida/tiempo puede hacer que esto se
    // salte. Ver js/alarm-detection.js para el detalle y sus pruebas.
    const alarmas = AlarmDetection.detect(rawText);
    if (alarmas.length) return respondAlarma(alarmas);

    const norm = normalize(rawText);

    // 0) Preguntas sobre la nutrición/valoración de una comida o del día, Y
    // peticiones de recomendación (punto 4, "interpretar preguntas con
    // varias intenciones y responder a todas ellas"): se detectan todas
    // las intenciones presentes en el MISMO mensaje (no en ramas
    // excluyentes) y se responde a cada una, en vez de quedarse solo con
    // la primera que encaje. Se comprueban antes que la interpretación
    // genérica de "petición de receta" para que "¿cómo ha ido mi
    // desayuno?" no se confunda con "quiero desayuno".
    const quiereEvalComida = /como (ha ido|ha sido|ha estado|me ha sentado)|que tal|evalua mi/.test(norm) && mealSlotStemFound(norm);
    const quiereResumenDia = /cuantas calorias|cuanto llevo hoy|balance de hoy|como va mi dia|que tal mi dia|mi equilibrio|resumen de hoy|que he comido hoy|todos los alimentos|teniendo en cuenta/.test(norm);
    const quiereRecomendacion = /recomiendas|recomendacion|recomendación|que (debo|puedo|deberia|debería) comer|que me sugieres|siguiente comida|que como (ahora|despues|después|a continuacion|a continuación|luego)/.test(norm);

    if (quiereEvalComida || quiereResumenDia || quiereRecomendacion) {
      const partes = [];
      if (quiereEvalComida) {
        const r = respondMealEval(norm);
        if (r) partes.push(r);
      }
      if (quiereResumenDia || (quiereEvalComida && !partes.length)) {
        partes.push(respondDaySummary());
      }
      if (quiereRecomendacion) {
        const patch = extractConstraints(norm);
        mergeContext(patch);
        partes.push(respondRecipeQuery());
      }
      if (partes.length) return combineReplies(partes);
    }

    const patch = extractConstraints(norm);
    mergeContext(patch);

    // 1) Patrones del diario
    if (norm.includes("patron") || (norm.includes("diario") && norm.includes("aparec"))) {
      return respondPatterns();
    }

    // 2) Menú para toda la semana (no es una pregunta de receta puntual)
    if ((norm.includes("semana") || norm.includes("oficina")) && !context.soloTupper) {
      return {
        reply: "Para organizar el menú de toda la semana es mejor que uses el Planificador semanal (Alimentación → Planificador), donde puedes arrastrar recetas a cada día. Aquí te puedo ayudar con una comida o un tupper concreto.",
      };
    }

    // 3) Brote + ejercicio
    if (norm.includes("brote") && (norm.includes("ejercicio") || norm.includes("mover") || norm.includes("actividad"))) {
      const picks = EXERCISES.filter((e) => e.nivel === "brote");
      return {
        reply: "En brote, prioriza el descanso y, si tus síntomas y tu equipo médico lo permiten, solo movimiento muy suave:",
        html: `<div>En brote, prioriza el descanso y, si tus síntomas y tu equipo médico lo permiten, solo movimiento muy suave:</div>${miniCardsHtmlExercise(picks)}`,
      };
    }
    if (norm.includes("ejercicio") || norm.includes("rutina") || norm.includes("entrenar")) {
      const current = Store.getCurrentState();
      const nivel = current && current.sintomas && current.sintomas.some((s) => ["dolor", "diarrea", "brote"].includes(s)) ? "brote"
        : current && current.sintomas && current.sintomas.length ? "leve" : "bien";
      const picks = EXERCISES.filter((e) => e.nivel === nivel).slice(0, 3);
      if (picks.length) {
        return {
          reply: `Según cómo te encuentras hoy, te propongo:`,
          html: `<div>Según cómo te encuentras hoy, te propongo:</div>${miniCardsHtmlExercise(picks)}`,
        };
      }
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

    // 4b) Hidratación
    if (norm.includes("agua") || norm.includes("hidrat")) {
      const profile = Store.getProfile();
      const today = Store.getHydration();
      return { reply: `Tu objetivo son ${profile.objetivoHidratacionMl} ml al día; hoy llevas ${today} ml registrados. Repartir el agua en varias tomas pequeñas suele sentar mejor que beber mucho de golpe.` };
    }

    // 5) ¿Esto parece una petición de comida/receta? (síntoma, comida, tiempo,
    // método, "otra", ingredientes, o tokens que coinciden con recetas)
    const tokens = norm.split(/[^a-zñ]+/).filter((t) => t.length >= 4 && !STOPWORDS.has(t));
    const pareceReceta = patch.sintomas || patch.comida || patch.tiempoMax != null || patch.metodo != null
      || patch._otra || patch._incluirAdd || patch._usarDespensa || patch._excluirAdd || context.sintomas || context.comida || context.tiempoMax != null;

    if (pareceReceta) {
      return respondRecipeQuery();
    }

    // 5b) Si no hay señales de contexto pero sí tokens que machean ingredientes
    // concretos de alguna receta (p. ej. "bacalao al horno")
    if (tokens.length) {
      const scored = RECIPES.map((r) => {
        const ingText = normalize(r.ing.join(" ") + " " + r.n);
        const score = tokens.filter((t) => ingText.includes(t)).length;
        return { r, score };
      }).filter((x) => x.score > 0);
      scored.sort((a, b) => b.score - a.score);
      if (scored.length) {
        const picks = scored.slice(0, 3).map(({ r }) => ({ r, reason: "coincide con lo que mencionas" }));
        context.ultimaLista = picks.map((p) => p.r.id);
        return {
          reply: "Con eso que mencionas, estas recetas podrían encajar:",
          html: `<div>Con eso que mencionas, estas recetas podrían encajar:</div>${miniCardsHtml(picks)}`,
        };
      }
    }

    // 6) Fallback honesto: no tengo información suficiente para proponer algo
    return {
      reply: "No tengo información suficiente para proponerte algo concreto todavía. Cuéntame, por ejemplo: cómo te encuentras, qué comida es (desayuno/comida/cena/snack/tupper) y cuánto tiempo tienes, y te doy opciones.",
    };
  }

  // Mejora (revisión "foco en IA", punto 5 "aprendizaje personalizado"):
  // antes comparaba el diario contra una lista fija de ~18 palabras; ahora
  // usa js/daily-analysis.js, que reconoce cualquiera de los ~140
  // alimentos de la base nutricional y combina el diario digestivo con las
  // valoraciones puntuales de comidas ("¿Cómo te ha sentado?"). Sigue sin
  // presentar esto como una intolerancia confirmada, solo como coincidencia.
  function respondPatterns() {
    const candidates = window.DailyAnalysis ? DailyAnalysis.learnedPatterns() : [];
    if (!candidates.length) {
      return { reply: "Todavía no veo suficientes datos en tu diario para sugerir patrones. Sigue registrando comidas y síntomas (y valorando cómo te sientan) y vuelve a preguntarme." };
    }
    const txt = candidates.map((c) => `${c.nombre} (${c.bad}/${c.total} veces con molestias)`).join(", ");
    return { reply: `Esto NO es una intolerancia confirmada, solo una coincidencia a vigilar (correlación, no causa): ${txt}. Coméntalo con tu especialista si se repite.` };
  }

  // Evalúa una comida concreta de hoy ya registrada (punto 2/4): usa
  // siempre la misma estimación nutricional guardada al registrarla (ver
  // js/views/registrar.js), nunca la recalcula de otra forma.
  function respondMealEval(norm) {
    const slot = mealSlotStemFound(norm);
    if (!slot) return null;
    const today = Store.todayISO();
    const meals = window.DailyAnalysis ? DailyAnalysis.resolveMealsForDay(today) : Store.getDailyMeals(today);
    const meal = meals.find((m) => m.slot === slot && m.estado === "registrada");
    if (!meal) return { reply: `Todavía no tienes ${slot === "cena_ligera" ? "cena" : slot} registrada hoy.` };
    if (!meal.nutritionEstimate || !meal.nutritionEstimate.items.length) {
      return { reply: `Tengo registrado "${meal.nombre || "esa comida"}", pero todavía no he podido estimar su nutrición. Puedes completar los ingredientes con "✏️ Completar" en Inicio o en Tu equilibrio.` };
    }
    const est = meal.nutritionEstimate;
    const foodKey = window.DailyAnalysis ? DailyAnalysis.foodKeyFor(today) : "mantenimiento";
    const notes = window.Nutrition ? Nutrition.digestiveNotes(est, foodKey) : { positivos: [], mejoras: [] };
    const receta = meal.recetaId ? RECIPES.find((r) => r.id === meal.recetaId) : null;
    const nombreMeal = meal.nombre || (receta ? receta.n : "Tu " + (slot === "cena_ligera" ? "cena" : slot));
    const reply = `${nombreMeal}: ~${est.totals.kcal} kcal (proteína ${est.totals.prot} g, grasa ${est.totals.grasa} g, hidratos ${est.totals.cho} g, fibra ${est.totals.fibra} g).`;
    const html = `<div>${UI.escapeHtml(reply)}</div>${notes.positivos.length ? `<div style="margin-top:4px;">👍 ${UI.escapeHtml(notes.positivos.join(" "))}</div>` : ""}${notes.mejoras.length ? `<div style="margin-top:4px;">💡 ${UI.escapeHtml(notes.mejoras.join(" "))}</div>` : ""}`;
    return { reply, html };
  }

  // Resumen del día (punto 3 "análisis diario inteligente"): reutiliza
  // js/daily-analysis.js, el mismo cálculo que alimenta la tarjeta "Tu
  // equilibrio de hoy" de la pantalla de Inicio.
  function respondDaySummary() {
    if (!window.DailyAnalysis) return { reply: "No tengo información suficiente sobre tu día todavía." };
    const s = DailyAnalysis.buildTodaySummary(Store.todayISO());
    let reply = s.resumen.join(" ");
    if (s.hasData) reply += ` Proteína ~${s.totals.prot} g, grasa ~${s.totals.grasa} g, hidratos ~${s.totals.cho} g, fibra ~${s.totals.fibra} g.`;
    if (s.siguiente && s.siguiente.receta) reply += ` Para ${(s.siguiente.meal.label || s.siguiente.meal.slot).toLowerCase()}, te propongo "${s.siguiente.receta.n}".`;
    return { reply };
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
