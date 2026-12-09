// Router muy simple basado en hash: #tab o #tab/sub/id
const Router = (() => {
  const routes = {};
  let currentTab = "dia";

  function register(tab, renderFn) {
    routes[tab] = renderFn;
  }

  function parseHash() {
    const raw = (location.hash || "#dia").replace(/^#/, "");
    const parts = raw.split("/").filter(Boolean);
    return { tab: parts[0] || "dia", params: parts.slice(1) };
  }

  function navigate(tab, ...params) {
    const hash = "#" + [tab, ...params].join("/");
    if (location.hash === hash) {
      render();
    } else {
      location.hash = hash;
    }
  }

  function render() {
    const { tab, params } = parseHash();
    currentTab = tab;
    const view = document.getElementById("view");
    const fn = routes[tab] || routes["dia"];
    view.scrollTop = 0;
    view.innerHTML = "";
    try {
      fn(view, params);
      if (window.Photos) Photos.hydrate(view);
    } catch (e) {
      console.error("Error renderizando", tab, e);
      view.innerHTML = `<div class="empty-state"><div class="big">⚠️</div><p>Ha ocurrido un error al mostrar esta sección.</p></div>`;
    }
    updateNav(tab);
  }

  function updateNav(tab) {
    document.querySelectorAll(".nav-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tab);
    });
  }

  function getCurrentTab() {
    return currentTab;
  }

  window.addEventListener("hashchange", render);

  return { register, navigate, render, getCurrentTab };
})();

window.Router = Router;
