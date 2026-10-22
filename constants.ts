import { GameContent, Question } from './types';
import bankFile from './content/questions.json';
import settingsFile from './content/settings.json';
import { buildSegments } from './lib/segments';

export const STORAGE_KEY = 'cipQuizContent_v1';

/** Used when settings have no logoUrl (older saved settings). */
export const DEFAULT_LOGO_URL = 'https://i.imgur.com/ZLGVOAB.png';

/**
 * Starting content when this browser has nothing saved: the question bank and
 * settings shipped in content/. Edits made in the admin panel are still saved in
 * the browser as before; export them and copy them into content/ to make them the
 * new defaults (see README).
 */
const questions = bankFile as unknown as Question[];

export const INITIAL_CONTENT: GameContent = {
  ...(settingsFile as unknown as Omit<GameContent, 'questions' | 'segments'>),
  questions,
  segments: buildSegments(questions),
};
