/* Lógica del catálogo: funciones puras + render. Funciona en navegador y en Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.Products = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var PRODUCTS = [
    { id: 1, name: 'Laptop Pro 14', price: 1299.99, category: 'Tecnología', stock: 12, emoji: '💻', description: 'Portátil ligero de 14 pulgadas para trabajo y diseño.' },
    { id: 2, name: 'Auriculares Noise Cancelling', price: 249.5, category: 'Tecnología', stock: 30, emoji: '🎧', description: 'Cancelación activa de ruido y 30 h de batería.' },
    { id: 3, name: 'Mesa de escritorio Oak', price: 389, category: 'Hogar', stock: 8, emoji: '🪑', description: 'Roble natural con bandeja de cables integrada.' },
    { id: 4, name: 'Lámpara de pie LED', price: 89.9, category: 'Hogar', stock: 25, emoji: '💡', description: 'Luz cálida regulable con brazo articulado.' },
    { id: 5, name: 'Mochila Urbana 20L', price: 74.95, category: 'Accesorios', stock: 40, emoji: '🎒', description: 'Compartimento acolchado para portátil y bolsillo antifurto.' },
    { id: 6, name: 'Reloj Inteligente Fit', price: 199, category: 'Accesorios', stock: 18, emoji: '⌚', description: 'Monitor de actividad, sueño y notificaciones.' },
    { id: 7, name: 'Teclado Mecánico Compact', price: 119.99, category: 'Tecnología', stock: 15, emoji: '⌨️', description: 'Switches mecánicos, diseño de 65% y luces RGB.' },
    { id: 8, name: 'Set de especias Gourmet', price: 34.5, category: 'Alimentación', stock: 60, emoji: '🧂', description: 'Ocho especias seleccionadas en frascos de cristal.' }
  ];

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (char) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char];
    });
  }

  function formatPrice(amount) {
    var number = Number(amount);
    if (!Number.isFinite(number)) return '$0.00';

    var parts = Math.abs(number).toFixed(2).split('.');
    var integer = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (number < 0 ? '-$' : '$') + integer + '.' + parts[1];
  }

  function searchProducts(products, query) {
    var term = String(query == null ? '' : query).trim().toLowerCase();
    if (!term) return products.slice();

    return products.filter(function (product) {
      return [product.name, product.category, product.description]
        .join(' ')
        .toLowerCase()
        .includes(term);
    });
  }

  function filterByCategory(products, category) {
    if (!category || category === 'all') return products.slice();
    return products.filter(function (product) {
      return product.category === category;
    });
  }

  function sortProducts(products, sortBy) {
    var copy = products.slice();

    switch (sortBy) {
      case 'name':
        return copy.sort(function (a, b) { return a.name.localeCompare(b.name, 'es'); });
      case 'price-asc':
        return copy.sort(function (a, b) { return a.price - b.price; });
      case 'price-desc':
        return copy.sort(function (a, b) { return b.price - a.price; });
      default:
        return copy;
    }
  }

  function paginate(products, page, pageSize) {
    var size = Number(pageSize) > 0 ? Math.floor(Number(pageSize)) : 24;
    var totalPages = Math.max(1, Math.ceil(products.length / size));
    var current = Math.min(Math.max(1, Number(page) || 1), totalPages);
    var start = (current - 1) * size;

    return {
      items: products.slice(start, start + size),
      page: current,
      pageSize: size,
      totalPages: totalPages,
      total: products.length,
      start: start,
      end: Math.min(start + size, products.length)
    };
  }

  function getCategories(products) {
    return Array.from(new Set(products.map(function (product) {
      return product.category;
    }))).sort(function (a, b) { return a.localeCompare(b, 'es'); });
  }

  function renderProductCard(product) {
    return [
      '<article class="card" data-id="', escapeHtml(product.id), '">',
      '<div class="card-emoji">', escapeHtml(product.emoji), '</div>',
      '<h2>', escapeHtml(product.name), '</h2>',
      '<p class="card-description">', escapeHtml(product.description), '</p>',
      '<div class="card-footer">',
      '<span class="price">', formatPrice(product.price), '</span>',
      '<span class="badge">', escapeHtml(product.category), '</span>',
      '</div>',
      '<p class="stock">Stock: ', escapeHtml(product.stock), ' uds.</p>',
      '<button type="button" class="add-to-cart-btn" data-id="', escapeHtml(product.id), '">Agregar al carrito</button>',
      '</article>'
    ].join('');
  }

  function renderProductList(products) {
    if (!products.length) {
      return '<p class="empty">No se encontraron productos con esos filtros.</p>';
    }
    return products.map(renderProductCard).join('');
  }

  return {
    PRODUCTS: PRODUCTS,
    escapeHtml: escapeHtml,
    formatPrice: formatPrice,
    searchProducts: searchProducts,
    filterByCategory: filterByCategory,
    sortProducts: sortProducts,
    paginate: paginate,
    getCategories: getCategories,
    renderProductCard: renderProductCard,
    renderProductList: renderProductList
  };
});
