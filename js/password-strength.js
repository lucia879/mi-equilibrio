// Estimador local y simple de fortaleza de contraseña (ningún cálculo sale
// de esta función: no se registra, no se guarda y no se transmite nunca la
// contraseña ni el resultado a ningún sitio; es puramente una ayuda visual
// mientras se escribe). Prioriza la LONGITUD (una frase larga de varias
// palabras es más segura y más fácil de recordar que una contraseña corta
// con símbolos raros) por encima de exigir mayúsculas/símbolos, siguiendo la
// recomendación actual (NIST/OWASP) de preferir frases de contraseña largas.
const PasswordStrength = (() => {
  function estimate(password) {
    const pw = password || "";
    const len = pw.length;
    const varieties =
      (/[a-z]/.test(pw) ? 1 : 0) +
      (/[A-Z]/.test(pw) ? 1 : 0) +
      (/[0-9]/.test(pw) ? 1 : 0) +
      (/[^a-zA-Z0-9]/.test(pw) ? 1 : 0);
    const hasSpaces = /\s/.test(pw); // indicio de frase de varias palabras

    let score; // 0-4
    if (len === 0) score = 0;
    else if (len < 8) score = 1;
    else if (len < 12) score = hasSpaces || varieties >= 3 ? 2 : 1;
    else if (len < 16) score = 2;
    else if (len < 24) score = hasSpaces || varieties >= 2 ? 4 : 3;
    else score = 4;

    const labels = ["", "Muy débil", "Débil", "Aceptable", "Fuerte"];
    const colors = ["", "#b23b3b", "#b2792e", "#9c9140", "#3f7d4f"];
    let tip = "Usa al menos 8 caracteres.";
    if (len >= 8 && len < 16) tip = "Cuanto más larga, mejor: prueba una frase de varias palabras fácil de recordar para ti, pero difícil de adivinar para otros.";
    else if (len >= 16) tip = "Buena longitud. Guárdala en un lugar seguro fuera del móvil: sin ella (y sin tu copia de seguridad) nadie puede recuperar tus datos.";

    return { score, label: labels[score], color: colors[score], tip, len };
  }

  // Pequeña barra + etiqueta en HTML, para insertar bajo el campo de
  // contraseña. `targetId` es el id donde se escribe el resultado.
  function renderBarHTML() {
    return `
      <div class="pw-strength" style="margin-top:4px;">
        <div style="height:5px; border-radius:3px; background:var(--border); overflow:hidden;">
          <div class="pw-strength-fill" style="height:100%; width:0%; border-radius:3px; transition:width 0.15s, background-color 0.15s;"></div>
        </div>
        <p class="text-sm text-muted pw-strength-tip" style="margin:4px 0 0;"></p>
      </div>
    `;
  }

  function updateBar(containerEl, password) {
    if (!containerEl) return;
    const { score, color, tip } = estimate(password);
    const fill = containerEl.querySelector(".pw-strength-fill");
    const tipEl = containerEl.querySelector(".pw-strength-tip");
    if (fill) { fill.style.width = `${(score / 4) * 100}%`; fill.style.background = color || "var(--border)"; }
    if (tipEl) tipEl.textContent = password ? tip : "";
  }

  return { estimate, renderBarHTML, updateBar };
})();
