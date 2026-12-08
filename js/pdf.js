// Exportación de informe en PDF usando la función de impresión del propio
// navegador ("Guardar como PDF"), sin librerías externas ni servicios en
// la nube. Funciona también sin conexión.
const PdfExport = (() => {
  function buildReportHtml({ profile, rangoLabel, checkins, diaryEntries, weight, labs = [], appointments = [] }) {
    const rows = diaryEntries
      .slice(0, 60)
      .map(
        (e) => `<tr>
          <td>${UI.escapeHtml(e.fecha)} ${UI.escapeHtml(e.hora || "")}</td>
          <td>${UI.escapeHtml((e.sintomas || []).join(", "))}</td>
          <td>${e.dolor ?? "-"}</td>
          <td>${e.hinchazon ?? "-"}</td>
          <td>${e.bristol ?? "-"}</td>
          <td>${e.sangre ? "Sí" : "No"}</td>
          <td>${UI.escapeHtml(e.comidas || "")}</td>
          <td>${UI.escapeHtml(e.notas || "")}</td>
        </tr>`
      )
      .join("");

    const weightRows = weight
      .slice(-20)
      .map((w) => `<tr><td>${UI.escapeHtml(w.fecha)}</td><td>${w.kg} kg</td></tr>`)
      .join("");

    return `
      <div class="print-report">
        <h1>Informe de seguimiento — Mi Equilibrio Crohn</h1>
        <p class="text-muted">Generado el ${new Date().toLocaleDateString("es-ES")} · Periodo: ${UI.escapeHtml(rangoLabel)}</p>
        <p class="text-muted">Este informe es un resumen de autorregistro de la persona usuaria, pensado para compartir con su equipo de Digestivo. No constituye un diagnóstico.</p>

        <h2>Datos generales</h2>
        <table>
          <tr><td>Edad</td><td>${profile.edad || "-"}</td></tr>
          <tr><td>Altura</td><td>${profile.altura || "-"} cm</td></tr>
          <tr><td>Diagnóstico</td><td>${UI.escapeHtml(profile.diagnostico || "-")}</td></tr>
          <tr><td>Tratamiento habitual</td><td>${UI.escapeHtml((profile.tratamiento || []).join(", "))}</td></tr>
        </table>

        <h2>Evolución del peso</h2>
        <table><thead><tr><th>Fecha</th><th>Peso</th></tr></thead><tbody>${weightRows || "<tr><td colspan=2>Sin registros</td></tr>"}</tbody></table>

        <h2>Analíticas registradas</h2>
        <table><thead><tr><th>Fecha</th><th>Calprotectina</th><th>PCR</th><th>Hierro</th><th>Ferritina</th><th>B12</th><th>Vit. D</th><th>Hemoglobina</th></tr></thead>
        <tbody>${labs.slice(-15).map((l) => `<tr><td>${UI.escapeHtml(l.fecha)}</td><td>${l.calprotectina ?? "-"}</td><td>${l.pcr ?? "-"}</td><td>${l.hierro ?? "-"}</td><td>${l.ferritina ?? "-"}</td><td>${l.b12 ?? "-"}</td><td>${l.vitaminaD ?? "-"}</td><td>${l.hemoglobina ?? "-"}</td></tr>`).join("") || "<tr><td colspan=7>Sin analíticas registradas</td></tr>"}</tbody></table>

        <h2>Próximas citas</h2>
        <table><thead><tr><th>Fecha</th><th>Motivo</th></tr></thead><tbody>${appointments.map((a) => `<tr><td>${UI.escapeHtml(a.fecha)}</td><td>${UI.escapeHtml(a.motivo || "")}</td></tr>`).join("") || "<tr><td colspan=2>Sin citas registradas</td></tr>"}</tbody></table>

        <h2>Entradas del diario digestivo</h2>
        <table>
          <thead><tr><th>Fecha</th><th>Síntomas</th><th>Dolor (0-10)</th><th>Hinchazón (0-10)</th><th>Bristol</th><th>Sangre</th><th>Comidas</th><th>Notas</th></tr></thead>
          <tbody>${rows || "<tr><td colspan=8>Sin registros en este periodo</td></tr>"}</tbody>
        </table>
      </div>
    `;
  }

  function exportReport(data) {
    const container = document.createElement("div");
    container.id = "printReportContainer";
    container.innerHTML = buildReportHtml(data);
    document.body.appendChild(container);
    const cleanup = () => container.remove();
    window.addEventListener("afterprint", cleanup, { once: true });
    setTimeout(() => window.print(), 100);
  }

  return { exportReport };
})();

window.PdfExport = PdfExport;
