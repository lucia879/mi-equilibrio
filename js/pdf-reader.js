// Lectura de PDF en el dispositivo (solo para poder aplicarles el OCR de
// analíticas, js/ocr.js): renderiza la primera página de un PDF a una
// imagen, usando pdf.js de Mozilla vendorizado localmente (sin CDN, sin
// subir el archivo a ningún sitio). No confundir con js/pdf.js, que hace
// justo lo contrario (generar un PDF de informe para exportar).
const PdfReader = (() => {
  const PDFJS_URL = "./vendor/pdfjs/pdf.min.mjs"; // relativo a este archivo (js/pdf-reader.js), vía import()
  // pdf.js crea su Worker con esta ruta resuelta contra la página (document.baseURI),
  // no contra este archivo, así que aquí sí hace falta el prefijo "js/" completo.
  const WORKER_URL = "js/vendor/pdfjs/pdf.worker.min.mjs";

  let pdfjsModule = null;

  async function ensurePdfjs() {
    if (pdfjsModule) return pdfjsModule;
    const mod = await import(PDFJS_URL);
    mod.GlobalWorkerOptions.workerSrc = WORKER_URL;
    pdfjsModule = mod;
    return mod;
  }

  // file: objeto File de un <input type="file">. Devuelve un dataURL PNG
  // de la primera página (a una resolución razonable para OCR) y el
  // número total de páginas del PDF, para poder avisar si el documento
  // tiene más de una: el OCR de esta app SOLO lee la primera (ver
  // LIMITACIONES.md).
  async function renderFirstPageToDataUrl(file, { scale = 2 } = {}) {
    const mod = await ensurePdfjs();
    const buf = await file.arrayBuffer();
    // La limpieza se hace con loadingTask.destroy(), NO con pdf.destroy()
    // (el objeto que devuelve "pdf.js" al resolver .promise no tiene ese
    // método en esta versión vendorizada; llamarlo ahí lanzaba un error en
    // CADA PDF, real, descubierto al añadir aquí la comprobación de
    // numPages — bug previo a este cambio, no introducido por él).
    const loadingTask = mod.getDocument({ data: new Uint8Array(buf) });
    const pdf = await loadingTask.promise;
    const numPages = pdf.numPages;
    const page = await pdf.getPage(1);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext("2d");
    await page.render({ canvasContext: ctx, viewport }).promise;
    const dataUrl = canvas.toDataURL("image/png");
    await loadingTask.destroy();
    return { dataUrl, numPages };
  }

  return { renderFirstPageToDataUrl };
})();

window.PdfReader = PdfReader;
