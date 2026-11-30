# Test de navegación con Selenium (Python)

Recorre la aplicación en un navegador real y guarda una captura en cada paso.

## Requisitos

- Python 3.8+
- Chrome o Edge instalado
- Selenium 4.11+ (Selenium Manager descarga el driver automáticamente)

```bash
pip install -r tests/python/requirements.txt
```

## Ejecutar

```bash
python -m unittest discover -s tests/python -v
# o directamente
python tests/python/test_navigation.py
```

El test **arranca su propio servidor HTTP** en un puerto libre, así que no hay que
levantar `run_server.py`.

## Flujo comprobado

1. Cargar `index.html` → captura `python_01_login.png`
2. Escribir `admin` / contraseña inválida → error visible → `python_02_login_error.png`
3. Corregir la contraseña (`1234`) → catálogo con 8 productos → `python_03_productos.png`
4. Buscar "laptop" → 1 resultado → `python_04_busqueda.png`
5. Ordenar por precio descendente → `python_05_ordenado.png`
6. Pulsar Salir → vuelta al login → `python_06_logout.png`

Las capturas se guardan en `screenshots/` en la raíz del proyecto.

## Variables de entorno

| Variable | Valores | Descripción |
| -------- | ------- | ----------- |
| `MINITIENDA_BROWSER` | `chrome`, `edge` | Fuerza un navegador; por defecto prueba Chrome y luego Edge |
| `MINITIENDA_HEADLESS` | `1` (default), `0` | `0` abre la ventana del navegador |

Ejemplo en Windows PowerShell:

```powershell
$env:MINITIENDA_HEADLESS='0'
python -m unittest discover -s tests/python -v
```

## Notas

- El `<select>` se maneja con `Select(...).select_by_value(...)`, no con `send_keys`.
- La contraseña incorrecta del test tiene 4+ caracteres para que dispare el
  error de credenciales y no el de longitud mínima.
- Si no hay navegador disponible, el test lanza un `RuntimeError` con el detalle
  de los intentos fallidos.
