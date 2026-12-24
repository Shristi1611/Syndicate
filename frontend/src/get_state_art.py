import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

# State: four art forms, searched on Wikipedia. The picture on the best match is used.
ARTS = {
    "rajasthan": ["Rajput painting", "Pichhwai painting", "Phad painting", "Bandhani textile"],
    "uttar-pradesh": ["Mughal painting", "Banarasi sari", "Chikankari embroidery", "Pietra dura"],
    "maharashtra": ["Warli painting", "Paithani sari", "Ajanta Caves paintings", "Himroo shawl"],
    "west-bengal": ["Kalighat painting", "Patachitra", "Kantha embroidery", "Bishnupur terracotta temples"],
    "punjab": ["Phulkari", "Sikh art", "Golden Temple", "Giddha"],
    "kerala": ["Kerala mural painting", "Kathakali", "Theyyam", "Kasavu sari"],
    "himachal-pradesh": ["Pahari painting", "Kangra painting", "Kullu shawl", "Chamba rumal"],
    "ladakh": ["Thangka", "Mandala", "Hemis Monastery", "Tibetan Buddhist art"],
    "goa": ["Azulejo", "Kunbi sari", "Basilica of Bom Jesus", "Fontainhas"],
}

OUT = Path(__file__).parent / "public" / "art"
API = "https://en.wikipedia.org/w/api.php?"
HEADERS = {"User-Agent": "SyndicateHackathon/1.0 (https://github.com/Shristi1611/Syndicate)"}


def fetch(url):
    request = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(request, timeout=30) as reply:
        return reply.read()


def call(**params):
    params.update(action="query", format="json", redirects=1)
    return json.loads(fetch(API + urllib.parse.urlencode(params)))["query"]


def find_picture(term, used):
    """The first search result that has a picture we have not already used."""
    for hit in call(list="search", srsearch=term, srlimit=4)["search"]:
        page = next(iter(call(titles=hit["title"], prop="pageimages", piprop="thumbnail|name", pithumbsize=900)["pages"].values()))
        if "thumbnail" in page and page["pageimage"] not in used:
            return page
    return None


OUT.mkdir(parents=True, exist_ok=True)
credits = []
used = set()

for slug, terms in ARTS.items():
    for number, term in enumerate(terms, start=1):
        try:
            page = find_picture(term, used)
            if page is None:
                print("FAILED", slug, number, "-", term, "(no picture found)")
                continue
            used.add(page["pageimage"])
            (OUT / f"{slug}-{number}.jpg").write_bytes(fetch(page["thumbnail"]["source"]))

            info = next(iter(call(titles="File:" + page["pageimage"], prop="imageinfo", iiprop="extmetadata")["pages"].values()))
            meta = info["imageinfo"][0]["extmetadata"]
            author = re.sub("<[^>]+>", "", meta.get("Artist", {}).get("value", "unknown")).strip()
            licence = meta.get("LicenseShortName", {}).get("value", "check licence")
            credits.append(f"{slug}-{number} ({term}): {page['pageimage']} by {author}, {licence}")
            print("OK    ", slug, number, "-", term)
        except Exception as error:
            print("FAILED", slug, number, "-", term, error)
        time.sleep(1)

(OUT / "state-credits.txt").write_text("\n".join(credits), encoding="utf-8")