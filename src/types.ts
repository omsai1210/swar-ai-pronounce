export interface WordFeedback {
  word: string;
  score: number; // 0-100
  feedback: string;
  phonemes?: PhonemeFeedback[];
}

export interface PhonemeFeedback {
  phoneme: string; // The phoneme symbol (e.g., /æ/, /p/)
  score: number; // 0-100
  feedback: string; // e.g., "Sounded more like /ɛ/"
}

export interface ProsodyComponentFeedback {
  score: number; // 0-100
  feedback: string;
  suggestion: string;
}

export interface ProsodyFeedback {
  stress: ProsodyComponentFeedback;
  intonation: ProsodyComponentFeedback;
  rhythm: ProsodyComponentFeedback;
}

export interface Feedback {
  overallScore: number; // 0-100
  qualitativeOverallFeedback: string; // e.g., "Great Job!", "Good Effort"
  keyTakeaways: string[]; // 2-3 actionable tips
  wordFeedback: WordFeedback[];
  prosodyFeedback: ProsodyFeedback;
  expressivenessFeedback: string;
}

export interface PracticePhrase {
  id: number;
  text: string;
  pronunciation?: string;
  difficulty: 'easy' | 'medium' | 'hard';
  meaning?: string;
}

export interface ProgressRecord {
  phraseId: number;
  phraseText: string;
  score: number;
  date: string;
  languageCode: string;
}

export interface FluencyFeedback {
  overallScore: number; // 0-100
  wordsPerMinute: number;
  unnaturalPauses: number; // count of pauses
  fillerWords: string[]; // list of detected filler words
  mispronouncedWords: { word: string; feedback: string }[];
  rhythmAndFlowFeedback: string;
}

// FIX: Added missing VoiceTwinFeedback interface.
export interface VoiceTwinFeedback {
  pitchAnalysis: string;
  speedAnalysis: string;
  intonationAnalysis: string;
  keyAreasForImprovement: string[];
}

export interface UserProfile {
  fullName: string;
  age: number;
  gender: string;
  email: string;
}

export interface Accent {
  code: string; // e.g., 'en-US'
  name: string; // e.g., 'American English'
  ttsGender?: 'male' | 'female';
}

export interface Language {
  code: string; // e.g., 'en'
  name: string; // e.g., 'English'
  accents: Accent[];
}

export interface MinimalPair {
  id: number;
  word1: string;
  pronunciation1: string;
  word2: string;
  pronunciation2: string;
  difference: string;
}


export enum View {
  ProfileSetup = 'profilesetup',
  Home = 'home',
  Practice = 'practice',
  Feedback = 'feedback',
  Progress = 'progress',
  Profile = 'profile',
  Fluency = 'fluency',
  MinimalPairs = 'minimalpairs',
  LiveConversation = 'liveconversation',
}