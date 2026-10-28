import { describe, expect, it } from 'vitest';
import { checkAnswer } from './answers';
import { createMediaResolver, isLocalMedia } from './media';
import { buildSegments } from './segments';
import { Question, QuestionType } from '../types';
import bank from '../content/questions.json';

const mcq: Question = {
  id: 'm',
  type: QuestionType.MCQ,
  text: '',
  options: ['Loop', 'End', 'Cycle', 'Flow'],
  answer: 'Loop',
  explanation: '',
};

describe('checkAnswer', () => {
  it('does not read a numeric answer as an option position when it is an option text', () => {
    const q: Question = { ...mcq, options: ['2', '3', '4', '6'], answer: '3' };
    expect(checkAnswer(q, '3')).toBe(true);
    expect(checkAnswer(q, '6')).toBe(false); // "6" is at position 3
  });
  it('accepts the option text', () => {
    expect(checkAnswer(mcq, 'Loop')).toBe(true);
    expect(checkAnswer(mcq, 'Cycle')).toBe(false);
  });
  it('accepts an answer stored as a letter or index', () => {
    expect(checkAnswer({ ...mcq, answer: 'a' }, 'Loop')).toBe(true);
    expect(checkAnswer({ ...mcq, answer: '0' }, 'Loop')).toBe(true);
    expect(checkAnswer({ ...mcq, answer: 'b' }, 'Loop')).toBe(false);
  });
  it('ignores case and spaces for typed answers', () => {
    const text: Question = { ...mcq, type: QuestionType.TEXT, options: undefined, answer: ['noissim trats'] };
    expect(checkAnswer(text, '  Noissim Trats ')).toBe(true);
  });
  it('every multiple-choice answer in the shipped bank matches one of its options', () => {
    for (const q of bank as unknown as Question[]) {
      if (q.type !== QuestionType.MCQ) continue;
      const hits = (q.options ?? []).filter((o) => checkAnswer(q, o));
      expect(hits, q.id).toHaveLength(1);
    }
  });
});

describe('resolveMedia', () => {
  const resolve = createMediaResolver({ 'https://x.test/a.jpg': '/media/abc.jpg' });
  it('swaps in the downloaded copy', () => {
    expect(resolve('https://x.test/a.jpg')).toBe('/media/abc.jpg');
  });
  it('leaves anything else alone', () => {
    expect(resolve('https://x.test/b.jpg')).toBe('https://x.test/b.jpg');
    expect(resolve(undefined)).toBeUndefined();
  });
  it('knows which files work offline', () => {
    expect(isLocalMedia('/media/abc.jpg')).toBe(true);
    expect(isLocalMedia('data:image/png;base64,AA')).toBe(true);
    expect(isLocalMedia('https://x.test/b.jpg')).toBe(false);
  });
});

describe('buildSegments', () => {
  it('makes one numbered segment per question, like the admin resync', () => {
    const segs = buildSegments(bank as unknown as Question[]);
    expect(segs).toHaveLength(bank.length);
    expect(segs[0]).toMatchObject({ label: '1', questionId: bank[0].id, color: '#EF4444' });
    expect(segs[12]).toMatchObject({ label: '13', color: '#EF4444' });
  });
});

describe('moved media links', () => {
  it('uses the new home of a moved link, downloaded or online', async () => {
    const { createMediaResolver } = await import('./media');
    const aliases = { 'https://old.test/a.jpg': 'https://new.test/a.jpg' };
    expect(createMediaResolver({}, aliases)('https://old.test/a.jpg')).toBe('https://new.test/a.jpg');
    expect(createMediaResolver({ 'https://new.test/a.jpg': '/media/x.jpg' }, aliases)('https://old.test/a.jpg')).toBe('/media/x.jpg');
    expect(createMediaResolver({ 'https://old.test/a.jpg': '/media/y.jpg' }, aliases)('https://old.test/a.jpg')).toBe('/media/y.jpg');
    expect(createMediaResolver({}, aliases)('https://other.test/b.jpg')).toBe('https://other.test/b.jpg');
  });
});
