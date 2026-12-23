"""Tekstury kamieni do widoku „Studio 3D” w kreatorze (components/kreator/studio.ts).

Uruchom po dodaniu albo zmianie kamienia (po scripts/przygotuj-kamienie.mjs):  python scripts/kamienie-3d.py

Ze zdjęć kamieni robi wspólny arkusz kwadratowych kafelków: bez odbicia lampy (światło liczy się na żywo) i rozciągniętych
tak, żeby dało się nimi okleić bryłę. Obrys każdego kamienia zapisuje obok, w config/kreator-3d.json.
"""

import json
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

KATALOG = Path(__file__).resolve().parent.parent
N = 192  # bok kafelka
KOLUMN = 12
KATOW = 48
OBROTOWE = {"oponka", "ryz", "rurka"}  # bryły toczone wokół nici, reszta to napompowany obrys

wersje = json.loads((KATALOG / "config/kreator-wersje.json").read_text(encoding="utf-8"))


def rozmyj(a, r):
    return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(r)), float) / 255


def bez_lampy(rgb, maska, slug):
    """Usuwa cienkie, jasne odbicia i wyrównuje jasność od środka do brzegu."""
    jasnosc = rgb @ [0.3, 0.59, 0.11]
    srednia = (rgb * maska[..., None]).sum((0, 1)) / maska.sum()
    # poza obrysem średni kolor, żeby brzeg nie ciągnął tła
    rgb = np.where(maska[..., None] > 0.5, rgb, srednia)
    if slug.startswith(("perla", "perly", "hematyt", "onyks")):
        return rozmyj(rgb, 22) * 0.35 + srednia * 0.65
    okno = 9 if "dalmatynski" in slug or "cesarski" in slug else 41 if slug == "jadeit-opal-pink" else 21
    j = Image.fromarray((np.clip(np.where(maska > 0.5, jasnosc, srednia @ [0.3, 0.59, 0.11]), 0, 1) * 255).astype("uint8"))
    otwarcie = j.filter(ImageFilter.MinFilter(okno)).filter(ImageFilter.MaxFilter(okno)).filter(ImageFilter.GaussianBlur(3))
    o = np.asarray(otwarcie, float) / 255
    nadmiar = np.clip((jasnosc - o - 0.04) / 0.08, 0, 1) * (maska > 0.5) * (0.35 if "lawa" in slug else 1)
    nadmiar = np.clip(rozmyj(nadmiar, 1.6) * 1.35, 0, 1)[..., None]
    tlo = rozmyj(np.where(nadmiar > 0.25, srednia, rgb), 9)
    cel = np.minimum(rgb, tlo * (o / np.maximum(tlo @ [0.3, 0.59, 0.11], 0.02))[..., None] * 1.05)
    rgb = rgb * (1 - nadmiar) + cel * nadmiar
    niska = rozmyj(rgb, max(rgb.shape[:2]) * 0.14) @ [0.3, 0.59, 0.11]
    cel = niska[maska > 0.5].mean()
    return np.clip(rgb * (np.clip(cel / np.maximum(niska, 0.02), 0.6, 1.9) ** 0.55)[..., None], 0, 1)


def probkuj(rgb, x, y):
    h, w = rgb.shape[:2]
    x, y = np.clip(x, 0, w - 1.001), np.clip(y, 0, h - 1.001)
    x0, y0 = x.astype(int), y.astype(int)
    fx, fy = (x - x0)[..., None], (y - y0)[..., None]
    return (rgb[y0, x0] * (1 - fx) + rgb[y0, x0 + 1] * fx) * (1 - fy) + (rgb[y0 + 1, x0] * (1 - fx) + rgb[y0 + 1, x0 + 1] * fx) * fy


def obrys(maska):
    """Odległość brzegu od środka w kolejnych kierunkach, w ułamku połowy szerokości i wysokości."""
    h, w = maska.shape
    wynik = []
    for i in range(KATOW):
        a = 2 * math.pi * i / KATOW
        t = np.linspace(0, 1.45, 400)
        x, y = w / 2 + t * math.cos(a) * w / 2, h / 2 + t * math.sin(a) * h / 2
        jest = (x >= 0) & (x < w) & (y >= 0) & (y < h)
        m = np.zeros_like(t)
        m[jest] = maska[y[jest].astype(int), x[jest].astype(int)]
        wynik.append(float(t[np.nonzero(m > 0.5)[0].max()]) if (m > 0.5).any() else 0.5)
    r = np.array(wynik)
    return (np.roll(r, 1) + 2 * r + np.roll(r, -1)) / 4


ile = sum(len(v["wersje"]) for v in wersje.values())
arkusz = np.zeros((math.ceil(ile / KOLUMN) * N, KOLUMN * N, 3))
opis, warstwa = {}, 0
v, u = np.meshgrid(np.linspace(-1, 1, N), np.linspace(-1, 1, N), indexing="ij")
for slug, dane in wersje.items():
    zdjecie = np.asarray(Image.open(KATALOG / f"public/kreator/kamienie/{slug}.webp").convert("RGBA"), float) / 255
    opis[slug] = {"od": warstwa, "obrys": []}
    for x, w, h in dane["wersje"]:
        kawalek = zdjecie[:h, x : x + w]
        maska = kawalek[..., 3]
        rgb = bez_lampy(kawalek[..., :3].copy(), maska, slug)
        if dane["ksztalt"] in OBROTOWE:
            # wysokość kamienia w każdej kolumnie: kafelek jest rozwiniętą połową bryły
            kol = np.array([(maska[:, i] > 0.5).sum() / h for i in range(w)])
            wys = np.interp((u + 1) / 2 * (w - 1), np.arange(w), kol)
            px, py = w / 2 + u * 0.97 * w / 2, h / 2 + np.sin(v * math.pi / 2) * 0.95 * wys * h / 2
        else:
            r = obrys(maska)
            opis[slug]["obrys"].append("".join(f"{min(99, round(q * 66)):02d}" for q in r))
            rho, theta = np.hypot(u, v), np.arctan2(v, u) % (2 * math.pi)
            r_tu = np.interp(theta / (2 * math.pi) * KATOW, np.arange(KATOW + 1), [*r, r[0]])
            t = np.minimum(rho, 1) * r_tu * 0.91
            px, py = w / 2 + t * np.cos(theta) * w / 2, h / 2 + t * np.sin(theta) * h / 2
        ky, kx = divmod(warstwa, KOLUMN)
        arkusz[ky * N : (ky + 1) * N, kx * N : (kx + 1) * N] = probkuj(rgb, px, py)
        warstwa += 1

(KATALOG / "public/kreator/3d").mkdir(exist_ok=True)
Image.fromarray((arkusz * 255).round().astype("uint8")).save(KATALOG / "public/kreator/3d/kamienie.webp", quality=84, method=6)
tekst = ",\n".join(f'  "{s}": {json.dumps(o)}' for s, o in opis.items())
(KATALOG / "config/kreator-3d.json").write_text("{\n" + tekst + "\n}\n", encoding="utf-8", newline="\n")
print(f"kafelki: {warstwa}, {(KATALOG / 'public/kreator/3d/kamienie.webp').stat().st_size // 1024} KB")
