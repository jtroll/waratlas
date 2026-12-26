import { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/site-url';

/**
 * Crawler policy:
 * - Standard search engines and social previewers can index the atlas and
 *   permalink pages (/c/, /e/), while skipping raw JSON dumps (/data/) and
 *   iframe views (/embed).
 * - High-volume AI training / bulk scraping bots are restricted from mass
 *   harvesting 10,800+ dynamic conflict pages and serverless OG-image routes
 *   (preventing Denial-of-Wallet on serverless and bandwidth budgets) while
 *   still allowed to read the homepage, /sources, and /changelog.
 */
const BULK_AI_CRAWLERS = [
  'Bytespider',
  'CCBot',
  'GPTBot',
  'Google-Extended',
  'Applebot-Extended',
  'Amazonbot',
  'meta-externalagent',
  'FacebookBot',
  'ClaudeBot',
  'anthropic-ai',
  'PerplexityBot',
  'Diffbot',
  'Omgilibot',
];

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getSiteUrl();
  return {
    rules: [
      {
        userAgent: BULK_AI_CRAWLERS,
        allow: ['/$', '/sources', '/changelog'],
        disallow: ['/c/', '/e/', '/embed', '/data/', '/api/'],
      },
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/api/', '/embed', '/data/'],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
