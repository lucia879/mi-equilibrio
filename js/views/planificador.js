// Planificador semanal completo: arrastra (ratón) o toca (móvil) una receta
// hasta el día/comida que quieras. Incluye batch cooking y lista de la
// compra con presupuesto configurable (sin precios inventados: los precios
// son los que tú misma introduces, nunca datos reales de supermercado).
const ViewPlanificador = (() => {
  const DIAS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];
  const SLOTS = [
    { v: "desayuno", label: "Desayuno", icon: "🍳" },
    { v: "comida", label: "Comida", icon: "🍽️" },
    { v: "merienda", label: "Merienda", icon: "🫖" },
    { v: "cena_ligera", label: "Cena", icon: "🌙" },
  ];
  let pickerCat = "todas";

  function render(container) {
    const plan = Store.getWeeklyPlan();
    container.innerHTML = `
      <button class="btn ghost small" id="backHome" style="margin-bottom:8px;">← Volver a Inicio</button>
      <h2 style="margin:0 0 4px;">Planificador semanal</h2>
      <p class="text-sm text-muted">Arrastra una receta de la lista hasta un hueco, o toca el hueco para elegir. Los cambios se guardan solos.</p>

      <div class="card">
        <div class="row between"><h3 style="margin:0;">Recetas para arrastrar</h3><button class="btn ghost small" id="clearPlan">🗑️ Vaciar semana</button></div>
        <div class="tabs" id="pickerFilters">
          <span class="pill small ${pickerCat === "todas" ? "selected" : ""}" data-v="todas">Todas</span>
          ${SLOTS.map((s) => `<span class="pill small ${pickerCat === s.v ? "selected" : ""}" data-v="${s.v}">${s.icon} ${s.label}</span>`).join("")}
        </div>
        <div id="pickerList" class="row wrap" style="gap:6px;"></div>
      </div>

      <div id="weekGrid" class="col"></div>

      <div class="card">
        <h3>🍳 Batch cooking de la semana</h3>
        <div class="field"><label>Según cómo te encuentres</label>
          <select id="batchPlanSel"><option value="estandar">Plan estándar (≈1 hora, domingo)</option><option value="suave">Plan suave para días de más síntomas (≈30 min)</option></select>
        </div>
        <div id="batchPlanBox"></div>
      </div>

      <div class="card">
        <div class="row between"><h3 style="margin:0;">Lista de la compra de la semana</h3><button class="btn secondary small" id="printShopping2">🖨️ Imprimir</button></div>
        <div class="field"><label>Presupuesto orientativo (opcional, lo decides tú)</label><input type="number" min="0" id="budgetInput" placeholder="Ej. 40" /></div>
        <p class="text-muted text-sm">Los precios no son datos reales de ningún supermercado: si quieres seguir tu gasto, anota tú misma un precio aproximado junto a cada producto.</p>
        <div id="shoppingList2"></div>
        <div class="row between" id="budgetTotal" style="margin-top:8px; font-weight:700;"></div>
      </div>
    `;
    document.getElementById("backHome").onclick = () => Router.navigate("dia");
    document.getElementById("clearPlan").onclick = () => { if (confirm("¿Vaciar todo el planificador de esta semana?")) { Store.saveWeeklyPlan({}); render(container); } };
    document.querySelectorAll("#pickerFilters .pill").forEach((p) => (p.onclick = () => { pickerCat = p.dataset.v; renderPicker(); }));
    renderPicker();
    renderGrid(plan);
    renderBatchPlan();
    document.getElementById("batchPlanSel").onchange = renderBatchPlan;
    renderShoppingList2(plan);
    document.getElementById("printShopping2").onclick = () => window.print();

    const settings = Store.getSettings();
    document.getElementById("budgetInput").value = settings.presupuestoSemanal || "";
    document.getElementById("budgetInput").oninput = UI.debounce((e) => {
      Store.saveSettings({ presupuestoSemanal: Number(e.target.value) || 0 });
      updateBudgetTotal();
    }, 300);
    updateBudgetTotal();
  }

  function renderPicker() {
    const box = document.getElementById("pickerList");
    const list = RECIPES.filter((r) => pickerCat === "todas" || r.cat.includes(pickerCat)).slice(0, 30);
    box.innerHTML = list.map((r) => `<span class="pill small tag" draggable="true" data-recid="${r.id}" style="cursor:grab;">${r.icon} ${UI.escapeHtml(r.n)}</span>`).join("");
    box.querySelectorAll("[data-recid]").forEach((chip) => {
      chip.addEventListener("dragstart", (e) => e.dataTransfer.setData("text/plain", chip.dataset.recid));
    });
  }

  function renderGrid(plan) {
    const box = document.getElementById("weekGrid");
    box.innerHTML = DIAS.map((dia) => `
      <div class="card flat">
        <h4 style="text-transform:capitalize; margin-top:0;">${dia}</h4>
        <div class="row wrap" style="gap:6px;">
          ${SLOTS.map((slot) => {
            const key = `${dia}_${slot.v}`;
            const recetaId = plan[key];
            const r = recetaId ? RECIPES.find((x) => x.id === recetaId) : null;
            return `<div class="list-item plan-cell" data-key="${key}" style="flex-direction:column; align-items:flex-start; min-width:120px; cursor:pointer;">
              <div class="text-sm text-muted">${slot.icon} ${slot.label}</div>
              <div style="font-weight:600; font-size:13px;">${r ? UI.escapeHtml(r.n) : "+ Elegir"}</div>
              ${r ? `<button class="icon-btn" data-remove="${key}" style="align-self:flex-end;">🗑️</button>` : ""}
            </div>`;
          }).join("")}
        </div>
      </div>
    `).join("");
    box.querySelectorAll(".plan-cell").forEach((cell) => {
      cell.addEventListener("dragover", (e) => e.preventDefault());
      cell.addEventListener("drop", (e) => {
        e.preventDefault();
        const recId = e.dataTransfer.getData("text/plain");
        if (recId) assign(plan, cell.dataset.key, recId);
      });
      cell.addEventListener("click", (e) => {
        if (e.target.closest("[data-remove]")) return;
        openPickerModal(plan, cell.dataset.key);
      });
    });
    box.querySelectorAll("[data-remove]").forEach((btn) => {
      btn.onclick = (e) => { e.stopPropagation(); assign(plan, btn.dataset.remove, null); };
    });
  }

  function assign(plan, key, recetaId) {
    if (recetaId) plan[key] = recetaId;
    else delete plan[key];
    Store.saveWeeklyPlan(plan);
    renderGrid(plan);
    renderShoppingList2(plan);
  }

  function openPickerModal(plan, key) {
    const slotV = key.split("_").slice(1).join("_");
    const list = RECIPES.filter((r) => r.cat.includes(slotV));
    UI.openModal(`
      <button class="icon-btn modal-close" id="closeModalBtn">✕</button>
      <h2>Elegir receta</h2>
      <div class="col">${list.map((r) => `<div class="recipe-card" style="cursor:pointer;" data-pick="${r.id}"><div class="recipe-thumb">${r.icon}</div><div class="recipe-info"><h4>${UI.escapeHtml(r.n)}</h4><div class="recipe-meta">⏱ ${r.t} min</div></div></div>`).join("")}</div>
    `);
    document.getElementById("closeModalBtn").onclick = UI.closeModal;
    document.querySelectorAll("[data-pick]").forEach((card) => {
      card.onclick = () => { assign(plan, key, card.dataset.pick); UI.closeModal(); };
    });
  }

  function renderBatchPlan() {
    const tipo = document.getElementById("batchPlanSel").value;
    const box = document.getElementById("batchPlanBox");
    if (tipo === "estandar") {
      box.innerHTML = `<ol>
        <li>Cuece una base de arroz o quinoa para 3-4 raciones.</li>
        <li>Hornea o cuece al vapor las verduras de la semana (calabacín, calabaza, zanahoria).</li>
        <li>Cocina la proteína principal de cada tupper en tandas (pollo, pescado o legumbre bien pasada).</li>
        <li>Deja enfriar por completo antes de guardar y refrigerar/congelar etiquetado con el día.</li>
      </ol>`;
    } else {
      box.innerHTML = `<ol>
        <li>Prepara solo caldo colado y arroz blanco en cantidad para varios días: es lo que más se usa en días difíciles.</li>
        <li>Cuece y tritura una compota de manzana/pera sencilla para tener siempre a mano.</li>
        <li>No fuerces a cocinar de más si estás muy cansada: con estas dos bases ya tienes varias comidas seguras.</li>
      </ol>`;
    }
  }

  function renderShoppingList2(plan) {
    const ids = Object.values(plan);
    const items = {};
    ids.forEach((id) => {
      const r = RECIPES.find((x) => x.id === id);
      if (!r) return;
      r.ing.forEach((i) => (items[i] = (items[i] || 0) + 1));
    });
    const box = document.getElementById("shoppingList2");
    const saved = Store.getShoppingList() || {};
    const prices = saved.__precios || {};
    if (!Object.keys(items).length) {
      box.innerHTML = `<p class="text-muted text-sm">Añade recetas al planificador para generar la lista.</p>`;
      return;
    }
    box.innerHTML = Object.keys(items).map((i, idx) => `
      <div class="checkbox-row">
        <input type="checkbox" />
        <span class="label">${UI.escapeHtml(i)} ${items[i] > 1 ? `(x${items[i]})` : ""}</span>
        <input type="number" min="0" step="0.1" class="price-input" data-item="${UI.escapeHtml(i)}" placeholder="€" value="${prices[i] || ""}" style="width:60px; margin-left:auto;" />
      </div>`).join("");
    box.querySelectorAll(".price-input").forEach((inp) => {
      inp.oninput = UI.debounce(() => {
        const next = { ...items };
        const priceMap = { ...prices, [inp.dataset.item]: Number(inp.value) || 0 };
        Store.saveShoppingList({ ...next, __precios: priceMap });
        updateBudgetTotal();
      }, 300);
    });
    Store.saveShoppingList({ ...items, __precios: prices });
  }

  function updateBudgetTotal() {
    const saved = Store.getShoppingList() || {};
    const prices = saved.__precios || {};
    const total = Object.values(prices).reduce((a, b) => a + (Number(b) || 0), 0);
    const budget = Store.getSettings().presupuestoSemanal || 0;
    const box = document.getElementById("budgetTotal");
    if (!box) return;
    box.innerHTML = `<span>Total introducido: ${total.toFixed(2)} €</span>${budget ? `<span style="color:${total > budget ? "var(--danger, #c0392b)" : "inherit"};">Presupuesto: ${budget.toFixed(2)} €</span>` : ""}`;
  }

  return { render };
})();

window.ViewPlanificador = ViewPlanificador;
