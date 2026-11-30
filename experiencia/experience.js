/**
 * Experiencia visual con Selenium (JavaScript): mismo recorrido que experience.py.
 * Navegador visible por defecto, elemento resaltado, pausas, capturas en 4 formatos
 * y reporte HTML con reproductor.
 *
 * Uso:
 *   npm install
 *   npm start
 *   node experience.js --headless --pause 0.3 --viewports movil,tableta
 */
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { Builder, By, until } = require('selenium-webdriver');
const { Select } = require('selenium-webdriver/lib/select');
const chrome = require('selenium-webdriver/chrome');
const edge = require('selenium-webdriver/edge');

const HERE = __dirname;
const ROOT = path.resolve(HERE, '..');
const CAPTURAS = path.join(HERE, 'capturas');
const MANIFEST = path.join(HERE, 'manifiesto.json');
const REPORTE = path.join(HERE, 'reporte.html');

const VIEWPORTS = [
  { id: 'escritorio', nombre: 'Escritorio', ancho: 1440, alto: 900, movil: false },
  { id: 'portatil', nombre: 'Portátil', ancho: 1280, alto: 800, movil: false },
  { id: 'tableta', nombre: 'Tableta', ancho: 820, alto: 1180, movil: false },
  { id: 'movil', nombre: 'Móvil', ancho: 390, alto: 844, movil: true }
];

const STYLE_ID = '__demo_style';
const STYLE = `
.selenium-focus-ring { outline:3px solid #f43f5e !important; outline-offset:3px;
  box-shadow:0 0 0 9px rgba(244,63,94,.18) !important; border-radius:9px; }
.selenium-cursor { position:absolute; width:24px; height:24px; margin:-12px 0 0 -12px;
  border:3px solid #fff; border-radius:50%; background:#f43f5e;
  box-shadow:0 3px 10px rgba(0,0,0,.45); z-index:99998; pointer-events:none; }
.selenium-badge { position:fixed; top:14px; left:50%; transform:translateX(-50%);
  z-index:99999; background:#1f2540; color:#fff; padding:10px 18px; border-radius:999px;
  font:600 13px/1.2 "Segoe UI",sans-serif; white-space:nowrap; max-width:92vw;
  overflow:hidden; text-overflow:ellipsis; box-shadow:0 8px 24px rgba(0,0,0,.3); pointer-events:none; }
`;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8'
};

