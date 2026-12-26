/**
 * Historical world population estimates (3100 BCE – 2026 CE) for putting war
 * casualties in per-capita perspective ("% of world population").
 *
 * Primary source:
 *   HYDE 3.3 (Klein Goldewijk et al., PBL Netherlands Environmental Assessment
 *   Agency / Utrecht University, CC BY 3.0) for 10,000 BCE – 2023 CE, extended
 *   to 2026 via UN World Population Prospects (2024), as compiled by Our World
 *   in Data (https://ourworldindata.org/grapher/population).
 *
 * Pre-modern global population figures carry substantial uncertainty (±15–30%
 * before 1500 CE). Ratios returned here should be read as orders of magnitude,
 * alongside the underlying casualty ranges.
 */

// [year, estimated global population in people]
const WORLD_POP_SERIES: readonly [number, number][] = [
  [-3100, 14_000_000],
  [-2500, 20_000_000],
  [-2000, 27_000_000],
  [-1500, 38_000_000],
  [-1000, 50_000_000],
  [-500, 100_000_000],
  [-200, 150_000_000],
  [1, 190_000_000],
  [200, 195_000_000],
  [500, 195_000_000],
  [750, 215_000_000],
  [1000, 275_000_000],
  [1200, 380_000_000],
  [1300, 430_000_000],
  [1400, 375_000_000], // post-Black Death dip
  [1500, 460_000_000],
  [1600, 555_000_000],
  [1700, 610_000_000],
  [1750, 770_000_000],
  [1800, 990_000_000],
  [1850, 1_260_000_000],
  [1900, 1_650_000_000],
  [1914, 1_800_000_000],
  [1939, 2_300_000_000],
  [1950, 2_536_000_000],
  [1960, 3_035_000_000],
  [1970, 3_700_000_000],
  [1980, 4_458_000_000],
  [1990, 5_327_000_000],
  [2000, 6_143_000_000],
  [2010, 6_957_000_000],
  [2020, 7_841_000_000],
  [2026, 8_230_000_000],
];

/** Log-linear interpolation of estimated global population at `year`. */
export function worldPopulationAt(year: number): number {
  if (year <= WORLD_POP_SERIES[0][0]) return WORLD_POP_SERIES[0][1];
  const last = WORLD_POP_SERIES[WORLD_POP_SERIES.length - 1];
  if (year >= last[0]) return last[1];

  for (let i = 0; i < WORLD_POP_SERIES.length - 1; i++) {
    const [y0, p0] = WORLD_POP_SERIES[i];
    const [y1, p1] = WORLD_POP_SERIES[i + 1];
    if (year >= y0 && year <= y1) {
      const t = (year - y0) / (y1 - y0);
      return Math.round(Math.exp(Math.log(p0) * (1 - t) + Math.log(p1) * t));
    }
  }
  return last[1];
}

function fmtPct(pct: number): string {
  if (pct >= 10) return `${pct.toFixed(0)}%`;
  if (pct >= 1) return `${pct.toFixed(1)}%`;
  if (pct >= 0.1) return `${pct.toFixed(2)}%`;
  return `${pct.toFixed(2)}%`;
}

/**
 * Format a death figure (or low–high range) as a percentage of estimated world
 * population at `year`. Returns null when the share is below 0.01% (too small
 * for a meaningful global-share callout).
 */
export function formatWorldPopShare(
  deaths: number | null,
  year: number,
  range?: { low: number; high: number } | null,
): string | null {
  const pop = worldPopulationAt(year);
  if (!(pop > 0)) return null;

  if (range && range.high > range.low && range.high > 0) {
    const hiPct = (range.high / pop) * 100;
    if (hiPct < 0.01) return null;
    const loPct = (range.low / pop) * 100;
    const loStr = loPct < 0.01 ? '<0.01%' : fmtPct(loPct);
    const hiStr = fmtPct(hiPct);
    return loStr === hiStr
      ? `≈ ${hiStr} of world pop.`
      : `≈ ${loStr}–${hiStr} of world pop.`;
  }

  if (deaths == null || !(deaths > 0)) return null;
  const pct = (deaths / pop) * 100;
  if (pct < 0.01) return null;
  return `≈ ${fmtPct(pct)} of world pop.`;
}
