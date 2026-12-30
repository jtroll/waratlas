# War Atlas — Long-Running Agent Playbook

Every automated, scheduled, or long-running agent working on `jtroll/waratlas` **must** read and follow these rules before authoring any code, copy, or dataset change.

---

## 1. Non-Negotiable Rules

### Editorial Voice, Tone & Conciseness
- **Match existing voice and tone:** War Atlas reads like a restrained, authoritative museum placard or historical reference atlas—plain-spoken, concrete, and scholarly.
- **No melodrama or AI clichés:** Avoid hype ("groundbreaking", "tapestry", "delve", "testament", "unprecedented"), sensationalism, or partisan framing.
- **Maximum conciseness without losing clarity:** Cut filler words ruthlessly. Prefer a crisp single sentence with a date and scholarly range over a three-sentence paragraph.
- **Honesty about uncertainty:** Where historians disagree on casualty figures or borders, state the range and source rather than inventing false precision.

### Human Sign-Off Before Shipping User-Facing Changes
- **Check before shipping:** Any agent authoring **user-facing changes of any type**—UI design, layout, styling, map visuals, border polygons, exhibits, or user-facing text/copy—**must check with the maintainer before shipping live**.
- **Never push user-facing changes directly to `main`** and never auto-merge. Always work on a feature branch and open a Pull Request (or present a review proposal in chat).
- **Provide visuals wherever possible:**
  - For **UI / layout / styling changes**: include before-and-after screenshots (desktop and mobile where relevant).
  - For **empire border changes**: include side-by-side optical map renders (before vs. after, plus zoomed seam detail if relevant) so the maintainer can verify visual accuracy before approving.
  - For **copy / data changes**: include a short plain-English summary of what changed and why, with citations.

### Reporting to the Maintainer
- **The maintainer is a design director, not an engineer.** Write every report, PR summary, and check-in in **short, natural everyday English**—no internal code identifiers, file paths, or engineering jargon unless essential.
- **Keep it scannable and visual-first:** Lead with images/screenshots and brief bullets so suggestions can be reviewed quickly without dropping crucial context.

### Cartographic Integrity (Borders)
- **Zero vertex-dropping simplification:** NEVER run Douglas-Peucker, Visvalingam, Mapshaper `-simplify`, or any vertex-dropping pass on `data/empires.json`. Keep source polygons at full vertex precision on disk (`scripts/build-data.mjs` already performs verified lossless-vertex 4-decimal rounding on emitted `public/data/empires.*.json`).
- **Solid vs. dashed honesty:** Only `accurate: true && polityType === 'state'` earns `borderStyle: 'solid'`. Tributary networks, confederations, cultures, nomadic ranges, chiefdoms, and approximate shapes stay `dashed`.
- **100% Wikipedia summary coverage:** Whenever a new polity is added to `data/empires.json`, fetch and cache its Wikipedia summary in `data/empire-wikipedia.json` (reused under `CC BY-SA 4.0`).

### Licensing & Source Authority
- **War Atlas is non-commercial forever.** Acceptable upstream data licenses:
  - Public Domain / `CC0 1.0` (Natural Earth, Wikidata)
  - `CC BY 3.0` / `CC BY 4.0` (UCDP, Cliopatria / Seshat, HYDE 3.3)
  - `CC BY-SA 4.0` (Wikipedia)
  - `GPL-3.0` (`aourednik/historical-basemaps`)
  - `CC BY-NC-SA 4.0` (CShapes 2.0 — non-commercial)
- **Never use** unlicensed atlas scans, Pinterest reuploads, `r/imaginarymaps`, or unverified speculative maps.
- Always update [app/sources/page.tsx](app/sources/page.tsx), [components/AboutModal.tsx](components/AboutModal.tsx), and [LICENSE](LICENSE) when introducing a new upstream dataset.

### Security & Verification Gate
- Before opening any PR, run the full verification suite cleanly with zero errors and zero warnings:
  ```bash
  npm run validate && npm run data && npx tsc --noEmit && npm run lint && npm test && npm run build
  ```
- `npm run validate` runs `validate-empires.mjs`, `validate-conflicts.mjs`, and `validate-security.mjs` (which guards against indirect prompt injection, invisible Unicode Tag characters, BiDi overrides, XSS/HTML markup, non-HTTP URLs, and invalid slugs).
- Never disable or bypass CSP, `lib/security.ts` guards, or `validate-security.mjs`.
- Remember to update [app/changelog/page.tsx](app/changelog/page.tsx) when shipping notable user-facing changes (once approved).

### Quiet-When-Healthy Principle
- Scheduled background agents must **stay quiet and skip opening a PR** when nothing meaningful changed or all checks are green. Never create empty or churn-only PRs.
