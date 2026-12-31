import csv
import io
import json
import os
import urllib.request
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_DIR = os.path.join(ROOT, "client", "src", "assets", "pokemon")
PUB_IMG_DIR = os.path.join(ROOT, "client", "public", "assets", "pokemon")
PUB_DATA_DIR = os.path.join(ROOT, "client", "public", "data")

os.makedirs(PUB_IMG_DIR, exist_ok=True)
os.makedirs(PUB_DATA_DIR, exist_ok=True)


def optimize_sprites() -> list[int]:
    """Convierte/optimiza los 129 sprites locales a 256x256 WebP en client/public/assets/pokemon."""
    src_files = []
    if os.path.isdir(SRC_DIR):
        src_files = [f for f in os.listdir(SRC_DIR) if f.endswith(".webp")]
    if not src_files and os.path.isdir(PUB_IMG_DIR):
        src_files = [f for f in os.listdir(PUB_IMG_DIR) if f.endswith(".webp")]

    total_before = 0
    total_after = 0
    local_ids: list[int] = []

    for fname in sorted(src_files, key=lambda x: int(x[:-5])):
        dex = int(fname[:-5])
        src_path = os.path.join(SRC_DIR, fname)
        if not os.path.exists(src_path):
            src_path = os.path.join(PUB_IMG_DIR, fname)
        dst_path = os.path.join(PUB_IMG_DIR, fname)

        total_before += os.path.getsize(src_path)
        with Image.open(src_path) as im:
            rgba = im.convert("RGBA")
            # Recorta bordes transparentes sobrantes con un pequeño margen proporcional
            bbox = rgba.getbbox()
            if bbox:
                rgba = rgba.crop(bbox)
            # Lienzo cuadrado centrado 256x256 para nitidez uniforme sin estirar
            rgba.thumbnail((244, 244), Image.Resampling.LANCZOS)
            canvas = Image.new("RGBA", (256, 256), (0, 0, 0, 0))
            ox = (256 - rgba.width) // 2
            oy = (256 - rgba.height) // 2
            canvas.paste(rgba, (ox, oy), rgba)
            canvas.save(dst_path, "WEBP", quality=82, method=5)
        total_after += os.path.getsize(dst_path)
        local_ids.append(dex)

    print(
        f"Optimized {len(local_ids)} sprites: "
        f"{total_before / 1024 / 1024:.2f} MB -> {total_after / 1024 / 1024:.2f} MB "
        f"(-{(1 - total_after / max(total_before, 1)) * 100:.1f}%)",
        flush=True,
    )
    return local_ids


def fetch_csv(url: str) -> list[dict[str, str]]:
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        text = resp.read().decode("utf-8")
    return list(csv.DictReader(io.StringIO(text)))


def build_pokedex() -> None:
    """Genera client/public/data/pokedex.json con los 1,025 Pokémon (id, nombre, gen, tipo)."""
    base = "https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv"
    print("Fetching PokeAPI CSVs (species, names, types)...", flush=True)
    species_rows = fetch_csv(f"{base}/pokemon_species.csv")
    names_rows = fetch_csv(f"{base}/pokemon_species_names.csv")
    types_rows = fetch_csv(f"{base}/pokemon_types.csv")
    type_names_rows = fetch_csv(f"{base}/types.csv")

    type_id_to_slug = {int(r["id"]): r["identifier"] for r in type_names_rows}
    # Primary type (slot == 1) per pokemon_id
    primary_type: dict[int, str] = {}
    for r in types_rows:
        pid = int(r["pokemon_id"])
        if r["slot"] == "1" and pid <= 1025:
            primary_type[pid] = type_id_to_slug.get(int(r["type_id"]), "normal")

    # Official English/international Pokémon names (language_id == 9, standard in es-419 too)
    en_names: dict[int, str] = {}
    for r in names_rows:
        if r["local_language_id"] == "9":
            en_names[int(r["pokemon_species_id"])] = r["name"]

    entries = []
    for r in species_rows:
        sid = int(r["id"])
        if sid < 1 or sid > 1025:
            continue
        gen = int(r["generation_id"])
        name = en_names.get(sid) or r["identifier"].replace("-", " ").title()
        ptype = primary_type.get(sid, "normal")
        entries.append([sid, name, gen, ptype])

    entries.sort(key=lambda x: x[0])
    out_path = os.path.join(PUB_DATA_DIR, "pokedex.json")
    with open(out_path, "w", encoding="utf-8", newline="\n") as f:
        json.dump(entries, f, ensure_ascii=False, separators=(",", ":"))
    print(
        f"Saved {len(entries)} Pokemon to {out_path} ({os.path.getsize(out_path) / 1024:.1f} KB)",
        flush=True,
    )


if __name__ == "__main__":
    optimize_sprites()
    build_pokedex()
