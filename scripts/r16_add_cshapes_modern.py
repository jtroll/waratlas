#!/usr/bin/env python3
"""
r16_add_cshapes_modern.py — Integrate Cold War & modern sovereign state
polygons from CShapes 2.0 (ETH Zürich, CC BY-NC-SA 4.0) into data/empires.json
and fetch matching Wikipedia summaries into data/empire-wikipedia.json.

Preserves EVERY vertex from CShapes 2.0 verbatim (zero vertex simplification;
scripts/build-data.mjs handles 4-decimal rounding at build time).

Usage:
    python3 scripts/r16_add_cshapes_modern.py [--cshapes /path/to/CShapes-2.0.geojson]
"""
from __future__ import annotations

import argparse
import json
import math
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EMPIRES_PATH = ROOT / "data" / "empires.json"
WIKI_PATH = ROOT / "data" / "empire-wikipedia.json"
CSHAPES_URL = "https://icr.ethz.ch/data/cshapes/CShapes-2.0.geojson"
USER_AGENT = "WarAtlas/0.3 (https://github.com/jtroll/waratlas; non-commercial historical atlas)"

# Curated Cold War & modern major sovereign states from CShapes 2.0.
# Each entry:
#   id, name, cshapes_name, match_year (year inside the desired CShapes slice),
#   startYear, endYear, color, wiki_title, borderNote (optional)
SPECS: list[dict] = [
    # North America
    dict(
        id="united-states-1886", name="United States (1886–1958)",
        cshapes_name="United States of America", match_year=1945,
        startYear=1886, endYear=1958, color="#4a6b8a",
        wiki_title="United_States",
        borderNote="Contiguous 48 states prior to Alaska and Hawaii statehood (1959).",
    ),
    dict(
        id="united-states-1959", name="United States",
        cshapes_name="United States of America", match_year=2000,
        startYear=1959, endYear=2026, color="#4a6b8a",
        wiki_title="United_States",
    ),
    dict(
        id="canada-modern", name="Canada",
        cshapes_name="Canada", match_year=2000,
        startYear=1948, endYear=2026, color="#9e4b52",
        wiki_title="Canada",
    ),
    dict(
        id="mexico-modern", name="Mexico",
        cshapes_name="Mexico", match_year=2000,
        startYear=1900, endYear=2026, color="#4f7a5a",
        wiki_title="Mexico",
    ),
    # South America
    dict(
        id="brazil-modern", name="Brazil",
        cshapes_name="Brazil", match_year=2000,
        startYear=1889, endYear=2026, color="#3f7a5c",
        wiki_title="Brazil",
    ),
    dict(
        id="argentina-modern", name="Argentina",
        cshapes_name="Argentina", match_year=2000,
        startYear=1902, endYear=2026, color="#5a7f9e",
        wiki_title="Argentina",
    ),
    # Europe
    dict(
        id="united-kingdom-modern", name="United Kingdom",
        cshapes_name="United Kingdom", match_year=2000,
        startYear=1948, endYear=2026, color="#8f3a42",
        wiki_title="United_Kingdom",
        borderNote="Metropolitan United Kingdom following Indian independence and postwar decolonization.",
    ),
    dict(
        id="france-modern", name="France",
        cshapes_name="France", match_year=2000,
        startYear=1919, endYear=2026, color="#4c648f",
        wiki_title="France",
    ),
    dict(
        id="west-germany", name="West Germany (FRG)",
        cshapes_name="German Federal Republic", match_year=1970,
        startYear=1949, endYear=1990, color="#6d7280",
        wiki_title="West_Germany",
    ),
    dict(
        id="east-germany", name="East Germany (GDR)",
        cshapes_name="German Democratic Republic", match_year=1970,
        startYear=1949, endYear=1990, color="#8c4c4c",
        wiki_title="East_Germany",
    ),
    dict(
        id="germany-1990", name="Germany",
        cshapes_name="German Federal Republic", match_year=2000,
        startYear=1990, endYear=2026, color="#6d7280",
        wiki_title="Germany",
    ),
    dict(
        id="italy-modern", name="Italy",
        cshapes_name="Italy/Sardinia", match_year=2000,
        startYear=1919, endYear=2026, color="#537a60",
        wiki_title="Italy",
    ),
    dict(
        id="spain-modern", name="Spain",
        cshapes_name="Spain", match_year=2000,
        startYear=1886, endYear=2026, color="#a17b42",
        wiki_title="Spain",
    ),
    dict(
        id="poland-modern", name="Poland",
        cshapes_name="Poland", match_year=2000,
        startYear=1945, endYear=2026, color="#9e5a63",
        wiki_title="Poland",
    ),
    dict(
        id="yugoslavia", name="Yugoslavia",
        cshapes_name="Yugoslavia", match_year=1970,
        startYear=1920, endYear=1992, color="#6b5c8a",
        wiki_title="Yugoslavia",
    ),
    dict(
        id="ukraine-modern", name="Ukraine",
        cshapes_name="Ukraine", match_year=2005,
        startYear=1991, endYear=2026, color="#b09246",
        wiki_title="Ukraine",
        borderNote="Internationally recognized 1991 borders (Crimea and parts of eastern Ukraine occupied by Russia since 2014/2022).",
    ),
    dict(
        id="russian-federation", name="Russian Federation",
        cshapes_name="Russia (Soviet Union)", match_year=2005,
        startYear=1991, endYear=2026, color="#7d4a4a",
        wiki_title="Russia",
        borderNote="Internationally recognized 1991 borders following the dissolution of the USSR.",
    ),
    # Middle East & North Africa
    dict(
        id="republic-of-turkey", name="Turkey",
        cshapes_name="Turkey (Ottoman Empire)", match_year=2000,
        startYear=1923, endYear=2026, color="#9e4d43",
        wiki_title="Turkey",
    ),
    dict(
        id="iran-modern", name="Iran",
        cshapes_name="Iran (Persia)", match_year=2000,
        startYear=1925, endYear=2026, color="#4b7d6b",
        wiki_title="Iran",
    ),
    dict(
        id="iraq-modern", name="Iraq",
        cshapes_name="Iraq", match_year=2000,
        startYear=1932, endYear=2026, color="#8a6d4b",
        wiki_title="Iraq",
    ),
    dict(
        id="syria-modern", name="Syria",
        cshapes_name="Syria", match_year=2000,
        startYear=1946, endYear=2026, color="#80535c",
        wiki_title="Syria",
    ),
    dict(
        id="israel-modern", name="Israel",
        cshapes_name="Israel", match_year=2000,
        startYear=1948, endYear=2026, color="#4e739e",
        wiki_title="Israel",
        borderNote="Borders in Israel/Palestine remain contested; CShapes 2.0 boundaries are shown for reference.",
    ),
    dict(
        id="saudi-arabia", name="Saudi Arabia",
        cshapes_name="Saudi Arabia", match_year=2005,
        startYear=1932, endYear=2026, color="#4b7553",
        wiki_title="Saudi_Arabia",
    ),
    dict(
        id="egypt-modern", name="Egypt",
        cshapes_name="Egypt", match_year=2000,
        startYear=1922, endYear=2026, color="#a6894b",
        wiki_title="Egypt",
    ),
    # Sub-Saharan Africa
    dict(
        id="ethiopia-modern", name="Ethiopia",
        cshapes_name="Ethiopia", match_year=2000,
        startYear=1974, endYear=2026, color="#6d8a4b",
        wiki_title="Ethiopia",
    ),
    dict(
        id="sudan-1956", name="Sudan (1956–2011)",
        cshapes_name="Sudan", match_year=1990,
        startYear=1956, endYear=2011, color="#8f724d",
        wiki_title="Sudan",
    ),
    dict(
        id="sudan-2011", name="Sudan",
        cshapes_name="Sudan", match_year=2015,
        startYear=2011, endYear=2026, color="#8f724d",
        wiki_title="Sudan",
    ),
    dict(
        id="south-sudan", name="South Sudan",
        cshapes_name="South Sudan", match_year=2015,
        startYear=2011, endYear=2026, color="#5c7d6e",
        wiki_title="South_Sudan",
    ),
    dict(
        id="nigeria-modern", name="Nigeria",
        cshapes_name="Nigeria", match_year=2000,
        startYear=1960, endYear=2026, color="#3f7a54",
        wiki_title="Nigeria",
    ),
    dict(
        id="drc-modern", name="Democratic Republic of the Congo",
        cshapes_name="Congo, Democratic Republic of (Zaire)", match_year=2000,
        startYear=1960, endYear=2026, color="#556d96",
        wiki_title="Democratic_Republic_of_the_Congo",
    ),
    dict(
        id="south-africa", name="South Africa",
        cshapes_name="South Africa", match_year=2000,
        startYear=1910, endYear=2026, color="#6b7f59",
        wiki_title="South_Africa",
    ),
    # South, Central & East Asia + Oceania
    dict(
        id="afghanistan-modern", name="Afghanistan",
        cshapes_name="Afghanistan", match_year=2000,
        startYear=1919, endYear=2026, color="#7d6654",
        wiki_title="Afghanistan",
    ),
    dict(
        id="pakistan-1947", name="Pakistan (1947–1971)",
        cshapes_name="Pakistan", match_year=1965,
        startYear=1947, endYear=1971, color="#3d7359",
        wiki_title="Pakistan",
        borderNote="Includes both West Pakistan and East Pakistan (independent as Bangladesh from 1971).",
    ),
    dict(
        id="pakistan-1971", name="Pakistan",
        cshapes_name="Pakistan", match_year=2000,
        startYear=1971, endYear=2026, color="#3d7359",
        wiki_title="Pakistan",
    ),
    dict(
        id="republic-of-india", name="India",
        cshapes_name="India", match_year=2000,
        startYear=1947, endYear=2026, color="#b87842",
        wiki_title="India",
    ),
    dict(
        id="myanmar-modern", name="Myanmar (Burma)",
        cshapes_name="Myanmar (Burma)", match_year=2000,
        startYear=1948, endYear=2026, color="#7d6d48",
        wiki_title="Myanmar",
    ),
    dict(
        id="republic-of-china-1912", name="Republic of China",
        cshapes_name="China", match_year=1948,
        startYear=1912, endYear=1949, color="#5a6f8c",
        wiki_title="Republic_of_China_(1912%E2%80%931949)",
    ),
    dict(
        id="peoples-republic-of-china", name="People's Republic of China",
        cshapes_name="China", match_year=2000,
        startYear=1949, endYear=2026, color="#a8433c",
        wiki_title="China",
    ),
    dict(
        id="japan-modern", name="Japan",
        cshapes_name="Japan", match_year=2000,
        startYear=1945, endYear=2026, color="#9e4c5a",
        wiki_title="Japan",
    ),
    dict(
        id="north-korea", name="North Korea",
        cshapes_name="Korea, People's Republic of", match_year=2000,
        startYear=1948, endYear=2026, color="#8c4a52",
        wiki_title="North_Korea",
    ),
    dict(
        id="south-korea", name="South Korea",
        cshapes_name="Korea, Republic of", match_year=2000,
        startYear=1948, endYear=2026, color="#4e7094",
        wiki_title="South_Korea",
    ),
    dict(
        id="north-vietnam", name="North Vietnam",
        cshapes_name="Vietnam, Democratic Republic of", match_year=1965,
        startYear=1954, endYear=1975, color="#964642",
        wiki_title="North_Vietnam",
    ),
    dict(
        id="south-vietnam", name="South Vietnam",
        cshapes_name="Vietnam, Republic of", match_year=1965,
        startYear=1954, endYear=1975, color="#9c8044",
        wiki_title="South_Vietnam",
    ),
    dict(
        id="vietnam-modern", name="Vietnam",
        cshapes_name="Vietnam, Democratic Republic of", match_year=2000,
        startYear=1975, endYear=2026, color="#964642",
        wiki_title="Vietnam",
    ),
    dict(
        id="indonesia-modern", name="Indonesia",
        cshapes_name="Indonesia", match_year=2010,
        startYear=1949, endYear=2026, color="#a66846",
        wiki_title="Indonesia",
    ),
    dict(
        id="australia-modern", name="Australia",
        cshapes_name="Australia", match_year=2000,
        startYear=1901, endYear=2026, color="#9e7d4b",
        wiki_title="Australia",
    ),
]


