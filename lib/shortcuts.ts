/**
 * Keyboard shortcuts owned by the map / page layer. The About modal renders
 * its own list of timeline shortcuts; it can import MAP_SHORTCUTS and append
 * these so the list stays in one place.
 */
export interface Shortcut {
  /** Key(s) as shown to the user, e.g. "[ / ]". */
  keys: string;
  /** What it does. */
  description: string;
}

export const MAP_SHORTCUTS: readonly Shortcut[] = [
  {
    keys: '⌘K / Ctrl-K',
    description: 'Search conflicts, empires and cities across all years (also `/` when not typing)',
  },
  {
    keys: '[ / ]',
    description: 'Step through this year’s conflicts by importance (selects and flies to each)',
  },
  {
    keys: '← → ↑ ↓',
    description: 'Pan the map when the map has focus (Tab to the map first); otherwise ← → scrub the timeline',
  },
  {
    keys: 'c',
    description: 'Hide or show floating conflict callout labels on the map',
  },
  {
    keys: 'v',
    description: 'Lock or unlock the map view (prevents accidental scroll zoom and auto-pan)',
  },
  {
    keys: 't',
    description: 'Hide or show the chrome (legend, filters, ledger, callouts) to see the bare map',
  },
];
