
export enum QuestionType {
  MCQ = 'MCQ',
  TEXT = 'TEXT'
}

export interface Question {
  id: string;
  text: string;
  type: QuestionType;
  options?: string[]; // For MCQ
  answer: string | string[]; // Single string or array of acceptable answers
  explanation: string;
  imageUrl?: string;
  imagePosition?: { x: number; y: number }; // Percentage 0-100 for object-position
}

export interface Segment {
  id: string;
  label: string;
  color: string;
  questionId: string;
}

export interface LyricLine {
  startTime: number;
  endTime: number;
  text: string;
}

export interface GameContent {
  version: string;
  questions: Question[];
  segments: Segment[];
  lyrics: LyricLine[];
  themeSongUrl: string;
  backgroundVideoUrl: string;
  logoUrl?: string;
  customBackground?: {
    data: string;
    mimeType: string;
  };
  wheelPosition?: { x: number; y: number };
  wheelScale?: number;
  logoPosition?: { x: number; y: number };
  logoScale?: number;
  titlePosition?: { x: number; y: number };
  titleScale?: number;
  subtitlePosition?: { x: number; y: number };
  subtitleScale?: number;
  settingsPosition?: { x: number; y: number };
  settingsScale?: number;
  spinPosition?: { x: number; y: number };
  spinScale?: number;
  musicPlayerPosition?: { x: number; y: number };
  musicPlayerScale?: number;
  lyricsPosition?: { x: number; y: number };
  lyricsScale?: number;
  visualizerPosition?: { x: number; y: number };
  visualizerScale?: number;
  /** Wheel screen layers, back to front (staff menu → Arrange the wheel screen). */
  layerOrder?: string[];
  theme?: 'dark' | 'light' | 'transparent';
  defaultQZoom?: number;
  defaultOZoom?: number;
}

export interface GameState {
  currentQuestion: Question | null;
  isSpinning: boolean;
  usedQuestionIds: string[];
  recentSpinHistory: string[];
  lastResult: {
    isCorrect: boolean;
    correctAnswer: string;
    explanation: string;
  } | null;
  isAdminOpen: boolean;
}