# Security Policy

## Scope

War Atlas is a static-first, non-commercial historical atlas built with Next.js and Mapbox GL JS. It holds no user accounts, cookies, payment data, or private backend databases.

Our security focus covers:
- Client-side and SSR injection defenses (CSP, JSON-LD escaping, URL scheme validation, CSV formula neutralization)
- Dataset integrity and protection against indirect prompt injection (blocking invisible Unicode tags, BiDi overrides, embedded markup, and poisoned external links in `data/*.json`)
- Automated pipeline hardening (pinned GitHub Actions, host-allowlisted HTTPS downloads, bounded zip extraction in `scripts/sync_ucdp.py`)
- Serverless cost & abuse resistance (slug validation, cached 404 short-circuits on dynamic routes, crawler policy)

## Reporting a Vulnerability

Please report security issues privately via GitHub Security Advisories:
- https://github.com/jtroll/waratlas/security/advisories/new

For non-sensitive historical data corrections, please open a standard issue:
- https://github.com/jtroll/waratlas/issues

Please do not publicly disclose a security vulnerability until a fix has been shipped.
