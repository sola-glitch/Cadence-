import { Plus, Trash2, X } from 'lucide-react';
import React, { useState } from 'react';
import { ParsedCardDraft } from '../utils/importParser';

interface CreateDeckModalProps {
  existingTopics: string[];
  onClose: () => void;
  onCreate: (
    deck: { title: string; topic: string; description: string },
    initialCards: ParsedCardDraft[],
  ) => void;
}

export function CreateDeckModal({
  existingTopics,
  onClose,
  onCreate,
}: CreateDeckModalProps) {
  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState('');
  const [description, setDescription] = useState('');
  const [draftCards, setDraftCards] = useState<ParsedCardDraft[]>([
    { front: '', back: '', hint: '' },
  ]);
  const [error, setError] = useState('');

  const handleAddRow = () => {
    setDraftCards((prev) => [...prev, { front: '', back: '', hint: '' }]);
  };

  const handleRemoveRow = (index: number) => {
    setDraftCards((prev) => prev.filter((_, i) => i !== index));
  };

  const handleRowChange = (
    index: number,
    field: keyof ParsedCardDraft,
    value: string,
  ) => {
    setDraftCards((prev) =>
      prev.map((row, i) => (i === index ? { ...row, [field]: value } : row)),
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Please enter a deck title.');
      return;
    }
    const validCards = draftCards.filter(
      (c) => c.front.trim() && c.back.trim(),
    );
    onCreate(
      {
        title: title.trim(),
        topic: topic.trim() || 'General',
        description: description.trim(),
      },
      validCards,
    );
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-deck-title"
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4"
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-xl">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2
            id="create-deck-title"
            className="font-display text-xl font-semibold text-slate-900"
          >
            Create New Deck
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-5">
          {error && (
            <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
              {error}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="new-deck-title"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Deck Title
              </label>
              <input
                id="new-deck-title"
                type="text"
                required
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setError('');
                }}
                placeholder="e.g., Organic Chemistry Reactions"
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              />
            </div>

            <div>
              <label
                htmlFor="new-deck-topic"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Topic
              </label>
              <input
                id="new-deck-topic"
                type="text"
                list="existing-topics-list"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g., Chemistry"
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              />
              <datalist id="existing-topics-list">
                {existingTopics.map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
            </div>
          </div>

          <div>
            <label
              htmlFor="new-deck-description"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Description (optional)
            </label>
            <input
              id="new-deck-description"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Key mechanisms, reagents, and stereochemistry rules"
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            />
          </div>

          <div className="pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Initial Cards (optional)
                </h3>
                <p className="text-xs text-slate-500">
                  Add cards now or manage them after creating the deck.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddRow}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add Row</span>
              </button>
            </div>

            <div className="space-y-3">
              {draftCards.map((row, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2.5 items-start pb-3 border-b border-slate-100 last:border-0"
                >
                  <input
                    type="text"
                    value={row.front}
                    onChange={(e) =>
                      handleRowChange(idx, 'front', e.target.value)
                    }
                    placeholder={`Front prompt #${idx + 1}`}
                    aria-label={`Card ${idx + 1} front`}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                  />
                  <input
                    type="text"
                    value={row.back}
                    onChange={(e) =>
                      handleRowChange(idx, 'back', e.target.value)
                    }
                    placeholder={`Back answer #${idx + 1}`}
                    aria-label={`Card ${idx + 1} back`}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveRow(idx)}
                    disabled={draftCards.length === 1}
                    aria-label={`Remove row ${idx + 1}`}
                    className="p-2 text-slate-400 hover:text-red-600 disabled:opacity-30 rounded-lg"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
            >
              Create Deck
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
