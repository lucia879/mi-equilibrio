// Pantalla de bloqueo: configuración inicial de la contraseña de respaldo
// (primera vez) y desbloqueo (Face ID o contraseña) en cada apertura o tras
// el bloqueo automático. Se dibuja en el overlay #lockScreen, fuera del
// sistema de rutas normal, para que funcione incluso antes de que el resto
// de la app esté inicializada.
const ViewLock = (() => {
  function el() {
    return document.getElementById("lockScreen");
  }

  function emergencyBanner() {
    // Accesible SIEMPRE, sin desbloquear: un síntoma de alarma no puede
    // depender de que recuerdes tu contraseña.
    return `
      <div class="banner red" style="margin-top:18px;">
        <div>
          <strong>¿Síntomas de alarma ahora mismo?</strong>
          <div class="text-sm">Sangrado abundante, fiebre alta, dolor muy intenso o deshidratación severa: no esperes a desbloquear la app.</div>
        </div>
      </div>
      <a class="btn danger" href="tel:112" style="margin-top:8px;">📞 Llamar al 112</a>
    `;
  }

  async function renderSetup() {
    el().innerHTML = `
      <div class="lock-card">
        <div class="lock-logo">🌿</div>
        <h2>Configura tu acceso</h2>
        <p class="text-sm text-muted">Antes de usar Mi Equilibrio, crea una contraseña de respaldo. Es la única forma de recuperar tus datos si cambias de iPhone o Face ID deja de funcionar: sin ella, nadie (ni siquiera nosotros) puede acceder a tus datos ni recuperar la contraseña.</p>
        <div class="field">
          <label>Contraseña de respaldo (mínimo 8 caracteres)</label>
          <input type="password" id="setupPass1" />
          ${PasswordStrength.renderBarHTML()}
        </div>
        <div class="field"><label>Repítela</label><input type="password" id="setupPass2" /></div>
        <button class="btn" id="setupBtn">Crear y continuar</button>
        <p class="text-sm text-muted" id="setupMsg"></p>
        ${emergencyBanner()}
      </div>
    `;
    const setupPass1El = document.getElementById("setupPass1");
    const strengthBox = setupPass1El.closest(".field").querySelector(".pw-strength");
    setupPass1El.addEventListener("input", () => PasswordStrength.updateBar(strengthBox, setupPass1El.value));
    document.getElementById("setupBtn").onclick = async () => {
      const p1 = document.getElementById("setupPass1").value;
      const p2 = document.getElementById("setupPass2").value;
      const msg = document.getElementById("setupMsg");
      if (p1.length < 8) { msg.textContent = "Usa al menos 8 caracteres."; return; }
      if (p1 !== p2) { msg.textContent = "Las dos contraseñas no coinciden."; return; }
      msg.textContent = "Creando...";
      await Auth.setupPassword(p1);
      await Store.hydrate();
      const { migrated, fallidas } = await Store.migrateLegacyLocalStorage();
      if (migrated) UI.showToast && setTimeout(() => UI.showToast(`Se han recuperado y cifrado ${migrated} grupos de datos de la versión anterior`), 400);
      if (fallidas && fallidas.length) UI.showToast && setTimeout(() => UI.showToast(`⚠️ No se pudieron migrar ${fallidas.length} grupo(s) de datos; se reintentará más adelante, no se han borrado`), 1200);
      onUnlocked();
    };
  }

  async function renderUnlock() {
    const faceIdOn = (await Auth.faceIdAvailable()) && (await Auth.isFaceIdEnrolled());
    el().innerHTML = `
      <div class="lock-card">
        <div class="lock-logo">🌿</div>
        <h2>Mi Equilibrio está bloqueado</h2>
        ${faceIdOn ? `<button class="btn" id="faceIdUnlockBtn">🔐 Desbloquear con Face ID</button>` : ""}
        <div class="field" style="margin-top:14px;"><label>${faceIdOn ? "O con tu contraseña de respaldo" : "Contraseña de respaldo"}</label><input type="password" id="unlockPass" /></div>
        <button class="btn secondary" id="unlockBtn">Desbloquear</button>
        <p class="text-sm text-muted" id="unlockMsg"></p>
        ${emergencyBanner()}
      </div>
    `;
    const msg = document.getElementById("unlockMsg");
    if (faceIdOn) {
      document.getElementById("faceIdUnlockBtn").onclick = async () => {
        msg.textContent = "";
        try {
          const ok = await Auth.unlockWithFaceId();
          if (!ok) { msg.textContent = "No se ha podido verificar con Face ID. Usa tu contraseña."; return; }
          await Store.hydrate();
          onUnlocked();
        } catch (e) {
          msg.textContent = e.message || "No se ha podido usar Face ID. Usa tu contraseña.";
        }
      };
      // Comodidad: lo intenta solo una vez al entrar, sin bucles.
      document.getElementById("faceIdUnlockBtn").click();
    }
    document.getElementById("unlockBtn").onclick = async () => {
      msg.textContent = "Comprobando...";
      try {
        const ok = await Auth.unlockWithPassword(document.getElementById("unlockPass").value);
        if (!ok) { msg.textContent = "Contraseña incorrecta."; return; }
        await Store.hydrate();
        onUnlocked();
      } catch (e) {
        // Retraso progresivo tras varios intentos fallidos (ver js/auth.js):
        // aquí llega como error, no como "false", para distinguirlo de una
        // contraseña simplemente incorrecta.
        msg.textContent = e.message || "No se ha podido desbloquear.";
      }
    };
  }

  function onUnlocked() {
    el().classList.add("hidden");
    if (window.onAppUnlocked) window.onAppUnlocked();
  }

  return { renderSetup, renderUnlock };
})();

window.ViewLock = ViewLock;
