const Products = require('../../js/products.js');

describe('Products.formatPrice', () => {
  test('formatea precios con dos decimales y separador de miles', () => {
    expect(Products.formatPrice(1299.99)).toBe('$1,299.99');
    expect(Products.formatPrice(34.5)).toBe('$34.50');
    expect(Products.formatPrice(0)).toBe('$0.00');
  });

  test('maneja negativos y valores inválidos', () => {
    expect(Products.formatPrice(-12.3)).toBe('-$12.30');
    expect(Products.formatPrice('abc')).toBe('$0.00');
  });
});

describe('Products.escapeHtml', () => {
  test('escapa caracteres peligrosos', () => {
    expect(Products.escapeHtml('<b>&"\'')).toBe('&lt;b&gt;&amp;&quot;&#39;');
  });

  test('convierte valores nulos en cadena vacía', () => {
    expect(Products.escapeHtml(null)).toBe('');
    expect(Products.escapeHtml(undefined)).toBe('');
  });
});

describe('Products.searchProducts', () => {
  test('busca por nombre (sin distinguir mayúsculas y con espacios)', () => {
    const result = Products.searchProducts(Products.PRODUCTS, '  lAPTop  ');
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe('Laptop Pro 14');
  });

  test('busca por categoría y descripción', () => {
    expect(Products.searchProducts(Products.PRODUCTS, 'Hogar')).toHaveLength(2);
    expect(Products.searchProducts(Products.PRODUCTS, 'batería')).toHaveLength(1);
  });

  test('una consulta vacía devuelve todos los productos', () => {
    expect(Products.searchProducts(Products.PRODUCTS, '')).toHaveLength(Products.PRODUCTS.length);
    expect(Products.searchProducts(Products.PRODUCTS, null)).toHaveLength(Products.PRODUCTS.length);
  });

  test('no muta el array original', () => {
    const original = Products.PRODUCTS.slice();
    Products.searchProducts(Products.PRODUCTS, 'laptop');
    expect(Products.PRODUCTS).toEqual(original);
  });
});

describe('Products.filterByCategory', () => {
  test('filtra por categoría exacta', () => {
    const result = Products.filterByCategory(Products.PRODUCTS, 'Tecnología');
    expect(result).toHaveLength(3);
    expect(result.every((p) => p.category === 'Tecnología')).toBe(true);
  });

  test('"all" o ausencia de categoría devuelve todo', () => {
    expect(Products.filterByCategory(Products.PRODUCTS, 'all')).toHaveLength(Products.PRODUCTS.length);
    expect(Products.filterByCategory(Products.PRODUCTS, '')).toHaveLength(Products.PRODUCTS.length);
  });
});

describe('Products.sortProducts', () => {
  test('ordena por precio ascendente y descendente', () => {
    const asc = Products.sortProducts(Products.PRODUCTS, 'price-asc');
    const desc = Products.sortProducts(Products.PRODUCTS, 'price-desc');

    expect(asc[0].price).toBe(34.5);
    expect(desc[0].price).toBe(1299.99);
  });

  test('ordena por nombre', () => {
    const names = Products.sortProducts(Products.PRODUCTS, 'name').map((p) => p.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'es')));
  });

  test('un valor desconocido conserva el orden', () => {
    expect(Products.sortProducts(Products.PRODUCTS, 'otro')).toEqual(Products.PRODUCTS);
  });
});

describe('Products.getCategories', () => {
  test('devuelve categorías únicas y ordenadas', () => {
    const categories = Products.getCategories(Products.PRODUCTS);
    expect(categories).toEqual(['Accesorios', 'Alimentación', 'Hogar', 'Tecnología']);
  });
});

describe('Products.paginate', () => {
  const sample = Array.from({ length: 250 }, (_, i) => ({ id: i + 1 }));

  test('devuelve solo la página solicitada y metadatos correctos', () => {
    const page = Products.paginate(sample, 2, 24);
    expect(page.items).toHaveLength(24);
    expect(page.items[0].id).toBe(25);
    expect(page.page).toBe(2);
    expect(page.totalPages).toBe(11);
    expect(page.total).toBe(250);
    expect(page.start).toBe(24);
    expect(page.end).toBe(48);
  });

  test('la última página puede tener menos elementos', () => {
    const page = Products.paginate(sample, 11, 24);
    expect(page.items).toHaveLength(10);
    expect(page.end).toBe(250);
  });

  test('acota páginas fuera de rango', () => {
    expect(Products.paginate(sample, 0, 24).page).toBe(1);
    expect(Products.paginate(sample, 999, 24).page).toBe(11);
  });

  test('funciona con 100.000 registros sin generar 100.000 tarjetas', () => {
    const big = Array.from({ length: 100000 }, (_, i) => ({ id: i + 1 }));
    const page = Products.paginate(big, 1, 100);
    expect(page.total).toBe(100000);
    expect(page.totalPages).toBe(1000);
    expect(page.items).toHaveLength(100);
    expect(page.items[99].id).toBe(100);
  });
});

describe('Products.renderProductCard / renderProductList', () => {
  test('la tarjeta incluye nombre, precio y atributo data-id', () => {
    const card = Products.renderProductCard(Products.PRODUCTS[0]);
    expect(card).toContain('class="card" data-id="1"');
    expect(card).toContain('Laptop Pro 14');
    expect(card).toContain('$1,299.99');
  });

  test('la tarjeta escapa HTML del producto', () => {
    const card = Products.renderProductCard({ id: 9, name: '<script>x</script>', price: 1, category: 'x', emoji: '', description: '', stock: 1 });
    expect(card).not.toContain('<script>');
    expect(card).toContain('&lt;script&gt;');
  });

  test('la lista concatena tarjetas y muestra mensaje si está vacía', () => {
    expect(Products.renderProductList(Products.PRODUCTS.slice(0, 2)).match(/class="card"/g)).toHaveLength(2);
    expect(Products.renderProductList([])).toContain('No se encontraron productos');
  });
});
