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

  // --- Retraso progresivo tras intentos fallidos con la contraseña ---
  // Solo afecta al desbloqueo POR CONTRASEÑA: Face ID/WebAuthn ya depende
  // de la propia protección biométrica del sistema operativo, no de un
  // valor que se pueda probar por fuerza bruta aquí. Guardado en claro en
  // localStorage a propósito (no es información de salud, solo un
  // contador de seguridad) porque tiene que poder consultarse ANTES de
  // desbloquear, cuando todavía no existe ninguna clave con la que cifrar
  // nada. El máximo son 60s de espera entre intentos: un bloqueo sin
  // límite, en una app sin "recuperar contraseña por email/servidor",
  // equivaldría a dejar a la propia usuaria sin acceso a sus datos por un
  // despiste, que es justo lo que esta auditoría pide evitar.
  const ATTEMPTS_KEY = "mieq_intentosFallidos";
  const LOCKOUT_UNTIL_KEY = "mieq_bloqueadoHasta";
  const BACKOFF_SCHEDULE_MS = [0, 0, 0, 5000, 15000, 30000, 60000];

  function getFailedAttempts() {
    return parseInt(localStorage.getItem(ATTEMPTS_KEY) || "0", 10) || 0;
  }
  function getLockoutRemainingMs() {
    const until = parseInt(localStorage.getItem(LOCKOUT_UNTIL_KEY) || "0", 10) || 0;
    return Math.max(0, until - Date.now());
  }
  function registerFailedPasswordAttempt() {
    const attempts = getFailedAttempts() + 1;
    try {
      localStorage.setItem(ATTEMPTS_KEY, String(attempts));
      const delay = BACKOFF_SCHEDULE_MS[Math.min(attempts - 1, BACKOFF_SCHEDULE_MS.length - 1)];
      if (delay > 0) localStorage.setItem(LOCKOUT_UNTIL_KEY, String(Date.now() + delay));
    } catch (e) { /* localStorage no disponible: el retraso no se aplica, pero el desbloqueo sigue siendo correcto */ }
  }
  function clearFailedPasswordAttempts() {
    try {
      localStorage.removeItem(ATTEMPTS_KEY);
      localStorage.removeItem(LOCKOUT_UNTIL_KEY);
    } catch (e) { /* no crítico */ }
  }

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
    const remainingMs = getLockoutRemainingMs();
    if (remainingMs > 0) {
      throw new Error(`Demasiados intentos seguidos. Espera ${Math.ceil(remainingMs / 1000)} segundos y vuelve a intentarlo.`);
    }
    const rec = await getKeyRecord("password");
    if (!rec) throw new Error("No hay contraseña de respaldo configurada todavía.");
    const salt = new Uint8Array(CryptoEngine.b64ToBuf(rec.salt));
    const recIterations = rec.iterations || 210000;
    const kek = await CryptoEngine.pbkdf2DeriveKey(password, salt, recIterations);
    let rawDek;
    try {
      rawDek = await CryptoEngine.decryptBytes(kek, rec.iv, rec.data);
    } catch (e) {
      registerFailedPasswordAttempt(); // contraseña incorrecta: el descifrado AES-GCM falla si la clave no es la correcta
      return false;
    }
    clearFailedPasswordAttempts();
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

  // Comprueba una contraseña sin tocar el estado global (no toca dekKey):
  // sirve para volver a pedir la contraseña actual antes de una acción
  // sensible (cambiarla), sin necesidad de bloquear/desbloquear la app.
  async function verifyPassword(password) {
    const rec = await getKeyRecord("password");
    if (!rec) return false;
    const salt = new Uint8Array(CryptoEngine.b64ToBuf(rec.salt));
    const kek = await CryptoEngine.pbkdf2DeriveKey(password, salt, rec.iterations || 210000);
    try {
      await CryptoEngine.decryptBytes(kek, rec.iv, rec.data);
      return true;
    } catch (e) {
      return false; // el descifrado AES-GCM falla si la contraseña no es la correcta
    }
  }

  // Re-envuelve la clave de datos actual bajo una contraseña nueva.
  // Antes bastaba con que la app estuviera desbloqueada (por ejemplo por
  // Face ID, o porque alguien la encontró desbloqueada sobre la mesa) para
  // poder cambiar la contraseña de respaldo sin saber la anterior — fallo
  // real señalado por una auditoría externa (dic. 2026): la propia interfaz
  // pedía la contraseña actual, pero el código nunca la comprobaba. Ahora
  // es obligatoria y se verifica de verdad contra el registro guardado
  // (igual que un desbloqueo normal, pero sin tocar dekKey ni la sesión).
  async function setNewPassword(newPassword, currentPassword) {
    requireUnlocked();
    if (!currentPassword) throw new Error("Introduce tu contraseña actual para poder cambiarla.");
    const ok = await verifyPassword(currentPassword);
    if (!ok) throw new Error("La contraseña actual no es correcta.");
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

  // Antes borraba la clave y la caché en memoria de forma inmediata y
  // síncrona, sin esperar a que las escrituras pendientes (Store.persistAsync,
  // en segundo plano) hubieran terminado de verdad de guardarse en
  // IndexedDB — si una de esas escrituras aún no había terminado, el dato
  // podía desaparecer (quedaba solo en la caché en memoria, que se borraba
  // aquí mismo). Confirmado como fallo real por una auditoría externa
  // (dic. 2026). Ahora espera (con un límite de tiempo, para no bloquear el
  // bloqueo indefinidamente si algo se queda colgado) a que terminen antes
  // de borrar la clave y la caché.
  async function lock() {
    if (lockTimer) clearTimeout(lockTimer);
    if (window.Store && Store.flushPending) {
      try { await Store.flushPending(); } catch (e) { /* mejor esfuerzo: se bloquea igualmente */ }
    }
    dekKey = null;
    if (window.Store && Store.clearCache) Store.clearCache();
    if (window.Photos && Photos.clearCache) Photos.clearCache();
    if (onLockCallback) onLockCallback();
  }

  async function wipeEverything() {
    // Espera las escrituras pendientes ANTES de borrar: si no, una escritura
    // en curso podría terminar justo después del borrado y "resucitar" un
    // registro que se acababa de eliminar.
    if (window.Store && Store.flushPending) {
      try { await Store.flushPending(); } catch (e) { /* mejor esfuerzo */ }
    }
    dekKey = null;
    await Db.clear("keys");
    await Db.clear("records");
    await Db.clear("photos");
    await Db.clear("labDocs");
    await Db.clear("models");
    clearFailedPasswordAttempts(); // el contador/espera de intentos fallidos no debe sobrevivir a un borrado integral
    if (window.Store && Store.clearCache) Store.clearCache();
    if (window.Photos && Photos.clearCache) Photos.clearCache();
  }

  return {
    isUnlocked, isSetUp, isFaceIdEnrolled, faceIdAvailable,
    setupPassword, unlockWithPassword, setNewPassword, verifyPassword,
    enrollFaceId, unlockWithFaceId, disableFaceId,
    encryptRecord, decryptRecord, encryptBytesRaw, decryptBytesRaw,
    setAutoLockMinutes, getAutoLockMinutes, scheduleAutoLock,
    onLock, lock, wipeEverything,
  };
})();

window.Auth = Auth;
