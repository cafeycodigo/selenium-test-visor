# Tests de MiniTienda

Este directorio concentra las cuatro suites del proyecto.

| Suite | Tecnología | Qué prueba | README |
| ----- | ---------- | ---------- | ------ |
| `unit/` | Jest | Funciones puras de `js/auth.js` y `js/products.js` | [unit/README.md](unit/README.md) |
| `python/` | Selenium + `unittest` | Navegación login → catálogo → logout | [python/README.md](python/README.md) |
| `js/` | Selenium + Node | La misma navegación en JavaScript | [js/README.md](js/README.md) |
| `stress/` | Faker + Selenium (Python y JS) | 100.000 productos y rendimiento | [stress/README.md](stress/README.md) |

## Ejecutar todo

```bash
# 1. Unitarios
cd tests/unit && npm install && npm test && cd ..

# 2. Navegación Python (requiere selenium)
pip install -r tests/python/requirements.txt
python -m unittest discover -s tests/python -v

# 3. Navegación JavaScript
cd tests/js && npm install && npm test && cd ..

# 4. Sobrecarga
pip install -r tests/stress/requirements.txt
python tests/stress/generar_datos.py
python -m unittest discover -s tests/stress -p 'test_overload.py' -v
cd tests/stress && npm install && npm test && cd ../..
```

Todos los tests Selenium arrancan su propio servidor HTTP en un puerto libre,
por lo que no hace falta ejecutar `run_server.py` antes.

Requieren **Chrome** o **Edge** instalado (Selenium Manager gestiona el driver).

## Salidas generadas

- `screenshots/` → capturas de los tests de navegación (`python_*`, `js_*`)
- `tests/stress/capturas/` → capturas de los tests de sobrecarga
- `tests/stress/resultados_*.json` → mediciones de rendimiento
