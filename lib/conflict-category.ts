/**
 * Editorial classification of conflict records for map styling and filtering.
 *
 * War Atlas includes three distinct scales of historical violence:
 *   - 'war'           : full wars, campaigns, civil wars, revolutions, conquests
 *   - 'battle'        : individual battles, sieges, raids, and HCED event-level clashes
 *   - 'mass-violence' : genocides, state-engineered famines, and mass atrocities
 *
 * Derived deterministically from each record's metadata so it works across all
 * 10,800+ records without requiring manual tagging on every HCED row.
 */
import type { Conflict } from './types';

export type ConflictCategory = 'war' | 'battle' | 'mass-violence';

const MASS_VIOLENCE_RE =
  /\b(genocide|holocaust|holodomor|massacre|massacres|pogrom|ethnic cleansing|atrocities|extermination)\b/i;

const BATTLE_PREFIX_RE =
  /^(battle|siege|capture|sack|fall|raid|skirmish|ambush|bombardment|assault|storm|storming|action|engagement|defense|defence|relief|landing|crossing|combat|naval battle)\b/i;

export function classifyConflict(c: Pick<Conflict, 'name' | 'startYear' | 'endYear' | 'importance' | 'partOf'>): ConflictCategory {
  if (MASS_VIOLENCE_RE.test(c.name)) {
    // Battles that also include a massacre (e.g. Battle of Nanjing and Nanjing Massacre)
    // remain 'mass-violence' when they are major atrocity entries.
    return 'mass-violence';
  }
  if (BATTLE_PREFIX_RE.test(c.name)) {
    return 'battle';
  }
  const singleYear = c.endYear != null && c.endYear === c.startYear;
  if (singleYear && c.importance <= 2 && (c.partOf?.length ?? 0) > 0) {
    return 'battle';
  }
  return 'war';
}

export const CATEGORY_LABELS: Record<ConflictCategory | 'all', string> = {
  all: 'All types',
  war: 'Wars & campaigns',
  battle: 'Battles & sieges',
  'mass-violence': 'Genocide & mass violence',
};
