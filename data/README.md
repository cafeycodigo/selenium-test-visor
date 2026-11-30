# Datos de prueba

## `productos_100k.json`

Dataset de **100.000 productos** generado con Faker para los tests de sobrecarga.
Ocupa ~18 MB.

```bash
python tests/stress/generar_datos.py --count 100000
```

- Semilla fija (`2026`) → mismo archivo en cada generación.
- Vocabulario/frases en español (`Faker('es_ES')`).
- Escritura en streaming para no cargar toda la lista en memoria.
- Los primeros 8 registros son productos conocidos (`Laptop Pro 14`, etc.) para
  que las búsquedas sean deterministas.

### Esquema de cada registro

```json
{
  "id": 1,
  "name": "Laptop Pro 14",
  "price": 1299.99,
  "category": "Tecnología",
  "stock": 12,
  "emoji": "💻",
  "description": "Portátil ligero de 14 pulgadas..."
}
```

Categorías: Tecnología, Hogar, Accesorios, Alimentación, Deporte, Libros, Moda y Belleza.

## Cómo se usa

La app carga este archivo solo cuando se abre con el parámetro de URL:

```
products.html?dataset=100k
```

`js/products-page.js` hace `fetch('data/productos_100k.json')` y muestra el total
y los milisegundos de carga. El catálogo **pagina** el resultado
(`Products.paginate()`), por lo que en el DOM hay como máximo 100 tarjetas,
nunca 100.000.

Ver [tests/stress/README.md](../tests/stress/README.md) para las mediciones.
