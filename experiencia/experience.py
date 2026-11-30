"""Experiencia visual con Selenium: interacción visible + capturas en 4 formatos de pantalla.

Por defecto abre el navegador (headful), resalta el elemento con el que interactúa,
muestra una etiqueta con la acción, hace una pausa y toma una captura en cada paso.
Al terminar genera `reporte.html` con galería y reproductor tipo video.

Uso:
    python experiencia/experience.py
    python experiencia/experience.py --headless --pause 0.3 --viewports movil,tableta
"""

import argparse
import json
import sys
import threading
import time
from datetime import datetime
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from selenium import webdriver
from selenium.webdriver.chrome.options import Options as ChromeOptions
from selenium.webdriver.common.by import By
from selenium.webdriver.edge.options import Options as EdgeOptions
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import Select, WebDriverWait

from generar_reporte import build_report

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
CAPTURAS = HERE / "capturas"

VIEWPORTS = [
    {"id": "escritorio", "nombre": "Escritorio", "ancho": 1440, "alto": 900, "movil": False},
    {"id": "portatil", "nombre": "Portátil", "ancho": 1280, "alto": 800, "movil": False},
    {"id": "tableta", "nombre": "Tableta", "ancho": 820, "alto": 1180, "movil": False},
    {"id": "movil", "nombre": "Móvil", "ancho": 390, "alto": 844, "movil": True},
]

STYLE_ID = "__demo_style"
STYLE = """
.selenium-focus-ring { outline:3px solid #f43f5e !important; outline-offset:3px;
  box-shadow:0 0 0 9px rgba(244,63,94,.18) !important; border-radius:9px; }
.selenium-cursor { position:absolute; width:24px; height:24px; margin:-12px 0 0 -12px;
  border:3px solid #fff; border-radius:50%; background:#f43f5e;
  box-shadow:0 3px 10px rgba(0,0,0,.45); z-index:99998; pointer-events:none; }
.selenium-badge { position:fixed; top:14px; left:50%; transform:translateX(-50%);
  z-index:99999; background:#1f2540; color:#fff; padding:10px 18px; border-radius:999px;
  font:600 13px/1.2 "Segoe UI",sans-serif; white-space:nowrap; max-width:92vw;
  overflow:hidden; text-overflow:ellipsis; box-shadow:0 8px 24px rgba(0,0,0,.3); pointer-events:none; }
"""


class QuietHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def log_message(self, fmt, *args):
        pass


class QuietServer(ThreadingHTTPServer):
    def handle_error(self, request, client_address):
        import sys as _sys

        if isinstance(_sys.exc_info()[1], ConnectionResetError):
            return
        super().handle_error(request, client_address)


def make_driver(headless, browser):
    options = ChromeOptions() if browser == "chrome" else EdgeOptions()
    if headless:
        options.add_argument("--headless=new")
    options.add_argument("--disable-gpu")
    options.add_argument("--window-size=1500,1000")
    options.add_argument("--no-sandbox")
    builder = webdriver.Chrome if browser == "chrome" else webdriver.Edge
    return builder(options=options)


