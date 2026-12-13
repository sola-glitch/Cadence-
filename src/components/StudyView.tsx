import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Eye,
  Flame,
  HelpCircle,
  RotateCcw,
  Sparkles,
  Zap,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Deck,
  Flashcard,
  ReviewRating,
  StudyTarget,
} from '../types/flashcards';
import {
  computeSm2Next,
  formatInterval,
  getCardMaturity,
  isCardDue,
} from '../utils/sm2';

interface StudyViewProps {
  decks: Deck[];
  cards: Flashcard[];
  topics: string[];
  target: StudyTarget;
  onChangeTarget: (target: StudyTarget) => void;
  onRecordReview: (cardId: string, rating: ReviewRating) => void;
  onExitStudy: () => void;
  onOpenMastery: () => void;
}

interface SessionStats {
  reviewed: number;
  again: number;
  hard: number;
  good: number;
  easy: number;
}

const RATING_CONFIG: {
  rating: ReviewRating;
  label: string;
  shortcut: string;
  icon: React.ComponentType<{ className?: string }>;
  buttonClass: string;
  keyClass: string;
}[] = [
  {
    rating: 'again',
    label: 'Again',
    shortcut: '1',
    icon: RotateCcw,
    buttonClass:
      'bg-red-50/80 hover:bg-red-100/90 text-red-900 border-red-200 focus-visible:ring-red-600',
    keyClass: 'bg-white text-red-700 border-red-200',
  },
  {
    rating: 'hard',
    label: 'Hard',
    shortcut: '2',
    icon: Flame,
    buttonClass:
      'bg-amber-50/80 hover:bg-amber-100/90 text-amber-900 border-amber-200 focus-visible:ring-amber-600',
    keyClass: 'bg-white text-amber-700 border-amber-200',
  },
  {
    rating: 'good',
    label: 'Good',
    shortcut: '3',
    icon: Check,
    buttonClass:
      'bg-blue-50/80 hover:bg-blue-100/90 text-blue-900 border-blue-200 focus-visible:ring-blue-600',
    keyClass: 'bg-white text-blue-700 border-blue-200',
  },
  {
    rating: 'easy',
    label: 'Easy',
    shortcut: '4',
    icon: Zap,
    buttonClass:
      'bg-emerald-50/80 hover:bg-emerald-100/90 text-emerald-900 border-emerald-200 focus-visible:ring-emerald-600',
    keyClass: 'bg-white text-emerald-700 border-emerald-200',
  },
];