function args() {
  const get = (name, fallback) => {
    const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
    return hit ? hit.split('=').slice(1).join('=') : fallback;
  };
  return {
    headless: process.argv.includes('--headless'),
    browser: get('browser', 'chrome'),
    pause: Number(get('pause', '0.7')) * 1000,
    viewports: get('viewports', VIEWPORTS.map((v) => v.id).join(',')).split(',')
  };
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

async function makeDriver(headless, browser) {
  const options = browser === 'chrome' ? new chrome.Options() : new edge.Options();
  if (headless) options.addArguments('--headless=new');
  options.addArguments('--disable-gpu', '--window-size=1500,1000', '--no-sandbox');
  const builder = new Builder().forBrowser(browser);
  if (browser === 'chrome') builder.setChromeOptions(options);
  else builder.setEdgeOptions(options);
  const driver = await builder.build();
  try {
    await driver.createCDPConnection('page');
  } catch (e) {
    console.log('CDP no disponible; se usará el tamaño de ventana.');
  }
  return driver;
}

class Experiencia {
  constructor(driver, baseUrl, pause) {
    this.driver = driver;
    this.baseUrl = baseUrl;
    this.pause = pause;
    this.steps = [];
    this.viewports = [];
  }

  async preparePage() {
    await this.driver.executeScript(`
      if (!document.getElementById(arguments[0])) {
        var s = document.createElement('style');
        s.id = arguments[0]; s.textContent = arguments[1];
        document.head.appendChild(s);
      }
    `, STYLE_ID, STYLE);
  }

  async badge(text) {
    await this.driver.executeScript(`
      var b = document.getElementById('__demo_badge');
      if (!b) { b = document.createElement('div'); b.id = '__demo_badge';
                b.className = 'selenium-badge'; document.body.appendChild(b); }
      b.textContent = arguments[0];
    `, text);
  }

  async clearMarks() {
    await this.driver.executeScript(`
      document.querySelectorAll('.selenium-focus-ring').forEach(function (e) {
        e.classList.remove('selenium-focus-ring');
      });
      var c = document.getElementById('__demo_cursor');
      if (c) c.remove();
    `);
  }

  async focus(element) {
    await this.driver.executeScript(`
      var el = arguments[0];
      el.scrollIntoView({block:'center', inline:'center', behavior:'instant'});
      el.classList.add('selenium-focus-ring');
      var c = document.getElementById('__demo_cursor');
      if (!c) { c = document.createElement('div'); c.id = '__demo_cursor';
                c.className = 'selenium-cursor'; document.body.appendChild(c); }
      var r = el.getBoundingClientRect();
      c.style.left = (r.left + r.width / 2 + window.scrollX) + 'px';
      c.style.top = (r.top + r.height / 2 + window.scrollY) + 'px';
    `, element);
  }

  async setViewport(vp) {
    try {
      if (!this.driver._cdpConnection) await this.driver.createCDPConnection('page');
      await this.driver._cdpConnection.send('Emulation.setDeviceMetricsOverride', {
        width: vp.ancho, height: vp.alto, deviceScaleFactor: 1, mobile: vp.movil
      });
    } catch (e) {
      await this.driver.manage().window().setRect({ width: vp.ancho, height: vp.alto, x: 0, y: 0 });
    }
  }

  async step(vp, index, key, title, description, target, action) {
    await this.preparePage();
    await this.badge(title);
    await this.clearMarks();
    if (target) await this.focus(target);
    if (action) await action();
    await this.driver.sleep(this.pause);

    const archivo = `${vp.id}_${String(index).padStart(2, '0')}_${key}.png`;
    fs.writeFileSync(
      path.join(CAPTURAS, archivo),
      Buffer.from(await this.driver.takeScreenshot(), 'base64')
    );
    this.steps.push({
      indice: index,
      viewport: vp.id,
      viewportNombre: vp.nombre,
      titulo: title,
      descripcion: description,
      archivo
    });
    console.log(`  [${vp.nombre}] paso ${String(index).padStart(2, '0')}: ${title}`);
  }

  async runViewport(vp) {
    const d = this.driver;
    console.log(`\n▶ Formato ${vp.nombre} (${vp.ancho}×${vp.alto})`);

    await this.setViewport(vp);
    await d.get(`${this.baseUrl}/index.html`);
    await d.executeScript('localStorage.clear();');
    await d.get(`${this.baseUrl}/index.html`);
    await this.setViewport(vp);
    await d.wait(until.elementIsVisible(await d.findElement(By.id('login-form'))), 10000);

    const real = await d.executeScript('return [window.innerWidth, window.innerHeight];');
    this.viewports.push({
      id: vp.id, nombre: vp.nombre, ancho: vp.ancho, alto: vp.alto, real
    });

    await this.step(vp, 1, 'acceso', '1. Pantalla de acceso',
      'La app carga el formulario de login desde cero.');

    const usuario = await d.findElement(By.id('username'));
    await this.step(vp, 2, 'usuario', '2. Escribir usuario',
      "El foco resalta el campo de usuario mientras Selenium escribe 'admin'.",
      usuario, async () => usuario.sendKeys('admin'));

    const password = await d.findElement(By.id('password'));
    const enviar = await d.findElement(By.id('login-btn'));

    await this.step(vp, 3, 'error', '3. Credenciales incorrectas',
      'Se escribe una clave inválida, se pulsa Entrar y se resalta el error.',
      password, async () => {
        await password.sendKeys('mala');
        await enviar.click();
        const error = await d.wait(
          until.elementIsVisible(await d.findElement(By.id('error-message'))), 10000
        );
        await d.sleep(150);
        await this.focus(error);
      });

    await this.step(vp, 4, 'catalogo', '4. Acceso al catálogo',
      'Con credenciales válidas se carga el catálogo de 8 productos.',
      await d.findElement(By.id('login-btn')), async () => {
        const campo = await d.findElement(By.id('password'));
        await campo.clear();
        await campo.sendKeys('1234');
        await d.findElement(By.id('login-btn')).click();
        await d.wait(until.elementIsVisible(await d.findElement(By.id('product-grid'))), 10000);
        await d.wait(async () => (await d.findElements(By.css('#product-grid .card'))).length === 8, 10000);
        await d.sleep(150);
        await this.focus(await d.findElement(By.id('result-count')));
      });

    const busqueda = await d.findElement(By.id('search-input'));
    await this.step(vp, 5, 'busqueda', "5. Buscar 'laptop'",
      'La búsqueda en vivo filtra el catálogo a un solo resultado.',
      busqueda, async () => {
        await busqueda.sendKeys('laptop');
        await d.wait(async () => (await d.findElements(By.css('#product-grid .card'))).length === 1, 10000);
      });

    await this.step(vp, 6, 'filtro', '6. Filtrar por Tecnología',
      "Se limpia la búsqueda y se elige la categoría 'Tecnología' (3 productos).",
      await d.findElement(By.id('category-filter')), async () => {
        await busqueda.clear();
        await new Select(await d.findElement(By.id('category-filter'))).selectByValue('Tecnología');
        await d.wait(async () => (await d.findElements(By.css('#product-grid .card'))).length === 3, 10000);
      });

    await this.step(vp, 7, 'orden', '7. Ordenar por precio',
      'El listado se ordena de mayor a menor precio.',
      await d.findElement(By.id('sort-select')), async () => {
        await new Select(await d.findElement(By.id('sort-select'))).selectByValue('price-desc');
        await d.wait(async () => {
          const title = await d.findElement(By.css('#product-grid .card h2')).getText();
          return title === 'Laptop Pro 14';
        }, 10000);
      });

    await this.step(vp, 8, 'salir', '8. Cerrar sesión',
      'Se pulsa Salir y la app vuelve a la pantalla de acceso.',
      await d.findElement(By.id('logout-btn')), async () => {
        await d.findElement(By.id('logout-btn')).click();
        await d.wait(until.elementIsVisible(await d.findElement(By.id('login-form'))), 10000);
      });
  }

  saveManifest() {
    const manifest = {
      generado: new Date().toISOString(),
      fuente: 'JavaScript',
      viewports: this.viewports,
      pasos: this.steps
    };
    fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2), 'utf8');
    return MANIFEST;
  }
}

