"""Test de navegación end-to-end con Selenium (Python).

Arranca un servidor estático propio, abre la app en un navegador headless
y guarda capturas en la carpeta screenshots/ con prefijo "python_".

Uso:
    pip install -r tests/python/requirements.txt
    python -m unittest discover -s tests/python -v
"""

import os
import threading
import time
import unittest
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from selenium import webdriver
from selenium.webdriver.chrome.options import Options as ChromeOptions
from selenium.webdriver.common.by import By
from selenium.webdriver.edge.options import Options as EdgeOptions
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import Select, WebDriverWait

ROOT = Path(__file__).resolve().parents[2]
SCREENSHOTS = ROOT / "screenshots"


class QuietHandler(SimpleHTTPRequestHandler):
    """Sirve archivos del proyecto sin llenar la consola de logs."""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def log_message(self, fmt, *args):
        pass


class QuietServer(ThreadingHTTPServer):
    """Ignora los ConnectionResetError al cerrar el navegador."""

    def handle_error(self, request, client_address):
        import sys

        if isinstance(sys.exc_info()[1], ConnectionResetError):
            return
        super().handle_error(request, client_address)


def make_driver():
    """Crea Chrome o Edge en headless. Selenium Manager busca el driver."""
    headless = os.getenv("MINITIENDA_HEADLESS", "1") != "0"
    forced = os.getenv("MINITIENDA_BROWSER", "").lower()
    candidates = [forced] if forced in ("chrome", "edge") else ["chrome", "edge"]
    errors = []

    for browser in candidates:
        try:
            options = ChromeOptions() if browser == "chrome" else EdgeOptions()
            if headless:
                options.add_argument("--headless=new")
            options.add_argument("--disable-gpu")
            options.add_argument("--window-size=1280,900")
            options.add_argument("--no-sandbox")

            if browser == "chrome":
                return webdriver.Chrome(options=options)
            return webdriver.Edge(options=options)
        except Exception as exc:  # pragma: no cover - depende del equipo
            errors.append(f"{browser}: {exc}")

    raise RuntimeError("No se pudo iniciar ningún navegador. " + " | ".join(errors))


