// Arranque de la aplicación: registro de rutas, tema, navegación y PWA.
(function () {
  function applyTheme() {
    const settings = Store.getSettings();
    let theme = settings.tema;
    if (theme === "auto") {
      theme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }
    document.documentElement.setAttribute("data-theme", theme);
    document.documentElement.setAttribute("data-palette", settings.paleta || "sage");
    document.documentElement.setAttribute("data-textsize", settings.tamanoTexto || "normal");
    const btn = document.getElementById("themeToggle");
    if (btn) btn.textContent = theme === "dark" ? "☀️" : "🌙";
  }
  window.applyTheme = applyTheme;

  function initNav() {
    document.querySelectorAll(".nav-btn[data-tab]").forEach((btn) => {
      btn.addEventListener("click", () => Router.navigate(btn.dataset.tab));
    });
    document.getElementById("profileShortcut").addEventListener("click", () => Router.navigate("perfil"));
    document.getElementById("themeToggle").addEventListener("click", () => {
      const settings = Store.getSettings();
      const current = settings.tema === "auto" ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : settings.tema;
      const next = current === "dark" ? "light" : "dark";
      Store.saveSettings({ tema: next });
      applyTheme();
    });
  }

  function addAssistantFab() {
    // Antes era un botón flotante (position: fixed) sobre el contenido, lo
    // que podía tapar texto o botones al hacer scroll (quedaba dentro del
    // hueco reservado solo al final de cada vista, no durante el scroll).
    // Ahora vive en la cabecera, junto a los otros dos botones de icono:
    // la cabecera no se solapa nunca con el contenido porque ocupa su
    // propio espacio fijo en el layout, no flota sobre él.
    const fab = document.createElement("button");
    fab.className = "icon-btn";
    fab.id = "assistantFab";
    fab.title = "Asistente";
    fab.setAttribute("aria-label", "Abrir asistente");
    fab.textContent = "💬";
    fab.onclick = () => ViewAsistente.open();
    const headerActions = document.querySelector(".header-actions");
    headerActions.insertBefore(fab, headerActions.firstChild);
  }

  function registerServiceWorker() {
    if ("serviceWorker" in navigator) {
      // Bug real encontrado y corregido (dic. 2026): esto se llama desde
      // init(), que no se ejecuta hasta que la usuaria termina de
      // desbloquear la app — momento en el que el evento "load" de la
      // página casi siempre YA ha pasado (la carga inicial de recursos
      // tarda segundos; desbloquear a mano tarda más). Un
      // addEventListener("load", ...) añadido DESPUÉS de que "load" ya
      // ocurrió nunca se dispara: el Service Worker no llegaba a
      // registrarse casi nunca en la práctica, lo que afectaba tanto al
      // funcionamiento sin conexión como a cualquier función que dependa
      // de él (p. ej. el nuevo mecanismo de carga del idioma de OCR, ver
      // sw.js). Ahora se registra de inmediato si la página ya terminó de
      // cargar, y si no, en cuanto termine.
      const register = () => {
        navigator.serviceWorker.register("./sw.js").catch((e) => console.warn("No se pudo registrar el service worker", e));
      };
      if (document.readyState === "complete") register();
      else window.addEventListener("load", register);
      // Cuando una nueva versión toma el control (tras actualizar en segundo
      // plano), avisa y ofrece recargar: así la actualización nunca es
      // silenciosa ni cambia el comportamiento a mitad de uso sin avisar.
      let reloading = false;
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (reloading || !appInitialized) return;
        if (UI && UI.showToast) UI.showToast("Nueva versión instalada ✓");
        const banner = document.createElement("div");
        banner.className = "update-banner";
        banner.innerHTML = `Hay una nueva versión de Mi Equilibrio lista. <button id="reloadUpdateBtn" class="btn small">Recargar ahora</button>`;
        document.body.appendChild(banner);
        document.getElementById("reloadUpdateBtn").onclick = () => {
          reloading = true;
          location.reload();
        };
      });
    }
  }

  let appInitialized = false;

  function init() {
    document.getElementById("app").classList.remove("hidden");
    if (appInitialized) {
      // Ya se había inicializado antes de un bloqueo: solo refresca la
      // pantalla actual con los datos recién descifrados.
      Router.render();
      return;
    }
    appInitialized = true;

    Router.register("dia", ViewMiDia.render);
    Router.register("alimentacion", ViewAlimentacion.render);
    Router.register("ejercicio", ViewEjercicio.render);
    Router.register("diario", ViewDiario.render);
    Router.register("perfil", ViewPerfil.render);
    Router.register("pantry", ViewPantry.render);
    Router.register("planificador", ViewPlanificador.render);
    Router.register("informe", ViewInformes.render);

    initNav();
    addAssistantFab();
    const registrarBtn = document.getElementById("registrarBtn");
    if (registrarBtn) registrarBtn.addEventListener("click", () => ViewRegistrar.open());
    applyTheme();
    registerServiceWorker();
    // Pide almacenamiento persistente al navegador (ver js/db.js): no
    // bloquea el arranque, y su resultado se consulta y se muestra en
    // Almacenamiento → "Persistencia", no aquí.
    if (Db.requestPersistentStorage) Db.requestPersistentStorage().catch(() => {});

    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
      if (Store.getSettings().tema === "auto") applyTheme();
    });

    Router.render();
  }

  // --- Bloqueo/desbloqueo: la app no es usable (ni lee ni descifra nada)
  // hasta que Auth confirma Face ID o la contraseña de respaldo. ---
  window.onAppUnlocked = init;

  function showLockScreen() {
    document.getElementById("app").classList.add("hidden");
    document.getElementById("lockScreen").classList.remove("hidden");
  }

  async function boot() {
    await Db.open();
    Auth.onLock(showLockScreen);
    const setUp = await Auth.isSetUp();
    if (!setUp) {
      showLockScreen();
      await ViewLock.renderSetup();
    } else {
      showLockScreen();
      await ViewLock.renderUnlock();
    }
  }

  document.addEventListener("DOMContentLoaded", boot);
})();
