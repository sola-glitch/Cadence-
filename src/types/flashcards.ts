export type ReviewRating = 'again' | 'hard' | 'good' | 'easy';

export type CardMaturity = 'new' | 'learning' | 'young' | 'mastered';

export type AppView = 'decks' | 'study' | 'mastery' | 'import';

export interface Flashcard {
  id: string;
  deckId: string;
  front: string;
  back: string;
  hint?: string;
  /** SM-2 Ease Factor (starts at 2.5, min 1.3) */
  easeFactor: number;
  /** Current interval in days (0 = learning / due immediately, 0.5 = 12h) */
  intervalDays: number;
  /** Consecutive successful recalls */
  repetitions: number;
  /** Number of times forgotten ('again' pressed after learning) */
  lapses: number;
  /** Epoch ms when next review is due */
  dueDate: number;
  /** Epoch ms of most recent review */
  lastReviewedAt?: number;
  createdAt: number;
}

export interface Deck {
  id: string;
  title: string;
  topic: string;
  description: string;
  createdAt: number;
  updatedAt: number;
}

export interface ReviewLogEntry {
  id: string;
  cardId: string;
  deckId: string;
  topic: string;
  rating: ReviewRating;
  intervalDaysAfter: number;
  timestamp: number;
}

export interface TopicMasteryStats {
  topic: string;
  deckCount: number;
  totalCards: number;
  dueCards: number;
  newCards: number;
  learningCards: number;
  youngCards: number;
  masteredCards: number;
  /** Weighted mastery percentage (0-100) across maturity stages */
  masteryPercent: number;
  /** Retention rate from review logs (Good/Easy/Hard vs Again) */
  retentionRate: number | null;
  avgEaseFactor: number;
  totalReviews: number;
}

export interface StudyTarget {
  mode: 'all-due' | 'deck' | 'topic';
  id?: string;
  includeAhead?: boolean;
}
