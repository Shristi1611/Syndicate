import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

# City: the Wikipedia page whose main picture is that city's heritage art
PAGES = {
    "Jaipur": "Rajput painting",
    "Udaipur": "Pichhwai",
    "Varanasi": "Banarasi sari",
    "Agra": "Mughal painting",
    "Kolkata": "Kalighat painting",
    "Amritsar": "Phulkari",
    "Mumbai": "Warli painting",
    "Leh": "Thangka",
    "Kerala": "Kerala mural painting",
    "Delhi": "Jali",
    "Manali": "Pahari painting",
    "Rishikesh": "Rangoli",
    "Goa": "Azulejo",
    "Darjeeling": "Mandala",
    "Andaman": "Kalamkari",
    "Meghalaya": "Madhubani painting",
}

OUT = Path(__file__).parent / "public" / "art"
API = "https://en.wikipedia.org/w/api.php?"
HEADERS = {"User-Agent": "SyndicateHackathon/1.0 (https://github.com/Shristi1611/Syndicate)"}


def fetch(url):
    request = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(request, timeout=30) as reply:
        return reply.read()


def ask(**params):
    params.update(action="query", format="json", redirects=1)
    data = json.loads(fetch(API + urllib.parse.urlencode(params)))
    return next(iter(data["query"]["pages"].values()))


OUT.mkdir(parents=True, exist_ok=True)
credits = []

for city, title in PAGES.items():
    try:
        page = ask(titles=title, prop="pageimages", piprop="thumbnail|name", pithumbsize=900)
        (OUT / f"{city.lower()}.jpg").write_bytes(fetch(page["thumbnail"]["source"]))

        info = ask(titles="File:" + page["pageimage"], prop="imageinfo", iiprop="extmetadata")
        meta = info["imageinfo"][0]["extmetadata"]
        author = re.sub("<[^>]+>", "", meta.get("Artist", {}).get("value", "unknown")).strip()
        licence = meta.get("LicenseShortName", {}).get("value", "check licence")
        credits.append(f"{city} ({title}): {page['pageimage']} by {author}, {licence}")
        print("OK    ", city, "-", title)
    except Exception as error:
        print("FAILED", city, "-", title, error)
    time.sleep(1)

(OUT / "credits.txt").write_text("\n".join(credits), encoding="utf-8")