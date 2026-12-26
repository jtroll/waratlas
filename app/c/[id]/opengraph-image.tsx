import { ImageResponse } from 'next/og';
import { findConflict, resolveConflictId } from '@/lib/server/conflict-index';
import { formatCasualties, formatYearRange, importanceLabel } from '@/lib/format';
import { formatWorldPopShare } from '@/lib/population';
import { isValidSlug } from '@/lib/security';

export const runtime = 'nodejs';
export const alt = 'War Atlas — Conflict Card';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const OG_CACHE_HEADERS = {
  'Cache-Control': 'public, max-age=86400, s-maxage=31536000, stale-while-revalidate=604800',
};
const NOT_FOUND_HEADERS = {
  'Cache-Control': 'public, max-age=3600, s-maxage=3600',
};

/** Simple equirectangular projection into a 320×160 locator box. */
function projectPoint(lon: number, lat: number, w: number, h: number): { x: number; y: number } {
  const x = ((lon + 180) / 360) * w;
  const y = ((90 - lat) / 180) * h;
  return {
    x: Math.max(8, Math.min(w - 8, x)),
    y: Math.max(8, Math.min(h - 8, y)),
  };
}

export default async function ConflictOgImage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isValidSlug(id)) {
    return new Response('Not found', { status: 404, headers: NOT_FOUND_HEADERS });
  }
  const conflict = findConflict(resolveConflictId(id));
  if (!conflict) {
    return new Response('Not found', { status: 404, headers: NOT_FOUND_HEADERS });
  }

  const title = conflict.name;
  const span = formatYearRange(conflict.startYear, conflict.endYear);
  const importance = importanceLabel(conflict.importance).toUpperCase();
  const summary =
    conflict.hook ??
    conflict.description ??
    'An interactive cartography of thousands of named wars across 5,000 years of human history.';
  const trimmedSummary = summary.length > 165 ? `${summary.slice(0, 162)}…` : summary;

  const hasRange = !!conflict.casualtyRange && conflict.casualtyRange.high > conflict.casualtyRange.low;
  const casualtyText = hasRange
    ? `${formatCasualties(conflict.casualtyRange!.low)} – ${formatCasualties(conflict.casualtyRange!.high)} dead`
    : conflict.casualties != null
      ? `${formatCasualties(conflict.casualties)} est. dead`
      : 'Casualties unrecorded';
  const popShareRaw = formatWorldPopShare(conflict.casualties, conflict.startYear, conflict.casualtyRange);
  const popShare = popShareRaw ? popShareRaw.replace(/≈/g, '~') : null;
  const footerTag = `WAR ATLAS · /C/${conflict.id.toUpperCase().slice(0, 32)}`;

  const pin = projectPoint(conflict.coordinates[0], conflict.coordinates[1], 320, 160);
  const belligerents = (conflict.countries ?? []).slice(0, 4).join(' · ');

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
            <div style={{ width: 8, height: 8, background: '#de4f44' }} />
            <span>{importance}</span>
            <span style={{ color: '#5d5a54' }}>·</span>
            <span style={{ color: '#e8ab3e' }}>{span}</span>
          </div>
        </div>

        {/* Center Content + Locator Box */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 40, flex: 1 }}>
          <div style={{ display: 'flex', flexDirection: 'column', flex: 1, maxWidth: 720 }}>
            <div
              style={{
                display: 'flex',
                fontSize: title.length > 38 ? 44 : 56,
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
                display: 'flex',
                fontSize: 22,
                lineHeight: 1.45,
                fontStyle: conflict?.hook ? 'italic' : 'normal',
                color: '#c7c2b8',
              }}
            >
              {trimmedSummary}
            </div>
            {belligerents && (
              <div
                style={{
                  display: 'flex',
                  marginTop: 18,
                  fontSize: 15,
                  fontFamily: 'sans-serif',
                  color: '#918d84',
                }}
              >
                {belligerents}
              </div>
            )}
          </div>

          {/* Minimal Coordinate Locator */}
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
            {/* Equator + Prime Meridian hairlines */}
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
            {/* Crosshair */}
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: Math.round(pin.y),
                height: 1,
                background: 'rgba(222, 79, 68, 0.25)',
              }}
            />
            <div
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: Math.round(pin.x),
                width: 1,
                background: 'rgba(222, 79, 68, 0.25)',
              }}
            />
            {/* Outer ring */}
            <div
              style={{
                position: 'absolute',
                left: Math.round(pin.x - 16),
                top: Math.round(pin.y - 16),
                width: 32,
                height: 32,
                borderRadius: 999,
                border: '1.5px solid rgba(222, 79, 68, 0.65)',
                background: 'rgba(222, 79, 68, 0.14)',
              }}
            />
            {/* Inner dot */}
            <div
              style={{
                position: 'absolute',
                left: Math.round(pin.x - 5),
                top: Math.round(pin.y - 5),
                width: 10,
                height: 10,
                borderRadius: 999,
                background: '#de4f44',
              }}
            />
            {conflict && (
              <div
                style={{
                  display: 'flex',
                  position: 'absolute',
                  right: 10,
                  bottom: 8,
                  fontSize: 12,
                  fontFamily: 'monospace',
                  color: '#8f8b82',
                }}
              >
                {`${Math.abs(conflict.coordinates[1]).toFixed(1)}°${conflict.coordinates[1] >= 0 ? 'N' : 'S'} ${Math.abs(conflict.coordinates[0]).toFixed(1)}°${conflict.coordinates[0] >= 0 ? 'E' : 'W'}`}
              </div>
            )}
          </div>
        </div>

        {/* Footer Stat Bar */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'baseline',
            borderTop: '1px solid rgba(239, 235, 226, 0.16)',
            paddingTop: 20,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 16 }}>
            {casualtyText && (
              <span style={{ fontSize: 28, color: '#efebe2', letterSpacing: '-0.01em' }}>
                {casualtyText}
              </span>
            )}
            {popShare && (
              <span style={{ fontSize: 16, fontFamily: 'monospace', color: '#e8ab3e' }}>
                {popShare}
              </span>
            )}
          </div>
          <div style={{ display: 'flex', fontSize: 14, fontFamily: 'monospace', letterSpacing: '0.08em', color: '#7c7870' }}>
            {footerTag}
          </div>
        </div>
      </div>
    ),
    { ...size, headers: OG_CACHE_HEADERS },
  );
}
