# Tests unitarios (Jest)

Prueban las funciones de los módulos `js/auth.js` y `js/products.js` sin navegador.
Los módulos usan el patrón UMD, así que se pueden importar con `require()` en Node
y son los mismos archivos que cargan las páginas HTML.

## Ejecutar

```bash
cd tests/unit
npm install
npm test
npm run test:coverage   # opcional, genera coverage/
```

Resultado actual: **2 suites, 34 tests, todos en verde**.

## Archivos

| Archivo | Contenido |
| ------- | --------- |
| `auth.test.js` | Validación de credenciales, autenticación, `publicUser` y sesión |
| `products.test.js` | Búsqueda, filtro, orden, paginación, categorías, formato y render |
| `helpers.js` | `localStorage` falso para los tests de sesión |
| `package.json` | Dependencia `jest` y scripts `test` / `test:coverage` |

## Funciones cubiertas

**`Auth`**
- `validateCredentials`: usuario obligatorio, contraseña obligatoria y longitud mínima
- `authenticate`: usuarios registrados, credenciales erróneas y lista personalizada
- `publicUser`: no expone la contraseña
- `saveSession` / `getSession` / `isLoggedIn` / `clearSession`: ciclo de sesión,
  datos corruptos, JSON sin usuario y llamadas sin usuario

**`Products`**
- `formatPrice`: miles, decimales, negativos y valores inválidos
- `escapeHtml`: caracteres peligrosos y valores nulos
- `searchProducts`: por nombre, categoría y descripción; sin mutar el array
- `filterByCategory`: categoría exacta y valores "all"/vacío
- `sortProducts`: nombre, precio ascendente/descendente y valores desconocidos
- `paginate`: páginas normales, última página corta, límites y 100.000 registros
- `getCategories`: categorías únicas y ordenadas
- `renderProductCard` / `renderProductList`: HTML generado, escape y lista vacía

## Añadir un test

Crea un archivo `*.test.js` en esta carpeta. Jest lo descubre automáticamente.
Para probar otro módulo UMD:

```js
const Modulo = require('../../js/nombre.js');
```
