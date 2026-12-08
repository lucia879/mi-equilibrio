// Vista "Seguridad médica": señales de alarma, pautas rápidas y referencias.
const ViewSeguridad = (() => {
  function render(container) {
    container.innerHTML = `
      <button class="btn ghost small" id="backToPerfil" style="margin-bottom:10px;">← Volver a mi perfil</button>

      <div class="banner red">🚨 <div><strong>Emergencia</strong><br>Si crees que puede ser grave, no esperes: llama al <a href="tel:112" style="font-weight:800;">112</a> o acude a urgencias.</div></div>

      <div class="card">
        <h3>Señales de alarma</h3>
        <div class="col">
          ${SAFETY_ALERTS.map(
            (a) => `<div class="banner ${a.nivel === "urgente" ? "red" : "orange"}">
              <div><strong>${UI.escapeHtml(a.titulo)}</strong><br>${UI.escapeHtml(a.accion)}</div>
            </div>`
          ).join("")}
        </div>
      </div>

      <div class="card">
        <h3>Pautas rápidas</h3>
        <div class="col" id="quickGuides"></div>
      </div>

      <div class="card">
        <p class="text-sm">${UI.escapeHtml(SAFETY_DISCLAIMER)}</p>
      </div>

      <div class="card">
        <h3>Referencias</h3>
        <div class="col">
          ${MEDICAL_REFERENCES.map((r) => `<div class="list-item"><div><strong>${UI.escapeHtml(r.org)}</strong><div class="text-sm text-muted">${UI.escapeHtml(r.uso)}</div></div></div>`).join("")}
        </div>
        <p class="text-sm text-muted" style="margin-top:8px;">Contenido educativo revisado a fecha ${UI.escapeHtml(CONTENT_REVIEW_DATE)}. No sustituye la valoración de tu equipo médico.</p>
      </div>
    `;
    document.getElementById("backToPerfil").onclick = () => Router.navigate("perfil");
    renderQuickGuides();
  }

  function renderQuickGuides() {
    const box = document.getElementById("quickGuides");
    box.innerHTML = Object.values(QUICK_GUIDES)
      .map(
        (g) => `<details class="card flat">
          <summary style="cursor:pointer; font-weight:700;">${UI.escapeHtml(g.titulo)}</summary>
          <h4>Autocuidado</h4>
          <ul>${g.autocuidado.map((a) => `<li>${UI.escapeHtml(a)}</li>`).join("")}</ul>
          <h4>Cuándo consultar</h4>
          <ul>${g.cuandoConsultar.map((a) => `<li>${UI.escapeHtml(a)}</li>`).join("")}</ul>
        </details>`
      )
      .join("");
  }

  return { render };
})();

window.ViewSeguridad = ViewSeguridad;
