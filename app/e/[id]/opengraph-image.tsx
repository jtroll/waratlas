import { ImageResponse } from 'next/og';
import { findEmpire, getEmpireWikipedia, warsOfEmpire } from '@/lib/server/conflict-index';
import { getEmpireDescription } from '@/lib/empire-descriptions';
import { formatYearRange, isEmpireDashed, polityTypeLabel } from '@/lib/format';
import { isValidSlug } from '@/lib/security';

export const runtime = 'nodejs';
export const alt = 'War Atlas — Polity Card';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const OG_CACHE_HEADERS = {
  'Cache-Control': 'public, max-age=86400, s-maxage=31536000, stale-while-revalidate=604800',
};
const NOT_FOUND_HEADERS = {
  'Cache-Control': 'public, max-age=3600, s-maxage=3600',
};

export default async function EmpireOgImage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isValidSlug(id)) {
    return new Response('Not found', { status: 404, headers: NOT_FOUND_HEADERS });
  }
  const empire = findEmpire(id);
  if (!empire) {
    return new Response('Not found', { status: 404, headers: NOT_FOUND_HEADERS });
  }
  const desc = getEmpireDescription(empire.id);
  const wiki = getEmpireWikipedia(empire.id);
  const warsCount = warsOfEmpire(empire.id).length;

  const title = empire.name;
  const span = formatYearRange(empire.startYear, empire.endYear);
  const dashed = isEmpireDashed(empire);
  const kind =
    empire.polityType === 'state' || !empire.polityType
      ? 'EMPIRE'
      : polityTypeLabel(empire.polityType).toUpperCase();
  const color = empire.color && /^#[0-9a-f]{3,8}$/i.test(empire.color) ? empire.color : '#de4f44';

  const summary =
    desc?.hook ??
    wiki?.extract ??
    'Historical polity borders and linked armed conflicts in War Atlas.';
  const trimmedSummary = summary.length > 175 ? `${summary.slice(0, 172)}…` : summary;

  // Map empire bbox into a 320×160 equirectangular locator box
  const box = empire.bbox
    ? {
        x0: Math.max(4, ((empire.bbox[0] + 180) / 360) * 320),
        x1: Math.min(316, ((empire.bbox[2] + 180) / 360) * 320),
        y0: Math.max(4, ((90 - empire.bbox[3]) / 180) * 160),
        y1: Math.min(156, ((90 - empire.bbox[1]) / 180) * 160),
      }
    : null;

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: '#090e12',
          color: '#efebe2',
          padding: '48px 56px',
          fontFamily: 'Georgia, serif',
          border: '1px solid rgba(239, 235, 226, 0.14)',
        }}
      >
        {/* Top Masthead */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderBottom: '1px solid rgba(239, 235, 226, 0.16)',
            paddingBottom: 20,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'baseline', fontSize: 30, letterSpacing: '-0.02em' }}>
            <span style={{ fontStyle: 'italic', color: '#de4f44', marginRight: 8 }}>War</span>
            <span>Atlas</span>
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              fontSize: 15,
              fontFamily: 'monospace',
              letterSpacing: '0.1em',
              color: '#a8a49c',
            }}
          >
            <div style={{ width: 10, height: 10, background: color }} />
            <span>{dashed ? `${kind} · APPROXIMATE` : kind}</span>
            <span style={{ color: '#5d5a54' }}>·</span>
            <span style={{ color: '#e8ab3e' }}>{span}</span>
          </div>
        </div>

        {/* Center Content + Extent Box */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 40, flex: 1 }}>
          <div style={{ display: 'flex', flexDirection: 'column', flex: 1, maxWidth: 720 }}>
            <div
              style={{
                fontSize: title.length > 34 ? 44 : 56,
                lineHeight: 1.08,
                letterSpacing: '-0.02em',
                color: '#efebe2',
                marginBottom: 18,
              }}
            >
              {title}
            </div>
            <div
              style={{
                fontSize: 22,
                lineHeight: 1.45,
                fontStyle: desc?.hook ? 'italic' : 'normal',
                color: '#c7c2b8',
              }}
            >
              {trimmedSummary}
            </div>
          </div>

          <div
            style={{
              width: 320,
              height: 160,
              display: 'flex',
              position: 'relative',
              background: '#0e151c',
              border: '1px solid rgba(239, 235, 226, 0.18)',
            }}
          >
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: 80,
                height: 1,
                background: 'rgba(239, 235, 226, 0.10)',
              }}
            />
            <div
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: 160,
                width: 1,
                background: 'rgba(239, 235, 226, 0.10)',
              }}
            />
            {box && (
              <div
                style={{
                  position: 'absolute',
                  left: Math.round(box.x0),
                  top: Math.round(box.y0),
                  width: Math.max(12, Math.round(box.x1 - box.x0)),
                  height: Math.max(12, Math.round(box.y1 - box.y0)),
                  background: `${color}38`,
                  border: dashed ? `2px dashed ${color}` : `2px solid ${color}`,
                }}
              />
            )}
            <div
              style={{
                position: 'absolute',
                right: 10,
                bottom: 8,
                fontSize: 12,
                fontFamily: 'monospace',
                color: '#8f8b82',
              }}
            >
              {dashed ? 'APPROX. EXTENT' : 'RECONSTRUCTED'}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'baseline',
            borderTop: '1px solid rgba(239, 235, 226, 0.16)',
            paddingTop: 20,
          }}
        >
          <div style={{ display: 'flex', fontSize: 24, color: '#efebe2' }}>
            {warsCount > 0 ? `${warsCount} linked ${warsCount === 1 ? 'conflict' : 'conflicts'} in the atlas` : 'Explore shifting borders in War Atlas'}
          </div>
          <div style={{ display: 'flex', fontSize: 14, fontFamily: 'monospace', letterSpacing: '0.08em', color: '#7c7870' }}>
            {`WAR ATLAS · /E/${empire.id.toUpperCase().slice(0, 32)}`}
          </div>
        </div>
      </div>
    ),
    { ...size, headers: OG_CACHE_HEADERS },
  );
}
