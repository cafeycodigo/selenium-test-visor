const Auth = require('../../js/auth.js');
const { createStorage } = require('./helpers.js');

describe('Auth.validateCredentials', () => {
  test('acepta credenciales válidas', () => {
    expect(Auth.validateCredentials('admin', '1234')).toEqual({ valid: true, errors: [] });
  });

  test('rechaza usuario vacío o con espacios', () => {
    expect(Auth.validateCredentials('', '1234').valid).toBe(false);
    expect(Auth.validateCredentials('   ', '1234').errors).toContain('El usuario es obligatorio.');
  });

  test('rechaza contraseña vacía y corta', () => {
    expect(Auth.validateCredentials('admin', '').errors).toContain('La contraseña es obligatoria.');
    expect(Auth.validateCredentials('admin', 'abc').errors).toContain('La contraseña debe tener al menos 4 caracteres.');
  });

  test('devuelve todos los errores a la vez', () => {
    expect(Auth.validateCredentials('', 'x').errors).toHaveLength(2);
  });
});

describe('Auth.authenticate', () => {
  test('encuentra un usuario registrado', () => {
    expect(Auth.authenticate('demo', 'demo123')).toEqual(
      expect.objectContaining({ username: 'demo', name: 'Usuario Demo' })
    );
  });

  test('devuelve null con contraseña incorrecta', () => {
    expect(Auth.authenticate('admin', 'incorrecta')).toBeNull();
  });

  test('acepta una lista de usuarios personalizada', () => {
    const users = [{ username: 'x', password: 'abcd', name: 'X' }];
    expect(Auth.authenticate('x', 'abcd', users).name).toBe('X');
    expect(Auth.authenticate('admin', '1234', users)).toBeNull();
  });
});

describe('Auth.publicUser', () => {
  test('no expone la contraseña', () => {
    const user = Auth.authenticate('admin', '1234');
    expect(Auth.publicUser(user)).toEqual({ username: 'admin', name: 'Administrador' });
    expect(Auth.publicUser(user).password).toBeUndefined();
  });
});

describe('Sesión (saveSession / getSession / isLoggedIn / clearSession)', () => {
  test('guarda y recupera la sesión sin la contraseña', () => {
    const storage = createStorage();
    const user = Auth.authenticate('admin', '1234');

    const session = Auth.saveSession(user, storage);

    expect(session.user).toEqual({ username: 'admin', name: 'Administrador' });
    expect(JSON.parse(storage.getItem(Auth.SESSION_KEY)).user.password).toBeUndefined();
    expect(Auth.getSession(storage).user.name).toBe('Administrador');
    expect(Auth.isLoggedIn(storage)).toBe(true);
  });

  test('isLoggedIn es false sin sesión y después de limpiarla', () => {
    const storage = createStorage();
    expect(Auth.isLoggedIn(storage)).toBe(false);

    Auth.saveSession(Auth.authenticate('admin', '1234'), storage);
    Auth.clearSession(storage);

    expect(Auth.getSession(storage)).toBeNull();
    expect(Auth.isLoggedIn(storage)).toBe(false);
    expect(storage.getItem(Auth.SESSION_KEY)).toBeNull();
  });

  test('getSession tolera datos corruptos', () => {
    const storage = createStorage();
    storage.setItem(Auth.SESSION_KEY, '{no es JSON');
    expect(Auth.getSession(storage)).toBeNull();
  });

  test('getSession rechaza un JSON sin usuario', () => {
    const storage = createStorage();
    storage.setItem(Auth.SESSION_KEY, '{"createdAt":123}');
    expect(Auth.getSession(storage)).toBeNull();
  });

  test('saveSession no hace nada sin usuario', () => {
    const storage = createStorage();
    expect(Auth.saveSession(null, storage)).toBeNull();
    expect(storage.size).toBe(0);
  });
});
