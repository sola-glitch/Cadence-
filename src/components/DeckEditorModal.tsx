import {
  Check,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { Deck, Flashcard } from '../types/flashcards';
import { ParsedCardDraft } from '../utils/importParser';
import { formatInterval, getCardMaturity, isCardDue } from '../utils/sm2';

interface DeckEditorModalProps {
  deck: Deck;
  cards: Flashcard[];
  existingTopics: string[];
  onClose: () => void;
  onUpdateDeck: (
    deckId: string,
    updates: Partial<Pick<Deck, 'title' | 'topic' | 'description'>>,
  ) => void;
  onAddCards: (deckId: string, drafts: ParsedCardDraft[]) => void;
  onUpdateCard: (
    cardId: string,
    updates: { front: string; back: string; hint?: string },
  ) => void;
  onDeleteCard: (cardId: string) => void;
  onResetProgress: (deckId: string) => void;
  onStudyDeck: (deckId: string) => void;
}

export function DeckEditorModal({
  deck,
  cards,
  existingTopics,
  onClose,
  onUpdateDeck,
  onAddCards,
  onUpdateCard,
  onDeleteCard,
  onResetProgress,
  onStudyDeck,
}: DeckEditorModalProps) {
  const [title, setTitle] = useState(deck.title);
  const [topic, setTopic] = useState(deck.topic);
  const [description, setDescription] = useState(deck.description);
  const [savedMeta, setSavedMeta] = useState(false);

  const [newFront, setNewFront] = useState('');
  const [newBack, setNewBack] = useState('');
  const [newHint, setNewHint] = useState('');

  const [search, setSearch] = useState('');
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [editFront, setEditFront] = useState('');
  const [editBack, setEditBack] = useState('');
  const [editHint, setEditHint] = useState('');

  const [confirmReset, setConfirmReset] = useState(false);

  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return cards;
    return cards.filter(
      (c) =>
        c.front.toLowerCase().includes(q) ||
        c.back.toLowerCase().includes(q) ||
        (c.hint?.toLowerCase().includes(q) ?? false),
    );
  }, [cards, search]);

  const handleSaveMeta = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onUpdateDeck(deck.id, { title, topic, description });
    setSavedMeta(true);
    setTimeout(() => setSavedMeta(false), 1800);
  };

  const handleAddCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFront.trim() || !newBack.trim()) return;
    onAddCards(deck.id, [{ front: newFront, back: newBack, hint: newHint }]);
    setNewFront('');
    setNewBack('');
    setNewHint('');
  };

  const startEditCard = (c: Flashcard) => {
    setEditingCardId(c.id);
    setEditFront(c.front);
    setEditBack(c.back);
    setEditHint(c.hint ?? '');
  };

  const saveEditCard = (cardId: string) => {
    if (!editFront.trim() || !editBack.trim()) return;
    onUpdateCard(cardId, { front: editFront, back: editBack, hint: editHint });
    setEditingCardId(null);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="deck-editor-title"
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4"
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2
              id="deck-editor-title"
              className="font-display text-xl font-semibold text-slate-900 truncate"
            >
              {deck.title}
            </h2>
            <p className="text-xs text-slate-500 font-mono tabular-nums">
              {deck.topic} · {cards.length} cards
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={cards.length === 0}
              onClick={() => {
                onClose();
                onStudyDeck(deck.id);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 rounded-lg"
            >
              <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
              <span>Study Deck</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close deck editor"
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto p-6 space-y-8">
          {/* Deck Metadata Form */}
          <form
            onSubmit={handleSaveMeta}
            className="pb-6 border-b border-slate-200 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Deck Settings
              </h3>
              <div className="flex items-center gap-3">
                {confirmReset ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-red-700">
                      Reset all SM-2 intervals?
                    </span>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="text-xs text-slate-600 hover:text-slate-900 px-2 py-1 border border-slate-200 rounded"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onResetProgress(deck.id);
                        setConfirmReset(false);
                      }}
                      className="text-xs text-white bg-red-600 hover:bg-red-700 px-2.5 py-1 rounded"
                    >
                      Reset
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-red-600 transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Reset Progress</span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="edit-deck-title"
                  className="block text-xs font-medium text-slate-600 mb-1"
                >
                  Title
                </label>
                <input
                  id="edit-deck-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                />
              </div>
              <div>
                <label
                  htmlFor="edit-deck-topic"
                  className="block text-xs font-medium text-slate-600 mb-1"
                >
                  Topic
                </label>
                <input
                  id="edit-deck-topic"
                  type="text"
                  list="edit-topics-list"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                />
                <datalist id="edit-topics-list">
                  {existingTopics.map((t) => (
                    <option key={t} value={t} />
                  ))}
                </datalist>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-end gap-3">
              <div className="flex-1">
                <label
                  htmlFor="edit-deck-desc"
                  className="block text-xs font-medium text-slate-600 mb-1"
                >
                  Description
                </label>
                <input
                  id="edit-deck-desc"
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap shrink-0"
              >
                {savedMeta && <Check className="w-3.5 h-3.5 text-emerald-600" />}
                <span>{savedMeta ? 'Saved' : 'Save Details'}</span>
              </button>
            </div>
          </form>

          {/* Add New Card */}
          <form
            onSubmit={handleAddCard}
            className="pb-6 border-b border-slate-200 space-y-3"
          >
            <h3 className="text-sm font-semibold text-slate-900">
              Add Flashcard
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="add-card-front" className="sr-only">
                  Front prompt
                </label>
                <textarea
                  id="add-card-front"
                  rows={2}
                  value={newFront}
                  onChange={(e) => setNewFront(e.target.value)}
                  placeholder="Front (question, term, or prompt)"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                />
              </div>
              <div>
                <label htmlFor="add-card-back" className="sr-only">
                  Back answer
                </label>
                <textarea
                  id="add-card-back"
                  rows={2}
                  value={newBack}
                  onChange={(e) => setNewBack(e.target.value)}
                  placeholder="Back (answer or explanation)"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                />
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={newHint}
                onChange={(e) => setNewHint(e.target.value)}
                placeholder="Optional hint (e.g., mnemonic or reading)"
                aria-label="Optional hint"
                className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              />
              <button
                type="submit"
                disabled={!newFront.trim() || !newBack.trim()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 rounded-lg whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Add Card</span>
              </button>
            </div>
          </form>

          {/* Cards List */}
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <h3 className="text-sm font-semibold text-slate-900">
                Cards ({cards.length})
              </h3>
              <div className="relative w-full sm:w-64">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter cards..."
                  aria-label="Filter cards"
                  className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                />
              </div>
            </div>

            {filteredCards.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center border border-dashed border-slate-200 rounded-xl">
                {cards.length === 0
                  ? 'No cards in this deck yet. Add your first card above.'
                  : 'No cards match your filter.'}
              </p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {filteredCards.map((card) => {
                  const isEditing = editingCardId === card.id;
                  const maturity = getCardMaturity(card);
                  const due = isCardDue(card);

                  return (
                    <div key={card.id} className="p-4 bg-white">
                      {isEditing ? (
                        <div className="space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <textarea
                              rows={2}
                              value={editFront}
                              onChange={(e) => setEditFront(e.target.value)}
                              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                            />
                            <textarea
                              rows={2}
                              value={editBack}
                              onChange={(e) => setEditBack(e.target.value)}
                              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                            />
                          </div>
                          <div className="flex items-center gap-3">
                            <input
                              type="text"
                              value={editHint}
                              onChange={(e) => setEditHint(e.target.value)}
                              placeholder="Optional hint"
                              className="flex-1 px-3 py-1.5 text-sm border border-slate-200 rounded-lg"
                            />
                            <button
                              type="button"
                              onClick={() => setEditingCardId(null)}
                              className="px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => saveEditCard(card.id)}
                              className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 rounded-lg"
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-4">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 min-w-0">
                            <div>
                              <p className="text-sm font-medium text-slate-900">
                                {card.front}
                              </p>
                              {card.hint && (
                                <p className="mt-1 text-xs text-slate-500">
                                  Hint: {card.hint}
                                </p>
                              )}
                            </div>
                            <div>
                              <p className="text-sm text-slate-700">
                                {card.back}
                              </p>
                              <p className="mt-1 text-xs text-slate-400 font-mono tabular-nums capitalize">
                                {maturity} ·{' '}
                                {due
                                  ? 'Due now'
                                  : `Next in ${formatInterval(card.intervalDays)}`}{' '}
                                · EF {card.easeFactor.toFixed(2)}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => startEditCard(card)}
                              aria-label="Edit card"
                              className="p-1.5 text-slate-400 hover:text-slate-900 rounded-lg"
                            >
                              <Pencil className="w-4 h-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteCard(card.id)}
                              aria-label="Delete card"
                              className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
