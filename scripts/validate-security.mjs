#!/usr/bin/env node
/**
 * validate-security.mjs — Security & AI-integrity validator for War Atlas datasets.
 *
 * Defends against:
 *   1. Indirect Prompt Injection (IPI) — invisible Unicode Tag characters
 *      (U+E0000–U+E007F), BiDi overrides (Trojan Source), zero-width steganography,
 *      and overt LLM instruction-override payloads in external/PR-contributed text.
 *   2. Stored XSS & markup injection — <script>, <iframe>, </script>, event
 *      handlers, and javascript:/data:/vbscript: URIs.
 *   3. Open redirects / prototype pollution — strict slug validation on all
 *      conflict IDs, empire IDs, and id_redirects.json keys & targets.
 *
 * Zero external dependencies. Runs as part of `npm run validate` and CI.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,119}$/;
const LEGACY_SLUG_RE = /^[\p{L}\p{N}][\p{L}\p{N}-]{0,119}$/u;
// Unicode Tags (invisible prompt injection), BiDi overrides/isolates, zero-width chars,
// and non-whitespace ASCII control characters.
const HIDDEN_UNICODE_RE = /[\u200B-\u200D\u202A-\u202E\u2066-\u2069\uFEFF\u{E0000}-\u{E007F}\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u;
const HTML_XSS_RE = /<\s*(?:\/\s*script|script|iframe|object|embed|svg)\b|\bon(?:error|load|click|mouseover)\s*=|\b(?:javascript|vbscript)\s*:|\bdata\s*:\s*text\/html/i;
const PROMPT_INJECTION_RE = /(?:ignore\s+(?:all\s+|any\s+)?previous\s+instructions|disregard\s+(?:all\s+)?prior\s+instructions|reveal\s+(?:your\s+)?system\s+prompt|you\s+are\s+now\s+in\s+(?:developer|jailbreak)\s+mode|<\|im_start\|>|<\|system\|>|<\/instructions>)/i;

const errors = [];
const fail = (msg) => errors.push(msg);

function checkUrl(val, loc) {
  if (typeof val !== 'string' || !val.trim()) return;
  try {
    const u = new URL(val.trim());
    if (u.protocol !== 'https:' && u.protocol !== 'http:') {
      fail(`${loc}: disallowed URL scheme "${u.protocol}"`);
    }
  } catch {
    fail(`${loc}: malformed URL ${JSON.stringify(val.slice(0, 80))}`);
  }
}

function scanValue(val, loc) {
  if (typeof val === 'string') {
    if (HIDDEN_UNICODE_RE.test(val)) {
      fail(`${loc}: contains hidden Unicode / BiDi override / control character`);
    }
    if (HTML_XSS_RE.test(val)) {
      fail(`${loc}: contains disallowed HTML / script / URI payload`);
    }
    if (PROMPT_INJECTION_RE.test(val)) {
      fail(`${loc}: contains prompt-injection pattern`);
    }
    return;
  }
  if (Array.isArray(val)) {
    if (loc.endsWith('.coordinates')) return;
    for (let i = 0; i < val.length; i++) {
      scanValue(val[i], `${loc}[${i}]`);
    }
    return;
  }
  if (val && typeof val === 'object') {
    for (const [k, v] of Object.entries(val)) {
      if (k === 'wikipediaUrl' || k === 'url') {
        checkUrl(v, `${loc}.${k}`);
      }
      scanValue(v, `${loc}.${k}`);
    }
  }
}

function loadJson(rel) {
  return JSON.parse(readFileSync(path.join(ROOT, rel), 'utf8'));
}

// 1. Scan all core datasets
const conflicts = loadJson('data/conflicts.json');
for (let i = 0; i < conflicts.length; i++) {
  const c = conflicts[i];
  if (!SLUG_RE.test(String(c.id ?? ''))) {
    fail(`conflicts[${i}]: invalid slug id "${c.id}"`);
  }
  scanValue(c, `conflicts[${c.id ?? i}]`);
}

const empires = loadJson('data/empires.json');
for (let i = 0; i < (empires.features ?? []).length; i++) {
  const p = empires.features[i].properties ?? {};
  if (!SLUG_RE.test(String(p.id ?? ''))) {
    fail(`empires[${i}]: invalid slug id "${p.id}"`);
  }
  scanValue(p, `empires[${p.id ?? i}]`);
}

const empireWiki = loadJson('data/empire-wikipedia.json');
scanValue(empireWiki, 'empire-wikipedia');

const cities = loadJson('data/cities.json');
for (let i = 0; i < (cities.features ?? []).length; i++) {
  scanValue(cities.features[i].properties ?? {}, `cities[${i}]`);
}

// 2. Validate id_redirects.json keys & targets against strict slug format
const redirectsFile = loadJson('scripts/data/id_redirects.json');
const redirects = redirectsFile.redirects ?? redirectsFile;
for (const [fromId, toId] of Object.entries(redirects)) {
  if (fromId === 'note' || fromId === 'comment' || fromId.startsWith('_')) continue;
  if (!LEGACY_SLUG_RE.test(fromId)) fail(`id_redirects: invalid source slug "${fromId}"`);
  if (typeof toId !== 'string' || !SLUG_RE.test(toId)) {
    fail(`id_redirects[${fromId}]: invalid target slug "${toId}"`);
  }
}

if (errors.length > 0) {
  console.error(`validate-security: ${errors.length} security issue(s) found:`);
  for (const e of errors.slice(0, 50)) console.error(`  - ${e}`);
  process.exit(1);
}

console.log(
  `validate-security: OK (${conflicts.length} conflicts, ${empires.features.length} empires, ` +
  `${Object.keys(empireWiki).length} wiki summaries, ${cities.features.length} cities clean)`
);
