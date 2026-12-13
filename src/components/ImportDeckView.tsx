import { AlertCircle, CheckCircle2, FileText, Upload } from 'lucide-react';
import React, { useMemo, useRef, useState } from 'react';
import { Deck } from '../types/flashcards';
import { parseDeckImport, ParsedCardDraft } from '../utils/importParser';

interface ImportDeckViewProps {
  decks: Deck[];
  existingTopics: string[];
  onCreateDeckWithCards: (
    deck: { title: string; topic: string; description: string },
    cards: ParsedCardDraft[],
  ) => Deck;
  onAddCardsToDeck: (deckId: string, cards: ParsedCardDraft[]) => void;
  onDoneNavigateToStudy: (deckId: string) => void;
}

const SAMPLE_CSV = `front,back,hint
What is Bayes' theorem?,"P(A|B) = P(B|A) * P(A) / P(B)",Posterior from prior and likelihood
What is the Law of Large Numbers?,"As sample size grows, the sample mean converges to the expected value",Convergence of averages
Define p-value,"Probability of observing results at least as extreme as the data, assuming the null hypothesis is true",Not P(H0 is true)
What does Central Limit Theorem state?,"The distribution of sample means approaches a normal distribution as sample size becomes large",Regardless of population shape`;

export function ImportDeckView({
  decks,
  existingTopics,
  onCreateDeckWithCards,
  onAddCardsToDeck,
  onDoneNavigateToStudy,
}: ImportDeckViewProps) {
  const [rawInput, setRawInput] = useState('');
  const [skipHeaderRow, setSkipHeaderRow] = useState(true);
  const [targetMode, setTargetMode] = useState<'new' | 'existing'>('new');
  const [existingDeckId, setExistingDeckId] = useState<string>(
    decks[0]?.id ?? '',
  );

  const [deckTitle, setDeckTitle] = useState('');
  const [deckTopic, setDeckTopic] = useState('');
  const [deckDescription, setDeckDescription] = useState('');
  const [importedDeckId, setImportedDeckId] = useState<string | null>(null);
  const [importedCount, setImportedCount] = useState<number>(0);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const parseResult = useMemo(
    () => parseDeckImport(rawInput, { skipHeaderRow }),
    [rawInput, skipHeaderRow],
  );

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setRawInput(text);
      setImportedDeckId(null);

      // Suggest deck title from filename if not already set
      const parsed = parseDeckImport(text, { skipHeaderRow });
      if (parsed.suggestedDeckTitle) {
        setDeckTitle(parsed.suggestedDeckTitle);
      } else if (!deckTitle) {
        const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
        setDeckTitle(cleanName);
      }
      if (parsed.suggestedTopic) setDeckTopic(parsed.suggestedTopic);
      if (parsed.suggestedDescription) {
        setDeckDescription(parsed.suggestedDescription);
      }
    };
    reader.readAsText(file);
  };

  const handleLoadSample = () => {
    setRawInput(SAMPLE_CSV);
    setDeckTitle('Probability & Inference');
    setDeckTopic('Statistics');
    setDeckDescription('Core theorems and statistical reasoning fundamentals.');
    setImportedDeckId(null);
  };

  const handleImportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (parseResult.cards.length === 0) return;

    if (targetMode === 'new') {
      const title = deckTitle.trim() || 'Imported Deck';
      const created = onCreateDeckWithCards(
        {
          title,
          topic: deckTopic.trim() || 'General',
          description: deckDescription.trim(),
        },
        parseResult.cards,
      );
      setImportedDeckId(created.id);
      setImportedCount(parseResult.cards.length);
    } else if (existingDeckId) {
      onAddCardsToDeck(existingDeckId, parseResult.cards);
      setImportedDeckId(existingDeckId);
      setImportedCount(parseResult.cards.length);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-8 sm:py-10">
      <div className="pb-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900">
            Import Flashcard Deck
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Upload a CSV, Anki TSV, semicolon list, or JSON export—or paste cards directly below.
          </p>
        </div>

        <button
          type="button"
          onClick={handleLoadSample}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0"
        >
          <FileText className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Load Sample CSV</span>
        </button>
      </div>

      {importedDeckId && (
        <div className="mt-6 bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-emerald-900">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" aria-hidden="true" />
            <p className="text-sm font-medium">
              Imported {importedCount} card{importedCount === 1 ? '' : 's'} into your library.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onDoneNavigateToStudy(importedDeckId)}
            className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg whitespace-nowrap shrink-0"
          >
            Study Imported Deck
          </button>
        </div>
      )}

      <form onSubmit={handleImportSubmit} className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left: Source Input */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <label
              htmlFor="import-raw-textarea"
              className="text-sm font-semibold text-slate-900"
            >
              1. Paste Cards or Upload File
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.tsv,.txt,.json"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Choose File (.csv, .tsv, .json)</span>
            </button>
          </div>

          <textarea
            id="import-raw-textarea"
            rows={10}
            value={rawInput}
            onChange={(e) => {
              setRawInput(e.target.value);
              setImportedDeckId(null);
            }}
            placeholder={`Supported formats:\n• CSV: front,back,hint\n• Tab-separated (Anki export): front\\tback\\thint\n• Double-colon: Question :: Answer :: Optional Hint\n• JSON: [{ "front": "...", "back": "..." }]`}
            className="w-full p-4 font-mono text-xs leading-relaxed bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          />

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={skipHeaderRow}
                onChange={(e) => setSkipHeaderRow(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              <span>Skip header row if present (e.g., front, back)</span>
            </label>

            {rawInput.trim() && (
              <span className="font-mono tabular-nums text-slate-500">
                Detected: {parseResult.detectedFormat.toUpperCase()} ·{' '}
                {parseResult.cards.length} cards parsed
              </span>
            )}
          </div>

          {parseResult.errors.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-900 space-y-1">
              <div className="flex items-center gap-1.5 font-semibold">
                <AlertCircle className="w-4 h-4 text-amber-600" aria-hidden="true" />
                <span>Skipped {parseResult.errors.length} malformed line(s)</span>
              </div>
              <ul className="list-disc pl-5 space-y-0.5 text-amber-800">
                {parseResult.errors.slice(0, 3).map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Right: Destination Settings */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
            <h2 className="text-sm font-semibold text-slate-900">
              2. Destination Deck
            </h2>

            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setTargetMode('new')}
                className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                  targetMode === 'new'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                New Deck
              </button>
              <button
                type="button"
                disabled={decks.length === 0}
                onClick={() => setTargetMode('existing')}
                className={`py-1.5 text-xs font-medium rounded-md transition-colors disabled:opacity-40 ${
                  targetMode === 'existing'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Existing Deck
              </button>
            </div>

            {targetMode === 'new' ? (
              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="import-deck-title"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Deck Title
                  </label>
                  <input
                    id="import-deck-title"
                    type="text"
                    required
                    value={deckTitle}
                    onChange={(e) => setDeckTitle(e.target.value)}
                    placeholder="e.g., Probability & Inference"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                  />
                </div>
                <div>
                  <label
                    htmlFor="import-deck-topic"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Topic
                  </label>
                  <input
                    id="import-deck-topic"
                    type="text"
                    list="import-topics-list"
                    value={deckTopic}
                    onChange={(e) => setDeckTopic(e.target.value)}
                    placeholder="e.g., Statistics"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                  />
                  <datalist id="import-topics-list">
                    {existingTopics.map((t) => (
                      <option key={t} value={t} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label
                    htmlFor="import-deck-desc"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Description (optional)
                  </label>
                  <input
                    id="import-deck-desc"
                    type="text"
                    value={deckDescription}
                    onChange={(e) => setDeckDescription(e.target.value)}
                    placeholder="Short summary of deck contents"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label
                  htmlFor="import-existing-select"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Select Deck
                </label>
                <select
                  id="import-existing-select"
                  value={existingDeckId}
                  onChange={(e) => setExistingDeckId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  {decks.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title} ({d.topic})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="submit"
              disabled={parseResult.cards.length === 0}
              className="w-full py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-xl transition-colors"
            >
              {parseResult.cards.length > 0
                ? `Import ${parseResult.cards.length} Card${parseResult.cards.length === 1 ? '' : 's'}`
                : 'Paste or Upload Cards to Import'}
            </button>
          </div>
        </div>
      </form>

      {/* Live Preview Table */}
      {parseResult.cards.length > 0 && (
        <section className="mt-8">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">
            Preview ({parseResult.cards.length} cards)
          </h2>
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-4 w-12 font-mono">#</th>
                    <th className="py-2.5 px-4">Front</th>
                    <th className="py-2.5 px-4">Back</th>
                    <th className="py-2.5 px-4">Hint</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {parseResult.cards.slice(0, 25).map((card, i) => (
                    <tr key={i} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-400 tabular-nums">
                        {i + 1}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-900">
                        {card.front}
                      </td>
                      <td className="py-2.5 px-4 text-slate-700">
                        {card.back}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-500">
                        {card.hint || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {parseResult.cards.length > 25 && (
              <p className="px-4 py-2.5 text-xs text-slate-500 border-t border-slate-100">
                Showing first 25 of {parseResult.cards.length} parsed cards.
              </p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
