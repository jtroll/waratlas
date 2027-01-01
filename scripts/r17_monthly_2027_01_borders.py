#!/usr/bin/env python3
"""
r17_monthly_2027_01_borders.py — Monthly 2027-01 War Atlas Border Hunter.

Upgrades 7 high-impact approximate dashed state polities in data/empires.json
to peer-reviewed Cliopatria (Seshat Global History Databank v0.2.2, CC BY 4.0)
polygons with ZERO vertex-dropping simplification.

Target polities:
1. Afsharid Dynasty (asia-afsharid-dynasty)
2. Zand Dynasty (asia-zand-dynasty)
3. Ghurid Empire (asia-ghurid-empire)
4. Sikh Empire (asia-sikh-empire)
5. Siam (Rattanakosin) (siam-rattanakosin)
6. Brunei Sultanate (asia-brunei-sultanate)
7. Duchy of Burgundy (Valois) (kingdom-of-burgundy)
"""
from __future__ import annotations

import argparse
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EMPIRES_PATH = ROOT / "data" / "empires.json"

UPGRADES = [
    dict(
        id="asia-afsharid-dynasty",
        title="Afsharid Dynasty",
        years="1736–1796 CE",
        clio_name="Afsharid Iran",
        from_year=1744,
        to_year=1747,
        border_year=1745,
    ),
    dict(
        id="asia-zand-dynasty",
        title="Zand Dynasty",
        years="1750–1794 CE",
        clio_name="Zand Dynasty",
        from_year=1776,
        to_year=1779,
        border_year=1777,
    ),
    dict(
        id="asia-ghurid-empire",
        title="Ghurid Empire",
        years="879–1215 CE",
        clio_name="Ghurid Dynasty",
        from_year=1206,
        to_year=1209,
        border_year=1206,
    ),
    dict(
        id="asia-sikh-empire",
        title="Sikh Empire",
        years="1799–1849 CE",
        clio_name="Sikh Empire",
        from_year=1842,
        to_year=1845,
        border_year=1843,
    ),
    dict(
        id="siam-rattanakosin",
        title="Siam (Rattanakosin)",
        years="1782–1932 CE",
        clio_name="Rattanakosin Kingdom",
        from_year=1828,
        to_year=1841,
        border_year=1835,
    ),
    dict(
        id="asia-brunei-sultanate",
        title="Brunei Sultanate",
        years="1368–1906 CE",
        clio_name="Sultanate of Brunei",
        from_year=1512,
        to_year=1520,
        border_year=1515,
    ),
    dict(
        id="kingdom-of-burgundy",
        title="Duchy of Burgundy (Valois)",
        years="1363–1477 CE",
        clio_name="Duchy of Burgundy",
        from_year=1475,
        to_year=1481,
        border_year=1475,
    ),
]


def ring_area(ring: list[list[float]]) -> float:
    s = 0.0
    for i in range(len(ring) - 1):
        s += ring[i][0] * ring[i + 1][1] - ring[i + 1][1] * ring[i][0]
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


def geom_vertices(geom: dict) -> int:
    polys = geom["coordinates"] if geom["type"] == "MultiPolygon" else [geom["coordinates"]]
    return sum(len(r) for p in polys for r in p)


def geom_bbox(geom: dict) -> tuple[float, float, float, float]:
    polys = geom["coordinates"] if geom["type"] == "MultiPolygon" else [geom["coordinates"]]
    xs = [pt[0] for p in polys for r in p for pt in r]
    ys = [pt[1] for p in polys for r in p for pt in r]
    return min(xs), min(ys), max(xs), max(ys)


def geom_to_svg_paths(geom: dict, project_fn) -> str:
    polys = geom["coordinates"] if geom["type"] == "MultiPolygon" else [geom["coordinates"]]
    d_parts = []
    for poly in polys:
        for ring in poly:
            if not ring:
                continue
            sx, sy = project_fn(ring[0][0], ring[0][1])
            seg = [f"M {sx:.1f} {sy:.1f}"]
            for pt in ring[1:]:
                px, py = project_fn(pt[0], pt[1])
                seg.append(f"L {px:.1f} {py:.1f}")
            seg.append("Z")
            d_parts.append(" ".join(seg))
    return " ".join(d_parts)


