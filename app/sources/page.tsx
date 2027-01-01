import type { Metadata } from 'next';
import Link from 'next/link';
import { Wordmark } from '@/components/LoadingScreen';
import stats from '@/lib/generated/stats.json';
import { EXHIBITS } from '@/lib/exhibits';
import { HASH_PARAMS } from '@/lib/hash';

const STAT_CONFLICTS = stats.conflicts.toLocaleString('en-US');
const STAT_EMPIRES = stats.empires.toLocaleString('en-US');
const STAT_RANGES = stats.casualtyRanges.toLocaleString('en-US');

export const metadata: Metadata = {
  title: 'Sources & attribution · War Atlas',
  description:
    'Where the War Atlas data comes from, what license each component is under, and how to file a correction.',
};

const FEEDBACK_URL =
  process.env.NEXT_PUBLIC_FEEDBACK_URL ||
  'https://github.com/jtroll/waratlas/issues';

/**
 * Consolidated sources / attribution / corrections page. Linked from the
 * map's attribution control and from AboutModal. Lives outside the main
 * map app so it has its own quiet typographic surface and it's easy to
 * link to from external sources (HN, journalism, etc.).
 */
export default function SourcesPage() {
  return (
    <>
      {/* globals.css locks html/body with overflow:hidden so the map page can
          pin its viewport. Prose pages need normal document scrolling — keyboard
          scroll keys, scroll restoration on back-nav, and mobile momentum
          scrolling all break with an inner scroll container. Override per-page. */}
      <style>{`html, body { overflow: auto !important; height: auto !important; }`}</style>
      <main
        className="min-h-screen px-6 py-10 sm:py-14"
        style={{ background: 'var(--ink-0)', color: 'var(--ink-text)' }}
      >
      <article className="mx-auto" style={{ maxWidth: 720 }}>
        <header className="mb-10">
          {/* Masthead — the same wordmark as the TopBar, with the way back. */}
          <div
            className="flex items-baseline justify-between gap-4 mb-8 pb-3"
            style={{ borderBottom: '1px solid var(--rule)' }}
          >
            <Link href="/" style={{ textDecoration: 'none' }} aria-label="War Atlas home">
              <Wordmark size={22} />
            </Link>
            <Link
              href="/"
              className="font-mono"
              style={{
                fontSize: 12,
                letterSpacing: '0.08em',
                color: 'var(--ink-muted)',
                textTransform: 'uppercase',
                textDecoration: 'none',
                borderBottom: '1px solid currentColor',
                paddingBottom: 2,
              }}
            >
              ← Back to the atlas
            </Link>
          </div>
          <h1
            className="font-display"
            style={{ fontSize: 40, fontWeight: 400, lineHeight: 1.1, margin: 0, letterSpacing: '-0.01em' }}
          >
            <span style={{ fontStyle: 'italic', color: 'var(--vermilion)' }}>Sources</span>
            <span style={{ marginLeft: 6 }}>&amp; attribution</span>
          </h1>
          <p
            className="font-display italic mt-3"
            style={{ fontSize: 17, color: 'var(--ink-text-2)', lineHeight: 1.5 }}
          >
            What we drew on, who owns it, and how to file a correction.
          </p>
        </header>

        <Section title="Conflict records">
          <p>
            The {STAT_CONFLICTS} conflict entries in <Code>data/conflicts.json</Code> were
            seeded from the leads of English Wikipedia articles
            (<License href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</License>),
            then cross-checked against:
          </p>
          <ul>
            <li>
              Micheal Clodfelter, <em>Warfare and Armed Conflicts: A Statistical
              Encyclopedia of Casualty and Other Figures, 1492–2015</em> (4th ed.,
              McFarland).
            </li>
            <li>
              R.J. Rummel, <em>Death by Government</em>, for 20th-century
              democide and famine-adjacent figures.
            </li>
            <li>
              The{' '}
              <a href="https://ucdp.uu.se/" target="_blank" rel="noopener noreferrer">
                Uppsala Conflict Data Program
              </a>
              {' '}(UCDP) for post-1945 armed-conflict tracking.
            </li>
            <li>
              The{' '}
              <a href="https://correlatesofwar.org/" target="_blank" rel="noopener noreferrer">
                Correlates of War
              </a>{' '}
              (COW v4) inter-state and intra-state war series, primarily as a
              cross-check on 1816–2010 date boundaries and casualty totals.
            </li>
            <li>
              <a href="https://acleddata.com/" target="_blank" rel="noopener noreferrer">
                ACLED
              </a>{' '}
              for post-1997 event-level corroboration of ongoing conflicts,
              especially in Africa and the post-Cold-War Middle East.
            </li>
            <li>
              For pre-modern Eurasia, period-specific scholarly syntheses
              (Bagnall &amp; Frier on the Roman census; Twitchett &amp; Fairbank
              on China; Lev &amp; Boomgaard on Southeast Asia; Reid on early
              modern Southeast Asia; Thornton on West Africa) where the
              encyclopedic compilations are too thin.
            </li>
          </ul>
          <p>
            Each conflict entry that has a Wikipedia source preserves the
            article URL on the record; the conflict sidebar links to it
            directly.
          </p>
        </Section>

        <Section title="Belligerent polities (polityIds)">
          <p>
            Each conflict record carries a free-text list of belligerents
            (<Code>countries</Code>) as they appear in the source articles —
            &ldquo;Mongol Empire&rdquo;, &ldquo;Kingdom of Hungary&rdquo;,
            &ldquo;Abbasid Caliphate&rdquo;. Where one of those names matches an
            empire feature in <Code>data/empires.json</Code> that was active at
            the conflict&apos;s start year, the feature&apos;s id is stored on
            the record as <Code>polityIds</Code>. The empire panel and the{' '}
            <Code>/e/&lt;id&gt;</Code> pages read that list back as{' '}
            <strong>&ldquo;Wars of this empire&rdquo;</strong>.
          </p>
          <p>Limits worth knowing before you cite the list:</p>
          <ul>
            <li>
              <strong>It is a name join, not a historian&apos;s judgement.</strong>{' '}
              A belligerent spelled differently from the feature name (Byzantium
              vs. Byzantine Empire, Qing vs. Manchu) is missed unless an alias
              exists; a polity with no polygon in the atlas can never match. The
              absence of a war from the list is not evidence the empire
              didn&apos;t fight it.
            </li>
            <li>
              <strong>Time-slices.</strong> Long-lived polities are stored as
              several features (<Code>british-empire-1815</Code>,{' '}
              <Code>british-empire-1900</Code>…). The join records the slice
              active at the conflict&apos;s start year; the panel matches any
              slice sharing the base name, so a 1900 war shows under the 1815
              feature too.
            </li>
            <li>
              <strong>Sides are not recorded.</strong> <Code>polityIds</Code>{' '}
              says a polity took part, not which side it fought on or whether it
              won. Civil wars list the state once.
            </li>
            <li>
              <strong>Fallback.</strong> Where a feature has no matching records
              yet, the panel shows conflicts that merely overlap its dates,
              under the heading &ldquo;Also during this period&rdquo; with a
              note. Don&apos;t read those as belligerency.
            </li>
          </ul>
        </Section>

        <Section title="Bulk historical datasets (2026 expansion)">
          <p>
            In 2026 the atlas was expanded from ~2,571 to {STAT_CONFLICTS} conflicts by
            ingesting peer-reviewed conflict datasets at battle level. These
            records sit at lower visual prominence (importance 2), carry{' '}
            <Code>casualties: null</Code> where the source gives no reliable
            figure, and each cites its source dataset on the record. Per each
            provider&apos;s requested attribution:
          </p>
          <ul>
            <li>
              <strong>HCED (geocoded battles, 1468 BCE-2003):</strong> Miller,
              Charles, and K. Shuvo Bakar (2023). &quot;Conflict Events Worldwide
              Since 1468BC: Introducing the Historical Conflict Event Dataset.&quot;{' '}
              <em>Journal of Conflict Resolution</em> 67(2-3): 522-554.{' '}
              <a href="https://doi.org/10.7910/DVN/6ZFC0V" target="_blank" rel="noopener noreferrer">doi:10.7910/DVN/6ZFC0V</a>.
              HCED draws primarily on Tony Jaques, <em>Dictionary of Battles and Sieges</em> (2007).
            </li>
            <li>
              <strong>Wikidata</strong> (supplementary battles with casualty
              figures), used under{' '}
              <License href="https://creativecommons.org/publicdomain/zero/1.0/">CC0 1.0</License>:
              Wikidata contributors, via the{' '}
              <a href="https://query.wikidata.org" target="_blank" rel="noopener noreferrer">Wikidata Query Service</a>.
            </li>
            <li>
              <strong>UCDP</strong> (modern conflict tracking, 1946-2024), used
              under <License href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</License>.
              Cited as requested: Davies, S., Pettersson, T., Sollenberg, M., and
              Oberg, M. (2025). Organized violence 1989-2024, and the challenges
              of identifying civilian victims. <em>Journal of Peace Research</em> 62(4).
              Gleditsch, Nils Petter, Peter Wallensteen, Mikael Eriksson,
              Margareta Sollenberg, and Havard Strand (2002). Armed Conflict
              1946-2001: A New Dataset. <em>Journal of Peace Research</em> 39(5).
              UCDP is part of and funded by DEMSCORE, national research
              infrastructure grant 2021-00162 from the Swedish Research Council.
            </li>
            <li>
              <strong>Brecke Conflict Catalog</strong> (consulted for casualty
              cross-checking, not bulk-imported, since its fatality figures are
              war-level and could not be honestly attached to battle-level
              records): Brecke, Peter (1999). &quot;Violent Conflicts 1400 A.D. to the
              Present in Different Regions of the World.&quot; Peace Science Society.
            </li>
          </ul>
          <p style={{ marginTop: 12, fontSize: 13, opacity: 0.85 }}>
            <strong>Coordinate caveat:</strong> battle coordinates from HCED are
            machine-geocoded. A sampled audit found ~95% land within ~75 km of
            the true site; roughly 1 in 20 may be materially off (though within
            the correct country), and entries that geocoded to the wrong
            continent were removed. Treat individual battle pins as approximate.
          </p>
        </Section>

        <Section title="Empire summaries">
          <p>
            The lead-paragraph summaries shown under &quot;Overview&quot; / &quot;From
            Wikipedia&quot; in the empire flyout come from the English Wikipedia
            REST summary API. Reused under{' '}
            <License href="https://creativecommons.org/licenses/by-sa/4.0/">
              CC BY-SA 4.0
            </License>{' '}
            with attribution preserved on every entry.
          </p>
          <p>
            The fetcher script (<Code>scripts/fetch_wikipedia_summaries.py</Code>)
            sends a polite User-Agent identifying the project and its
            maintainer, rate-limits to a few requests per second, and caches
            results in <Code>data/empire-wikipedia.json</Code>. Curated
            editorial summaries (<Code>lib/empire-descriptions.ts</Code>) take
            precedence in the UI; Wikipedia content fills the gap and is
            always labelled as such.
          </p>
        </Section>

        <Section title="Borders, polygons, geometry">
          <p>
            The {STAT_EMPIRES} empire polygons in <Code>data/empires.json</Code> come
            from several kinds of source, chosen by era and scholarly rigor:
          </p>
          <ul>
            <li>
              <strong><a href="https://icr.ethz.ch/data/cshapes/" target="_blank" rel="noopener noreferrer">CShapes 2.0 (ETH Zürich)</a></strong>{' '}
              (<License href="https://creativecommons.org/licenses/by-nc-sa/4.0/">CC BY-NC-SA 4.0</License>,
              non-commercial) — our primary source for 1886–2019 state and
              colonial boundaries, treaty-dated to exact border changes. Used
              for 46 Cold War and modern sovereign states (including divided
              Germany, Vietnam, Korea, Yugoslavia, Pakistan 1947–1971, and
              post-1991 successors). Cite: Schvitz, G., Girardin, L., Rüegger,
              S., Weidmann, N. B., Cederman, L.-E., &amp; Gleditsch, K. S.
              (2022). &ldquo;Mapping The International System, 1886–2019: The
              CShapes 2.0 Dataset.&rdquo; <em>Journal of Conflict Resolution</em>{' '}
              66(1): 144–161.
            </li>
            <li>
              <strong>Cliopatria (Seshat Global History Databank).</strong>{' '}
              Peer-reviewed time-keyed polity polygons used under{' '}
              <License href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</License>{' '}
              for pre-1886 state upgrades (including Qin, Western Roman,
              Neo-Assyrian, Neo-Babylonian, Majapahit, Durrani, Afsharid Iran,
              Zand, Ghurid, Sikh, Rattanakosin Siam, Brunei, and Valois
              Burgundy) and indigenous-American states. Cite: Seshat Global
              History Databank, <em>Cliopatria</em> (2024–2026),{' '}
              <a href="https://doi.org/10.5281/zenodo.13363121" target="_blank" rel="noopener noreferrer">doi:10.5281/zenodo.13363121</a>.
            </li>
            <li>
              <strong><a href="https://github.com/aourednik/historical-basemaps" target="_blank" rel="noopener noreferrer">aourednik / historical-basemaps</a></strong>{' '}
              (<License href="https://www.gnu.org/licenses/gpl-3.0.html">GPL-3.0</License>)
              — year-keyed world GeoJSON snapshots from 10000 BCE to 2000 CE,
              matched to our empires by name and validated by border-year,
              bounding-box, and area sanity checks. ~180 features sourced this
              way.
            </li>
            <li>
              <strong>Hand-crafted from scholarly atlases &amp; geography.</strong>{' '}
              Where GIS datasets lack a polity or offer only a coarse snapshot,
              boundaries are traced from canonical works — Cambridge and
              Talessman&apos;s atlases, Pleiades for the ancient Mediterranean,
              Hämäläinen for Comancheria, Waldman&apos;s <em>Atlas of the North
              American Indian</em>, the Smithsonian <em>Handbook</em>, Coe &amp;
              Koontz, D&apos;Altroy, and Martin &amp; Grube — or constructed
              vertex-by-vertex from named rivers, mountain ranges, and frontier
              cities in cited Wikipedia geography. Each record cites its source
              directly.
            </li>
            <li>
              <strong>Natural Earth clip-to-country.</strong>{' '}
              <a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener noreferrer">Natural Earth</a>{' '}
              (public domain) modern country shapes, clipped to plausible
              union as temporary placeholders where no era-specific polygon
              survives. These stay dashed and are explicitly labelled as
              approximate; the line is a modern border, not a historical
              frontier.
            </li>
          </ul>
          <p>
            The full repeatable methodology, including the shape-pathology
            scan that flags primitives (squares, ovals, half-circles),
            anchor-point selection rules, validation thresholds, and the
            affine-transform method for tracing raster maps, is documented
            in{' '}
            <a href="https://github.com/jtroll/waratlas/blob/main/docs/reports/BORDER_TRACING_PROCESS.md" target="_blank" rel="noopener noreferrer">
              docs/reports/BORDER_TRACING_PROCESS.md
            </a>{' '}
            in the repository.
          </p>
          <p>
            <strong>Not used as sources, despite occasional temptation:</strong>{' '}
            speculative or fan-made cartography (r/imaginarymaps,
            user-talk-page speculation on Wikipedia, Pinterest reuploads of
            unlicensed atlas scans). A polygon that looks sharp but cites
            nothing checkable would defeat the point.
          </p>

          <h3 style={{fontSize: 16, fontWeight: 500, margin: '20px 0 8px', color: 'var(--ink-text)'}}>When authoritative sources disagree</h3>
          <p>
            We never &ldquo;split the difference&rdquo; by averaging two
            conflicting borders — blending two maps invents a third frontier
            that no historian recognizes. Instead, every polygon traces back to{' '}
            <strong>one auditable upstream source</strong> cited in the empire
            sidebar, chosen by a fixed tie-breaker order:
          </p>
          <ul>
            <li>
              <strong>Era-based priority:</strong> CShapes 2.0 wins for
              1886–present states; Cliopatria / Seshat wins over century-level{' '}
              <Code>historical-basemaps</Code> snapshots for pre-1886 states
              when both cover the polity cleanly.
            </li>
            <li>
              <strong>Time-slice proximity:</strong> within the same tier, the
              polygon closest to the polity&apos;s target border year — without
              modern-border anachronisms — wins, verified via side-by-side
              optical review before shipping.
            </li>
            <li>
              <strong>Honest uncertainty:</strong> where a frontier is
              genuinely contested, fluid, or non-state (nomadic ranges,
              tributary networks, confederations), the border stays{' '}
              <strong>dashed</strong> rather than pretending to be settled fact.
              For war death tolls, we likewise keep explicit scholarly low–high
              ranges instead of picking a silent midpoint.
            </li>
          </ul>

          <h3 style={{fontSize: 16, fontWeight: 500, margin: '20px 0 8px', color: 'var(--ink-text)'}}>Solid vs. dashed: two questions, not one</h3>
          <p>
            The dashed/solid distinction tries to answer two questions at
            once: <em>is the polygon faithful to its source?</em> and{' '}
            <em>did the polity itself have a fixed frontier?</em> Both have
            to be &ldquo;yes&rdquo; for the border to render as a solid line.
          </p>
          <p>
            The first question is the <Code>accurate</Code> flag in the
            data: true for canonical historical-basemap data, hand-traced
            polygons from cited articles, or hand-crafted polygons drawn
            from scholarly atlases; false for clipped-to-country
            approximations.
          </p>
          <p>
            The second question is the <Code>polityType</Code> flag, which
            takes one of six values:
          </p>
          <ul>
            <li>
              <strong>state</strong> — a bureaucratic state with
              administrative provinces, taxation, and a recorded frontier.
              Roman, Han, Ming, Mughal, Ottoman, Bahmani Sultanate, Ryukyu
              Kingdom, modern nation-states, colonial administrative units.
              ~242 features. <em>Only this category earns a solid line.</em>
            </li>
            <li>
              <strong>tributary</strong> — paramount chiefdom or tributary
              network. A real center with tribute-paying periphery and no
              surveyed frontier. Coosa, Calusa, Tu&apos;i Tonga, Toltec,
              Ife, Kanem, Mali Empire, Mwene Mutapa. ~81 features.
            </li>
            <li>
              <strong>confederation</strong> — loose alliance of independent
              groups sharing identity. Iroquois Confederacy, Huron-Wendat,
              Maori iwi (collective), Taíno chiefdoms (plural), Mossi states
              (plural), Hausa city-states, Apache Confederacy, Maya Classic
              city-states. ~21 features.
            </li>
            <li>
              <strong>culture</strong> — archaeological culture defined by
              material remains, not by political organization. Hohokam,
              Mogollon, Fremont, Ancestral Pueblo, Mississippian,
              Olmec, Adena, Hopewell, Teotihuacan as a cultural sphere,
              Wari / Tiwanaku. ~16 features.
            </li>
            <li>
              <strong>nomadic-range</strong> — pastoralist or
              hunter-gatherer seasonal range. Pechenegs, Comancheria,
              Lakota/Sioux territory, Xiongnu, the Göktürk khanates,
              Mapuche, Patagonia / Tehuelche. ~16 features.
            </li>
            <li>
              <strong>chiefdom</strong> — a paramount chiefdom with
              tributary peripheries: a well-attested center whose outer
              line marks the reach of tribute and kinship rather than a
              surveyed frontier. Cahokia, Moundville, the Calchaquí and
              Amazonian mound-builder polities. ~10 features.
            </li>
          </ul>
          <p>
            The four non-state categories render dashed regardless of how
            faithfully the polygon was traced, because pretending those
            polities had fixed borders would itself be inaccurate. The
            sidebar caption changes per category — &ldquo;Cultural
            sphere&rdquo;, &ldquo;Tributary network&rdquo;, etc. — so the
            reader knows <em>why</em> the line is dashed.
          </p>
          <p>
            We treat the dashed/solid distinction as a hard editorial
            requirement — never restyle it away. If a polygon is dashed,
            don&apos;t cite the line.
          </p>
        </Section>

        <Section title="Map tiles & basemap">
          <p>
            The dark base map and tile rendering is provided by Mapbox.
            Geographic features (coastlines, rivers, modern administrative
            boundaries, place names) come from OpenStreetMap.
          </p>
          <p>
            <strong>Required attribution</strong>:{' '}
            <a href="https://www.mapbox.com/about/maps/" target="_blank" rel="noopener noreferrer">
              © Mapbox
            </a>
            {' · '}
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">
              © OpenStreetMap contributors
            </a>
            {' '}(under the{' '}
            <License href="https://opendatacommons.org/licenses/odbl/">ODbL</License>
            ). The attribution control is visible in the corner of every map view.
          </p>
        </Section>

        <Section title="Application code">
          <p>
            All code in this repository is released under the{' '}
            <License href="https://opensource.org/license/mit/">MIT License</License>
            . See <Code>LICENSE</Code> in the repository root for the full
            text and a per-dataset breakdown.
          </p>
        </Section>

        <Section title="Historiography &amp; disputed figures">
          <p>
            The headline numbers on the map are point estimates drawn from a
            mainstream scholarly literature that itself disagrees, sometimes by
            an order of magnitude. We surface the disagreement in the
            per-conflict sidebar where we can; this section collects the most
            important debates so a reader who wants to argue with our number
            knows what they&apos;re arguing about.
          </p>
          <ul>
            <li>
              <strong>An Lushan Rebellion (755–763 CE).</strong> The famous
              &ldquo;36 million dead&rdquo; figure is widely quoted but comes
              from comparing two Tang census rolls. A substantial body of
              recent scholarship (Pulleyblank; Durand; more recently Lewis and
              Charles Holcombe) reads most of that drop as administrative
              collapse — registered households, not deaths. Plausible direct
              death tolls range from a few million to the low tens of millions.
            </li>
            <li>
              <strong>Mongol conquests (13th c.).</strong> Cumulative death
              tolls in the 20–60 million range are common in popular sources;
              the modern academic consensus (Morgan; May; Biran) is that the
              true number is real but unrecoverable, with the higher figures
              dependent on chronicles like Juvayni and Rashid al-Din that
              themselves use round numbers as a literary convention.
            </li>
            <li>
              <strong>Taiping Civil War (1850–64).</strong> Reported tolls run
              from 20 million to over 70 million. Most current scholarship
              (Platt; Spence; Meyer-Fong) settles on roughly 20–30 million
              including famine and epidemic deaths, with much of the higher
              spread again driven by Qing census discontinuities.
            </li>
            <li>
              <strong>The Columbian collapse (1492–1600).</strong> Estimates of
              the pre-contact population of the Americas, and the proportion
              killed by epidemic disease, war, and colonial labor regimes,
              range from ~8 million (lower bounds) to ~100 million pre-contact
              with 50–95 % loss. Koch et al. (2019) and the Berkeley/Stanford
              consensus is now in the 50–60 million pre-contact / ~90 % loss
              range, but the question is genuinely open and politically loaded.
            </li>
            <li>
              <strong>R. J. Rummel&apos;s &ldquo;democide&rdquo; figures.</strong>{' '}
              We use Rummel for 20th-century mass-violence counts, but cautiously.
              His maximum-likely estimates (especially for Mao-era China, the
              Soviet Union, and the Khmer Rouge) are widely judged to skew high
              by historians of those regimes, and his methodology
              (encyclopedia compilation, midpoint averaging) is not always
              auditable. Where Rummel is the headline source, the sidebar
              shows the range that includes lower scholarly estimates.
            </li>
            <li>
              <strong>The Holodomor.</strong> We list the 1932–33 Soviet famine
              in Ukraine separately as a mass-violence event. Recognition as a
              genocide is the position of Ukraine, most Western parliaments,
              and a growing scholarly majority (Applebaum; Snyder; Marples);
              it is rejected by Russia and contested by a minority of
              historians of the Soviet Union. The atlas adopts the genocide
              framing while flagging the dispute.
            </li>
            <li>
              <strong>Armenian Genocide, Holocaust, Rwandan Genocide.</strong>{' '}
              Each is named with the accepted academic and (where it exists)
              legal designation. State-level denial — Turkey for 1915,
              fringe revisionism for the Shoah — exists; the atlas does not
              equivocate.
            </li>
          </ul>
        </Section>

        <Section title="Terminology choices">
          <p>
            Naming is itself a historiographical act. A few decisions worth
            flagging:
          </p>
          <ul>
            <li>
              <strong>&ldquo;Indian Rebellion of 1857&rdquo;</strong>, not
              &ldquo;Indian Mutiny&rdquo; or &ldquo;Sepoy Mutiny&rdquo;. The
              colonial framings reduce a multi-class anti-imperial uprising to
              military insubordination; they were standard in British
              historiography until the late 20th c. and persist in older
              sources.
            </li>
            <li>
              <strong>&ldquo;Yihetuan Movement (Boxer Rebellion)&rdquo;</strong>{' '}
              uses the Chinese self-designation as primary and the
              foreign-press name parenthetically — the convention adopted by
              Cohen, Esherick, and most current sinological scholarship.
            </li>
            <li>
              <strong>&ldquo;Byzantine Empire&rdquo;</strong> is the
              conventional modern term, but a 16th-century coinage. The
              empire&apos;s inhabitants called themselves Romans
              (&ldquo;Rhōmaîoi&rdquo;); the atlas uses &ldquo;Byzantine&rdquo;
              for recognizability but the entry flags the modernism.
            </li>
            <li>
              <strong>Place names</strong> resolve to the modern canonical form
              in modern contexts (Mumbai, Kyiv, Yangon, Beijing) and to
              period-appropriate names where the period was named for the city
              (Constantinople / Konstantiniyye / Istanbul fade in and out of
              the map label as the centuries scroll past).
            </li>
          </ul>
        </Section>

        <Section title="Periodization">
          <p>
            The site uses the Western three-age scheme (Bronze Age / Classical
            Antiquity / Medieval / Early Modern / Modern) for era labels because
            our users overwhelmingly read in that vocabulary. This framing is
            unmistakably Eurocentric and lines up poorly with East Asian,
            African, and pre-Columbian American chronologies — there is no
            &ldquo;Bronze Age&rdquo; in the Mississippian world, the Chinese
            Tang–Song transition is not a &ldquo;medieval&rdquo; event, and
            sub-Saharan iron metallurgy predates the Mediterranean Iron Age.
            Per-region periodization is a planned future addition; in the
            meantime, treat the era ribbons as one viewing lens, not the only
            one.
          </p>
        </Section>

        <Section title="Methodology caveats">
          <ul>
            <li>
              <strong>Casualty figures</strong> for pre-modern conflicts
              should be read as orders of magnitude. Many derive from primary
              sources (often censuses showing population loss) that conflate
              war deaths with famine, plague, and displacement. Where a
              well-cited range exists ({STAT_RANGES} conflicts), the sidebar shows the
              range with source attribution rather than a single number.
            </li>
            <li>
              <strong>&ldquo;Deaths this year&rdquo;</strong> — the running
              figure in the top bar spreads each active conflict&apos;s headline
              toll evenly across its duration (a six-year war with 85 million
              dead contributes about 14 million to each of its six years), then
              sums the active conflicts. It is a reading aid, not a statistic:
              real death rates are anything but even; conflicts with an
              unrecorded toll (<Code>casualties: null</Code>) contribute nothing,
              so pre-modern years run low; sub-conflicts linked via{' '}
              <Code>partOf</Code> to a parent war that already carries a toll are
              excluded to avoid double counting, though unlinked overlapping
              records can still inflate totals. The per-conflict ranges in the
              sidebar are the numbers to cite.
            </li>
            <li>
              <strong>Deaths vs. displacement.</strong> Events whose defining
              toll is forced migration rather than killing — the Nakba, the
              Trail of Tears, Partition of India — keep these as separate
              ledgers. The casualty figure on the map dot is always a death
              estimate; displacement figures appear in the narrative.
            </li>
            <li>
              <strong>Coverage bias</strong> — concretely: of the {STAT_CONFLICTS}
              conflicts in the current dataset, Europe and Asia together account
              for the large majority; the Americas, Africa and Oceania trail
              well behind. Pre-colonial sub-Saharan polities, Pacific Islander
              warfare, and pre-Columbian Mesoamerican and Andean conflict are
              all under-represented relative to a true global count.
              Pre-1500 records are sparser everywhere; we treat the gap as a
              debt, not a feature, and welcome corrections that close it.
            </li>
            <li>
              <strong>Importance ratings (1–5)</strong> are editorial and
              determine visual prominence on the map and timeline. They are
              weighted by casualties, duration, geographic scope, and downstream
              significance — never a value judgment about which lives mattered.
              Because they were originally seeded from a Eurasian-centric
              weighting that over-rated European wars relative to comparable
              conflicts elsewhere, we are actively recalibrating them; if a
              rating looks wrong, please file an issue with a specific case.
            </li>
            <li>
              <strong>Ongoing conflicts</strong> — figures for active wars
              (Russo-Ukrainian, Israel-Hamas, Sudan, Yemen, Myanmar, and
              others) are point-in-time snapshots from the dataset version
              shown in the About panel. They should be cross-checked
              against current reporting before being cited.
            </li>
            <li>
              <strong>Disputed borders</strong> — modern borders come from
              Mapbox&apos;s boundary data (default worldview), which
              approximates internationally recognized borders. These choices
              reflect the basemap&apos;s convention, not endorsement of any
              party&apos;s claim. The disputed-territory note in the bottom
              right of the map enumerates the cases.
            </li>
          </ul>
        </Section>

        <Section title="Exhibits">
          <p>
            The guided routes under the Tour menu (<Code>lib/exhibits.ts</Code>)
            are editorial: each stop is a year, a map extent, a short blurb, and
            where a record exists, the conflict or empire it opens. The copy
            follows the same rules as the rest of the atlas — dates and figures
            as the mainstream literature has them, ranges where historians
            disagree — but it is narrative, and it links to the records rather
            than replacing them. A test checks every referenced id against the
            data files so a renamed record can&apos;t silently break a tour.
          </p>
          <ul>
            {EXHIBITS.map((ex) => (
              <li key={ex.id}>
                <a href={`/#exhibit=${ex.id}`}>{ex.title}</a>
                {' — '}{ex.summary}{' '}
                <span style={{ opacity: 0.7 }}>({ex.stops.length} stops)</span>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="World population context (HYDE 3.3)">
          <p>
            For conflicts with a recorded death toll, the sidebar and permalink
            pages show the toll as an approximate percentage of global
            population at the conflict&apos;s start year (e.g. An Lushan
            Rebellion ≈ 15% of humanity vs. WWII ≈ 3.5%). Global population
            anchors from 3100 BCE to 2000 CE come from{' '}
            <a href="https://doi.org/10.24416/UU01-AE8M9H" target="_blank" rel="noopener noreferrer">
              HYDE 3.3
            </a>{' '}
            (<License href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</License>;
            Klein Goldewijk et al., 2023), interpolated log-linearly between
            benchmark dates, paired with UN World Population Prospects (2024)
            for 2000–2026.
          </p>
        </Section>

        <Section title="Sharing &amp; embedding the atlas">
          <p>
            The state of the map lives in the URL fragment, after{' '}
            <Code>#</Code>, joined with <Code>&amp;</Code>. Conflicts and empires
            also have permanent pages at <Code>/c/&lt;id&gt;</Code> and{' '}
            <Code>/e/&lt;id&gt;</Code>, which are the addresses to cite.
          </p>
          <ul>
            {HASH_PARAMS.map((h) => (
              <li key={h.param}>
                <Code>{h.param}</Code> — {h.description}
              </li>
            ))}
          </ul>
          <p style={{ fontSize: 13, opacity: 0.85 }}>
            Example: <Code>/#year=1942&amp;conflict=world-war-2</Code> opens the
            atlas in 1942 with World War II selected;{' '}
            <Code>/#exhibit=scramble-for-africa</Code> starts an exhibit.
          </p>
          <p>
            <strong>Embedding in articles or courses:</strong> use{' '}
            <Code>/embed</Code> with the same hash parameters inside an{' '}
            <Code>&lt;iframe&gt;</Code> — e.g.{' '}
            <Code>&lt;iframe src=&quot;https://waratlas.org/embed#year=1942&amp;conflict=world-war-2&quot; width=&quot;100%&quot; height=&quot;540&quot;&gt;&lt;/iframe&gt;</Code>.
            Embed mode skips the first-visit welcome tour and includes a subtle
            full-screen link back to the main atlas.
          </p>
        </Section>

        <Section title="Corrections & feedback">
          <p>
            Spotted a wrong date, an under-counted casualty figure, an
            empire boundary that looks off, or a war that&apos;s missing?
            We treat corrections as the highest-priority work.
          </p>
          <p>
            Please file an issue on{' '}
            <a href={FEEDBACK_URL} target="_blank" rel="noopener noreferrer">
              the issue tracker
            </a>
            {' '}with:
          </p>
          <ul>
            <li>The conflict / empire ID (visible in the sidebar footer in mono type).</li>
            <li>What&apos;s wrong, and what it should be.</li>
            <li>A citation — primary source, peer-reviewed work, or a Wikipedia link will all do.</li>
          </ul>
        </Section>

        <footer
          className="mt-14 pt-6 font-mono"
          style={{
            borderTop: '1px solid var(--rule)',
            fontSize: 11,
            letterSpacing: '0.06em',
            color: 'var(--ink-faint)',
          }}
        >
          WARS-ATLAS · /SOURCES · A RESEARCH PREVIEW
        </footer>
      </article>
      </main>
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-10">
      <h2
        className="font-display"
        style={{
          fontSize: 22,
          fontWeight: 500,
          margin: '0 0 10px',
          color: 'var(--ink-text)',
          letterSpacing: '-0.005em',
        }}
      >
        {title}
      </h2>
      <div
        className="font-display sources-prose"
        style={{ fontSize: 15.5, lineHeight: 1.65, color: 'var(--ink-text-2)' }}
      >
        {children}
      </div>
      {/* Inline tweaks so we don't have to touch globals.css. Scoped via
          the .sources-prose class below; only affects this page. */}
      <style>{`
        .sources-prose p { margin: 0 0 12px; }
        .sources-prose ul { margin: 0 0 12px; padding-left: 1.1em; }
        .sources-prose ul li { margin-bottom: 6px; }
        .sources-prose a { color: var(--indigo); text-decoration: none; border-bottom: 1px solid currentColor; }
        .sources-prose a:hover { color: var(--ink-text); }
        .sources-prose code { font-family: var(--font-mono), ui-monospace, monospace; font-size: 0.85em; padding: 1px 4px; background: var(--tint-ivory); border-radius: 2px; }
      `}</style>
    </section>
  );
}

function Code({ children }: { children: React.ReactNode }) {
  return <code>{children}</code>;
}

function License({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}
