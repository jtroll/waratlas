import { describe, expect, it } from 'vitest';
import { classifyConflict } from '@/lib/conflict-category';

describe('classifyConflict', () => {
  it('classifies genocides and massacres as mass-violence', () => {
    expect(classifyConflict({ name: 'The Holocaust', startYear: 1941, endYear: 1945, importance: 5, partOf: ['world-war-2'] })).toBe('mass-violence');
    expect(classifyConflict({ name: 'Holodomor', startYear: 1932, endYear: 1933, importance: 5, partOf: [] })).toBe('mass-violence');
    expect(classifyConflict({ name: 'Armenian Genocide', startYear: 1915, endYear: 1923, importance: 5, partOf: [] })).toBe('mass-violence');
  });

  it('classifies battles and sieges as battle', () => {
    expect(classifyConflict({ name: 'Battle of Waterloo', startYear: 1815, endYear: 1815, importance: 5, partOf: ['napoleonic-wars'] })).toBe('battle');
    expect(classifyConflict({ name: 'Siege of Constantinople (1453)', startYear: 1453, endYear: 1453, importance: 5, partOf: [] })).toBe('battle');
    expect(classifyConflict({ name: 'Minor HCED clash', startYear: 1702, endYear: 1702, importance: 2, partOf: ['war-spanish-succession'] })).toBe('battle');
  });

  it('classifies full wars and campaigns as war', () => {
    expect(classifyConflict({ name: 'World War II', startYear: 1939, endYear: 1945, importance: 5, partOf: [] })).toBe('war');
    expect(classifyConflict({ name: 'American Civil War', startYear: 1861, endYear: 1865, importance: 5, partOf: [] })).toBe('war');
  });
});
