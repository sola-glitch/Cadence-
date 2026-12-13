import {
  BookOpen,
  Download,
  Pencil,
  Play,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Deck, Flashcard } from '../types/flashcards';
import { exportDeckToCsv, exportDeckToJson } from '../utils/importParser';
import {
  getCardMasteryWeight,
  getCardMaturity,
  isCardDue,
} from '../utils/sm2';

interface DecksViewProps {
  decks: Deck[];
  cards: Flashcard[];
  topics: string[];
  summary: {
    totalDecks: number;
    totalCards: number;
    dueCount: number;
    masteredCount: number;
    overallMasteryPercent: number;
    reviewsToday: number;
    streakDays: number;
  };
  onStudyAllDue: () => void;
  onStudyDeck: (deckId: string, includeAhead?: boolean) => void;
  onEditDeck: (deckId: string) => void;
  onDeleteDeck: (deckId: string) => void;
  onOpenNewDeck: () => void;
  onOpenImport: () => void;
}

export function DecksView({
  decks,
  cards,
  topics,
  summary,
  onStudyAllDue,
  onStudyDeck,
  onEditDeck,
  onDeleteDeck,
  onOpenNewDeck,
  onOpenImport,
}: DecksViewProps) {
  const [selectedTopic, setSelectedTopic] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [exportMenuId, setExportMenuId] = useState<string | null>(null);

  const deckStatsMap = useMemo(() => {
    const now = Date.now();
    const map = new Map<
      string,
      {
        total: number;
        due: number;
        mastered: number;
        masteryPercent: number;
      }
    >();

    decks.forEach((d) => {
      map.set(d.id, { total: 0, due: 0, mastered: 0, masteryPercent: 0 });
    });

    const weightTotals = new Map<string, number>();

    cards.forEach((c) => {
      const entry = map.get(c.deckId);
      if (!entry) return;
      entry.total += 1;
      if (isCardDue(c, now)) entry.due += 1;
      const m = getCardMaturity(c);
      if (m === 'mastered') entry.mastered += 1;
      weightTotals.set(
        c.deckId,
        (weightTotals.get(c.deckId) ?? 0) + getCardMasteryWeight(m),
      );
    });

    map.forEach((entry, deckId) => {
      const sum = weightTotals.get(deckId) ?? 0;
      entry.masteryPercent =
        entry.total > 0 ? Math.round((sum / entry.total) * 100) : 0;
    });

    return map;
  }, [decks, cards]);

  const filteredDecks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return decks.filter((d) => {
      if (selectedTopic !== 'all' && d.topic !== selectedTopic) return false;
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.topic.toLowerCase().includes(q) ||
        d.description.toLowerCase().includes(q)
      );
    });
  }, [decks, selectedTopic, searchQuery]);

  const triggerDownload = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setExportMenuId(null);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 sm:py-10">
      {/* Focused Study Hero Banner */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-slate-500">
            Daily Review Queue · SM-2 Spaced Repetition
          </p>
          <h1 className="mt-1.5 font-display text-2xl sm:text-3xl font-semibold text-slate-900 text-balance">
            {summary.dueCount > 0
              ? `${summary.dueCount} card${summary.dueCount === 1 ? '' : 's'} ready for review today`
              : 'All scheduled cards are caught up'}
          </h1>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600 font-mono tabular-nums">
            <span>{summary.totalDecks} decks</span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span>{summary.totalCards} cards</span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span>{summary.overallMasteryPercent}% overall mastery</span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span>
              {summary.streakDays} day{summary.streakDays === 1 ? '' : 's'} streak
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onStudyAllDue}
            disabled={summary.totalCards === 0}
            className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-xl transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            <Play className="w-4 h-4 fill-current" aria-hidden="true" />
            <span>
              {summary.dueCount > 0
                ? `Study ${summary.dueCount} Due`
                : 'Open Study Stage'}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenImport}
            className="inline-flex items-center gap-2 px-4 py-3 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            <span>Import Deck</span>
          </button>
        </div>
      </section>

      {/* Filter & Search Toolbar */}
      <div className="mt-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div
          role="group"
          aria-label="Filter decks by topic"
          className="flex items-center gap-1.5 p-1 bg-slate-200/70 rounded-lg overflow-x-auto max-w-full"
        >
          <button
            type="button"
            onClick={() => setSelectedTopic('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              selectedTopic === 'all'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Topics ({decks.length})
          </button>
          {topics.map((topic) => (
            <button
              key={topic}
              type="button"
              onClick={() => setSelectedTopic(topic)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                selectedTopic === topic
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {topic}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72 shrink-0">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search decks or topics..."
            aria-label="Search decks or topics"
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          />
        </div>
      </div>

      {/* Decks Grid */}
      {filteredDecks.length > 0 ? (
        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredDecks.map((deck) => {
            const stats = deckStatsMap.get(deck.id) ?? {
              total: 0,
              due: 0,
              mastered: 0,
              masteryPercent: 0,
            };
            const deckCards = cards.filter((c) => c.deckId === deck.id);
            const isConfirmingDelete = confirmDeleteId === deck.id;
            const isExportOpen = exportMenuId === deck.id;

            return (
              <article
                key={deck.id}
                className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between transition-colors hover:border-slate-300"
              >
                <div>
                  {/* Quiet 1-line unboxed metadata */}
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <div className="flex items-center gap-2 truncate">
                      <span className="font-medium text-slate-700">
                        {deck.topic}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {stats.total} card{stats.total === 1 ? '' : 's'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-mono tabular-nums font-medium ${
                          stats.due > 0 ? 'text-blue-600' : 'text-emerald-700'
                        }`}
                      >
                        {stats.due > 0 ? `${stats.due} due` : 'All caught up'}
                      </span>
                    </div>
                    <span className="font-mono tabular-nums text-slate-600 shrink-0">
                      {stats.masteryPercent}% mastered
                    </span>
                  </div>

                  {/* Title & Description */}
                  <h2 className="mt-2 font-display text-xl font-semibold text-slate-900 leading-snug">
                    {deck.title}
                  </h2>
                  {deck.description && (
                    <p className="mt-1.5 text-sm text-slate-600 line-clamp-2">
                      {deck.description}
                    </p>
                  )}

                  {/* Hairline Mastery Bar */}
                  <div className="mt-5">
                    <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-blue-600 transition-all duration-300"
                        style={{ width: `${stats.masteryPercent}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Card Actions */}
                <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                  {isConfirmingDelete ? (
                    <div className="w-full flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-red-700">
                        Delete deck and {stats.total} cards?
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-lg border border-slate-200"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteDeck(deck.id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-3 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg"
                        >
                          Confirm Delete
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={stats.total === 0}
                          onClick={() =>
                            onStudyDeck(deck.id, stats.due === 0)
                          }
                          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                            stats.total === 0
                              ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                              : stats.due > 0
                                ? 'bg-blue-600 hover:bg-blue-700 text-white'
                                : 'bg-slate-900 hover:bg-slate-800 text-white'
                          }`}
                        >
                          <Play
                            className="w-3.5 h-3.5 fill-current"
                            aria-hidden="true"
                          />
                          <span>
                            {stats.due > 0
                              ? `Study (${stats.due})`
                              : 'Practice All'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onEditDeck(deck.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Manage Cards</span>
                        </button>
                      </div>

                      <div className="relative flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setExportMenuId(isExportOpen ? null : deck.id)
                          }
                          aria-label={`Export ${deck.title}`}
                          title="Export deck"
                          className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                        >
                          <Download className="w-4 h-4" aria-hidden="true" />
                        </button>

                        {isExportOpen && (
                          <div className="absolute right-8 bottom-10 z-20 bg-white border border-slate-200 rounded-xl shadow-md py-1 w-36">
                            <button
                              type="button"
                              onClick={() =>
                                triggerDownload(
                                  `${deck.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`,
                                  exportDeckToCsv(deckCards),
                                  'text/csv;charset=utf-8',
                                )
                              }
                              className="w-full text-left px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              Export as CSV
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                triggerDownload(
                                  `${deck.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`,
                                  exportDeckToJson(deck, deckCards),
                                  'application/json;charset=utf-8',
                                )
                              }
                              className="w-full text-left px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              Export as JSON
                            </button>
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            setExportMenuId(null);
                            setConfirmDeleteId(deck.id);
                          }}
                          aria-label={`Delete ${deck.title}`}
                          title="Delete deck"
                          className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="mt-10 bg-white border border-slate-200 rounded-2xl p-10 text-center max-w-lg mx-auto">
          <BookOpen
            className="w-8 h-8 text-slate-400 mx-auto mb-3"
            aria-hidden="true"
          />
          <h2 className="font-display text-lg font-semibold text-slate-900">
            {decks.length === 0 ? 'No decks yet' : 'No matching decks'}
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            {decks.length === 0
              ? 'Create your first flashcard deck or import an existing CSV, Anki TSV, or JSON file.'
              : 'Try clearing your search filter or create a new deck for this topic.'}
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={onOpenNewDeck}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Create Deck</span>
            </button>
            <button
              type="button"
              onClick={onOpenImport}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
            >
              <Upload className="w-4 h-4" aria-hidden="true" />
              <span>Import File</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
