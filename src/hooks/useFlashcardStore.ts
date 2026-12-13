import { useCallback, useEffect, useMemo, useState } from 'react';
import { createSeedData } from '../data/seedDecks';
import {
  Deck,
  Flashcard,
  ReviewLogEntry,
  ReviewRating,
  TopicMasteryStats,
} from '../types/flashcards';
import { ParsedCardDraft } from '../utils/importParser';
import {
  computeSm2Next,
  getCardMasteryWeight,
  getCardMaturity,
  isCardDue,
} from '../utils/sm2';

const STORAGE_KEY = 'cadence_flashcards_v1';

interface PersistedStore {
  decks: Deck[];
  cards: Flashcard[];
  reviewLogs: ReviewLogEntry[];
}

function loadInitialStore(): PersistedStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedStore>;
      if (Array.isArray(parsed.decks) && Array.isArray(parsed.cards)) {
        return {
          decks: parsed.decks,
          cards: parsed.cards,
          reviewLogs: Array.isArray(parsed.reviewLogs) ? parsed.reviewLogs : [],
        };
      }
    }
  } catch {
    // Fall back to seed data if storage is corrupted
  }
  return createSeedData();
}

function uid(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function useFlashcardStore() {
  const [store, setStore] = useState<PersistedStore>(() => loadInitialStore());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch {
      // Ignore quota errors gracefully
    }
  }, [store]);

  const createDeck = useCallback(
    (
      input: { title: string; topic: string; description: string },
      initialCards: ParsedCardDraft[] = [],
    ): Deck => {
      const now = Date.now();
      const deck: Deck = {
        id: uid('deck'),
        title: input.title.trim(),
        topic: input.topic.trim() || 'General',
        description: input.description.trim(),
        createdAt: now,
        updatedAt: now,
      };

      const newCards: Flashcard[] = initialCards
        .filter((c) => c.front.trim() && c.back.trim())
        .map((c) => ({
          id: uid('card'),
          deckId: deck.id,
          front: c.front.trim(),
          back: c.back.trim(),
          ...(c.hint?.trim() ? { hint: c.hint.trim() } : {}),
          easeFactor: 2.5,
          intervalDays: 0,
          repetitions: 0,
          lapses: 0,
          dueDate: now - 1000,
          createdAt: now,
        }));

      setStore((prev) => ({
        ...prev,
        decks: [deck, ...prev.decks],
        cards: [...newCards, ...prev.cards],
      }));

      return deck;
    },
    [],
  );

  const updateDeck = useCallback(
    (
      deckId: string,
      updates: Partial<Pick<Deck, 'title' | 'topic' | 'description'>>,
    ) => {
      const now = Date.now();
      setStore((prev) => {
        const prevDeck = prev.decks.find((d) => d.id === deckId);
        const nextTopic = updates.topic?.trim();
        return {
          ...prev,
          decks: prev.decks.map((d) =>
            d.id === deckId
              ? {
                  ...d,
                  ...updates,
                  title: updates.title !== undefined ? updates.title.trim() : d.title,
                  topic: nextTopic !== undefined ? nextTopic || 'General' : d.topic,
                  description:
                    updates.description !== undefined
                      ? updates.description.trim()
                      : d.description,
                  updatedAt: now,
                }
              : d,
          ),
          reviewLogs:
            nextTopic && prevDeck && nextTopic !== prevDeck.topic
              ? prev.reviewLogs.map((l) =>
                  l.deckId === deckId ? { ...l, topic: nextTopic } : l,
                )
              : prev.reviewLogs,
        };
      });
    },
    [],
  );

  const deleteDeck = useCallback((deckId: string) => {
    setStore((prev) => ({
      ...prev,
      decks: prev.decks.filter((d) => d.id !== deckId),
      cards: prev.cards.filter((c) => c.deckId !== deckId),
      reviewLogs: prev.reviewLogs.filter((l) => l.deckId !== deckId),
    }));
  }, []);

  const addCardsToDeck = useCallback(
    (deckId: string, drafts: ParsedCardDraft[]): Flashcard[] => {
      const now = Date.now();
      const created: Flashcard[] = drafts
        .filter((d) => d.front.trim() && d.back.trim())
        .map((d) => ({
          id: uid('card'),
          deckId,
          front: d.front.trim(),
          back: d.back.trim(),
          ...(d.hint?.trim() ? { hint: d.hint.trim() } : {}),
          easeFactor: 2.5,
          intervalDays: 0,
          repetitions: 0,
          lapses: 0,
          dueDate: now - 1000,
          createdAt: now,
        }));

      if (created.length === 0) return [];

      setStore((prev) => ({
        ...prev,
        decks: prev.decks.map((d) =>
          d.id === deckId ? { ...d, updatedAt: now } : d,
        ),
        cards: [...created, ...prev.cards],
      }));

      return created;
    },
    [],
  );

  const updateCard = useCallback(
    (
      cardId: string,
      updates: { front: string; back: string; hint?: string },
    ) => {
      const now = Date.now();
      setStore((prev) => {
        const target = prev.cards.find((c) => c.id === cardId);
        return {
          ...prev,
          cards: prev.cards.map((c) =>
            c.id === cardId
              ? {
                  ...c,
                  front: updates.front.trim(),
                  back: updates.back.trim(),
                  hint: updates.hint?.trim() || undefined,
                }
              : c,
          ),
          decks: target
            ? prev.decks.map((d) =>
                d.id === target.deckId ? { ...d, updatedAt: now } : d,
              )
            : prev.decks,
        };
      });
    },
    [],
  );

  const deleteCard = useCallback((cardId: string) => {
    setStore((prev) => ({
      ...prev,
      cards: prev.cards.filter((c) => c.id !== cardId),
    }));
  }, []);

  const resetDeckProgress = useCallback((deckId: string) => {
    const now = Date.now();
    setStore((prev) => ({
      ...prev,
      cards: prev.cards.map((c) =>
        c.deckId === deckId
          ? {
              ...c,
              easeFactor: 2.5,
              intervalDays: 0,
              repetitions: 0,
              lapses: 0,
              dueDate: now - 1000,
              lastReviewedAt: undefined,
            }
          : c,
      ),
      decks: prev.decks.map((d) =>
        d.id === deckId ? { ...d, updatedAt: now } : d,
      ),
    }));
  }, []);

  const recordReview = useCallback((cardId: string, rating: ReviewRating) => {
    const now = Date.now();
    setStore((prev) => {
      const card = prev.cards.find((c) => c.id === cardId);
      if (!card) return prev;
      const deck = prev.decks.find((d) => d.id === card.deckId);
      const outcome = computeSm2Next(card, rating, now);

      const updatedCard: Flashcard = {
        ...card,
        easeFactor: outcome.easeFactor,
        intervalDays: outcome.intervalDays,
        repetitions: outcome.repetitions,
        lapses: outcome.lapses,
        dueDate: outcome.dueDate,
        lastReviewedAt: now,
      };

      const logEntry: ReviewLogEntry = {
        id: uid('log'),
        cardId: card.id,
        deckId: card.deckId,
        topic: deck?.topic ?? 'General',
        rating,
        intervalDaysAfter: outcome.intervalDays,
        timestamp: now,
      };

      return {
        ...prev,
        cards: prev.cards.map((c) => (c.id === cardId ? updatedCard : c)),
        reviewLogs: [...prev.reviewLogs, logEntry],
      };
    });
  }, []);

  const topics = useMemo(() => {
    const set = new Set<string>();
    store.decks.forEach((d) => set.add(d.topic));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [store.decks]);

  const topicStats = useMemo<TopicMasteryStats[]>(() => {
    const now = Date.now();
    const deckMap = new Map<string, Deck>();
    store.decks.forEach((d) => deckMap.set(d.id, d));

    const byTopic = new Map<
      string,
      {
        deckIds: Set<string>;
        cards: Flashcard[];
        logs: ReviewLogEntry[];
      }
    >();

    store.decks.forEach((d) => {
      const entry = byTopic.get(d.topic) ?? {
        deckIds: new Set<string>(),
        cards: [],
        logs: [],
      };
      entry.deckIds.add(d.id);
      byTopic.set(d.topic, entry);
    });

    store.cards.forEach((c) => {
      const deck = deckMap.get(c.deckId);
      const topic = deck?.topic ?? 'General';
      const entry = byTopic.get(topic) ?? {
        deckIds: new Set<string>(),
        cards: [],
        logs: [],
      };
      entry.cards.push(c);
      byTopic.set(topic, entry);
    });

    store.reviewLogs.forEach((l) => {
      const deck = deckMap.get(l.deckId);
      const topic = deck?.topic ?? l.topic;
      const entry = byTopic.get(topic);
      if (entry) {
        entry.logs.push(l);
      }
    });

    const result: TopicMasteryStats[] = [];

    byTopic.forEach((data, topic) => {
      let dueCards = 0;
      let newCards = 0;
      let learningCards = 0;
      let youngCards = 0;
      let masteredCards = 0;
      let weightSum = 0;
      let easeSum = 0;

      data.cards.forEach((c) => {
        if (isCardDue(c, now)) dueCards += 1;
        const maturity = getCardMaturity(c);
        if (maturity === 'new') newCards += 1;
        else if (maturity === 'learning') learningCards += 1;
        else if (maturity === 'young') youngCards += 1;
        else if (maturity === 'mastered') masteredCards += 1;
        weightSum += getCardMasteryWeight(maturity);
        easeSum += c.easeFactor;
      });

      const totalCards = data.cards.length;
      const masteryPercent =
        totalCards > 0 ? Math.round((weightSum / totalCards) * 100) : 0;
      const avgEaseFactor =
        totalCards > 0 ? Math.round((easeSum / totalCards) * 100) / 100 : 2.5;

      const totalReviews = data.logs.length;
      const passedReviews = data.logs.filter((l) => l.rating !== 'again').length;
      const retentionRate =
        totalReviews > 0 ? Math.round((passedReviews / totalReviews) * 100) : null;

      result.push({
        topic,
        deckCount: data.deckIds.size,
        totalCards,
        dueCards,
        newCards,
        learningCards,
        youngCards,
        masteredCards,
        masteryPercent,
        retentionRate,
        avgEaseFactor,
        totalReviews,
      });
    });

    return result.sort((a, b) => b.totalCards - a.totalCards);
  }, [store.decks, store.cards, store.reviewLogs]);

  const summary = useMemo(() => {
    const now = Date.now();
    const totalCards = store.cards.length;
    let dueCount = 0;
    let masteredCount = 0;
    let weightSum = 0;

    store.cards.forEach((c) => {
      if (isCardDue(c, now)) dueCount += 1;
      const m = getCardMaturity(c);
      if (m === 'mastered') masteredCount += 1;
      weightSum += getCardMasteryWeight(m);
    });

    const overallMasteryPercent =
      totalCards > 0 ? Math.round((weightSum / totalCards) * 100) : 0;

    // Reviews today
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const todayTs = startOfToday.getTime();
    const reviewsToday = store.reviewLogs.filter((l) => l.timestamp >= todayTs).length;

    // 14-day retention
    const fourteenDaysAgo = now - 14 * 24 * 60 * 60 * 1000;
    const recentLogs = store.reviewLogs.filter((l) => l.timestamp >= fourteenDaysAgo);
    const recentPassed = recentLogs.filter((l) => l.rating !== 'again').length;
    const recentRetentionPercent =
      recentLogs.length > 0
        ? Math.round((recentPassed / recentLogs.length) * 100)
        : null;

    // Study streak (consecutive days with >= 1 review, counting today or yesterday as active)
    const dayKeys = new Set(
      store.reviewLogs.map((l) => {
        const d = new Date(l.timestamp);
        return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      }),
    );

    let streakDays = 0;
    const cursor = new Date();
    cursor.setHours(0, 0, 0, 0);
    const todayKey = `${cursor.getFullYear()}-${cursor.getMonth()}-${cursor.getDate()}`;
    if (!dayKeys.has(todayKey)) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while (true) {
      const key = `${cursor.getFullYear()}-${cursor.getMonth()}-${cursor.getDate()}`;
      if (dayKeys.has(key)) {
        streakDays += 1;
        cursor.setDate(cursor.getDate() - 1);
      } else {
        break;
      }
    }

    return {
      totalDecks: store.decks.length,
      totalCards,
      dueCount,
      masteredCount,
      overallMasteryPercent,
      reviewsToday,
      recentRetentionPercent,
      streakDays,
    };
  }, [store.decks, store.cards, store.reviewLogs]);

  return {
    decks: store.decks,
    cards: store.cards,
    reviewLogs: store.reviewLogs,
    topics,
    topicStats,
    summary,
    createDeck,
    updateDeck,
    deleteDeck,
    addCardsToDeck,
    updateCard,
    deleteCard,
    resetDeckProgress,
    recordReview,
  };
}
