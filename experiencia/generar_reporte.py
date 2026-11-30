"""Genera experiencia/reporte.html a partir de experiencia/manifiesto.json.

Lo usan ambos runners (Python y JavaScript) al terminar de capturar.
"""

import argparse
import html
import json
from datetime import datetime
from pathlib import Path

HERE = Path(__file__).resolve().parent

CSS = """
* { box-sizing: border-box; }
body { margin:0; background:#0b1020; color:#e8ebf7; font-family:"Segoe UI",Roboto,Helvetica,Arial,sans-serif; }
.wrap { max-width:1280px; margin:0 auto; padding:34px 22px 70px; }
header h1 { margin:0 0 6px; font-size:30px; }
header p { margin:0; color:#98a2c4; font-size:14px; }
.chips { display:flex; flex-wrap:wrap; gap:8px; margin:18px 0 28px; }
.chip { background:#1a2140; border:1px solid #2d3762; color:#c7d0f0; padding:7px 13px; border-radius:999px; font-size:12px; }
.player { background:#121a33; border:1px solid #2d3762; border-radius:18px; padding:18px; margin-bottom:38px; }
.player-head { display:flex; justify-content:space-between; align-items:center; margin-bottom:14px; gap:12px; flex-wrap:wrap; }
.player-head h2 { margin:0; font-size:17px; }
.progress { color:#98a2c4; font-size:13px; font-variant-numeric:tabular-nums; }
.screen { background:#050810; border-radius:12px; padding:12px; display:grid; place-items:center; min-height:280px; }
.screen img { max-width:100%; max-height:58vh; border-radius:8px; display:block; box-shadow:0 10px 30px rgba(0,0,0,.5); }
.caption { margin:14px 2px 4px; font-size:14px; color:#dbe2ff; min-height:20px; }
.controls { display:flex; gap:8px; align-items:center; flex-wrap:wrap; margin-top:12px; }
button, select { background:#4f46e5; color:#fff; border:0; border-radius:9px; padding:9px 15px; font:600 13px "Segoe UI",sans-serif; cursor:pointer; }
button.sec { background:#232c52; }
select { background:#232c52; color:#e8ebf7; }
.bar { height:4px; background:#232c52; border-radius:99px; margin-top:14px; overflow:hidden; }
.bar > div { height:100%; width:0; background:linear-gradient(90deg,#4f46e5,#ec4899); transition:width .25s; }
.vp { margin-bottom:42px; }
.vp h2 { font-size:20px; margin:0 0 4px; }
.vp .meta { color:#98a2c4; font-size:13px; margin:0 0 16px; }
.shots { display:grid; grid-template-columns:repeat(auto-fill,minmax(250px,1fr)); gap:16px; }
.shot { margin:0; background:#121a33; border:1px solid #2d3762; border-radius:14px; overflow:hidden; }
.shot img { width:100%; display:block; background:#050810; }
.shot figcaption { padding:12px 14px; display:flex; flex-direction:column; gap:5px; }
.shot .num { color:#a5b4fc; font-size:11px; font-weight:800; letter-spacing:.08em; }
.shot strong { font-size:14px; }
.shot small { color:#98a2c4; font-size:12px; line-height:1.45; }
footer { color:#6b7392; font-size:12px; border-top:1px solid #2d3762; padding-top:18px; }
@media (max-width:600px) { .shots { grid-template-columns:1fr; } header h1 { font-size:24px; } }
"""

JS = """
const pasos = __PASOS__;
let i = 0, timer = null, vel = 1600;
const img = document.getElementById('playerImg');
const cap = document.getElementById('caption');
const prog = document.getElementById('progress');
const bar = document.getElementById('barFill');
const btn = document.getElementById('play');

function show() {
  const p = pasos[i];
  img.src = 'capturas/' + p.archivo;
  img.alt = p.titulo;
  cap.textContent = p.titulo + ' — ' + p.descripcion + '  [' + p.viewportNombre + ']';
  prog.textContent = (i + 1) + ' / ' + pasos.length;
  bar.style.width = ((i + 1) / pasos.length * 100) + '%';
}
function next() { i = (i + 1) % pasos.length; show(); }
function prev() { i = (i - 1 + pasos.length) % pasos.length; show(); }
function play() {
  if (timer) return;
  timer = setInterval(next, vel);
  btn.textContent = '⏸ Pausa';
}
function pause() {
  clearInterval(timer); timer = null; btn.textContent = '▶ Reproducir';
}
btn.addEventListener('click', () => timer ? pause() : play());
document.getElementById('prev').addEventListener('click', prev);
document.getElementById('next').addEventListener('click', next);
document.getElementById('speed').addEventListener('change', (e) => {
  vel = Number(e.target.value);
  if (timer) { pause(); play(); }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight') next();
  if (e.key === 'ArrowLeft') prev();
  if (e.key === ' ') { e.preventDefault(); timer ? pause() : play(); }
});
show();
"""


