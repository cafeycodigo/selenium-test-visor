# Test de sobrecarga · 100.000 productos

Genera datos falsos con **Faker**, los carga en el catálogo y mide el comportamiento
de la app con Selenium (Python y JavaScript).

## Archivos

| Archivo | Descripción |
| ------- | ----------- |
| `generar_datos.py` | Genera 100.000 productos en `data/productos_100k.json` (~18 MB) |
| `test_overload.py` | Test de sobrecarga con Selenium + `unittest` |
| `test_overload.js` | Test de sobrecarga con Selenium + Node |
| `resultados_python.json` / `resultados_js.json` | Mediciones de cada ejecución |
| `capturas/` | 7 capturas por implementación |

## Generar los datos

```bash
pip install -r tests/stress/requirements.txt
python tests/stress/generar_datos.py --count 100000
```

Los primeros 8 registros son productos conocidos (`Laptop Pro 14`, etc.) para que
la búsqueda tenga un resultado determinista; el resto se genera con vocabulario
español de Faker de forma semilla-fija y reproducible.

## Ejecutar

```bash
# Python
python -m unittest discover -s tests/stress -p 'test_overload.py' -v

# JavaScript
cd tests/stress && npm install && npm test
```

Ambos tests generan el dataset automáticamente si no existe.

## Cómo se evita el colapso del navegador

La app admite `products.html?dataset=100k`, que carga el JSON por `fetch`
y usa `Products.paginate()` para renderizar **solo la página actual** (24 tarjetas
por defecto, configurable a 50 o 100). El test verifica que el DOM nunca supera
las 100 tarjetas aunque haya 100.000 registros.

## Métricas medidas

| Operación | Python (wall) | JS (wall) |
| --------- | ------------: | --------: |
| Carga de 100.000 registros | 245 ms | 254 ms |
| Búsqueda "laptop" | 207 ms | 211 ms |
| Filtro por Tecnología (12.589 resultados) | 88 ms | 81 ms |
| Orden por precio (sobre filtrados) | 53 ms | 59 ms |
| Orden por nombre (100.000 registros) | 292 ms | 303 ms |
| Página de 100 tarjetas | 217 ms | 238 ms |
| Avanzar de página | 212 ms | 229 ms |

Límites configurados: carga < 25.000 ms y cada operación con render JS < 5.000 ms.
Los tiempos reales dependen del equipo; los archivos `resultados_*.json` guardan
la medición exacta de cada ejecución.

## Modo manual

Tras iniciar sesión, abre:

```
http://127.0.0.1:8000/products.html?dataset=100k
```

Verás un aviso con el total de registros y los milisegundos de carga, controles de
paginación y un contador de tarjetas en DOM.
