// Utilidades de interfaz compartidas por las vistas.
const UI = (() => {
  function escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showToast(msg, ms = 2200) {
    let toast = document.getElementById("toast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "toast";
      toast.className = "toast";
      document.body.appendChild(toast);
    }
    toast.textContent = msg;
    toast.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => toast.classList.remove("show"), ms);
  }

  function openModal(innerHtml, { onMount, onClose } = {}) {
    closeModal();
    const overlay = document.createElement("div");
    overlay.className = "modal-overlay";
    overlay.id = "modalOverlay";
    overlay.innerHTML = `<div class="modal-sheet" id="modalSheet"><div class="modal-handle"></div>${innerHtml}</div>`;
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) closeModal();
    });
    document.body.appendChild(overlay);
    if (onMount) onMount(overlay);
    if (window.Photos) Photos.hydrate(overlay);
    overlay._onClose = onClose;
    return overlay;
  }

  function closeModal() {
    const overlay = document.getElementById("modalOverlay");
    if (overlay) {
      if (overlay._onClose) overlay._onClose();
      overlay.remove();
    }
  }

  const DAYS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

  function formatDateLong(iso) {
    const d = new Date(iso + "T00:00:00");
    return `${DAYS[d.getDay()]}, ${d.getDate()} de ${MONTHS[d.getMonth()]}`;
  }

  function formatDateShort(iso) {
    const d = new Date(iso + "T00:00:00");
    return `${d.getDate()}/${d.getMonth() + 1}`;
  }

  // Estado del día -> color semáforo
  function statusFromCheckin(checkin) {
    if (!checkin) return "yellow";
    const estado = checkin.estado;
    if (estado === "brote_confirmado") return "red";
    if (estado === "posible_brote") return "orange";
    if (estado === "dolor" || estado === "diarrea") return "orange";
    if (estado === "hinchazon" || estado === "cansancio") return "yellow";
    if (estado === "bien") return "green";
    return "yellow";
  }

  function statusLabel(color) {
    return { green: "Todo en orden", yellow: "Algunas molestias", orange: "Atención", red: "Posible brote" }[color] || "";
  }

  function el(html) {
    const t = document.createElement("template");
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  }

  function debounce(fn, wait = 300) {
    let t;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), wait);
    };
  }

  function clamp(n, min, max) {
    return Math.max(min, Math.min(max, n));
  }

  function fileToCompressedDataUrl(file, maxDim = 480, quality = 0.7) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => {
        const img = new Image();
        img.onerror = reject;
        img.onload = () => {
          let { width, height } = img;
          if (width > height && width > maxDim) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else if (height > maxDim) {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          canvas.getContext("2d").drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL("image/jpeg", quality));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  // Miniatura adaptativa: reduce calidad/tamaño en varios intentos hasta
  // acercarse al rango objetivo (por defecto 20-50 KB), para que las fotos
  // de comida no infructífero el almacenamiento del dispositivo. No
  // garantiza el mínimo (una foto muy simple puede pesar menos), solo
  // evita superar el máximo. El re-encode en canvas también descarta, como
  // efecto colateral, cualquier metadato EXIF/GPS del original.
  function renderThumbnailFromImage(img, { targetMaxBytes = 30 * 1024, startDim = 640, minDim = 240 } = {}) {
    const render = (dim, quality) => {
      let { width, height } = img;
      if (width > height && width > dim) { height = Math.round((height * dim) / width); width = dim; }
      else if (height > dim) { width = Math.round((width * dim) / height); height = dim; }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      canvas.getContext("2d").drawImage(img, 0, 0, width, height);
      return canvas.toDataURL("image/jpeg", quality);
    };
    let dim = startDim;
    let quality = 0.72;
    let dataUrl = render(dim, quality);
    let bytes = Math.floor((dataUrl.length * 3) / 4);
    let attempts = 0;
    while (bytes > targetMaxBytes && attempts < 7) {
      if (quality > 0.35) quality -= 0.12;
      else dim = Math.max(minDim, Math.round(dim * 0.82));
      dataUrl = render(dim, quality);
      bytes = Math.floor((dataUrl.length * 3) / 4);
      attempts++;
    }
    return dataUrl;
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => resolve(img);
      img.src = src;
    });
  }

  function fileToThumbnail(file, opts = {}) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => loadImage(reader.result).then((img) => resolve(renderThumbnailFromImage(img, opts)), reject);
      reader.readAsDataURL(file);
    });
  }

  // Carga un <input type="file"> como Image SIN comprimir (resolución
  // original): se usa para que el reconocimiento de alimentos analice la
  // foto antes de reducirla a la miniatura que se guarda, con más detalle
  // disponible para acertar.
  function fileToImage(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => loadImage(reader.result).then(resolve, reject);
      reader.readAsDataURL(file);
    });
  }

  // Igual que fileToThumbnail pero partiendo de un dataURL ya en memoria
  // (usado para recomprimir fotos ya guardadas, sin pasar por un <input>).
  async function dataUrlToThumbnail(dataUrl, opts = {}) {
    const img = await loadImage(dataUrl);
    return renderThumbnailFromImage(img, opts);
  }

  // Hash perceptivo (dHash de 8x8 en luminancia, 64 bits) + una firma de
  // color de baja resolución, para detectar fotos duplicadas o casi
  // idénticas sin comparar el contenido byte a byte. El dHash por sí solo
  // es ciego al color (dos fotos con el mismo encuadre pero distinto tono
  // podrían compartir hash de luminancia); por eso se exige también que el
  // color medio sea parecido antes de considerarlas duplicadas. Nada de
  // esto es reversible a la imagen original: no expone nada sensible.
  async function computeDHash(dataUrl) {
    const img = await loadImage(dataUrl);
    const w = 9, h = 8;
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, w, h);
    const { data } = ctx.getImageData(0, 0, w, h);
    const gray = [];
    let rSum = 0, gSum = 0, bSum = 0, n = 0;
    for (let i = 0; i < data.length; i += 4) {
      gray.push(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
      rSum += data[i]; gSum += data[i + 1]; bSum += data[i + 2]; n++;
    }
    let hash = "";
    for (let row = 0; row < h; row++) {
      for (let col = 0; col < w - 1; col++) {
        hash += gray[row * w + col] > gray[row * w + col + 1] ? "1" : "0";
      }
    }
    return { hash, avgColor: [rSum / n, gSum / n, bSum / n] };
  }

  function hammingDistance(a, b) {
    let d = 0;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) d++;
    return d;
  }

  function colorDistance(a, b) {
    return Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);
  }

  return { escapeHtml, showToast, openModal, closeModal, formatDateLong, formatDateShort, statusFromCheckin, statusLabel, el, debounce, clamp, fileToCompressedDataUrl, fileToThumbnail, fileToImage, dataUrlToThumbnail, computeDHash, hammingDistance, colorDistance };
})();

window.UI = UI;
