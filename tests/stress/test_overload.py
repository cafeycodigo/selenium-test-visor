"""Test de sobrecarga con Selenium: 100.000 productos en el catálogo.

Mide carga, búsqueda, filtro, orden, cambio de tamaño de página y paginación.
Verifica que el DOM nunca contenga más tarjetas que el tamaño de página.

Uso:
    pip install -r tests/stress/requirements.txt
    python tests/stress/generar_datos.py
    python -m unittest discover -s tests/stress -p 'test_overload.py' -v
"""

import json
import threading
import time
import unittest
from datetime import datetime
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from selenium import webdriver
from selenium.webdriver.chrome.options import Options as ChromeOptions
from selenium.webdriver.common.by import By
from selenium.webdriver.edge.options import Options as EdgeOptions
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import Select, WebDriverWait

from generar_datos import OUTPUT as DATA_FILE, generate

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
CAPTURAS = HERE / "capturas"
RESULTADOS = HERE / "resultados_python.json"

TAMANO_PAGINA = 24
LIMITE_CARGA_MS = 25000
LIMITE_ACCION_MS = 5000


class QuietHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def log_message(self, fmt, *args):
        pass


class QuietServer(ThreadingHTTPServer):
    def handle_error(self, request, client_address):
        import sys

        if isinstance(sys.exc_info()[1], ConnectionResetError):
            return
        super().handle_error(request, client_address)


def make_driver():
    errors = []
    for browser in ("chrome", "edge"):
        try:
            options = ChromeOptions() if browser == "chrome" else EdgeOptions()
            options.add_argument("--headless=new")
            options.add_argument("--disable-gpu")
            options.add_argument("--window-size=1366,900")
            options.add_argument("--no-sandbox")
            if browser == "chrome":
                return webdriver.Chrome(options=options)
            return webdriver.Edge(options=options)
        except Exception as exc:
            errors.append(f"{browser}: {exc}")
    raise RuntimeError("No se pudo iniciar ningún navegador. " + " | ".join(errors))


