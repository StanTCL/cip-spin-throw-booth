import { Question, Segment } from '../types';

/** Wheel colours, in order; shared with the admin panel so both build the same wheel. */
export const AUTO_COLORS = [
  '#EF4444', '#F97316', '#F59E0B', '#10B981',
  '#3B82F6', '#6366F1', '#8B5CF6', '#EC4899',
  '#14B8A6', '#F43F5E', '#06B6D4', '#84CC16',
];

/** One numbered segment per question, as the admin panel's "resync" does. */
export function buildSegments(questions: Question[]): Segment[] {
  return questions.map((q, idx) => ({
    id: `seg_${idx + 1}`,
    label: String(idx + 1),
    color: AUTO_COLORS[idx % AUTO_COLORS.length],
    questionId: q.id,
  }));
}