def ring_area(ring: list[list[float]]) -> float:
    s = 0.0
    for i in range(len(ring) - 1):
        s += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1]
    return abs(s) / 2.0


def ring_centroid(ring: list[list[float]]) -> list[float]:
    """Signed-area polygon centroid, falling back to bbox midpoint if degenerate."""
    a = 0.0
    cx = 0.0
    cy = 0.0
    for i in range(len(ring) - 1):
        x0, y0 = ring[i][0], ring[i][1]
        x1, y1 = ring[i + 1][0], ring[i + 1][1]
        cross = x0 * y1 - x1 * y0
        a += cross
        cx += (x0 + x1) * cross
        cy += (y0 + y1) * cross
    if abs(a) < 1e-9:
        xs = [p[0] for p in ring]
        ys = [p[1] for p in ring]
        return [round((min(xs) + max(xs)) / 2, 4), round((min(ys) + max(ys)) / 2, 4)]
    cx /= 3.0 * a
    cy /= 3.0 * a
    return [round(cx, 4), round(cy, 4)]


def compute_label_point(geom: dict, cap_lon: float | None, cap_lat: float | None) -> list[float]:
    polys = geom["coordinates"] if geom["type"] == "MultiPolygon" else [geom["coordinates"]]
    best_ring = max((p[0] for p in polys if p and len(p[0]) >= 4), key=ring_area)
    c = ring_centroid(best_ring)
    # Clamp strictly within the largest ring's bbox (and overall bbox)
    xs = [p[0] for p in best_ring]
    ys = [p[1] for p in best_ring]
    min_x, max_x = min(xs), max(xs)
    min_y, max_y = min(ys), max(ys)
    if min_x <= c[0] <= max_x and min_y <= c[1] <= max_y:
        return c
    if cap_lon is not None and cap_lat is not None and min_x <= cap_lon <= max_x and min_y <= cap_lat <= max_y:
        return [round(cap_lon, 4), round(cap_lat, 4)]
    return [round((min_x + max_x) / 2, 4), round((min_y + max_y) / 2, 4)]