function generarReporte() {
  const python = process.platform === 'win32' ? 'python' : 'python3';
  const result = spawnSync(python, [path.join(HERE, 'generar_reporte.py'),
    '--manifest', MANIFEST, '--output', REPORTE], { encoding: 'utf8' });
  if (result.status === 0) {
    console.log('Reporte:', REPORTE);
  } else {
    console.log('No se pudo generar el reporte automáticamente:', result.stderr || result.error);
    console.log('Ejecuta manualmente: python generar_reporte.py');
  }
}

async function run() {
  const config = args();
  const selected = VIEWPORTS.filter((v) => config.viewports.includes(v.id));
  if (!selected.length) throw new Error('No se seleccionó ningún formato de pantalla válido');

  fs.mkdirSync(CAPTURAS, { recursive: true });
  const server = await startServer();
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  let driver;

  try {
    driver = await makeDriver(config.headless, config.browser);
    const demo = new Experiencia(driver, baseUrl, config.pause);
    for (const vp of selected) await demo.runViewport(vp);
    demo.saveManifest();
    generarReporte();
    console.log(`\n✅ ${demo.steps.length} capturas en ${CAPTURAS}`);
    console.log('Abre reporte.html y pulsa Reproducir.');
  } finally {
    if (driver) await driver.quit();
    server.close();
  }
}

run().catch((error) => {
  console.error('❌ Experiencia fallida:', error);
  process.exitCode = 1;
});
