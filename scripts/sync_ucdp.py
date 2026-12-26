#!/usr/bin/env python3
"""
sync_ucdp.py — Refresh ongoing modern conflict figures from official UCDP datasets.

Auto-discovers the latest UCDP Battle-Related Deaths (BRD) conflict-level CSV
and the latest UCDP Candidate GED monthly CSVs from https://ucdp.uu.se/downloads/.
Updates mapped ongoing conflicts in data/conflicts.json with:
  - Verified battle-related death ranges (low / best / high)
  - Honest endYear (null while active in the latest UCDP Candidate year)
  - Up-to-date UCDP citation in `sources`
  - Sync metadata in lib/generated/ucdp-sync.json

Zero external dependencies (Python 3 stdlib only). Designed to run both
manually and monthly via .github/workflows/ucdp-monthly-sync.yml.
"""
import csv
import io
import json
import re
import urllib.request
import zipfile
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONFLICTS_PATH = ROOT / "data" / "conflicts.json"
META_PATH = ROOT / "lib" / "generated" / "ucdp-sync.json"
DOWNLOADS_URL = "https://ucdp.uu.se/downloads/"
UA = {"User-Agent": "WarAtlas/1.0 (https://github.com/jtroll/waratlas; non-commercial historical atlas)"}

# Mapping: War Atlas conflict id -> list of UCDP conflict_ids + start year filter
# `keep_higher_existing`: when True, preserve broader historical excess-mortality
# headline estimates (e.g., famine/civilian deaths in Sudan/Yemen/Syria) while
# still recording UCDP's verified battle-death floor in casualtyRange notes.
UCDP_MAP = {
    "russo-ukrainian-war-2022": {
        "cids": ["13243"],
        "since": 2022,
        "keep_higher_existing": False,
        "note_prefix": "UCDP verified battle-related deaths since Feb 2022 (excluding unconfirmed losses and pre-2022 Donbas casualties).",
    },
    "gaza-war-2023": {
        "cids": ["234"],
        "since": 2023,
        "keep_higher_existing": False,
        "note_prefix": "UCDP verified battle-related deaths since Oct 2023 (conservative floor relative to broader excess-mortality studies).",
    },
    "sudan-conflict-2023": {
        "cids": ["309"],
        "since": 2023,
        "keep_higher_existing": True,
        "note_prefix": "UCDP verified battle-related deaths since Apr 2023; broader UN/academic estimates including famine and indirect deaths are substantially higher.",
    },
    "iran-israel-conflict-2024": {
        "cids": ["16905"],
        "since": 2024,
        "keep_higher_existing": False,
        "note_prefix": "UCDP verified battle-related deaths in direct Iran–Israel / regional hostilities.",
    },
    "war-in-amhara": {
        "cids": ["16069"],
        "since": 2023,
        "keep_higher_existing": False,
        "note_prefix": "UCDP verified battle-related deaths in the Ethiopian federal–Fano conflict in Amhara.",
    },
    "burkinabe-insurgency": {
        "cids": ["360"],
        "since": 2018,
        "keep_higher_existing": False,
        "note_prefix": "UCDP verified state-based battle-related deaths in Burkina Faso.",
    },
    "northern-mali-conflict-2012": {
        "cids": ["11347"],
        "since": 2012,
        "keep_higher_existing": False,
        "note_prefix": "UCDP verified state-based battle-related deaths in Mali since 2012.",
    },
    "boko-haram-insurgency-2009": {
        "cids": ["297", "13641"],
        "since": 2009,
        "keep_higher_existing": True,
        "note_prefix": "UCDP verified state-based battle deaths (JAS/Boko Haram & ISWAP); broader estimates including famine and displacement run higher.",
    },
    "somali-civil-war": {
        "cids": ["337"],
        "since": 1991,
        "keep_higher_existing": True,
        "note_prefix": "UCDP verified state-based battle deaths since 1991; total toll including 1991–92 and 2011 famines is far higher.",
    },
    "yemeni-civil-war": {
        "cids": ["230"],
        "since": 2014,
        "keep_higher_existing": True,
        "note_prefix": "UCDP verified battle deaths since 2014; UN estimates including war-induced famine and disease exceed 375,000.",
    },
    "syrian-civil-war": {
        "cids": ["299"],
        "since": 2011,
        "keep_higher_existing": True,
        "note_prefix": "UCDP verified state-based battle deaths since 2011; broader SOHR/UN estimates including detention and non-state violence exceed 500,000.",
    },
    "kashmir-conflict": {
        "cids": ["364"],
        "since": 1989,
        "keep_higher_existing": True,
        "note_prefix": "UCDP verified battle-related deaths since 1989.",
    },
    "myanmar-civil-war": {
        "cids": ["221", "222", "231", "253", "264", "14609"],
        "since": 2021,
        "keep_higher_existing": False,
        "note_prefix": "UCDP verified state-based battle-related deaths across Myanmar's post-2021 civil war fronts.",
    },
    "second-lebanon-war-2024": {
        "cids": ["426"],
        "since": 2024,
        "keep_higher_existing": False,
        "note_prefix": "UCDP verified Israel–Hezbollah battle-related deaths since 2024.",
    },
}