def find_cshapes_feature(features: list[dict], name: str, match_year: int) -> dict:
    matches = [
        f for f in features
        if f["properties"].get("cntry_name") == name
        and f["properties"]["gwsyear"] <= match_year <= f["properties"]["gweyear"]
    ]
    if not matches:
        raise ValueError(f"No CShapes feature found for {name!r} at year {match_year}")
    # Prefer the longest-spanning slice covering match_year
    matches.sort(key=lambda f: (f["properties"]["gweyear"] - f["properties"]["gwsyear"]), reverse=True)
    return matches[0]


def fetch_wiki_summary(title: str) -> dict | None:
    url = f"https://en.wikipedia.org/api/rest_v1/page/summary/{title}"
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=15) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                extract = (data.get("extract") or "").strip()
                if not extract:
                    return None
                return {
                    "title": data.get("title", title.replace("_", " ")),
                    "description": data.get("description"),
                    "extract": extract,
                    "url": data.get("content_urls", {}).get("desktop", {}).get("page"),
                    "fetchedAt": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
                    "license": "CC BY-SA 4.0",
                }
        except Exception:
            if attempt < 2:
                time.sleep(1.5 * (attempt + 1))
    return None


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--cshapes", type=Path, default=None, help="Local path to CShapes-2.0.geojson")
    args = ap.parse_args()

    if args.cshapes and args.cshapes.exists():
        cshapes = json.loads(args.cshapes.read_text("utf-8"))
    else:
        print(f"Downloading {CSHAPES_URL} ...")
        req = urllib.request.Request(CSHAPES_URL, headers={"User-Agent": USER_AGENT})
        with urllib.request.urlopen(req, timeout=60) as resp:
            cshapes = json.loads(resp.read().decode("utf-8"))

    empires = json.loads(EMPIRES_PATH.read_text("utf-8"))
    wiki = json.loads(WIKI_PATH.read_text("utf-8"))

    spec_ids = {s["id"] for s in SPECS}
    # Idempotent: drop any previously generated versions of these IDs
    empires["features"] = [f for f in empires["features"] if f["properties"]["id"] not in spec_ids]

    added = 0
    wiki_added = 0
    wiki_cache_by_title: dict[str, dict | None] = {}

    for spec in SPECS:
        src = find_cshapes_feature(cshapes["features"], spec["cshapes_name"], spec["match_year"])
        p = src["properties"]
        geom = src["geometry"]
        lp = compute_label_point(geom, p.get("caplong"), p.get("caplat"))
        border_year = max(spec["startYear"], min(spec["endYear"], spec["match_year"]))

        props: dict = {
            "id": spec["id"],
            "name": spec["name"],
            "startYear": spec["startYear"],
            "endYear": spec["endYear"],
            "color": spec["color"],
            "accurate": True,
            "borderStyle": "solid",
            "polityType": "state",
            "source": "cshapes-2.0",
            "sourceDetail": (
                f"CShapes 2.0 (ETH Zürich, CC BY-NC-SA 4.0) — "
                f"{spec['cshapes_name']} ({p['gwsyear']}–{p['gweyear']} slice)"
            ),
            "borderYear": border_year,
            "matchedRegion": spec["cshapes_name"],
            "labelPoint": lp,
        }
        if spec.get("borderNote"):
            props["borderNote"] = spec["borderNote"]

        empires["features"].append({
            "type": "Feature",
            "properties": props,
            "geometry": geom,
        })
        added += 1

        if spec["id"] not in wiki:
            wt = spec["wiki_title"]
            if wt not in wiki_cache_by_title:
                wiki_cache_by_title[wt] = fetch_wiki_summary(wt)
                time.sleep(0.15)
            entry = wiki_cache_by_title[wt]
            if entry:
                wiki[spec["id"]] = entry
                wiki_added += 1
            else:
                print(f"  WARN: missing Wikipedia summary for {spec['id']} ({wt})")

    EMPIRES_PATH.write_text(json.dumps(empires, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    WIKI_PATH.write_text(json.dumps(wiki, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Added {added} CShapes 2.0 state features (total empires: {len(empires['features'])})")
    print(f"Added {wiki_added} Wikipedia summaries (total summaries: {len(wiki)})")


if __name__ == "__main__":
    main()
