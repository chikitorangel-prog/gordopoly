import io
import os
import re
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMG_TS = os.path.join(ROOT, "client", "src", "pokemonImages.ts")
BOARDS_TS = os.path.join(ROOT, "server", "src", "boards.ts")
OUT_DIR = os.path.join(ROOT, "client", "src", "assets", "pokemon")
os.makedirs(OUT_DIR, exist_ok=True)


def collect_ids() -> list[int]:
    ids: set[int] = set()
    with open(BOARDS_TS, "r", encoding="utf-8") as f:
        btxt = f.read()
    for m in re.findall(r"\bdex:\s*(\d+)", btxt):
        ids.add(int(m))
    for m in re.findall(r'\["[^"]+",\s*(\d+)\]', btxt):
        ids.add(int(m))
    for m in re.findall(r'loc\(\d+,\s*"[^"]+",\s*"[^"]+",\s*\d+,\s*(\d+)\)', btxt):
        ids.add(int(m))
    for grp in re.findall(r"dexes:\s*\[([^\]]+)\]", btxt):
        for m in re.findall(r"\d+", grp):
            ids.add(int(m))

    # Asegurar los 4 Pokémon faltantes detectados en la auditoría
    ids.update([49, 89, 244, 458])
    return sorted(ids)


def download_one(dex: int) -> tuple[int, str, int]:
    out_path = os.path.join(OUT_DIR, f"{dex}.webp")
    if os.path.exists(out_path) and os.path.getsize(out_path) > 500:
        return (dex, "cached", os.path.getsize(out_path))
    urls = [
        f"https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/{dex}.png",
        f"https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/{dex}.png",
    ]
    last_err = ""
    for url in urls:
        for attempt in range(3):
            try:
                req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
                with urllib.request.urlopen(req, timeout=25) as resp:
                    raw = resp.read()
                im = Image.open(io.BytesIO(raw)).convert("RGBA")
                im.thumbnail((448, 448), Image.Resampling.LANCZOS)
                im.save(out_path, "WEBP", quality=88, method=4)
                return (dex, "ok", os.path.getsize(out_path))
            except Exception as e:
                last_err = str(e)
                time.sleep(0.5 * (attempt + 1))
    return (dex, f"FAIL: {last_err}", 0)


def main() -> None:
    sorted_ids = collect_ids()
    print(f"Total unique Pokemon IDs to ensure: {len(sorted_ids)}", flush=True)

    ok_count = 0
    fail: list[tuple[int, str]] = []
    total_bytes = 0

    with ThreadPoolExecutor(max_workers=12) as ex:
        futs = [ex.submit(download_one, d) for d in sorted_ids]
        for fut in as_completed(futs):
            dex, status, sz = fut.result()
            if status in ("ok", "cached"):
                ok_count += 1
                total_bytes += sz
            else:
                fail.append((dex, status))

    print(
        f"Downloaded/verified: {ok_count}/{len(sorted_ids)}, total size: {total_bytes / 1024 / 1024:.2f} MB",
        flush=True,
    )
    if fail:
        print("Failures:", fail, flush=True)

    lines = [
        "// Arte oficial de Pokémon (repo de sprites de PokeAPI), descargado y",
        "// redimensionado a webp (448×448); empaquetado localmente en el cliente.",
        "",
    ]
    present_ids = [d for d in sorted_ids if os.path.exists(os.path.join(OUT_DIR, f"{d}.webp"))]
    for d in present_ids:
        lines.append(f'import p{d} from "./assets/pokemon/{d}.webp";')
    lines.append("")
    lines.append("export const POKEMON_IMAGES: Record<number, string> = {")
    for d in present_ids:
        lines.append(f"  {d}: p{d},")
    lines.append("};")
    lines.append("")
    lines.append("export function pokemonImage(dex: number | undefined): string | undefined {")
    lines.append("  return dex == null ? undefined : POKEMON_IMAGES[dex];")
    lines.append("}")
    lines.append("")

    with open(IMG_TS, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(lines))
    print(f"Updated pokemonImages.ts with {len(present_ids)} entries.", flush=True)


if __name__ == "__main__":
    main()
