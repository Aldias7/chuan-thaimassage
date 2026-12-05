# Baut die blauen Rohbilder (bilder/stimmung/blau-roh/*.jpg, aus blau-bilder-erzeugen.py) als webp in die Seite ein:
# mittig auf das alte Seitenverhaeltnis zugeschnitten, in beiden alten Groessen, unter den alten Dateinamen.
# Die braunen Originale stehen in bilder/stimmung/original-braun/ (nicht im Repo) und im git-Verlauf von main.
# Aufruf: C:/AI-Assistent/.venv/Scripts/python.exe blau-bilder-einbauen.py
import os
from PIL import Image

HIER = os.path.dirname(os.path.abspath(__file__))
ROH = os.path.join(HIER, "bilder", "stimmung", "blau-roh")
ZIEL = os.path.join(HIER, "bilder", "stimmung")
GROESSEN = {
    "band-lotus": [(2048, 878), (1200, 514)],
    "band-orchidee": [(2048, 878), (1200, 514)],
    "stimmung-lotus": [(1800, 1012), (900, 506)],
    "stimmung-oelschale": [(1800, 1012), (900, 506)],
    "stimmung-orchidee": [(1800, 1012), (900, 506)],
    "stimmung-tuecher": [(1800, 1012), (900, 506)],
}


def zuschneiden(im, w, h):
    ziel = w / h
    iw, ih = im.size
    if iw / ih > ziel:
        nw = round(ih * ziel)
        x = (iw - nw) // 2
        im = im.crop((x, 0, x + nw, ih))
    else:
        nh = round(iw / ziel)
        y = (ih - nh) // 2
        im = im.crop((0, y, iw, y + nh))
    return im.resize((w, h), Image.LANCZOS)


for name, groessen in GROESSEN.items():
    quelle = os.path.join(ROH, name + ".jpg")
    if not os.path.exists(quelle):
        print("FEHLT", name)
        continue
    im = Image.open(quelle).convert("RGB")
    for w, h in groessen:
        pfad = os.path.join(ZIEL, "%s-%d.webp" % (name, w))
        zuschneiden(im, w, h).save(pfad, "WEBP", quality=82, method=6)
        print("geschrieben", os.path.basename(pfad), w, h, os.path.getsize(pfad) // 1024, "KB")
