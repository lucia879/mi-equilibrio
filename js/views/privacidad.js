// Vista "Bloqueo, Face ID y copias de seguridad": todo lo relacionado con
// el cifrado de los datos, no con la seguridad médica (eso es
// js/views/seguridad.js, que es sobre síntomas de alarma).
const ViewPrivacidad = (() => {
  function render(container) {
    container.innerHTML = `
      <button class="btn ghost small" id="backToPerfil" style="margin-bottom:10px;">← Volver a mi perfil</button>
      <div class="card">
        <h3>Cómo se protegen tus datos</h3>
        <p class="text-sm text-muted">Todos tus datos (perfil, comidas, diario, fotos, medicación...) se guardan cifrados en este dispositivo, nunca en texto plano y nunca en internet. Face ID es solo un atajo cómodo para desbloquear: tu contraseña de respaldo funciona siempre, aunque cambies de iPhone o Face ID deje de funcionar.</p>
      </div>

      <div class="card">
        <h3>Face ID / Touch ID</h3>
        <div id="faceIdStatus" class="text-sm text-muted">Comprobando...</div>
        <div class="row" style="margin-top:10px;">
          <button class="btn secondary" id="faceIdToggleBtn" disabled>…</button>
        </div>
      </div>

      <div class="card">
        <h3>Contraseña de respaldo</h3>
        <p class="text-sm text-muted">Esta contraseña SIEMPRE puede desbloquear la app, con o sin Face ID. Si la olvidas y también pierdes el acceso a Face ID, no hay forma de recuperar los datos: no existe ningún "recuperar contraseña" por tu email ni por ningún otro medio (no hay servidor que pueda hacerlo).</p>
        <div class="field"><label>Contraseña de respaldo actual</label><input type="password" id="curPass" placeholder="Obligatoria para cambiarla" /></div>
        <div class="field">
          <label>Contraseña nueva</label>
          <input type="password" id="newPass" />
          ${PasswordStrength.renderBarHTML()}
        </div>
        <div class="field"><label>Repite la contraseña nueva</label><input type="password" id="newPass2" /></div>
        <button class="btn secondary" id="changePassBtn">Cambiar contraseña de respaldo</button>
      </div>

      <div class="card">
        <h3>Bloqueo automático</h3>
        <div class="field"><label>Bloquear tras este tiempo sin usar la app</label>
          <select id="autoLockSel">
            ${[1, 2, 5, 10, 15, 30].map((m) => `<option value="${m}">${m} min</option>`).join("")}
          </select>
        </div>
        <p class="text-sm text-muted">La app también se bloquea siempre que la cierras o la mandas a segundo plano, no solo por inactividad.</p>
      </div>

      <div class="card">
        <h3>Copia de seguridad cifrada</h3>
        <p class="text-sm text-muted">El archivo exportado está cifrado con una contraseña que tú eliges aquí (puede ser igual o distinta a la de desbloqueo). Sin esa contraseña, el archivo es ilegible para cualquiera, incluido tú mismo si la olvidas.</p>
        <div id="backupStatusBox"></div>
        <div class="field">
          <label>Contraseña para esta copia de seguridad</label>
          <input type="password" id="backupPass" />
          ${PasswordStrength.renderBarHTML()}
        </div>
        <button class="btn secondary" id="exportBtn">⬇️ Exportar copia de seguridad cifrada (.json)</button>
        <div class="field" style="margin-top:14px;"><label>Restaurar desde un archivo</label>
          <input type="file" id="importFile" accept="application/json" />
        </div>
        <div class="field"><label>Contraseña de esa copia de seguridad</label><input type="password" id="restorePass" /></div>
        <button class="btn secondary" id="importBtn">⬆️ Restaurar copia de seguridad</button>
      </div>

      <div class="card">
        <h3>Privacidad de las consultas externas</h3>
        <p class="text-sm text-muted">Al escanear un código de barras, la app puede consultar la base de datos pública Open Food Facts. Esa consulta solo envía el número de código de barras, nada más: ningún síntoma, preferencia, foto ni dato personal viaja con ella. Aun así, es una conexión a internet que sale de tu dispositivo.</p>
        <label class="row" style="align-items:center; gap:8px;">
          <input type="checkbox" id="strictPrivacyChk" />
          <span class="text-sm">Modo privacidad estricta (recomendado): no consultar nunca a Open Food Facts, solo usar productos que ya tengas guardados o añadirlos a mano.</span>
        </label>
      </div>

      <div class="card">
        <h3>Almacenamiento</h3>
        <p class="text-sm text-muted">Desglose completo de cuánto ocupa cada tipo de dato en "Mi perfil" → Almacenamiento.</p>
        <button class="btn secondary" id="goStorageBtn">📊 Ver almacenamiento</button>
      </div>

      <div class="card">
        <h3 style="color: var(--danger);">Zona de riesgo</h3>
        <button class="btn danger" id="wipeBtn">🗑️ Borrar todos los datos de este dispositivo</button>
      </div>
    `;
    document.getElementById("backToPerfil").onclick = () => Router.navigate("perfil");
    document.getElementById("goStorageBtn").onclick = () => Router.navigate("perfil", "almacenamiento");
    renderFaceIdStatus();
    renderAutoLock();
    renderStrictPrivacy();
    renderBackupStatus();
    wireActions();
  }

  function renderBackupStatus() {
    const box = document.getElementById("backupStatusBox");
    const settings = Store.getSettings();
    const last = settings.ultimaCopiaSeguridad;
    if (!last) {
      box.innerHTML = `<div class="banner orange" style="margin:0 0 10px;">⏰ Todavía no has hecho ninguna copia de seguridad. Si pierdes el iPhone o lo borras, perderías todos tus datos.</div>`;
      return;
    }
    const dias = Math.floor((Date.now() - new Date(last).getTime()) / 86400000);
    const fecha = new Date(last).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" });
    if (dias >= 30) {
      box.innerHTML = `<div class="banner orange" style="margin:0 0 10px;">⏰ Tu última copia de seguridad es de hace ${dias} días (${fecha}). Te recomendamos hacer una nueva.</div>`;
    } else {
      box.innerHTML = `<p class="text-sm text-muted" style="margin-top:0;">✅ Última copia de seguridad: ${dias === 0 ? "hoy" : "hace " + (dias === 1 ? "1 día" : dias + " días")} (${fecha}).</p>`;
    }
  }

  function renderStrictPrivacy() {
    const chk = document.getElementById("strictPrivacyChk");
    const settings = Store.getSettings();
    chk.checked = settings.privacidadEstrictaOFF !== false;
    chk.onchange = () => {
      if (!chk.checked) {
        const ok = confirm(
          "Vas a permitir que la app consulte Open Food Facts al escanear un código de barras.\n\n" +
          "Solo se envía el número de código de barras. Nunca se envían síntomas, preferencias, historial médico, fotografías ni ningún otro dato personal.\n\n" +
          "¿Continuar?"
        );
        if (!ok) { chk.checked = true; return; }
      }
      Store.saveSettings({ privacidadEstrictaOFF: chk.checked });
      UI.showToast(chk.checked ? "Privacidad estricta activada" : "Privacidad estricta desactivada");
    };
  }

  async function renderFaceIdStatus() {
    const box = document.getElementById("faceIdStatus");
    const btn = document.getElementById("faceIdToggleBtn");
    const available = await Auth.faceIdAvailable();
    const enrolled = await Auth.isFaceIdEnrolled();
    if (!available) {
      box.textContent = "Este dispositivo/navegador no ofrece Face ID o Touch ID vía WebAuthn.";
      btn.textContent = "No disponible aquí";
      btn.disabled = true;
      return;
    }
    box.textContent = enrolled ? "Face ID está activado en este dispositivo." : "Face ID no está activado todavía.";
    btn.textContent = enrolled ? "Desactivar Face ID" : "Activar Face ID";
    btn.disabled = false;
    btn.onclick = async () => {
      btn.disabled = true;
      try {
        if (enrolled) {
          if (confirm("¿Desactivar Face ID? Seguirás pudiendo entrar con tu contraseña de respaldo.")) {
            await Auth.disableFaceId();
            UI.showToast("Face ID desactivado");
          }
        } else {
          await Auth.enrollFaceId();
          UI.showToast("Face ID activado");
        }
      } catch (e) {
        alert(e.message || "No se ha podido completar la operación.");
      }
      renderFaceIdStatus();
    };
  }

  function renderAutoLock() {
    const sel = document.getElementById("autoLockSel");
    const current = Auth.getAutoLockMinutes();
    sel.value = [1, 2, 5, 10, 15, 30].includes(current) ? String(current) : "5";
    sel.onchange = () => {
      Auth.setAutoLockMinutes(Number(sel.value));
      Store.saveSettings({ autoLockMinutos: Number(sel.value) });
      UI.showToast("Bloqueo automático actualizado");
    };
  }

  function wireActions() {
    const newPassEl = document.getElementById("newPass");
    const newPassStrength = newPassEl.closest(".field").querySelector(".pw-strength");
    newPassEl.addEventListener("input", () => PasswordStrength.updateBar(newPassStrength, newPassEl.value));
    const backupPassEl = document.getElementById("backupPass");
    const backupPassStrength = backupPassEl.closest(".field").querySelector(".pw-strength");
    backupPassEl.addEventListener("input", () => PasswordStrength.updateBar(backupPassStrength, backupPassEl.value));

    document.getElementById("changePassBtn").onclick = async () => {
      const curPass = document.getElementById("curPass").value;
      const p1 = document.getElementById("newPass").value;
      const p2 = document.getElementById("newPass2").value;
      if (!curPass) return UI.showToast("Introduce tu contraseña actual");
      if (p1.length < 8) return UI.showToast("La contraseña debe tener al menos 8 caracteres");
      if (p1 !== p2) return UI.showToast("Las dos contraseñas nuevas no coinciden");
      try {
        await Auth.setNewPassword(p1, curPass);
        document.getElementById("curPass").value = "";
        document.getElementById("newPass").value = "";
        document.getElementById("newPass2").value = "";
        UI.showToast("Contraseña de respaldo actualizada");
      } catch (e) {
        alert(e.message || "No se ha podido cambiar la contraseña.");
      }
    };

    document.getElementById("exportBtn").onclick = async () => {
      const pass = document.getElementById("backupPass").value;
      try {
        await Store.downloadEncryptedBackup(pass);
        UI.showToast("Copia de seguridad descargada");
        renderBackupStatus();
      } catch (e) {
        alert(e.message || "No se ha podido exportar la copia de seguridad.");
      }
    };

    document.getElementById("importBtn").onclick = () => {
      const file = document.getElementById("importFile").files[0];
      const pass = document.getElementById("restorePass").value;
      if (!file) return UI.showToast("Elige primero un archivo de copia de seguridad");
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const fileObj = JSON.parse(reader.result);
          const { resumen } = await Store.importEncryptedBackup(fileObj, pass);
          const fallos = resumen.registros.fallidos.length + resumen.fotos.fallidos.length + resumen.documentos.fallidos.length;
          if (fallos) {
            // No se presenta como un éxito si algo no se ha podido restaurar:
            // se dice exactamente qué sí y qué no (hallazgo de una auditoría
            // externa, dic. 2026: antes siempre se mostraba "restaurada" aunque
            // faltara algo).
            alert(
              `Restauración completada con avisos:\n` +
              `• Grupos de datos: ${resumen.registros.ok} recuperados, ${resumen.registros.fallidos.length} con error (${resumen.registros.fallidos.join(", ") || "-"}).\n` +
              `• Fotos: ${resumen.fotos.ok} recuperadas, ${resumen.fotos.fallidos.length} no se pudieron restaurar.\n` +
              `• Documentos: ${resumen.documentos.ok} recuperados, ${resumen.documentos.fallidos.length} no se pudieron restaurar.\n\n` +
              `Lo demás sí se ha recuperado correctamente. No se ha borrado nada de lo que ya tenías en este dispositivo antes de restaurar.`
            );
          } else {
            UI.showToast(`Copia de seguridad restaurada: ${resumen.registros.ok} grupo(s) de datos, ${resumen.fotos.ok} foto(s), ${resumen.documentos.ok} documento(s)`);
          }
          Router.navigate("dia");
        } catch (e) {
          alert(e.message || "No se ha podido restaurar la copia de seguridad.");
        }
      };
      reader.readAsText(file);
    };

    document.getElementById("wipeBtn").onclick = async () => {
      if (confirm("Esto borrará todos los datos guardados en este dispositivo (incluidas las claves de Face ID y la contraseña de respaldo). No se puede deshacer. ¿Continuar?")) {
        await Store.wipeAllData();
        location.reload();
      }
    };
  }

  return { render };
})();

window.ViewPrivacidad = ViewPrivacidad;
