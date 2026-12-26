#!/usr/bin/env python3
"""
r16_dedup_and_link.py — Merge verified duplicate major conflict records and add
missing `partOf` parent links so sub-campaigns don't double-count in global tallies.

Every removed ID is recorded in scripts/data/id_redirects.json so existing
/c/<id> permalinks and #conflict=<id> deep links continue to resolve cleanly.
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONFLICTS_PATH = ROOT / "data" / "conflicts.json"
REDIRECTS_PATH = ROOT / "scripts" / "data" / "id_redirects.json"

# Verified exact-duplicate pairs: (drop_id, keep_id)
# Always keeps the more canonical ID (and preserves any exhibit-referenced ID).
MERGES = [
    # Ancient / Medieval
    ("three-kingdoms-wars", "three-kingdoms-war-184"),
    ("three-kingdoms-china", "three-kingdoms-war-184"),
    ("nanboku-cho-war", "taiheiki-wars"),
    ("vijayanagara-bahmani-wars", "bahmani-vijayanagara-wars"),
    ("timurid-invasions", "timurid-conquests"),
    ("delhi-invasion-timur", "timurid-invasion-india"),
    ("sengoku-period-japan", "sengoku-period"),
    ("spanish-conquest-granada", "spanish-moorish-granada"),
    # Early Modern
    ("portuguese-conquest-moluccas-extended", "portuguese-expansion-moluccas"),
    ("spanish-conquest-aztec-empire", "spanish-conquest-mexico"),
    ("spanish-conquest-inca-empire", "spanish-conquest-peru"),
    ("french-huguenot-wars", "french-wars-of-religion"),
    ("dutch-revolt-start", "eighty-years-war"),
    ("cyprus-war-1570", "ottoman-venetian-war-1570"),
    ("ottoman-conquest-cyprus", "ottoman-venetian-war-1570"),
    ("anglo-spanish-armada", "anglo-spanish-war-1585-1604"),
    ("imjin-war-korean-perspective", "korean-invasions-toyotomi"),
    ("korean-war-resistance-1592", "korean-invasions-toyotomi"),
    ("ming-qing-transition", "qing-conquest-ming"),
    ("ottoman-venetian-crete-extended", "ottoman-venetian-war-crete"),
    ("polish-swedish-war", "deluge-swedish-invasion-1655"),
    ("metacom-war", "king-philips-war"),
    ("swedish-great-northern-war", "great-northern-war"),
    ("war-of-spanish-succession-extended", "war-spanish-succession"),
    ("russo-circassian-genocide", "russo-circassian-war"),
    ("russo-ottoman-war-1768", "russo-turkish-war-1768-1774"),
    ("french-revolution-wars-1792", "french-revolution-wars"),
    # 19th Century
    ("al-kanemi-s-defence-of-bornu", "bornu-resistance-to-the-sokoto-jihad"),
    ("hundred-days-campaign", "hundred-days"),
    ("americas-apache-raids-frontier-1850", "apache-wars"),
    ("dungan-rebellion", "dungan-revolt"),
    ("triple-alliance-war-detail", "war-of-triple-alliance"),
    ("colombian-war-thousand-days", "thousand-days-war"),
    # 20th Century
    ("verdun-offensive", "battle-verdun"),
    ("somme-offensive", "battle-somme"),
    ("warlord-era-1916", "warlord-era"),
    ("greek-turkish-war", "greco-turkish-war"),
    ("first-northern-expedition", "northern-expedition-1926"),
    ("anti-japanese-invasion-war-china", "second-sino-japanese-war"),
    ("north-africa-campaign", "north-african-campaign"),
    ("indonesian-war-independence", "indonesian-national-revolution-1945"),
    ("partition-of-india-and-pakistan-war", "partition-of-india-1947"),
    ("congolese-civil-war", "congo-crisis"),
    ("guatemala-internal-conflict", "guatemalan-civil-war"),
    ("americas-colombian-conflict-farc-1964", "colombian-civil-war"),
    ("biafran-war", "nigerian-civil-war"),
    ("northern-ireland-conflict-the-troubles", "troubles-northern-ireland-1968"),
    ("aceh-rebellion-1976", "aceh-conflict"),
    ("mozambique-civil-war-2", "mozambique-civil-war"),
    ("mozambique-renamo-war", "mozambique-civil-war"),
    ("nicaraguan-revolution-contra-war", "nicaraguan-civil-war"),
    ("afghan-soviet-war-extended", "soviet-afghanistan-war"),
    ("el-salvador-civil-war", "salvadoran-civil-war"),
    ("sudanese-civil-war", "south-sudan-independence-war"),
    ("kashmir-insurgency-1989", "kashmir-conflict"),
    ("burundi-civil-war", "burundian-civil-war"),
    # 21st Century
    ("afghan-war-2001-2021", "afghanistan-war"),
    ("boko-haram-insurgency", "boko-haram-insurgency-2009"),
    ("first-libyan-civil-war", "libyan-civil-war-2011"),
    ("mali-war-2012", "northern-mali-conflict-2012"),
    ("isis-in-iraq-and-syria", "isis-conflict-iraq-syria"),
    ("second-libyan-civil-war", "libyan-civil-war-2014"),
    ("donbas-war-2", "donbas-war"),
    ("russo-ukrainian-war", "russo-ukrainian-war-2022"),
    ("israel-hamas-war-2023", "gaza-war-2023"),
]

# Missing parent links (child_id -> parent_id) so sub-campaigns properly link
# in the conflict graph and aren't double-counted in global death tallies.
ADD_PARENT = {
    "barbarossa-operation": "world-war-2",
    "north-african-campaign": "world-war-2",
    "continuation-war": "world-war-2",
    "winter-war": "world-war-2",
    "second-sino-japanese-war-shanghai": "second-sino-japanese-war",
    "xuzhou-campaign": "second-sino-japanese-war",
    "taiyuan-campaign": "second-sino-japanese-war",
    "changping-campaign-second-sino": "second-sino-japanese-war",
    "mongol-conquest-song": "mongol-invasion-china",
    "first-balkan-war-1912": "balkan-wars",
    "second-balkan-war-1913": "balkan-wars",
    "operation-desert-shield": "gulf-war",
    "crimean-war-siege-of-sevastopol": "crimean-war",
    "battle-of-lepanto": "ottoman-venetian-war-1570",
    "timurid-invasion-india": "timurid-conquests",
    "actium-battle": "third-roman-civil-war",
    "philippi-battle": "second-roman-civil-war",
    "bukhara-mongol-capture": "khorasan-conquest-genghis",
    "samarkand-siege": "khorasan-conquest-genghis",
    "bosnian-genocide": "bosnian-war",
    "bangladesh-genocide": "bangladesh-liberation-war",
    "donbas-war": "russo-ukrainian-war-2022",
    "ukraine-crimea-annexation": "russo-ukrainian-war-2022",
}

# Targeted factual date fixes noticed during audit
DATE_FIXES = {
    "barbarossa-operation": {"endYear": 1941},          # June-Dec 1941, not 1941-1944
    "gaza-war-2023": {"endYear": None},                 # Title says 2023-present; ongoing past 2024
    "russo-ukrainian-war-2022": {"startYear": 2014, "endYear": None, "name": "Russo-Ukrainian War (2014–present)"},
    "isis-conflict-iraq-syria": {"endYear": 2019},      # Territorial caliphate fell 2019 (Baghuz)
}


def merge_lists(a, b):
    out = list(a or [])
    seen = set(out)
    for item in (b or []):
        if item not in seen:
            seen.add(item)
            out.append(item)
    return out


def merge_sources(a, b):
    out = list(a or [])
    seen = {json.dumps(s, sort_keys=True) for s in out}
    for s in (b or []):
        k = json.dumps(s, sort_keys=True)
        if k not in seen:
            seen.add(k)
            out.append(s)
    return out


def main():
    conflicts = json.loads(CONFLICTS_PATH.read_text(encoding="utf-8"))
    redirects = json.loads(REDIRECTS_PATH.read_text(encoding="utf-8"))

    by_id = {c["id"]: c for c in conflicts}
    dropped = {}
    dropped_names = {}

    for drop_id, keep_id in MERGES:
        if drop_id not in by_id or keep_id not in by_id:
            print(f"SKIP missing pair: {drop_id} -> {keep_id}")
            continue
        drop = by_id[drop_id]
        keep = by_id[keep_id]

        # Preserve richer editorial fields onto keep
        for field in ("hook", "narrative", "significance", "wikipediaUrl"):
            if not keep.get(field) and drop.get(field):
                keep[field] = drop[field]
        if len(drop.get("description") or "") > len(keep.get("description") or ""):
            keep["description"] = drop["description"]
        if not keep.get("casualtyRange") and drop.get("casualtyRange"):
            keep["casualtyRange"] = drop["casualtyRange"]
        if keep.get("casualties") is None and drop.get("casualties") is not None:
            keep["casualties"] = drop["casualties"]
        keep["importance"] = max(keep.get("importance", 1), drop.get("importance", 1))

        keep["countries"] = merge_lists(keep.get("countries"), drop.get("countries"))
        keep["locations"] = merge_lists(keep.get("locations"), drop.get("locations"))
        if keep.get("polityIds") or drop.get("polityIds"):
            merged_pols = merge_lists(keep.get("polityIds"), drop.get("polityIds"))
            if merged_pols:
                keep["polityIds"] = merged_pols
        if keep.get("sources") or drop.get("sources"):
            keep["sources"] = merge_sources(keep.get("sources"), drop.get("sources"))
        merged_part = [
            p for p in merge_lists(keep.get("partOf"), drop.get("partOf"))
            if p not in (keep_id, drop_id, keep["name"], drop["name"])
        ]
        keep["partOf"] = merged_part

        dropped[drop_id] = keep_id
        dropped_names[drop["name"]] = keep_id
        redirects[drop_id] = keep_id

    # Remove dropped records
    conflicts = [c for c in conflicts if c["id"] not in dropped]
    by_id = {c["id"]: c for c in conflicts}

    # Rewrite any existing partOf or redirect chains that pointed at dropped ids/names
    for k, v in list(redirects.items()):
        while v in dropped:
            v = dropped[v]
        redirects[k] = v

    for c in conflicts:
        if c.get("partOf"):
            new_p = []
            seen = set()
            for ref in c["partOf"]:
                mapped = dropped.get(ref, dropped_names.get(ref, ref))
                if mapped in (c["id"], c["name"]):
                    continue
                if mapped not in seen:
                    seen.add(mapped)
                    new_p.append(mapped)
            c["partOf"] = new_p

    # Add missing parent links
    added_links = 0
    for child_id, parent_id in ADD_PARENT.items():
        if child_id in by_id and parent_id in by_id:
            child = by_id[child_id]
            if parent_id not in (child.get("partOf") or []) and by_id[parent_id]["name"] not in (child.get("partOf") or []):
                child.setdefault("partOf", []).append(parent_id)
                added_links += 1

    # Apply targeted date fixes
    for cid, patch in DATE_FIXES.items():
        if cid in by_id:
            by_id[cid].update(patch)

    CONFLICTS_PATH.write_text(json.dumps(conflicts, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    REDIRECTS_PATH.write_text(json.dumps(dict(sorted(redirects.items())), indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    print(f"Merged {len(dropped)} duplicate conflicts; added {added_links} parent links; total conflicts now {len(conflicts)}; redirects now {len(redirects)}")


if __name__ == "__main__":
    main()
