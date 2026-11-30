# Experiencia visual con Selenium

Un recorrido por la app que **se ve interactuar**: el navegador se abre visible,
Selenium resalta el elemento con el que va a interactuar (círculo + contorno rojo),
muestra una etiqueta con la acción, hace una pausa y toma una captura.

Todo se repite en **4 formatos de pantalla**:

| Formato | Tamaño |
| ------- | ------ |
| Escritorio | 1440×900 |
| Portátil | 1280×800 |
| Tableta | 820×1180 |
| Móvil | 390×844 |

El resultado es:
- `capturas/` → 32 PNG (8 pasos × 4 formatos)
- `manifiesto.json` → metadatos del recorrido
- `reporte.html` → galería + **reproductor tipo video** (play/pausa, anterior/siguiente, velocidad y flechas de teclado)

## Ejecutar con Python

```bash
pip install -r experiencia/requirements.txt
python experiencia/experience.py
```

El navegador se abre visible. Para ocultarlo:

```bash
python experiencia/experience.py --headless
```

## Ejecutar con JavaScript

```bash
cd experiencia
npm install
npm start
# o sin ventana visible:
node experience.js --headless
```

> Cada ejecución regenera `capturas/`, `manifiesto.json` y `reporte.html`,
> por lo que el reporte refleja la última versión ejecutada (Python o JavaScript).

## Opciones

| Opción | Ejemplo | Descripción |
| ------ | ------- | ----------- |
| `--headless` | `--headless` | Ejecutar sin ventana visible |
| `--browser` | `--browser=edge` | Elegir Chrome (por defecto) o Edge |
| `--pause` | `--pause=0.3` | Segundos de pausa antes de cada captura (default `0.7`) |
| `--viewports` | `--viewports=movil,tableta` | Formatos a capturar |

En JavaScript las opciones van con `=` (`--pause=0.3`); en Python aceptan espacio (`--pause 0.3`).

Ejemplos:

```bash
python experiencia/experience.py --viewports movil --pause 1.5
node experience.js --headless --viewports=movil,tableta --pause=0.4
```

## Los 8 pasos capturados

1. Pantalla de acceso
2. Escribir usuario (campo resaltado)
3. Credenciales incorrectas → error resaltado
4. Acceso al catálogo (8 productos)
5. Buscar "laptop" → 1 resultado
6. Filtrar por Tecnología → 3 resultados
7. Ordenar por precio descendente
8. Cerrar sesión → vuelta al login

Abre `experiencia/reporte.html` y pulsa **Reproducir** para ver el recorrido completo.
