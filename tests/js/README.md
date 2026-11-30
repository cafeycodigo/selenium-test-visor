# Test de navegación con Selenium (JavaScript)

Versión en Node del recorrer login → catálogo → búsqueda → orden → logout,
usando `selenium-webdriver`.

## Requisitos

- Node.js 18+
- Chrome o Edge instalado

```bash
cd tests/js
npm install
npm test
```

El script arranca un servidor estático propio en un puerto libre, por lo que no
hace falta `run_server.py`.

## Flujo comprobado

Igual que la versión Python:

1. Login → `js_01_login.png`
2. Credenciales incorrectas → `js_02_login_error.png`
3. Catálogo (8 productos) → `js_03_productos.png`
4. Búsqueda "laptop" → `js_04_busqueda.png`
5. Orden por precio descendente → `js_05_ordenado.png`
6. Logout → `js_06_logout.png`

Capturas en `screenshots/` (raíz del proyecto), con prefijo `js_`.

## Variables de entorno

| Variable | Valores | Descripción |
| -------- | ------- | ----------- |
| `MINITIENDA_BROWSER` | `chrome`, `edge` | Fuerza un navegador; por defecto prueba ambos |
| `MINITIENDA_HEADLESS` | `1` (default), `0` | `0` muestra la ventana |

```bash
MINITIENDA_HEADLESS=0 npm test
```

## Detalles de implementación

- Usa `Builder().forBrowser(...)` con `setChromeOptions` / `setEdgeOptions`.
- El `<select>` se controla con `new Select(elemento).selectByValue('price-desc')`.
- Las esperas son explícitas (`driver.wait(until...)`) para evitar condiciones de carrera.
- El navegador y el servidor se cierran en un bloque `finally`, incluso si falla un `assert`.
