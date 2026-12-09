// Gestión de bloqueo/desbloqueo de la app: Face ID (WebAuthn + extensión
// PRF) como atajo cómodo, y una contraseña de respaldo SIEMPRE disponible
// e independiente de Face ID/del dispositivo (si cambias de iPhone, pierdes
// el dispositivo o deja de funcionar Face ID, la contraseña sigue
// funcionando porque desbloquea su propia copia envuelta de la misma clave
// de datos; ninguno de los dos métodos es la clave en sí).
//
// Límite honesto (no se promete seguridad absoluta): mientras la app está
// desbloqueada, la clave de datos vive en memoria del navegador como
// cualquier clave de cifrado en uso. "Bloquear" borra esa referencia para
// que deje de estar disponible; no hay forma, desde JavaScript, de
// garantizar al 100% el borrado físico de esos bytes de la RAM.
const Auth = (() => {
  // Mínimo recomendado por OWASP (2023) para PBKDF2-HMAC-SHA256. Solo
  // afecta a NUEVAS contraseñas o migraciones; un registro ya guardado con
  // menos iteraciones sigue descifrándose con su propio valor guardado.
  const ITERATIONS_MIN = 600000;
  const RP_ID = location.hostname;
  const HKDF_INFO = "mi-equilibrio-kek-v1";
  // Sal fija para la extensión PRF (no es secreta: viaja en cada petición
  // WebAuthn). Solo sirve para que esta clave derivada no coincida con la
  // que derivaría cualquier otro uso futuro de PRF en el mismo dominio.
  const PRF_SALT = new TextEncoder().encode("mi-equilibrio-prf-salt-v1").slice(0, 32);

  let dekKey = null; // CryptoKey AES-GCM extraíble, solo en memoria, solo mientras está desbloqueada
  let autoLockMs = 5 * 60 * 1000;
  let lockTimer = null;
  let onLockCallback = null;
  let activityBound = false;

  const getKeyRecord = (id) => Db.get("keys", id);

  function isUnlocked() {
    return dekKey !== null;
  }
  async function isSetUp() {
    return !!(await getKeyRecord("password"));
  }
  async function isFaceIdEnrolled() {
    return !!(await getKeyRecord("faceid"));
  }
  async function faceIdAvailable() {
    if (!window.PublicKeyCredential || !PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable) return false;
    try {
      return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    } catch (e) {
      return false;
    }
  }

  function requireUnlocked() {
    if (!dekKey) throw new Error("La app está bloqueada: desbloquea primero.");
    return dekKey;
  }

  // --- Configuración inicial (contraseña de respaldo: obligatoria siempre) ---
  async function setupPassword(password) {
    dekKey = await CryptoEngine.generateDataKey(); // extraíble, se queda en memoria tal cual
    await wrapAndStore("password", password);
    scheduleAutoLock();
    return true;
  }

  async function unlockWithPassword(password) {
    const rec = await getKeyRecord("password");
    if (!rec) throw new Error("No hay contraseña de respaldo configurada todavía.");
    const salt = new Uint8Array(CryptoEngine.b64ToBuf(rec.salt));
    const recIterations = rec.iterations || 210000;
    const kek = await CryptoEngine.pbkdf2DeriveKey(password, salt, recIterations);
    let rawDek;
    try {
      rawDek = await CryptoEngine.decryptBytes(kek, rec.iv, rec.data);
    } catch (e) {
      return false; // contraseña incorrecta: el descifrado AES-GCM falla si la clave no es la correcta
    }
    dekKey = await CryptoEngine.importOperationalKey(rawDek, true);
    scheduleAutoLock();
    // Migración silenciosa: si la contraseña ya se ha comprobado correcta
    // y el registro guardado usa menos iteraciones que el mínimo actual,
    // se re-envuelve la misma clave de datos con el nuevo número de
    // iteraciones. No hay riesgo de pérdida: la clave ya está descifrada
    // en memoria (prueba de que la contraseña es correcta) antes de
    // volver a cifrarla; si algo falla aquí, el desbloqueo ya ha
    // funcionado igualmente y se reintentará en el próximo desbloqueo.
    if (recIterations < ITERATIONS_MIN) {
      try { await wrapAndStore("password", password); } catch (e) { /* se reintenta la próxima vez */ }
    }
    return true;
  }

  // Re-envuelve la clave de datos actual (ya en memoria, desbloqueada por
  // cualquier método) bajo una contraseña nueva. No hace falta repetir la
  // contraseña antigua: estar desbloqueada ya demuestra que se tiene acceso.
  async function setNewPassword(newPassword) {
    requireUnlocked();
    await wrapAndStore("password", newPassword);
    return true;
  }

  async function wrapAndStore(id, password) {
    const raw = await CryptoEngine.exportRawKey(dekKey);
    const salt = CryptoEngine.randomBytes(16);
    const iterations = ITERATIONS_MIN;
    const kek = await CryptoEngine.pbkdf2DeriveKey(password, salt, iterations);
    const wrapped = await CryptoEngine.encryptBytes(kek, raw);
    await Db.put("keys", { id, salt: CryptoEngine.bufToB64(salt), iterations, iv: wrapped.iv, data: wrapped.data });
  }

  // --- Face ID (WebAuthn + PRF) ---
  async function enrollFaceId(label = "Mi Equilibrio") {
    requireUnlocked();
    if (!(await faceIdAvailable())) throw new Error("Este dispositivo/navegador no ofrece Face ID / Touch ID vía WebAuthn.");
    const challenge = CryptoEngine.randomBytes(32);
    const userId = CryptoEngine.randomBytes(16);
    const cred = await navigator.credentials.create({
      publicKey: {
        rp: { id: RP_ID, name: "Mi Equilibrio" },
        user: { id: userId, name: label, displayName: label },
        challenge,
        pubKeyCredParams: [{ type: "public-key", alg: -7 }],
        authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "required" },
        extensions: { prf: {} },
        timeout: 60000,
      },
    });
    if (!cred) throw new Error("No se ha creado la credencial de Face ID.");
    const prfResult = await assertPrf(cred.rawId);
    if (!prfResult) {
      await deleteWebAuthnCredentialBestEffort();
      throw new Error("Tu Safari/iOS no ofrece la extensión PRF de WebAuthn en este dispositivo (necesaria para derivar la clave real desde Face ID). Face ID no se puede activar aquí todavía; sigue usando tu contraseña de respaldo.");
    }
    const hkdfSalt = CryptoEngine.randomBytes(16);
    const kek = await CryptoEngine.hkdfDeriveKeyFromPrf(prfResult, hkdfSalt, HKDF_INFO);
    const raw = await CryptoEngine.exportRawKey(dekKey);
    const wrapped = await CryptoEngine.encryptBytes(kek, raw);
    await Db.put("keys", {
      id: "faceid",
      credentialId: CryptoEngine.bufToB64(cred.rawId),
      hkdfSalt: CryptoEngine.bufToB64(hkdfSalt),
      iv: wrapped.iv,
      data: wrapped.data,
    });
    return true;
  }

  async function deleteWebAuthnCredentialBestEffort() {
    // El navegador no ofrece una API para borrar la credencial de la
    // plataforma desde JS; solo evitamos dejar un registro a medias en
    // nuestra propia base de datos. El usuario puede borrar la passkey
    // desde los ajustes de su iPhone si quiere limpiarla del todo.
  }

  async function assertPrf(credentialRawId) {
    const challenge = CryptoEngine.randomBytes(32);
    const assertion = await navigator.credentials.get({
      publicKey: {
        rpId: RP_ID,
        challenge,
        allowCredentials: [{ id: credentialRawId, type: "public-key" }],
        userVerification: "required",
        extensions: { prf: { eval: { first: PRF_SALT } } },
        timeout: 60000,
      },
    });
    const ext = assertion && assertion.getClientExtensionResults ? assertion.getClientExtensionResults() : null;
    if (!ext || !ext.prf || !ext.prf.results || !ext.prf.results.first) return null;
    return ext.prf.results.first;
  }

  async function unlockWithFaceId() {
    const rec = await getKeyRecord("faceid");
    if (!rec) throw new Error("Face ID no está activado todavía en este dispositivo.");
    const credentialRawId = CryptoEngine.b64ToBuf(rec.credentialId);
    const prfResult = await assertPrf(credentialRawId);
    if (!prfResult) return false;
    const hkdfSalt = new Uint8Array(CryptoEngine.b64ToBuf(rec.hkdfSalt));
    const kek = await CryptoEngine.hkdfDeriveKeyFromPrf(prfResult, hkdfSalt, HKDF_INFO);
    let rawDek;
    try {
      rawDek = await CryptoEngine.decryptBytes(kek, rec.iv, rec.data);
    } catch (e) {
      return false;
    }
    dekKey = await CryptoEngine.importOperationalKey(rawDek, true);
    scheduleAutoLock();
    return true;
  }

  async function disableFaceId() {
    await Db.delete("keys", "faceid");
  }

  // --- Cifrado de registros/fotos (usado por storage.js y el futuro módulo de fotos) ---
  async function encryptRecord(obj) {
    return CryptoEngine.encryptJSON(requireUnlocked(), obj);
  }
  async function decryptRecord(ivB64, dataB64) {
    return CryptoEngine.decryptJSON(requireUnlocked(), ivB64, dataB64);
  }
  async function encryptBytesRaw(buf) {
    return CryptoEngine.encryptBytesBinary(requireUnlocked(), buf);
  }
  async function decryptBytesRaw(ivRaw, dataRaw) {
    return CryptoEngine.decryptBytesBinary(requireUnlocked(), ivRaw, dataRaw);
  }

  // --- Bloqueo automático ---
  function setAutoLockMinutes(min) {
    autoLockMs = Math.max(1, Number(min) || 5) * 60 * 1000;
    scheduleAutoLock();
  }
  function getAutoLockMinutes() {
    return autoLockMs / 60000;
  }
  function scheduleAutoLock() {
    if (lockTimer) clearTimeout(lockTimer);
    if (!dekKey) return;
    lockTimer = setTimeout(lock, autoLockMs);
    bindActivityListeners();
  }
  function bindActivityListeners() {
    if (activityBound) return;
    activityBound = true;
    ["touchstart", "mousedown", "keydown", "scroll"].forEach((ev) =>
      window.addEventListener(ev, () => { if (dekKey) scheduleAutoLock(); }, { passive: true })
    );
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden" && dekKey) lock(); // bloquea también al pasar a 2º plano, no solo por inactividad
    });
  }

  function onLock(cb) {
    onLockCallback = cb;
  }

  function lock() {
    dekKey = null;
    if (lockTimer) clearTimeout(lockTimer);
    if (window.Store && Store.clearCache) Store.clearCache();
    if (window.Photos && Photos.clearCache) Photos.clearCache();
    if (onLockCallback) onLockCallback();
  }

  async function wipeEverything() {
    dekKey = null;
    await Db.clear("keys");
    await Db.clear("records");
    await Db.clear("photos");
    if (window.Store && Store.clearCache) Store.clearCache();
    if (window.Photos && Photos.clearCache) Photos.clearCache();
  }

  return {
    isUnlocked, isSetUp, isFaceIdEnrolled, faceIdAvailable,
    setupPassword, unlockWithPassword, setNewPassword,
    enrollFaceId, unlockWithFaceId, disableFaceId,
    encryptRecord, decryptRecord, encryptBytesRaw, decryptBytesRaw,
    setAutoLockMinutes, getAutoLockMinutes, scheduleAutoLock,
    onLock, lock, wipeEverything,
  };
})();

window.Auth = Auth;