def fetch_bytes(url: str, retries: int = 3) -> bytes:
    import time
    last_err = None
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=30) as resp:
                return resp.read()
        except Exception as err:
            last_err = err
            if attempt < retries - 1:
                time.sleep(2 * (attempt + 1))
    raise last_err


def discover_ucdp_urls():
    html = fetch_bytes(DOWNLOADS_URL).decode("utf-8", "ignore")
    brd_matches = sorted(
        set(re.findall(r'https?://ucdp\.uu\.se/downloads/brd/ucdp-brd-conf-(\d+)-csv\.zip', html, re.I)),
        key=lambda v: int(v),
    )
    if not brd_matches:
        raise RuntimeError("Could not find UCDP BRD CSV download URL on ucdp.uu.se/downloads/")
    latest_ver_raw = brd_matches[-1]
    brd_url = f"https://ucdp.uu.se/downloads/brd/ucdp-brd-conf-{latest_ver_raw}-csv.zip"
    brd_ver = f"{latest_ver_raw[:-1]}.{latest_ver_raw[-1]}" if len(latest_ver_raw) >= 2 else latest_ver_raw

    cand_urls = sorted(
        set(re.findall(r'https?://ucdp\.uu\.se/downloads/candidateged/GEDEvent_v[^\s"\'<>]+\.csv', html, re.I))
    )
    # Keep only the latest major version's candidate files (e.g. v26_*)
    major = latest_ver_raw[:-1]
    cand_urls = [u for u in cand_urls if f"_v{major}_" in u]
    return brd_ver, brd_url, cand_urls


def parse_candidate_through(cand_urls):
    latest = None
    for u in cand_urls:
        # e.g. GEDEvent_v26_01_26_09.csv or GEDEvent_v26_0_11.csv
        m = re.search(r'_v(\d+)_\d+_(\d+)_(\d+)\.csv$', u)
        if m:
            yr = 2000 + int(m.group(2))
            mo = int(m.group(3))
            tag = f"{yr:04d}-{mo:02d}"
            if latest is None or tag > latest:
                latest = tag
            continue
        m2 = re.search(r'_v(\d+)_0_(\d+)\.csv$', u)
        if m2:
            yr = 2000 + int(m2.group(1))
            mo = int(m2.group(2))
            tag = f"{yr:04d}-{mo:02d}"
            if latest is None or tag > latest:
                latest = tag
    return latest


