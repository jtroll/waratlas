import { describe, expect, it } from 'vitest';
import { isValidSlug, safeHttpUrl, safeJsonLd, safeRecordGet } from '@/lib/security';
import { conflictsToCSV } from '@/lib/export';
import type { Conflict } from '@/lib/types';

describe('isValidSlug', () => {
  it('accepts valid conflict and empire slugs', () => {
    expect(isValidSlug('world-war-2')).toBe(true);
    expect(isValidSlug('united-states-1959')).toBe(true);
    expect(isValidSlug('30-years-war')).toBe(true);
  });

  it('rejects prototype keys, path traversal, uppercase, and oversized slugs', () => {
    expect(isValidSlug('__proto__')).toBe(false);
    expect(isValidSlug('toString')).toBe(false);
    expect(isValidSlug('../etc/passwd')).toBe(false);
    expect(isValidSlug('world-war-2/../../x')).toBe(false);
    expect(isValidSlug('')).toBe(false);
    expect(isValidSlug('-leading-dash')).toBe(false);
    expect(isValidSlug('a'.repeat(121))).toBe(false);
  });
});

describe('safeRecordGet', () => {
  it('blocks Object.prototype keys while returning own properties', () => {
    const dict: Record<string, string> = { old: 'new' };
    expect(safeRecordGet(dict, 'old')).toBe('new');
    expect(safeRecordGet(dict, 'toString')).toBeUndefined();
    expect(safeRecordGet(dict, 'constructor')).toBeUndefined();
    expect(safeRecordGet(dict, '__proto__')).toBeUndefined();
    expect(safeRecordGet(dict, 'hasOwnProperty')).toBeUndefined();
  });
});

describe('safeJsonLd', () => {
  it('escapes HTML script-breakout characters while remaining valid JSON', () => {
    const payload = { name: 'War </script><script>alert(1)</script> & Allies' };
    const out = safeJsonLd(payload);
    expect(out).not.toContain('</script>');
    expect(out).not.toContain('<');
    expect(out).not.toContain('>');
    expect(out).not.toContain('&');
    expect(JSON.parse(out)).toEqual(payload);
  });
});

describe('safeHttpUrl', () => {
  it('allows https and http URLs and rejects javascript/data/vbscript schemes', () => {
    expect(safeHttpUrl('https://en.wikipedia.org/wiki/World_War_II')).toBe(
      'https://en.wikipedia.org/wiki/World_War_II',
    );
    expect(safeHttpUrl('http://example.org/source')).toBe('http://example.org/source');
    expect(safeHttpUrl('javascript:alert(1)')).toBeNull();
    expect(safeHttpUrl('  JaVaScRiPt:alert(1)')).toBeNull();
    expect(safeHttpUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(safeHttpUrl('vbscript:msgbox(1)')).toBeNull();
    expect(safeHttpUrl('/relative/path')).toBeNull();
    expect(safeHttpUrl('')).toBeNull();
  });
});

describe('CSV export formula-injection neutralization', () => {
  it('prefixes formula-triggering cells including leading whitespace/tab/pipe', () => {
    const evil: Conflict = {
      id: 'test-1',
      name: '=HYPERLINK("https://evil.example","Click")',
      startYear: -500,
      endYear: -499,
      coordinates: [10, 20],
      countries: ['+CMD', '  @SUM(A1:A2)'],
      locations: [],
      partOf: [],
      casualties: 100,
      importance: 3,
      wikipediaUrl: null,
      description: '\t=1+1',
    };
    const csv = conflictsToCSV([evil]);
    // Numeric BCE year stays numeric
    expect(csv).toContain(',-500,-499,');
    // Formula strings are neutralized with a leading apostrophe
    expect(csv).toContain(`"'=HYPERLINK`);
    expect(csv).toContain(`,'+CMD;   @SUM(A1:A2),`);
    expect(csv).toContain(`,'\t=1+1`);
  });
});