class Experiencia:
    def __init__(self, driver, base_url, pause, source):
        self.driver = driver
        self.base_url = base_url
        self.pause = pause
        self.source = source
        self.wait = WebDriverWait(driver, 10)
        self.steps = []
        self.viewports = []

    # ---------- efectos visuales ----------
    def prepare_page(self):
        self.driver.execute_script(
            """
            if (!document.getElementById(arguments[0])) {
              var s = document.createElement('style');
              s.id = arguments[0]; s.textContent = arguments[1];
              document.head.appendChild(s);
            }
            """,
            STYLE_ID,
            STYLE,
        )

    def badge(self, text):
        self.driver.execute_script(
            """
            var b = document.getElementById('__demo_badge');
            if (!b) { b = document.createElement('div'); b.id='__demo_badge';
                      b.className='selenium-badge'; document.body.appendChild(b); }
            b.textContent = arguments[0];
            """,
            text,
        )

    def clear_marks(self):
        self.driver.execute_script(
            """
            document.querySelectorAll('.selenium-focus-ring').forEach(function (e) {
              e.classList.remove('selenium-focus-ring');
            });
            var c = document.getElementById('__demo_cursor');
            if (c) c.remove();
            """
        )

    def focus(self, element):
        self.driver.execute_script(
            """
            var el = arguments[0];
            el.scrollIntoView({block:'center', inline:'center', behavior:'instant'});
            el.classList.add('selenium-focus-ring');
            var c = document.getElementById('__demo_cursor');
            if (!c) { c = document.createElement('div'); c.id='__demo_cursor';
                      c.className='selenium-cursor'; document.body.appendChild(c); }
            var r = el.getBoundingClientRect();
            c.style.left = (r.left + r.width / 2 + window.scrollX) + 'px';
            c.style.top = (r.top + r.height / 2 + window.scrollY) + 'px';
            """,
            element,
        )

    def set_viewport(self, vp):
        try:
            self.driver.execute_cdp_cmd(
                "Emulation.setDeviceMetricsOverride",
                {
                    "width": vp["ancho"],
                    "height": vp["alto"],
                    "deviceScaleFactor": 1,
                    "mobile": vp["movil"],
                },
            )
        except Exception:
            self.driver.set_window_size(vp["ancho"], vp["alto"])

    def step(self, vp, index, key, title, description, target=None, action=None):
        self.prepare_page()
        self.badge(title)
        self.clear_marks()
        if target is not None:
            self.focus(target)
        if action:
            action()
        time.sleep(self.pause)
        archivo = f"{vp['id']}_{index:02d}_{key}.png"
        self.driver.save_screenshot(str(CAPTURAS / archivo))
        self.steps.append(
            {
                "indice": index,
                "viewport": vp["id"],
                "viewportNombre": vp["nombre"],
                "titulo": title,
                "descripcion": description,
                "archivo": archivo,
            }
        )
        print(f"  [{vp['nombre']}] paso {index:02d}: {title}")

    # ---------- recorrido ----------
    def run_viewport(self, vp):
        d = self.driver
        print(f"\n>> Formato {vp['nombre']} ({vp['ancho']}x{vp['alto']})")

        self.set_viewport(vp)
        d.get(f"{self.base_url}/index.html")
        d.execute_script("localStorage.clear();")
        d.get(f"{self.base_url}/index.html")
        self.set_viewport(vp)
        self.wait.until(EC.visibility_of_element_located((By.ID, "login-form")))

        real = d.execute_script("return [window.innerWidth, window.innerHeight];")
        self.viewports.append(
            {
                "id": vp["id"],
                "nombre": vp["nombre"],
                "ancho": vp["ancho"],
                "alto": vp["alto"],
                "real": real,
            }
        )

        self.step(vp, 1, "acceso", "1. Pantalla de acceso",
                  "La app carga el formulario de login desde cero.")

        usuario = d.find_element(By.ID, "username")
        self.step(vp, 2, "usuario", "2. Escribir usuario",
                  "El foco resalta el campo de usuario mientras Selenium escribe 'admin'.",
                  target=usuario, action=lambda: usuario.send_keys("admin"))

        password = d.find_element(By.ID, "password")
        enviar = d.find_element(By.ID, "login-btn")

        def login_incorrecto():
            password.send_keys("mala")
            enviar.click()
            error = self.wait.until(EC.visibility_of_element_located((By.ID, "error-message")))
            time.sleep(0.15)
            self.focus(error)

        self.step(vp, 3, "error", "3. Credenciales incorrectas",
                  "Se escribe una clave inválida, se pulsa Entrar y se resalta el error.",
                  target=password, action=login_incorrecto)

        def login_correcto():
            campo = d.find_element(By.ID, "password")
            campo.clear()
            campo.send_keys("1234")
            d.find_element(By.ID, "login-btn").click()
            self.wait.until(EC.visibility_of_element_located((By.ID, "product-grid")))
            self.wait.until(lambda drv: len(drv.find_elements(By.CSS_SELECTOR, "#product-grid .card")) == 8)
            time.sleep(0.15)
            self.focus(d.find_element(By.ID, "result-count"))

        self.step(vp, 4, "catalogo", "4. Acceso al catálogo",
                  "Con credenciales válidas se carga el catálogo de 8 productos.",
                  target=d.find_element(By.ID, "login-btn"), action=login_correcto)

        busqueda = d.find_element(By.ID, "search-input")

        def buscar():
            busqueda.send_keys("laptop")
            self.wait.until(lambda drv: len(drv.find_elements(By.CSS_SELECTOR, "#product-grid .card")) == 1)

        self.step(vp, 5, "busqueda", "5. Buscar 'laptop'",
                  "La búsqueda en vivo filtra el catálogo a un solo resultado.",
                  target=busqueda, action=buscar)

        def filtrar():
            busqueda.clear()
            Select(d.find_element(By.ID, "category-filter")).select_by_value("Tecnología")
            self.wait.until(lambda drv: len(drv.find_elements(By.CSS_SELECTOR, "#product-grid .card")) == 3)

        self.step(vp, 6, "filtro", "6. Filtrar por Tecnología",
                  "Se limpia la búsqueda y se elige la categoría 'Tecnología' (3 productos).",
                  target=d.find_element(By.ID, "category-filter"), action=filtrar)

        def ordenar():
            Select(d.find_element(By.ID, "sort-select")).select_by_value("price-desc")
            self.wait.until(
                lambda drv: drv.find_element(By.CSS_SELECTOR, "#product-grid .card h2").text == "Laptop Pro 14"
            )

        self.step(vp, 7, "orden", "7. Ordenar por precio",
                  "El listado se ordena de mayor a menor precio.",
                  target=d.find_element(By.ID, "sort-select"), action=ordenar)

        def salir():
            d.find_element(By.ID, "logout-btn").click()
            self.wait.until(EC.visibility_of_element_located((By.ID, "login-form")))

        self.step(vp, 8, "salir", "8. Cerrar sesión",
                  "Se pulsa Salir y la app vuelve a la pantalla de acceso.",
                  target=d.find_element(By.ID, "logout-btn"), action=salir)

    def save_manifest(self):
        manifest = {
            "generado": datetime.now().isoformat(timespec="seconds"),
            "fuente": self.source,
            "viewports": self.viewports,
            "pasos": self.steps,
        }
        ruta = HERE / "manifiesto.json"
        ruta.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
        return ruta


