/**
 * Shared security helpers for server and client rendering.
 *
 * Pure functions with zero runtime dependencies — safe in Next.js server
 * components, client components, route handlers, and Node validation scripts.
 */

const SLUG_RE = /^[A-Za-z0-9\u00C0-\u024F\u1E00-\u1EFF][A-Za-z0-9\u00C0-\u024F\u1E00-\u1EFF-]{0,119}$/;
const FORBIDDEN_SLUGS = new Set([
  '__proto__',
  'constructor',
  'prototype',
  'toString',
  'valueOf',
  'hasOwnProperty',
  'isPrototypeOf',
  'propertyIsEnumerable',
  'toLocaleString',
]);

/** Strict slug check for conflict and empire IDs (supports legacy mixed-case
 *  or accented redirect slugs while rejecting empty strings, JS prototype
 *  keys, path traversal, slashes, whitespace, markup, and oversized inputs). */
export function isValidSlug(id: unknown): id is string {
  return typeof id === 'string' && SLUG_RE.test(id) && !FORBIDDEN_SLUGS.has(id);
}

/** Own-property lookup on plain object dictionaries so user-controlled keys
 *  like "toString", "constructor", or "__proto__" never return functions
 *  inherited from Object.prototype. */
export function safeRecordGet<T>(
  record: Record<string, T> | null | undefined,
  key: string,
): T | undefined {
  if (!record || typeof key !== 'string') return undefined;
  return Object.prototype.hasOwnProperty.call(record, key) ? record[key] : undefined;
}

/** Serialize an object for `<script type="application/ld+json">` safely.
 *  Escapes `<`, `>`, `&`, and Unicode line separators so no string inside
 *  the JSON payload can break out of the `<script>` tag (`</script>` XSS). */
export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

/** Validate that an external link uses an explicit `https:` or `http:` scheme.
 *  Returns the normalized URL string or `null` for `javascript:`, `data:`,
 *  `vbscript:`, relative paths, or malformed strings. */
export function safeHttpUrl(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed.href;
  } catch {
    return null;
  }
}
