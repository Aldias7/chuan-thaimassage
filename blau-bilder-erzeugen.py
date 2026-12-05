# Stimmungsbilder der v4 mit blauem statt braunem Grund, per Gemini-Bildmodell aus dem vorhandenen Bild umgefaerbt.
# Kostet Geld: Freigabe Aldias 05.12.2026 ("Neue Bilder erzeugen"), eigener Anteil 1,50 EUR ueber die gemeinsame Kasse.
# Aufruf: C:/AI-Assistent/.venv/Scripts/python.exe blau-bilder-erzeugen.py <name> [zusatz zum Prompt]
#   name: band-lotus | band-orchidee | stimmung-lotus | stimmung-oelschale | stimmung-orchidee | stimmung-tuecher
# Ergebnis: bilder/stimmung/blau-roh/<name>.jpg (Rohbild). Einbauen macht blau-bilder-einbauen.py.
import base64
import io
import json
import os
import sys
import time
import urllib.error
import urllib.request

sys.path.insert(0, "C:/AI-Assistent/faceless/pipeline")
import gemini_kasse as k
from PIL import Image

MODELL = "gemini-3.1-flash-image"
EIN_USD, AUS_USD = 0.50, 60.0
SCHAETZ_EUR = 0.101 * k.EUR_JE_USD + 0.02
HIER = os.path.dirname(os.path.abspath(__file__)).replace("\\", "/") + "/"
ROH = HIER + "bilder/stimmung/blau-roh/"
BILDER = {
    "band-lotus": ("band-lotus-2048.webp", "21:9", "a pink lotus flower floating on water"),
    "band-orchidee": ("band-orchidee-2048.webp", "21:9", "an orchid with frangipani blossoms"),
    "stimmung-lotus": ("stimmung-lotus-1800.webp", "16:9", "a lotus flower on water"),
    "stimmung-oelschale": ("stimmung-oelschale-1800.webp", "16:9", "a ceramic bowl with golden oil and a frangipani blossom"),
    "stimmung-orchidee": ("stimmung-orchidee-1800.webp", "16:9", "an orchid with frangipani blossoms"),
    "stimmung-tuecher": ("stimmung-tuecher-1800.webp", "16:9", "rolled towels"),
}
PROMPT = (
    "Edit this photograph. Keep the subject (%s) exactly as it is: same shape, same position, same framing, same "
    "soft warm light on the subject itself. Change only the surroundings: replace every brown, black and orange tone of "
    "the background, the surface and the water with a deep midnight navy blue, between #131d2e and #1c2a40, like dark "
    "blue silk in low light. Reflections, ripples and shadows become cool navy. Keep only a few subtle golden highlights "
    "close to the subject. Calm, elegant, photorealistic still life. No text, no people, no borders.%s"
)


def main():
    name = sys.argv[1]
    zusatz = (" " + sys.argv[2]) if len(sys.argv) > 2 else ""
    datei, ratio, motiv = BILDER[name]
    os.makedirs(ROH, exist_ok=True)
    b = io.BytesIO()
    Image.open(HIER + "bilder/stimmung/original-braun/" + datei).convert("RGB").save(b, "JPEG", quality=92)
    teile = [{"inline_data": {"mime_type": "image/jpeg", "data": base64.b64encode(b.getvalue()).decode()}},
             {"text": PROMPT % (motiv, zusatz)}]
    body = {"contents": [{"role": "user", "parts": teile}],
            "generationConfig": {"responseModalities": ["IMAGE"], "imageConfig": {"aspectRatio": ratio, "imageSize": "2K"}}}
    kennung = k.vormerken(MODELL, 1500, 2000, SCHAETZ_EUR, "chuan-v4 blau " + name, ("chuan-v4 blau", 1.50))
    req = urllib.request.Request("https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent" % MODELL,
                                 data=json.dumps(body).encode(),
                                 headers={"x-goog-api-key": k.schluessel(), "Content-Type": "application/json"})
    try:
        d = json.load(urllib.request.urlopen(req, timeout=600))
    except urllib.error.HTTPError as e:
        text, _ = k.fehlertext(e)
        k.verbuchen(kennung, "fehler " + text[:60], 0, 0, 0.0 if e.code in (400, 402, 403, 404, 429) else None)
        print("FEHLER", text)
        sys.exit(2)
    u = d.get("usageMetadata", {})
    ein, aus = u.get("promptTokenCount", 0), u.get("candidatesTokenCount", 0) + u.get("thoughtsTokenCount", 0)
    kosten = (ein * EIN_USD + aus * AUS_USD) / 1e6 * k.EUR_JE_USD
    k.verbuchen(kennung, "ok", ein, aus, kosten)
    bild = None
    for c in d.get("candidates", []):
        for p in c.get("content", {}).get("parts", []):
            dd = p.get("inlineData") or p.get("inline_data")
            if dd:
                bild = base64.b64decode(dd["data"])
    if not bild:
        print("KEIN BILD; Kosten %.4f EUR; finishReason=%s" % (kosten, [c.get("finishReason") for c in d.get("candidates", [])]))
        sys.exit(3)
    pfad = ROH + name + ".jpg"
    Image.open(io.BytesIO(bild)).convert("RGB").save(pfad, "JPEG", quality=95)
    w, h = Image.open(pfad).size
    zeile = "%s | %s | %s 2K | Ausgabe %dx%d | Token ein %d aus %d | %.4f EUR | Anteil %.4f EUR | Kasse gesamt %.4f EUR | %s\n" % (
        time.strftime("%Y-%m-%d %H:%M:%S"), MODELL, ratio, w, h, ein, aus, kosten, k.summe("chuan-v4 blau"), k.summe(), name)
    open(ROH + "KOSTEN.txt", "a", encoding="utf-8").write(zeile)
    print(zeile.strip())


main()
