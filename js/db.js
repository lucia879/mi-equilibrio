// Capa IndexedDB genérica: solo abre la base de datos y da operaciones
// básicas get/put/delete/getAll sobre sus "object stores". No cifra nada
// aquí (eso lo hace auth.js/storage.js antes de guardar); este módulo solo
// persiste lo que se le da.
const Db = (() => {
  const DB_NAME = "mi-equilibrio-db";
  const DB_VERSION = 3; // v3: añade el object store "labDocs" (documentos de analíticas cifrados)
  let dbPromise = null;

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains("records")) db.createObjectStore("records", { keyPath: "key" });
        if (!db.objectStoreNames.contains("photos")) db.createObjectStore("photos", { keyPath: "id" });
        if (!db.objectStoreNames.contains("keys")) db.createObjectStore("keys", { keyPath: "id" });
        if (!db.objectStoreNames.contains("models")) db.createObjectStore("models", { keyPath: "id" });
        if (!db.objectStoreNames.contains("labDocs")) db.createObjectStore("labDocs", { keyPath: "id" });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }

  async function tx(storeName, mode) {
    const db = await open();
    return db.transaction(storeName, mode).objectStore(storeName);
  }

  function wrap(request) {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function get(storeName, id) {
    const store = await tx(storeName, "readonly");
    return wrap(store.get(id));
  }

  async function getAll(storeName) {
    const store = await tx(storeName, "readonly");
    return wrap(store.getAll());
  }

  async function put(storeName, value) {
    const store = await tx(storeName, "readwrite");
    return wrap(store.put(value));
  }

  async function del(storeName, id) {
    const store = await tx(storeName, "readwrite");
    return wrap(store.delete(id));
  }

  async function clear(storeName) {
    const store = await tx(storeName, "readwrite");
    return wrap(store.clear());
  }

  async function count(storeName) {
    const store = await tx(storeName, "readonly");
    return wrap(store.count());
  }

  async function estimateUsage() {
    if (navigator.storage && navigator.storage.estimate) {
      try {
        return await navigator.storage.estimate(); // { usage, quota } en bytes, aproximado por el propio navegador
      } catch (e) {
        return null;
      }
    }
    return null;
  }

  // Pide almacenamiento "persistente" al navegador (en iOS/Safari, ayuda a
  // que el sistema no borre los datos de este origen bajo presión de
  // espacio, aunque no lo garantiza: por eso el resultado se muestra tal
  // cual a la usuaria, nunca como una promesa absoluta — igual de
  // importante seguir haciendo copias de seguridad externas). Es un
  // conocido límite honesto, no un error: ningún navegador ofrece una
  // garantía al 100% de retención indefinida controlada solo por JavaScript.
  async function requestPersistentStorage() {
    if (!navigator.storage || !navigator.storage.persist) return { soportado: false, concedido: false };
    try {
      const yaPersistente = navigator.storage.persisted ? await navigator.storage.persisted() : false;
      if (yaPersistente) return { soportado: true, concedido: true };
      const concedido = await navigator.storage.persist();
      return { soportado: true, concedido };
    } catch (e) {
      return { soportado: true, concedido: false, error: e.message };
    }
  }

  async function isStoragePersisted() {
    if (!navigator.storage || !navigator.storage.persisted) return null; // null = el navegador no informa de esto
    try {
      return await navigator.storage.persisted();
    } catch (e) {
      return null;
    }
  }

  return { open, get, getAll, put, delete: del, clear, count, estimateUsage, requestPersistentStorage, isStoragePersisted };
})();

window.Db = Db;
