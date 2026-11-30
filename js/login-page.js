/* Conecta el formulario de index.html con el módulo Auth. */
(function () {
  'use strict';

  document.addEventListener('DOMContentLoaded', function () {
    if (Auth.isLoggedIn()) {
      window.location.replace('products.html');
      return;
    }

    var form = document.getElementById('login-form');
    var errorBox = document.getElementById('error-message');

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      errorBox.hidden = true;
      errorBox.textContent = '';

      var username = document.getElementById('username').value.trim();
      var password = document.getElementById('password').value;
      var validation = Auth.validateCredentials(username, password);

      if (!validation.valid) {
        showError(validation.errors.join(' '));
        return;
      }

      var user = Auth.authenticate(username, password);
      if (!user) {
        showError('Usuario o contraseña incorrectos.');
        return;
      }

      Auth.saveSession(user);
      window.location.href = 'products.html';
    });

    function showError(message) {
      errorBox.textContent = message;
      errorBox.hidden = false;
    }
  });
})();