def main():
    parser = argparse.ArgumentParser(description="Experiencia visual de Selenium en varios formatos")
    parser.add_argument("--headless", action="store_true", help="Ocultar el navegador")
    parser.add_argument("--browser", choices=["chrome", "edge"], default="chrome")
    parser.add_argument("--pause", type=float, default=0.7, help="Pausa en segundos antes de cada captura")
    parser.add_argument("--viewports", default=",".join(v["id"] for v in VIEWPORTS),
                        help="Lista separada por comas: escritorio,portatil,tableta,movil")
    args = parser.parse_args()

    selected = [v for v in VIEWPORTS if v["id"] in args.viewports.split(",")]
    if not selected:
        parser.error("No se seleccionó ningún formato de pantalla válido")

    CAPTURAS.mkdir(parents=True, exist_ok=True)
    server = QuietServer(("127.0.0.1", 0), QuietHandler)
    base_url = f"http://127.0.0.1:{server.server_address[1]}"
    threading.Thread(target=server.serve_forever, daemon=True).start()

    driver = None
    try:
        driver = make_driver(args.headless, args.browser)
        demo = Experiencia(driver, base_url, args.pause, "Python")
        for vp in selected:
            demo.run_viewport(vp)
        manifest = demo.save_manifest()
        reporte = build_report(demo.steps, demo.viewports, "Python")
        print(f"\n[OK] {len(demo.steps)} capturas en {CAPTURAS}")
        print("Manifiesto:", manifest)
        print("Reporte:", reporte)
        print("Abre reporte.html en tu navegador y pulsa Reproducir.")
    finally:
        if driver:
            driver.quit()
        server.shutdown()
        server.server_close()


if __name__ == "__main__":
    main()
