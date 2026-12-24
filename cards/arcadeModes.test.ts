import { describe, expect, it } from 'vitest';
import { ROLES, TRACKS } from './roles';
import { ARCADE_MODES, INCIDENTS, PUZZLES, QUICK_PROMPTS, RELAYS, selectQuickChoices } from './ArcadeModes';

describe('phone arcade modes — 25-career founding content', () => {
  it('has four unique, distinct activities', () => {
    expect(ARCADE_MODES.map((m) => m.id)).toEqual(['quick', 'puzzle', 'incident', 'relay']);
    expect(new Set(ARCADE_MODES.map((m) => m.name)).size).toBe(4);
  });

  it('Quick Draw offers meaningful scenarios and three distinct, valid career choices', () => {
    expect(QUICK_PROMPTS.length).toBeGreaterThanOrEqual(8);
    for (const q of QUICK_PROMPTS) {
      const options = selectQuickChoices(q.right);
      expect(options).toHaveLength(3);
      expect(new Set(options).size).toBe(3);
      expect(options).toContain(q.right);
      expect(options.every((id) => ROLES.some((r) => r.id === id))).toBe(true);
      expect(q.why.length).toBeGreaterThan(25);
    }
  });

  it('Puzzle Lab always has a nontrivial workflow with unique stages and a learning point', () => {
    expect(PUZZLES.length).toBeGreaterThanOrEqual(3);
    for (const p of PUZZLES) {
      expect(p.steps).toHaveLength(4);
      expect(new Set(p.steps).size).toBe(4);
      expect(p.lesson.length).toBeGreaterThan(20);
    }
  });

  it('Incident Response offers three unique cases with a correct and two unsafe actions at each stage', () => {
    expect(INCIDENTS.length).toBeGreaterThanOrEqual(3);
    for (const c of INCIDENTS) {
      expect(c.stages).toHaveLength(3);
      for (const step of c.stages) {
        expect(step.options).toHaveLength(3);
        expect(step.options.filter((o) => o.right)).toHaveLength(1);
        expect(new Set(step.options.map((o) => o.text)).size).toBe(3);
        expect(step.options.every((o) => o.feedback.length > 15)).toBe(true);
      }
    }
  });

  it('Diploma Relay uses every SOI diploma exactly once per multi-career scenario', () => {
    expect(RELAYS.length).toBeGreaterThanOrEqual(3);
    const ids = Object.keys(TRACKS);
    for (const relay of RELAYS) {
      expect(relay.stages).toHaveLength(5);
      expect(relay.stages.map((s) => s.track).sort()).toEqual([...ids].sort());
      expect(relay.stages.every((s) => s.reason.length > 20)).toBe(true);
    }
  });

  it('does not introduce server-side rewards or new card role identities', () => {
    expect(ROLES).toHaveLength(25);
    expect(ROLES.map((r) => r.id)).toEqual(Array.from({ length: 25 }, (_, i) => i + 1));
  });
});