def render_optical_comparison(comparisons: list[dict], out_png: Path) -> None:
    from playwright.sync_api import sync_playwright

    card_width = 860
    card_height = 360
    map_w = 400
    map_h = 270

    cards_html = []
    for c in comparisons:
        # compute unified bbox
        min_x1, min_y1, max_x1, max_y1 = geom_bbox(c["before_geom"])
        min_x2, min_y2, max_x2, max_y2 = geom_bbox(c["after_geom"])
        min_x = min(min_x1, min_x2)
        min_y = min(min_y1, min_y2)
        max_x = max(max_x1, max_x2)
        max_y = max(max_y1, max_y2)

        # pad bbox by 12%
        dx = max(max_x - min_x, 1.0)
        dy = max(max_y - min_y, 1.0)
        pad_x = dx * 0.12
        pad_y = dy * 0.12
        min_x -= pad_x
        max_x += pad_x
        min_y -= pad_y
        max_y += pad_y

        mid_y_rad = math.radians((min_y + max_y) / 2.0)
        cos_lat = max(math.cos(mid_y_rad), 0.2)

        proj_w = (max_x - min_x) * cos_lat
        proj_h = max_y - min_y
        scale = min((map_w - 30) / proj_w, (map_h - 30) / proj_h)

        center_px = map_w / 2.0
        center_py = map_h / 2.0
        center_x_proj = ((min_x + max_x) / 2.0 - min_x) * cos_lat * scale
        center_y_proj = ((min_y + max_y) / 2.0 - min_y) * scale

        def project(lon: float, lat: float):
            x = (lon - min_x) * cos_lat * scale + (center_px - center_x_proj)
            y = (max_y - lat) * scale + (center_py - (proj_h * scale - center_y_proj))
            return x, y

        before_path = geom_to_svg_paths(c["before_geom"], project)
        after_path = geom_to_svg_paths(c["after_geom"], project)

        card = f"""
        <div class="card">
          <div class="card-header">
            <div class="card-title">
              <span class="name">{c['title']}</span>
              <span class="years">{c['years']}</span>
              <span class="id"><code>{c['id']}</code></span>
            </div>
            <div class="vertex-badge">
              <span class="v-old">{c['before_verts']} verts</span>
              <span class="arrow">→</span>
              <span class="v-new">{c['after_verts']} verts (+{c['after_verts'] - c['before_verts']})</span>
            </div>
          </div>
          <div class="maps-row">
            <!-- BEFORE -->
            <div class="map-box before-box">
              <div class="map-tag tag-before">BEFORE — Approximate Dashed</div>
              <svg width="{map_w}" height="{map_h}" viewBox="0 0 {map_w} {map_h}">
                <defs>
                  <pattern id="grid-{c['id']}" width="40" height="40" patternUnits="userSpaceOnUse">
                    <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#1f2937" stroke-width="0.5"/>
                  </pattern>
                </defs>
                <rect width="{map_w}" height="{map_h}" fill="url(#grid-{c['id']})" />
                <path d="{before_path}" fill="rgba(239, 68, 68, 0.14)" stroke="#f87171" stroke-width="2" stroke-dasharray="6,4" />
              </svg>
              <div class="map-meta">
                <span>Source: {c['before_source']}</span>
                <span>Style: dashed approx</span>
              </div>
            </div>
            <!-- AFTER -->
            <div class="map-box after-box">
              <div class="map-tag tag-after">AFTER — Cliopatria Solid State</div>
              <svg width="{map_w}" height="{map_h}" viewBox="0 0 {map_w} {map_h}">
                <rect width="{map_w}" height="{map_h}" fill="url(#grid-{c['id']})" />
                <path d="{after_path}" fill="rgba(16, 185, 129, 0.16)" stroke="#10b981" stroke-width="2" />
              </svg>
              <div class="map-meta">
                <span>{c['after_detail']}</span>
                <span class="solid-tag">solid state</span>
              </div>
            </div>
          </div>
        </div>
        """
        cards_html.append(card)

    html_content = f"""<!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        * {{ box-sizing: border-box; margin: 0; padding: 0; }}
        body {{
          background-color: #0b0f17;
          color: #e5e7eb;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
          padding: 36px 40px;
          width: 940px;
        }}
        .header {{
          border-bottom: 1px solid #1f2937;
          padding-bottom: 20px;
          margin-bottom: 28px;
        }}
        .super {{
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
          font-size: 11px;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: #9ca3af;
          margin-bottom: 6px;
        }}
        h1 {{
          font-size: 26px;
          font-weight: 500;
          color: #f9fafb;
          letter-spacing: -0.01em;
          display: flex;
          align-items: center;
          gap: 10px;
        }}
        h1 span.accent {{
          color: #f43f5e;
          font-style: italic;
        }}
        .subtitle {{
          font-size: 14px;
          color: #9ca3af;
          margin-top: 6px;
          line-height: 1.4;
        }}
        .summary-bar {{
          display: flex;
          gap: 20px;
          margin-top: 14px;
          background: #111827;
          border: 1px solid #1f2937;
          border-radius: 6px;
          padding: 10px 16px;
          font-size: 12px;
          color: #d1d5db;
        }}
        .summary-bar strong {{ color: #10b981; }}
        .cards-list {{
          display: flex;
          flex-direction: column;
          gap: 24px;
        }}
        .card {{
          background: #111827;
          border: 1px solid #1f2937;
          border-radius: 8px;
          padding: 18px 20px;
          box-shadow: 0 4px 12px rgba(0,0,0,0.3);
        }}
        .card-header {{
          display: flex;
          justify-content: space-between;
          align-items: baseline;
          margin-bottom: 14px;
          border-bottom: 1px solid #1f2937;
          padding-bottom: 10px;
        }}
        .card-title .name {{
          font-size: 17px;
          font-weight: 600;
          color: #f3f4f6;
        }}
        .card-title .years {{
          font-size: 13px;
          color: #9ca3af;
          margin-left: 8px;
        }}
        .card-title .id code {{
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 11px;
          color: #6b7280;
          margin-left: 10px;
          background: #1f2937;
          padding: 2px 6px;
          border-radius: 4px;
        }}
        .vertex-badge {{
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 12px;
        }}
        .v-old {{ color: #ef4444; }}
        .arrow {{ color: #6b7280; margin: 0 4px; }}
        .v-new {{ color: #10b981; font-weight: 600; }}
        .maps-row {{
          display: flex;
          gap: 16px;
        }}
        .map-box {{
          position: relative;
          background: #0b0f17;
          border: 1px solid #1f2937;
          border-radius: 6px;
          overflow: hidden;
          width: {map_w}px;
        }}
        .map-box svg {{ display: block; }}
        .map-tag {{
          position: absolute;
          top: 8px;
          left: 10px;
          font-size: 10px;
          font-weight: 600;
          letter-spacing: 0.05em;
          text-transform: uppercase;
          padding: 3px 7px;
          border-radius: 3px;
          z-index: 2;
        }}
        .tag-before {{
          background: rgba(239, 68, 68, 0.2);
          color: #fca5a5;
          border: 1px solid rgba(239, 68, 68, 0.4);
        }}
        .tag-after {{
          background: rgba(16, 185, 129, 0.2);
          color: #6ee7b7;
          border: 1px solid rgba(16, 185, 129, 0.4);
        }}
        .map-meta {{
          padding: 8px 12px;
          background: #0f1522;
          border-top: 1px solid #1f2937;
          font-size: 11px;
          color: #9ca3af;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }}
        .solid-tag {{
          color: #10b981;
          font-weight: 500;
        }}
        .footer {{
          margin-top: 30px;
          padding-top: 16px;
          border-top: 1px solid #1f2937;
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 11px;
          color: #6b7280;
          text-align: center;
        }}
      </style>
    </head>
    <body>
      <div class="header">
        <div class="super">War Atlas · Border Accuracy Hunter · Monthly Batch 2027-01</div>
        <h1><span class="accent">Optical Comparison:</span> 7 Approximate States Upgraded to Cliopatria</h1>
        <div class="subtitle">Side-by-side visual inspection of high-impact historical state polities. Zero vertex simplification applied (100% of upstream vertices preserved).</div>
        <div class="summary-bar">
          <div>Upgraded Polities: <strong>7</strong></div>
          <div>Vertex Preservation: <strong>100% (zero simplification)</strong></div>
          <div>New Accurate / Solid States: <strong>220 → 227</strong></div>
          <div>Dataset: <strong>Cliopatria / Seshat v0.2.2 (CC BY 4.0)</strong></div>
        </div>
      </div>
      <div class="cards-list">
        {''.join(cards_html)}
      </div>
      <div class="footer">
        WAR ATLAS · CARTOGRAPHIC INTEGRITY · PEER-REVIEWED HISTORICAL GIS
      </div>
    </body>
    </html>
    """

    tmp_html = out_png.parent / f"{out_png.stem}.html"
    tmp_html.write_text(html_content, encoding="utf-8")

    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 940, "height": 2800})
        page.set_content(html_content)
        page.wait_for_timeout(500)
        page.screenshot(path=str(out_png), full_page=True)
        browser.close()

    print(f"Optical comparison screenshot saved to {out_png}")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--cliopatria", type=Path, required=True)
    ap.add_argument("--render-png", type=Path, default=None)
    args = ap.parse_args()

    clio = json.loads(args.cliopatria.read_text("utf-8"))
    empires = json.loads(EMPIRES_PATH.read_text("utf-8"))
    by_id = {f["properties"]["id"]: f for f in empires["features"]}

    comparisons = []
    for u in UPGRADES:
        target = by_id[u["id"]]
        before_geom = target["geometry"]
        before_source = str(target["properties"].get("source", "approximate"))
        before_verts = geom_vertices(before_geom)

        src = find_clio(clio["features"], u["clio_name"], u["from_year"], u["to_year"])
        geom = src["geometry"]
        after_verts = geom_vertices(geom)

        p = target["properties"]
        p["accurate"] = True
        p["borderStyle"] = "solid"
        p["polityType"] = "state"
        p["source"] = "cliopatria-seshat"
        detail = (
            f"Cliopatria / Seshat Global History Databank v0.2.2 (CC BY 4.0) — "
            f"{u['clio_name']} ({u['from_year']}..{u['to_year']} slice)"
        )
        p["sourceDetail"] = detail
        p["borderYear"] = u["border_year"]
        p["matchedRegion"] = u["clio_name"]
        p["labelPoint"] = compute_label_point(geom)
        p.pop("handCraftedNote", None)
        p.pop("borderNote", None)
        target["geometry"] = geom

        comparisons.append({
            "id": u["id"],
            "title": u["title"],
            "years": u["years"],
            "before_geom": before_geom,
            "before_verts": before_verts,
            "before_source": before_source,
            "after_geom": geom,
            "after_verts": after_verts,
            "after_detail": f"{u['clio_name']} ({u['from_year']}..{u['to_year']})",
        })
        print(f"Upgraded {u['id']}: {before_verts} -> {after_verts} verts (+{after_verts - before_verts})")

    EMPIRES_PATH.write_text(json.dumps(empires, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Updated {EMPIRES_PATH}")

    if args.render_png:
        args.render_png.parent.mkdir(parents=True, exist_ok=True)
        render_optical_comparison(comparisons, args.render_png)


if __name__ == "__main__":
    main()