export function StudyView({
  decks,
  cards,
  topics,
  target,
  onChangeTarget,
  onRecordReview,
  onExitStudy,
  onOpenMastery,
}: StudyViewProps) {
  const deckMap = useMemo(() => {
    const m = new Map<string, Deck>();
    decks.forEach((d) => m.set(d.id, d));
    return m;
  }, [decks]);

  // Cards matching the selected scope (deck, topic, or all)
  const scopedCards = useMemo(() => {
    if (target.mode === 'deck' && target.id) {
      return cards.filter((c) => c.deckId === target.id);
    }
    if (target.mode === 'topic' && target.id) {
      return cards.filter((c) => deckMap.get(c.deckId)?.topic === target.id);
    }
    return cards;
  }, [cards, deckMap, target.mode, target.id]);

  // Build session queue explicitly when target or cram flag changes
  const buildQueueIds = useCallback(
    (includeAhead: boolean) => {
      const now = Date.now();
      const filtered = includeAhead
        ? scopedCards
        : scopedCards.filter((c) => isCardDue(c, now));

      // Sort: learning/lapsed first, then due date ascending, then new
      return [...filtered]
        .sort((a, b) => a.dueDate - b.dueDate)
        .map((c) => c.id);
    },
    [scopedCards],
  );

  const [queueIds, setQueueIds] = useState<string[]>(() =>
    buildQueueIds(Boolean(target.includeAhead)),
  );
  const [initialTotal, setInitialTotal] = useState<number>(() =>
    buildQueueIds(Boolean(target.includeAhead)).length,
  );
  const [isFlipped, setIsFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [sessionStats, setSessionStats] = useState<SessionStats>({
    reviewed: 0,
    again: 0,
    hard: 0,
    good: 0,
    easy: 0,
  });

  // Reset queue whenever the study target changes
  useEffect(() => {
    const nextIds = buildQueueIds(Boolean(target.includeAhead));
    setQueueIds(nextIds);
    setInitialTotal(nextIds.length);
    setIsFlipped(false);
    setShowHint(false);
    setSessionStats({ reviewed: 0, again: 0, hard: 0, good: 0, easy: 0 });
  }, [target.mode, target.id, target.includeAhead, buildQueueIds]);

  const cardMap = useMemo(() => {
    const m = new Map<string, Flashcard>();
    cards.forEach((c) => m.set(c.id, c));
    return m;
  }, [cards]);

  const currentCard = queueIds.length > 0 ? cardMap.get(queueIds[0]) : undefined;
  const currentDeck = currentCard ? deckMap.get(currentCard.deckId) : undefined;

  const intervalPreviews = useMemo(() => {
    if (!currentCard) return null;
    const now = Date.now();
    return {
      again: computeSm2Next(currentCard, 'again', now).label,
      hard: computeSm2Next(currentCard, 'hard', now).label,
      good: computeSm2Next(currentCard, 'good', now).label,
      easy: computeSm2Next(currentCard, 'easy', now).label,
    };
  }, [currentCard]);

  const handleFlip = useCallback(() => {
    if (!currentCard) return;
    setIsFlipped((prev) => !prev);
  }, [currentCard]);

  const handleRate = useCallback(
    (rating: ReviewRating) => {
      if (!currentCard) return;

      onRecordReview(currentCard.id, rating);

      setSessionStats((prev) => ({
        reviewed: prev.reviewed + 1,
        again: prev.again + (rating === 'again' ? 1 : 0),
        hard: prev.hard + (rating === 'hard' ? 1 : 0),
        good: prev.good + (rating === 'good' ? 1 : 0),
        easy: prev.easy + (rating === 'easy' ? 1 : 0),
      }));

      setQueueIds((prev) => {
        const [, ...rest] = prev;
        if (rating === 'again') {
          // Re-insert 2 cards ahead (or at the end) so the learner re-tests it
          const insertIdx = Math.min(2, rest.length);
          const next = [...rest];
          next.splice(insertIdx, 0, currentCard.id);
          return next;
        }
        return rest;
      });

      setIsFlipped(false);
      setShowHint(false);
    },
    [currentCard, onRecordReview],
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.querySelector('[role="dialog"]')) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        onExitStudy();
        return;
      }

      if (!currentCard) return;

      if (e.code === 'Space' || e.key === 'Enter') {
        e.preventDefault();
        handleFlip();
        return;
      }

      if (e.key === 'h' || e.key === 'H') {
        if (currentCard.hint) {
          e.preventDefault();
          setShowHint((prev) => !prev);
        }
        return;
      }

      if (isFlipped) {
        if (e.key === '1') {
          e.preventDefault();
          handleRate('again');
        } else if (e.key === '2') {
          e.preventDefault();
          handleRate('hard');
        } else if (e.key === '3') {
          e.preventDefault();
          handleRate('good');
        } else if (e.key === '4') {
          e.preventDefault();
          handleRate('easy');
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentCard, handleFlip, handleRate, isFlipped, onExitStudy]);

  const targetTitle = useMemo(() => {
    if (target.mode === 'deck' && target.id) {
      return deckMap.get(target.id)?.title ?? 'Selected Deck';
    }
    if (target.mode === 'topic' && target.id) {
      return `Topic: ${target.id}`;
    }
    return 'All Due Cards';
  }, [deckMap, target.mode, target.id]);

  const completedCount = Math.max(0, initialTotal - queueIds.length);
  const progressPercent =
    initialTotal > 0 ? Math.min(100, Math.round((completedCount / initialTotal) * 100)) : 100;

  const selectValue =
    target.mode === 'all-due'
      ? 'all-due'
      : target.mode === 'deck'
        ? `deck:${target.id}`
        : `topic:${target.id}`;

  const handleSelectTargetChange = (val: string) => {
    if (val === 'all-due') {
      onChangeTarget({ mode: 'all-due', includeAhead: false });
    } else if (val.startsWith('deck:')) {
      onChangeTarget({ mode: 'deck', id: val.slice(5), includeAhead: false });
    } else if (val.startsWith('topic:')) {
      onChangeTarget({ mode: 'topic', id: val.slice(6), includeAhead: false });
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-8 py-8 sm:py-10">
      {/* Study Scope & Progress Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onExitStudy}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded px-1.5 py-1"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Decks</span>
          </button>
          <span className="text-slate-300" aria-hidden="true">
            /
          </span>
          <h1 className="font-display text-lg font-semibold text-slate-900 truncate">
            {targetTitle}
          </h1>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <label htmlFor="study-scope-select" className="sr-only">
            Study scope
          </label>
          <select
            id="study-scope-select"
            value={selectValue}
            onChange={(e) => handleSelectTargetChange(e.target.value)}
            className="text-sm bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-700 font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <option value="all-due">All Due Decks</option>
            <optgroup label="By Deck">
              {decks.map((d) => {
                const dueInDeck = cards.filter(
                  (c) => c.deckId === d.id && isCardDue(c),
                ).length;
                return (
                  <option key={d.id} value={`deck:${d.id}`}>
                    {d.title} ({dueInDeck} due)
                  </option>
                );
              })}
            </optgroup>
            <optgroup label="By Topic">
              {topics.map((t) => (
                <option key={t} value={`topic:${t}`}>
                  Topic: {t}
                </option>
              ))}
            </optgroup>
          </select>
        </div>
      </div>

      {/* Queue Progress Bar */}
      {initialTotal > 0 && (
        <div className="mt-6 mb-8">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span className="font-mono tabular-nums">
              {queueIds.length} remaining · {sessionStats.reviewed} reviewed this session
            </span>
            <span className="font-mono tabular-nums">{progressPercent}% complete</span>
          </div>
          <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-600 transition-all duration-300 ease-out"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      )}

      {/* Active Flashcard Stage */}
      {currentCard ? (
        <div className="mt-4">
          <div className="card-scene w-full h-[360px] sm:h-[400px]">
            <div
              role="button"
              tabIndex={0}
              aria-label={
                isFlipped
                  ? 'Flashcard back showing answer. Press Space or click to flip to front.'
                  : 'Flashcard front showing prompt. Press Space or click to reveal answer.'
              }
              onClick={handleFlip}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.code === 'Space') {
                  e.preventDefault();
                  handleFlip();
                }
              }}
              className={`card-flipper cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-2xl ${
                isFlipped ? 'is-flipped' : ''
              }`}
            >
              {/* FRONT FACE */}
              <div className="card-face card-face-front bg-white border border-slate-200 rounded-2xl shadow-sm p-6 sm:p-10 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-4 text-xs text-slate-500">
                  <div className="flex items-center gap-2 truncate">
                    <span className="font-medium text-slate-700 truncate">
                      {currentDeck?.title ?? 'Deck'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{currentDeck?.topic ?? 'General'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{getCardMaturity(currentCard)}</span>
                  </div>
                  <span className="font-mono text-slate-400 shrink-0">Prompt</span>
                </div>

                <div className="my-auto py-4 text-center max-w-2xl mx-auto">
                  <p className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 leading-snug text-balance">
                    {currentCard.front}
                  </p>

                  {currentCard.hint && (
                    <div className="mt-6">
                      {showHint ? (
                        <p className="text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-4 py-2.5 inline-block">
                          Hint: {currentCard.hint}
                        </p>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setShowHint(true);
                          }}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors px-2 py-1 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                        >
                          <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Show hint</span>
                          <kbd className="ml-1 font-mono text-[11px] px-1.5 py-0.5 bg-slate-100 border border-slate-200 rounded text-slate-600">
                            H
                          </kbd>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span className="font-mono tabular-nums">
                    Interval: {currentCard.intervalDays > 0 ? formatInterval(currentCard.intervalDays) : 'New'}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-slate-500 font-medium">
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    Click card or press Space to flip
                  </span>
                </div>
              </div>

              {/* BACK FACE */}
              <div className="card-face card-face-back bg-white border border-slate-200 rounded-2xl shadow-sm p-6 sm:p-10 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-4 text-xs text-slate-500 pb-4 border-b border-slate-100">
                  <p className="text-slate-600 font-medium truncate max-w-xl">
                    {currentCard.front}
                  </p>
                  <span className="font-mono text-blue-600 font-medium shrink-0">
                    Answer
                  </span>
                </div>

                <div className="my-auto py-4 text-center max-w-2xl mx-auto">
                  <p className="text-lg sm:text-xl text-slate-900 font-medium leading-relaxed text-balance">
                    {currentCard.back}
                  </p>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-400 pt-4 border-t border-slate-100">
                  <span className="font-mono tabular-nums">
                    Ease {currentCard.easeFactor.toFixed(2)} · Reps {currentCard.repetitions} · Lapses {currentCard.lapses}
                  </span>
                  <span>Press Space to flip back</span>
                </div>
              </div>
            </div>
          </div>

          {/* Action / Confidence Rating Bar */}
          <div className="mt-6">
            {!isFlipped ? (
              <div className="flex flex-col items-center gap-3">
                <button
                  type="button"
                  onClick={handleFlip}
                  className="w-full sm:w-auto min-w-[240px] px-8 py-3.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 active:bg-blue-800 rounded-xl transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                >
                  Reveal Answer
                </button>
                <p className="text-xs text-slate-500 flex items-center gap-3">
                  <span>
                    <kbd className="font-mono px-1.5 py-0.5 bg-white border border-slate-200 rounded text-slate-700">
                      Space
                    </kbd>{' '}
                    flip
                  </span>
                  {currentCard.hint && (
                    <span>
                      <kbd className="font-mono px-1.5 py-0.5 bg-white border border-slate-200 rounded text-slate-700">
                        H
                      </kbd>{' '}
                      hint
                    </span>
                  )}
                  <span>
                    <kbd className="font-mono px-1.5 py-0.5 bg-white border border-slate-200 rounded text-slate-700">
                      Esc
                    </kbd>{' '}
                    exit
                  </span>
                </p>
              </div>
            ) : (
              <div>
                <p className="text-center text-xs font-medium text-slate-500 mb-3">
                  Rate recall confidence to schedule next review
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {RATING_CONFIG.map((item) => {
                    const Icon = item.icon;
                    const nextLabel = intervalPreviews
                      ? intervalPreviews[item.rating]
                      : '';
                    return (
                      <button
                        key={item.rating}
                        type="button"
                        onClick={() => handleRate(item.rating)}
                        className={`flex flex-col items-center justify-center gap-1 px-4 py-3 rounded-xl border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${item.buttonClass}`}
                      >
                        <div className="flex items-center gap-2">
                          <Icon className="w-4 h-4" aria-hidden="true" />
                          <span className="text-sm font-semibold">
                            {item.label}
                          </span>
                          <kbd
                            className={`font-mono text-[11px] px-1.5 py-0.5 border rounded ${item.keyClass}`}
                          >
                            {item.shortcut}
                          </kbd>
                        </div>
                        <span className="font-mono text-xs tabular-nums opacity-80">
                          {nextLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Empty / Completed Queue State */
        <div className="mt-10 bg-white border border-slate-200 rounded-2xl p-8 sm:p-12 text-center max-w-xl mx-auto">
          <div className="w-12 h-12 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
          </div>

          {sessionStats.reviewed > 0 ? (
            <>
              <h2 className="font-display text-2xl font-semibold text-slate-900">
                Session complete
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                You completed {sessionStats.reviewed} review
                {sessionStats.reviewed === 1 ? '' : 's'} in this session.
              </p>

              <div className="mt-6 grid grid-cols-4 gap-3 py-4 border-y border-slate-100 text-center">
                <div>
                  <div className="font-mono text-lg font-semibold text-red-600 tabular-nums">
                    {sessionStats.again}
                  </div>
                  <div className="text-xs text-slate-500">Again</div>
                </div>
                <div>
                  <div className="font-mono text-lg font-semibold text-amber-600 tabular-nums">
                    {sessionStats.hard}
                  </div>
                  <div className="text-xs text-slate-500">Hard</div>
                </div>
                <div>
                  <div className="font-mono text-lg font-semibold text-blue-600 tabular-nums">
                    {sessionStats.good}
                  </div>
                  <div className="text-xs text-slate-500">Good</div>
                </div>
                <div>
                  <div className="font-mono text-lg font-semibold text-emerald-600 tabular-nums">
                    {sessionStats.easy}
                  </div>
                  <div className="text-xs text-slate-500">Easy</div>
                </div>
              </div>
            </>
          ) : (
            <>
              <h2 className="font-display text-2xl font-semibold text-slate-900">
                No cards due right now
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                {scopedCards.length > 0
                  ? `All ${scopedCards.length} cards in this selection are scheduled for future review.`
                  : 'This selection does not contain any cards yet.'}
              </p>
            </>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {scopedCards.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  onChangeTarget({ ...target, includeAhead: true })
                }
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>Practice All {scopedCards.length} Cards</span>
              </button>
            )}
            <button
              type="button"
              onClick={onOpenMastery}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              View Topic Mastery
            </button>
            <button
              type="button"
              onClick={onExitStudy}
              className="px-4 py-2.5 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-lg"
            >
              Back to Decks
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
