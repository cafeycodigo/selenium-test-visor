/* Conecta checkout.html con Auth, Products y Cart (localStorage). */
(function () {
  'use strict';

  document.addEventListener('DOMContentLoaded', function () {
    var session = Auth.getSession();
    if (!session) {
      window.location.replace('index.html');
      return;
    }

    document.getElementById('user-name').textContent = 'Hola, ' + session.user.name;

    var checkoutLayout = document.getElementById('checkout-layout');
    var checkoutItemsEl = document.getElementById('checkout-items');
    var checkoutTotalEl = document.getElementById('checkout-total');
    var checkoutForm = document.getElementById('checkout-form');
    var buyerNameInput = document.getElementById('buyer-name');
    var buyerEmailInput = document.getElementById('buyer-email');
    var buyerAddressInput = document.getElementById('buyer-address');
    var buyerPhoneInput = document.getElementById('buyer-phone');
    var paymentMethodSelect = document.getElementById('payment-method');
    var checkoutError = document.getElementById('checkout-error');
    var confirmBtn = document.getElementById('confirm-purchase-btn');
    var confirmationEl = document.getElementById('checkout-confirmation');
    var confirmationDetails = document.getElementById('confirmation-details');
    var voucherBuyer = document.getElementById('voucher-buyer');
    var voucherItems = document.getElementById('voucher-items');
    var continueShoppingBtn = document.getElementById('continue-shopping-btn');

    var cart = Cart.loadCart();

    function renderSummary() {
      checkoutTotalEl.textContent = Products.formatPrice(Cart.getTotal(cart));
      confirmBtn.disabled = cart.length === 0;

      if (!cart.length) {
        checkoutItemsEl.innerHTML = '<p class="cart-empty">Tu carrito está vacío. Vuelve al catálogo para agregar productos.</p>';
        return;
      }

      checkoutItemsEl.innerHTML = cart.map(function (item) {
        return [
          '<div class="cart-item">',
          '<div class="cart-item-info">',
          '<span class="cart-item-emoji">', Products.escapeHtml(item.emoji), '</span>',
          '<div>',
          '<p class="cart-item-name">', Products.escapeHtml(item.name), '</p>',
          '<p class="cart-item-price">', Products.escapeHtml(item.quantity), ' × ', Products.formatPrice(item.price), '</p>',
          '</div>',
          '</div>',
          '<strong>', Products.formatPrice(item.price * item.quantity), '</strong>',
          '</div>'
        ].join('');
      }).join('');
    }

    checkoutForm.addEventListener('submit', function (event) {
      event.preventDefault();
      if (!cart.length) return;

      var name = buyerNameInput.value.trim();
      var email = buyerEmailInput.value.trim();
      var address = buyerAddressInput.value.trim();
      var phone = buyerPhoneInput.value.trim();
      var method = paymentMethodSelect.value;

      if (!name || !email || !address || !phone) {
        checkoutError.textContent = 'Por favor completa todos los datos personales para continuar.';
        checkoutError.hidden = false;
        return;
      }

      var purchasedItems = cart.slice();
      var totalFormatted = Products.formatPrice(Cart.getTotal(purchasedItems));
      var count = Cart.getCount(purchasedItems);
      var orderNumber = 'MT-' + String(Date.now()).slice(-6);

      cart = Cart.clearCart();
      checkoutForm.reset();

      checkoutError.hidden = true;
      checkoutLayout.hidden = true;
      confirmationDetails.textContent = 'Voucher #' + orderNumber + ' · ' + count +
        (count === 1 ? ' producto' : ' productos') + ' · Total pagado: ' + totalFormatted;
      voucherBuyer.innerHTML = [
        '<strong>Cliente:</strong> ', Products.escapeHtml(name), '<br>',
        '<strong>Correo:</strong> ', Products.escapeHtml(email), '<br>',
        '<strong>Dirección:</strong> ', Products.escapeHtml(address), '<br>',
        '<strong>Teléfono:</strong> ', Products.escapeHtml(phone), '<br>',
        '<strong>Método de pago:</strong> ', Products.escapeHtml(method)
      ].join('');
      voucherItems.innerHTML = purchasedItems.map(function (item) {
        return '<li>' + Products.escapeHtml(item.quantity) + 'x ' +
          Products.escapeHtml(item.name) + ' (' + Products.formatPrice(item.price * item.quantity) + ')</li>';
      }).join('');
      confirmationEl.hidden = false;
    });

    continueShoppingBtn.addEventListener('click', function () {
      window.location.href = 'products.html';
    });

    document.getElementById('logout-btn').addEventListener('click', function () {
      Auth.clearSession();
      window.location.href = 'index.html';
    });

    renderSummary();
  });
})();
