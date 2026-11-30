/**
 * Test de sobrecarga con Selenium (JavaScript): 100.000 productos.
 * Mide carga, búsqueda, filtro, orden y paginación; comprueba que el DOM
 * nunca supera el tamaño de página.
 *
 * Uso:
 *   npm install
 *   npm test
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { Builder, By } = require('selenium-webdriver');
const { Select } = require('selenium-webdriver/lib/select');
const chrome = require('selenium-webdriver/chrome');
const edge = require('selenium-webdriver/edge');

const HERE = __dirname;
const ROOT = path.resolve(HERE, '../..');
const DATA_FILE = path.join(ROOT, 'data', 'productos_100k.json');
const CAPTURAS = path.join(HERE, 'capturas');
const RESULTADOS = path.join(HERE, 'resultados_js.json');

const PAGE_SIZE = 24;
const LIMIT_LOAD_MS = 25000;
const LIMIT_ACTION_MS = 5000;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8'
};

function ensureData() {
  if (fs.existsSync(DATA_FILE)) return;
  console.log('Generando dataset con Faker...');
  const python = process.platform === 'win32' ? 'python' : 'python3';
  const result = spawnSync(python, [path.join(HERE, 'generar_datos.py')], { encoding: 'utf8' });
  if (result.status !== 0) throw new Error('No se pudo generar el dataset: ' + result.stderr);
  console.log(result.stdout.trim());
}

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
      const file = path.resolve(ROOT, relative);
      if (!file.startsWith(ROOT + path.sep)) return res.writeHead(403).end();
      fs.readFile(file, (err, data) => {
        if (err) return res.writeHead(404).end('Not found');
        res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
        res.end(data);
      });
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

async function makeDriver() {
  const errors = [];
  for (const browser of ['chrome', 'edge']) {
    try {
      const options = browser === 'chrome' ? new chrome.Options() : new edge.Options();
      options.addArguments('--headless=new', '--disable-gpu', '--window-size=1366,900', '--no-sandbox');
      const builder = new Builder().forBrowser(browser);
      if (browser === 'chrome') builder.setChromeOptions(options);
      else builder.setEdgeOptions(options);
      return await builder.build();
    } catch (error) {
      errors.push(`${browser}: ${error.message}`);
    }
  }
  throw new Error('No se pudo iniciar ningún navegador. ' + errors.join(' | '));
}

class PruebaSobrecarga {
  constructor(driver, baseUrl) {
    this.driver = driver;
    this.baseUrl = baseUrl;
    this.results = [];
  }

  async shot(name) {
    const file = path.join(CAPTURAS, `stress_js_${name}.png`);
    fs.writeFileSync(file, Buffer.from(await this.driver.takeScreenshot(), 'base64'));
    console.log('  captura:', file);
  }

  async gridData() {
    const grid = await this.driver.findElement(By.id('product-grid'));
    return {
      render_ms: Number((await grid.getAttribute('data-render-ms')) || 0),
      filtrados: Number((await grid.getAttribute('data-filtered')) || 0),
      pagina: Number((await grid.getAttribute('data-page')) || 0),
      total: Number((await grid.getAttribute('data-total')) || 0),
      dom: (await this.driver.findElements(By.css('#product-grid .card'))).length
    };
  }

  async measure(name, action, waitFor, limit = LIMIT_ACTION_MS) {
    const started = performance.now();
    await action();
    if (waitFor) await waitFor();
    const wallMs = Math.round(performance.now() - started);
    const data = await this.gridData();
    this.results.push({ prueba: name, wall_ms: wallMs, limite_ms: limit, ...data });
    console.log(`  ${name}: ${wallMs} ms (render JS ${data.render_ms} ms, filtrados ${data.filtrados}, DOM ${data.dom})`);
    assert.ok(data.render_ms < limit, `${name}: render JS demasiado lento`);
    assert.ok(data.dom <= 100, `${name}: demasiadas tarjetas en el DOM`);
    return data;
  }

  async run() {
    const d = this.driver;

    // Login previo.
    await d.get(`${this.baseUrl}/index.html`);
    await d.wait(() => d.findElement(By.id('login-form')).then((e) => e.isDisplayed()), 10000);
    await d.findElement(By.id('username')).sendKeys('admin');
    await d.findElement(By.id('password')).sendKeys('1234');
    await d.findElement(By.id('login-btn')).click();
    await d.wait(() => d.findElement(By.id('product-grid')).then((e) => e.isDisplayed()), 10000);

    // 1. Carga del dataset.
    const started = performance.now();
    await d.get(`${this.baseUrl}/products.html?dataset=100k`);
    await d.wait(async () => {
      const info = await d.findElement(By.id('dataset-info'));
      return (await info.getAttribute('data-ready')) === '1';
    }, 40000);
    const loadMs = Math.round(performance.now() - started);
    const info = await d.findElement(By.id('dataset-info'));
    const jsMs = Number(await info.getAttribute('data-load-ms'));
    const total = Number(await info.getAttribute('data-total'));

    assert.equal(total, 100000);
    assert.ok(loadMs < LIMIT_LOAD_MS, 'carga demasiado lenta');
    this.results.push({
      prueba: 'carga_dataset_100k',
      wall_ms: loadMs,
      render_ms: jsMs,
      limite_ms: LIMIT_LOAD_MS,
      total
    });
    console.log(`  carga_dataset_100k: ${loadMs} ms (JS ${jsMs} ms, ${total} registros)`);

    let state = await this.gridData();
    assert.equal(state.total, 100000);
    assert.equal(state.dom, PAGE_SIZE);
    assert.match(await info.getText(), /100000 registros/);
    await this.shot('01_carga');

    // 2. Búsqueda.
    const search = await d.findElement(By.id('search-input'));
    let data = await this.measure('buscar_laptop', () => search.sendKeys('laptop'));
    assert.ok(data.filtrados > 0 && data.filtrados < 1000);
    await this.shot('02_busqueda');

    // 3. Filtro.
    data = await this.measure('filtrar_tecnologia', async () => {
      await search.clear();
      await new Select(await d.findElement(By.id('category-filter'))).selectByValue('Tecnología');
    });
    assert.ok(data.filtrados > 0 && data.filtrados < 100000);
    await this.shot('03_filtro');

    // 4. Orden sobre el conjunto filtrado.
    await this.measure('ordenar_precio_desc', async () =>
      new Select(await d.findElement(By.id('sort-select'))).selectByValue('price-desc'));
    await this.shot('04_orden');

    // 5. Orden sobre los 100.000 registros.
    await this.measure('ordenar_nombre_100k', async () => {
      await new Select(await d.findElement(By.id('category-filter'))).selectByValue('all');
      await new Select(await d.findElement(By.id('sort-select'))).selectByValue('name');
    });
    await this.shot('05_orden_100k');

    // 6. Página de 100 elementos.
    await this.measure('pagina_de_100', async () =>
      new Select(await d.findElement(By.id('page-size'))).selectByValue('100'), async () => {
        await d.wait(async () => (await d.findElements(By.css('#product-grid .card'))).length === 100, 10000);
      });
    assert.equal((await this.gridData()).dom, 100);
    await this.shot('06_pagina_100');

    // 7. Siguiente página.
    await this.measure('siguiente_pagina', () =>
      d.findElement(By.id('next-page')).click(), async () => {
        await d.wait(async () => {
          const grid = await d.findElement(By.id('product-grid'));
          return (await grid.getAttribute('data-page')) === '2';
        }, 10000);
      });
    state = await this.gridData();
    assert.equal(state.dom, 100);
    assert.equal(state.pagina, 2);
    await this.shot('07_pagina_2');

    fs.writeFileSync(RESULTADOS, JSON.stringify({
      fecha: new Date().toISOString(),
      registros: 100000,
      mediciones: this.results
    }, null, 2), 'utf8');
    console.log('\nResumen guardado en', RESULTADOS);
  }
}

async function run() {
  ensureData();
  fs.mkdirSync(CAPTURAS, { recursive: true });
  const server = await startServer();
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  let driver;

  try {
    driver = await makeDriver();
    await new PruebaSobrecarga(driver, baseUrl).run();
    console.log('\n✅ Test de sobrecarga JS superado');
  } finally {
    if (driver) await driver.quit();
    server.close();
  }
}

run().catch((error) => {
  console.error('❌ Test de sobrecarga JS fallido:', error);
  process.exitCode = 1;
});
