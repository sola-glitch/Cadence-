import { Play } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Deck,
  Flashcard,
  ReviewLogEntry,
  TopicMasteryStats,
} from '../types/flashcards';
import { formatInterval } from '../utils/sm2';

interface MasteryViewProps {
  topicStats: TopicMasteryStats[];
  decks: Deck[];
  cards: Flashcard[];
  reviewLogs: ReviewLogEntry[];
  summary: {
    totalDecks: number;
    totalCards: number;
    dueCount: number;
    masteredCount: number;
    overallMasteryPercent: number;
    reviewsToday: number;
    recentRetentionPercent: number | null;
    streakDays: number;
  };
  onStudyTopic: (topic: string, includeAhead?: boolean) => void;
}

export function MasteryView({
  topicStats,
  cards,
  reviewLogs,
  summary,
  onStudyTopic,
}: MasteryViewProps) {
  const [hoveredDayIndex, setHoveredDayIndex] = useState<number | null>(null);

  // Build 14-day review activity series
  const dailyActivity = useMemo(() => {
    const days: {
      key: string;
      label: string;
      passed: number;
      lapsed: number;
      total: number;
    }[] = [];

    const now = new Date();
    now.setHours(0, 0, 0, 0);

    const byDay = new Map<string, { passed: number; lapsed: number }>();
    reviewLogs.forEach((l) => {
      const d = new Date(l.timestamp);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      const entry = byDay.get(key) ?? { passed: 0, lapsed: 0 };
      if (l.rating === 'again') entry.lapsed += 1;
      else entry.passed += 1;
      byDay.set(key, entry);
    });

    for (let offset = 13; offset >= 0; offset--) {
      const d = new Date(now);
      d.setDate(now.getDate() - offset);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      const counts = byDay.get(key) ?? { passed: 0, lapsed: 0 };
      days.push({
        key,
        label: d.toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
        }),
        passed: counts.passed,
        lapsed: counts.lapsed,
        total: counts.passed + counts.lapsed,
      });
    }

    return days;
  }, [reviewLogs]);

  const maxDailyReviews = useMemo(
    () => Math.max(4, ...dailyActivity.map((d) => d.total)),
    [dailyActivity],
  );

  const cardMap = useMemo(() => {
    const m = new Map<string, Flashcard>();
    cards.forEach((c) => m.set(c.id, c));
    return m;
  }, [cards]);

  const recentLogs = useMemo(
    () => [...reviewLogs].sort((a, b) => b.timestamp - a.timestamp).slice(0, 12),
    [reviewLogs],
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 sm:py-10 space-y-10">
      {/* Page Title */}
      <div className="pb-6 border-b border-slate-200">
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900">
          Mastery & Recall Analytics
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Card maturity, retention accuracy, and spaced-repetition progress across topics.
        </p>
      </div>

      {/* 4-Column Tabular KPI Strip */}
      <section
        aria-label="Key study metrics"
        className="grid grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500">Overall Mastery</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {summary.overallMasteryPercent}%
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {summary.masteredCount} of {summary.totalCards} cards mature (21d+)
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500">14-Day Retention</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {summary.recentRetentionPercent !== null
              ? `${summary.recentRetentionPercent}%`
              : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Recalls rated Hard, Good, or Easy
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500">Study Streak</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {summary.streakDays}d
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {summary.reviewsToday} reviewed today
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500">Due Queue</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-blue-600 tabular-nums">
            {summary.dueCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Across {summary.totalDecks} active decks
          </p>
        </div>
      </section>

      {/* Topic-by-Topic Mastery Breakdown */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="font-display text-xl font-semibold text-slate-900">
            Mastery by Topic
          </h2>
          {/* Explicit Legend (never hue-only) */}
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600" aria-hidden="true" />
              Mature (21d+)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-blue-600" aria-hidden="true" />
              Young (1–20d)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-500" aria-hidden="true" />
              Learning
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-slate-200" aria-hidden="true" />
              New
            </span>
          </div>
        </div>

        {topicStats.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
            Create or import a deck to see topic mastery analytics.
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
            {topicStats.map((item) => {
              const total = Math.max(1, item.totalCards);
              const pctMastered = (item.masteredCards / total) * 100;
              const pctYoung = (item.youngCards / total) * 100;
              const pctLearning = (item.learningCards / total) * 100;
              const pctNew = (item.newCards / total) * 100;

              return (
                <div
                  key={item.topic}
                  className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline justify-between gap-4">
                      <div>
                        <h3 className="font-display text-lg font-semibold text-slate-900">
                          {item.topic}
                        </h3>
                        <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                          {item.deckCount} deck{item.deckCount === 1 ? '' : 's'} ·{' '}
                          {item.totalCards} cards · Ease {item.avgEaseFactor.toFixed(2)}
                          {item.retentionRate !== null
                            ? ` · ${item.retentionRate}% retention`
                            : ''}
                        </p>
                      </div>
                      <span className="font-mono text-lg font-semibold text-slate-900 tabular-nums shrink-0">
                        {item.masteryPercent}%
                      </span>
                    </div>

                    {/* Stacked Maturity Bar */}
                    <div
                      className="mt-3 h-2.5 w-full bg-slate-100 rounded-full overflow-hidden flex"
                      role="img"
                      aria-label={`${item.topic}: ${item.masteredCards} mature, ${item.youngCards} young, ${item.learningCards} learning, ${item.newCards} new`}
                    >
                      {pctMastered > 0 && (
                        <div
                          className="h-full bg-emerald-600"
                          style={{ width: `${pctMastered}%` }}
                        />
                      )}
                      {pctYoung > 0 && (
                        <div
                          className="h-full bg-blue-600"
                          style={{ width: `${pctYoung}%` }}
                        />
                      )}
                      {pctLearning > 0 && (
                        <div
                          className="h-full bg-amber-500"
                          style={{ width: `${pctLearning}%` }}
                        />
                      )}
                      {pctNew > 0 && (
                        <div
                          className="h-full bg-slate-200"
                          style={{ width: `${pctNew}%` }}
                        />
                      )}
                    </div>

                    {/* Explicit Text Counts (accessible, non-hue-only) */}
                    <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 font-mono tabular-nums">
                      <span>{item.masteredCards} mature</span>
                      <span>{item.youngCards} young</span>
                      <span>{item.learningCards} learning</span>
                      <span>{item.newCards} new</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      disabled={item.totalCards === 0}
                      onClick={() =>
                        onStudyTopic(item.topic, item.dueCards === 0)
                      }
                      className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                        item.dueCards > 0
                          ? 'bg-blue-600 hover:bg-blue-700 text-white'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                      }`}
                    >
                      <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      <span>
                        {item.dueCards > 0
                          ? `Study ${item.dueCards} Due`
                          : 'Practice Topic'}
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 14-Day Review Activity Chart + Recent Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6">
          <div className="flex items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900">
                14-Day Review Activity
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Daily reviews split into passed recalls vs lapses
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-blue-600" aria-hidden="true" />
                Passed
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-red-400" aria-hidden="true" />
                Again
              </span>
            </div>
          </div>

          <div className="h-48 flex items-end gap-2 pt-4">
            {dailyActivity.map((day, idx) => {
              const passedHeightPct = (day.passed / maxDailyReviews) * 100;
              const lapsedHeightPct = (day.lapsed / maxDailyReviews) * 100;
              const isHovered = hoveredDayIndex === idx;

              return (
                <div
                  key={day.key}
                  onMouseEnter={() => setHoveredDayIndex(idx)}
                  onMouseLeave={() => setHoveredDayIndex(null)}
                  className="flex-1 h-full flex flex-col justify-end items-center relative group"
                >
                  {isHovered && (
                    <div className="absolute -top-8 left-1/2 -translate-x-1/2 z-10 bg-slate-900 text-white text-[11px] font-mono px-2 py-1 rounded whitespace-nowrap pointer-events-none">
                      {day.label}: {day.total} ({day.passed} ok, {day.lapsed} again)
                    </div>
                  )}

                  <div className="w-full max-w-[26px] h-full flex flex-col justify-end gap-0.5">
                    {day.lapsed > 0 && (
                      <div
                        className="w-full bg-red-400 rounded-t-sm transition-all"
                        style={{ height: `${Math.max(4, lapsedHeightPct)}%` }}
                      />
                    )}
                    {day.passed > 0 ? (
                      <div
                        className={`w-full bg-blue-600 transition-all ${
                          day.lapsed === 0 ? 'rounded-t-sm' : ''
                        } rounded-b-xs`}
                        style={{ height: `${Math.max(4, passedHeightPct)}%` }}
                      />
                    ) : (
                      day.lapsed === 0 && (
                        <div className="w-full h-1 bg-slate-100 rounded-full" />
                      )
                    )}
                  </div>

                  <span className="mt-2 text-[10px] font-mono text-slate-400 tabular-nums">
                    {idx % 3 === 0 || idx === dailyActivity.length - 1
                      ? day.label.split(' ')[1]
                      : ''}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6">
          <h2 className="font-display text-lg font-semibold text-slate-900 mb-4">
            Recent Reviews
          </h2>
          {recentLogs.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">
              No reviews recorded yet. Start studying a deck to log progress.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentLogs.slice(0, 6).map((log) => {
                const card = cardMap.get(log.cardId);
                const ratingLabel =
                  log.rating.charAt(0).toUpperCase() + log.rating.slice(1);
                const ratingColor =
                  log.rating === 'again'
                    ? 'text-red-700'
                    : log.rating === 'hard'
                      ? 'text-amber-700'
                      : log.rating === 'good'
                        ? 'text-blue-700'
                        : 'text-emerald-700';

                return (
                  <div
                    key={log.id}
                    className="py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-slate-800 truncate">
                        {card?.front ?? 'Reviewed card'}
                      </p>
                      <p className="text-slate-400 truncate">{log.topic}</p>
                    </div>
                    <div className="text-right shrink-0 font-mono tabular-nums">
                      <span className={`font-semibold ${ratingColor}`}>
                        {ratingLabel}
                      </span>
                      <p className="text-slate-400">
                        {formatInterval(log.intervalDaysAfter)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
