import { CardMaturity, Flashcard, ReviewRating } from '../types/flashcards';

const ONE_MINUTE_MS = 60 * 1000;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export interface Sm2ScheduleOutcome {
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  lapses: number;
  dueDate: number;
  label: string;
}

/**
 * Computes the next SM-2 state for a card given a recall confidence rating.
 */
export function computeSm2Next(
  card: Pick<
    Flashcard,
    'easeFactor' | 'intervalDays' | 'repetitions' | 'lapses' | 'lastReviewedAt'
  >,
  rating: ReviewRating,
  now: number = Date.now(),
): Sm2ScheduleOutcome {
  const ef = card.easeFactor || 2.5;
  const reps = card.repetitions || 0;
  const interval = card.intervalDays || 0;
  let lapses = card.lapses || 0;

  let nextEf = ef;
  let nextInterval = interval;
  let nextReps = reps;

  if (reps === 0) {
    switch (rating) {
      case 'again':
        nextReps = 0;
        nextInterval = 0;
        nextEf = Math.max(1.3, round2(ef - 0.2));
        if (card.lastReviewedAt) lapses += 1;
        break;
      case 'hard':
        nextReps = 1;
        nextInterval = 0.5;
        nextEf = Math.max(1.3, round2(ef - 0.15));
        break;
      case 'good':
        nextReps = 1;
        nextInterval = 1;
        nextEf = ef;
        break;
      case 'easy':
        nextReps = 2;
        nextInterval = 4;
        nextEf = round2(ef + 0.15);
        break;
    }
  } else if (reps === 1) {
    switch (rating) {
      case 'again':
        nextReps = 0;
        nextInterval = 0;
        nextEf = Math.max(1.3, round2(ef - 0.2));
        lapses += 1;
        break;
      case 'hard':
        nextReps = 2;
        nextInterval = 2;
        nextEf = Math.max(1.3, round2(ef - 0.15));
        break;
      case 'good':
        nextReps = 2;
        nextInterval = 6;
        nextEf = ef;
        break;
      case 'easy':
        nextReps = 3;
        nextInterval = 9;
        nextEf = round2(ef + 0.15);
        break;
    }
  } else {
    switch (rating) {
      case 'again':
        nextReps = 0;
        nextInterval = 0;
        nextEf = Math.max(1.3, round2(ef - 0.2));
        lapses += 1;
        break;
      case 'hard':
        nextReps = reps + 1;
        nextInterval = Math.max(Math.round(interval) + 1, Math.round(interval * 1.2));
        nextEf = Math.max(1.3, round2(ef - 0.15));
        break;
      case 'good':
        nextReps = reps + 1;
        nextInterval = Math.max(Math.round(interval) + 1, Math.round(interval * ef));
        nextEf = ef;
        break;
      case 'easy':
        nextReps = reps + 1;
        nextInterval = Math.max(Math.round(interval) + 2, Math.round(interval * ef * 1.3));
        nextEf = round2(ef + 0.15);
        break;
    }
  }

  const dueDate =
    nextInterval === 0
      ? now + ONE_MINUTE_MS
      : now + Math.round(nextInterval * ONE_DAY_MS);

  return {
    easeFactor: nextEf,
    intervalDays: nextInterval,
    repetitions: nextReps,
    lapses,
    dueDate,
    label: formatInterval(nextInterval),
  };
}

export function formatInterval(intervalDays: number): string {
  if (intervalDays <= 0) return '1 min';
  if (intervalDays < 1) {
    const hours = Math.round(intervalDays * 24);
    return `${hours} hr${hours === 1 ? '' : 's'}`;
  }
  if (intervalDays < 30) {
    const days = Math.round(intervalDays);
    return `${days} day${days === 1 ? '' : 's'}`;
  }
  if (intervalDays < 365) {
    const months = (intervalDays / 30).toFixed(1).replace(/\.0$/, '');
    return `${months} mo${months === '1' ? '' : 's'}`;
  }
  const years = (intervalDays / 365).toFixed(1).replace(/\.0$/, '');
  return `${years} yr${years === '1' ? '' : 's'}`;
}

export function getCardMaturity(card: Flashcard): CardMaturity {
  if (card.repetitions === 0 && !card.lastReviewedAt) {
    return 'new';
  }
  if (card.repetitions === 0 || card.intervalDays < 1) {
    return 'learning';
  }
  if (card.intervalDays >= 21) {
    return 'mastered';
  }
  return 'young';
}

export function isCardDue(card: Flashcard, now: number = Date.now()): boolean {
  return card.dueDate <= now;
}

export function getCardMasteryWeight(maturity: CardMaturity): number {
  switch (maturity) {
    case 'new':
      return 0;
    case 'learning':
      return 0.28;
    case 'young':
      return 0.68;
    case 'mastered':
      return 1;
  }
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
