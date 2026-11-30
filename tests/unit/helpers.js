/* Almacén localStorage falso, reutilizable en los tests. */
function createStorage() {
  var data = new Map();

  return {
    getItem: function (key) { return data.has(key) ? data.get(key) : null; },
    setItem: function (key, value) { data.set(key, String(value)); },
    removeItem: function (key) { data.delete(key); },
    clear: function () { data.clear(); },
    get size() { return data.size; }
  };
}

module.exports = { createStorage };
