(function (root) {
  "use strict";
  function read(storage, key, parse) {
    for (const candidate of [key, key + "-backup"]) {
      try {
        const raw = storage.getItem(candidate);
        if (!raw) continue;
        const value = parse(raw);
        if (value !== null && value !== undefined)
          return { value, recovered: candidate !== key };
      } catch {}
    }
    return null;
  }
  function write(storage, key, value, parse) {
    try {
      const previous = storage.getItem(key);
      if (previous) {
        try {
          if (parse(previous) != null)
            storage.setItem(key + "-backup", previous);
        } catch {}
      }
      storage.setItem(key, value);
      return true;
    } catch {
      return false;
    }
  }
  function clear(storage, key) {
    try {
      storage.removeItem(key);
      storage.removeItem(key + "-backup");
      return true;
    } catch {
      return false;
    }
  }
  const api = { read, write, clear };
  root.GridSafeStorage = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