def build_report(steps, viewports, source, output=None):
    output = Path(output) if output else HERE / "reporte.html"

    chips = "".join(
        f'<span class="chip">{html.escape(v["nombre"])} · {v["ancho"]}×{v["alto"]} px</span>'
        for v in viewports
    )

    sections = []
    for vp in viewports:
        cards = []
        for step in steps:
            if step["viewport"] != vp["id"]:
                continue
            archivo = html.escape(step["archivo"], quote=True)
            cards.append(
                '<figure class="shot">'
                f'<img src="capturas/{archivo}" alt="{html.escape(step["titulo"], quote=True)}" loading="lazy">'
                "<figcaption>"
                f'<span class="num">PASO {step["indice"]:02d} · {html.escape(vp["nombre"].upper())}</span>'
                f"<strong>{html.escape(step['titulo'])}</strong>"
                f"<small>{html.escape(step['descripcion'])}</small>"
                "</figcaption></figure>"
            )
        real = vp.get("real") or [vp["ancho"], vp["alto"]]
        sections.append(
            '<section class="vp">'
            f'<h2>{html.escape(vp["nombre"])} — {vp["ancho"]}×{vp["alto"]} px</h2>'
            f'<p class="meta">Viewport real del navegador: {real[0]}×{real[1]} px · '
            f'{len(cards)} interacciones capturadas</p>'
            '<div class="shots">' + "".join(cards) + "</div></section>"
        )

    pasos_json = json.dumps(steps, ensure_ascii=False).replace("</", "<\\/")
    fecha = datetime.now().strftime("%d/%m/%Y %H:%M")

    page = (
        "<!DOCTYPE html><html lang=\"es\"><head><meta charset=\"UTF-8\">"
        "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">"
        "<title>Experiencia Selenium · MiniTienda</title>"
        f"<style>{CSS}</style></head><body><div class=\"wrap\">"
        "<header><h1>🎬 Experiencia Selenium · MiniTienda</h1>"
        f"<p>Recorrido interactivo grabado con Selenium ({html.escape(source)}) — {fecha}</p></header>"
        f'<div class="chips">{chips}</div>'
        '<section class="player"><div class="player-head"><h2>▶ Reproductor del recorrido</h2>'
        '<span class="progress" id="progress"></span></div>'
        '<div class="screen"><img id="playerImg" alt="Paso del recorrido"></div>'
        '<p class="caption" id="caption"></p>'
        '<div class="controls"><button id="play">▶ Reproducir</button>'
        '<button id="prev" class="sec">← Anterior</button>'
        '<button id="next" class="sec">Siguiente →</button>'
        '<select id="speed"><option value="2400">Lento</option>'
        '<option value="1600" selected>Normal</option>'
        '<option value="800">Rápido</option></select>'
        '<span class="progress">Espacio = play/pause · ← → = pasos</span></div>'
        '<div class="bar"><div id="barFill"></div></div></section>'
        + "".join(sections)
        + "<footer>Las capturas se generaron resaltando el elemento interactuado y mostrando "
        "una etiqueta con la acción. Usa <code>--headless</code> para ejecutar sin ventana visible.</footer>"
        f"</div><script>{JS.replace('__PASOS__', pasos_json)}</script></body></html>"
    )

    output.write_text(page, encoding="utf-8")
    return output


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Genera el reporte HTML de la experiencia")
    parser.add_argument("--manifest", default=str(HERE / "manifiesto.json"))
    parser.add_argument("--output", default=str(HERE / "reporte.html"))
    args = parser.parse_args()

    data = json.loads(Path(args.manifest).read_text(encoding="utf-8"))
    destino = build_report(data["pasos"], data["viewports"], data["fuente"], args.output)
    print("Reporte generado:", destino)