class TestSobrecarga100k(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        if not DATA_FILE.exists():
            print(f"Generando dataset en {DATA_FILE} ...")
            generate()
        CAPTURAS.mkdir(exist_ok=True)

        cls.server = QuietServer(("127.0.0.1", 0), QuietHandler)
        cls.base_url = f"http://127.0.0.1:{cls.server.server_address[1]}"
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()

        cls.driver = make_driver()
        cls.wait = WebDriverWait(cls.driver, 40)
        cls.mediciones = []

    @classmethod
    def tearDownClass(cls):
        cls.driver.quit()
        cls.server.shutdown()
        cls.server.server_close()
        RESULTADOS.write_text(
            json.dumps(
                {
                    "fecha": datetime.now().isoformat(timespec="seconds"),
                    "registros": 100000,
                    "mediciones": cls.mediciones,
                },
                ensure_ascii=False,
                indent=2,
            ),
            encoding="utf-8",
        )

    def shot(self, name):
        ruta = CAPTURAS / f"stress_python_{name}.png"
        self.driver.save_screenshot(str(ruta))
        print("  captura:", ruta)

    def grid_datos(self):
        grid = self.driver.find_element(By.ID, "product-grid")
        return {
            "render_ms": int(grid.get_attribute("data-render-ms") or 0),
            "filtrados": int(grid.get_attribute("data-filtered") or 0),
            "pagina": int(grid.get_attribute("data-page") or 0),
            "total": int(grid.get_attribute("data-total") or 0),
            "dom": len(self.driver.find_elements(By.CSS_SELECTOR, "#product-grid .card")),
        }

    def medir(self, nombre, accion, limite=LIMITE_ACCION_MS, esperar=None):
        inicio = time.perf_counter()
        accion()
        if esperar:
            esperar()
        wall_ms = round((time.perf_counter() - inicio) * 1000)
        datos = self.grid_datos()
        registro = {"prueba": nombre, "wall_ms": wall_ms, "limite_ms": limite, **datos}
        self.mediciones.append(registro)
        print(
            f"  {nombre}: {wall_ms} ms (render JS {datos['render_ms']} ms, "
            f"filtrados {datos['filtrados']}, DOM {datos['dom']})"
        )
        self.assertLess(datos["render_ms"], limite, f"{nombre}: render JS demasiado lento")
        self.assertLessEqual(datos["dom"], 100, f"{nombre}: demasiadas tarjetas en el DOM")
        return registro

    def test_carga_y_operaciones_con_100k(self):
        driver = self.driver

        # Login previo para obtener la sesión.
        driver.get(f"{self.base_url}/index.html")
        self.wait.until(EC.visibility_of_element_located((By.ID, "login-form")))
        driver.find_element(By.ID, "username").send_keys("admin")
        driver.find_element(By.ID, "password").send_keys("1234")
        driver.find_element(By.ID, "login-btn").click()
        self.wait.until(EC.visibility_of_element_located((By.ID, "product-grid")))

        # 1. Carga del dataset de 100.000 registros.
        inicio = time.perf_counter()
        driver.get(f"{self.base_url}/products.html?dataset=100k")
        self.wait.until(
            lambda d: d.find_element(By.ID, "dataset-info").get_attribute("data-ready") == "1"
        )
        carga_ms = round((time.perf_counter() - inicio) * 1000)
        info = driver.find_element(By.ID, "dataset-info")
        js_ms = int(info.get_attribute("data-load-ms"))
        total = int(info.get_attribute("data-total"))

        self.assertEqual(total, 100000)
        self.assertLess(carga_ms, LIMITE_CARGA_MS)
        self.mediciones.append(
            {
                "prueba": "carga_dataset_100k",
                "wall_ms": carga_ms,
                "render_ms": js_ms,
                "limite_ms": LIMITE_CARGA_MS,
                "total": total,
            }
        )
        print(f"  carga_dataset_100k: {carga_ms} ms (JS {js_ms} ms, {total} registros)")

        estado = self.grid_datos()
        self.assertEqual(estado["total"], 100000)
        self.assertEqual(estado["dom"], TAMANO_PAGINA)
        self.assertIn("100000 registros", info.text)
        self.shot("01_carga")

        # 2. Búsqueda.
        busqueda = driver.find_element(By.ID, "search-input")
        registro = self.medir("buscar_laptop", lambda: busqueda.send_keys("laptop"))
        self.assertGreater(registro["filtrados"], 0)
        self.assertLess(registro["filtrados"], 1000)
        self.shot("02_busqueda")

        # 3. Filtro por categoría.
        def filtrar():
            busqueda.clear()
            Select(driver.find_element(By.ID, "category-filter")).select_by_value("Tecnología")

        registro = self.medir("filtrar_tecnologia", filtrar)
        self.assertGreater(registro["filtrados"], 0)
        self.assertLess(registro["filtrados"], 100000)
        self.shot("03_filtro")

        # 4. Orden por precio descendente sobre el conjunto filtrado.
        self.medir(
            "ordenar_precio_desc",
            lambda: Select(driver.find_element(By.ID, "sort-select")).select_by_value("price-desc"),
        )
        self.shot("04_orden")

        # 5. Orden por nombre sobre los 100.000 registros (sin filtros).
        def ordenar_nombre():
            Select(driver.find_element(By.ID, "category-filter")).select_by_value("all")
            Select(driver.find_element(By.ID, "sort-select")).select_by_value("name")

        self.medir("ordenar_nombre_100k", ordenar_nombre)
        self.shot("05_orden_100k")

        # 6. Cambiar el tamaño de página a 100.
        self.medir(
            "pagina_de_100",
            lambda: Select(driver.find_element(By.ID, "page-size")).select_by_value("100"),
            esperar=lambda: self.wait.until(
                lambda d: len(d.find_elements(By.CSS_SELECTOR, "#product-grid .card")) == 100
            ),
        )
        self.assertEqual(self.grid_datos()["dom"], 100)
        self.shot("06_pagina_100")

        # 7. Avanzar de página (sigue habiendo solo 100 tarjetas en el DOM).
        self.medir(
            "siguiente_pagina",
            lambda: driver.find_element(By.ID, "next-page").click(),
            esperar=lambda: self.wait.until(
                lambda d: d.find_element(By.ID, "product-grid").get_attribute("data-page") == "2"
            ),
        )
        self.assertEqual(self.grid_datos()["dom"], 100)
        self.assertEqual(self.grid_datos()["pagina"], 2)
        self.shot("07_pagina_2")

        print("\nResumen guardado en", RESULTADOS)


if __name__ == "__main__":
    unittest.main(verbosity=2)
