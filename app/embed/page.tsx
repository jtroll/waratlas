'use client';

import AtlasApp from '@/components/AtlasApp';

/**
 * Embeddable iframe view (/embed). Accepts the exact same URL hash parameters
 * as the main atlas (#year=, #conflict=, #empire=, #exhibit=, #lat/lon/zoom),
 * skips the automatic first-visit welcome tour, and sets frame-ancestors *
 * in next.config.js so articles, essays, and courses can embed live maps.
 */
export default function EmbedPage() {
  return <AtlasApp embed />;
}