class TestNavegacionTienda(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = QuietServer(("127.0.0.1", 0), QuietHandler)
        cls.base_url = f"http://127.0.0.1:{cls.server.server_address[1]}"
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()

        SCREENSHOTS.mkdir(exist_ok=True)
        cls.driver = make_driver()
        cls.wait = WebDriverWait(cls.driver, 10)

    @classmethod
    def tearDownClass(cls):
        cls.driver.quit()
        cls.server.shutdown()
        cls.server.server_close()

    def pause(self, factor=1.0):
        speed = os.getenv("MINITIENDA_SPEED", "rapida").lower()
        delays = {"rapida": 0.0, "fast": 0.0, "normal": 1.2, "lenta": 2.5, "slow": 2.5}
        delay = delays.get(speed, 0.0) * factor
        if delay > 0:
            time.sleep(delay)

    def mark(self, element, label):
        """Resalta el elemento activo y muestra un cartel con la acción en curso."""
        self.driver.execute_script(
            """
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
            """,
            element,
            label,
        )
        self.pause(0.5)

    def shot(self, name):
        self.pause()
        path = SCREENSHOTS / f"python_{name}.png"
        self.driver.save_screenshot(str(path))
        print(f"\nCaptura guardada: {path}")
        return path

    def test_flujo_login_busqueda_orden_y_logout(self):
        driver = self.driver

        # 1. Pantalla de login
        driver.get(f"{self.base_url}/index.html")
        self.wait.until(EC.visibility_of_element_located((By.ID, "login-form")))
        self.mark(driver.find_element(By.ID, "login-form"), "Abriendo pantalla de login")
        self.shot("01_login")

        # 2. Login incorrecto -> mensaje de error
        user_el = driver.find_element(By.ID, "username")
        self.mark(user_el, "Escribiendo usuario 'admin'")
        user_el.send_keys("admin")
        pass_el = driver.find_element(By.ID, "password")
        self.mark(pass_el, "Escribiendo contraseña incorrecta")
        pass_el.send_keys("mala")
        login_btn = driver.find_element(By.ID, "login-btn")
        self.mark(login_btn, "Haciendo clic en Entrar")
        login_btn.click()
        self.wait.until(EC.visibility_of_element_located((By.ID, "error-message")))
        self.assertIn("incorrectos", driver.find_element(By.ID, "error-message").text)
        self.shot("02_login_error")

        # 3. Login correcto -> catálogo
        password = driver.find_element(By.ID, "password")
        self.mark(password, "Corrigiendo contraseña a '1234'")
        password.clear()
        password.send_keys("1234")
        login_btn = driver.find_element(By.ID, "login-btn")
        self.mark(login_btn, "Iniciando sesión como Administrador")
        login_btn.click()
        self.wait.until(EC.visibility_of_element_located((By.ID, "product-grid")))
        self.wait.until(
            lambda d: len(d.find_elements(By.CSS_SELECTOR, "#product-grid .card")) == 8
        )
        self.assertIn("Administrador", driver.find_element(By.ID, "user-name").text)
        self.shot("03_productos")

        # 4. Búsqueda
        search_el = driver.find_element(By.ID, "search-input")
        self.mark(search_el, "Buscando 'laptop'")
        search_el.send_keys("laptop")
        self.wait.until(
            lambda d: len(d.find_elements(By.CSS_SELECTOR, "#product-grid .card")) == 1
        )
        self.shot("04_busqueda")

        # 5. Ordenar por precio (de mayor a menor)
        search_el = driver.find_element(By.ID, "search-input")
        search_el.clear()
        sort_el = driver.find_element(By.ID, "sort-select")
        self.mark(sort_el, "Ordenando por precio: mayor a menor")
        Select(sort_el).select_by_value("price-desc")
        self.wait.until(
            lambda d: d.find_element(By.CSS_SELECTOR, "#product-grid .card h2").text
            == "Laptop Pro 14"
        )
        self.shot("05_ordenado")

        # 6. Agregar productos al carrito y abrir el carrito
        add_1 = driver.find_element(
            By.CSS_SELECTOR, '#product-grid .card[data-id="1"] .add-to-cart-btn'
        )
        self.mark(add_1, "Agregando Laptop Pro 14 al carrito")
        add_1.click()
        add_2 = driver.find_element(
            By.CSS_SELECTOR, '#product-grid .card[data-id="2"] .add-to-cart-btn'
        )
        self.mark(add_2, "Agregando Auriculares al carrito")
        add_2.click()
        self.wait.until(
            lambda d: d.find_element(By.ID, "cart-count").text == "2"
        )
        cart_btn = driver.find_element(By.ID, "cart-btn")
        self.mark(cart_btn, "Abriendo carrito de compras")
        cart_btn.click()
        self.wait.until(EC.visibility_of_element_located((By.ID, "cart-drawer")))
        self.assertEqual(
            len(driver.find_elements(By.CSS_SELECTOR, "#cart-items .cart-item")), 2
        )
        self.assertEqual(driver.find_element(By.ID, "cart-total").text, "$1,549.49")
        self.shot("06_carrito")

        # 7. Dar a pagar -> navega a checkout.html y llena datos personales
        checkout_btn = driver.find_element(By.ID, "checkout-btn")
        self.mark(checkout_btn, "Haciendo clic en Pagar ahora (ir a checkout.html)")
        checkout_btn.click()
        self.wait.until(EC.url_contains("checkout.html"))
        self.wait.until(
            EC.visibility_of_element_located((By.ID, "checkout-form-section"))
        )
        self.assertEqual(driver.find_element(By.ID, "checkout-total").text, "$1,549.49")

        name_el = driver.find_element(By.ID, "buyer-name")
        self.mark(name_el, "Ingresando nombre completo")
        name_el.send_keys("Ana Torres")
        email_el = driver.find_element(By.ID, "buyer-email")
        self.mark(email_el, "Ingresando correo electrónico")
        email_el.send_keys("ana@ejemplo.com")
        addr_el = driver.find_element(By.ID, "buyer-address")
        self.mark(addr_el, "Ingresando dirección de envío")
        addr_el.send_keys("Av. Principal 123")
        phone_el = driver.find_element(By.ID, "buyer-phone")
        self.mark(phone_el, "Ingresando teléfono")
        phone_el.send_keys("+56 9 1234 5678")
        self.shot("07_formulario_pago")

        # 8. Confirmar compra -> voucher de felicidades
        confirm_btn = driver.find_element(By.ID, "confirm-purchase-btn")
        self.mark(confirm_btn, "Haciendo clic en Confirmar compra")
        confirm_btn.click()
        self.wait.until(
            EC.visibility_of_element_located((By.ID, "checkout-confirmation"))
        )
        self.assertIn(
            "¡Felicidades por tu compra!",
            driver.find_element(By.ID, "checkout-confirmation").text,
        )
        self.assertIn(
            "Total pagado: $1,549.49",
            driver.find_element(By.ID, "confirmation-details").text,
        )
        self.assertIn("Ana Torres", driver.find_element(By.ID, "voucher-buyer").text)
        self.shot("08_voucher")

        # 9. Volver al catálogo y Logout -> vuelve al login
        cont_btn = driver.find_element(By.ID, "continue-shopping-btn")
        self.mark(cont_btn, "Volviendo al catálogo (products.html)")
        cont_btn.click()
        self.wait.until(EC.url_contains("products.html"))
        self.wait.until(EC.visibility_of_element_located((By.ID, "product-grid")))
        self.assertEqual(driver.find_element(By.ID, "cart-count").text, "0")
        logout_btn = driver.find_element(By.ID, "logout-btn")
        self.mark(logout_btn, "Cerrando sesión (Salir)")
        logout_btn.click()
        self.wait.until(EC.visibility_of_element_located((By.ID, "login-form")))
        self.shot("09_logout")

        # 10. Usuario demo no puede agregar productos al carrito
        user_el = driver.find_element(By.ID, "username")
        self.mark(user_el, "Iniciando sesión como usuario 'demo'")
        user_el.send_keys("demo")
        driver.find_element(By.ID, "password").send_keys("demo123")
        login_btn = driver.find_element(By.ID, "login-btn")
        self.mark(login_btn, "Haciendo clic en Entrar (demo)")
        login_btn.click()
        self.wait.until(EC.visibility_of_element_located((By.ID, "product-grid")))
        self.wait.until(EC.visibility_of_element_located((By.ID, "demo-notice")))
        self.assertIn("no puede agregar productos al carrito", driver.find_element(By.ID, "demo-notice").text)
        first_add_btn = driver.find_element(By.CSS_SELECTOR, "#product-grid .card .add-to-cart-btn")
        self.mark(first_add_btn, "Verificando botón deshabilitado para usuario demo")
        self.assertFalse(first_add_btn.is_enabled())
        self.assertEqual(driver.find_element(By.ID, "cart-count").text, "0")
        self.shot("10_demo_sin_carrito")


if __name__ == "__main__":
    unittest.main(verbosity=2)
