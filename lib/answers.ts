import { Question, QuestionType } from '../types';

/**
 * The answer check from App.tsx, moved here so it can be tested and reused. Case and
 * surrounding spaces are ignored. For multiple choice, the stored answer may be the
 * option text, or its letter (a, b, ...) or index (0, 1, ...) when it isn't an option text.
 */
export function checkAnswer(question: Question, userInput: string): boolean {
  const normalizedInput = userInput.toLowerCase().trim();
  const acceptableAnswers = Array.isArray(question.answer)
    ? question.answer.map((a) => a.toString().toLowerCase().trim())
    : [question.answer.toString().toLowerCase().trim()];

  let isCorrect = acceptableAnswers.some((a) => a === normalizedInput);

  // Read the stored answer as a letter or position only when it isn't one of the
  // option texts. Otherwise an answer of "3" would also accept the option at
  // position 3 (the fourth one), e.g. "6" in the STOP/TOPS question.
  const answerIsOptionText = (question.options ?? []).some((o) =>
    acceptableAnswers.includes(o.toLowerCase().trim()),
  );

  if (!isCorrect && !answerIsOptionText && question.type === QuestionType.MCQ && question.options) {
    const selectedIndex = question.options.indexOf(userInput);
    if (selectedIndex !== -1) {
      const selectedLetter = String.fromCharCode(65 + selectedIndex).toLowerCase();
      const selectedIdxStr = selectedIndex.toString();
      isCorrect = acceptableAnswers.some((a) => a === selectedLetter || a === selectedIdxStr);
    }
  }

  return isCorrect;
}
