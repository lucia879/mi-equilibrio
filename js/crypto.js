// Primitivas de cifrado real (Web Crypto API nativa del navegador: nada
// propio ni inventado). Se usan dos piezas estándar:
//   - AES-GCM 256 bits para cifrar datos.
//   - PBKDF2 (contraseña) o HKDF (salida PRF de Face ID/WebAuthn) para
//     derivar una clave de cifrado a partir de un secreto.
// Este módulo no sabe nada de IndexedDB ni de la app: solo ofrece
// funciones criptográficas puras, para poder auditarlas por separado.
const CryptoEngine = (() => {
  const subtle = window.crypto.subtle;

  function randomBytes(n) {
    return window.crypto.getRandomValues(new Uint8Array(n));
  }

  function bufToB64(buf) {
    const bytes = buf instanceof ArrayBuffer ? new Uint8Array(buf) : buf;
    let bin = "";
    bytes.forEach((b) => (bin += String.fromCharCode(b)));
    return btoa(bin);
  }

  function b64ToBuf(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }

  // 600.000 iteraciones: mínimo recomendado por OWASP (2023) para
  // PBKDF2-HMAC-SHA256. Los registros YA cifrados (claves, copias de
  // seguridad) guardan su propio número de iteraciones usado en su día y
  // siguen descifrándose con ese valor, nunca con esta constante — subir
  // este número nunca invalida nada ya cifrado.
  async function pbkdf2DeriveKey(password, saltBytes, iterations = 600000) {
    const enc = new TextEncoder();
    const baseKey = await subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveKey"]);
    return subtle.deriveKey(
      { name: "PBKDF2", salt: saltBytes, iterations, hash: "SHA-256" },
      baseKey,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"]
    );
  }

  async function hkdfDeriveKeyFromPrf(prfOutputBuf, saltBytes, infoStr) {
    const enc = new TextEncoder();
    const baseKey = await subtle.importKey("raw", prfOutputBuf, "HKDF", false, ["deriveKey"]);
    return subtle.deriveKey(
      { name: "HKDF", hash: "SHA-256", salt: saltBytes, info: enc.encode(infoStr) },
      baseKey,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"]
    );
  }

  async function generateDataKey() {
    // extractable: true solo para poder envolverla (wrap) una vez al crearla;
    // la copia que se usa en memoria durante el uso normal se reimporta como
    // no-extraíble (ver importOperationalKey).
    return subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
  }

  async function exportRawKey(key) {
    return subtle.exportKey("raw", key);
  }

  async function importOperationalKey(rawKeyBuf, extractable = true) {
    return subtle.importKey("raw", rawKeyBuf, { name: "AES-GCM" }, extractable, ["encrypt", "decrypt"]);
  }

  async function encryptBytes(key, plainBuf) {
    const iv = randomBytes(12);
    const ciphertext = await subtle.encrypt({ name: "AES-GCM", iv }, key, plainBuf);
    return { iv: bufToB64(iv), data: bufToB64(ciphertext) };
  }

  async function decryptBytes(key, ivB64, dataB64) {
    const iv = new Uint8Array(b64ToBuf(ivB64));
    return subtle.decrypt({ name: "AES-GCM", iv }, key, b64ToBuf(dataB64));
  }

  // --- Variante BINARIA de encryptBytes/decryptBytes, solo para blobs
  // grandes (fotos, documentos de analíticas, modelos de IA/OCR). Devuelve
  // iv y datos cifrados como bytes nativos (Uint8Array), no como texto
  // base64: IndexedDB admite bytes binarios de forma nativa, lo que evita
  // ~33% de inflado de tamaño frente a guardar una cadena base64. Los
  // registros normales (perfil, comidas, diario, ajustes...) SIGUEN usando
  // encryptBytes/encryptJSON de arriba, sin ningún cambio: son pequeños y
  // cambiar su formato no compensaría el riesgo de tocar el camino de
  // lectura/escritura de absolutamente todos los datos de la app.
  // decryptBytesBinary() admite ADEMÁS el formato antiguo en base64 (de
  // antes de este cambio), así que cualquier foto/documento/modelo ya
  // guardado sigue leyéndose exactamente igual que siempre.
  async function encryptBytesBinary(key, plainBuf) {
    const iv = randomBytes(12);
    const ciphertext = await subtle.encrypt({ name: "AES-GCM", iv }, key, plainBuf);
    return { iv, data: new Uint8Array(ciphertext) };
  }

  function toArrayBuffer(ivOrData) {
    if (typeof ivOrData === "string") return b64ToBuf(ivOrData); // formato antiguo
    if (ivOrData instanceof Uint8Array) return ivOrData.buffer.slice(ivOrData.byteOffset, ivOrData.byteOffset + ivOrData.byteLength);
    return ivOrData; // ya es un ArrayBuffer
  }

  async function decryptBytesBinary(key, ivRaw, dataRaw) {
    const iv = new Uint8Array(toArrayBuffer(ivRaw));
    return subtle.decrypt({ name: "AES-GCM", iv }, key, toArrayBuffer(dataRaw));
  }

  // Tamaño real en bytes, sea el dato un string base64 (formato antiguo) o
  // bytes binarios (formato nuevo) — para medir el almacenamiento usado.
  function binaryByteLength(ivOrData) {
    if (!ivOrData) return 0;
    if (typeof ivOrData === "string") return Math.floor((ivOrData.length * 3) / 4);
    return ivOrData.byteLength || 0;
  }

  async function encryptJSON(key, obj) {
    const enc = new TextEncoder();
    return encryptBytes(key, enc.encode(JSON.stringify(obj)));
  }

  async function decryptJSON(key, ivB64, dataB64) {
    const buf = await decryptBytes(key, ivB64, dataB64);
    return JSON.parse(new TextDecoder().decode(buf));
  }

  // --- Conversión data URL <-> bytes, para cifrar fotos (bytes binarios,
  // no JSON) con encryptBytes/decryptBytes. Pura manipulación de strings,
  // sin tocar el DOM.
  function dataUrlToBytes(dataUrl) {
    const match = /^data:([^;]+);base64,([\s\S]*)$/.exec(dataUrl || "");
    if (!match) throw new Error("No es un data URL base64 válido");
    return { mime: match[1], buf: b64ToBuf(match[2]) };
  }

  function bytesToDataUrl(buf, mime) {
    return `data:${mime};base64,${bufToB64(buf)}`;
  }

  // Hash de integridad (no es un secreto, solo verifica que el modelo de IA
  // descargado no esté corrupto al recargarlo desde el almacén cifrado).
  async function sha256Hex(buf) {
    const hashBuf = await subtle.digest("SHA-256", buf);
    return Array.from(new Uint8Array(hashBuf)).map((b) => b.toString(16).padStart(2, "0")).join("");
  }

  return {
    randomBytes,
    bufToB64,
    b64ToBuf,
    pbkdf2DeriveKey,
    hkdfDeriveKeyFromPrf,
    generateDataKey,
    exportRawKey,
    importOperationalKey,
    encryptBytes,
    decryptBytes,
    encryptBytesBinary,
    decryptBytesBinary,
    binaryByteLength,
    encryptJSON,
    decryptJSON,
    dataUrlToBytes,
    bytesToDataUrl,
    sha256Hex,
  };
})();

window.CryptoEngine = CryptoEngine;