def main():
    brd_ver, brd_url, cand_urls = discover_ucdp_urls()
    cand_through = parse_candidate_through(cand_urls)
    print(f"Discovered UCDP BRD v{brd_ver}: {brd_url}")
    print(f"Discovered {len(cand_urls)} Candidate files (through {cand_through}): {cand_urls}")

    # 1. Load BRD yearly totals: (cid, year) -> (low, best, high)
    zbytes = fetch_bytes(brd_url)
    zf = zipfile.ZipFile(io.BytesIO(zbytes))
    csv_name = [n for n in zf.namelist() if n.endswith(".csv")][0]
    brd_by_cid_year = defaultdict(lambda: [0, 0, 0])
    brd_max_year = 0
    for r in csv.DictReader(io.TextIOWrapper(zf.open(csv_name), encoding="utf-8-sig")):
        cid = str(r.get("conflict_id", "")).strip()
        yr = int(float(r.get("year") or 0))
        if not cid or yr <= 0:
            continue
        brd_max_year = max(brd_max_year, yr)
        lo = int(float(r.get("bd_low") or 0))
        be = int(float(r.get("bd_best") or 0))
        hi = int(float(r.get("bd_high") or 0))
        lo = min(lo, be)
        hi = max(hi, be)
        slot = brd_by_cid_year[(cid, yr)]
        slot[0] += lo
        slot[1] += be
        slot[2] += hi

    # 2. Load Candidate GED events for years strictly after brd_max_year
    cand_by_cid_year = defaultdict(lambda: [0, 0, 0])
    cand_max_year = brd_max_year
    for u in cand_urls:
        raw = fetch_bytes(u).decode("utf-8-sig", "ignore")
        for r in csv.DictReader(io.StringIO(raw)):
            if str(r.get("type_of_violence", "")).strip() != "1":
                continue
            cid = str(r.get("conflict_new_id", "")).strip()
            yr = int(float(r.get("year") or 0))
            if not cid or yr <= brd_max_year:
                continue
            cand_max_year = max(cand_max_year, yr)
            lo = int(float(r.get("low") or 0))
            be = int(float(r.get("best") or 0))
            hi = int(float(r.get("high") or 0))
            lo = min(lo, be)
            hi = max(hi, be)
            slot = cand_by_cid_year[(cid, yr)]
            slot[0] += lo
            slot[1] += be
            slot[2] += hi

    conflicts = json.loads(CONFLICTS_PATH.read_text(encoding="utf-8"))
    by_id = {c["id"]: c for c in conflicts}

    source_label = (
        f"UCDP v{brd_ver} + Candidate ({cand_through})"
        if cand_through
        else f"UCDP v{brd_ver}"
    )
    source_obj = {
        "label": f"Uppsala Conflict Data Program ({source_label})",
        "url": "https://ucdp.uu.se/",
    }

    updated = 0
    for war_id, cfg in UCDP_MAP.items():
        rec = by_id.get(war_id)
        if not rec:
            print(f"WARN: {war_id} not found in data/conflicts.json")
            continue

        since = cfg["since"]
        cids = set(cfg["cids"])
        tot_lo = tot_be = tot_hi = 0
        active_latest = False
        for (cid, yr), (lo, be, hi) in brd_by_cid_year.items():
            if cid in cids and yr >= since:
                tot_lo += lo
                tot_be += be
                tot_hi += hi
                if yr >= brd_max_year and be > 0:
                    active_latest = True
        for (cid, yr), (lo, be, hi) in cand_by_cid_year.items():
            if cid in cids and yr >= since:
                tot_lo += lo
                tot_be += be
                tot_hi += hi
                if yr >= cand_max_year and be > 0:
                    active_latest = True

        if tot_be <= 0:
            continue

        # Ensure ongoing conflicts active in the latest UCDP window have endYear: None
        if active_latest:
            rec["endYear"] = None

        existing_cas = rec.get("casualties") or 0
        existing_range = rec.get("casualtyRange") or {}

        if cfg["keep_higher_existing"] and existing_cas > tot_hi:
            # Keep broader excess-mortality headline, set UCDP verified deaths as lower bound
            new_lo = min(tot_lo, existing_range.get("low") or tot_lo)
            new_hi = max(existing_range.get("high") or existing_cas, existing_cas, tot_hi)
            rec["casualtyRange"] = {
                "low": int(new_lo),
                "high": int(new_hi),
                "source": f"{existing_range.get('source', 'Scholarly / UN estimates')}; {source_label}"
                if "UCDP" not in str(existing_range.get("source", ""))
                else existing_range.get("source", source_label),
                "notes": f"{cfg['note_prefix']} UCDP verified battle deaths ({since}–{cand_max_year}): {tot_be:,} ({tot_lo:,}–{tot_hi:,}).",
            }
        else:
            rec["casualties"] = int(tot_be)
            rec["casualtyRange"] = {
                "low": int(min(tot_lo, tot_be)),
                "high": int(max(tot_hi, tot_be)),
                "source": source_label,
                "notes": cfg["note_prefix"],
            }

        # Upsert UCDP source entry
        sources = list(rec.get("sources") or [])
        sources = [s for s in sources if not (isinstance(s, dict) and str(s.get("label", "")).startswith("Uppsala Conflict Data Program (UCDP"))]
        sources.append(source_obj)
        rec["sources"] = sources

        updated += 1
        print(f"  Updated {war_id}: UCDP {since}-{cand_max_year} best={tot_be:,} ({tot_lo:,}-{tot_hi:,}), active={active_latest}")

    CONFLICTS_PATH.write_text(json.dumps(conflicts, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    meta = {
        "brdVersion": brd_ver,
        "brdThroughYear": brd_max_year,
        "candidateThrough": cand_through,
        "syncedAt": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "conflictsUpdated": updated,
    }
    META_PATH.write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8")
    print(f"Done: updated {updated} conflicts; wrote {META_PATH.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
