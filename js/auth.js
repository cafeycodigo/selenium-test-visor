/* Módulo de autenticación: funciona en el navegador (window.Auth) y en Node (require). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.Auth = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var SESSION_KEY = 'minitienda_session';

  var USERS = [
    { username: 'admin', password: '1234', name: 'Administrador' },
    { username: 'demo', password: 'demo123', name: 'Usuario Demo' }
  ];

  function defaultStorage() {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  }

  function validateCredentials(username, password) {
    var errors = [];

    if (!username || !String(username).trim()) {
      errors.push('El usuario es obligatorio.');
    }
    if (!password || !String(password)) {
      errors.push('La contraseña es obligatoria.');
    } else if (String(password).length < 4) {
      errors.push('La contraseña debe tener al menos 4 caracteres.');
    }

    return { valid: errors.length === 0, errors: errors };
  }

  function authenticate(username, password, users) {
    var list = users || USERS;
    return list.find(function (user) {
      return user.username === username && user.password === password;
    }) || null;
  }

  function publicUser(user) {
    return { username: user.username, name: user.name };
  }

  function saveSession(user, storage) {
    var store = storage || defaultStorage();
    if (!store || !user) return null;

    var session = { user: publicUser(user), createdAt: Date.now() };
    store.setItem(SESSION_KEY, JSON.stringify(session));
    return session;
  }

  function getSession(storage) {
    var store = storage || defaultStorage();
    if (!store) return null;

    try {
      var raw = store.getItem(SESSION_KEY);
      if (!raw) return null;
      var session = JSON.parse(raw);
      return session && session.user ? session : null;
    } catch (error) {
      return null;
    }
  }

  function isLoggedIn(storage) {
    return getSession(storage) !== null;
  }

  function clearSession(storage) {
    var store = storage || defaultStorage();
    if (store) store.removeItem(SESSION_KEY);
  }

  return {
    SESSION_KEY: SESSION_KEY,
    USERS: USERS,
    validateCredentials: validateCredentials,
    authenticate: authenticate,
    saveSession: saveSession,
    getSession: getSession,
    isLoggedIn: isLoggedIn,
    clearSession: clearSession,
    publicUser: publicUser
  };
});
