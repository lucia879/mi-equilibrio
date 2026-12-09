// Vista "Alimentación": biblioteca de recetas, "¿qué puedo comer hoy?" y tuppers/menú semanal.
const ViewAlimentacion = (() => {
  let activeSubtab = "recetas";
  let filterCat = "todas";
  let filterEstado = "todas";
  let searchQ = "";

  const CAT_LABELS = {
    desayuno: "Desayunos", media_manana: "Media mañana", comida: "Comidas", merienda: "Meriendas",
    cena_ligera: "Cenas ligeras", cena_caliente: "Cenas calientes", sopa: "Sopas y cremas",
    snack_dulce: "Snacks dulces", postre: "Postres",
  };
  const ESTADO_LABELS = {
    remision: "Remisión", hinchazon: "Hinchazón", gases: "Gases", dolor: "Dolor", diarrea: "Diarrea",
    estrenimiento: "Estreñimiento", brote: "Brote", cansancio: "Cansancio", mantenimiento: "Mantenimiento",
  };

  function render(container, params) {
    if (params && params[0] === "tuppers") activeSubtab = "tuppers";
    if (params && params[0] === "cenas_rapidas") { activeSubtab = "recetas"; filterCat = "cenas_rapidas"; }
    container.innerHTML = `
      <div class="tabs">
        ${subtabBtn("recetas", "📖 Recetas")}
        ${subtabBtn("hoy", "❓ ¿Qué como hoy?")}
        ${subtabBtn("tuppers", "🧺 Tuppers y menú")}
        ${subtabBtn("adaptador", "🔄 Adaptar receta")}
        ${subtabBtn("fuera", "🍴 Comer fuera")}
        ${subtabBtn("mis_recetas", "📒 Mis recetas")}
      </div>
      <div id="alimContent"></div>
    `;
    document.querySelectorAll("#view .tabs .pill").forEach((p) => (p.onclick = () => { activeSubtab = p.dataset.v; render(container); }));
    const content = document.getElementById("alimContent");
    if (activeSubtab === "recetas") renderRecetas(content);
    else if (activeSubtab === "hoy") renderQueComoHoy(content);
    else if (activeSubtab === "tuppers") renderTuppers(content);
    else if (activeSubtab === "adaptador") renderAdaptador(content);
    else if (activeSubtab === "fuera") renderComerFuera(content);
    else renderMisRecetas(content);

    if (params && params[0] === "receta" && params[1]) openRecipe(params[1]);
  }

  function subtabBtn(v, label) {
    return `<span class="pill ${activeSubtab === v ? "selected" : ""}" data-v="${v}">${label}</span>`;
  }

  // ---------------- RECETAS ----------------
  function renderRecetas(content) {
    const fav = Store.getFavorites();
    content.innerHTML = `
      <div class="field"><input type="text" id="searchInput" placeholder="Buscar receta..." value="${UI.escapeHtml(searchQ)}" /></div>
      <div class="tabs" id="catFilters">
        <span class="pill small ${filterCat === "todas" ? "selected" : ""}" data-v="todas">Todas</span>
        <span class="pill small ${filterCat === "favoritos" ? "selected" : ""}" data-v="favoritos">⭐ Favoritas</span>
        <span class="pill small ${filterCat === "cenas_rapidas" ? "selected" : ""}" data-v="cenas_rapidas">⚡ Cenas rápidas (≤15 min)</span>
        ${Object.entries(CAT_LABELS).map(([k, v]) => `<span class="pill small ${filterCat === k ? "selected" : ""}" data-v="${k}">${v}</span>`).join("")}
      </div>
      <div class="tabs" id="estadoFilters">
        <span class="pill small ${filterEstado === "todas" ? "selected" : ""}" data-v="todas">Cualquier estado</span>
        ${Object.entries(ESTADO_LABELS).map(([k, v]) => `<span class="pill small ${filterEstado === k ? "selected" : ""}" data-v="${k}">${v}</span>`).join("")}
      </div>
      <div id="recipeList" class="col"></div>
    `;
    document.getElementById("searchInput").oninput = UI.debounce((e) => { searchQ = e.target.value; renderRecipeList(); }, 250);
    document.querySelectorAll("#catFilters .pill").forEach((p) => (p.onclick = () => { filterCat = p.dataset.v; renderRecetas(content); }));
    document.querySelectorAll("#estadoFilters .pill").forEach((p) => (p.onclick = () => { filterEstado = p.dataset.v; renderRecetas(content); }));
    renderRecipeList();

    function renderRecipeList() {
      const fav2 = Store.getFavorites();
      let list = RECIPES.filter((r) => {
        if (filterCat === "favoritos" && !fav2.recetas.includes(r.id)) return false;
        if (filterCat === "cenas_rapidas" && !((r.cat.includes("cena_ligera") || r.cat.includes("cena_caliente")) && r.t <= 15)) return false;
        if (filterCat !== "todas" && filterCat !== "favoritos" && filterCat !== "cenas_rapidas" && !r.cat.includes(filterCat)) return false;
        if (filterEstado !== "todas" && !r.estados.includes(filterEstado)) return false;
        if (searchQ && !r.n.toLowerCase().includes(searchQ.toLowerCase())) return false;
        return true;
      });
      const box = document.getElementById("recipeList");
      if (!list.length) {
        box.innerHTML = `<div class="empty-state"><div class="big">🍽️</div><p>No hay recetas con estos filtros.</p></div>`;
        return;
      }
      box.innerHTML = list
        .map(
          (r) => `<div class="card flat recipe-card" style="cursor:pointer;" data-id="${r.id}">
          <div class="recipe-thumb">${r.icon}</div>
          <div class="recipe-info">
            <h4>${UI.escapeHtml(r.n)}</h4>
            <div class="recipe-meta">⏱ ${r.t} min · ${r.kcal} kcal ${r.tupper ? "· 🧺 tupper" : ""}</div>
          </div>
          <div style="align-self:center; font-size:18px;">${fav2.recetas.includes(r.id) ? "⭐" : "☆"}</div>
        </div>`
        )
        .join("");
      box.querySelectorAll(".recipe-card").forEach((card) => (card.onclick = () => openRecipe(card.dataset.id)));
    }
  }

  function openRecipe(id) {
    const r = RECIPES.find((x) => x.id === id);
    if (!r) return;
    const fav = Store.getFavorites();
    const tol = Store.getTolerances()[r.id];
    UI.openModal(`
      <button class="icon-btn modal-close" id="closeModalBtn">✕</button>
      <div style="font-size:52px; text-align:center;">${r.icon}</div>
      <h2 class="text-center">${UI.escapeHtml(r.n)}</h2>
      <div class="row wrap" style="justify-content:center; margin-bottom:12px;">
        <span class="pill small tag">⏱ ${r.t} min</span>
        <span class="pill small tag">${r.dif}</span>
        ${r.tupper ? `<span class="pill small tag">🧺 Apto tupper</span>` : ""}
        ${r.lote ? `<span class="pill small tag">📦 Apto batch cooking</span>` : ""}
      </div>
      <div class="row" style="justify-content:center; margin-bottom:14px;">
        <button class="btn secondary small" id="favBtn">${fav.recetas.includes(r.id) ? "⭐ En favoritas" : "☆ Añadir a favoritas"}</button>
        <button class="btn secondary small" id="saveAsOwnBtn">📒 Guardar mi versión</button>
      </div>

      <h3>Ingredientes</h3>
      <ul>${r.ing.map((i) => `<li>${UI.escapeHtml(i)}</li>`).join("")}</ul>

      <h3>Elaboración</h3>
      <ol>${r.pasos.map((p) => `<li style="margin-bottom:6px;">${UI.escapeHtml(p)}</li>`).join("")}</ol>

      <h3>Valores nutricionales aproximados (por ración)</h3>
      <div class="grid-3">
        <div class="pill tag">🔥 ${r.kcal} kcal</div>
        <div class="pill tag">🥩 ${r.prot} g prot.</div>
        <div class="pill tag">🥑 ${r.grasa} g grasa</div>
        <div class="pill tag">🍞 ${r.cho} g HC</div>
        <div class="pill tag">🌾 ${r.fibra} g fibra</div>
        <div class="pill tag">👍 ${(r.estados || []).map((e) => ESTADO_LABELS[e] || e).join(", ")}</div>
      </div>

      ${r.sust && r.sust.length ? `<h3>Posibles sustituciones</h3><ul>${r.sust.map((s) => `<li>${UI.escapeHtml(s)}</li>`).join("")}</ul>` : ""}

      <h3>Conservación y congelación</h3>
      <p>${UI.escapeHtml(r.conserv)}</p>
      <p class="text-muted text-sm">❄️ ${typeof r.congela === "string" ? UI.escapeHtml(r.congela) : r.congela ? "Se puede congelar." : "No se recomienda congelar."}</p>

      <h3>Mi tolerancia personal</h3>
      <div class="row wrap" id="tolButtons">
        ${["bien", "variable", "mal", "sin_valorar"].map((v) => `<span class="pill small ${(tol?.manual || "sin_valorar") === v ? "selected" : ""}" data-v="${v}">${{ bien: "😊 Bien", variable: "😐 Variable", mal: "😣 Mal", sin_valorar: "Sin valorar" }[v]}</span>`).join("")}
      </div>
    `);
    document.getElementById("closeModalBtn").onclick = UI.closeModal;
    document.getElementById("favBtn").onclick = (e) => {
      const isFav = Store.toggleFavorite("recetas", r.id);
      e.target.textContent = isFav ? "⭐ En favoritas" : "☆ Añadir a favoritas";
    };
    document.getElementById("saveAsOwnBtn").onclick = () => {
      UI.closeModal();
      openPersonalForm({ nombre: r.n + " (mi versión)", ingredientes: r.ing.join(", ") });
    };
    document.querySelectorAll("#tolButtons .pill").forEach((p) => {
      p.onclick = () => {
        Store.setToleranceOverride(r.id, p.dataset.v);
        document.querySelectorAll("#tolButtons .pill").forEach((x) => x.classList.remove("selected"));
        p.classList.add("selected");
        UI.showToast("Valoración guardada");
      };
    });
  }

  // ---------------- ¿QUÉ COMO HOY? ----------------
  let selectedSymptom = "remision";
  function renderQueComoHoy(content) {
    const keys = Object.keys(SYMPTOM_FOOD_GUIDE);
    content.innerHTML = `
      <div class="card">
        <h3>¿Cuál es tu síntoma predominante ahora?</h3>
        <div class="tabs" id="symptomPills">
          ${keys.map((k) => `<span class="pill small ${selectedSymptom === k ? "selected" : ""}" data-v="${k}">${SYMPTOM_FOOD_GUIDE[k].titulo}</span>`).join("")}
        </div>
      </div>
      <div id="symptomGuide"></div>
    `;
    document.querySelectorAll("#symptomPills .pill").forEach((p) => (p.onclick = () => { selectedSymptom = p.dataset.v; renderQueComoHoy(content); }));
    renderGuide();

    function renderGuide() {
      const g = SYMPTOM_FOOD_GUIDE[selectedSymptom];
      const box = document.getElementById("symptomGuide");
      box.innerHTML = `
        ${g.avisos && g.avisos.length ? g.avisos.map((a) => `<div class="banner orange">⚠️ ${UI.escapeHtml(a)}</div>`).join("") : ""}
        <div class="card">
          <h3>Mejor tolerados</h3>
          <div class="row wrap">${g.tolerar.map((x) => `<span class="pill small tag">✅ ${UI.escapeHtml(x)}</span>`).join("")}</div>
        </div>
        <div class="card">
          <h3>Convendría limitar hoy</h3>
          <div class="row wrap">${g.limitar.map((x) => `<span class="pill small tag">🚫 ${UI.escapeHtml(x)}</span>`).join("")}</div>
        </div>
        <div class="grid-2">
          <div class="card">
            <h3>Cocciones recomendadas</h3>
            <div class="row wrap">${g.coccion.map((x) => `<span class="pill small tag">${UI.escapeHtml(x)}</span>`).join("")}</div>
          </div>
          <div class="card">
            <h3>Texturas</h3>
            <div class="row wrap">${g.texturas.map((x) => `<span class="pill small tag">${UI.escapeHtml(x)}</span>`).join("")}</div>
          </div>
        </div>
        <div class="card">
          <h3>Ejemplos de hoy</h3>
          <p>🍳 Desayuno: ${UI.escapeHtml(g.ejemplos.desayuno)}</p>
          <p>🍽️ Comida: ${UI.escapeHtml(g.ejemplos.comida)}</p>
          <p>🌙 Cena: ${UI.escapeHtml(g.ejemplos.cena)}</p>
        </div>
        <div class="card">
          <h3>Si no tienes ganas de cocinar</h3>
          <div class="row wrap">${g.sinGanasCocinar.map((x) => `<span class="pill small tag">${UI.escapeHtml(x)}</span>`).join("")}</div>
        </div>
        <div class="card">
          <h3>Hidratación</h3>
          <p>💧 ${UI.escapeHtml(g.hidratacion)}</p>
        </div>
      `;
    }
  }

  // ---------------- TUPPERS Y MENÚ SEMANAL ----------------
  const DIAS_OFICINA = ["martes", "miércoles", "jueves"];
  function renderTuppers(content) {
    let menu = Store.getWeekMenu();
    if (!menu) menu = generateWeekMenu();
    content.innerHTML = `
      <div class="card">
        <div class="row between"><h3 style="margin:0;">Menú semanal (tuppers de oficina)</h3>
          <button class="btn secondary small" id="regenMenu">🔄 Regenerar</button>
        </div>
        <div class="col" id="menuDays" style="margin-top:10px;"></div>
      </div>
      <button class="btn" id="goPlanificador" style="margin-bottom:14px;">📅 Planificador semanal completo (todas las comidas)</button>
      <div class="card">
        <h3>Batch cooking del domingo (≈1 hora)</h3>
        <ol>
          <li>Cuece una base de arroz o quinoa para 2-3 raciones.</li>
          <li>Hornea o cuece al vapor las verduras (calabacín, calabaza, zanahoria) de los tuppers de la semana.</li>
          <li>Cocina la proteína principal de cada tupper (pollo, pescado o legumbre) en tandas.</li>
          <li>Deja enfriar por completo antes de guardar en los tuppers y refrigerar.</li>
          <li>Guarda cada tupper etiquetado con el día correspondiente.</li>
        </ol>
      </div>
      <div class="card">
        <div class="row between"><h3 style="margin:0;">Lista de la compra</h3>
          <button class="btn secondary small" id="printShopping">🖨️ Imprimir</button>
        </div>
        <div id="shoppingList"></div>
      </div>
      <div class="card">
        <h3>Conservación segura</h3>
        <ul>
          <li>Enfría los alimentos antes de guardarlos en el frigorífico (máximo 2 h a temperatura ambiente).</li>
          <li>Consume los tuppers refrigerados en un plazo de 3 días.</li>
          <li>Si congelas, etiqueta con la fecha y consume antes de 2-3 meses.</li>
          <li>Recalienta siempre hasta que esté bien caliente en el centro.</li>
        </ul>
      </div>
    `;
    renderMenuDays(menu);
    renderShoppingList(menu);

    document.getElementById("regenMenu").onclick = () => {
      menu = generateWeekMenu(true);
      renderMenuDays(menu);
      renderShoppingList(menu);
    };
    document.getElementById("printShopping").onclick = () => window.print();
    document.getElementById("goPlanificador").onclick = () => Router.navigate("planificador");
  }

  // El menú de tuppers es para la COMIDA principal de oficina, no para un
  // snack o un postre: antes se elegía de entre TODAS las recetas marcadas
  // "tupper: true" (incluidas galletas, bolitas energéticas o compotas,
  // pensadas para desayuno/merienda/snack_dulce, solo porque también se
  // conservan bien en un tupper) — fallo real confirmado por una auditoría
  // externa (dic. 2026): el generador podía proponer galletas como comida
  // del mediodía. Ahora, además de "tupper: true", exige que la receta
  // esté categorizada como "comida" (plato principal), igual que hace el
  // resto de la app para distinguir comidas de snacks.
  function esComidaPrincipalParaTupper(r) {
    return r.tupper && Array.isArray(r.cat) && r.cat.includes("comida");
  }

  function generateWeekMenu(forceNew = false) {
    const pool = RECIPES.filter(esComidaPrincipalParaTupper);
    const seedBase = forceNew ? Date.now() : dayOfWeekSeed();
    const menu = DIAS_OFICINA.map((dia, i) => {
      const r = pool[(seedBase + i * 13) % pool.length];
      return { dia, recetaId: r.id };
    });
    Store.saveWeekMenu(menu);
    return menu;
  }

  function dayOfWeekSeed() {
    const d = new Date();
    let h = 0;
    const key = `${d.getFullYear()}-${Math.floor(d.getDate() / 7)}`;
    for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
    return h;
  }

  function renderMenuDays(menu) {
    const box = document.getElementById("menuDays");
    box.innerHTML = menu
      .map((m, i) => {
        const r = RECIPES.find((x) => x.id === m.recetaId);
        return `<div class="recipe-card">
          <div class="recipe-thumb">${r.icon}</div>
          <div class="recipe-info">
            <h4 style="text-transform:capitalize;">${m.dia}</h4>
            <div class="text-sm">${UI.escapeHtml(r.n)}</div>
          </div>
          <button class="icon-btn" data-alt="${i}" title="Ver alternativas">🔁</button>
        </div>`;
      })
      .join("");
    box.querySelectorAll("[data-alt]").forEach((btn) => (btn.onclick = () => showAlternativas(Number(btn.dataset.alt), menu)));
  }

  function showAlternativas(dayIdx, menu) {
    const pool = RECIPES.filter((r) => esComidaPrincipalParaTupper(r) && r.id !== menu[dayIdx].recetaId);
    const state = Store.getCurrentState();
    const foodKey = state && state.sintomas && state.sintomas.length ? state.sintomas[0] : null;
    let preferred = foodKey ? pool.filter((r) => r.estados.includes(foodKey)) : [];
    if (preferred.length < 3) preferred = pool;
    const shuffled = [...preferred].sort(() => Math.random() - 0.5).slice(0, 5);
    UI.openModal(`
      <button class="icon-btn modal-close" id="closeModalBtn">✕</button>
      <h2>Alternativas para ${UI.escapeHtml(menu[dayIdx].dia)}</h2>
      <p class="text-sm text-muted">Elige una de estas ${shuffled.length} opciones aptas para tupper.</p>
      ${shuffled.map((r) => `<div class="recipe-card" style="cursor:pointer;" data-pick="${r.id}"><div class="recipe-thumb">${r.icon}</div><div class="recipe-info"><h4>${UI.escapeHtml(r.n)}</h4><div class="recipe-meta">⏱ ${r.t} min · ${r.kcal} kcal</div></div></div>`).join("")}
    `);
    document.getElementById("closeModalBtn").onclick = UI.closeModal;
    document.querySelectorAll("[data-pick]").forEach((card) => {
      card.onclick = () => {
        menu[dayIdx].recetaId = card.dataset.pick;
        Store.saveWeekMenu(menu);
        UI.closeModal();
        renderMenuDays(menu);
        renderShoppingList(menu);
      };
    });
  }

  const CATEGORY_KEYWORDS = {
    "Frutas y verduras": ["manzana", "pera", "zanahoria", "calabac", "calabaza", "boniato", "patata", "chirivía", "espinaca", "apio", "limón", "aguacate", "cebolla", "tomate", "fresa", "melocotón", "mango", "plátano"],
    "Proteína (carne, pescado, huevo)": ["pollo", "pavo", "ternera", "cerdo", "merluza", "salmón", "bacalao", "huevo", "solomillo"],
    "Cereales, legumbres y pasta": ["arroz", "quinoa", "pasta", "avena", "lentejas", "garbanzos", "pan"],
    "Lácteos y alternativas": ["bebida de almendras", "yogur", "queso", "requesón"],
    "Otros / despensa": [],
  };

  function categorize(ing) {
    const lower = ing.toLowerCase();
    for (const [cat, words] of Object.entries(CATEGORY_KEYWORDS)) {
      if (words.some((w) => lower.includes(w))) return cat;
    }
    return "Otros / despensa";
  }

  function renderShoppingList(menu) {
    const items = {};
    menu.forEach((m) => {
      const r = RECIPES.find((x) => x.id === m.recetaId);
      r.ing.forEach((i) => {
        const cat = categorize(i);
        (items[cat] = items[cat] || []).push(i);
      });
    });
    Store.saveShoppingList(items);
    const box = document.getElementById("shoppingList");
    box.innerHTML = Object.entries(items)
      .map(
        ([cat, list]) => `<h4>${UI.escapeHtml(cat)}</h4><div class="col">${list
          .map((i, idx) => `<div class="checkbox-row"><input type="checkbox" /><span class="label">${UI.escapeHtml(i)}</span></div>`)
          .join("")}</div>`
      )
      .join("");
  }

  // ---------------- ADAPTADOR UNIVERSAL DE RECETAS ----------------
  const RIESGOS = [
    { re: /frit[oa]s?|fritura|rebozad[oa]/i, aviso: "Frito/rebozado: prueba a hacerlo al horno, a la plancha o al vapor en su lugar." },
    { re: /picante|guindilla|chile|tabasco/i, aviso: "Picante: redúcelo o quítalo; puede irritar en días sensibles." },
    { re: /cebolla cruda|ajo crudo/i, aviso: "Cebolla/ajo crudos: cocínalos bien (pochados) para que sienten mejor, o retíralos." },
    { re: /nata|mantequilla|crema de leche/i, aviso: "Nata/mantequilla: sustituye por yogur, queso fresco o bebida vegetal para bajar la grasa." },
    { re: /legumbres?|garbanzos?|lentejas?|alubias?/i, aviso: "Legumbre entera: pásala por el pasapurés o redúcela si hay hinchazón o gases." },
    { re: /col|coliflor|brócoli|repollo/i, aviso: "Crucíferas: suelen dar más gases; cocciones largas y raciones pequeñas ayudan." },
    { re: /piel de|con piel/i, aviso: "Con piel: pélalo si hay molestias; la piel aporta fibra insoluble." },
    { re: /alcohol|vino|cerveza/i, aviso: "Alcohol: puede irritar la mucosa digestiva; valora omitirlo o reducirlo mucho." },
    { re: /café|cafeína|bebida energética/i, aviso: "Cafeína: puede acelerar el tránsito; prueba con infusión si notas urgencia o diarrea." },
    { re: /refresco|bebida con gas|gaseosa/i, aviso: "Con gas: puede dar hinchazón; sustituye por agua o infusión." },
    { re: /embutido|chorizo|salchichón|bacon|panceta/i, aviso: "Embutido graso: opta por una versión más magra (pavo, jamón cocido) si lo toleras mejor así." },
    { re: /frutos secos enteros|nueces enteras|almendras enteras/i, aviso: "Frutos secos enteros: tritúralos o redúcelos si hay sensibilidad a la fibra." },
  ];
  const TIEMPO_SUGERENCIAS = {
    10: "Para menos de 10 min: prioriza microondas, ingredientes ya cocidos o crudos blandos (yogur, requesón, fruta madura).",
    20: "Para 20 min o menos: vapor, plancha o microondas suelen ser las opciones más rápidas y suaves.",
    999: "Sin límite de tiempo: puedes optar por horno o cocciones lentas, que suelen sentar muy bien.",
  };

  function renderAdaptador(content) {
    content.innerHTML = `
      <div class="card">
        <h3>🔄 Adaptador universal de recetas</h3>
        <p class="text-sm text-muted">Pega el texto de una receta (de una web, una foto transcrita a mano o tus propias notas) y te señalamos qué ingredientes o técnicas convendría adaptar según tu estado y el tiempo que tengas. Es un análisis automático por palabras clave, no una valoración nutricional profesional.</p>
        <div class="field"><label>Texto de la receta (ingredientes y/o pasos)</label><textarea id="fRecetaTexto" rows="6" placeholder="Pega aquí el texto de la receta..."></textarea></div>
        <div class="grid-2">
          <div class="field"><label>Tu estado ahora</label>
            <select id="fAdaptEstado">${Object.keys(SYMPTOM_FOOD_GUIDE).map((k) => `<option value="${k}">${SYMPTOM_FOOD_GUIDE[k].titulo}</option>`).join("")}</select>
          </div>
          <div class="field"><label>Tiempo disponible</label>
            <select id="fAdaptTiempo"><option value="10">10 min o menos</option><option value="20">20 min o menos</option><option value="999" selected>Sin límite</option></select>
          </div>
        </div>
        <button class="btn" id="adaptarBtn">Analizar y adaptar</button>
      </div>
      <div id="adaptResult"></div>
    `;
    document.getElementById("adaptarBtn").onclick = () => {
      const texto = document.getElementById("fRecetaTexto").value.trim();
      const estado = document.getElementById("fAdaptEstado").value;
      const tiempo = Number(document.getElementById("fAdaptTiempo").value);
      const box = document.getElementById("adaptResult");
      if (!texto) { box.innerHTML = `<p class="text-muted text-sm">Pega primero el texto de una receta.</p>`; return; }
      const guide = SYMPTOM_FOOD_GUIDE[estado];
      const avisos = RIESGOS.filter((r) => r.re.test(texto));
      const limitarEncontrados = guide.limitar.filter((l) => texto.toLowerCase().includes(l.toLowerCase().split(" ")[0]));
      box.innerHTML = `
        <div class="card flat">
          <h3>Resultado del análisis</h3>
          ${avisos.length
            ? `<p class="text-sm">Hemos detectado ${avisos.length} punto(s) a adaptar:</p><ul>${avisos.map((a) => `<li>${UI.escapeHtml(a.aviso)}</li>`).join("")}</ul>`
            : `<p class="text-sm">No hemos detectado técnicas o ingredientes especialmente conflictivos en el texto, pero revisa igualmente las cantidades y tu tolerancia personal.</p>`}
          ${limitarEncontrados.length ? `<p class="text-sm">⚠️ Según tu estado actual (${UI.escapeHtml(guide.titulo)}), convendría limitar: ${limitarEncontrados.map((l) => UI.escapeHtml(l)).join(", ")}.</p>` : ""}
          <p class="text-sm">⏱️ ${UI.escapeHtml(TIEMPO_SUGERENCIAS[tiempo])}</p>
          <p class="text-sm">🍽️ Cocciones recomendadas ahora: ${guide.coccion.map((c) => UI.escapeHtml(c)).join(", ")}.</p>
          <p class="text-muted text-sm">Este análisis busca palabras clave en el texto pegado; no interpreta fotos ni enlaces directamente. Si tienes la receta en una foto, transcribe primero el texto a mano.</p>
        </div>
      `;
    };
  }

  // ---------------- AYUDA PARA COMER FUERA ----------------
  const COMER_FUERA = [
    { titulo: "Restaurante tradicional / menú del día", tips: [
      "Pide que te indiquen si el plato lleva fritos, nata o mucho picante antes de elegir.",
      "La plancha, el horno y el vapor suelen ser las opciones más seguras.",
      "Si hay guarnición de verdura cruda o legumbre entera, puedes pedir que la sustituyan o dejarla a un lado.",
      "El pan de la cesta puede esperar al plato principal si notas que sienta pesado con el estómago vacío." ] },
    { titulo: "Comida italiana (pasta, pizza)", tips: [
      "Las salsas de tomate suave y aceite suelen tolerarse mejor que las muy especiadas o con mucha nata.",
      "Pizza: elige coberturas sencillas (verdura cocida, poco queso) y evita las muy grasas si hay molestias.",
      "La pasta integral o muy al dente puede sentar peor en días delicados; pídela bien cocida si puedes." ] },
    { titulo: "Comida asiática", tips: [
      "El vapor y el salteado ligero suelen ser más suaves que el frito.",
      "El picante y el glutamato de algunas salsas pueden ser irritantes: pide que reduzcan el picante.",
      "El arroz blanco suele ser una base seria y bien tolerada." ] },
    { titulo: "Eventos sociales y catering", tips: [
      "Antes de ir, si puedes, pregunta el menú o lleva algo seguro por si no hay opción adecuada.",
      "No te sientas mal por dejar comida o por preguntar cómo está elaborado un plato.",
      "Prioriza beber agua con calma y evita acumular varias cosas 'de riesgo' en la misma comida." ] },
    { titulo: "Viajes", tips: [
      "Lleva en el equipaje de mano algún snack seguro (ver biblioteca de snacks) por si hay demoras.",
      "Mantén la medicación siempre accesible, nunca solo en la maleta facturada.",
      "La hidratación es más fácil de descuidar viajando: lleva una botella reutilizable." ] },
  ];

  function renderComerFuera(content) {
    content.innerHTML = `
      <div class="card"><h3>🍴 Comer fuera de casa</h3><p class="text-sm text-muted">Pautas generales para elegir con más tranquilidad. No sustituyen la valoración de tu equipo médico ante síntomas intensos.</p></div>
      ${COMER_FUERA.map((s) => `<div class="card flat"><h4>${UI.escapeHtml(s.titulo)}</h4><ul>${s.tips.map((t) => `<li>${UI.escapeHtml(t)}</li>`).join("")}</ul></div>`).join("")}
      <div class="card flat">
        <h4>Preguntas útiles para el camarero/a</h4>
        <ul>
          <li>"¿Este plato lleva fritos, nata o mucho picante?"</li>
          <li>"¿Podría ser a la plancha, al horno o al vapor en vez de frito?"</li>
          <li>"¿Puede traer la salsa aparte?"</li>
        </ul>
      </div>
    `;
  }

  // ---------------- MI RECETARIO PERSONAL ----------------
  function renderMisRecetas(content) {
    const list = Store.getRecipeBook();
    content.innerHTML = `
      <div class="card">
        <div class="row between"><h3 style="margin:0;">📒 Mi recetario personal</h3><button class="btn secondary small" id="addPersonalBtn">+ Añadir</button></div>
        <p class="text-sm text-muted">Tus propias adaptaciones y creaciones, guardadas solo en este dispositivo.</p>
      </div>
      <div id="personalList" class="col"></div>
    `;
    document.getElementById("addPersonalBtn").onclick = () => openPersonalForm();
    renderPersonalList();

    function renderPersonalList() {
      const box = document.getElementById("personalList");
      if (!list.length) { box.innerHTML = `<div class="empty-state"><div class="big">📒</div><p>Todavía no has guardado ninguna receta propia.</p></div>`; return; }
      box.innerHTML = list.map((r) => `<div class="card flat">
        <div class="row between"><h4 style="margin:0;">${UI.escapeHtml(r.nombre)}</h4><button class="icon-btn" data-del="${r.id}">🗑️</button></div>
        <p class="text-sm">${UI.escapeHtml(r.ingredientes || "")}</p>
        ${r.notas ? `<p class="text-sm text-muted">${UI.escapeHtml(r.notas)}</p>` : ""}
      </div>`).join("");
      box.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => { Store.deletePersonalRecipe(b.dataset.del); render(content.parentElement); }));
    }
  }

  function openPersonalForm(prefill) {
    const p = prefill || {};
    UI.openModal(`
      <button class="icon-btn modal-close" id="closeModalBtn">✕</button>
      <h2>Guardar receta propia</h2>
      <div class="field"><label>Nombre</label><input type="text" id="fNombre" value="${UI.escapeHtml(p.nombre || "")}" /></div>
      <div class="field"><label>Ingredientes / adaptación</label><textarea id="fIng" rows="4">${UI.escapeHtml(p.ingredientes || "")}</textarea></div>
      <div class="field"><label>Notas</label><textarea id="fNotas">${UI.escapeHtml(p.notas || "")}</textarea></div>
      <button class="btn" id="savePersonalBtn">Guardar</button>
    `);
    document.getElementById("closeModalBtn").onclick = UI.closeModal;
    document.getElementById("savePersonalBtn").onclick = () => {
      const nombre = document.getElementById("fNombre").value.trim();
      if (!nombre) return UI.showToast("Indica un nombre");
      Store.addPersonalRecipe({ nombre, ingredientes: document.getElementById("fIng").value, notas: document.getElementById("fNotas").value });
      UI.closeModal();
      UI.showToast("Receta guardada en tu recetario");
      if (Router.getCurrentTab() === "alimentacion") Router.render();
    };
  }

  return { render, openRecipe, openPersonalForm };
})();

window.ViewAlimentacion = ViewAlimentacion;
