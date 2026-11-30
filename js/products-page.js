/* Conecta products.html con los módulos Auth y Products.
   Soporta ?dataset=100k para cargar el archivo generado con Faker y paginarlo. */
(function () {
  'use strict';

  document.addEventListener('DOMContentLoaded', function () {
    var session = Auth.getSession();
    if (!session) {
      window.location.replace('index.html');
      return;
    }

    document.getElementById('user-name').textContent = 'Hola, ' + session.user.name;

    var searchInput = document.getElementById('search-input');
    var categoryFilter = document.getElementById('category-filter');
    var sortSelect = document.getElementById('sort-select');
    var pageSizeSelect = document.getElementById('page-size');
    var grid = document.getElementById('product-grid');
    var resultCount = document.getElementById('result-count');
    var pageInfo = document.getElementById('page-info');
    var domCount = document.getElementById('dom-count');
    var prevButton = document.getElementById('prev-page');
    var nextButton = document.getElementById('next-page');
    var datasetInfo = document.getElementById('dataset-info');
    var demoNotice = document.getElementById('demo-notice');
    var isDemoUser = session.user.username === 'demo';

    if (isDemoUser && demoNotice) {
      demoNotice.hidden = false;
      demoNotice.textContent = 'Modo demo (solo lectura): el usuario demo no puede agregar productos al carrito.';
    }

    var cartBtn = document.getElementById('cart-btn');
    var cartCount = document.getElementById('cart-count');
    var cartOverlay = document.getElementById('cart-overlay');
    var cartDrawer = document.getElementById('cart-drawer');
    var closeCartBtn = document.getElementById('close-cart-btn');
    var cartItemsEl = document.getElementById('cart-items');
    var cartTotalEl = document.getElementById('cart-total');
    var cartFooterEl = document.getElementById('cart-footer');
    var checkoutBtn = document.getElementById('checkout-btn');
    var confirmationEl = document.getElementById('checkout-confirmation');
    var confirmationDetails = document.getElementById('confirmation-details');
    var continueShoppingBtn = document.getElementById('continue-shopping-btn');

    var cart = Cart.loadCart();

    function renderCart() {
      cartCount.textContent = String(Cart.getCount(cart));
      cartTotalEl.textContent = Products.formatPrice(Cart.getTotal(cart));
      checkoutBtn.disabled = cart.length === 0;

      if (!cart.length) {
        cartItemsEl.innerHTML = '<p class="cart-empty">Tu carrito está vacío. Agrega productos del catálogo.</p>';
        return;
      }

      cartItemsEl.innerHTML = cart.map(function (item) {
        return [
          '<div class="cart-item" data-id="', Products.escapeHtml(item.id), '">',
          '<div class="cart-item-info">',
          '<span class="cart-item-emoji">', Products.escapeHtml(item.emoji), '</span>',
          '<div>',
          '<p class="cart-item-name">', Products.escapeHtml(item.name), '</p>',
          '<p class="cart-item-price">', Products.formatPrice(item.price), ' c/u</p>',
          '</div>',
          '</div>',
          '<div class="cart-item-actions">',
          '<button type="button" class="qty-btn" data-action="dec" data-id="', Products.escapeHtml(item.id), '" aria-label="Disminuir cantidad">−</button>',
          '<span class="qty-value">', Products.escapeHtml(item.quantity), '</span>',
          '<button type="button" class="qty-btn" data-action="inc" data-id="', Products.escapeHtml(item.id), '" aria-label="Aumentar cantidad">+</button>',
          '</div>',
          '</div>'
        ].join('');
      }).join('');
    }

    function openCart() {
      confirmationEl.hidden = true;
      cartItemsEl.hidden = false;
      cartFooterEl.hidden = false;
      renderCart();
      cartOverlay.hidden = false;
      cartDrawer.hidden = false;
    }

    function closeCart() {
      cartOverlay.hidden = true;
      cartDrawer.hidden = true;
    }

    grid.addEventListener('click', function (event) {
      var btn = event.target.closest('.add-to-cart-btn');
      if (!btn || isDemoUser) return;
      var id = btn.getAttribute('data-id');
      var product = dataset.find(function (item) { return String(item.id) === String(id); });
      if (!product) return;

      cart = Cart.addItem(cart, product);
      Cart.saveCart(cart);
      renderCart();
    });

    cartItemsEl.addEventListener('click', function (event) {
      var btn = event.target.closest('.qty-btn');
      if (!btn) return;
      var id = btn.getAttribute('data-id');
      var delta = btn.getAttribute('data-action') === 'inc' ? 1 : -1;
      cart = Cart.updateQuantity(cart, id, delta);
      Cart.saveCart(cart);
      renderCart();
    });

    cartBtn.addEventListener('click', openCart);
    closeCartBtn.addEventListener('click', closeCart);
    cartOverlay.addEventListener('click', closeCart);
    continueShoppingBtn.addEventListener('click', closeCart);

    checkoutBtn.addEventListener('click', function () {
      if (!cart.length) return;
      var totalFormatted = Products.formatPrice(Cart.getTotal(cart));
      var count = Cart.getCount(cart);
      var orderNumber = 'MT-' + String(Date.now()).slice(-6);

      cart = Cart.clearCart();
      renderCart();

      cartItemsEl.hidden = true;
      cartFooterEl.hidden = true;
      confirmationDetails.textContent = 'Pedido #' + orderNumber + ' · ' + count +
        (count === 1 ? ' producto' : ' productos') + ' · Total pagado: ' + totalFormatted;
      confirmationEl.hidden = false;
    });

    renderCart();

    var params = new URLSearchParams(window.location.search);
    var stressMode = params.get('dataset') === '100k' || params.get('dataset') === 'stress';
    var dataset = Products.PRODUCTS;
    var page = 1;
    var totalPages = 1;

    function fillCategories() {
      Products.getCategories(dataset).forEach(function (category) {
        var option = document.createElement('option');
        option.value = category;
        option.textContent = category;
        categoryFilter.appendChild(option);
      });
    }

    function render() {
      var items = Products.searchProducts(dataset, searchInput.value);
      items = Products.filterByCategory(items, categoryFilter.value);
      items = Products.sortProducts(items, sortSelect.value);

      var started = performance.now();
      var pageData = Products.paginate(items, page, pageSizeSelect.value);
      grid.innerHTML = Products.renderProductList(pageData.items);
      if (isDemoUser) {
        grid.querySelectorAll('.add-to-cart-btn').forEach(function (button) {
          button.disabled = true;
          button.textContent = 'No disponible (Demo)';
        });
      }
      var renderMs = Math.round(performance.now() - started);

      totalPages = pageData.totalPages;
      resultCount.textContent = items.length + (items.length === 1 ? ' producto' : ' productos');
      pageInfo.textContent = 'Página ' + pageData.page + ' de ' + pageData.totalPages;
      domCount.textContent = pageData.items.length + ' tarjetas en DOM · ' + renderMs + ' ms';

      prevButton.disabled = pageData.page <= 1;
      nextButton.disabled = pageData.page >= pageData.totalPages;

      grid.setAttribute('data-render-ms', String(renderMs));
      grid.setAttribute('data-filtered', String(items.length));
      grid.setAttribute('data-page', String(pageData.page));
      grid.setAttribute('data-total', String(pageData.total));
    }

    function resetAndRender() {
      page = 1;
      render();
    }

    searchInput.addEventListener('input', resetAndRender);
    categoryFilter.addEventListener('change', resetAndRender);
    sortSelect.addEventListener('change', resetAndRender);
    pageSizeSelect.addEventListener('change', resetAndRender);

    prevButton.addEventListener('click', function () {
      if (page > 1) { page -= 1; render(); }
    });
    nextButton.addEventListener('click', function () {
      if (page < totalPages) { page += 1; render(); }
    });

    document.getElementById('logout-btn').addEventListener('click', function () {
      Auth.clearSession();
      window.location.href = 'index.html';
    });

    if (stressMode) {
      var t0 = performance.now();
      fetch('data/productos_100k.json')
        .then(function (response) {
          if (!response.ok) throw new Error('HTTP ' + response.status);
          return response.json();
        })
        .then(function (data) {
          dataset = data;
          var loadMs = Math.round(performance.now() - t0);
          datasetInfo.hidden = false;
          datasetInfo.textContent = 'Dataset de prueba: ' + data.length +
            ' registros · cargado en ' + loadMs + ' ms';
          datasetInfo.setAttribute('data-ready', '1');
          datasetInfo.setAttribute('data-total', String(data.length));
          datasetInfo.setAttribute('data-load-ms', String(loadMs));
          fillCategories();
          render();
        })
        .catch(function (error) {
          datasetInfo.hidden = false;
          datasetInfo.textContent = 'Error al cargar el dataset: ' + error.message;
          datasetInfo.setAttribute('data-ready', 'error');
        });
    } else {
      fillCategories();
      render();
    }
  });
})();
