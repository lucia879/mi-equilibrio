// Mi nevera, congelador y despensa + "¿Qué puedo cocinar con lo que tengo?"
// El escaneo de código de barras usa Open Food Facts (servicio externo
// gratuito y abierto) solo cuando tú lo activas pulsando "Escanear".
const ViewPantry = (() => {
  const CATEGORIAS = { frutas_verduras: "🥕 Frutas y verduras", carnes: "🍗 Carnes", pescados: "🐟 Pescados",
    cereales: "🌾 Cereales y legumbres", lacteos: "🥛 Lácteos y alternativas", snacks: "🍪 Snacks", otros: "📦 Otros" };
  const UBICACIONES = { nevera: "❄️ Nevera", congelador: "🧊 Congelador", despensa: "🗄️ Despensa" };

  let filterUbicacion = "todas";

  function render(container) {
    container.innerHTML = `
      <button class="btn ghost small" id="backHome" style="margin-bottom:8px;">← Volver a Inicio</button>
      <div class="row between">
        <h2 style="margin:0;">Mi nevera y despensa</h2>
      </div>
      <div class="row" style="margin:10px 0;">
        <button class="btn secondary small" id="addItemBtn">+ Añadir a mano</button>
        <button class="btn secondary small" id="scanBtn">📷 Escanear código</button>
      </div>
      <div class="tabs" id="ubicTabs">
        <span class="pill small ${filterUbicacion === "todas" ? "selected" : ""}" data-v="todas">Todo</span>
        ${Object.entries(UBICACIONES).map(([k, v]) => `<span class="pill small ${filterUbicacion === k ? "selected" : ""}" data-v="${k}">${v}</span>`).join("")}
      </div>
      <button class="btn" id="cookBtn" style="margin-bottom:14px;">🍳 ¿Qué puedo cocinar con lo que tengo?</button>
      <div id="pantryList" class="col"></div>
    `;
    document.getElementById("backHome").onclick = () => Router.navigate("dia");
    document.getElementById("addItemBtn").onclick = () => openItemForm();
    document.getElementById("scanBtn").onclick = openScanner;
    document.getElementById("cookBtn").onclick = openCookGenerator;
    document.querySelectorAll("#ubicTabs .pill").forEach((p) => (p.onclick = () => { filterUbicacion = p.dataset.v; render(container); }));
    renderList();
  }

  function renderList() {
    const items = Store.getPantry().filter((i) => filterUbicacion === "todas" || i.ubicacion === filterUbicacion);
    const box = document.getElementById("pantryList");
    if (!items.length) {
      box.innerHTML = `<div class="empty-state"><div class="big">🧺</div><p>Todavía no has añadido alimentos.</p></div>`;
      return;
    }
    const grouped = {};
    items.forEach((i) => (grouped[i.categoria] = grouped[i.categoria] || []).push(i));
    box.innerHTML = Object.entries(grouped)
      .map(
        ([cat, list]) => `<h4>${CATEGORIAS[cat] || cat}</h4>${list
          .map(
            (i) => `<div class="list-item">
              <div><strong>${UI.escapeHtml(i.nombre)}</strong>
                <div class="text-sm text-muted">${UBICACIONES[i.ubicacion] || ""} · cantidad: ${i.cantidad}${i.caducidad ? " · caduca " + UI.escapeHtml(i.caducidad) : ""}</div>
              </div>
              <div class="row">
                <button class="icon-btn" data-edit="${i.id}">✏️</button>
                <button class="icon-btn" data-del="${i.id}">🗑️</button>
              </div>
            </div>`
          )
          .join("")}`
      )
      .join("");
    box.querySelectorAll("[data-edit]").forEach((b) => (b.onclick = () => openItemForm(items.find((i) => i.id === b.dataset.edit))));
    box.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => { Store.deletePantryItem(b.dataset.del); renderList(); }));
  }

  function openItemForm(existing) {
    const i = existing || {};
    UI.openModal(`
      <button class="icon-btn modal-close" id="closeModalBtn">✕</button>
      <h2>${existing ? "Editar" : "Añadir"} alimento</h2>
      ${existing ? "" : `
      <div class="field"><label>Reconocer con foto (opcional)</label>
        <div class="row" style="gap:8px;">
          <button type="button" class="btn secondary small" id="pantryTakePhotoBtn">📷 Tomar foto</button>
          <button type="button" class="btn secondary small" id="pantryPickGalleryBtn">🖼️ Elegir de la galería</button>
        </div>
        <input type="file" id="fPantryFotoCamera" accept="image/*" capture="environment" style="display:none;" />
        <input type="file" id="fPantryFotoGallery" accept="image/*" style="display:none;" />
        <p class="text-sm text-muted" style="margin:4px 0 0;">Funciona mejor con platos ya cocinados (p. ej. un tupper) que con un producto suelto (p. ej. un plátano o un yogur): el modelo reconoce ~2.000 platos de comida, no productos de supermercado concretos. Siempre es solo una idea de partida: revisa y corrige el nombre.</p>
      </div>
      <div id="pantryAiBox"></div>
      `}
      <div class="field"><label>Nombre</label><input type="text" id="fNombre" value="${UI.escapeHtml(i.nombre || "")}" /></div>
      <div class="grid-2">
        <div class="field"><label>Categoría</label><select id="fCategoria">${Object.entries(CATEGORIAS).map(([k, v]) => `<option value="${k}" ${i.categoria === k ? "selected" : ""}>${v}</option>`).join("")}</select></div>
        <div class="field"><label>Ubicación</label><select id="fUbicacion">${Object.entries(UBICACIONES).map(([k, v]) => `<option value="${k}" ${i.ubicacion === k ? "selected" : ""}>${v}</option>`).join("")}</select></div>
        <div class="field"><label>Cantidad</label><input type="number" min="0" id="fCantidad" value="${i.cantidad ?? 1}" /></div>
        <div class="field"><label>Caducidad (opcional)</label><input type="date" id="fCaducidad" value="${i.caducidad || ""}" /></div>
      </div>
      <button class="btn" id="saveItemBtn">Guardar</button>
    `);
    document.getElementById("closeModalBtn").onclick = UI.closeModal;
    if (!existing) {
      document.getElementById("pantryTakePhotoBtn").onclick = () => document.getElementById("fPantryFotoCamera").click();
      document.getElementById("pantryPickGalleryBtn").onclick = () => document.getElementById("fPantryFotoGallery").click();
      const onFoto = (ev) => { const f = ev.target.files && ev.target.files[0]; if (f) renderPantryAiBox(f); };
      document.getElementById("fPantryFotoCamera").onchange = onFoto;
      document.getElementById("fPantryFotoGallery").onchange = onFoto;
    }
    document.getElementById("saveItemBtn").onclick = () => {
      const nombre = document.getElementById("fNombre").value.trim();
      if (!nombre) return UI.showToast("Indica un nombre");
      const data = {
        nombre, categoria: document.getElementById("fCategoria").value, ubicacion: document.getElementById("fUbicacion").value,
        cantidad: Number(document.getElementById("fCantidad").value) || 1, caducidad: document.getElementById("fCaducidad").value || null,
      };
      if (existing) Store.updatePantryItem(existing.id, data);
      else Store.addPantryItem(data);
      UI.closeModal();
      renderList();
    };
  }

  // ---------------- RECONOCIMIENTO DE PRODUCTO CON FOTO (reutiliza AiFood) ----------------
  // La foto es solo una ayuda transitoria para sugerir un nombre: nunca se
  // guarda (los productos de despensa no tienen foto en este modelo de
  // datos), así que no ocupa espacio ni necesita cifrado propio.
  async function renderPantryAiBox(file) {
    const box = document.getElementById("pantryAiBox");
    if (!box) return;
    box.innerHTML = `<p class="text-sm text-muted">Cargando foto…</p>`;
    const activado = await AiFood.isModelDownloaded();
    if (!activado) {
      box.innerHTML = `
        <p class="text-sm text-muted" style="margin:4px 0;">
          <a href="#" id="activarAiLinkPantry">🔎 Activar reconocimiento de alimentos</a>
          (opcional, reconoce ~2.000 platos, descarga única de ~31MB, luego funciona sin conexión)
        </p>`;
      document.getElementById("activarAiLinkPantry").onclick = async (e) => {
        e.preventDefault();
        if (!confirm("¿Descargar el modelo de reconocimiento de alimentos (~31MB, modelo de Google especializado en platos de comida)? Se hace una sola vez; necesitas conexión a internet solo ahora. El modelo no envía ninguna foto a ningún sitio: todo el reconocimiento ocurre en tu dispositivo.")) return;
        box.innerHTML = `<p class="text-sm text-muted">Descargando modelo… 0%</p>`;
        try {
          await AiFood.downloadModel((frac) => {
            box.innerHTML = `<p class="text-sm text-muted">Descargando modelo… ${Math.round(frac * 100)}%</p>`;
          });
          renderPantryAiBox(file);
        } catch (err) {
          box.innerHTML = `<p class="text-sm text-muted">No se pudo activar (${err.message}).</p>`;
        }
      };
      return;
    }
    box.innerHTML = `<p class="text-sm text-muted">Analizando foto…</p>`;
    try {
      // Se analiza la foto a su resolución original (no se guarda en
      // ningún momento, ver comentario arriba): no hace falta comprimirla
      // antes de pasarla al reconocimiento.
      const img = await UI.fileToImage(file);
      const top = await AiFood.predict(img);
      if (!top || !top.length) {
        box.innerHTML = `<p class="text-sm text-muted">No se ha podido sugerir nada para esta foto; escribe el nombre a mano.</p>`;
        return;
      }
      box.innerHTML = `
        <p class="text-sm text-muted" style="margin:4px 0 2px;">¿Es esto? (idea aproximada, revisa y corrige)</p>
        <div class="col" style="flex-direction:row; flex-wrap:wrap; gap:6px;">
          ${top.map((t, idx) => `<button type="button" class="btn ghost small pantry-ai-sugg" data-i="${idx}">${UI.escapeHtml(t.label.split(",")[0])}</button>`).join("")}
        </div>`;
      box.querySelectorAll(".pantry-ai-sugg").forEach((btn) => {
        btn.onclick = () => {
          document.getElementById("fNombre").value = top[Number(btn.dataset.i)].label.split(",")[0];
        };
      });
    } catch (e) {
      box.innerHTML = "";
    }
  }

  // ---------------- ESCÁNER DE CÓDIGO DE BARRAS (Open Food Facts) ----------------
  function openScanner() {
    const supported = "BarcodeDetector" in window;
    UI.openModal(`
      <button class="icon-btn modal-close" id="closeModalBtn">✕</button>
      <h2>Escanear producto</h2>
      ${supported
        ? `<p class="text-sm text-muted">Apunta con la cámara al código de barras. Se consultará en Open Food Facts (servicio externo gratuito).</p>
           <video id="scanVideo" style="width:100%; border-radius:12px; background:#000;" playsinline muted></video>
           <p class="text-sm" id="scanStatus">Iniciando cámara...</p>`
        : `<p class="text-sm text-muted">Tu navegador (habitual en iPhone/Safari) no permite leer el código con la cámara automáticamente. Escribe el número de código de barras y lo buscamos igualmente en Open Food Facts.</p>`
      }
      <div class="field"><label>Código de barras</label><input type="text" id="manualBarcode" inputmode="numeric" placeholder="Ej. 8410000000000" /></div>
      <button class="btn" id="lookupBtn">Buscar producto</button>
      <div id="scanResult"></div>
    `, { onClose: stopScanner });
    document.getElementById("closeModalBtn").onclick = UI.closeModal;
    document.getElementById("lookupBtn").onclick = () => lookupBarcode(document.getElementById("manualBarcode").value.trim());
    if (supported) startScanner();
  }

  let scanStream = null;
  async function startScanner() {
    try {
      const video = document.getElementById("scanVideo");
      scanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      video.srcObject = scanStream;
      await video.play();
      const detector = new window.BarcodeDetector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128"] });
      const status = document.getElementById("scanStatus");
      const loop = async () => {
        if (!scanStream) return;
        try {
          const codes = await detector.detect(video);
          if (codes.length) {
            status.textContent = "Código detectado: " + codes[0].rawValue;
            document.getElementById("manualBarcode").value = codes[0].rawValue;
            lookupBarcode(codes[0].rawValue);
            return;
          }
        } catch (e) { /* frame sin código, seguimos */ }
        requestAnimationFrame(loop);
      };
      loop();
    } catch (e) {
      const status = document.getElementById("scanStatus");
      if (status) status.textContent = "No se pudo acceder a la cámara. Puedes escribir el código manualmente.";
    }
  }
  function stopScanner() {
    if (scanStream) {
      scanStream.getTracks().forEach((t) => t.stop());
      scanStream = null;
    }
  }

  async function lookupBarcode(code) {
    if (!code) return UI.showToast("Escribe o escanea un código");
    const box = document.getElementById("scanResult");
    box.innerHTML = `<p class="text-sm text-muted">Consultando Open Food Facts...</p>`;
    const cached = Store.getScannedProducts()[code];
    try {
      let product = cached;
      if (!product) {
        if (Store.getSettings().privacidadEstrictaOFF) {
          box.innerHTML = `<p class="text-sm">Tienes activado el modo de privacidad estricta: no se consulta a Open Food Facts (solo productos que ya tenías guardados). Puedes añadir este producto a mano, o desactivar el modo estricto en Mi perfil → Privacidad si quieres poder consultarlo.</p>
            <button class="btn ghost small" id="goPrivacySettings">Ir a Privacidad</button>`;
          const goBtn = document.getElementById("goPrivacySettings");
          if (goBtn) goBtn.onclick = () => Router.navigate("perfil", "privacidad");
          return;
        }
        if (!navigator.onLine) {
          box.innerHTML = `<p class="text-sm">Sin conexión a internet ahora mismo: no se puede consultar Open Food Facts. Puedes añadir el producto a mano, o intentarlo cuando tengas WiFi o datos móviles.</p>`;
          return;
        }
        const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json`);
        const json = await res.json();
        if (json.status !== 1) {
          box.innerHTML = `<p class="text-sm">No se ha encontrado ese producto en Open Food Facts. Puedes añadirlo a mano.</p>`;
          return;
        }
        const p = json.product;
        product = {
          nombre: p.product_name || "Producto sin nombre",
          marca: p.brands || "",
          categorias: p.categories || "",
          nutriscore: (p.nutriscore_grade || "").toUpperCase(),
          azucares: p.nutriments?.sugars_100g,
          grasas: p.nutriments?.fat_100g,
          proteinas: p.nutriments?.proteins_100g,
          fibra: p.nutriments?.fiber_100g,
          sal: p.nutriments?.salt_100g,
          alergenos: p.allergens_tags || [],
          ingredientes: p.ingredients_text_es || p.ingredients_text || "",
        };
        Store.saveScannedProduct(code, product);
      }
      box.innerHTML = `
        <div class="card flat">
          <h4>${UI.escapeHtml(product.nombre)} ${product.marca ? "— " + UI.escapeHtml(product.marca) : ""}</h4>
          <div class="row wrap">
            ${product.nutriscore ? `<span class="pill small tag">Nutri-Score ${product.nutriscore}</span>` : ""}
            ${product.azucares != null ? `<span class="pill small tag">Azúcares ${product.azucares} g/100g</span>` : ""}
            ${product.fibra != null ? `<span class="pill small tag">Fibra ${product.fibra} g/100g</span>` : ""}
            ${product.sal != null ? `<span class="pill small tag">Sal ${product.sal} g/100g</span>` : ""}
          </div>
          ${product.alergenos.length ? `<p class="text-sm" style="margin-top:6px;">⚠️ Alérgenos declarados: ${product.alergenos.map((a) => a.replace("en:", "")).join(", ")}</p>` : ""}
          ${product.ingredientes ? `<p class="text-sm text-muted">${UI.escapeHtml(product.ingredientes.slice(0, 220))}${product.ingredientes.length > 220 ? "…" : ""}</p>` : ""}
          <p class="text-sm text-muted">Esto es información nutricional general: no indica si vas a tolerarlo digestivamente. Compáralo con tu propio historial de tolerancia.</p>
          <button class="btn small" id="addScannedBtn">+ Añadir a mi despensa</button>
        </div>
      `;
      document.getElementById("addScannedBtn").onclick = () => {
        Store.addPantryItem({ nombre: product.nombre, categoria: "otros", ubicacion: "despensa", cantidad: 1 });
        UI.showToast("Añadido a la despensa");
      };
    } catch (e) {
      box.innerHTML = `<p class="text-sm">No se pudo conectar con Open Food Facts ahora mismo. Puedes añadir el producto a mano.</p>`;
    }
  }

  // ---------------- ¿QUÉ PUEDO COCINAR CON LO QUE TENGO? ----------------
  // Sustituciones de cocina habituales (equivalencias culinarias genéricas, no
  // recomendaciones médicas: compruébalo siempre contra tu propia tolerancia).
  const SUSTITUCIONES = {
    "nata": ["yogur griego", "leche evaporada"],
    "mantequilla": ["aceite de oliva"],
    "leche": ["bebida de avena", "leche sin lactosa"],
    "harina de trigo": ["harina de arroz", "maicena"],
    "azúcar": ["miel"],
    "huevo": ["compota de manzana"],
    "queso rallado": ["levadura nutricional"],
    "caldo de carne": ["caldo de verduras"],
    "pan rallado": ["copos de avena molidos"],
    "vino blanco": ["caldo de pollo con unas gotas de limón"],
    "chocolate negro": ["cacao puro en polvo con miel"],
  };

  function diasHastaCaducidad(fechaISO) {
    if (!fechaISO) return null;
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    const fecha = new Date(fechaISO + "T00:00:00");
    if (isNaN(fecha.getTime())) return null;
    return Math.round((fecha - hoy) / 86400000);
  }

  // Busca si alguno de los ingredientes que faltan tiene un sustituto disponible en la despensa.
  function buscarSustitucion(ingredientesFaltantes, pantryNames) {
    for (const ing of ingredientesFaltantes) {
      const ingLow = ing.toLowerCase();
      for (const clave of Object.keys(SUSTITUCIONES)) {
        if (!ingLow.includes(clave)) continue;
        const alternativa = SUSTITUCIONES[clave].find((alt) => pantryNames.some((n) => alt.includes(n) || n.includes(alt)));
        if (alternativa) return { falta: ing, alternativa };
      }
    }
    return null;
  }

  function addMissingToShoppingList(recId) {
    const r = RECIPES.find((x) => x.id === recId);
    if (!r) return;
    const pantryNames = Store.getPantry().map((p) => p.nombre.toLowerCase());
    const faltantes = r.ing.filter((ing) => {
      const ingLow = ing.toLowerCase();
      if (pantryNames.some((n) => ingLow.includes(n))) return false;
      const tieneSustituto = Object.keys(SUSTITUCIONES).some(
        (clave) => ingLow.includes(clave) && SUSTITUCIONES[clave].some((alt) => pantryNames.some((n) => alt.includes(n) || n.includes(alt)))
      );
      return !tieneSustituto;
    });
    if (!faltantes.length) {
      UI.showToast("Ya tienes en casa todo lo que necesitas para esta receta");
      return;
    }
    const current = Store.getShoppingList() || {};
    const next = { ...current };
    faltantes.forEach((i) => { next[i] = (next[i] || 0) + 1; });
    Store.saveShoppingList(next);
    UI.showToast("Ingredientes que faltan añadidos a la lista de la compra");
  }

  function openCookGenerator() {
    UI.openModal(`
      <button class="icon-btn modal-close" id="closeModalBtn">✕</button>
      <h2>¿Qué puedo cocinar con lo que tengo?</h2>
      <div class="grid-2">
        <div class="field"><label>Tiempo disponible</label>
          <select id="fTiempo"><option value="999">Cualquiera</option>${[10, 15, 20, 30].map((t) => `<option value="${t}">${t} min o menos</option>`).join("")}</select>
        </div>
        <div class="field"><label>Método</label>
          <select id="fMetodo"><option value="todos">Cualquiera</option><option value="microondas">Microondas</option><option value="freidora">Freidora de aire</option><option value="sin_cocinar">Sin cocinar</option></select>
        </div>
      </div>
      <div class="checkbox-row"><input type="checkbox" id="fExtra" /><span class="label">Admitir 1-2 ingredientes adicionales que no tengo</span></div>
      <button class="btn" id="genBtn" style="margin:10px 0;">Generar recetas</button>
      <div id="cookResults"></div>
    `);
    document.getElementById("closeModalBtn").onclick = UI.closeModal;
    document.getElementById("genBtn").onclick = runGenerator;
  }

  function runGenerator() {
    const tiempo = Number(document.getElementById("fTiempo").value);
    const metodo = document.getElementById("fMetodo").value;
    const admitirExtra = document.getElementById("fExtra").checked;
    const pantryItems = Store.getPantry();
    const pantryNames = pantryItems.map((p) => p.nombre.toLowerCase());
    // Productos de la despensa que caducan en 3 días o menos (o ya caducados): se priorizan.
    const urgentNames = pantryItems
      .filter((p) => {
        const dias = diasHastaCaducidad(p.caducidad);
        return dias !== null && dias <= 3;
      })
      .map((p) => p.nombre.toLowerCase());
    const state = Store.getCurrentState();
    const foodKey = state && state.sintomas && state.sintomas.length ? (SYMPTOM_FOOD_GUIDE[state.sintomas[0]] ? state.sintomas[0] : "mantenimiento") : "mantenimiento";

    let candidates = RECIPES.map((r) => {
      const ingLower = r.ing.join(" | ").toLowerCase();
      const matched = pantryNames.filter((n) => ingLower.includes(n));
      const usaUrgente = urgentNames.some((n) => ingLower.includes(n));
      const faltantes = r.ing.filter((ing) => !pantryNames.some((n) => ing.toLowerCase().includes(n)));
      const sustitucion = buscarSustitucion(faltantes, pantryNames);
      // Si falta un ingrediente pero tiene sustituto en casa, la receta cuenta como más completa.
      const matchedEfectivo = Math.min(r.ing.length, matched.length + (sustitucion ? 1 : 0));
      return { r, matched: matched.length, total: r.ing.length, matchedEfectivo, usaUrgente, sustitucion };
    }).filter((c) => c.matched > 0);

    if (tiempo < 999) candidates = candidates.filter((c) => c.r.t <= tiempo);
    if (metodo === "microondas") candidates = candidates.filter((c) => c.r.pasos.join(" ").toLowerCase().includes("microondas"));
    if (metodo === "freidora") candidates = candidates.filter((c) => c.r.pasos.join(" ").toLowerCase().includes("freidora"));
    if (metodo === "sin_cocinar") candidates = candidates.filter((c) => c.r.t <= 10 && !/horno|cuece|cocina|hervir|sartén/i.test(c.r.pasos.join(" ")));
    if (!admitirExtra) candidates = candidates.filter((c) => c.matchedEfectivo >= c.total - 1);

    candidates.sort(
      (a, b) =>
        (Number(b.usaUrgente) - Number(a.usaUrgente)) ||
        (b.matchedEfectivo / b.total - a.matchedEfectivo / a.total) ||
        ((foodKey && b.r.estados.includes(foodKey)) - (a.r.estados.includes ? 0 : 0))
    );
    candidates = candidates.slice(0, 6);

    const box = document.getElementById("cookResults");
    if (!candidates.length) {
      box.innerHTML = `<div class="empty-state"><div class="big">🤔</div><p>No encuentro recetas que encajen con lo que tienes y esos filtros. Prueba a admitir ingredientes adicionales o cambia el tiempo.</p></div>`;
      return;
    }
    box.innerHTML = candidates
      .map(
        ({ r, matched, total, usaUrgente, sustitucion }) => `<div class="recipe-card" style="cursor:pointer;" data-open-recipe="${r.id}">
          <div class="recipe-thumb">${r.icon}</div>
          <div class="recipe-info">
            <h4>${UI.escapeHtml(r.n)}</h4>
            <div class="recipe-meta">⏱ ${r.t} min · ${matched}/${total} ingredientes en casa</div>
            ${usaUrgente ? `<div class="text-sm" style="color:#b45309;">⏰ usa algo que caduca pronto</div>` : ""}
            ${sustitucion ? `<div class="text-sm text-muted">🔄 puedes sustituir ${UI.escapeHtml(sustitucion.falta)} por ${UI.escapeHtml(sustitucion.alternativa)}</div>` : ""}
            <button class="btn secondary small" data-add-shopping="${r.id}" style="margin-top:6px;">🛒 Añadir lo que falta a la compra</button>
          </div>
        </div>`
      )
      .join("");
    box.querySelectorAll("[data-open-recipe]").forEach((el) => {
      el.onclick = () => { UI.closeModal(); ViewAlimentacion.openRecipe(el.dataset.openRecipe); };
    });
    box.querySelectorAll("[data-add-shopping]").forEach((btn) => {
      btn.onclick = (ev) => {
        ev.stopPropagation();
        addMissingToShoppingList(btn.dataset.addShopping);
      };
    });
  }

  return { render };
})();

window.ViewPantry = ViewPantry;
