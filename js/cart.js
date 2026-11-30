/* Lógica del carrito de compras: funciones puras + persistencia. Funciona en navegador y en Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.Cart = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var STORAGE_KEY = 'minitienda_cart';

  function loadCart() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function saveCart(items) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch (e) {
      /* ignorar si storage no está disponible */
    }
  }

  function addItem(cart, product) {
    var copy = cart.map(function (item) {
      return Object.assign({}, item);
    });
    var existing = copy.find(function (item) {
      return String(item.id) === String(product.id);
    });

    if (existing) {
      existing.quantity += 1;
    } else {
      copy.push({
        id: product.id,
        name: product.name,
        price: Number(product.price) || 0,
        emoji: product.emoji || '🛍️',
        quantity: 1
      });
    }
    return copy;
  }

  function updateQuantity(cart, productId, delta) {
    var next = [];
    cart.forEach(function (item) {
      if (String(item.id) === String(productId)) {
        var qty = item.quantity + delta;
        if (qty > 0) {
          next.push(Object.assign({}, item, { quantity: qty }));
        }
      } else {
        next.push(Object.assign({}, item));
      }
    });
    return next;
  }

  function removeItem(cart, productId) {
    return cart.filter(function (item) {
      return String(item.id) !== String(productId);
    });
  }

  function getCount(cart) {
    return cart.reduce(function (sum, item) {
      return sum + (item.quantity || 0);
    }, 0);
  }

  function getTotal(cart) {
    return cart.reduce(function (sum, item) {
      return sum + (Number(item.price) || 0) * (item.quantity || 0);
    }, 0);
  }

  function clearCart() {
    saveCart([]);
    return [];
  }

  return {
    loadCart: loadCart,
    saveCart: saveCart,
    addItem: addItem,
    updateQuantity: updateQuantity,
    removeItem: removeItem,
    getCount: getCount,
    getTotal: getTotal,
    clearCart: clearCart
  };
});
