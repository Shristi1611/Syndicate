import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

# City: the Wikipedia page whose main photo we use
PAGES = {
    "Delhi": "India Gate",
    "Agra": "Taj Mahal",
    "Amritsar": "Golden Temple",
    "Manali": "Manali, Himachal Pradesh",
    "Rishikesh": "Rishikesh",
    "Leh": "Leh Palace",
    "Jaipur": "Hawa Mahal",
    "Udaipur": "Lake Palace",
    "Mumbai": "Gateway of India",
    "Goa": "Palolem Beach",
    "Varanasi": "Varanasi",
    "Kolkata": "Victoria Memorial, Kolkata",
    "Darjeeling": "Darjeeling",
    "Kerala": "Kerala backwaters",
    "Andaman": "Radhanagar Beach",
    "Meghalaya": "Living root bridges",
}

OUT = Path(__file__).parent / "public" / "cities"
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
        page = ask(titles=title, prop="pageimages", piprop="thumbnail|name", pithumbsize=500)
        (OUT / f"{city.lower()}.jpg").write_bytes(fetch(page["thumbnail"]["source"]))

        info = ask(titles="File:" + page["pageimage"], prop="imageinfo", iiprop="extmetadata")
        meta = info["imageinfo"][0]["extmetadata"]
        author = re.sub("<[^>]+>", "", meta.get("Artist", {}).get("value", "unknown")).strip()
        licence = meta.get("LicenseShortName", {}).get("value", "check licence")
        credits.append(f"{city}: {page['pageimage']} by {author}, {licence}")
        print("OK    ", city)
    except Exception as error:
        print("FAILED", city, error)
    time.sleep(1)

(OUT / "credits.txt").write_text("\n".join(credits), encoding="utf-8")
