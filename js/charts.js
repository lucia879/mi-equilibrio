// Gráficos simples en SVG, sin dependencias externas.
const Charts = (() => {
  function lineChart({ data, width = 320, height = 150, color = "var(--sage)", min = 0, max = 10, yLabels = true }) {
    if (!data.length) return `<div class="empty-state text-sm">Sin datos suficientes todavía.</div>`;
    const padL = yLabels ? 28 : 8;
    const padB = 22;
    const padT = 10;
    const w = width - padL - 10;
    const h = height - padB - padT;
    const stepX = data.length > 1 ? w / (data.length - 1) : 0;
    const scaleY = (v) => padT + h - ((UI.clamp(v, min, max) - min) / (max - min || 1)) * h;

    const points = data.map((d, i) => `${padL + i * stepX},${scaleY(d.value)}`).join(" ");
    const dots = data
      .map((d, i) => `<circle cx="${padL + i * stepX}" cy="${scaleY(d.value)}" r="3" fill="${color}"></circle>`)
      .join("");
    const labels = data
      .map((d, i) => {
        if (data.length > 10 && i % Math.ceil(data.length / 7) !== 0) return "";
        return `<text x="${padL + i * stepX}" y="${height - 4}" font-size="9" text-anchor="middle" fill="var(--text-muted)">${UI.escapeHtml(d.label)}</text>`;
      })
      .join("");
    const gridLines = [min, (min + max) / 2, max]
      .map((v) => {
        const y = scaleY(v);
        return `<line x1="${padL}" y1="${y}" x2="${width - 10}" y2="${y}" stroke="var(--border)" stroke-width="1" />
                ${yLabels ? `<text x="${padL - 6}" y="${y + 3}" font-size="9" text-anchor="end" fill="var(--text-muted)">${v}</text>` : ""}`;
      })
      .join("");

    return `<div class="chart-wrap"><svg viewBox="0 0 ${width} ${height}" width="100%" height="${height}">
      ${gridLines}
      <polyline points="${points}" fill="none" stroke="${color}" stroke-width="2.5" />
      ${dots}
      ${labels}
    </svg></div>`;
  }

  function barChart({ data, width = 320, height = 150, color = "var(--accent-2)", max }) {
    if (!data.length) return `<div class="empty-state text-sm">Sin datos suficientes todavía.</div>`;
    const padB = 22;
    const padT = 10;
    const m = max || Math.max(...data.map((d) => d.value), 1);
    const w = width - 20;
    const barW = (w / data.length) * 0.6;
    const gap = (w / data.length) * 0.4;
    const h = height - padB - padT;

    const bars = data
      .map((d, i) => {
        const x = 10 + i * (barW + gap) + gap / 2;
        const barH = (d.value / m) * h;
        const y = padT + h - barH;
        return `<rect x="${x}" y="${y}" width="${barW}" height="${Math.max(barH, 1)}" rx="4" fill="${color}"></rect>
                <text x="${x + barW / 2}" y="${height - 4}" font-size="9" text-anchor="middle" fill="var(--text-muted)">${UI.escapeHtml(d.label)}</text>`;
      })
      .join("");

    return `<div class="chart-wrap"><svg viewBox="0 0 ${width} ${height}" width="100%" height="${height}">${bars}</svg></div>`;
  }

  return { lineChart, barChart };
})();

window.Charts = Charts;
