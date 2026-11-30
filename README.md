# MiniTienda — login + catálogo + tests

Proyecto web simple en **HTML + JS puro** con dos pantallas: login y lista de productos.
Incluye tests **unitarios (Jest)**, tests **Selenium end-to-end** en **Python** y **JavaScript**,
un test de **sobrecarga con 100.000 productos generados con Faker** y una **experiencia visual**
que muestra la interacción en distintos formatos de pantalla.

## Estructura

```
.
├── index.html                 # Login
├── products.html              # Catálogo (buscar, filtrar, ordenar, logout)
├── css/styles.css
├── js/
│   ├── auth.js                # Validación, autenticación y sesión (localStorage)
│   ├── products.js            # Búsqueda, filtro, orden, formato y render
│   ├── cart.js                # Carrito de compras (agregar, cantidades, total)
│   ├── login-page.js          # Eventos de index.html
│   └── products-page.js       # Eventos de products.html
├── data/
│   └── productos_100k.json    # 100.000 productos generados con Faker (~18 MB)
├── tests/
│   ├── unit/                  # Jest: tests de los módulos JS
│   ├── python/                # Selenium + unittest (navegación)
│   ├── js/                    # Selenium + Node (navegación)
│   └── stress/                # Datos Faker + test de sobrecarga (Python y JS)
├── experiencia/               # Recorrido visual en 4 formatos de pantalla
│   ├── experience.py / .js    # Runners de la experiencia
│   ├── generar_reporte.py     # Genera el reporte HTML
│   ├── capturas/              # 32 PNG (8 pasos × 4 formatos)
│   └── reporte.html           # Galería + reproductor del recorrido
├── run_server.py              # Servidor estático opcional
└── screenshots/               # Capturas generadas por los tests
```

## Probar la app

```bash
python run_server.py
# abrir http://127.0.0.1:8000
```

Usuarios de prueba:

| Usuario | Contraseña |
| ------- | ---------- |
| `admin` | `1234`     |
| `demo`  | `demo123`  |

## Tests unitarios (Jest)

```bash
cd tests/unit
npm install
npm test
```

Cubren `validateCredentials`, `authenticate`, sesión (`saveSession`/`getSession`/
`isLoggedIn`/`clearSession`), `searchProducts`, `filterByCategory`, `sortProducts`,
`paginate`, `getCategories`, `formatPrice`, `escapeHtml` y el render de tarjetas.

## Test Selenium con Python

Requiere **Chrome** o **Edge** instalado. Selenium Manager descarga el driver automáticamente.

```bash
pip install -r tests/python/requirements.txt
python -m unittest discover -s tests/python -v
```

## Test Selenium con JavaScript

```bash
cd tests/js
npm install
npm test
```

## Variables de entorno (tests Selenium)

| Variable               | Valores              | Descripción                              |
| ---------------------- | -------------------- | ---------------------------------------- |
| `MINITIENDA_BROWSER`   | `chrome` / `edge`    | Fuerza un navegador (por defecto prueba ambos) |
| `MINITIENDA_HEADLESS`  | `1` / `0`            | `0` muestra el navegador (por defecto `1`) |

Ejemplo:

```bash
MINITIENDA_HEADLESS=0 python -m unittest discover -s tests/python -v
```

## Test de sobrecarga (100.000 productos)

Datos generados con **Faker** + Selenium en Python y JavaScript. La app pagina el
resultado para no crear 100.000 nodos en el DOM (máximo 100 tarjetas por página).

```bash
pip install -r tests/stress/requirements.txt
python tests/stress/generar_datos.py --count 100000
python -m unittest discover -s tests/stress -p 'test_overload.py' -v

cd tests/stress && npm install && npm test
```

Ver `tests/stress/README.md` para las métricas obtenidas y cómo probarlo en el navegador
con `products.html?dataset=100k`.

## Experiencia visual (varios formatos de pantalla)

Muestra la interacción de Selenium **con el navegador visible**, resaltando cada
elemento y capturando el recorrido en escritorio, portátil, tableta y móvil.
Genera un `reporte.html` con galería y reproductor tipo video.

```bash
python experiencia/experience.py            # navegador visible
# o
cd experiencia && npm install && npm start  # versión JavaScript

# sin abrir ventana: añadir --headless
```

Ver `experiencia/README.md` para opciones de pausa, navegador y formatos.

## Capturas de los tests

Cada test guarda 10 capturas con el mismo flujo (incluyendo carrito, formulario de datos personales, voucher de compra y restricción del usuario `demo`):

1. `01_login` — pantalla de acceso
2. `02_login_error` — credenciales incorrectas
3. `03_productos` — catálogo cargado
4. `04_busqueda` — resultados de búsqueda
5. `05_ordenado` — orden por precio descendente
6. `06_carrito` — productos agregados y carrito de compras abierto
7. `07_formulario_pago` — formulario de datos personales para el pago
8. `08_voucher` — voucher de confirmación (*¡Felicidades por tu compra!*)
9. `09_logout` — vuelta al login
10. `10_demo_sin_carrito` — usuario `demo` en modo solo lectura sin poder agregar productos al carrito

Los archivos de Python llevan prefijo `python_`, los de JavaScript prefijo `js_`.

## Documentación por módulo

- [js/README.md](js/README.md) — módulos JavaScript y API de `Auth` / `Products`
- [data/README.md](data/README.md) — dataset de 100.000 registros
- [tests/README.md](tests/README.md) — índice de las cuatro suites
- [tests/unit/README.md](tests/unit/README.md) — tests Jest
- [tests/python/README.md](tests/python/README.md) — navegación con Selenium + Python
- [tests/js/README.md](tests/js/README.md) — navegación con Selenium + JS
- [tests/stress/README.md](tests/stress/README.md) — sobrecarga y métricas
- [experiencia/README.md](experiencia/README.md) — recorrido visual en 4 pantallas
