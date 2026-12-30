#!/usr/bin/env python3
"""
r16_trial1_cliopatria_borders.py — Trial Run #1 of the War Atlas Border Hunter.

Upgrades 6 high-impact approximate dashed state polities in data/empires.json
to peer-reviewed Cliopatria (Seshat Global History Databank, CC BY 4.0) polygons
with ZERO vertex-dropping simplification.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EMPIRES_PATH = ROOT / "data" / "empires.json"

UPGRADES = [
    dict(
        id="qin-dynasty",
        clio_name="Qin Dynasty",
        from_year=-210,
        to_year=-209,
        border_year=-210,
    ),
    dict(
        id="western-roman-empire",
        clio_name="Western Roman Empire",
        from_year=426,
        to_year=438,
        border_year=430,
    ),
    dict(
        id="assyrian-empire-peak",
        clio_name="Neo-Assyrian Empire",
        from_year=-675,
        to_year=-616,
        border_year=-650,
    ),
    dict(
        id="neo-babylonian-empire",
        clio_name="Neo-Babylonian Empire",
        from_year=-600,
        to_year=-551,
        border_year=-580,
    ),
    dict(
        id="asia-majapahit",
        clio_name="Majapahit",
        from_year=1363,
        to_year=1401,
        border_year=1380,
    ),
    dict(
        id="durrani-empire",
        clio_name="Durrani Empire",
        from_year=1772,
        to_year=1787,
        border_year=1775,
    ),
]


def ring_area(ring: list[list[float]]) -> float:
    s = 0.0
    for i in range(len(ring) - 1):
        s += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1]
    return abs(s) / 2.0


def compute_label_point(geom: dict) -> list[float]:
    polys = geom["coordinates"] if geom["type"] == "MultiPolygon" else [geom["coordinates"]]
    best_ring = max((p[0] for p in polys if p and len(p[0]) >= 4), key=ring_area)
    a = cx = cy = 0.0
    for i in range(len(best_ring) - 1):
        x0, y0 = best_ring[i][0], best_ring[i][1]
        x1, y1 = best_ring[i + 1][0], best_ring[i + 1][1]
        cross = x0 * y1 - x1 * y0
        a += cross
        cx += (x0 + x1) * cross
        cy += (y0 + y1) * cross
    xs = [p[0] for p in best_ring]
    ys = [p[1] for p in best_ring]
    min_x, max_x = min(xs), max(xs)
    min_y, max_y = min(ys), max(ys)
    if abs(a) > 1e-9:
        cx /= 3.0 * a
        cy /= 3.0 * a
        if min_x <= cx <= max_x and min_y <= cy <= max_y:
            return [round(cx, 4), round(cy, 4)]
    return [round((min_x + max_x) / 2, 4), round((min_y + max_y) / 2, 4)]


def find_clio(features: list[dict], name: str, fy: int, ty: int) -> dict:
    for f in features:
        p = f["properties"]
        if p.get("Name") == name and p.get("FromYear") == fy and p.get("ToYear") == ty:
            return f
    raise ValueError(f"Cliopatria feature not found: {name!r} ({fy}..{ty})")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--cliopatria", type=Path, required=True)
    args = ap.parse_args()

    clio = json.loads(args.cliopatria.read_text("utf-8"))
    empires = json.loads(EMPIRES_PATH.read_text("utf-8"))
    by_id = {f["properties"]["id"]: f for f in empires["features"]}

    for u in UPGRADES:
        target = by_id[u["id"]]
        src = find_clio(clio["features"], u["clio_name"], u["from_year"], u["to_year"])
        geom = src["geometry"]
        p = target["properties"]
        p["accurate"] = True
        p["borderStyle"] = "solid"
        p["polityType"] = "state"
        p["source"] = "cliopatria-seshat"
        p["sourceDetail"] = (
            f"Cliopatria / Seshat Global History Databank v0.0.1 (CC BY 4.0) — "
            f"{u['clio_name']} ({u['from_year']}..{u['to_year']} slice)"
        )
        p["borderYear"] = u["border_year"]
        p["matchedRegion"] = u["clio_name"]
        p["labelPoint"] = compute_label_point(geom)
        p.pop("handCraftedNote", None)
        p.pop("borderNote", None)
        target["geometry"] = geom
        print(f"Upgraded {u['id']} -> Cliopatria {u['clio_name']} ({u['from_year']}..{u['to_year']})")

    EMPIRES_PATH.write_text(json.dumps(empires, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


if __name__ == "__main__":
    main()
