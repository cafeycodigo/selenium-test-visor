# Módulos JavaScript de la app

JS puro, sin frameworks. Los módulos `auth.js` y `products.js` usan un patrón UMD:
son `window.Auth` / `window.Products` en el navegador y `module.exports` en Node,
por lo que los mismos archivos se usan en la app y en los tests unitarios.

| Archivo | Papel |
| ------- | ----- |
| `auth.js` | Lógica de autenticación y sesión |
| `products.js` | Lógica del catálogo (funciones puras + render) |
| `login-page.js` | Eventos del formulario de `index.html` |
| `products-page.js` | Eventos del catálogo, filtros y paginación |

## `Auth` (`auth.js`)

| Función | Descripción |
| ------- | ----------- |
| `validateCredentials(user, pass)` | Devuelve `{ valid, errors }` |
| `authenticate(user, pass, users?)` | Busca el usuario en `USERS` o en una lista propia |
| `publicUser(user)` | Copia sin la contraseña |
| `saveSession(user, storage?)` | Guarda la sesión en `localStorage` |
| `getSession(storage?)` | Lee la sesión; tolera JSON corrupto |
| `isLoggedIn(storage?)` | Comprueba si hay sesión |
| `clearSession(storage?)` | Borra la sesión |

Usuarios: `admin/1234` y `demo/demo123`.

## `Products` (`products.js`)

| Función | Descripción |
| ------- | ----------- |
| `PRODUCTS` | Catálogo por defecto (8 productos) |
| `searchProducts(list, query)` | Busca por nombre, categoría y descripción |
| `filterByCategory(list, category)` | Filtra por categoría (`'all'` = todas) |
| `sortProducts(list, sortBy)` | `name`, `price-asc`, `price-desc` |
| `paginate(list, page, size)` | Devuelve `{ items, page, totalPages, total, ... }` |
| `getCategories(list)` | Categorías únicas ordenadas |
| `formatPrice(amount)` | `$1,299.99` |
| `escapeHtml(value)` | Escapa HTML para el render |
| `renderProductCard(p)` / `renderProductList(list)` | Generan el HTML de las tarjetas |

Todas las funciones de liste devuelven **arrays nuevos** (no mutan el original).

## `products-page.js` y el modo 100k

Por defecto usa `Products.PRODUCTS`. Con `?dataset=100k` carga
`data/productos_100k.json` por `fetch` y pagina el resultado (24/50/100 por página).
Expone atributos `data-*` en `#product-grid` (`data-render-ms`, `data-filtered`,
`data-page`, `data-total`) que usan los tests de sobrecarga para medir.

Ver [tests/unit/README.md](../tests/unit/README.md) para la cobertura de estas funciones.
