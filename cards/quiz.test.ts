import { describe, expect, it } from 'vitest';
import { quizFor } from './quiz';
import { ROLES } from './roles';

describe('home unlock quiz', () => {
  it('makes three fair questions for every career, every time', () => {
    for (const r of ROLES)
      for (let k = 0; k < 30; k++) {
        const qs = quizFor(r.id);
        expect(qs).toHaveLength(3);
        for (const q of qs) {
          expect(q.options).toHaveLength(4);
          expect(new Set(q.options).size).toBe(4);
          expect(q.answer).toBeGreaterThanOrEqual(0);
          expect(q.options[q.answer].length).toBeGreaterThan(0);
          expect(q.explain.length).toBeGreaterThan(5);
        }
        // The skill question's right answer really is one of this career's skills, and no wrong
        // option is.
        const skill = qs[1];
        expect(r.skills).toContain(skill.options[skill.answer]);
        skill.options.forEach((o, i) => i !== skill.answer && expect(r.skills).not.toContain(o));
      }
  });

  it('changes the questions between tries', () => {
    const a = JSON.stringify(quizFor(16));
    const differs = Array.from({ length: 10 }, () => JSON.stringify(quizFor(16)) !== a).some(Boolean);
    expect(differs).toBe(true);
  });
});
