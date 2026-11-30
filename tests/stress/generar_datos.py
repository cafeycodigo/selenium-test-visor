"""Genera 100.000 productos falsos con Faker en data/productos_100k.json.

El archivo se escribe en streaming para no cargar toda la lista en memoria.
Los primeros 8 registros son productos "conocidos" para que los tests puedan
buscar por un término determinista (por ejemplo, 'laptop').

Uso:
    pip install -r tests/stress/requirements.txt
    python tests/stress/generar_datos.py --count 100000
"""

import argparse
import json
import random
from pathlib import Path

from faker import Faker

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
OUTPUT = ROOT / "data" / "productos_100k.json"

CATEGORIES = ["Tecnología", "Hogar", "Accesorios", "Alimentación", "Deporte", "Libros", "Moda", "Belleza"]
EMOJIS = {
    "Tecnología": "💻", "Hogar": "🪑", "Accesorios": "🎒", "Alimentación": "🧂",
    "Deporte": "🏋️", "Libros": "📚", "Moda": "👕", "Belleza": "🧴",
}

BASE = [
    ("Laptop Pro 14", 1299.99, "Tecnología", "Portátil ligero de 14 pulgadas para trabajo y diseño."),
    ("Auriculares Noise Cancelling", 249.50, "Tecnología", "Cancelación activa de ruido y 30 h de batería."),
    ("Mesa de escritorio Oak", 389.00, "Hogar", "Roble natural con bandeja de cables integrada."),
    ("Lámpara de pie LED", 89.90, "Hogar", "Luz cálida regulable con brazo articulado."),
    ("Mochila Urbana 20L", 74.95, "Accesorios", "Compartimento acolchado y bolsillo antifurto."),
    ("Reloj Inteligente Fit", 199.00, "Accesorios", "Monitor de actividad, sueño y notificaciones."),
    ("Teclado Mecánico Compact", 119.99, "Tecnología", "Switches mecánicos, diseño 65% y luces RGB."),
    ("Set de especias Gourmet", 34.50, "Alimentación", "Ocho especias seleccionadas en frascos de cristal."),
]


def generate(count=100000, output=OUTPUT, seed=2026):
    fake = Faker("es_ES")
    Faker.seed(seed)
    rng = random.Random(seed)

    # Vocabulario generado con Faker una sola vez: mucho más rápido que 100k llamadas.
    words = [fake.word().capitalize() for _ in range(2000)]
    descriptions = [fake.sentence(nb_words=9) for _ in range(2000)]

    output.parent.mkdir(parents=True, exist_ok=True)
    total = 0

    with output.open("w", encoding="utf-8") as handle:
        handle.write("[")

        for index, (name, price, category, description) in enumerate(BASE, start=1):
            if index > count:
                break
            _write(handle, index, name, price, category, description, rng.randint(0, 500), total > 0)
            total += 1

        for index in range(total + 1, count + 1):
            name = f"{words[rng.randrange(len(words))]} {words[rng.randrange(len(words))]} {index:06d}"
            category = rng.choice(CATEGORIES)
            price = round(rng.uniform(1, 9999), 2)
            description = descriptions[rng.randrange(len(descriptions))]
            _write(handle, index, name, price, category, description, rng.randint(0, 500), True)
            total += 1

        handle.write("]")

    return output, total


def _write(handle, index, name, price, category, description, stock, comma):
    product = {
        "id": index,
        "name": name,
        "price": price,
        "category": category,
        "stock": stock,
        "emoji": EMOJIS.get(category, "📦"),
        "description": description,
    }
    if comma:
        handle.write(",")
    handle.write(json.dumps(product, ensure_ascii=False, separators=(",", ":")))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Generar datos falsos para pruebas de carga")
    parser.add_argument("--count", type=int, default=100000)
    parser.add_argument("--output", type=Path, default=OUTPUT)
    parser.add_argument("--seed", type=int, default=2026)
    args = parser.parse_args()

    ruta, total = generate(args.count, args.output, args.seed)
    print(f"Generados {total} registros en {ruta} ({ruta.stat().st_size / 1024 / 1024:.1f} MB)")
