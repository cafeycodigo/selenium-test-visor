/**
 * Test de navegación end-to-end con Selenium (JavaScript).
 * Arranca un servidor estático propio y guarda capturas en screenshots/
 * con prefijo "js_".
 *
 * Uso:
 *   npm install
 *   npm test
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { Builder, By, until } = require('selenium-webdriver');
const { Select } = require('selenium-webdriver/lib/select');
const chrome = require('selenium-webdriver/chrome');
const edge = require('selenium-webdriver/edge');

const ROOT = path.resolve(__dirname, '../..');
const SCREENSHOTS = path.join(ROOT, 'screenshots');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png'
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
      const filePath = path.resolve(ROOT, relative);

      if (!filePath.startsWith(ROOT + path.sep)) {
        res.writeHead(403).end('Forbidden');
        return;
      }

      fs.readFile(filePath, (error, data) => {
        if (error) {
          res.writeHead(404).end('Not found');
          return;
        }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' });
        res.end(data);
      });
    });

    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

async function makeDriver() {
  const headless = process.env.MINITIENDA_HEADLESS !== '0';
  const forced = (process.env.MINITIENDA_BROWSER || '').toLowerCase();
  const candidates = ['chrome', 'edge'].filter((name) => !forced || name === forced);
  const errors = [];

  for (const browser of candidates) {
    try {
      const options = browser === 'chrome' ? new chrome.Options() : new edge.Options();
      if (headless) options.addArguments('--headless=new');
      options.addArguments('--disable-gpu', '--window-size=1280,900', '--no-sandbox');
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

function getDelayMs() {
  const speed = (process.env.MINITIENDA_SPEED || 'rapida').toLowerCase();
  const delays = { rapida: 0, fast: 0, normal: 1200, lenta: 2500, slow: 2500 };
  return delays[speed] || 0;
}

async function pause(factor = 1) {
  const ms = Math.round(getDelayMs() * factor);
  if (ms > 0) await new Promise((resolve) => setTimeout(resolve, ms));
}

async function mark(driver, element, label) {
  await driver.executeScript(`
    const el = arguments[0];
    const text = arguments[1];
    document.querySelectorAll('[data-selenium-active]').forEach((prev) => {
      prev.style.outline = '';
      prev.style.boxShadow = '';
      prev.removeAttribute('data-selenium-active');
    });
    if (el) {
      el.scrollIntoView({ behavior: 'instant', block: 'center' });
      el.setAttribute('data-selenium-active', '1');
      el.style.outline = '3px solid #f59e0b';
      el.style.boxShadow = '0 0 0 6px rgba(245, 158, 11, 0.35)';
    }
    let banner = document.getElementById('selenium-status-banner');
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'selenium-status-banner';
      Object.assign(banner.style, {
        position: 'fixed',
        top: '12px',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: '99999',
        background: '#111827',
        color: '#fef08a',
        border: '2px solid #f59e0b',
        padding: '8px 16px',
        borderRadius: '999px',
        fontFamily: 'Segoe UI, sans-serif',
        fontSize: '13px',
        fontWeight: '700',
        boxShadow: '0 8px 24px rgba(0,0,0,0.28)',
        pointerEvents: 'none'
      });
      document.body.appendChild(banner);
    }
    banner.textContent = '🤖 Selenium: ' + text;
  `, element, label);
  await pause(0.5);
}

async function shot(driver, name) {
  await pause();
  const file = path.join(SCREENSHOTS, `js_${name}.png`);
  fs.writeFileSync(file, Buffer.from(await driver.takeScreenshot(), 'base64'));
  console.log('Captura guardada:', file);
}

async function waitForCards(driver, count) {
  await driver.wait(async () => {
    const cards = await driver.findElements(By.css('#product-grid .card'));
    return cards.length === count;
  }, 10000, `Se esperaban ${count} tarjetas`);
}

async function run() {
  fs.mkdirSync(SCREENSHOTS, { recursive: true });
  const server = await startServer();
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  let driver;

  try {
    driver = await makeDriver();

    // 1. Pantalla de login
    await driver.get(`${baseUrl}/index.html`);
    await driver.wait(until.elementIsVisible(await driver.findElement(By.id('login-form'))), 10000);
    await shot(driver, '01_login');

    // 2. Login incorrecto
    await driver.findElement(By.id('username')).sendKeys('admin');
    await driver.findElement(By.id('password')).sendKeys('mala');
    await driver.findElement(By.id('login-btn')).click();
    const errorBox = await driver.wait(
      until.elementIsVisible(await driver.findElement(By.id('error-message'))),
      10000
    );
    assert.match(await errorBox.getText(), /incorrectos/);
    await shot(driver, '02_login_error');

    // 3. Login correcto -> catálogo
    const password = await driver.findElement(By.id('password'));
    await password.clear();
    await password.sendKeys('1234');
    await driver.findElement(By.id('login-btn')).click();
    await driver.wait(until.elementIsVisible(await driver.findElement(By.id('product-grid'))), 10000);
    await waitForCards(driver, 8);
    const userName = await driver.findElement(By.id('user-name')).getText();
    assert.match(userName, /Administrador/);
    await shot(driver, '03_productos');

    // 4. Búsqueda
    await driver.findElement(By.id('search-input')).sendKeys('laptop');
    await waitForCards(driver, 1);
    await shot(driver, '04_busqueda');

    // 5. Orden por precio descendente
    await driver.findElement(By.id('search-input')).clear();
    await new Select(await driver.findElement(By.id('sort-select'))).selectByValue('price-desc');
    await driver.wait(async () => {
      const title = await driver.findElement(By.css('#product-grid .card h2')).getText();
      return title === 'Laptop Pro 14';
    }, 10000);
    await shot(driver, '05_ordenado');

    // 6. Agregar productos al carrito y abrir el carrito
    await driver.findElement(By.css('#product-grid .card[data-id="1"] .add-to-cart-btn')).click();
    await driver.findElement(By.css('#product-grid .card[data-id="2"] .add-to-cart-btn')).click();
    await driver.wait(async () => {
      return (await driver.findElement(By.id('cart-count')).getText()) === '2';
    }, 10000);
    await driver.findElement(By.id('cart-btn')).click();
    await driver.wait(until.elementIsVisible(await driver.findElement(By.id('cart-drawer'))), 10000);
    const cartItems = await driver.findElements(By.css('#cart-items .cart-item'));
    assert.equal(cartItems.length, 2);
    assert.equal(await driver.findElement(By.id('cart-total')).getText(), '$1,549.49');
    await shot(driver, '06_carrito');

    // 7. Dar a pagar -> navega a checkout.html y llena formulario de datos personales
    const checkoutBtn = await driver.findElement(By.id('checkout-btn'));
    await mark(driver, checkoutBtn, 'Haciendo clic en Pagar ahora (ir a checkout.html)');
    await checkoutBtn.click();
    await driver.wait(until.urlContains('checkout.html'), 10000);
    await driver.wait(
      until.elementIsVisible(await driver.findElement(By.id('checkout-form-section'))),
      10000
    );
    assert.equal(await driver.findElement(By.id('checkout-total')).getText(), '$1,549.49');

    const nameEl = await driver.findElement(By.id('buyer-name'));
    await mark(driver, nameEl, 'Ingresando nombre completo');
    await nameEl.sendKeys('Ana Torres');
    const emailEl = await driver.findElement(By.id('buyer-email'));
    await mark(driver, emailEl, 'Ingresando correo electrónico');
    await emailEl.sendKeys('ana@ejemplo.com');
    const addrEl = await driver.findElement(By.id('buyer-address'));
    await mark(driver, addrEl, 'Ingresando dirección de envío');
    await addrEl.sendKeys('Av. Principal 123');
    const phoneEl = await driver.findElement(By.id('buyer-phone'));
    await mark(driver, phoneEl, 'Ingresando teléfono');
    await phoneEl.sendKeys('+56 9 1234 5678');
    await shot(driver, '07_formulario_pago');

    // 8. Confirmar compra -> voucher de felicidades
    const confirmBtn = await driver.findElement(By.id('confirm-purchase-btn'));
    await mark(driver, confirmBtn, 'Haciendo clic en Confirmar compra');
    await confirmBtn.click();
    const confirmation = await driver.wait(
      until.elementIsVisible(await driver.findElement(By.id('checkout-confirmation'))),
      10000
    );
    const confirmationText = await confirmation.getText();
    assert.match(confirmationText, /¡Felicidades por tu compra!/);
    assert.match(confirmationText, /Total pagado: \$1,549\.49/);
    assert.match(confirmationText, /Ana Torres/);
    await shot(driver, '08_voucher');

    // 9. Volver al catálogo y Logout
    const contBtn = await driver.findElement(By.id('continue-shopping-btn'));
    await mark(driver, contBtn, 'Volviendo al catálogo (products.html)');
    await contBtn.click();
    await driver.wait(until.urlContains('products.html'), 10000);
    await driver.wait(until.elementIsVisible(await driver.findElement(By.id('product-grid'))), 10000);
    assert.equal(await driver.findElement(By.id('cart-count')).getText(), '0');
    const logoutBtn = await driver.findElement(By.id('logout-btn'));
    await mark(driver, logoutBtn, 'Cerrando sesión (Salir)');
    await logoutBtn.click();
    await driver.wait(until.elementIsVisible(await driver.findElement(By.id('login-form'))), 10000);
    await shot(driver, '09_logout');

    // 10. Usuario demo no puede agregar productos al carrito
    await driver.findElement(By.id('username')).sendKeys('demo');
    await driver.findElement(By.id('password')).sendKeys('demo123');
    await driver.findElement(By.id('login-btn')).click();
    await driver.wait(until.elementIsVisible(await driver.findElement(By.id('product-grid'))), 10000);
    const demoNotice = await driver.wait(
      until.elementIsVisible(await driver.findElement(By.id('demo-notice'))),
      10000
    );
    assert.match(await demoNotice.getText(), /no puede agregar productos al carrito/);
    const firstAddBtn = await driver.findElement(By.css('#product-grid .card .add-to-cart-btn'));
    assert.equal(await firstAddBtn.isEnabled(), false);
    assert.equal(await driver.findElement(By.id('cart-count')).getText(), '0');
    await shot(driver, '10_demo_sin_carrito');

    console.log('\n✅ Test de navegación JS superado');
  } finally {
    if (driver) await driver.quit();
    server.close();
  }
}

run().catch((error) => {
  console.error('❌ Test de navegación JS fallido:', error);
  process.exitCode = 1;
});
