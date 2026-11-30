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

    def pause(self):
        speed = os.getenv("MINITIENDA_SPEED", "rapida").lower()
        delays = {"rapida": 0.0, "fast": 0.0, "normal": 1.2, "lenta": 2.5, "slow": 2.5}
        delay = delays.get(speed, 0.0)
        if delay > 0:
            time.sleep(delay)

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
        self.shot("01_login")

        # 2. Login incorrecto -> mensaje de error
        driver.find_element(By.ID, "username").send_keys("admin")
        driver.find_element(By.ID, "password").send_keys("mala")
        driver.find_element(By.ID, "login-btn").click()
        self.wait.until(EC.visibility_of_element_located((By.ID, "error-message")))
        self.assertIn("incorrectos", driver.find_element(By.ID, "error-message").text)
        self.shot("02_login_error")

        # 3. Login correcto -> catálogo
        password = driver.find_element(By.ID, "password")
        password.clear()
        password.send_keys("1234")
        driver.find_element(By.ID, "login-btn").click()
        self.wait.until(EC.visibility_of_element_located((By.ID, "product-grid")))
        self.wait.until(
            lambda d: len(d.find_elements(By.CSS_SELECTOR, "#product-grid .card")) == 8
        )
        self.assertIn("Administrador", driver.find_element(By.ID, "user-name").text)
        self.shot("03_productos")

        # 4. Búsqueda
        driver.find_element(By.ID, "search-input").send_keys("laptop")
        self.wait.until(
            lambda d: len(d.find_elements(By.CSS_SELECTOR, "#product-grid .card")) == 1
        )
        self.shot("04_busqueda")

        # 5. Ordenar por precio (de mayor a menor)
        driver.find_element(By.ID, "search-input").clear()
        Select(driver.find_element(By.ID, "sort-select")).select_by_value("price-desc")
        self.wait.until(
            lambda d: d.find_element(By.CSS_SELECTOR, "#product-grid .card h2").text
            == "Laptop Pro 14"
        )
        self.shot("05_ordenado")

        # 6. Agregar productos al carrito y abrir el carrito
        driver.find_element(
            By.CSS_SELECTOR, '#product-grid .card[data-id="1"] .add-to-cart-btn'
        ).click()
        driver.find_element(
            By.CSS_SELECTOR, '#product-grid .card[data-id="2"] .add-to-cart-btn'
        ).click()
        self.wait.until(
            lambda d: d.find_element(By.ID, "cart-count").text == "2"
        )
        driver.find_element(By.ID, "cart-btn").click()
        self.wait.until(EC.visibility_of_element_located((By.ID, "cart-drawer")))
        self.assertEqual(
            len(driver.find_elements(By.CSS_SELECTOR, "#cart-items .cart-item")), 2
        )
        self.assertEqual(driver.find_element(By.ID, "cart-total").text, "$1,549.49")
        self.shot("06_carrito")

        # 7. Dar a pagar -> llenar formulario de datos personales
        driver.find_element(By.ID, "checkout-btn").click()
        self.wait.until(
            EC.visibility_of_element_located((By.ID, "checkout-form-section"))
        )
        driver.find_element(By.ID, "buyer-name").send_keys("Ana Torres")
        driver.find_element(By.ID, "buyer-email").send_keys("ana@ejemplo.com")
        driver.find_element(By.ID, "buyer-address").send_keys("Av. Principal 123")
        driver.find_element(By.ID, "buyer-phone").send_keys("+56 9 1234 5678")
        self.shot("07_formulario_pago")

        # 8. Confirmar compra -> voucher de felicidades
        driver.find_element(By.ID, "confirm-purchase-btn").click()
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
        self.assertEqual(driver.find_element(By.ID, "cart-count").text, "0")
        self.shot("08_voucher")

        # 9. Cerrar carrito y Logout -> vuelve al login
        driver.find_element(By.ID, "continue-shopping-btn").click()
        self.wait.until(EC.invisibility_of_element_located((By.ID, "cart-drawer")))
        driver.find_element(By.ID, "logout-btn").click()
        self.wait.until(EC.visibility_of_element_located((By.ID, "login-form")))
        self.shot("09_logout")

        # 10. Usuario demo no puede agregar productos al carrito
        driver.find_element(By.ID, "username").send_keys("demo")
        driver.find_element(By.ID, "password").send_keys("demo123")
        driver.find_element(By.ID, "login-btn").click()
        self.wait.until(EC.visibility_of_element_located((By.ID, "product-grid")))
        self.wait.until(EC.visibility_of_element_located((By.ID, "demo-notice")))
        self.assertIn("no puede agregar productos al carrito", driver.find_element(By.ID, "demo-notice").text)
        first_add_btn = driver.find_element(By.CSS_SELECTOR, "#product-grid .card .add-to-cart-btn")
        self.assertFalse(first_add_btn.is_enabled())
        self.assertEqual(driver.find_element(By.ID, "cart-count").text, "0")
        self.shot("10_demo_sin_carrito")


if __name__ == "__main__":
    unittest.main(verbosity=2)
