import { describe, expect, it } from 'vitest';
import { formatWorldPopShare, worldPopulationAt } from '@/lib/population';

describe('worldPopulationAt (HYDE 3.3)', () => {
  it('returns sensible anchor figures across 5,000 years', () => {
    expect(worldPopulationAt(-3100)).toBe(14_000_000);
    expect(worldPopulationAt(1)).toBe(190_000_000);
    expect(worldPopulationAt(1939)).toBe(2_300_000_000);
    expect(worldPopulationAt(2026)).toBe(8_230_000_000);
  });

  it('interpolates smoothly between anchor years', () => {
    const pop1925 = worldPopulationAt(1925);
    expect(pop1925).toBeGreaterThan(1_800_000_000);
    expect(pop1925).toBeLessThan(2_300_000_000);
  });
});

describe('formatWorldPopShare', () => {
  it('formats WWII range as ~2.2%-3.7% of world pop', () => {
    const s = formatWorldPopShare(85_000_000, 1939, { low: 50_000_000, high: 85_000_000 });
    expect(s).toBe('≈ 2.2%–3.7% of world pop.');
  });

  it('formats ancient high-mortality wars against smaller contemporary populations', () => {
    const s = formatWorldPopShare(13_000_000, 755, { low: 13_000_000, high: 36_000_000 });
    expect(s).toContain('% of world pop.');
    expect(s).toContain('17%');
  });

  it('returns null when share is below 0.01% or deaths are missing', () => {
    expect(formatWorldPopShare(500, 2020)).toBeNull();
    expect(formatWorldPopShare(null, 1939)).toBeNull();
  });
});
